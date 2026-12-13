package main

import (
	"context"
	"errors"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"

	"github.com/myfitboss/api/internal/analytics"
	"github.com/myfitboss/api/internal/attendance"
	"github.com/myfitboss/api/internal/auth"
	"github.com/myfitboss/api/internal/config"
	"github.com/myfitboss/api/internal/exercises"
	mw "github.com/myfitboss/api/internal/middleware"
	"github.com/myfitboss/api/internal/music"
	"github.com/myfitboss/api/internal/nutrition"
	"github.com/myfitboss/api/internal/photos"
	"github.com/myfitboss/api/internal/store"
	"github.com/myfitboss/api/internal/users"
	"github.com/myfitboss/api/internal/weight"
	"github.com/myfitboss/api/internal/workouts"
	"github.com/myfitboss/api/pkg/database"
	"github.com/myfitboss/api/pkg/logger"
	"github.com/myfitboss/api/pkg/response"
)

func repo[T any](db *mongo.Database, name string) store.Repo[T] {
	return store.Repo[T]{C: db.Collection(name)}
}

func main() {
	cfg, err := config.Load()
	if err != nil {
		println("config error:", err.Error())
		os.Exit(1)
	}
	log := logger.New(cfg.LogLevel)
	// r := gin.Default()
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	client, db, err := database.Connect(ctx, cfg.MongoURI, cfg.MongoDB)
	if err != nil {
		log.Error("mongo connect failed", "err", err)
		os.Exit(1)
	}
	defer client.Disconnect(context.Background())
	if err := database.EnsureIndexes(ctx, db); err != nil {
		log.Error("ensure indexes failed", "err", err)
		os.Exit(1)
	}

	exH := exercises.Handler{Repo: repo[exercises.Exercise](db, "exercises")}
	nutH := nutrition.Handler{Foods: repo[nutrition.Food](db, "food_items"), Plans: repo[nutrition.DietPlan](db, "diet_plans"),
		Logs: repo[nutrition.MealLog](db, "meal_logs"), Users: repo[users.User](db, "users")}
	for name, seed := range map[string]func(context.Context) error{"exercises": exH.Seed, "foods": nutH.Seed} {
		if err := seed(ctx); err != nil {
			log.Error("seed failed", "what", name, "err", err)
			os.Exit(1)
		}
	}

	var photoStore photos.Storage = photos.LocalStorage{Dir: cfg.PhotoDir}
	if cfg.PhotoStorage == "gridfs" {
		photoStore = photos.GridFSStorage{DB: db, Bucket: "photos"}
	}
	log.Info("progress photo storage", "backend", cfg.PhotoStorage)
	photoH := photos.Handler{Photos: repo[photos.Photo](db, "progress_photos"), Store: photoStore,
		Secret: cfg.JWTSecret, URLTTL: 10 * time.Minute}
	usersH := users.Handler{DB: db, Repo: repo[users.User](db, "users"), BeforeDelete: []func(context.Context, primitive.ObjectID) error{photoH.PurgeUser}}
	wH := workouts.Handler{Plans: repo[workouts.Plan](db, "workout_plans"), Sessions: repo[workouts.Session](db, "workout_sessions")}
	weightH := weight.Handler{Logs: repo[weight.Log](db, "weight_logs"), Meas: repo[weight.Measurement](db, "body_measurements")}
	attH := attendance.Handler{Gyms: repo[attendance.Gym](db, "gym_locations"), Sessions: repo[attendance.Session](db, "attendance_sessions")}
	musicH := music.Handler{Playlists: repo[music.Playlist](db, "playlists"), Tracks: repo[music.Track](db, "music_tracks")}
	anH := analytics.Handler{Users: repo[users.User](db, "users"), Plans: wH.Plans, Sessions: wH.Sessions,
		Weights: weightH.Logs, Attendance: attH.Sessions, Nutrition: nutH}
	authH := auth.New(db, cfg.JWTSecret, cfg.AccessTTL, cfg.RefreshTTL)

	health := func(c *gin.Context) {
		hctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
		defer cancel()
		if err := client.Ping(hctx, nil); err != nil {
			response.Error(c, http.StatusServiceUnavailable, "database unavailable")
			return
		}
		response.JSON(c, 200, map[string]string{"status": "ok", "time": time.Now().UTC().Format(time.RFC3339)})
	}

	gin.SetMode(gin.ReleaseMode)
	r := gin.New()
	r.Use(gin.Recovery(), mw.RequestLogger(log), mw.CORS(cfg.AllowedOrigins), mw.SecureHeaders())
	r.GET("/healthz", health)

	v1 := r.Group("/api/v1")
	{
		v1.GET("/health", health)
		authH.Register(v1, mw.RateLimit(30, time.Minute))
		photoH.RegisterPublic(v1)

		authed := v1.Group("")
		authed.Use(mw.Auth(cfg.JWTSecret), mw.RateLimit(600, time.Minute))
		{
			usersH.Register(authed)
			exH.Register(authed)
			wH.Register(authed)
			nutH.Register(authed)
			weightH.Register(authed)
			photoH.Register(authed)
			attH.Register(authed)
			musicH.Register(authed)
			anH.Register(authed)
		}
	}

	srv := &http.Server{Addr: ":" + cfg.Port, Handler: r, ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout: 30 * time.Second, WriteTimeout: 30 * time.Second, IdleTimeout: 60 * time.Second}
	go func() {
		log.Info("api listening", "port", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Error("server error", "err", err)
			stop()
		}
	}()
	<-ctx.Done()
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdown)
	log.Info("shutdown complete")
}
