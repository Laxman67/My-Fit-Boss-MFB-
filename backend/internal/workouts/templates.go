package workouts

var schedules = map[int][]string{
	1: {"Mon"},
	2: {"Mon", "Thu"},
	3: {"Mon", "Wed", "Fri"},
	4: {"Mon", "Tue", "Thu", "Fri"},
	5: {"Mon", "Tue", "Wed", "Thu", "Fri"},
	6: {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat"},
}

type block struct {
	name      string
	exercises []string
}

var blocks = map[string][]block{
	"ppl": {
		{"Push", []string{"Barbell Bench Press", "Overhead Press", "Incline Dumbbell Press", "Lateral Raise", "Triceps Pushdown"}},
		{"Pull", []string{"Deadlift", "Pull-Up", "Barbell Row", "Face Pull", "Barbell Curl"}},
		{"Legs", []string{"Back Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"}},
	},
	"upper_lower": {
		{"Upper", []string{"Barbell Bench Press", "Barbell Row", "Overhead Press", "Lat Pulldown", "Barbell Curl", "Triceps Pushdown"}},
		{"Lower", []string{"Back Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raise"}},
	},
	"full_body": {
		{"Full Body", []string{"Back Squat", "Barbell Bench Press", "Barbell Row", "Overhead Press", "Plank"}},
	},
	"muscle": {
		{"Chest", []string{"Barbell Bench Press", "Incline Dumbbell Press", "Chest Fly", "Push-Up"}},
		{"Back", []string{"Pull-Up", "Barbell Row", "Lat Pulldown", "Seated Cable Row"}},
		{"Legs", []string{"Back Squat", "Leg Press", "Leg Curl", "Calf Raise"}},
		{"Shoulders", []string{"Overhead Press", "Lateral Raise", "Rear Delt Fly", "Arnold Press"}},
		{"Arms", []string{"Barbell Curl", "Hammer Curl", "Triceps Pushdown", "Skull Crusher"}},
	},
}

func SplitLabel(s string) string {
	switch s {
	case "ppl":
		return "Push/Pull/Legs"
	case "upper_lower":
		return "Upper/Lower"
	case "full_body":
		return "Full Body"
	case "muscle":
		return "Muscle Split"
	}
	return "Custom"
}

// Template builds a weekly schedule by cycling through the split's blocks across training days.
func Template(split string, days int) []PlanDay {
	bl := blocks[split]
	sched := schedules[days]
	out := make([]PlanDay, 0, len(sched))
	for i, d := range sched {
		b := bl[i%len(bl)]
		ex := make([]PlanExercise, 0, len(b.exercises))
		for _, n := range b.exercises {
			ex = append(ex, PlanExercise{Name: n, Sets: 3, Reps: 10})
		}
		out = append(out, PlanDay{Day: d, Name: b.name, Exercises: ex})
	}
	return out
}
