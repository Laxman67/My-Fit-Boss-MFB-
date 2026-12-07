package config

import (
	"errors"
	"os"
	"strings"
	"time"
)

type Config struct {
	Port           string
	MongoURI       string
	MongoDB        string
	JWTSecret      []byte
	PhotoDir       string
	AllowedOrigins []string
	LogLevel       string
	AccessTTL      time.Duration
	RefreshTTL     time.Duration
}

func get(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func Load() (Config, error) {
	secret := os.Getenv("JWT_SECRET")
	if len(secret) < 32 {
		return Config{}, errors.New("JWT_SECRET must be set and at least 32 characters")
	}
	return Config{
		Port:           get("PORT", "8080"),
		MongoURI:       get("MONGO_URI", "mongodb://localhost:27017"),
		MongoDB:        get("MONGO_DB", "myfitboss"),
		JWTSecret:      []byte(secret),
		PhotoDir:       get("PHOTO_DIR", "./data/photos"),
		AllowedOrigins: strings.Split(get("ALLOWED_ORIGINS", "http://localhost:4200"), ","),
		LogLevel:       get("LOG_LEVEL", "info"),
		AccessTTL:      15 * time.Minute,
		RefreshTTL:     30 * 24 * time.Hour,
	}, nil
}
