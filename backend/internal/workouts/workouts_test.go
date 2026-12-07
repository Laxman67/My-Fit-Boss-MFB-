package workouts

import "testing"

func TestTemplate(t *testing.T) {
	for _, split := range []string{"ppl", "muscle", "upper_lower", "full_body"} {
		for d := 1; d <= 6; d++ {
			days := Template(split, d)
			if len(days) != d {
				t.Fatalf("%s/%d: got %d days", split, d, len(days))
			}
			for _, day := range days {
				if len(day.Exercises) == 0 {
					t.Fatalf("%s/%d: empty day", split, d)
				}
			}
		}
	}
	if Template("ppl", 4)[3].Name != "Push" {
		t.Fatal("ppl should cycle back to Push on the 4th day")
	}
}

func TestValidPlan(t *testing.T) {
	good := Plan{Name: "x", Split: "ppl", Days: Template("ppl", 3)}
	if !validPlan(good).OK() {
		t.Fatal("generated plan must validate")
	}
	bad := Plan{Name: "", Split: "nope"}
	if validPlan(bad).OK() {
		t.Fatal("invalid plan accepted")
	}
}

func TestSuggest(t *testing.T) {
	if Suggest(0, 0, 8) == "" || Suggest(60, 8, 8) != "Add 2.5 kg next session." {
		t.Fatal("unexpected suggestion")
	}
}
