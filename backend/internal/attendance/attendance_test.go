package attendance

import "testing"

func TestHaversine(t *testing.T) {
	// ~111.2 km per degree of latitude
	d := Haversine(0, 0, 1, 0)
	if d < 111000 || d > 111400 {
		t.Fatalf("distance %v", d)
	}
	if Haversine(22.3, 73.2, 22.3, 73.2) != 0 {
		t.Fatal("same point must be 0")
	}
}

func TestInside(t *testing.T) {
	gym := Gym{Lat: 22.3072, Lng: 73.1812, RadiusM: 100}
	if !Inside(gym, Fix{Lat: 22.3072, Lng: 73.1812, Accuracy: 10}) {
		t.Fatal("exact point must be inside")
	}
	if Inside(gym, Fix{Lat: 22.3172, Lng: 73.1812, Accuracy: 10}) { // ~1.1 km away
		t.Fatal("far point must be outside")
	}
	if Inside(gym, Fix{Lat: 22.3072, Lng: 73.1812, Accuracy: 500}) {
		t.Fatal("very poor accuracy must be rejected")
	}
}
