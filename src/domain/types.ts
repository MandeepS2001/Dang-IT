/**
 * DANG IT. domain model.
 *
 * Every user-owned record carries an `id`, timestamps and — where the
 * information is about the person — a provenance so the app never confuses
 * what the user said, what a clinician confirmed and what is merely unknown.
 */

export type ISODate = string; // YYYY-MM-DD in the user's local time zone
export type ISODateTime = string; // full ISO-8601 instant (UTC)

export type Provenance =
  | "explicit" // the person typed/selected it
  | "user_confirmed" // extracted/imported then confirmed by the person
  | "clinician_confirmed"
  | "physio_provided"
  | "imported"
  | "temporary"
  | "potential_pattern"
  | "unconfirmed"
  | "unknown";

export const PROVENANCE_LABEL: Record<Provenance, string> = {
  explicit: "You told DANG IT.",
  user_confirmed: "Confirmed by you",
  clinician_confirmed: "Confirmed by a clinician",
  physio_provided: "Provided by your physiotherapist",
  imported: "Imported",
  temporary: "Temporary",
  potential_pattern: "Possible pattern (unconfirmed)",
  unconfirmed: "Awaiting confirmation",
  unknown: "Unknown",
};

export interface BaseRecord {
  id: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type Side = "left" | "right" | "both" | "none";

// ---------------------------------------------------------------- profile ---

export type CoachingStyle =
  | "gentle"
  | "practical"
  | "energetic"
  | "structured"
  | "performance"
  | "reflective"
  | "minimal"
  | "data"
  | "adaptive"
  | "balanced";

export interface Units {
  weight: "kg" | "lb";
  length: "cm" | "in";
  energy: "kcal" | "kJ";
  distance: "km" | "mi";
  volume: "ml" | "floz";
}

export interface DaySchedule {
  working: boolean;
  start?: string; // HH:mm
  end?: string; // HH:mm (may be earlier than start for overnight shifts)
  note?: string;
}

/** 0 = Sunday … 6 = Saturday (JS Date convention) */
export type WeekSchedule = Record<0 | 1 | 2 | 3 | 4 | 5 | 6, DaySchedule>;

export interface SleepSchedule {
  usualBedtime?: string;
  usualWake?: string;
  targetBedtime?: string;
  targetWake?: string;
  /** minutes per week to shift bedtime towards target */
  stepMinutesPerWeek: number;
  adjustmentStartedOn?: ISODate;
  sleepsDuringDay?: boolean;
}

export interface Profile extends BaseRecord {
  preferredName: string;
  dateOfBirth?: ISODate; // only when confirmed
  birthdayMonthDay?: string; // MM-DD when year unknown
  ageAtSetup?: number;
  ageRecordedOn?: ISODate;
  heightCm?: number;
  /** Used only for physiological equations, optional. */
  sexForCalculations?: "male" | "female" | "unspecified";
  genderIdentity?: string;
  timeZone: string;
  locale: string;
  region: string; // ISO country code — drives emergency info
  locationLabel?: string;
  currency: string;
  units: Units;
  coachingStyle: CoachingStyle;
  goals: string[]; // GoalKey list chosen at onboarding (detailed goals live in Goal records)
  experience?: ExperienceLevel;
  healthDisclosure: "not_answered" | "none_reported" | "some_reported" | "prefer_not";
  onboardingCompletedAt?: ISODateTime;
  onboardingStep?: number;
  workSchedule: WeekSchedule;
  sleepSchedule: SleepSchedule;
  equipment: EquipmentKey[];
  environments: Environment[];
  ageVerifiedAdult: boolean;
}

export type ExperienceLevel =
  | "new"
  | "beginner"
  | "recreational"
  | "previously_active"
  | "returning"
  | "intermediate"
  | "experienced"
  | "competitive"
  | "returning_injury"
  | "supervised";

export type Environment = "gym" | "home" | "outdoors" | "work" | "pool";

export type EquipmentKey =
  | "none"
  | "gym_machines"
  | "cables"
  | "dumbbells"
  | "barbell"
  | "kettlebell"
  | "bands"
  | "treadmill"
  | "stationary_bike"
  | "rower"
  | "bench"
  | "chair"
  | "wall"
  | "mat"
  | "pool";

// ---------------------------------------------------------------- facts -----

export type FactDomain =
  | "personal"
  | "lifestyle"
  | "nutrition"
  | "training"
  | "wellbeing"
  | "health"
  | "aspiration"
  | "preference";

/** A single piece of knowledge about the person, with provenance. */
export interface Fact extends BaseRecord {
  domain: FactDomain;
  key: string;
  label: string;
  value: string;
  provenance: Provenance;
  status: "active" | "awaiting_confirmation" | "archived";
  source?: string;
  confidence?: "high" | "medium" | "low";
  expiresOn?: ISODate; // for temporary context
}

// ---------------------------------------------------------------- goals -----

export type GoalCategory =
  | "weight"
  | "measurements"
  | "strength"
  | "endurance"
  | "mobility"
  | "balance"
  | "sleep"
  | "nutrition"
  | "hydration"
  | "movement"
  | "confidence"
  | "energy"
  | "medical"
  | "rehab"
  | "wellbeing"
  | "custom";

export interface Milestone {
  id: string;
  label: string;
  target?: number;
  achievedOn?: ISODate;
  note?: string;
}

export interface Goal extends BaseRecord {
  title: string;
  category: GoalCategory;
  why?: string;
  priority: number; // 1 = highest
  status: "active" | "paused" | "archived" | "achieved";
  numeric?: { unit: string; start?: number; target?: number; direction: "decrease" | "increase" | "maintain" };
  targetDate?: ISODate;
  milestones: Milestone[];
  notes?: string;
}

// --------------------------------------------------- body, injuries, rules ---

export type BodyRegion =
  | "head"
  | "neck"
  | "upper_back"
  | "lower_back"
  | "spine"
  | "shoulder"
  | "elbow"
  | "wrist"
  | "hand"
  | "chest"
  | "abdomen"
  | "hip"
  | "glutes"
  | "knee"
  | "ankle"
  | "foot"
  | "other";

export type InjuryStatus =
  | "active"
  | "improving"
  | "long_term"
  | "intermittent"
  | "under_assessment"
  | "recovering"
  | "resolved"
  | "aggravated";

export interface Injury extends BaseRecord {
  name: string;
  description?: string;
  regions: { region: BodyRegion; side: Side }[];
  onset?: string;
  cause?: string;
  confirmedDiagnosis?: string;
  symptoms?: string;
  severity?: number; // 0-10
  aggravatingMovements?: string;
  comfortableActivities?: string;
  treatment?: string;
  notes?: string;
  status: InjuryStatus;
  provenance: Provenance;
  lastReviewedOn?: ISODate;
  history: { at: ISODateTime; status: InjuryStatus; note?: string }[];
}

/**
 * Movement demand keys. Each exercise records a level for every demand it
 * places on the body; each restriction caps one demand.
 */
export type DemandKey =
  | "wrist_loading"
  | "wrist_extension_loaded"
  | "wrist_flexion_loaded"
  | "grip"
  | "hand_supported_bodyweight"
  | "forearm_support"
  | "shoulder_elevation"
  | "shoulder_rotation"
  | "overhead"
  | "shoulder_pressing"
  | "neck_loading"
  | "neck_movement"
  | "spinal_loading"
  | "spinal_flexion"
  | "spinal_extension"
  | "spinal_rotation"
  | "hip_loading"
  | "knee_loading"
  | "ankle_loading"
  | "balance"
  | "coordination"
  | "impact"
  | "cardio"
  | "floor_transfer"
  | "standing"
  | "range_of_motion";

/** 0 none · 1 low · 2 moderate · 3 high */
export type DemandLevel = 0 | 1 | 2 | 3;

export const DEMAND_LEVEL_LABEL: Record<DemandLevel, string> = { 0: "none", 1: "low", 2: "moderate", 3: "high" };

export type ConstraintKind = "hard" | "conditional";
export type ConstraintSource = "self" | "clinician" | "physio" | "system";

export interface MovementRestriction extends BaseRecord {
  label: string;
  demand: DemandKey;
  side: Side;
  /** highest level of this demand that is acceptable. 0 means "avoid entirely". */
  maxLevel: DemandLevel;
  kind: ConstraintKind;
  source: ConstraintSource;
  sourceDetail?: string;
  conditions?: string; // for conditional constraints
  injuryId?: string;
  status: "active" | "inactive";
  validFrom?: ISODate;
  validUntil?: ISODate;
  lastReviewedOn?: ISODate;
  provenance: Provenance;
}

export interface ExerciseExclusion extends BaseRecord {
  exerciseId: string;
  reason: string;
  permanent: boolean;
  source: ConstraintSource;
}

export interface ExerciseFeedback extends BaseRecord {
  exerciseId: string;
  on: ISODate;
  kind: "enjoyed" | "discomfort" | "too_hard" | "too_easy" | "disliked" | "not_possible" | "equipment";
  region?: BodyRegion;
  side?: Side;
  note?: string;
}

// ---------------------------------------------------------------- health ----

export type SupportLevel = "record_only" | "general_wellness" | "clinician_guidance_required" | "outside_capabilities";

export interface Condition extends BaseRecord {
  name: string;
  category: string;
  diagnosisConfirmed: boolean;
  provenance: Provenance;
  notes?: string;
  status: "active" | "managed" | "resolved" | "under_assessment";
  trackers: string[]; // e.g. ["asthma", "thyroid"]
}

export interface Allergy extends BaseRecord {
  allergen: string; // canonical allergen key
  label: string;
  type: "allergy" | "intolerance";
  severity?: "mild" | "moderate" | "severe" | "unknown";
  confirmed: boolean;
  notes?: string;
}

export type DoseUnit = "mcg" | "mg" | "g" | "ml" | "units" | "puffs" | "tablets" | "other";

export interface Medication extends BaseRecord {
  name: string;
  brand?: string;
  dose?: number;
  unit?: DoseUnit;
  /** Dose and unit verified from prescription or packaging. Reminders stay off until true. */
  verified: boolean;
  verificationNote?: string;
  purpose?: string;
  frequency?: string;
  scheduleTimes: string[]; // HH:mm
  instructions?: string;
  foodInstructions?: string;
  prescriber?: string;
  startedOn?: string;
  endedOn?: string;
  refillOn?: ISODate;
  status: "active" | "stopped" | "paused" | "history";
  remindersEnabled: boolean;
  kind: "prescription" | "otc" | "supplement" | "inhaler_preventer" | "inhaler_reliever" | "other";
  history: { at: ISODateTime; change: string; directedBy?: string }[];
  sideEffects?: string;
  stopReason?: string;
}

export interface MedicationLog extends BaseRecord {
  medicationId: string;
  on: ISODate;
  time?: string;
  state: "taken" | "missed" | "skipped";
  note?: string;
}

export interface LabResult extends BaseRecord {
  test: string;
  collectedOn: ISODate;
  value: string; // keep as text to preserve "<0.01" etc.
  numericValue?: number;
  unit: string;
  refLow?: number;
  refHigh?: number;
  refText?: string;
  refSource?: string;
  clinicianComment?: string;
  followUpOn?: ISODate;
  notes?: string;
  provenance: Provenance;
}

export interface Appointment extends BaseRecord {
  title: string;
  kind: "gp" | "physio" | "dietitian" | "specialist" | "blood_test" | "other";
  on: ISODate;
  time?: string;
  with?: string;
  location?: string;
  questions: string[];
  notes?: string;
  outcome?: string;
}

export interface SymptomType {
  key: string;
  label: string;
}

export interface SymptomLog extends BaseRecord {
  at: ISODateTime;
  on: ISODate;
  region?: BodyRegion | "general" | "breathing" | "digestive";
  side?: Side;
  severity: number; // 0-10
  qualities: string[];
  redFlags: string[];
  context?: "before_exercise" | "during_exercise" | "after_exercise" | "daily" | "night";
  durationMinutes?: number;
  aggravatedBy?: string;
  associatedWith?: string; // e.g. "compression vest" — association, not causation
  notes?: string;
  tracker?: string; // asthma | reflux | thyroid | wrist ...
}

export interface PhysioExercise {
  id: string;
  name: string;
  instructions?: string;
  sets?: number;
  reps?: number;
  holdSeconds?: number;
  durationMinutes?: number;
  frequency?: string;
  resistance?: string;
  restSeconds?: number;
  precautions?: string;
  symptomThreshold?: string;
  videoNote?: string;
}

export interface PhysioProgramme extends BaseRecord {
  title: string;
  clinician?: string;
  prescribedOn?: ISODate;
  followUpOn?: ISODate;
  status: "active" | "completed" | "paused";
  exercises: PhysioExercise[];
  notes?: string;
  questions: string[];
  provenance: Provenance;
}

export interface PhysioLog extends BaseRecord {
  programmeId: string;
  exerciseId: string;
  on: ISODate;
  completed: boolean;
  symptomsBefore?: number;
  symptomsDuring?: number;
  symptomsAfter?: number;
  note?: string;
}

// -------------------------------------------------------------- tracking ----

export interface WeightEntry extends BaseRecord {
  at: ISODateTime;
  on: ISODate;
  kg: number;
  conditions?: "morning_fasted" | "morning" | "evening" | "other";
  notes?: string;
  source: "manual" | "import" | "baseline";
}

export interface MeasurementEntry extends BaseRecord {
  on: ISODate;
  site: string;
  value: number;
  unit: "cm" | "%" | "kg";
  source?: string;
  notes?: string;
}

export interface PhotoRecord extends BaseRecord {
  on: ISODate;
  category: "front" | "side" | "back" | "face" | "gym" | "clothing" | "custom" | "wrist" | "meal" | "other";
  notes?: string;
  favourite: boolean;
  mime: string;
  bytes: number;
  width?: number;
  height?: number;
  /** blob is kept in a separate store and never cached by the service worker */
}

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack" | "drink" | "other";

export interface Nutrients {
  kcal?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fibre?: number;
  sugar?: number;
  sodium?: number;
}

export interface FoodItem extends Nutrients {
  id: string;
  name: string;
  brand?: string;
  serving: string;
  servingGrams?: number;
  tags: string[];
  allergens: string[];
  allergenCertainty: "typical" | "declared" | "unknown";
  source: string;
  verification: "verified" | "estimated" | "user_entered" | "imported" | "unconfirmed";
  storage?: "shelf_stable" | "refrigerated" | "frozen" | "buy_and_eat";
  costEstimate?: number;
}

export interface CustomFood extends BaseRecord, Omit<FoodItem, "id"> {}

export interface FoodEntry extends BaseRecord, Nutrients {
  on: ISODate;
  at?: ISODateTime;
  slot: MealSlot;
  name: string;
  foodId?: string;
  quantity: number;
  serving: string;
  verification: FoodItem["verification"];
  source?: string;
  notes?: string;
}

export interface HydrationEntry extends BaseRecord {
  on: ISODate;
  at: ISODateTime;
  ml: number;
  beverage: string;
}

export interface SleepEntry extends BaseRecord {
  on: ISODate; // the date the person woke up
  bedtime?: string; // HH:mm
  wake?: string; // HH:mm
  durationMinutes?: number;
  quality?: number; // 1-5
  awakenings?: number;
  morningEnergy?: number;
  napMinutes?: number;
  snoringReported?: boolean;
  morningHeadache?: boolean;
  observedPauses?: boolean;
  daytimeSleepiness?: number;
  caffeineLast?: string;
  lastMeal?: string;
  lastScreen?: string;
  notes?: string;
}

export interface ActivityEntry extends BaseRecord {
  on: ISODate;
  kind: "steps" | "walk" | "treadmill" | "bike" | "cycle_outdoor" | "swim" | "wheel" | "movement_break" | "driving" | "other";
  steps?: number;
  minutes?: number;
  distanceKm?: number;
  notes?: string;
  source: "manual" | "import";
}

export interface CheckIn extends BaseRecord {
  on: ISODate;
  sleepQuality?: number; // 1-5
  physicalEnergy?: number; // 1-10
  mentalEnergy?: number;
  mood?: number;
  motivation?: number;
  stress?: number;
  confidence?: number;
  soreness?: number; // 0-10
  discomfort?: number; // 0-10
  discomfortRegion?: string;
  unwell?: boolean;
  availableMinutes?: number;
  successLooksLike?: string;
  tags: string[];
  symptomFlags: string[]; // condition-specific quick flags e.g. "asthma_symptoms"
  note?: string;
}

export interface JournalEntry extends BaseRecord {
  on: ISODate;
  title?: string;
  body: string;
  kind: "daily" | "note" | "gym" | "nutrition" | "medical" | "work" | "achievement" | "difficult";
  tags: string[];
  favourite: boolean;
  prompt?: string;
}

export interface Habit extends BaseRecord {
  title: string;
  frequency: "daily" | "weekly" | "days";
  days?: number[]; // 0-6 for "days"
  timesPerWeek?: number;
  target?: number;
  unit?: string;
  startOn: ISODate;
  status: "active" | "paused" | "archived";
  reminderTime?: string;
  notes?: string;
}

export interface HabitCompletion extends BaseRecord {
  habitId: string;
  on: ISODate;
  value?: number;
}

export interface Priority {
  id: string;
  text: string;
  done: boolean;
  partial?: boolean;
  origin: "suggested" | "custom";
  reason?: string;
}

export interface DayPlan extends BaseRecord {
  on: ISODate;
  priorities: Priority[];
  reflection?: string;
  closedAt?: ISODateTime;
}

export interface Victory extends BaseRecord {
  on: ISODate;
  text: string;
  reflection?: string;
}

export interface CalendarEvent extends BaseRecord {
  title: string;
  category: "work" | "gym" | "rest" | "physio" | "medical" | "blood_test" | "refill" | "meal_planning" | "groceries" | "business" | "job" | "personal" | "other";
  on: ISODate;
  start?: string;
  end?: string;
  recurrence?: "none" | "daily" | "weekly" | "weekdays" | "monthly";
  until?: ISODate;
  notes?: string;
}

// -------------------------------------------------------------- training ----

export interface ProgrammeSlot {
  id: string;
  exerciseId: string;
  sets?: number;
  reps?: string;
  minutes?: string;
  note?: string;
}

export interface ProgrammeDay {
  id: string;
  label: string;
  weekday?: number; // 0-6
  optional?: boolean;
  slots: ProgrammeSlot[];
  note?: string;
}

export interface Programme extends BaseRecord {
  name: string;
  description?: string;
  phase?: string;
  status: "active" | "draft" | "archived";
  provisional: boolean;
  rules: string[];
  days: ProgrammeDay[];
  weeksNote?: string;
}

export interface SetLog {
  id: string;
  kind: "warmup" | "working";
  reps?: number;
  kg?: number;
  seconds?: number;
  distanceKm?: number;
  rpe?: number;
  rir?: number;
  done: boolean;
  completedAt?: ISODateTime;
}

export interface WorkoutExerciseLog {
  id: string;
  exerciseId: string;
  sets: SetLog[];
  notes?: string;
  painNote?: string;
  skipped?: boolean;
  swappedFrom?: string;
  swapReason?: string;
}

export interface WorkoutSession extends BaseRecord {
  on: ISODate;
  title: string;
  programmeId?: string;
  dayId?: string;
  startedAt: ISODateTime;
  pausedAt?: ISODateTime;
  pausedMs: number;
  endedAt?: ISODateTime;
  status: "active" | "completed" | "ended_early";
  exercises: WorkoutExerciseLog[];
  notes?: string;
  lowEnergyVersion?: boolean;
}

export interface HistoricalRecord extends BaseRecord {
  exerciseId: string;
  description: string; // free text describing a past performance
  approxDate?: string;
  note?: string;
}

// ------------------------------------------------------ nutrition planning --

export interface NutritionTargets extends BaseRecord {
  mode: "full" | "protein" | "structure" | "hydration" | "balanced" | "journal" | "clinician" | "none";
  kcal?: number;
  protein?: number;
  proteinRange?: [number, number];
  carbs?: number;
  fat?: number;
  fibre?: number;
  waterMl?: number;
  waterMlMax?: number;
  slotAllocation?: Partial<Record<MealSlot | "flexible", number>>;
  basis?: string;
  provenance: Provenance;
  clinicianDirected: boolean;
  addExerciseCalories: boolean;
  restrictionConcern: boolean; // eating-disorder pathway — disables deficits
}

export interface MealPlanItem {
  id: string;
  on: ISODate;
  slot: MealSlot;
  templateId?: string;
  name: string;
  done?: boolean;
}

export interface MealPlan extends BaseRecord {
  weekOf: ISODate;
  items: MealPlanItem[];
  name?: string;
}

export interface GroceryItem extends BaseRecord {
  name: string;
  category: string;
  quantity?: string;
  estPrice?: number;
  actualPrice?: number;
  store?: string;
  purchased: boolean;
  inPantry?: boolean;
  expiresOn?: ISODate;
  favourite?: boolean;
  fromPlan?: boolean;
}

export interface Expense extends BaseRecord {
  on: ISODate;
  category: "groceries" | "takeaway" | "gym" | "equipment" | "supplements" | "medication" | "healthcare" | "other";
  amount: number;
  note?: string;
}

// -------------------------------------------------------------- settings ----

export type DashboardCardKey =
  | "conquer"
  | "next_action"
  | "readiness"
  | "checkin"
  | "nutrition"
  | "hydration"
  | "weight"
  | "sleep"
  | "activity"
  | "workout"
  | "physio"
  | "medications"
  | "habits"
  | "appointments"
  | "mood"
  | "victories";

export type AIScope =
  | "goals"
  | "schedule"
  | "workouts"
  | "nutrition"
  | "activity"
  | "sleep"
  | "health"
  | "medication"
  | "injuries"
  | "journal"
  | "photos"
  | "wellbeing";

export interface Settings extends BaseRecord {
  theme: "dark" | "light" | "system";
  contrast: "standard" | "high";
  textScale: 1 | 1.125 | 1.25 | 1.5;
  reducedMotion: "system" | "reduce" | "allow";
  accent: "lime" | "sky" | "violet" | "amber";
  dashboard: { key: DashboardCardKey; visible: boolean; size: "s" | "m" | "l" }[];
  shortcuts: string[];
  noNumbers: { weight: boolean; calories: boolean; bmi: boolean; streaks: boolean; photos: boolean };
  features: {
    weight: boolean;
    photos: boolean;
    nutrition: boolean;
    bmi: boolean;
    streaks: boolean;
    journal: boolean;
    physio: boolean;
    medical: boolean;
    costs: boolean;
    projection: boolean;
  };
  minimumDay: { active: boolean; since?: ISODateTime; pauseReminders: boolean; actions: string[] };
  modes: { travel: boolean; holiday: boolean; recovery: boolean; busy: boolean; maintenance: boolean; performance: boolean; onTheRoad: boolean };
  notifications: { enabled: boolean; quietStart: string; quietEnd: string; privatePreviews: boolean; movementBreakMinutes?: number };
  ai: { enabled: boolean; scopes: Record<AIScope, boolean> };
  privacyMode: boolean;
  blurPhotos: boolean;
  weekStartsOn: 0 | 1;
  hydrationQuick: number[];
  /** "simple" (default) shows a short Today; "full" shows the customisable dashboard. */
  todayView?: "simple" | "full";
  /** Show every screen in the menu instead of the everyday few. */
  showAllNav?: boolean;
}

export interface AuditEvent extends BaseRecord {
  at: ISODateTime;
  action: string;
  detail?: string;
}

export interface RecommendationFeedback extends BaseRecord {
  kind: "next_action" | "priority" | "meal" | "workout" | "message";
  itemKey: string;
  response: "accepted" | "rejected" | "snoozed" | "saved" | "excluded" | "modified";
  on: ISODate;
  note?: string;
}

export interface Review extends BaseRecord {
  period: "week" | "month";
  startOn: ISODate;
  endOn: ISODate;
  workedWell?: string;
  difficult?: string;
  change?: string;
  snapshot: Record<string, unknown>;
}
