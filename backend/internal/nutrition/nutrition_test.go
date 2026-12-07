package nutrition

import (
	"testing"

	"github.com/myfitboss/api/internal/users"
)

func TestCalc(t *testing.T) {
	rice := Food{Kcal100: 130, Prot100: 2.7, Carb100: 28, Fat100: 0.3}
	m := Calc(rice, 200)
	if m.Kcal != 260 || m.Protein != 5.4 || m.Carbs != 56 || m.Fat != 0.6 {
		t.Fatalf("unexpected macros: %+v", m)
	}
}

func TestTotalsAndRemaining(t *testing.T) {
	logs := []MealLog{{Kcal: 500, Protein: 30, Carbs: 50, Fat: 10}, {Kcal: 250, Protein: 10, Carbs: 30, Fat: 5}}
	tot := Totals(logs)
	if tot.Kcal != 750 || tot.Protein != 40 {
		t.Fatalf("bad totals %+v", tot)
	}
	rem := Remaining(users.Targets{Calories: 2000, ProteinG: 150, CarbsG: 200, FatG: 60}, tot)
	if rem.Kcal != 1250 || rem.Protein != 110 {
		t.Fatalf("bad remaining %+v", rem)
	}
}
