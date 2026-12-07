package nutrition

import (
	"context"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo/options"

	mw "github.com/myfitboss/api/internal/middleware"
	"github.com/myfitboss/api/internal/store"
	"github.com/myfitboss/api/internal/users"
	"github.com/myfitboss/api/pkg/response"
	"github.com/myfitboss/api/pkg/validator"
)

type Macros struct {
	Kcal    float64 `json:"kcal"`
	Protein float64 `json:"proteinG"`
	Carbs   float64 `json:"carbsG"`
	Fat     float64 `json:"fatG"`
}

type Food struct {
	ID       primitive.ObjectID `bson:"_id" json:"id"`
	UserID   primitive.ObjectID `bson:"userId" json:"-"` // zero = shared database
	Name     string             `bson:"name" json:"name"`
	ServingG float64            `bson:"servingG" json:"servingG"`
	Kcal100  float64            `bson:"kcal100" json:"kcal100"`
	Prot100  float64            `bson:"prot100" json:"prot100"`
	Carb100  float64            `bson:"carb100" json:"carb100"`
	Fat100   float64            `bson:"fat100" json:"fat100"`
	Fiber100 float64            `bson:"fiber100" json:"fiber100"`
}

func r1(v float64) float64 { return math.Round(v*10) / 10 }

// Calc: macros = grams/100 * per-100g value. These are estimates.
func Calc(f Food, grams float64) Macros {
	k := grams / 100
	return Macros{Kcal: r1(f.Kcal100 * k), Protein: r1(f.Prot100 * k), Carbs: r1(f.Carb100 * k), Fat: r1(f.Fat100 * k)}
}

func (m Macros) Add(o Macros) Macros {
	return Macros{r1(m.Kcal + o.Kcal), r1(m.Protein + o.Protein), r1(m.Carbs + o.Carbs), r1(m.Fat + o.Fat)}
}

type PlanItem struct {
	FoodID   string  `bson:"foodId" json:"foodId"`
	FoodName string  `bson:"foodName" json:"foodName"`
	Grams    float64 `bson:"grams" json:"grams"`
}

type PlannedMeal struct {
	Name  string     `bson:"name" json:"name"`
	Time  string     `bson:"time" json:"time"` // HH:MM
	Items []PlanItem `bson:"items" json:"items"`
}

type DietPlan struct {
	ID        primitive.ObjectID `bson:"_id" json:"id"`
	UserID    primitive.ObjectID `bson:"userId" json:"-"`
	Name      string             `bson:"name" json:"name"`
	Meals     []PlannedMeal      `bson:"meals" json:"meals"`
	Active    bool               `bson:"active" json:"active"`
	CreatedAt time.Time          `bson:"createdAt" json:"createdAt"`
}

type MealLog struct {
	ID       primitive.ObjectID `bson:"_id" json:"id"`
	UserID   primitive.ObjectID `bson:"userId" json:"-"`
	Date     string             `bson:"date" json:"date"`
	MealName string             `bson:"mealName" json:"mealName"`
	FoodID   string             `bson:"foodId" json:"foodId"`
	FoodName string             `bson:"foodName" json:"foodName"`
	Grams    float64            `bson:"grams" json:"grams"`
	Kcal     float64            `bson:"kcal" json:"kcal"`
	Protein  float64            `bson:"proteinG" json:"proteinG"`
	Carbs    float64            `bson:"carbsG" json:"carbsG"`
	Fat      float64            `bson:"fatG" json:"fatG"`
	PlanMeal int                `bson:"planMeal" json:"planMeal"` // index in active plan, -1 if ad hoc
	CreatedAt time.Time         `bson:"createdAt" json:"createdAt"`
}

func Totals(items []MealLog) Macros {
	var t Macros
	for _, i := range items {
		t = t.Add(Macros{i.Kcal, i.Protein, i.Carbs, i.Fat})
	}
	return t
}

