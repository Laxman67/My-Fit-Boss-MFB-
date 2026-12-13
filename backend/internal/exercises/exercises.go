package exercises

import (
	"context"
	"net/url"
	"strings"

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
	Image       string             `bson:"image,omitempty" json:"image,omitempty"`
	Custom      bool               `bson:"custom" json:"custom"`
}

var MuscleGroups = []string{"chest", "back", "legs", "shoulders", "arms", "core"}

// ImageURL returns a deterministic illustrative image for an exercise name.
// Uses fixed Unsplash photo IDs (stable, no API key) selected by keyword.
func ImageURL(name string) string {
	n := strings.ToLower(strings.TrimSpace(name))
	type rule struct {
		keys []string
		url  string
	}
	rules := []rule{
		{[]string{"bench", "chest", "push-up", "push up", "fly", "crossover"}, "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?auto=format&fit=crop&w=400&h=300&q=70"},
		{[]string{"deadlift", "back", "row", "pull-up", "pull up", "pullup", "lat pulldown", "pulldown"}, "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&h=300&q=70"},
		{[]string{"squat", "leg", "lunge", "calf", "glute", "romanian"}, "https://images.unsplash.com/photo-1574680096145-d05b474e2155?auto=format&fit=crop&w=400&h=300&q=70"},
		{[]string{"shoulder", "overhead", "lateral", "rear delt", "arnold", "military"}, "https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?auto=format&fit=crop&w=400&h=300&q=70"},
		{[]string{"curl", "tricep", "arm", "dip", "skull crusher", "hammer", "pushdown"}, "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=400&h=300&q=70"},
		{[]string{"plank", "crunch", "core", "abs", "twist", "leg raise"}, "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=400&h=300&q=70"},
		{[]string{"full body", "cardio", "hiit"}, "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=400&h=300&q=70"},
		{[]string{"upper"}, "https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?auto=format&fit=crop&w=400&h=300&q=70"},
	}
	for _, r := range rules {
		for _, k := range r.keys {
			if strings.Contains(n, k) {
				return r.url
			}
		}
	}
	_ = url.QueryEscape // keep import stable if rules change
	return "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=400&h=300&q=70"
}

func withImage(e Exercise) Exercise {
	if e.Image == "" {
		e.Image = ImageURL(e.Name)
	}
	return e
}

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
	for i := range items {
		items[i] = withImage(items[i])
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
		MuscleGroup: q.MuscleGroup, Equipment: q.Equipment, Image: ImageURL(q.Name), Custom: true}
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
			all = append(all, Exercise{ID: primitive.NewObjectID(), Name: n, MuscleGroup: group, Equipment: "mixed", Image: ImageURL(n)})
		}
	}
	return h.Repo.InsertMany(ctx, all)
}
