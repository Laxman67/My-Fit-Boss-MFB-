package photos

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo/options"

	mw "github.com/myfitboss/api/internal/middleware"
	"github.com/myfitboss/api/internal/store"
	"github.com/myfitboss/api/pkg/response"
	"github.com/myfitboss/api/pkg/validator"
)

const maxUpload = 8 << 20

type Photo struct {
	ID          primitive.ObjectID `bson:"_id" json:"id"`
	UserID      primitive.ObjectID `bson:"userId" json:"-"`
	Date        string             `bson:"date" json:"date"`
	Pose        string             `bson:"pose" json:"pose"`
	StorageKey  string             `bson:"storageKey" json:"-"`
	ContentType string             `bson:"contentType" json:"contentType"`
	Size        int64              `bson:"size" json:"size"`
	CreatedAt   time.Time          `bson:"createdAt" json:"createdAt"`
}

type View struct {
	Photo
	URL string `json:"url"` // short-lived signed URL
}

// Storage is the object-storage seam. LocalStorage is used by default; swap for an S3-compatible
// implementation in production without touching handlers.
type Storage interface {
	Put(key string, r io.Reader) (int64, error)
	Open(key string) (io.ReadCloser, error)
	Delete(key string) error
	DeletePrefix(prefix string) error
}

type LocalStorage struct{ Dir string }

func (l LocalStorage) path(key string) string { return filepath.Join(l.Dir, filepath.Clean("/"+key)) }

func (l LocalStorage) Put(key string, r io.Reader) (int64, error) {
	p := l.path(key)
	if err := os.MkdirAll(filepath.Dir(p), 0o700); err != nil {
		return 0, err
	}
	f, err := os.OpenFile(p, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return 0, err
	}
	defer f.Close()
	return io.Copy(f, r)
}
func (l LocalStorage) Open(key string) (io.ReadCloser, error) { return os.Open(l.path(key)) }
func (l LocalStorage) Delete(key string) error                 { return os.Remove(l.path(key)) }
func (l LocalStorage) DeletePrefix(prefix string) error        { return os.RemoveAll(l.path(prefix)) }

type Handler struct {
	Photos  store.Repo[Photo]
	Store   Storage
	Secret  []byte
	URLTTL  time.Duration
}

var extFor = map[string]string{"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}

func (h Handler) sign(id primitive.ObjectID, exp int64) string {
	m := hmac.New(sha256.New, h.Secret)
	m.Write([]byte("photo|" + id.Hex() + "|" + strconv.FormatInt(exp, 10)))
	return hex.EncodeToString(m.Sum(nil))
}

func (h Handler) view(p Photo) View {
	exp := time.Now().Add(h.URLTTL).Unix()
	return View{Photo: p, URL: "/api/v1/progress-photos/" + p.ID.Hex() + "/file?exp=" + strconv.FormatInt(exp, 10) + "&sig=" + h.sign(p.ID, exp)}
}

// Register adds the authenticated routes.
func (h Handler) Register(r *gin.RouterGroup) {
	r.POST("/progress-photos", h.upload)
	r.GET("/progress-photos", h.list)
	r.DELETE("/progress-photos/{id}", h.delete)
}

// RegisterPublic adds the signed-URL file route (no bearer header, so <img> tags work).
func (h Handler) RegisterPublic(r *gin.RouterGroup) { r.GET("/progress-photos/{id}/file", h.file) }

func (h Handler) upload(c *gin.Context) {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxUpload+(1<<20))
	if err := c.Request.ParseMultipartForm(1 << 20); err != nil {
		response.Error(c, 400, "invalid or too large upload (max 8 MB)")
		return
	}
	date, pose := c.Request.FormValue("date"), c.Request.FormValue("pose")
	var e validator.Errors
	e.Check(validator.Date(date), "date must be YYYY-MM-DD")
	e.Check(validator.OneOf(pose, "front", "side", "back"), "pose must be front, side or back")
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	file, _, err := c.Request.FormFile("photo")
	if err != nil {
		response.Error(c, 400, "photo file required")
		return
	}
	defer file.Close()
	head := make([]byte, 512)
	n, _ := io.ReadFull(file, head)
	ct := http.DetectContentType(head[:n])
	ext, ok := extFor[ct]
	if !ok {
		response.Error(c, 415, "only JPEG, PNG or WebP images are accepted")
		return
	}
	uid := mw.UserID(c.Request.Context())
	id := primitive.NewObjectID()
	key := uid.Hex() + "/" + id.Hex() + ext
	size, err := h.Store.Put(key, io.MultiReader(bytesReader(head[:n]), io.LimitReader(file, maxUpload)))
	if err != nil {
		response.ServerError(c)
		return
	}
	p := Photo{ID: id, UserID: uid, Date: date, Pose: pose, StorageKey: key, ContentType: ct, Size: size, CreatedAt: time.Now().UTC()}
	if err := h.Photos.Insert(c.Request.Context(), &p); err != nil {
		_ = h.Store.Delete(key)
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, h.view(p))
}

func (h Handler) list(c *gin.Context) {
	items, err := h.Photos.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context())},
		options.Find().SetSort(bson.D{{Key: "date", Value: -1}}).SetLimit(300))
	if err != nil {
		response.ServerError(c)
		return
	}
	out := make([]View, len(items))
	for i, p := range items {
		out[i] = h.view(p)
	}
	response.JSON(c, 200, out)
}

func (h Handler) file(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	exp, err := strconv.ParseInt(c.Query("exp"), 10, 64)
	sig := c.Query("sig")
	if err != nil || time.Now().Unix() > exp || !hmac.Equal([]byte(sig), []byte(h.sign(id, exp))) {
		response.Error(c, http.StatusForbidden, "invalid or expired link")
		return
	}
	p, err := h.Photos.FindOne(c.Request.Context(), bson.M{"_id": id})
	if err != nil || p == nil {
		response.Error(c, 404, "not found")
		return
	}
	f, err := h.Store.Open(p.StorageKey)
	if err != nil {
		response.Error(c, 404, "not found")
		return
	}
	defer f.Close()
	c.Header("Content-Type", p.ContentType)
	c.Header("Cache-Control", "private, max-age=300")
	_, _ = io.Copy(c.Writer, f)
}

func (h Handler) delete(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	uid := mw.UserID(c.Request.Context())
	p, err := h.Photos.FindOne(c.Request.Context(), bson.M{"_id": id, "userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	if p == nil {
		response.Error(c, 404, "photo not found")
		return
	}
	_ = h.Store.Delete(p.StorageKey)
	_, _ = h.Photos.DeleteOne(c.Request.Context(), bson.M{"_id": id, "userId": uid})
	c.Status(http.StatusNoContent)
}

// PurgeUser deletes all stored image files for a user (used by account deletion).
func (h Handler) PurgeUser(_ context.Context, uid primitive.ObjectID) error {
	return h.Store.DeletePrefix(uid.Hex())
}
