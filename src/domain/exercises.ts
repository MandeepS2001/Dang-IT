/**
 * Exercise library with per-variant movement-demand metadata.
 *
 * REVIEW STATUS: every entry below is an internal draft written by the
 * development team from general exercise-education knowledge. None has yet
 * been reviewed by a qualified exercise professional or clinician. The UI
 * shows this status on every exercise. No demonstration media is bundled:
 * we do not invent media URLs. See docs/CONTENT_REVIEW.md.
 *
 * Variants never inherit compatibility from a parent — each has its own
 * demand profile and is evaluated independently.
 */
import type { DemandKey, DemandLevel, EquipmentKey, Environment } from "./types";

export type ExerciseCategory =
  | "strength"
  | "cardio"
  | "mobility"
  | "flexibility"
  | "balance"
  | "low_impact"
  | "bodyweight"
  | "machine"
  | "dumbbell"
  | "barbell"
  | "cable"
  | "band"
  | "seated"
  | "standing"
  | "supported"
  | "wellness";

export type MovementPattern =
  | "squat"
  | "hinge"
  | "lunge"
  | "horizontal_push"
  | "vertical_push"
  | "horizontal_pull"
  | "vertical_pull"
  | "knee_flexion"
  | "knee_extension"
  | "elbow_flexion"
  | "elbow_extension"
  | "core_anti_extension"
  | "core_anti_rotation"
  | "core_flexion"
  | "carry"
  | "gait"
  | "cycle"
  | "mobility"
  | "balance"
  | "calf";

export type ReviewStatus = "internal_draft" | "professionally_reviewed" | "clinician_provided" | "user_custom";

