package workouts

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"

	mw "github.com/myfitboss/api/internal/middleware"
	"github.com/myfitboss/api/internal/store"
	"github.com/myfitboss/api/pkg/response"
	"github.com/myfitboss/api/pkg/validator"
)

type PlanExercise struct {
	Name string `bson:"name" json:"name"`
	Sets int    `bson:"sets" json:"sets"`
	Reps int    `bson:"reps" json:"reps"`
}

type PlanDay struct {
	Day       string         `bson:"day" json:"day"` // Mon..Sun
	Name      string         `bson:"name" json:"name"`
	Exercises []PlanExercise `bson:"exercises" json:"exercises"`
}

type Plan struct {
	ID        primitive.ObjectID `bson:"_id" json:"id"`
	UserID    primitive.ObjectID `bson:"userId" json:"-"`
	Name      string             `bson:"name" json:"name"`
	Split     string             `bson:"split" json:"split"`
	Days      []PlanDay          `bson:"days" json:"days"`
	Active    bool               `bson:"active" json:"active"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
}

type SetLog struct {
	Exercise string  `bson:"exercise" json:"exercise"`
	SetNo    int     `bson:"setNo" json:"setNo"`
	Reps     int     `bson:"reps" json:"reps"`
	WeightKg float64 `bson:"weightKg" json:"weightKg"`
}

type Session struct {
	ID          primitive.ObjectID `bson:"_id" json:"id"`
	UserID      primitive.ObjectID `bson:"userId" json:"-"`
	ClientID    string             `bson:"clientId" json:"clientId"` // idempotency key for offline sync
	Name        string             `bson:"name" json:"name"`
	PlanID      string             `bson:"planId" json:"planId"`
	StartedAt   time.Time          `bson:"startedAt" json:"startedAt"`
	EndedAt     time.Time          `bson:"endedAt" json:"endedAt"`
	DurationSec int                `bson:"durationSec" json:"durationSec"`
	Sets        []SetLog           `bson:"sets" json:"sets"`
}

type Handler struct {
	Plans    store.Repo[Plan]
	Sessions store.Repo[Session]
}

func (h Handler) Register(r *gin.RouterGroup) {
	r.GET("/workout-plans", h.listPlans)
	r.POST("/workout-plans", h.createPlan)
	r.POST("/workout-plans/generate", h.generate)
	r.POST("/workout-plans/{id}/activate", h.activate)
	r.DELETE("/workout-plans/{id}", h.deletePlan)
	r.GET("/workout-sessions", h.listSessions)
	r.POST("/workout-sessions", h.createSession)
	r.GET("/workout-sessions/progression", h.progression)
}

func validPlan(p Plan) validator.Errors {
	var e validator.Errors
	e.Check(len(p.Name) >= 1 && len(p.Name) <= 80, "plan name required (max 80)")
	e.Check(validator.OneOf(p.Split, "ppl", "muscle", "upper_lower", "full_body", "custom"), "invalid split")
	e.Check(len(p.Days) >= 1 && len(p.Days) <= 7, "plan needs 1-7 days")
	for _, d := range p.Days {
		e.Check(validator.OneOf(d.Day, "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"), "invalid day "+d.Day)
		e.Check(len(d.Exercises) <= 20, "too many exercises in a day")
		for _, x := range d.Exercises {
			e.Check(x.Name != "" && x.Sets >= 1 && x.Sets <= 20 && x.Reps >= 1 && x.Reps <= 100, "invalid exercise "+x.Name)
		}
	}
	return e
}

func (h Handler) savePlan(c *gin.Context, p Plan) {
	if e := validPlan(p); !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	p.ID, p.UserID, p.CreatedAt = primitive.NewObjectID(), mw.UserID(c.Request.Context()), time.Now().UTC()
	n, err := h.Plans.C.CountDocuments(c.Request.Context(), bson.M{"userId": p.UserID, "active": true})
	if err != nil {
		response.ServerError(c)
		return
	}
	p.Active = n == 0 // first plan becomes active automatically
	if err := h.Plans.Insert(c.Request.Context(), &p); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, p)
}

func (h Handler) createPlan(c *gin.Context) {
	var p Plan
	if response.Decode(c, &p) {
		h.savePlan(c, p)
	}
}

func (h Handler) generate(c *gin.Context) {
	var q struct {
		Split string `json:"split"`
		Days  int    `json:"days"`
	}
	if !response.Decode(c, &q) {
		return
	}
	if !validator.OneOf(q.Split, "ppl", "muscle", "upper_lower", "full_body") || q.Days < 1 || q.Days > 6 {
		response.Error(c, 400, "split must be ppl|muscle|upper_lower|full_body and days 1-6")
		return
	}
	h.savePlan(c, Plan{Name: SplitLabel(q.Split) + " · " + strconv.Itoa(q.Days) + " days", Split: q.Split, Days: Template(q.Split, q.Days)})
}

func (h Handler) listPlans(c *gin.Context) {
	items, err := h.Plans.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context())},
		options.Find().SetSort(bson.D{{Key: "createdAt", Value: -1}}))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}

func (h Handler) activate(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	uid := mw.UserID(c.Request.Context())
	found, err := h.Plans.FindOne(c.Request.Context(), bson.M{"_id": id, "userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	if found == nil {
		response.Error(c, 404, "plan not found")
		return
	}
	if _, err := h.Plans.C.UpdateMany(c.Request.Context(), bson.M{"userId": uid}, bson.M{"$set": bson.M{"active": false}}); err != nil {
		response.ServerError(c)
		return
	}
	if _, err := h.Plans.Set(c.Request.Context(), bson.M{"_id": id, "userId": uid}, bson.M{"active": true}); err != nil {
		response.ServerError(c)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h Handler) deletePlan(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	del, err := h.Plans.DeleteOne(c.Request.Context(), bson.M{"_id": id, "userId": mw.UserID(c.Request.Context())})
	if err != nil {
		response.ServerError(c)
		return
	}
	if !del {
		response.Error(c, 404, "plan not found")
		return
	}
	c.Status(http.StatusNoContent)
}

func (h Handler) createSession(c *gin.Context) {
	var s Session
	if !response.Decode(c, &s) {
		return
	}
	var e validator.Errors
	e.Check(s.ClientID != "" && len(s.ClientID) <= 64, "clientId required (max 64)")
	e.Check(s.Name != "" && len(s.Name) <= 80, "name required")
	e.Check(!s.StartedAt.IsZero() && !s.EndedAt.Before(s.StartedAt), "invalid start/end time")
	e.Check(len(s.Sets) <= 500, "too many sets")
	for _, x := range s.Sets {
		e.Check(x.Exercise != "" && x.Reps >= 0 && x.Reps <= 1000 && validator.Between(x.WeightKg, 0, 1000), "invalid set for "+x.Exercise)
	}
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	uid := mw.UserID(c.Request.Context())
	if existing, err := h.Sessions.FindOne(c.Request.Context(), bson.M{"userId": uid, "clientId": s.ClientID}); err != nil {
		response.ServerError(c)
		return
	} else if existing != nil { // retried offline sync: return the stored one
		response.JSON(c, 200, existing)
		return
	}
	s.ID, s.UserID = primitive.NewObjectID(), uid
	s.DurationSec = int(s.EndedAt.Sub(s.StartedAt).Seconds())
	if s.Sets == nil {
		s.Sets = []SetLog{}
	}
	if err := h.Sessions.Insert(c.Request.Context(), &s); err != nil {
		if mongo.IsDuplicateKeyError(err) { // concurrent retry
			response.Error(c, 409, "session already recorded")
			return
		}
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, s)
}

func (h Handler) listSessions(c *gin.Context) {
	limit, _ := strconv.Atoi(c.Query("limit"))
	if limit < 1 || limit > 200 {
		limit = 50
	}
	items, err := h.Sessions.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context())},
		options.Find().SetSort(bson.D{{Key: "startedAt", Value: -1}}).SetLimit(int64(limit)))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}

type ProgressPoint struct {
	Date      string  `json:"date"`
	TopWeight float64 `json:"topWeightKg"`
	Volume    float64 `json:"volume"`
}

type Progression struct {
	Exercise   string          `json:"exercise"`
	Points     []ProgressPoint `json:"points"`
	Suggestion string          `json:"suggestion"`
}

// Suggest applies simple linear progression: if the last session hit the target reps on the top set, add load.
func Suggest(lastTop float64, lastReps, targetReps int) string {
	if lastTop <= 0 {
		return "No history yet. Start light and focus on form."
	}
	if lastReps >= targetReps {
		return "Add 2.5 kg next session."
	}
	return "Repeat " + strconv.FormatFloat(lastTop, 'f', -1, 64) + " kg and aim for more reps."
}

func (h Handler) progression(c *gin.Context) {
	name := c.Query("exercise")
	if name == "" {
		response.Error(c, 400, "exercise query param required")
		return
	}
	sessions, err := h.Sessions.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context()), "sets.exercise": name},
		options.Find().SetSort(bson.D{{Key: "startedAt", Value: 1}}).SetLimit(60))
	if err != nil {
		response.ServerError(c)
		return
	}
	out := Progression{Exercise: name, Points: []ProgressPoint{}}
	var lastTop float64
	var lastReps int
	for _, s := range sessions {
		p := ProgressPoint{Date: s.StartedAt.Format("2006-01-02")}
		for _, x := range s.Sets {
			if x.Exercise != name {
				continue
			}
			p.Volume += float64(x.Reps) * x.WeightKg
			if x.WeightKg >= p.TopWeight {
				p.TopWeight = x.WeightKg
				lastReps = x.Reps
			}
		}
		lastTop = p.TopWeight
		out.Points = append(out.Points, p)
	}
	out.Suggestion = Suggest(lastTop, lastReps, 8)
	response.JSON(c, 200, out)
}