type Handler struct {
	Foods store.Repo[Food]
	Plans store.Repo[DietPlan]
	Logs  store.Repo[MealLog]
	Users store.Repo[users.User]
}

func (h Handler) Register(r *gin.RouterGroup) {
	r.GET("/foods", h.listFoods)
	r.POST("/foods", h.createFood)
	r.GET("/diet-plans", h.listPlans)
	r.POST("/diet-plans", h.createPlan)
	r.POST("/diet-plans/{id}/activate", h.activate)
	r.DELETE("/diet-plans/{id}", h.deletePlan)
	r.POST("/diet-plans/{id}/meals/{idx}/complete", h.completeMeal)
	r.POST("/meal-logs", h.createLog)
	r.DELETE("/meal-logs/{id}", h.deleteLog)
	r.GET("/meal-logs/daily", h.daily)
	r.GET("/nutrition/report", h.report)
}

func (h Handler) listFoods(c *gin.Context) {
	f := bson.M{"userId": bson.M{"$in": bson.A{primitive.NilObjectID, mw.UserID(c.Request.Context())}}}
	if q := c.Query("q"); q != "" {
		f["name"] = bson.M{"$regex": regexp.QuoteMeta(q), "$options": "i"}
	}
	items, err := h.Foods.Find(c.Request.Context(), f, options.Find().SetSort(bson.D{{Key: "name", Value: 1}}).SetLimit(100))
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}

func (h Handler) createFood(c *gin.Context) {
	var f Food
	if !response.Decode(c, &f) {
		return
	}
	var e validator.Errors
	e.Check(len(f.Name) >= 2 && len(f.Name) <= 80, "name must be 2-80 characters")
	e.Check(validator.Between(f.ServingG, 1, 2000), "servingG must be 1-2000")
	e.Check(validator.Between(f.Kcal100, 0, 900), "kcal100 must be 0-900")
	e.Check(validator.Between(f.Prot100, 0, 100) && validator.Between(f.Carb100, 0, 100) && validator.Between(f.Fat100, 0, 100) && validator.Between(f.Fiber100, 0, 100), "macros per 100g must be 0-100")
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	f.ID, f.UserID = primitive.NewObjectID(), mw.UserID(c.Request.Context())
	if err := h.Foods.Insert(c.Request.Context(), &f); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, f)
}

func (h Handler) findFood(ctx context.Context, uid primitive.ObjectID, id string) (*Food, error) {
	oid, err := primitive.ObjectIDFromHex(id)
	if err != nil {
		return nil, nil
	}
	return h.Foods.FindOne(ctx, bson.M{"_id": oid, "userId": bson.M{"$in": bson.A{primitive.NilObjectID, uid}}})
}

func (h Handler) listPlans(c *gin.Context) {
	items, err := h.Plans.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context())})
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, items)
}

func (h Handler) createPlan(c *gin.Context) {
	var p DietPlan
	if !response.Decode(c, &p) {
		return
	}
	uid := mw.UserID(c.Request.Context())
	var e validator.Errors
	e.Check(len(p.Name) >= 1 && len(p.Name) <= 80, "name required")
	e.Check(len(p.Meals) >= 1 && len(p.Meals) <= 10, "plan needs 1-10 meals")
	for i := range p.Meals {
		m := &p.Meals[i]
		e.Check(m.Name != "" && len(m.Items) >= 1 && len(m.Items) <= 30, "each meal needs a name and 1-30 items")
		for j := range m.Items {
			it := &m.Items[j]
			e.Check(validator.Between(it.Grams, 1, 5000), "grams must be 1-5000")
			food, err := h.findFood(c.Request.Context(), uid, it.FoodID)
			if err != nil {
				response.ServerError(c)
				return
			}
			if food == nil {
				e.Check(false, "unknown food "+it.FoodID)
				continue
			}
			it.FoodName = food.Name
		}
	}
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	n, err := h.Plans.C.CountDocuments(c.Request.Context(), bson.M{"userId": uid, "active": true})
	if err != nil {
		response.ServerError(c)
		return
	}
	p.ID, p.UserID, p.Active, p.CreatedAt = primitive.NewObjectID(), uid, n == 0, time.Now().UTC()
	if err := h.Plans.Insert(c.Request.Context(), &p); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, p)
}