export interface Exercise {
  id: string;
  name: string;
  aka?: string[];
  description: string;
  categories: ExerciseCategory[];
  pattern: MovementPattern;
  primaryMuscles: string[];
  secondaryMuscles?: string[];
  equipment: EquipmentKey[];
  environments: Environment[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  position: "standing" | "seated" | "lying" | "kneeling" | "quadruped" | "hanging" | "plank";
  timeBased?: boolean;
  demands: Partial<Record<DemandKey, DemandLevel>>;
  setup?: string;
  steps: string[];
  breathing?: string;
  startingIntensity?: string;
  mistakes?: string[];
  precautions?: string[];
  stopIf: string[];
  easier?: string[];
  harder?: string[];
  related?: string[];
  review: ReviewStatus;
  source: string;
  media: null; // no licensed media bundled yet
}

const SRC = "DANG IT. internal draft (general exercise education). Not yet professionally reviewed.";
const STOP_GENERAL = [
  "Sharp, new or worsening pain",
  "Chest pain, pressure or tightness",
  "Dizziness, faintness or unusual breathlessness",
  "Numbness, tingling or sudden weakness",
];

function ex(e: Omit<Exercise, "review" | "source" | "media" | "stopIf"> & { stopIf?: string[] }): Exercise {
  return { review: "internal_draft", source: SRC, media: null, stopIf: e.stopIf ?? STOP_GENERAL, ...e };
}

export const EXERCISES: Exercise[] = [
  // ---- Palm-supported bodyweight (high wrist-extension loading) -----------
  ex({
    id: "pushup", name: "Push-up", aka: ["Conventional push-up", "Press-up"],
    description: "Bodyweight horizontal press supported through the palms with the wrists extended.",
    categories: ["bodyweight", "strength"], pattern: "horizontal_push",
    primaryMuscles: ["Chest", "Triceps"], secondaryMuscles: ["Front shoulders", "Core"],
    equipment: ["none"], environments: ["home", "gym", "outdoors"], difficulty: 3, position: "plank",
    demands: { wrist_loading: 3, wrist_extension_loaded: 3, hand_supported_bodyweight: 3, shoulder_pressing: 2, floor_transfer: 2, spinal_loading: 1 },
    steps: ["Hands under shoulders, body in a straight line.", "Lower your chest towards the floor.", "Press back up while keeping your body in line."],
    easier: ["incline_pushup_bar"], related: ["machine_chest_press", "cable_chest_press"],
  }),
  ex({
    id: "pushup_wide", name: "Wide-grip push-up", description: "Push-up with hands wider than shoulders; palm-supported with wrist extension.",
    categories: ["bodyweight", "strength"], pattern: "horizontal_push", primaryMuscles: ["Chest"], equipment: ["none"], environments: ["home", "gym"],
    difficulty: 3, position: "plank",
    demands: { wrist_loading: 3, wrist_extension_loaded: 3, hand_supported_bodyweight: 3, shoulder_pressing: 3, shoulder_rotation: 2, floor_transfer: 2 },
    steps: ["Hands wider than shoulders.", "Lower chest under control.", "Press back up."], related: ["machine_chest_press"],
  }),
  ex({
    id: "pushup_diamond", name: "Diamond push-up", description: "Close-hand push-up with high wrist extension and triceps demand.",
    categories: ["bodyweight", "strength"], pattern: "horizontal_push", primaryMuscles: ["Triceps", "Chest"], equipment: ["none"], environments: ["home", "gym"],
    difficulty: 4, position: "plank",
    demands: { wrist_loading: 3, wrist_extension_loaded: 3, hand_supported_bodyweight: 3, shoulder_pressing: 2, floor_transfer: 2 },
    steps: ["Hands together under the chest.", "Lower under control.", "Press back up."], related: ["cable_pushdown"],
  }),
  ex({
    id: "incline_pushup_bar", name: "Incline push-up (hands on bench)", description: "Push-up with hands raised; still palm-supported with wrist extension, at lower load.",
    categories: ["bodyweight", "strength"], pattern: "horizontal_push", primaryMuscles: ["Chest", "Triceps"], equipment: ["bench"], environments: ["home", "gym"],
    difficulty: 2, position: "plank",
    demands: { wrist_loading: 2, wrist_extension_loaded: 2, hand_supported_bodyweight: 2, shoulder_pressing: 2 },
    steps: ["Hands on a stable bench, body straight.", "Lower chest to the bench edge.", "Press away."], related: ["pushup", "wall_pushup"],
  }),
  ex({
    id: "wall_pushup", name: "Wall push-up", description: "Standing push-up against a wall. Lower load, but the palms still bear weight with the wrist extended.",
    categories: ["bodyweight", "standing"], pattern: "horizontal_push", primaryMuscles: ["Chest"], equipment: ["wall"], environments: ["home", "work"],
    difficulty: 1, position: "standing",
    demands: { wrist_loading: 1, wrist_extension_loaded: 2, hand_supported_bodyweight: 1, shoulder_pressing: 1, standing: 1 },
    steps: ["Stand arm's length from a wall, palms on the wall.", "Bend elbows to bring chest towards the wall.", "Press back."],
  }),
  ex({
    id: "high_plank", name: "High plank", description: "Plank held on straight arms with palms on the floor.",
    categories: ["bodyweight"], pattern: "core_anti_extension", primaryMuscles: ["Core"], equipment: ["mat"], environments: ["home", "gym"], difficulty: 2, position: "plank",
    timeBased: true,
    demands: { wrist_loading: 3, wrist_extension_loaded: 3, hand_supported_bodyweight: 3, floor_transfer: 2, spinal_loading: 1 },
    steps: ["Hands under shoulders, arms straight.", "Hold a straight line from head to heels.", "Breathe steadily."], related: ["forearm_plank", "dead_bug"],
  }),
  ex({
    id: "mountain_climber", name: "Mountain climbers (palm-supported)", description: "Alternating knee drives from a high plank.",
    categories: ["bodyweight", "cardio"], pattern: "core_anti_extension", primaryMuscles: ["Core", "Hip flexors"], equipment: ["none"], environments: ["home", "gym"],
    difficulty: 3, position: "plank", timeBased: true,
    demands: { wrist_loading: 3, wrist_extension_loaded: 3, hand_supported_bodyweight: 3, cardio: 3, impact: 1, floor_transfer: 2, coordination: 2 },
    steps: ["Start in a high plank.", "Drive one knee towards the chest, then switch."], related: ["standing_march"],
  }),
  ex({
    id: "burpee", name: "Burpee", description: "Squat, palm-supported jump back to plank, return and jump.",
    categories: ["bodyweight", "cardio"], pattern: "squat", primaryMuscles: ["Full body"], equipment: ["none"], environments: ["home", "gym", "outdoors"],
    difficulty: 4, position: "standing",
    demands: { wrist_loading: 3, wrist_extension_loaded: 3, hand_supported_bodyweight: 3, cardio: 3, impact: 3, floor_transfer: 3, knee_loading: 2, coordination: 2 },
    steps: ["Squat and place palms on the floor.", "Step or jump back to plank.", "Return and stand or jump."],
  }),
  ex({
    id: "handstand", name: "Handstand", description: "Inverted balance on the hands.",
    categories: ["bodyweight"], pattern: "vertical_push", primaryMuscles: ["Shoulders"], equipment: ["wall"], environments: ["home", "gym"], difficulty: 5, position: "standing",
    demands: { wrist_loading: 3, wrist_extension_loaded: 3, hand_supported_bodyweight: 3, overhead: 3, shoulder_pressing: 3, balance: 3, neck_loading: 1 },
    steps: ["Only with appropriate coaching."],
  }),
  // ---- Forearm-supported and standing core --------------------------------
  ex({
    id: "forearm_plank", name: "Forearm plank", description: "Plank supported on forearms with the hands relaxed — no loaded wrist extension.",
    categories: ["bodyweight", "supported"], pattern: "core_anti_extension", primaryMuscles: ["Core"], equipment: ["mat"], environments: ["home", "gym"],
    difficulty: 2, position: "plank", timeBased: true,
    demands: { forearm_support: 2, shoulder_pressing: 1, floor_transfer: 2, spinal_loading: 1 },
    steps: ["Forearms on the mat, elbows under shoulders, hands relaxed.", "Lift hips to make a straight line (knees down is an easier option).", "Hold 10–30 seconds and breathe."],
    breathing: "Breathe steadily; don't hold your breath.",
    easier: ["forearm_plank_knees"], related: ["dead_bug", "pallof_press"],
    mistakes: ["Hips sagging", "Holding breath"],
  }),
  ex({
    id: "forearm_plank_knees", name: "Forearm plank on knees", description: "Shorter-lever forearm plank.",
    categories: ["bodyweight", "supported"], pattern: "core_anti_extension", primaryMuscles: ["Core"], equipment: ["mat"], environments: ["home", "gym"],
    difficulty: 1, position: "kneeling", timeBased: true,
    demands: { forearm_support: 1, floor_transfer: 2, knee_loading: 1 },
    steps: ["Forearms and knees on the mat.", "Keep a straight line from head to knees.", "Hold and breathe."],
  }),
  ex({
    id: "dead_bug", name: "Dead bug", description: "Lying core exercise with opposite arm/leg reaches. No hand loading.",
    categories: ["bodyweight", "mobility"], pattern: "core_anti_extension", primaryMuscles: ["Core"], equipment: ["mat"], environments: ["home", "gym"],
    difficulty: 2, position: "lying",
    demands: { floor_transfer: 2, coordination: 2, overhead: 1 },
    steps: ["Lie on your back, knees and arms raised.", "Slowly extend the opposite arm and leg.", "Return and switch sides."],
  }),
  ex({
    id: "pallof_press", name: "Pallof press (cable or band)", description: "Standing anti-rotation hold. Requires a two-hand grip on a handle.",
    categories: ["cable", "band", "standing"], pattern: "core_anti_rotation", primaryMuscles: ["Core"], equipment: ["cables"], environments: ["gym"], difficulty: 2, position: "standing",
    demands: { grip: 1, wrist_loading: 1, standing: 1, balance: 1, shoulder_pressing: 1 },
    steps: ["Stand side-on to the cable at chest height.", "Hold the handle at your chest, press it straight out.", "Resist rotation, return slowly."],
  }),
  ex({
    id: "standing_march", name: "Standing march", description: "Marching on the spot, optionally holding a support.",
    categories: ["low_impact", "standing", "cardio"], pattern: "gait", primaryMuscles: ["Hip flexors", "Legs"], equipment: ["none"], environments: ["home", "work", "outdoors"],
    difficulty: 1, position: "standing", timeBased: true,
    demands: { standing: 2, balance: 1, cardio: 1, hip_loading: 1 },
    steps: ["Stand tall, lift one knee then the other.", "Keep a comfortable pace."],
  }),
  ex({
    id: "seated_march", name: "Seated march", description: "Alternate knee lifts while seated.",
    categories: ["low_impact", "seated"], pattern: "gait", primaryMuscles: ["Hip flexors"], equipment: ["chair"], environments: ["home", "work"], difficulty: 1, position: "seated",
    timeBased: true, demands: { cardio: 1 },
    steps: ["Sit tall near the front of a stable chair.", "Lift one knee, lower, then the other."],
  }),
  // ---- Cardio --------------------------------------------------------------
  ex({
    id: "walk_easy", name: "Comfortable walk", description: "Walking at a pace where you could hold a conversation.",
    categories: ["cardio", "low_impact"], pattern: "gait", primaryMuscles: ["Legs"], equipment: ["none"], environments: ["outdoors", "work", "home"],
    difficulty: 1, position: "standing", timeBased: true,
    demands: { standing: 2, cardio: 1, impact: 1, knee_loading: 1, ankle_loading: 1, hip_loading: 1 },
    steps: ["Walk at a conversational pace.", "Stop or slow down whenever you need."], breathing: "You should be able to talk in full sentences.",
    startingIntensity: "Easy — conversational pace.",
  }),
  ex({
    id: "treadmill_walk", name: "Treadmill walk", description: "Walking on a treadmill at an easy pace. Holding the rails is optional.",
    categories: ["cardio", "low_impact", "machine"], pattern: "gait", primaryMuscles: ["Legs"], equipment: ["treadmill"], environments: ["gym", "home"],
    difficulty: 1, position: "standing", timeBased: true,
    demands: { standing: 2, cardio: 1, impact: 1, knee_loading: 1, ankle_loading: 1, balance: 1 },
    setup: "Start the belt slowly, stand on the side rails until it's moving, clip the safety key.",
    steps: ["Start at a slow speed.", "Increase gradually to a comfortable pace.", "Slow down for the last few minutes."],
    startingIntensity: "Conversational pace; low or no incline.",
  }),
  ex({
    id: "stationary_bike", name: "Stationary bike", description: "Seated cycling on an upright or recumbent bike.",
    categories: ["cardio", "low_impact", "seated", "machine"], pattern: "cycle", primaryMuscles: ["Quads", "Glutes"], equipment: ["stationary_bike"], environments: ["gym", "home"],
    difficulty: 1, position: "seated", timeBased: true,
    demands: { cardio: 2, knee_loading: 1, hip_loading: 1, grip: 1 },
    setup: "Seat height so your knee is slightly bent at the bottom of the pedal stroke. Rest hands lightly on the bars — no need to grip hard.",
    steps: ["Pedal at low resistance to warm up.", "Keep a steady, comfortable effort.", "Ease off for the last few minutes."],
    startingIntensity: "Low resistance, comfortable cadence.",
  }),
  ex({
    id: "run_easy", name: "Easy run", description: "Running at an easy pace.",
    categories: ["cardio"], pattern: "gait", primaryMuscles: ["Legs"], equipment: ["none"], environments: ["outdoors"], difficulty: 3, position: "standing", timeBased: true,
    demands: { standing: 3, cardio: 3, impact: 3, knee_loading: 2, ankle_loading: 3, balance: 1 },
    steps: ["Warm up walking.", "Run at a conversational pace."],
  }),
  ex({
    id: "hiit_intervals", name: "HIIT intervals", description: "High-intensity intervals.",
    categories: ["cardio"], pattern: "gait", primaryMuscles: ["Full body"], equipment: ["none"], environments: ["gym", "home", "outdoors"], difficulty: 4, position: "standing",
    timeBased: true, demands: { cardio: 3, impact: 2, coordination: 2, knee_loading: 2 },
    steps: ["Alternate short hard efforts with recovery."],
  }),
  ex({
    id: "swim_easy", name: "Easy swim", description: "Comfortable-paced swimming.",
    categories: ["cardio", "low_impact"], pattern: "gait", primaryMuscles: ["Full body"], equipment: ["pool"], environments: ["pool"], difficulty: 2, position: "lying",
    timeBased: true, demands: { cardio: 2, overhead: 2, shoulder_rotation: 2, neck_movement: 2 },
    steps: ["Swim at a comfortable pace with rests at the wall."],
  }),
  ex({
    id: "arm_ergometer", name: "Arm ergometer (arm bike)", description: "Seated hand-crank cardio — an option for people who do not use their legs for exercise.",
    categories: ["cardio", "seated", "machine"], pattern: "cycle", primaryMuscles: ["Shoulders", "Arms"], equipment: ["gym_machines"], environments: ["gym"], difficulty: 2, position: "seated",
    timeBased: true, demands: { cardio: 2, grip: 2, wrist_loading: 1, shoulder_rotation: 1 },
    steps: ["Sit with the cranks at shoulder height.", "Crank at a comfortable effort."],
  }),
  // ---- Lower body ------------------------------------------------------------
  ex({
    id: "leg_press", name: "Leg press (machine)", description: "Seated machine press through the legs. Side handles are for light stabilisation only.",
    categories: ["machine", "strength", "seated"], pattern: "squat", primaryMuscles: ["Quads", "Glutes"], secondaryMuscles: ["Hamstrings"], equipment: ["gym_machines"], environments: ["gym"],
    difficulty: 2, position: "seated",
    demands: { knee_loading: 2, hip_loading: 2, spinal_loading: 1, grip: 1 },
    setup: "Back and hips flat on the pad, feet shoulder-width on the platform. Rest hands lightly on the side handles.",
    steps: ["Release the safety handles.", "Lower the platform until knees are comfortably bent.", "Press back through the whole foot without locking the knees.", "Re-engage the safety handles when finished."],
    breathing: "Breathe in as you lower, out as you press.", startingIntensity: "A load you could lift 3–4 more times than prescribed.",
    mistakes: ["Lifting hips off the seat", "Locking the knees hard"], related: ["goblet_squat", "sit_to_stand"],
  }),
  ex({
    id: "goblet_squat", name: "Goblet squat", description: "Squat holding a dumbbell at the chest — requires holding the weight with both hands with the wrists supporting the load.",
    categories: ["dumbbell", "strength", "standing"], pattern: "squat", primaryMuscles: ["Quads", "Glutes"], equipment: ["dumbbells"], environments: ["gym", "home"], difficulty: 2, position: "standing",
    demands: { grip: 2, wrist_loading: 2, wrist_extension_loaded: 1, knee_loading: 2, hip_loading: 2, spinal_loading: 1, balance: 1, standing: 2 },
    steps: ["Hold a dumbbell vertically at your chest.", "Sit down between your heels.", "Stand back up."], related: ["leg_press", "box_squat_bodyweight"],
  }),
  ex({
    id: "box_squat_bodyweight", name: "Bodyweight box squat", description: "Sit down to and stand up from a box or bench without weights; arms free.",
    categories: ["bodyweight", "standing"], pattern: "squat", primaryMuscles: ["Quads", "Glutes"], equipment: ["bench"], environments: ["gym", "home"], difficulty: 1, position: "standing",
    demands: { knee_loading: 2, hip_loading: 2, balance: 1, standing: 2 },
    steps: ["Stand in front of a box or bench.", "Sit back to lightly touch it.", "Stand up without using your hands."], related: ["sit_to_stand"],
  }),
  ex({
    id: "sit_to_stand", name: "Sit-to-stand", description: "Standing up from and sitting back down onto a chair.",
    categories: ["bodyweight", "standing", "low_impact"], pattern: "squat", primaryMuscles: ["Quads", "Glutes"], equipment: ["chair"], environments: ["home", "work"], difficulty: 1, position: "seated",
    demands: { knee_loading: 1, hip_loading: 1, balance: 1, standing: 1 },
    steps: ["Sit near the front of a stable chair.", "Lean forward slightly and stand up.", "Sit down slowly."],
  }),
  ex({
    id: "leg_curl_seated", name: "Seated leg curl (machine)", description: "Machine hamstring curl while seated.",
    categories: ["machine", "strength", "seated"], pattern: "knee_flexion", primaryMuscles: ["Hamstrings"], equipment: ["gym_machines"], environments: ["gym"], difficulty: 1, position: "seated",
    demands: { knee_loading: 2, grip: 1 },
    setup: "Adjust so your knee lines up with the machine pivot and the pad sits above the heels.",
    steps: ["Curl the pad down and back.", "Pause briefly.", "Return slowly."], startingIntensity: "Leave 3–4 reps in reserve.",
  }),
  ex({
    id: "leg_extension", name: "Leg extension (machine)", description: "Seated machine knee extension.",
    categories: ["machine", "strength", "seated"], pattern: "knee_extension", primaryMuscles: ["Quads"], equipment: ["gym_machines"], environments: ["gym"], difficulty: 1, position: "seated",
    demands: { knee_loading: 2, grip: 1 },
    setup: "Knee in line with the pivot, pad on the lower shin.", steps: ["Extend the knees.", "Pause.", "Lower slowly."], startingIntensity: "Leave 3–4 reps in reserve.",
  }),
  ex({
    id: "glute_bridge", name: "Glute bridge", description: "Lying hip extension.",
    categories: ["bodyweight"], pattern: "hinge", primaryMuscles: ["Glutes"], equipment: ["mat"], environments: ["home", "gym"], difficulty: 1, position: "lying",
    demands: { hip_loading: 1, floor_transfer: 2, spinal_extension: 1 },
    steps: ["Lie on your back, knees bent.", "Squeeze glutes and lift hips.", "Lower slowly."],
  }),
  ex({
    id: "hip_thrust_machine", name: "Hip thrust (machine)", description: "Machine-loaded hip extension.",
    categories: ["machine", "strength"], pattern: "hinge", primaryMuscles: ["Glutes"], equipment: ["gym_machines"], environments: ["gym"], difficulty: 2, position: "seated",
    demands: { hip_loading: 2, grip: 1, spinal_extension: 1 }, steps: ["Set the pad across the hips.", "Drive hips up.", "Lower slowly."],
  }),
  ex({
    id: "deadlift_barbell", name: "Barbell deadlift", description: "Hinge lifting a barbell from the floor. High grip, spinal and hip loading.",
    categories: ["barbell", "strength", "standing"], pattern: "hinge", primaryMuscles: ["Glutes", "Hamstrings", "Back"], equipment: ["barbell"], environments: ["gym"], difficulty: 4, position: "standing",
    demands: { grip: 3, wrist_loading: 2, spinal_loading: 3, hip_loading: 3, knee_loading: 2, standing: 2 },
    steps: ["Bar over mid-foot.", "Hinge and grip the bar.", "Stand up by driving through the floor."], related: ["hip_thrust_machine"],
  }),
  ex({
    id: "calf_raise_standing", name: "Standing calf raise", description: "Rise onto the toes, holding a support if needed.",
    categories: ["bodyweight", "standing"], pattern: "calf", primaryMuscles: ["Calves"], equipment: ["none"], environments: ["home", "gym", "work"], difficulty: 1, position: "standing",
    demands: { ankle_loading: 2, balance: 1, standing: 2 }, steps: ["Stand tall.", "Rise onto your toes.", "Lower slowly."],
  }),
  // ---- Upper body: push ----------------------------------------------------
  ex({
    id: "machine_chest_press", name: "Machine chest press", description: "Seated pressing on a machine. Handle grips vary; pressing loads the wrists and shoulders.",
    categories: ["machine", "strength", "seated"], pattern: "horizontal_push", primaryMuscles: ["Chest"], secondaryMuscles: ["Triceps", "Front shoulders"], equipment: ["gym_machines"], environments: ["gym"],
    difficulty: 2, position: "seated",
    demands: { grip: 2, wrist_loading: 2, wrist_extension_loaded: 1, shoulder_pressing: 2 },
    setup: "Seat height so the handles line up with mid-chest.",
    steps: ["Grip the handles and press forward.", "Stop just short of locking the elbows.", "Return slowly."],
    startingIntensity: "Leave 3–4 reps in reserve.",
    precautions: ["Pressing loads both wrists. A neutral grip does not automatically make this suitable for a wrist limitation."],
    related: ["cable_chest_press", "incline_machine_press"],
  }),
  ex({
    id: "incline_machine_press", name: "Incline machine chest press", description: "Seated incline press on a machine.",
    categories: ["machine", "strength", "seated"], pattern: "horizontal_push", primaryMuscles: ["Upper chest"], secondaryMuscles: ["Front shoulders", "Triceps"], equipment: ["gym_machines"], environments: ["gym"],
    difficulty: 2, position: "seated",
    demands: { grip: 2, wrist_loading: 2, wrist_extension_loaded: 1, shoulder_pressing: 2, shoulder_elevation: 1 },
    steps: ["Grip the handles.", "Press up and forward.", "Return slowly."], startingIntensity: "Leave 3–4 reps in reserve.",
  }),
  ex({
    id: "cable_chest_press", name: "Standing cable chest press", description: "Standing press with cable handles.",
    categories: ["cable", "strength", "standing"], pattern: "horizontal_push", primaryMuscles: ["Chest"], equipment: ["cables"], environments: ["gym"], difficulty: 2, position: "standing",
    demands: { grip: 2, wrist_loading: 2, wrist_extension_loaded: 1, shoulder_pressing: 2, balance: 1, standing: 2 },
    steps: ["Stand in a split stance holding the handles at chest height.", "Press forward.", "Return slowly."],
  }),
  ex({
    id: "db_shoulder_press", name: "Dumbbell shoulder press", description: "Seated or standing overhead press with dumbbells.",
    categories: ["dumbbell", "strength"], pattern: "vertical_push", primaryMuscles: ["Shoulders"], equipment: ["dumbbells", "bench"], environments: ["gym"], difficulty: 3, position: "seated",
    demands: { grip: 2, wrist_loading: 2, wrist_extension_loaded: 2, overhead: 3, shoulder_pressing: 3, shoulder_elevation: 3 },
    steps: ["Dumbbells at shoulder height.", "Press overhead.", "Lower slowly."],
  }),
  ex({
    id: "cable_pushdown", name: "Cable triceps pushdown", description: "Standing elbow extension against a cable — requires gripping a rope or bar.",
    categories: ["cable", "strength", "standing"], pattern: "elbow_extension", primaryMuscles: ["Triceps"], equipment: ["cables"], environments: ["gym"], difficulty: 1, position: "standing",
    demands: { grip: 2, wrist_loading: 2, wrist_flexion_loaded: 1, standing: 1 },
    steps: ["Hold the rope with elbows at your sides.", "Push down until arms are straight.", "Return slowly."], startingIntensity: "Leave 3–4 reps in reserve.",
  }),
  // ---- Upper body: pull ----------------------------------------------------
  ex({
    id: "seated_cable_row", name: "Seated cable row", description: "Seated horizontal pull with a handle — high grip demand.",
    categories: ["cable", "strength", "seated"], pattern: "horizontal_pull", primaryMuscles: ["Upper back", "Lats"], secondaryMuscles: ["Biceps", "Forearms"], equipment: ["cables"], environments: ["gym"],
    difficulty: 2, position: "seated",
    demands: { grip: 3, wrist_loading: 2, spinal_loading: 1, shoulder_rotation: 1 },
    steps: ["Sit tall, feet on the platform, hold the handle.", "Pull the handle to your lower ribs.", "Return slowly with control."], startingIntensity: "Leave 3–4 reps in reserve.",
    related: ["chest_supported_row_machine"],
  }),
  ex({
    id: "chest_supported_row_machine", name: "Chest-supported machine row", description: "Machine row with chest pad support.",
    categories: ["machine", "strength", "seated", "supported"], pattern: "horizontal_pull", primaryMuscles: ["Upper back"], equipment: ["gym_machines"], environments: ["gym"], difficulty: 2, position: "seated",
    demands: { grip: 3, wrist_loading: 2 },
    steps: ["Chest on the pad, hold the handles.", "Pull elbows back.", "Return slowly."],
  }),
  ex({
    id: "lat_pulldown", name: "Lat pulldown", description: "Seated vertical pull from overhead — requires gripping a bar overhead.",
    categories: ["cable", "machine", "strength", "seated"], pattern: "vertical_pull", primaryMuscles: ["Lats"], secondaryMuscles: ["Biceps", "Upper back"], equipment: ["cables", "gym_machines"], environments: ["gym"],
    difficulty: 2, position: "seated",
    demands: { grip: 3, wrist_loading: 2, overhead: 2, shoulder_elevation: 2 },
    steps: ["Grip the bar slightly wider than shoulders.", "Pull the bar to your upper chest.", "Return slowly."], startingIntensity: "Leave 3–4 reps in reserve.",
  }),
  ex({
    id: "db_bicep_curl", name: "Dumbbell biceps curl", description: "Elbow flexion holding dumbbells.",
    categories: ["dumbbell", "strength"], pattern: "elbow_flexion", primaryMuscles: ["Biceps"], secondaryMuscles: ["Forearms"], equipment: ["dumbbells"], environments: ["gym", "home"], difficulty: 1, position: "standing",
    demands: { grip: 2, wrist_loading: 2, wrist_flexion_loaded: 1, standing: 1 },
    steps: ["Hold dumbbells at your sides.", "Curl up without swinging.", "Lower slowly."], startingIntensity: "Leave 3–4 reps in reserve.",
  }),
  ex({
    id: "band_pull_apart", name: "Band pull-apart", description: "Light resistance-band pull at chest height.",
    categories: ["band", "standing"], pattern: "horizontal_pull", primaryMuscles: ["Upper back", "Rear shoulders"], equipment: ["bands"], environments: ["home", "gym", "work"], difficulty: 1, position: "standing",
    demands: { grip: 1, wrist_loading: 1, shoulder_rotation: 1 },
    steps: ["Hold a light band at chest height.", "Pull hands apart.", "Return slowly."],
  }),
  // ---- Mobility & balance ----------------------------------------------------
  ex({
    id: "neck_rolls_gentle", name: "Gentle neck movement", description: "Slow, comfortable neck turns and tilts.",
    categories: ["mobility", "wellness"], pattern: "mobility", primaryMuscles: ["Neck"], equipment: ["none"], environments: ["home", "work"], difficulty: 1, position: "seated",
    demands: { neck_movement: 2 },
    steps: ["Sit tall.", "Turn your head slowly to one side within comfort, then the other.", "Tilt ear towards shoulder gently."],
    precautions: ["If you have a neck condition, follow your clinician's guidance instead."],
  }),
  ex({
    id: "shoulder_rolls", name: "Shoulder rolls", description: "Gentle shoulder circles.",
    categories: ["mobility", "wellness"], pattern: "mobility", primaryMuscles: ["Shoulders"], equipment: ["none"], environments: ["home", "work"], difficulty: 1, position: "seated",
    demands: { shoulder_elevation: 1, shoulder_rotation: 1 }, steps: ["Roll shoulders up, back and down slowly."],
  }),
  ex({
    id: "seated_thoracic_rotation", name: "Seated trunk rotation", description: "Gentle seated rotation through the upper back.",
    categories: ["mobility", "seated"], pattern: "mobility", primaryMuscles: ["Upper back"], equipment: ["chair"], environments: ["home", "work"], difficulty: 1, position: "seated",
    demands: { spinal_rotation: 2 }, steps: ["Sit tall, arms crossed.", "Rotate gently to one side within comfort.", "Return and switch."],
  }),
  ex({
    id: "hip_flexor_stretch_standing", name: "Standing hip flexor stretch", description: "Split-stance stretch for the front of the hip.",
    categories: ["flexibility", "standing"], pattern: "mobility", primaryMuscles: ["Hip flexors"], equipment: ["none"], environments: ["home", "work", "gym"], difficulty: 1, position: "standing",
    timeBased: true, demands: { balance: 1, standing: 2, hip_loading: 1 },
    steps: ["Step one foot back.", "Gently tuck the pelvis until you feel a mild stretch at the front of the hip.", "Hold 20–30 seconds, breathing normally."],
  }),
  ex({
    id: "single_leg_balance_supported", name: "Supported single-leg balance", description: "Balance on one leg holding a stable support.",
    categories: ["balance", "standing", "supported"], pattern: "balance", primaryMuscles: ["Ankles", "Hips"], equipment: ["chair"], environments: ["home", "work"], difficulty: 1, position: "standing",
    timeBased: true, demands: { balance: 2, ankle_loading: 1, standing: 2, grip: 1 },
    steps: ["Hold a stable chair or bench.", "Lift one foot slightly.", "Hold up to 30 seconds, then switch."],
  }),
  ex({
    id: "box_breathing", name: "Slow breathing (relaxation)", description: "Slow paced breathing for relaxation. Not a substitute for asthma treatment.",
    categories: ["wellness"], pattern: "mobility", primaryMuscles: [], equipment: ["none"], environments: ["home", "work"], difficulty: 1, position: "seated",
    timeBased: true, demands: {},
    steps: ["Sit comfortably.", "Breathe in gently for 4, out for 6, for a few minutes.", "Stop if you feel light-headed."],
    precautions: ["If you are having asthma symptoms, follow your asthma action plan instead."],
    stopIf: ["Light-headedness or tingling", "Breathing difficulty — follow your asthma action plan"],
  }),
];

export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));

