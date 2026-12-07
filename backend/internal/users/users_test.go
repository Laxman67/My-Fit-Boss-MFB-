package users

import "testing"

func TestSuggestTargets(t *testing.T) {
	u := User{Sex: "male", Age: 30, HeightCm: 180, WeightKg: 80, DaysPerWeek: 4, Goal: "fat_loss"}
	got := SuggestTargets(u)
	// BMR = 800+1125-150+5 = 1780; *1.55 = 2759; -500 = 2259
	if got.Calories < 2250 || got.Calories > 2270 {
		t.Fatalf("unexpected calories %v", got.Calories)
	}
	if got.ProteinG != 160 {
		t.Fatalf("unexpected protein %v", got.ProteinG)
	}
	if got.CarbsG <= 0 || got.FatG <= 0 {
		t.Fatal("macros must be positive")
	}
}

func TestPatchValidate(t *testing.T) {
	bad := 5
	if (Patch{Age: &bad}).Validate().OK() {
		t.Fatal("age 5 should be rejected")
	}
	ok := 25
	if !(Patch{Age: &ok}).Validate().OK() {
		t.Fatal("age 25 should pass")
	}
}
