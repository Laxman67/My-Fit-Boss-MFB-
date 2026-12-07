package weight

import "testing"

func TestBMI(t *testing.T) {
	if got := BMI(80, 180); got != 24.7 {
		t.Fatalf("BMI = %v", got)
	}
	if BMI(80, 0) != 0 {
		t.Fatal("zero height must give 0")
	}
}
