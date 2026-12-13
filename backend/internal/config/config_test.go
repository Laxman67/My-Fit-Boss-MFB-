package config

import "testing"

func TestLoadPhotoStorage(t *testing.T) {
	t.Setenv("PHOTO_STORAGE", "gridfs")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.PhotoStorage != "gridfs" {
		t.Fatalf("PhotoStorage = %q, want gridfs", cfg.PhotoStorage)
	}

	t.Setenv("PHOTO_STORAGE", "GRIDFS")
	cfg, err = Load()
	if err != nil || cfg.PhotoStorage != "gridfs" {
		t.Fatalf("case-insensitive storage: cfg=%q err=%v", cfg.PhotoStorage, err)
	}

	t.Setenv("PHOTO_STORAGE", "s3")
	if _, err := Load(); err == nil {
		t.Fatal("unknown storage backend must be rejected")
	}
}

func TestLoadPhotoStorageDefault(t *testing.T) {
	t.Setenv("PHOTO_STORAGE", "")
	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.PhotoStorage != "local" {
		t.Fatalf("default PhotoStorage = %q, want local", cfg.PhotoStorage)
	}
}
