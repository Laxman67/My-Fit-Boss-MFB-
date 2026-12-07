package users

import (
	"context"
	"math"
	"net/http"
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

type Targets struct {
	Calories float64 `bson:"calories" json:"calories"`
	ProteinG float64 `bson:"proteinG" json:"proteinG"`
	CarbsG   float64 `bson:"carbsG" json:"carbsG"`
	FatG     float64 `bson:"fatG" json:"fatG"`
}

type User struct {
	ID             primitive.ObjectID `bson:"_id" json:"id"`
	Email          string             `bson:"email" json:"email"`
	PasswordHash   string             `bson:"passwordHash" json:"-"`
	Name           string             `bson:"name" json:"name"`
	Sex            string             `bson:"sex" json:"sex"`
	Age            int                `bson:"age" json:"age"`
	HeightCm       float64            `bson:"heightCm" json:"heightCm"`
	WeightKg       float64            `bson:"weightKg" json:"weightKg"`
	TargetWeightKg float64            `bson:"targetWeightKg" json:"targetWeightKg"`
	FitnessLevel   string             `bson:"fitnessLevel" json:"fitnessLevel"`
	Goal           string             `bson:"goal" json:"goal"`
	Split          string             `bson:"split" json:"split"`
	DaysPerWeek    int                `bson:"daysPerWeek" json:"daysPerWeek"`
	Targets        Targets            `bson:"targets" json:"targets"`
	Onboarded      bool               `bson:"onboarded" json:"onboarded"`
	CreatedAt      time.Time          `bson:"createdAt" json:"createdAt"`
}

// Patch uses pointers so only supplied fields are updated.
type Patch struct {
	Name           *string  `json:"name"`
	Sex            *string  `json:"sex"`
	Age            *int     `json:"age"`
	HeightCm       *float64 `json:"heightCm"`
	WeightKg       *float64 `json:"weightKg"`
	TargetWeightKg *float64 `json:"targetWeightKg"`
	FitnessLevel   *string  `json:"fitnessLevel"`
	Goal           *string  `json:"goal"`
	Split          *string  `json:"split"`
	DaysPerWeek    *int     `json:"daysPerWeek"`
	Targets        *Targets `json:"targets"`
	Onboarded      *bool    `json:"onboarded"`
}

var (
	Levels = []string{"beginner", "intermediate", "advanced"}
	Goals  = []string{"muscle", "fat_loss", "strength", "general"}
	Splits = []string{"ppl", "muscle", "upper_lower", "full_body", "custom"}
)

func (p Patch) Validate() validator.Errors {
	var e validator.Errors
	if p.Name != nil {
		e.Check(len(*p.Name) >= 1 && len(*p.Name) <= 80, "name must be 1-80 characters")
	}
	if p.Sex != nil {
		e.Check(validator.OneOf(*p.Sex, "male", "female"), "sex must be male or female")
	}
	if p.Age != nil {
		e.Check(*p.Age >= 13 && *p.Age <= 100, "age must be 13-100")
	}
	if p.HeightCm != nil {
		e.Check(validator.Between(*p.HeightCm, 80, 250), "heightCm must be 80-250")
	}
	if p.WeightKg != nil {
		e.Check(validator.Between(*p.WeightKg, 25, 400), "weightKg must be 25-400")
	}
	if p.TargetWeightKg != nil {
		e.Check(validator.Between(*p.TargetWeightKg, 25, 400), "targetWeightKg must be 25-400")
	}
	if p.FitnessLevel != nil {
		e.Check(validator.OneOf(*p.FitnessLevel, Levels...), "invalid fitnessLevel")
	}
	if p.Goal != nil {
		e.Check(validator.OneOf(*p.Goal, Goals...), "invalid goal")
	}
	if p.Split != nil {
		e.Check(validator.OneOf(*p.Split, Splits...), "invalid split")
	}
	if p.DaysPerWeek != nil {
		e.Check(*p.DaysPerWeek >= 1 && *p.DaysPerWeek <= 7, "daysPerWeek must be 1-7")
	}
	if p.Targets != nil {
		t := p.Targets
		e.Check(validator.Between(t.Calories, 800, 8000), "calories target must be 800-8000")
		e.Check(t.ProteinG >= 0 && t.CarbsG >= 0 && t.FatG >= 0, "macro targets cannot be negative")
	}
	return e
}

func (p Patch) Fields() bson.M {
	m := bson.M{}
	add := func(k string, v any, ok bool) {
		if ok {
			m[k] = v
		}
	}
	add("name", p.Name, p.Name != nil)
	add("sex", p.Sex, p.Sex != nil)
	add("age", p.Age, p.Age != nil)
	add("heightCm", p.HeightCm, p.HeightCm != nil)
	add("weightKg", p.WeightKg, p.WeightKg != nil)
	add("targetWeightKg", p.TargetWeightKg, p.TargetWeightKg != nil)
	add("fitnessLevel", p.FitnessLevel, p.FitnessLevel != nil)
	add("goal", p.Goal, p.Goal != nil)
	add("split", p.Split, p.Split != nil)
	add("daysPerWeek", p.DaysPerWeek, p.DaysPerWeek != nil)
	add("targets", p.Targets, p.Targets != nil)
	add("onboarded", p.Onboarded, p.Onboarded != nil)
	return m
}

// SuggestTargets estimates daily calories/macros (Mifflin-St Jeor). Values are estimates, not exact.
func SuggestTargets(u User) Targets {
	bmr := 10*u.WeightKg + 6.25*u.HeightCm - 5*float64(u.Age)
	if u.Sex == "female" {
		bmr -= 161
	} else {
		bmr += 5
	}
	factor := 1.375
	switch {
	case u.DaysPerWeek >= 5:
		factor = 1.725
	case u.DaysPerWeek >= 3:
		factor = 1.55
	}
	kcal := bmr * factor
	protPerKg := 1.8
	switch u.Goal {
	case "fat_loss":
		kcal -= 500
		protPerKg = 2.0
	case "muscle":
		kcal += 300
		protPerKg = 2.0
	case "strength":
		kcal += 150
	}
	if kcal < 1200 {
		kcal = 1200
	}
	protein := protPerKg * u.WeightKg
	fat := kcal * 0.25 / 9
	carbs := (kcal - protein*4 - fat*9) / 4
	if carbs < 0 {
		carbs = 0
	}
	r := func(v float64) float64 { return math.Round(v) }
	return Targets{Calories: r(kcal), ProteinG: r(protein), CarbsG: r(carbs), FatG: r(fat)}
}

type Settings struct {
	UserID    primitive.ObjectID `bson:"userId" json:"-"`
	Theme     string             `bson:"theme" json:"theme"` // system|light|dark
	Units     string             `bson:"units" json:"units"` // metric|imperial
	Reminders bool               `bson:"reminders" json:"reminders"`
}

type Handler struct {
	DB          *mongo.Database
	Repo        store.Repo[User]
	BeforeDelete []func(ctx context.Context, id primitive.ObjectID) error
}

// Collections owning per-user documents (keyed by "userId"), used for export and deletion.
var owned = []string{"workout_plans", "workout_sessions", "diet_plans", "meal_logs", "weight_logs",
	"body_measurements", "progress_photos", "gym_locations", "attendance_sessions", "playlists",
	"music_tracks", "user_settings", "refresh_tokens", "food_items", "exercises"}

func (h Handler) Register(r *gin.RouterGroup) {
	r.GET("/users/me", h.me)
	r.PATCH("/users/me", h.patch)
	r.GET("/users/me/targets/suggest", h.suggest)
	r.GET("/users/me/export", h.export)
	r.DELETE("/users/me", h.delete)
	r.GET("/settings", h.getSettings)
	r.PUT("/settings", h.putSettings)
}

func (h Handler) load(c *gin.Context) (*User, bool) {
	u, err := h.Repo.FindOne(c.Request.Context(), bson.M{"_id": mw.UserID(c.Request.Context())})
	if err != nil {
		response.ServerError(c)
		return nil, false
	}
	if u == nil {
		response.Error(c, http.StatusNotFound, "user not found")
		return nil, false
	}
	return u, true
}

func (h Handler) me(c *gin.Context) {
	if u, ok := h.load(c); ok {
		response.JSON(c, 200, u)
	}
}

func (h Handler) patch(c *gin.Context) {
	var p Patch
	if !response.Decode(c, &p) {
		return
	}
	if e := p.Validate(); !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	if f := p.Fields(); len(f) > 0 {
		if _, err := h.Repo.Set(c.Request.Context(), bson.M{"_id": mw.UserID(c.Request.Context())}, f); err != nil {
			response.ServerError(c)
			return
		}
	}
	h.me(c)
}

func (h Handler) suggest(c *gin.Context) {
	if u, ok := h.load(c); ok {
		response.JSON(c, 200, SuggestTargets(*u))
	}
}

func (h Handler) export(c *gin.Context) {
	u, ok := h.load(c)
	if !ok {
		return
	}
	out := bson.M{"user": u}
	for _, name := range owned {
		cur, err := h.DB.Collection(name).Find(c.Request.Context(), bson.M{"userId": u.ID})
		if err != nil {
			response.ServerError(c)
			return
		}
		var docs []bson.M
		if err := cur.All(c.Request.Context(), &docs); err != nil {
			response.ServerError(c)
			return
		}
		out[name] = docs
	}
	c.Header("Content-Disposition", `attachment; filename="my-fit-boss-export.json"`)
	response.JSON(c, 200, out)
}

func (h Handler) delete(c *gin.Context) {
	id := mw.UserID(c.Request.Context())
	for _, f := range h.BeforeDelete {
		if err := f(c.Request.Context(), id); err != nil {
			response.ServerError(c)
			return
		}
	}
	for _, name := range owned {
		if _, err := h.DB.Collection(name).DeleteMany(c.Request.Context(), bson.M{"userId": id}); err != nil {
			response.ServerError(c)
			return
		}
	}
	if _, err := h.Repo.DeleteOne(c.Request.Context(), bson.M{"_id": id}); err != nil {
		response.ServerError(c)
		return
	}
	c.Status(http.StatusNoContent)
}

func (h Handler) getSettings(c *gin.Context) {
	s := Settings{Theme: "system", Units: "metric"}
	err := h.DB.Collection("user_settings").FindOne(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context())}).Decode(&s)
	if err != nil && err != mongo.ErrNoDocuments {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, s)
}

func (h Handler) putSettings(c *gin.Context) {
	var s Settings
	if !response.Decode(c, &s) {
		return
	}
	var e validator.Errors
	e.Check(validator.OneOf(s.Theme, "system", "light", "dark"), "invalid theme")
	e.Check(validator.OneOf(s.Units, "metric", "imperial"), "invalid units")
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	s.UserID = mw.UserID(c.Request.Context())
	_, err := h.DB.Collection("user_settings").ReplaceOne(c.Request.Context(), bson.M{"userId": s.UserID}, s,
		options.Replace().SetUpsert(true))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, s)
}