func (h Handler) activate(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	uid := mw.UserID(c.Request.Context())
	p, err := h.Plans.FindOne(c.Request.Context(), bson.M{"_id": id, "userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	if p == nil {
		response.Error(c, 404, "plan not found")
		return
	}
	_, _ = h.Plans.C.UpdateMany(c.Request.Context(), bson.M{"userId": uid}, bson.M{"$set": bson.M{"active": false}})
	_, _ = h.Plans.Set(c.Request.Context(), bson.M{"_id": id, "userId": uid}, bson.M{"active": true})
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

func (h Handler) newLog(uid primitive.ObjectID, date, meal string, food Food, grams float64, planMeal int) MealLog {
	m := Calc(food, grams)
	return MealLog{ID: primitive.NewObjectID(), UserID: uid, Date: date, MealName: meal, FoodID: food.ID.Hex(),
		FoodName: food.Name, Grams: grams, Kcal: m.Kcal, Protein: m.Protein, Carbs: m.Carbs, Fat: m.Fat,
		PlanMeal: planMeal, CreatedAt: time.Now().UTC()}
}

func (h Handler) createLog(c *gin.Context) {
	var q struct {
		Date, MealName, FoodID string
		Grams                  float64
	}
	if !response.Decode(c, &q) {
		return
	}
	var e validator.Errors
	e.Check(validator.Date(q.Date), "date must be YYYY-MM-DD")
	e.Check(validator.Between(q.Grams, 1, 5000), "grams must be 1-5000")
	e.Check(q.MealName != "" && len(q.MealName) <= 40, "mealName required")
	if !e.OK() {
		response.Error(c, 400, e.Message())
		return
	}
	uid := mw.UserID(c.Request.Context())
	food, err := h.findFood(c.Request.Context(), uid, q.FoodID)
	if err != nil {
		response.ServerError(c)
		return
	}
	if food == nil {
		response.Error(c, 404, "food not found")
		return
	}
	l := h.newLog(uid, q.Date, q.MealName, *food, q.Grams, -1)
	if err := h.Logs.Insert(c.Request.Context(), &l); err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 201, l)
}

// completeMeal logs every item of a planned meal (the "daily meal checklist"). Idempotent per date+meal.
func (h Handler) completeMeal(c *gin.Context) {
	id, ok := mw.ParamOID(c, "id")
	if !ok {
		return
	}
	idx, err := strconv.Atoi(c.Param("idx"))
	date := c.Query("date")
	if err != nil || !validator.Date(date) {
		response.Error(c, 400, "valid idx and date (YYYY-MM-DD) required")
		return
	}
	uid := mw.UserID(c.Request.Context())
	p, err := h.Plans.FindOne(c.Request.Context(), bson.M{"_id": id, "userId": uid})
	if err != nil {
		response.ServerError(c)
		return
	}
	if p == nil || idx < 0 || idx >= len(p.Meals) {
		response.Error(c, 404, "plan or meal not found")
		return
	}
	if n, _ := h.Logs.C.CountDocuments(c.Request.Context(), bson.M{"userId": uid, "date": date, "planMeal": idx}); n > 0 {
		response.Error(c, 409, "meal already completed for this date")
		return
	}
	meal := p.Meals[idx]
	logs := []MealLog{}
	for _, it := range meal.Items {
		food, err := h.findFood(c.Request.Context(), uid, it.FoodID)
		if err != nil {
			response.ServerError(c)
			return
		}
		if food != nil {
			logs = append(logs, h.newLog(uid, date, meal.Name, *food, it.Grams, idx))
		}
	}
	if len(logs) > 0 {
		if err := h.Logs.InsertMany(c.Request.Context(), logs); err != nil {
			response.ServerError(c)
			return
		}
	}
	response.JSON(c, 201, logs)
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
		response.Error(c, 404, "log not found")
		return
	}
	c.Status(http.StatusNoContent)
}

