package attendance

import (
	"math"
	"net/http"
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

type Gym struct {
	ID      primitive.ObjectID `bson:"_id" json:"id"`
	UserID  primitive.ObjectID `bson:"userId" json:"-"`
	Name    string             `bson:"name" json:"name"`
	Lat     float64            `bson:"lat" json:"lat"`
	Lng     float64            `bson:"lng" json:"lng"`
	RadiusM float64            `bson:"radiusM" json:"radiusM"`
}

type Fix struct {
	Lat      float64 `bson:"lat" json:"lat"`
	Lng      float64 `bson:"lng" json:"lng"`
	Accuracy float64 `bson:"accuracy" json:"accuracy"`
}

type Session struct {
	ID          primitive.ObjectID `bson:"_id" json:"id"`
	UserID      primitive.ObjectID `bson:"userId" json:"-"`
	GymID       primitive.ObjectID `bson:"gymId" json:"gymId"`
	GymName     string             `bson:"gymName" json:"gymName"`
	CheckInAt   time.Time          `bson:"checkInAt" json:"checkInAt"`
	CheckOutAt  *time.Time         `bson:"checkOutAt" json:"checkOutAt"`
	DurationSec int                `bson:"durationSec" json:"durationSec"`
	In          Fix                `bson:"in" json:"in"`
	Out         *Fix               `bson:"out,omitempty" json:"out,omitempty"`
}

const earthRadiusM = 6371000.0

// Haversine returns the great-circle distance in metres.
func Haversine(lat1, lng1, lat2, lng2 float64) float64 {
	rad := math.Pi / 180
	dLat, dLng := (lat2-lat1)*rad, (lng2-lng1)*rad
	a := math.Sin(dLat/2)*math.Sin(dLat/2) + math.Cos(lat1*rad)*math.Cos(lat2*rad)*math.Sin(dLng/2)*math.Sin(dLng/2)
	return earthRadiusM * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}

// Inside reports whether a fix is within the geofence. Reported accuracy is credited (capped at 100 m)
// so a noisy but genuine reading is not rejected; a very poor fix (>150 m) is never accepted.
func Inside(g Gym, f Fix) bool {
	if f.Accuracy > 150 {
		return false
	}
	credit := math.Min(f.Accuracy, 100)
	return Haversine(g.Lat, g.Lng, f.Lat, f.Lng)-credit <= g.RadiusM
}

type Handler struct {
	Gyms     store.Repo[Gym]
	Sessions store.Repo[Session]
}

func (h Handler) Register(r *gin.RouterGroup) {
	r.GET("/gyms", h.listGyms)
	r.POST("/gyms", h.createGym)
	r.DELETE("/gyms/{id}", h.deleteGym)
	r.POST("/attendance/check-in", h.checkIn)
	r.POST("/attendance/check-out", h.checkOut)
	r.GET("/attendance/active", h.active)
	r.GET("/attendance", h.list)
}

func validFix(f Fix) bool {
	return validator.Between(f.Lat, -90, 90) && validator.Between(f.Lng, -180, 180) && f.Accuracy >= 0 && f.Accuracy < 100000
}

func (h Handler) listGyms(c *gin.Context) {
	items, err := h.Gyms.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context())})
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}

func (h Handler) createGym(c *gin.Context) {
	var g Gym
	if !response.Decode(c, &g) {
		return
	}
	var e validator.Errors
	e.Check(len(g.Name) >= 1 && len(g.Name) <= 80, "name required")
	e.Check(validFix(Fix{Lat: g.Lat, Lng: g.Lng}), "invalid coordinates")
	e.Check(validator.Between(g.RadiusM, 25, 1000), "radiusM must be 25-1000")
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	g.ID, g.UserID = primitive.NewObjectID(), mw.UserID(c.Request.Context())
	if err := h.Gyms.Insert(c.Request.Context(), &g); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, g)
}

func (h Handler) deleteGym(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	del, err := h.Gyms.DeleteOne(c.Request.Context(), bson.M{"_id": id, "userId": mw.UserID(c.Request.Context())})
	if err != nil {
		response.ServerError(c)
		return
	}
	if !del {
		response.Error(c, 404, "gym not found")
		return
	}
	c.Status(http.StatusNoContent)
}

func (h Handler) openSession(c *gin.Context, uid primitive.ObjectID) (*Session, error) {
	return h.Sessions.FindOne(c.Request.Context(), bson.M{"userId": uid, "checkOutAt": nil})
}

func (h Handler) checkIn(c *gin.Context) {
	var q struct {
		GymID string `json:"gymId"`
		Fix
	}
	if !response.Decode(c, &q) {
		return
	}
	gid, err := primitive.ObjectIDFromHex(q.GymID)
	if err != nil || !validFix(q.Fix) {
		response.Error(c, 400, "valid gymId and location required")
		return
	}
	uid := mw.UserID(c.Request.Context())
	gym, err := h.Gyms.FindOne(c.Request.Context(), bson.M{"_id": gid, "userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	if gym == nil {
		response.Error(c, 404, "gym not found")
		return
	}
	if open, err := h.openSession(c, uid); err != nil {
		response.ServerError(c)
		return
	} else if open != nil {
		response.Error(c, 409, "you are already checked in; check out first")
		return
	}
	if !Inside(*gym, q.Fix) {
		response.Error(c, 422, "you are outside the gym's check-in radius (or location accuracy is too low)")
		return
	}
	s := Session{ID: primitive.NewObjectID(), UserID: uid, GymID: gym.ID, GymName: gym.Name, CheckInAt: time.Now().UTC(), In: q.Fix}
	if err := h.Sessions.Insert(c.Request.Context(), &s); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, s)
}

func (h Handler) checkOut(c *gin.Context) {
	var f Fix
	if !response.Decode(c, &f) {
		return
	}
	if !validFix(f) {
		response.Error(c, 400, "valid location required")
		return
	}
	uid := mw.UserID(c.Request.Context())
	open, err := h.openSession(c, uid)
	if err != nil {
		response.ServerError(c)
		return
	}
	if open == nil {
		response.Error(c, 409, "no active check-in")
		return
	}
	now := time.Now().UTC()
	dur := int(now.Sub(open.CheckInAt).Seconds())
	if _, err := h.Sessions.Set(c.Request.Context(), bson.M{"_id": open.ID, "userId": uid},
		bson.M{"checkOutAt": now, "durationSec": dur, "out": f}); err != nil {
		response.ServerError(c)
		return
	}
	open.CheckOutAt, open.DurationSec, open.Out = &now, dur, &f
	response.JSON(c, 200, open)
}

func (h Handler) active(c *gin.Context) {
	s, err := h.openSession(c, mw.UserID(c.Request.Context()))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, s) // null when not checked in
}

func (h Handler) list(c *gin.Context) {
	days, _ := strconv.Atoi(c.Query("days"))
	if days < 1 || days > 365 {
		days = 30
	}
	items, err := h.Sessions.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context()),
		"checkInAt": bson.M{"$gte": time.Now().UTC().AddDate(0, 0, -days)}},
		options.Find().SetSort(bson.D{{Key: "checkInAt", Value: -1}}))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}
