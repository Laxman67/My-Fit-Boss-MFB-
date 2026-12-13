package photos

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"os"
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

// Set TEST_MONGO_URI (for example mongodb://localhost:27017) to run this.
// CI without a MongoDB skips it.
func TestGridFSStorageRoundTrip(t *testing.T) {
	uri := os.Getenv("TEST_MONGO_URI")
	if uri == "" {
		t.Skip("set TEST_MONGO_URI to run the GridFS integration test")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	client, err := mongo.Connect(ctx, options.Client().ApplyURI(uri))
	if err != nil {
		t.Fatal(err)
	}
	defer client.Disconnect(context.Background())
	if err := client.Ping(ctx, nil); err != nil {
		t.Fatal(err)
	}
	db := client.Database(fmt.Sprintf("myfitboss_photos_test_%d", time.Now().UnixNano()))
	defer db.Drop(context.Background())

	s := GridFSStorage{DB: db, Bucket: "photos_test"}
	put := func(key, body string) {
		t.Helper()
		if n, err := s.Put(key, bytes.NewReader([]byte(body))); err != nil || n != int64(len(body)) {
			t.Fatalf("Put(%q) = %d, %v", key, n, err)
		}
	}
	read := func(key, want string) {
		t.Helper()
		f, err := s.Open(key)
		if err != nil {
			t.Fatalf("Open(%q): %v", key, err)
		}
		defer f.Close()
		b, err := io.ReadAll(f)
		if err != nil {
			t.Fatalf("read %q: %v", key, err)
		}
		if string(b) != want {
			t.Fatalf("read %q = %q, want %q", key, b, want)
		}
	}

	put("u1/a.jpg", "alpha")
	put("u1/b.jpg", "beta")
	put("u2/c.jpg", "gamma")
	read("u1/a.jpg", "alpha")
	read("u2/c.jpg", "gamma")

	if err := s.Delete("u1/a.jpg"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Open("u1/a.jpg"); err == nil {
		t.Fatal("deleted photo is still readable")
	}
	read("u1/b.jpg", "beta")

	if err := s.DeletePrefix("u1"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Open("u1/b.jpg"); err == nil {
		t.Fatal("prefix delete left a file behind")
	}
	read("u2/c.jpg", "gamma")

	if err := s.Delete("missing.jpg"); err != nil {
		t.Fatalf("deleting a missing file should be a no-op: %v", err)
	}
}