type Daily struct {
	Date      string        `json:"date"`
	Items     []MealLog     `json:"items"`
	Totals    Macros        `json:"totals"`
	Targets   users.Targets `json:"targets"`
	Remaining Macros        `json:"remaining"`
	Plan      *DietPlan     `json:"plan"`
	Completed []int         `json:"completedMeals"`
}

func Remaining(t users.Targets, got Macros) Macros {
	return Macros{r1(t.Calories - got.Kcal), r1(t.ProteinG - got.Protein), r1(t.CarbsG - got.Carbs), r1(t.FatG - got.Fat)}
}

func (h Handler) Day(ctx context.Context, uid primitive.ObjectID, date string) (Daily, error) {
	d := Daily{Date: date, Completed: []int{}}
	items, err := h.Logs.Find(ctx, bson.M{"userId": uid, "date": date}, options.Find().SetSort(bson.D{{Key: "createdAt", Value: 1}}))
	if err != nil {
		return d, err
	}
	d.Items, d.Totals = items, Totals(items)
	u, err := h.Users.FindOne(ctx, bson.M{"_id": uid})
	if err != nil || u == nil {
		return d, err
	}
	d.Targets, d.Remaining = u.Targets, Remaining(u.Targets, d.Totals)
	d.Plan, _ = h.Plans.FindOne(ctx, bson.M{"userId": uid, "active": true})
	seen := map[int]bool{}
	for _, i := range items {
		if i.PlanMeal >= 0 && !seen[i.PlanMeal] {
			seen[i.PlanMeal] = true
			d.Completed = append(d.Completed, i.PlanMeal)
		}
	}
	return d, nil
}

func (h Handler) daily(c *gin.Context) {
	date := c.Query("date")
	if !validator.Date(date) {
		response.Error(c, 400, "date must be YYYY-MM-DD")
		return
	}
	d, err := h.Day(c.Request.Context(), mw.UserID(c.Request.Context()), date)
	if err != nil {
		response.ServerError(c)
		return
	}
	response.JSON(c, 200, d)
}

type ReportDay struct {
	Date string `json:"date"`
	Macros
}

// report returns per-day totals for the last N days ending at `to` (nutrition reports).
func (h Handler) report(c *gin.Context) {
	to, err := time.Parse("2006-01-02", c.Query("to"))
	days, _ := strconv.Atoi(c.Query("days"))
	if err != nil || days < 1 || days > 90 {
		response.Error(c, 400, "to=YYYY-MM-DD and days=1..90 required")
		return
	}
	from := to.AddDate(0, 0, -(days - 1))
	items, err := h.Logs.Find(c.Request.Context(), bson.M{"userId": mw.UserID(c.Request.Context()),
		"date": bson.M{"$gte": from.Format("2006-01-02"), "$lte": to.Format("2006-01-02")}})
	if err != nil {
		response.ServerError(c)
		return
	}
	by := map[string][]MealLog{}
	for _, i := range items {
		by[i.Date] = append(by[i.Date], i)
	}
	out := make([]ReportDay, 0, days)
	for i := 0; i < days; i++ {
		d := from.AddDate(0, 0, i).Format("2006-01-02")
		out = append(out, ReportDay{Date: d, Macros: Totals(by[d])})
	}
	response.JSON(c, 200, out)
}

