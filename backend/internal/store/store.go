// Package store holds a tiny generic repository over a Mongo collection.
package store

import (
	"context"
	"errors"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type Repo[T any] struct{ C *mongo.Collection }

func (r Repo[T]) Insert(ctx context.Context, v *T) error {
	_, err := r.C.InsertOne(ctx, v)
	return err
}

func (r Repo[T]) InsertMany(ctx context.Context, vs []T) error {
	docs := make([]any, len(vs))
	for i := range vs {
		docs[i] = vs[i]
	}
	_, err := r.C.InsertMany(ctx, docs)
	return err
}

// Find always returns a non-nil slice so JSON encodes as [].
func (r Repo[T]) Find(ctx context.Context, filter any, opts ...*options.FindOptions) ([]T, error) {
	cur, err := r.C.Find(ctx, filter, opts...)
	if err != nil {
		return nil, err
	}
	defer cur.Close(ctx)
	out := []T{}
	if err := cur.All(ctx, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// FindOne returns (nil, nil) when nothing matches.
func (r Repo[T]) FindOne(ctx context.Context, filter any) (*T, error) {
	var v T
	err := r.C.FindOne(ctx, filter).Decode(&v)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &v, nil
}

func (r Repo[T]) DeleteOne(ctx context.Context, filter any) (bool, error) {
	res, err := r.C.DeleteOne(ctx, filter)
	if err != nil {
		return false, err
	}
	return res.DeletedCount > 0, nil
}

func (r Repo[T]) Set(ctx context.Context, filter any, fields bson.M) (bool, error) {
	res, err := r.C.UpdateOne(ctx, filter, bson.M{"$set": fields})
	if err != nil {
		return false, err
	}
	return res.MatchedCount > 0, nil
}
