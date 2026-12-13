export interface Targets { calories: number; proteinG: number; carbsG: number; fatG: number }
export interface User {
  id: string; email: string; name: string; sex: string; age: number; heightCm: number; weightKg: number;
  targetWeightKg: number; fitnessLevel: string; goal: string; split: string; daysPerWeek: number;
  targets: Targets; onboarded: boolean;
}
export interface AuthResponse { accessToken: string; refreshToken: string; user: User }
export interface Exercise { id: string; name: string; muscleGroup: string; equipment: string; custom: boolean; image?: string }
export interface PlanExercise { name: string; sets: number; reps: number }
export interface PlanDay { day: string; name: string; exercises: PlanExercise[] }
export interface WorkoutPlan { id: string; name: string; split: string; days: PlanDay[]; active: boolean }
export interface SetLog { exercise: string; setNo: number; reps: number; weightKg: number }
export interface WorkoutSession {
  id?: string; clientId: string; name: string; planId: string; startedAt: string; endedAt: string;
  durationSec?: number; sets: SetLog[];
}
export interface Progression { exercise: string; points: { date: string; topWeightKg: number; volume: number }[]; suggestion: string }
export interface Macros { kcal: number; proteinG: number; carbsG: number; fatG: number }
export interface Food { id: string; name: string; servingG: number; kcal100: number; prot100: number; carb100: number; fat100: number; fiber100: number }
export interface PlanItem { foodId: string; foodName?: string; grams: number }
export interface PlannedMeal { name: string; time: string; items: PlanItem[] }
export interface DietPlan { id: string; name: string; meals: PlannedMeal[]; active: boolean }
export interface MealLog { id: string; date: string; mealName: string; foodName: string; grams: number; kcal: number; proteinG: number; carbsG: number; fatG: number; planMeal: number }
export interface Daily { date: string; items: MealLog[]; totals: Macros; targets: Targets; remaining: Macros; plan: DietPlan | null; completedMeals: number[] }
export interface ReportDay extends Macros { date: string }
export interface WeightLog { id: string; date: string; weightKg: number }
export interface Measurement { id?: string; date: string; chestCm: number; waistCm: number; hipsCm: number; armCm: number; thighCm: number }
export interface Photo { id: string; date: string; pose: string; contentType: string; size: number; url: string }
export interface Gym { id: string; name: string; lat: number; lng: number; radiusM: number }
export interface AttendanceSession { id: string; gymId: string; gymName: string; checkInAt: string; checkOutAt: string | null; durationSec: number }
export interface Track { id: string; playlistId: string; title: string; artist: string; source: 'url' | 'local'; url: string; localKey: string }
export interface Playlist { id: string; name: string; tracks: Track[] }
export interface Settings { theme: 'system' | 'light' | 'dark'; units: 'metric' | 'imperial'; reminders: boolean }
export interface Dashboard {
  date: string;
  todayWorkout: { planId: string; planName: string; dayName: string; exercises: PlanExercise[] } | null;
  workoutDoneToday: boolean; workoutsThisWeek: number;
  nutrition: { totals: Macros; targets: Targets; remaining: Macros };
  attendance: { weekCount: number; weekMinutes: number; active: AttendanceSession | null };
  weight: { currentKg: number; startKg: number; targetKg: number; changeKg: number; bmi: number };
}
