package analytics

import (
	"math"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo/options"

	"github.com/myfitboss/api/internal/attendance"
	mw "github.com/myfitboss/api/internal/middleware"
	"github.com/myfitboss/api/internal/nutrition"
	"github.com/myfitboss/api/internal/store"
	"github.com/myfitboss/api/internal/users"
	"github.com/myfitboss/api/internal/weight"
	"github.com/myfitboss/api/internal/workouts"
	"github.com/myfitboss/api/pkg/response"
	"github.com/myfitboss/api/pkg/validator"
)

type Handler struct {
	Users      store.Repo[users.User]
	Plans      store.Repo[workouts.Plan]
	Sessions   store.Repo[workouts.Session]
	Weights    store.Repo[weight.Log]
	Attendance store.Repo[attendance.Session]
	Nutrition  nutrition.Handler
}

func (h Handler) Register(r *gin.RouterGroup) { r.GET("/analytics/dashboard", h.dashboard) }

type TodayWorkout struct {
	PlanID    string                  `json:"planId"`
	PlanName  string                  `json:"planName"`
	DayName   string                  `json:"dayName"`
	Exercises []workouts.PlanExercise `json:"exercises"`
}

type Dashboard struct {
	Date             string        `json:"date"`
	TodayWorkout     *TodayWorkout `json:"todayWorkout"`
	WorkoutDoneToday bool          `json:"workoutDoneToday"`
	WorkoutsThisWeek int           `json:"workoutsThisWeek"`
	Nutrition        struct {
		Totals    nutrition.Macros `json:"totals"`
		Targets   users.Targets    `json:"targets"`
		Remaining nutrition.Macros `json:"remaining"`
	} `json:"nutrition"`
	Attendance struct {
		WeekCount   int                 `json:"weekCount"`
		WeekMinutes int                 `json:"weekMinutes"`
		Active      *attendance.Session `json:"active"`
	} `json:"attendance"`
	Weight struct {
		Current  float64 `json:"currentKg"`
		Start    float64 `json:"startKg"`
		Target   float64 `json:"targetKg"`
		ChangeKg float64 `json:"changeKg"`
		BMI      float64 `json:"bmi"`
	} `json:"weight"`
}

// WeekStart returns Monday 00:00 (UTC clock of the user's local date) for the given date.
func WeekStart(d time.Time) time.Time {
	back := (int(d.Weekday()) + 6) % 7
	return d.AddDate(0, 0, -back)
}

// dashboard aggregates the home screen. The client passes its local `date` and `tz` (JS getTimezoneOffset minutes)
// because the server clock is UTC.
func (h Handler) dashboard(c *gin.Context) {
	date := c.Query("date")
	if !validator.Date(date) {
		response.Error(c, 400, "date must be YYYY-MM-DD")
		return
	}
	tz, _ := strconv.Atoi(c.Query("tz"))
	if tz < -840 || tz > 840 {
		tz = 0
	}
	ctx, uid := c.Request.Context(), mw.UserID(c.Request.Context())
	day, _ := time.Parse("2006-01-02", date)
	dayStart := day.Add(time.Duration(tz) * time.Minute) // local midnight expressed in UTC
	weekStart := WeekStart(day).Add(time.Duration(tz) * time.Minute)

	u, err := h.Users.FindOne(ctx, bson.M{"_id": uid})
	if err != nil || u == nil {
		response.ServerError(c)
		return
	}
	d := Dashboard{Date: date}

	if plan, err := h.Plans.FindOne(ctx, bson.M{"userId": uid, "active": true}); err == nil && plan != nil {
		abbr := day.Weekday().String()[:3]
		for _, pd := range plan.Days {
			if pd.Day == abbr {
				d.TodayWorkout = &TodayWorkout{PlanID: plan.ID.Hex(), PlanName: plan.Name, DayName: pd.Name, Exercises: pd.Exercises}
			}
		}
	}
	if sess, err := h.Sessions.Find(ctx, bson.M{"userId": uid, "startedAt": bson.M{"$gte": weekStart}}); err == nil {
		d.WorkoutsThisWeek = len(sess)
		for _, s := range sess {
			if !s.StartedAt.Before(dayStart) && s.StartedAt.Before(dayStart.Add(24*time.Hour)) {
				d.WorkoutDoneToday = true
			}
		}
	}
	if n, err := h.Nutrition.Day(ctx, uid, date); err == nil {
		d.Nutrition.Totals, d.Nutrition.Targets, d.Nutrition.Remaining = n.Totals, n.Targets, n.Remaining
	}
	if att, err := h.Attendance.Find(ctx, bson.M{"userId": uid, "checkInAt": bson.M{"$gte": weekStart}}); err == nil {
		for _, a := range att {
			if a.CheckOutAt == nil {
				a := a
				d.Attendance.Active = &a
				continue
			}
			d.Attendance.WeekCount++
			d.Attendance.WeekMinutes += a.DurationSec / 60
		}
	}
	d.Weight.Target = u.TargetWeightKg
	d.Weight.Current, d.Weight.Start = u.WeightKg, u.WeightKg
	if logs, err := h.Weights.Find(ctx, bson.M{"userId": uid}, options.Find().SetSort(bson.D{{Key: "date", Value: 1}})); err == nil && len(logs) > 0 {
		d.Weight.Start, d.Weight.Current = logs[0].WeightKg, logs[len(logs)-1].WeightKg
	}
	d.Weight.ChangeKg = math.Round((d.Weight.Current-d.Weight.Start)*10) / 10
	d.Weight.BMI = weight.BMI(d.Weight.Current, u.HeightCm)
	response.JSON(c, 200, d)
}
