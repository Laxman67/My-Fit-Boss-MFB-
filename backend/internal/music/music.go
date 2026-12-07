package music

import (
	"net/http"
	"net/url"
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

// Track references audio the user is authorised to play. "local" audio bytes stay on the device
// (IndexedDB, keyed by LocalKey); "url" tracks must be https links the user has rights to stream.
type Track struct {
	ID         primitive.ObjectID `bson:"_id" json:"id"`
	UserID     primitive.ObjectID `bson:"userId" json:"-"`
	PlaylistID primitive.ObjectID `bson:"playlistId" json:"playlistId"`
	Title      string             `bson:"title" json:"title"`
	Artist     string             `bson:"artist" json:"artist"`
	Source     string             `bson:"source" json:"source"`
	URL        string             `bson:"url" json:"url"`
	LocalKey   string             `bson:"localKey" json:"localKey"`
}

type Playlist struct {
	ID        primitive.ObjectID `bson:"_id" json:"id"`
	UserID    primitive.ObjectID `bson:"userId" json:"-"`
	Name      string             `bson:"name" json:"name"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
	Tracks    []Track            `bson:"-" json:"tracks"`
}

type Handler struct {
	Playlists store.Repo[Playlist]
	Tracks    store.Repo[Track]
}

func (h Handler) Register(r *gin.RouterGroup) {
	r.GET("/playlists", h.list)
	r.POST("/playlists", h.create)
	r.DELETE("/playlists/{id}", h.delete)
	r.POST("/playlists/{id}/tracks", h.addTrack)
	r.DELETE("/playlists/{id}/tracks/{trackId}", h.deleteTrack)
}

func (h Handler) list(c *gin.Context) {
	uid := mw.UserID(c.Request.Context())
	pls, err := h.Playlists.Find(c.Request.Context(), bson.M{"userId": uid}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: 1}}))
	if err != nil {
		response.ServerError(c)
		return
	}
	trs, err := h.Tracks.Find(c.Request.Context(), bson.M{"userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	by := map[primitive.ObjectID][]Track{}
	for _, t := range trs {
		by[t.PlaylistID] = append(by[t.PlaylistID], t)
	}
	for i := range pls {
		pls[i].Tracks = by[pls[i].ID]
		if pls[i].Tracks == nil {
			pls[i].Tracks = []Track{}
		}
	}
	response.JSON(c, 200, pls)
}

func (h Handler) create(c *gin.Context) {
	var q struct{ Name string }
	if !response.Decode(c, &q) {
		return
	}
	if len(q.Name) < 1 || len(q.Name) > 60 {
		response.Error(c, 400, "name must be 1-60 characters")
		return
	}
	p := Playlist{ID: primitive.NewObjectID(), UserID: mw.UserID(c.Request.Context()), Name: q.Name, CreatedAt: time.Now().UTC(), Tracks: []Track{}}
	if err := h.Playlists.Insert(c.Request.Context(), &p); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, p)
}

func (h Handler) delete(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	uid := mw.UserID(c.Request.Context())
	del, err := h.Playlists.DeleteOne(c.Request.Context(), bson.M{"_id": id, "userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	if !del {
		response.Error(c, 404, "playlist not found")
		return
	}
	_, _ = h.Tracks.C.DeleteMany(c.Request.Context(), bson.M{"playlistId": id, "userId": uid})
	c.Status(http.StatusNoContent)
}

func ValidTrack(t Track) validator.Errors {
	var e validator.Errors
	e.Check(len(t.Title) >= 1 && len(t.Title) <= 120, "title must be 1-120 characters")
	e.Check(len(t.Artist) <= 120, "artist too long")
	switch t.Source {
	case "url":
		u, err := url.Parse(t.URL)
		e.Check(err == nil && u.Scheme == "https" && u.Host != "" && len(t.URL) <= 2000, "url tracks need a valid https URL")
	case "local":
		e.Check(t.LocalKey != "" && len(t.LocalKey) <= 64, "local tracks need a localKey")
	default:
		e.Check(false, "source must be url or local")
	}
	return e
}

func (h Handler) addTrack(c *gin.Context) {
	pid, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	uid := mw.UserID(c.Request.Context())
	pl, err := h.Playlists.FindOne(c.Request.Context(), bson.M{"_id": pid, "userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	if pl == nil {
		response.Error(c, 404, "playlist not found")
		return
	}
	var t Track
	if !response.Decode(c, &t) {
		return
	}
	if e := ValidTrack(t); !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	t.ID, t.UserID, t.PlaylistID = primitive.NewObjectID(), uid, pid
	if err := h.Tracks.Insert(c.Request.Context(), &t); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, t)
}

func (h Handler) deleteTrack(c *gin.Context) {
	pid, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	tid, ok := mw.ParamOID(c, "trackId")
	if !ok {
		return
	}
	del, err := h.Tracks.DeleteOne(c.Request.Context(), bson.M{"_id": tid, "playlistId": pid, "userId": mw.UserID(c.Request.Context())})
	if err != nil {
		response.ServerError(c)
		return
	}
	if !del {
		response.Error(c, 404, "track not found")
		return
	}
	c.Status(http.StatusNoContent)
}