export function getExercise(id: string): Exercise | undefined {
  return EXERCISE_BY_ID[id];
}

export const DEMAND_LABEL: Record<DemandKey, string> = {
  wrist_loading: "Wrist loading",
  wrist_extension_loaded: "Loaded wrist extension (wrist bent back under load)",
  wrist_flexion_loaded: "Loaded wrist flexion",
  grip: "Gripping",
  hand_supported_bodyweight: "Bodyweight supported through the palms",
  forearm_support: "Forearm support",
  shoulder_elevation: "Shoulder elevation",
  shoulder_rotation: "Shoulder rotation",
  overhead: "Overhead movement",
  shoulder_pressing: "Shoulder pressing load",
  neck_loading: "Neck loading",
  neck_movement: "Neck movement",
  spinal_loading: "Spinal loading",
  spinal_flexion: "Spinal flexion",
  spinal_extension: "Spinal extension",
  spinal_rotation: "Spinal rotation",
  hip_loading: "Hip loading",
  knee_loading: "Knee loading",
  ankle_loading: "Ankle loading",
  balance: "Balance",
  coordination: "Coordination",
  impact: "Impact",
  cardio: "Cardiovascular demand",
  floor_transfer: "Getting down to and up from the floor",
  standing: "Standing",
  range_of_motion: "Large range of motion",
};

