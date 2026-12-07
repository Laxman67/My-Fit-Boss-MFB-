package analytics

import (
	"testing"
	"time"
)

func TestWeekStart(t *testing.T) {
	sun, _ := time.Parse("2006-01-02", "2026-12-06") // a Sunday
	if got := WeekStart(sun).Format("2006-01-02"); got != "2026-11-30" {
		t.Fatalf("Sunday should map to previous Monday, got %s", got)
	}
	mon, _ := time.Parse("2006-01-02", "2026-11-30")
	if got := WeekStart(mon).Format("2006-01-02"); got != "2026-11-30" {
		t.Fatalf("Monday maps to itself, got %s", got)
	}
}
