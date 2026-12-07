package database

import (
	"context"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

func Connect(ctx context.Context, uri, name string) (*mongo.Client, *mongo.Database, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	c, err := mongo.Connect(ctx, options.Client().ApplyURI(uri))
	if err != nil {
		return nil, nil, err
	}
	if err := c.Ping(ctx, nil); err != nil {
		return nil, nil, err
	}
	return c, c.Database(name), nil
}

type idx struct {
	col    string
	keys   bson.D
	unique bool
	ttl    *int32
}

func asc(fields ...string) bson.D {
	d := bson.D{}
	for _, f := range fields {
		d = append(d, bson.E{Key: f, Value: 1})
	}
	return d
}

func EnsureIndexes(ctx context.Context, db *mongo.Database) error {
	zero := int32(0)
	list := []idx{
		{"users", asc("email"), true, nil},
		{"refresh_tokens", asc("hash"), true, nil},
		{"refresh_tokens", asc("expiresAt"), false, &zero},
		{"workout_plans", asc("userId"), false, nil},
		{"workout_sessions", asc("userId", "startedAt"), false, nil},
		{"workout_sessions", asc("userId", "clientId"), true, nil},
		{"diet_plans", asc("userId"), false, nil},
		{"food_items", asc("userId", "name"), false, nil},
		{"meal_logs", asc("userId", "date"), false, nil},
		{"weight_logs", asc("userId", "date"), true, nil},
		{"body_measurements", asc("userId", "date"), true, nil},
		{"progress_photos", asc("userId", "date"), false, nil},
		{"gym_locations", asc("userId"), false, nil},
		{"attendance_sessions", asc("userId", "checkInAt"), false, nil},
		{"playlists", asc("userId"), false, nil},
		{"music_tracks", asc("userId", "playlistId"), false, nil},
		{"user_settings", asc("userId"), true, nil},
	}
	for _, i := range list {
		o := options.Index().SetUnique(i.unique)
		if i.ttl != nil {
			o.SetExpireAfterSeconds(*i.ttl)
		}
		if _, err := db.Collection(i.col).Indexes().CreateOne(ctx, mongo.IndexModel{Keys: i.keys, Options: o}); err != nil {
			return err
		}
	}
	return nil
}