/** Body regions → demands that load them. Used to detect "insufficient information". */
export const REGION_DEMANDS: Record<string, DemandKey[]> = {
  wrist: ["wrist_loading", "wrist_extension_loaded", "wrist_flexion_loaded", "grip", "hand_supported_bodyweight"],
  hand: ["grip", "hand_supported_bodyweight", "wrist_loading"],
  elbow: ["grip", "wrist_loading", "shoulder_pressing", "forearm_support"],
  shoulder: ["overhead", "shoulder_pressing", "shoulder_elevation", "shoulder_rotation", "hand_supported_bodyweight"],
  neck: ["neck_loading", "neck_movement", "overhead"],
  upper_back: ["spinal_loading", "spinal_rotation", "overhead"],
  lower_back: ["spinal_loading", "spinal_flexion", "spinal_extension", "spinal_rotation"],
  spine: ["spinal_loading", "spinal_flexion", "spinal_extension", "spinal_rotation"],
  hip: ["hip_loading", "floor_transfer"],
  glutes: ["hip_loading"],
  knee: ["knee_loading", "impact", "floor_transfer"],
  ankle: ["ankle_loading", "impact", "balance"],
  foot: ["ankle_loading", "impact", "standing"],
  chest: ["shoulder_pressing"],
  abdomen: ["spinal_flexion"],
  head: ["neck_loading", "impact"],
};
