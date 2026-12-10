/**
 * Collection registry — the single list of user-owned record types.
 * Shared by the IndexedDB adapter, the Supabase adapter (table names),
 * backup/export and the schema-parity test (tests/schema.test.ts).
 */
import type * as T from "@/domain/types";

export interface CollectionMap {
  profile: T.Profile;
  settings: T.Settings;
  facts: T.Fact;
  goals: T.Goal;
  injuries: T.Injury;
  restrictions: T.MovementRestriction;
  exclusions: T.ExerciseExclusion;
  exerciseFeedback: T.ExerciseFeedback;
  conditions: T.Condition;
  allergies: T.Allergy;
  medications: T.Medication;
  medicationLogs: T.MedicationLog;
  labs: T.LabResult;
  appointments: T.Appointment;
  symptoms: T.SymptomLog;
  physioProgrammes: T.PhysioProgramme;
  physioLogs: T.PhysioLog;
  weights: T.WeightEntry;
  measurements: T.MeasurementEntry;
  photos: T.PhotoRecord;
  customFoods: T.CustomFood;
  foodEntries: T.FoodEntry;
  nutritionTargets: T.NutritionTargets;
  hydration: T.HydrationEntry;
  sleep: T.SleepEntry;
  activities: T.ActivityEntry;
  checkins: T.CheckIn;
  journal: T.JournalEntry;
  habits: T.Habit;
  habitCompletions: T.HabitCompletion;
  dayPlans: T.DayPlan;
  victories: T.Victory;
  events: T.CalendarEvent;
  programmes: T.Programme;
  workouts: T.WorkoutSession;
  historicalRecords: T.HistoricalRecord;
  mealPlans: T.MealPlan;
  groceries: T.GroceryItem;
  expenses: T.Expense;
  recFeedback: T.RecommendationFeedback;
  reviews: T.Review;
  audit: T.AuditEvent;
}

export type CollectionName = keyof CollectionMap;

export interface CollectionMeta {
  name: CollectionName;
  table: string; // Supabase table
  label: string;
  sensitivity: "standard" | "health" | "highly_sensitive";
  indexBy?: string; // date field used for range queries
  singleton?: boolean;
}

export const COLLECTIONS: CollectionMeta[] = [
  { name: "profile", table: "profiles", label: "Profile", sensitivity: "standard", singleton: true },
  { name: "settings", table: "user_settings", label: "Settings", sensitivity: "standard", singleton: true },
  { name: "facts", table: "facts", label: "What DANG IT. knows", sensitivity: "health" },
  { name: "goals", table: "goals", label: "Goals", sensitivity: "standard" },
  { name: "injuries", table: "injuries", label: "Injuries & limitations", sensitivity: "health" },
  { name: "restrictions", table: "movement_restrictions", label: "Movement restrictions", sensitivity: "health" },
  { name: "exclusions", table: "exercise_exclusions", label: "Exercise exclusions", sensitivity: "health" },
  { name: "exerciseFeedback", table: "exercise_feedback", label: "Exercise feedback", sensitivity: "health", indexBy: "on" },
  { name: "conditions", table: "health_conditions", label: "Medical conditions", sensitivity: "highly_sensitive" },
  { name: "allergies", table: "allergies", label: "Allergies", sensitivity: "health" },
  { name: "medications", table: "medications", label: "Medications", sensitivity: "highly_sensitive" },
  { name: "medicationLogs", table: "medication_logs", label: "Medication log", sensitivity: "highly_sensitive", indexBy: "on" },
  { name: "labs", table: "lab_results", label: "Laboratory results", sensitivity: "highly_sensitive", indexBy: "collectedOn" },
  { name: "appointments", table: "appointments", label: "Appointments", sensitivity: "health", indexBy: "on" },
  { name: "symptoms", table: "symptoms", label: "Symptoms", sensitivity: "highly_sensitive", indexBy: "on" },
  { name: "physioProgrammes", table: "physio_programmes", label: "Physiotherapy programmes", sensitivity: "health" },
  { name: "physioLogs", table: "physio_logs", label: "Physiotherapy log", sensitivity: "health", indexBy: "on" },
  { name: "weights", table: "weight_entries", label: "Weight", sensitivity: "health", indexBy: "on" },
  { name: "measurements", table: "body_measurements", label: "Body measurements", sensitivity: "health", indexBy: "on" },
  { name: "photos", table: "progress_photos", label: "Photos (metadata)", sensitivity: "highly_sensitive", indexBy: "on" },
  { name: "customFoods", table: "custom_foods", label: "Custom foods", sensitivity: "standard" },
  { name: "foodEntries", table: "food_entries", label: "Food log", sensitivity: "health", indexBy: "on" },
  { name: "nutritionTargets", table: "nutrition_targets", label: "Nutrition targets", sensitivity: "health" },
  { name: "hydration", table: "hydration_entries", label: "Hydration", sensitivity: "standard", indexBy: "on" },
  { name: "sleep", table: "sleep_entries", label: "Sleep", sensitivity: "health", indexBy: "on" },
  { name: "activities", table: "activity_entries", label: "Activity", sensitivity: "standard", indexBy: "on" },
  { name: "checkins", table: "daily_checkins", label: "Check-ins & mood", sensitivity: "highly_sensitive", indexBy: "on" },
  { name: "journal", table: "journal_entries", label: "Journal", sensitivity: "highly_sensitive", indexBy: "on" },
  { name: "habits", table: "habits", label: "Habits", sensitivity: "standard" },
  { name: "habitCompletions", table: "habit_completions", label: "Habit completions", sensitivity: "standard", indexBy: "on" },
  { name: "dayPlans", table: "daily_priorities", label: "Conquer Your Day", sensitivity: "standard", indexBy: "on" },
  { name: "victories", table: "achievements", label: "Victories", sensitivity: "standard", indexBy: "on" },
  { name: "events", table: "calendar_events", label: "Calendar", sensitivity: "standard", indexBy: "on" },
  { name: "programmes", table: "workout_programmes", label: "Programmes", sensitivity: "standard" },
  { name: "workouts", table: "workout_sessions", label: "Workouts", sensitivity: "standard", indexBy: "on" },
  { name: "historicalRecords", table: "historical_records", label: "Historical records", sensitivity: "standard" },
  { name: "mealPlans", table: "meal_plans", label: "Meal plans", sensitivity: "standard" },
  { name: "groceries", table: "grocery_items", label: "Groceries & pantry", sensitivity: "standard" },
  { name: "expenses", table: "expenses", label: "Personal costs", sensitivity: "standard", indexBy: "on" },
  { name: "recFeedback", table: "recommendation_feedback", label: "Recommendation feedback", sensitivity: "standard", indexBy: "on" },
  { name: "reviews", table: "reviews", label: "Weekly & monthly reviews", sensitivity: "health" },
  { name: "audit", table: "security_audit_events", label: "Security & privacy log", sensitivity: "standard" },
];

export const COLLECTION_META: Record<CollectionName, CollectionMeta> = Object.fromEntries(COLLECTIONS.map((c) => [c.name, c])) as Record<CollectionName, CollectionMeta>;

export const COLLECTION_NAMES = COLLECTIONS.map((c) => c.name);
