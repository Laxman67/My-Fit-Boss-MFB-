package photos

import (
	"context"
	"errors"
	"io"
	"regexp"
	"time"

	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/gridfs"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// GridFSStorage keeps uploads in MongoDB, so they survive redeploys on hosts
// without a persistent disk (for example Render's free tier). Keys are unique
// (userID/photoID.ext), so a filename maps to exactly one file.
type GridFSStorage struct {
	DB     *mongo.Database
	Bucket string
}

func (g GridFSStorage) name() string {
	if g.Bucket == "" {
		return "fs"
	}
	return g.Bucket
}

func (g GridFSStorage) bucket() (*gridfs.Bucket, error) {
	if g.DB == nil {
		return nil, errors.New("photos: gridfs storage needs a database")
	}
	return gridfs.NewBucket(g.DB, options.GridFSBucket().SetName(g.name()))
}

func (g GridFSStorage) Put(key string, r io.Reader) (int64, error) {
	b, err := g.bucket()
	if err != nil {
		return 0, err
	}
	up, err := b.OpenUploadStream(key)
	if err != nil {
		return 0, err
	}
	n, err := io.Copy(up, r)
	if err != nil {
		_ = up.Abort()
		return n, err
	}
	if err := up.Close(); err != nil {
		return n, err
	}
	return n, nil
}

func (g GridFSStorage) Open(key string) (io.ReadCloser, error) {
	b, err := g.bucket()
	if err != nil {
		return nil, err
	}
	return b.OpenDownloadStreamByName(key)
}

func (g GridFSStorage) Delete(key string) error {
	return g.deleteMatching(bson.M{"filename": key})
}

// DeletePrefix removes every file whose name starts with prefix, which is how
// account deletion purges a user's photos.
func (g GridFSStorage) DeletePrefix(prefix string) error {
	if prefix == "" {
		return errors.New("photos: empty gridfs prefix")
	}
	return g.deleteMatching(bson.M{"filename": bson.M{"$regex": "^" + regexp.QuoteMeta(prefix)}})
}

func (g GridFSStorage) deleteMatching(filter bson.M) error {
	b, err := g.bucket()
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	cur, err := b.FindContext(ctx, filter)
	if err != nil {
		return err
	}
	defer cur.Close(ctx)
	var files []struct {
		ID primitive.ObjectID `bson:"_id"`
	}
	if err := cur.All(ctx, &files); err != nil {
		return err
	}
	for _, f := range files {
		if err := b.DeleteContext(ctx, f.ID); err != nil && !errors.Is(err, gridfs.ErrFileNotFound) {
			return err
		}
	}
	return nil
}
