package validator

import "testing"

func TestValidators(t *testing.T) {
	if !Email("a@b.co") || Email("nope") || Email("Bob <a@b.co>") {
		t.Fatal("email validation wrong")
	}
	if !Date("2026-12-06") || Date("2026-13-40") {
		t.Fatal("date validation wrong")
	}
	if !Between(5, 1, 10) || Between(11, 1, 10) {
		t.Fatal("between wrong")
	}
	var e Errors
	e.Check(false, "x")
	if e.OK() || e.Message() != "x" {
		t.Fatal("errors wrong")
	}
}
