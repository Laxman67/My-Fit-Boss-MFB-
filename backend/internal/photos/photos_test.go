package photos

import (
	"bytes"
	"io"
	"testing"
	"time"

	"go.mongodb.org/mongo-driver/bson/primitive"
)

func TestSignatureBindsIDAndExpiry(t *testing.T) {
	h := Handler{Secret: []byte("0123456789abcdef0123456789abcdef"), URLTTL: time.Minute}
	a, b := primitive.NewObjectID(), primitive.NewObjectID()
	if h.sign(a, 100) == h.sign(b, 100) || h.sign(a, 100) == h.sign(a, 101) {
		t.Fatal("signature must depend on id and expiry")
	}
}

func TestLocalStorageRoundTripAndTraversal(t *testing.T) {
	s := LocalStorage{Dir: t.TempDir()}
	if _, err := s.Put("u1/p1.jpg", bytes.NewReader([]byte("hello"))); err != nil {
		t.Fatal(err)
	}
	f, err := s.Open("u1/p1.jpg")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(f)
	f.Close()
	if string(b) != "hello" {
		t.Fatal("round trip failed")
	}
	// traversal attempts must stay inside Dir
	if _, err := s.Open("../../etc/passwd"); err == nil {
		t.Fatal("traversal must not escape storage dir")
	}
}

func TestGridFSStorageRequiresDatabase(t *testing.T) {
	s := GridFSStorage{}
	if s.name() != "fs" {
		t.Fatalf("default bucket = %q, want fs", s.name())
	}
	if (GridFSStorage{Bucket: "photos"}).name() != "photos" {
		t.Fatal("custom bucket name not used")
	}
	if _, err := s.Put("u1/p1.jpg", bytes.NewReader([]byte("hello"))); err == nil {
		t.Fatal("Put must fail without a database")
	}
	if _, err := s.Open("u1/p1.jpg"); err == nil {
		t.Fatal("Open must fail without a database")
	}
	if err := s.Delete("u1/p1.jpg"); err == nil {
		t.Fatal("Delete must fail without a database")
	}
	if err := s.DeletePrefix(""); err == nil {
		t.Fatal("DeletePrefix must reject an empty prefix")
	}
}
