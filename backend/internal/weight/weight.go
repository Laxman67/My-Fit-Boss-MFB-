package weight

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

type Log struct {
	ID       primitive.ObjectID `bson:"_id" json:"id"`
	UserID   primitive.ObjectID `bson:"userId" json:"-"`
	Date     string             `bson:"date" json:"date"`
	WeightKg float64            `bson:"weightKg" json:"weightKg"`
}

type Measurement struct {
	ID      primitive.ObjectID `bson:"_id" json:"id"`
	UserID  primitive.ObjectID `bson:"userId" json:"-"`
	Date    string             `bson:"date" json:"date"`
	ChestCm float64            `bson:"chestCm" json:"chestCm"`
	WaistCm float64            `bson:"waistCm" json:"waistCm"`
	HipsCm  float64            `bson:"hipsCm" json:"hipsCm"`
	ArmCm   float64            `bson:"armCm" json:"armCm"`
	ThighCm float64            `bson:"thighCm" json:"thighCm"`
}

// BMI returns kg/m². Zero when height is unknown.
func BMI(weightKg, heightCm float64) float64 {
	if heightCm <= 0 {
		return 0
	}
	m := heightCm / 100
	return math.Round(weightKg/(m*m)*10) / 10
}

type Handler struct {
	Logs  store.Repo[Log]
	Meas  store.Repo[Measurement]
}

func (h Handler) Register(r *gin.RouterGroup) {
	r.POST("/weight-logs", h.upsertLog)
	r.GET("/weight-logs", h.listLogs)
	r.DELETE("/weight-logs/{id}", h.deleteLog)
	r.POST("/body-measurements", h.upsertMeas)
	r.GET("/body-measurements", h.listMeas)
}

func (h Handler) upsertLog(c *gin.Context) {
	var q Log
	if !response.Decode(c, &q) {
		return
	}
	var e validator.Errors
	e.Check(validator.Date(q.Date), "date must be YYYY-MM-DD")
	e.Check(validator.Between(q.WeightKg, 25, 400), "weightKg must be 25-400")
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	uid := mw.UserID(c.Request.Context())
	// One entry per day: replace the day's value (idempotent for offline retries).
	_, err := h.Logs.C.UpdateOne(c.Request.Context(), bson.M{"userId": uid, "date": q.Date},
		bson.M{"$set": bson.M{"weightKg": q.WeightKg}, "$setOnInsert": bson.M{"_id": primitive.NewObjectID()}},
		options.Update().SetUpsert(true))
	if err != nil {
		response.ServerError(c)
		return
	}
	saved, err := h.Logs.FindOne(c.Request.Context(), bson.M{"userId": uid, "date": q.Date})
	if err != nil || saved == nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, saved)
}

func (h Handler) listLogs(c *gin.Context) {
	days, _ := strconv.Atoi(c.Query("days"))
	if days < 1 || days > 3650 {
		days = 90
	}
	from := time.Now().UTC().AddDate(0, 0, -days).Format("2006-01-02")
	items, err := h.Logs.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context()), "date": bson.M{"$gte": from}},
		options.Find().SetSort(bson.D{{Key: "date", Value: 1}}))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}

func (h Handler) deleteLog(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	del, err := h.Logs.DeleteOne(c.Request.Context(), bson.M{"_id": id, "userId": mw.UserID(c.Request.Context())})
	if err != nil {
		response.ServerError(c)
		return
	}
	if !del {
		response.Error(c, 404, "entry not found")
		return
	}
	c.Status(http.StatusNoContent)
}

func (h Handler) upsertMeas(c *gin.Context) {
	var q Measurement
	if !response.Decode(c, &q) {
		return
	}
	var e validator.Errors
	e.Check(validator.Date(q.Date), "date must be YYYY-MM-DD")
	for _, v := range []float64{q.ChestCm, q.WaistCm, q.HipsCm, q.ArmCm, q.ThighCm} {
		e.Check(validator.Between(v, 0, 300), "measurements must be 0-300 cm")
	}
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	uid := mw.UserID(c.Request.Context())
	_, err := h.Meas.C.UpdateOne(c.Request.Context(), bson.M{"userId": uid, "date": q.Date},
		bson.M{"$set": bson.M{"chestCm": q.ChestCm, "waistCm": q.WaistCm, "hipsCm": q.HipsCm, "armCm": q.ArmCm, "thighCm": q.ThighCm},
			"$setOnInsert": bson.M{"_id": primitive.NewObjectID()}}, options.Update().SetUpsert(true))
	if err != nil {
		response.ServerError(c)
		return
	}
	saved, _ := h.Meas.FindOne(c.Request.Context(), bson.M{"userId": uid, "date": q.Date})
	response.JSON(c, 200, saved)
}

func (h Handler) listMeas(c *gin.Context) {
	items, err := h.Meas.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context())},
		options.Find().SetSort(bson.D{{Key: "date", Value: 1}}).SetLimit(200))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}
