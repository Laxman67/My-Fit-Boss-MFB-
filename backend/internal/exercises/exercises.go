package exercises

import (
	"context"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo/options"

	mw "github.com/myfitboss/api/internal/middleware"
	"github.com/myfitboss/api/internal/store"
	"github.com/myfitboss/api/pkg/response"
	"github.com/myfitboss/api/pkg/validator"
)

type Exercise struct {
	ID          primitive.ObjectID `bson:"_id" json:"id"`
	UserID      primitive.ObjectID `bson:"userId" json:"-"` // zero value = global library
	Name        string             `bson:"name" json:"name"`
	MuscleGroup string             `bson:"muscleGroup" json:"muscleGroup"`
	Equipment   string             `bson:"equipment" json:"equipment"`
	Custom      bool               `bson:"custom" json:"custom"`
}

var MuscleGroups = []string{"chest", "back", "legs", "shoulders", "arms", "core"}

type Handler struct{ Repo store.Repo[Exercise] }

func (h Handler) Register(r *gin.RouterGroup) {
	r.GET("/exercises", h.list)
	r.POST("/exercises", h.create)
}

func (h Handler) list(c *gin.Context) {
	f := bson.M{"userId": bson.M{"$in": bson.A{primitive.NilObjectID, mw.UserID(c.Request.Context())}}}
	if g := c.Query("muscle"); g != "" {
		f["muscleGroup"] = g
	}
	items, err := h.Repo.Find(c.Request.Context(), f, options.Find().SetSort(bson.D{{Key: "name", Value: 1}}))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}

func (h Handler) create(c *gin.Context) {
	var q struct{ Name, MuscleGroup, Equipment string }
	if !response.Decode(c, &q) {
		return
	}
	var e validator.Errors
	e.Check(len(q.Name) >= 2 && len(q.Name) <= 80, "name must be 2-80 characters")
	e.Check(validator.OneOf(q.MuscleGroup, MuscleGroups...), "invalid muscleGroup")
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	ex := Exercise{ID: primitive.NewObjectID(), UserID: mw.UserID(c.Request.Context()), Name: q.Name,
		MuscleGroup: q.MuscleGroup, Equipment: q.Equipment, Custom: true}
	if err := h.Repo.Insert(c.Request.Context(), &ex); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, ex)
}

var seed = map[string][]string{
	"chest":     {"Barbell Bench Press", "Incline Dumbbell Press", "Chest Fly", "Push-Up", "Cable Crossover"},
	"back":      {"Deadlift", "Pull-Up", "Barbell Row", "Lat Pulldown", "Seated Cable Row", "Face Pull"},
	"legs":      {"Back Squat", "Leg Press", "Romanian Deadlift", "Walking Lunge", "Leg Curl", "Leg Extension", "Calf Raise"},
	"shoulders": {"Overhead Press", "Lateral Raise", "Rear Delt Fly", "Arnold Press"},
	"arms":      {"Barbell Curl", "Hammer Curl", "Triceps Pushdown", "Skull Crusher", "Dips"},
	"core":      {"Plank", "Hanging Leg Raise", "Cable Crunch", "Russian Twist"},
}

// Seed inserts the global exercise library once.
func (h Handler) Seed(ctx context.Context) error {
	n, err := h.Repo.C.CountDocuments(ctx, bson.M{"userId": primitive.NilObjectID})
	if err != nil || n > 0 {
		return err
	}
	var all []Exercise
	for group, names := range seed {
		for _, n := range names {
			all = append(all, Exercise{ID: primitive.NewObjectID(), Name: n, MuscleGroup: group, Equipment: "mixed"})
		}
	}
	return h.Repo.InsertMany(ctx, all)
}
