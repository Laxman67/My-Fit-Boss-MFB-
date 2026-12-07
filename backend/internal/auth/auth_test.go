package auth

import "testing"

func TestRegisterValidation(t *testing.T) {
	ok := registerReq{Email: "a@b.co", Password: "password1", Name: "A", Sex: "male", Age: 30, HeightCm: 180, WeightKg: 80, FitnessLevel: "beginner"}
	if !ok.validate().OK() {
		t.Fatal("valid request rejected")
	}
	bad := ok
	bad.Password = "short"
	bad.Email = "x"
	if bad.validate().OK() {
		t.Fatal("invalid request accepted")
	}
}

func TestHashTokenStable(t *testing.T) {
	if hashToken("a") != hashToken("a") || hashToken("a") == hashToken("b") {
		t.Fatal("hash must be deterministic and distinct")
	}
}