var seedFoods = []Food{
	{Name: "Chicken breast, cooked", ServingG: 120, Kcal100: 165, Prot100: 31, Carb100: 0, Fat100: 3.6},
	{Name: "Egg, whole", ServingG: 50, Kcal100: 143, Prot100: 12.6, Carb100: 0.7, Fat100: 9.5},
	{Name: "White rice, cooked", ServingG: 150, Kcal100: 130, Prot100: 2.7, Carb100: 28, Fat100: 0.3, Fiber100: 0.4},
	{Name: "Brown rice, cooked", ServingG: 150, Kcal100: 123, Prot100: 2.7, Carb100: 25.6, Fat100: 1, Fiber100: 1.6},
	{Name: "Oats, dry", ServingG: 40, Kcal100: 389, Prot100: 16.9, Carb100: 66, Fat100: 6.9, Fiber100: 10.6},
	{Name: "Banana", ServingG: 120, Kcal100: 89, Prot100: 1.1, Carb100: 23, Fat100: 0.3, Fiber100: 2.6},
	{Name: "Apple", ServingG: 180, Kcal100: 52, Prot100: 0.3, Carb100: 14, Fat100: 0.2, Fiber100: 2.4},
	{Name: "Whole milk", ServingG: 240, Kcal100: 61, Prot100: 3.2, Carb100: 4.8, Fat100: 3.3},
	{Name: "Greek yogurt, plain", ServingG: 170, Kcal100: 59, Prot100: 10, Carb100: 3.6, Fat100: 0.4},
	{Name: "Paneer", ServingG: 100, Kcal100: 296, Prot100: 18.3, Carb100: 3.6, Fat100: 22.8},
	{Name: "Dal (lentils), cooked", ServingG: 150, Kcal100: 116, Prot100: 9, Carb100: 20, Fat100: 0.4, Fiber100: 7.9},
	{Name: "Chickpeas, cooked", ServingG: 120, Kcal100: 164, Prot100: 8.9, Carb100: 27.4, Fat100: 2.6, Fiber100: 7.6},
	{Name: "Roti / chapati", ServingG: 40, Kcal100: 297, Prot100: 9.8, Carb100: 50, Fat100: 7.5, Fiber100: 4},
	{Name: "Sweet potato, baked", ServingG: 150, Kcal100: 90, Prot100: 2, Carb100: 20.7, Fat100: 0.2, Fiber100: 3.3},
	{Name: "Broccoli", ServingG: 90, Kcal100: 34, Prot100: 2.8, Carb100: 6.6, Fat100: 0.4, Fiber100: 2.6},
	{Name: "Almonds", ServingG: 28, Kcal100: 579, Prot100: 21.2, Carb100: 21.6, Fat100: 49.9, Fiber100: 12.5},
	{Name: "Peanut butter", ServingG: 32, Kcal100: 588, Prot100: 25, Carb100: 20, Fat100: 50, Fiber100: 6},
	{Name: "Olive oil", ServingG: 14, Kcal100: 884, Prot100: 0, Carb100: 0, Fat100: 100},
	{Name: "Salmon, cooked", ServingG: 120, Kcal100: 206, Prot100: 22, Carb100: 0, Fat100: 12.4},
	{Name: "Whey protein powder", ServingG: 30, Kcal100: 400, Prot100: 80, Carb100: 8, Fat100: 6},
	{Name: "Whole wheat bread", ServingG: 30, Kcal100: 252, Prot100: 12.5, Carb100: 43, Fat100: 3.5, Fiber100: 6.8},
	{Name: "Potato, boiled", ServingG: 150, Kcal100: 87, Prot100: 1.9, Carb100: 20, Fat100: 0.1, Fiber100: 1.8},
	{Name: "Tofu, firm", ServingG: 100, Kcal100: 144, Prot100: 15.8, Carb100: 3.9, Fat100: 8.7, Fiber100: 2.3},
}

func (h Handler) Seed(ctx context.Context) error {
	n, err := h.Foods.C.CountDocuments(ctx, bson.M{"userId": primitive.NilObjectID})
	if err != nil || n > 0 {
		return err
	}
	foods := make([]Food, len(seedFoods))
	for i, f := range seedFoods {
		f.ID = primitive.NewObjectID()
		foods[i] = f
	}
	return h.Foods.InsertMany(ctx, foods)
}
