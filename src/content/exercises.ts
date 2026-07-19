/**
 * Curated exercise library. Deliberately small: beginners need curation,
 * not 500 choices. Custom exercises live in the database, not here.
 */

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'cable' | 'bodyweight';

export type Muscle =
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'chest'
  | 'back'
  | 'lats'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'traps'
  | 'lowerBack';

export interface ExerciseDef {
  id: string;
  name: string;
  equipment: Equipment;
  primaryMuscles: Muscle[];
  /** Default weight step in kg (halved automatically for per-hand dumbbell work). */
  incrementKg: number;
  defaultRestSeconds: number;
  defaultRepRange: [number, number];
  formCues: string[];
  substitutions: string[];
}

const ex = (
  id: string,
  name: string,
  equipment: Equipment,
  primaryMuscles: Muscle[],
  incrementKg: number,
  defaultRestSeconds: number,
  defaultRepRange: [number, number],
  formCues: string[],
  substitutions: string[] = [],
): ExerciseDef => ({
  id,
  name,
  equipment,
  primaryMuscles,
  incrementKg,
  defaultRestSeconds,
  defaultRepRange,
  formCues,
  substitutions,
});

export const EXERCISES: ExerciseDef[] = [
  // ---- Squat patterns ----
  ex('back-squat', 'Back Squat', 'barbell', ['quads', 'glutes', 'lowerBack'], 2.5, 180, [3, 8], [
    'Bar on upper back, whole foot planted, brace before you descend.',
    'Sit down between your hips until the crease of the hip passes the knee.',
    'Drive the floor away; knees track over toes the whole way.',
  ], ['front-squat', 'leg-press', 'goblet-squat']),
  ex('front-squat', 'Front Squat', 'barbell', ['quads', 'core'], 2.5, 180, [3, 8], [
    'Bar rests on the shoulders, elbows high, fingertips just keep it in place.',
    'Stay as upright as the rack position demands.',
    'If your elbows drop, the bar rolls — fight for the rack first.',
  ], ['back-squat', 'goblet-squat']),
  ex('goblet-squat', 'Goblet Squat', 'dumbbell', ['quads', 'glutes'], 2, 120, [8, 15], [
    'Hold one dumbbell vertically against your chest.',
    'Elbows slide inside the knees at the bottom.',
  ], ['leg-press', 'back-squat']),
  ex('leg-press', 'Leg Press', 'machine', ['quads', 'glutes'], 5, 120, [8, 15], [
    'Feet mid-platform, hip width; lower until knees reach ~90°.',
    'Never let the lower back peel off the pad.',
  ], ['back-squat', 'goblet-squat']),
  ex('bulgarian-split-squat', 'Bulgarian Split Squat', 'dumbbell', ['quads', 'glutes'], 2, 120, [8, 12], [
    'Rear foot on a bench, front shin near vertical.',
    'Drop the back knee straight down, not forward.',
  ], ['lunge', 'leg-press']),
  ex('lunge', 'Walking Lunge', 'dumbbell', ['quads', 'glutes'], 2, 90, [8, 15], [
    'Long step, torso tall, back knee kisses the floor.',
  ], ['bulgarian-split-squat', 'leg-press']),
  ex('leg-extension', 'Leg Extension', 'machine', ['quads'], 2.5, 90, [10, 15], [
    'Pad on the shin, squeeze to full lockout, lower under control.',
  ], ['leg-press']),

  // ---- Hinge patterns ----
  ex('deadlift', 'Deadlift', 'barbell', ['hamstrings', 'glutes', 'lowerBack', 'traps'], 5, 240, [3, 6], [
    'Bar over mid-foot, shins touch the bar, back flat before you pull.',
    'Push the floor away and stand tall — the bar stays on your legs.',
    'Lower with a hip hinge; no need to fight the descent slowly.',
  ], ['romanian-deadlift', 'trap-bar-deadlift']),
  ex('romanian-deadlift', 'Romanian Deadlift', 'barbell', ['hamstrings', 'glutes'], 2.5, 180, [6, 10], [
    'Slight knee bend, push the hips back until the hamstrings load.',
    'Bar slides down the thighs; stop where your back starts to round.',
  ], ['deadlift', 'leg-curl', 'good-morning']),
  ex('trap-bar-deadlift', 'Trap Bar Deadlift', 'barbell', ['quads', 'glutes', 'traps'], 5, 240, [3, 8], [
    'Stand centered, drive through the whole foot, finish tall.',
  ], ['deadlift']),
  ex('good-morning', 'Good Morning', 'barbell', ['hamstrings', 'lowerBack'], 2.5, 150, [8, 12], [
    'Light weight, huge hinge. Soft knees, hips travel back.',
  ], ['romanian-deadlift']),
  ex('leg-curl', 'Leg Curl', 'machine', ['hamstrings'], 2.5, 90, [8, 15], [
    'Control the negative; no bouncing at the stretch.',
  ], ['romanian-deadlift']),
  ex('hip-thrust', 'Hip Thrust', 'barbell', ['glutes'], 5, 120, [8, 12], [
    'Upper back on a bench, chin tucked, squeeze to a full lockout.',
  ], ['romanian-deadlift', 'leg-press']),
  ex('back-extension', 'Back Extension', 'bodyweight', ['lowerBack', 'glutes'], 0, 90, [10, 15], [
    'Hinge at the hips, not the spine. Add a plate to progress.',
  ], ['good-morning', 'romanian-deadlift']),
  ex('calf-raise', 'Standing Calf Raise', 'machine', ['calves'], 2.5, 60, [10, 20], [
    'Full stretch at the bottom, pause a beat at the top.',
  ]),

  // ---- Horizontal push ----
  ex('bench-press', 'Bench Press', 'barbell', ['chest', 'triceps', 'shoulders'], 2.5, 180, [3, 8], [
    'Feet planted, shoulder blades pinched, slight arch.',
    'Bar touches around the nipple line; wrists stacked over elbows.',
    'Press back toward the rack, not straight up.',
  ], ['dumbbell-bench-press', 'machine-chest-press', 'push-up']),
  ex('dumbbell-bench-press', 'Dumbbell Bench Press', 'dumbbell', ['chest', 'triceps'], 2, 150, [8, 12], [
    'Deeper stretch than the bar allows — control it.',
    'Kick the dumbbells up with your knees to get set.',
  ], ['bench-press', 'machine-chest-press']),
  ex('incline-bench-press', 'Incline Bench Press', 'barbell', ['chest', 'shoulders', 'triceps'], 2.5, 180, [5, 10], [
    '30–45° incline; bar touches just below the collarbone.',
  ], ['incline-dumbbell-press', 'overhead-press']),
  ex('incline-dumbbell-press', 'Incline Dumbbell Press', 'dumbbell', ['chest', 'shoulders'], 2, 150, [8, 12], [
    'Elbows about 45° from the torso, press up and slightly back.',
  ], ['incline-bench-press', 'dumbbell-bench-press']),
  ex('machine-chest-press', 'Machine Chest Press', 'machine', ['chest', 'triceps'], 2.5, 120, [8, 15], [
    'Set the seat so handles sit at mid-chest.',
  ], ['bench-press', 'dumbbell-bench-press']),
  ex('push-up', 'Push-Up', 'bodyweight', ['chest', 'triceps', 'core'], 0, 90, [8, 20], [
    'Rigid plank from head to heels; chest touches first, not hips.',
    'Elevate hands to make it easier, add a backpack to progress.',
  ], ['bench-press', 'dumbbell-bench-press']),
  ex('dip', 'Dip', 'bodyweight', ['chest', 'triceps'], 0, 120, [6, 12], [
    'Lean forward for chest, stay upright for triceps.',
    'Shoulders down away from ears at the top.',
  ], ['push-up', 'machine-chest-press']),
  ex('cable-fly', 'Cable Fly', 'cable', ['chest'], 2.5, 90, [10, 15], [
    'Slight elbow bend held constant; hug a barrel.',
  ], ['dumbbell-fly']),
  ex('dumbbell-fly', 'Dumbbell Fly', 'dumbbell', ['chest'], 2, 90, [10, 15], [
    'Light weight, big stretch, elbows softly bent.',
  ], ['cable-fly']),

  // ---- Vertical push ----
  ex('overhead-press', 'Overhead Press', 'barbell', ['shoulders', 'triceps'], 2.5, 180, [3, 8], [
    'Squeeze glutes so the ribs stay down; bar starts on the front delts.',
    'Press slightly back once the bar clears your face; finish over mid-foot.',
    'The slowest lift to progress — micro plates are your friend.',
  ], ['dumbbell-shoulder-press', 'machine-shoulder-press']),
  ex('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 'dumbbell', ['shoulders', 'triceps'], 2, 150, [8, 12], [
    'Start at ear height, press until elbows lock, no leg drive.',
  ], ['overhead-press', 'machine-shoulder-press']),
  ex('machine-shoulder-press', 'Machine Shoulder Press', 'machine', ['shoulders'], 2.5, 120, [8, 15], [
    'Handles level with the ears at the start.',
  ], ['overhead-press', 'dumbbell-shoulder-press']),
  ex('lateral-raise', 'Lateral Raise', 'dumbbell', ['shoulders'], 1, 60, [10, 20], [
    'Lead with the elbows, pour-the-jug wrists, stop at shoulder height.',
    'Lighter than you think. Then lighter again.',
  ], ['cable-lateral-raise']),
  ex('cable-lateral-raise', 'Cable Lateral Raise', 'cable', ['shoulders'], 1, 60, [12, 20], [
    'Cable behind the body, constant tension top to bottom.',
  ], ['lateral-raise']),

  // ---- Horizontal pull ----
  ex('barbell-row', 'Barbell Row', 'barbell', ['back', 'lats', 'biceps'], 2.5, 150, [5, 10], [
    'Hinge to ~45°, pull the bar to the lower ribs.',
    'No heaving — if the torso swings, the weight is too heavy.',
  ], ['dumbbell-row', 'seated-cable-row', 'chest-supported-row']),
  ex('dumbbell-row', 'One-Arm Dumbbell Row', 'dumbbell', ['back', 'lats', 'biceps'], 2, 120, [8, 12], [
    'Knee and hand on the bench, pull to the hip, not the armpit.',
  ], ['barbell-row', 'seated-cable-row']),
  ex('chest-supported-row', 'Chest-Supported Row', 'machine', ['back', 'lats'], 2.5, 120, [8, 12], [
    'Chest glued to the pad; squeeze the shoulder blades together.',
  ], ['barbell-row', 'seated-cable-row']),
  ex('seated-cable-row', 'Seated Cable Row', 'cable', ['back', 'lats', 'biceps'], 2.5, 120, [8, 12], [
    'Tall chest, pull to the belly button, let the blades glide forward on the return.',
  ], ['barbell-row', 'chest-supported-row']),
  ex('face-pull', 'Face Pull', 'cable', ['shoulders', 'traps'], 1.25, 60, [12, 20], [
    'Rope to the bridge of the nose, thumbs point behind you.',
  ]),
  ex('shrug', 'Barbell Shrug', 'barbell', ['traps'], 5, 90, [8, 15], [
    'Straight up, pause, straight down. No rolling.',
  ]),

  // ---- Vertical pull ----
  ex('pull-up', 'Pull-Up', 'bodyweight', ['lats', 'back', 'biceps'], 0, 150, [3, 12], [
    'Dead hang to chin over bar; chest to the bar, not chin to the sky.',
    'Use bands or the assist machine until strict reps arrive.',
  ], ['lat-pulldown', 'assisted-pull-up']),
  ex('chin-up', 'Chin-Up', 'bodyweight', ['lats', 'biceps'], 0, 150, [3, 12], [
    'Underhand grip; think elbows-to-ribs.',
  ], ['lat-pulldown', 'pull-up']),
  ex('assisted-pull-up', 'Assisted Pull-Up', 'machine', ['lats', 'back'], 2.5, 120, [6, 12], [
    'Reduce the assistance over time — that is the progression.',
  ], ['pull-up', 'lat-pulldown']),
  ex('lat-pulldown', 'Lat Pulldown', 'cable', ['lats', 'biceps'], 2.5, 120, [8, 12], [
    'Slight lean back, pull to the collarbone, control up.',
  ], ['pull-up', 'assisted-pull-up']),

  // ---- Arms ----
  ex('barbell-curl', 'Barbell Curl', 'barbell', ['biceps'], 2.5, 90, [8, 12], [
    'Elbows pinned to your sides; no hip English.',
  ], ['dumbbell-curl', 'cable-curl']),
  ex('dumbbell-curl', 'Dumbbell Curl', 'dumbbell', ['biceps'], 1, 60, [8, 15], [
    'Rotate the pinky up as you curl; full straight-arm bottom.',
  ], ['barbell-curl', 'hammer-curl']),
  ex('hammer-curl', 'Hammer Curl', 'dumbbell', ['biceps', 'forearms'], 1, 60, [8, 15], [
    'Neutral grip the whole way.',
  ], ['dumbbell-curl']),
  ex('cable-curl', 'Cable Curl', 'cable', ['biceps'], 1.25, 60, [10, 15], [
    'Constant tension; step back from the stack.',
  ], ['barbell-curl', 'dumbbell-curl']),
  ex('triceps-pushdown', 'Triceps Pushdown', 'cable', ['triceps'], 1.25, 60, [10, 15], [
    'Elbows glued to the ribs; only the forearm moves.',
  ], ['overhead-triceps-extension', 'close-grip-bench']),
  ex('overhead-triceps-extension', 'Overhead Triceps Extension', 'cable', ['triceps'], 1.25, 60, [10, 15], [
    'Big stretch behind the head; don’t flare the elbows.',
  ], ['triceps-pushdown']),
  ex('close-grip-bench', 'Close-Grip Bench Press', 'barbell', ['triceps', 'chest'], 2.5, 150, [6, 10], [
    'Hands just inside shoulder width; elbows tucked.',
  ], ['bench-press', 'triceps-pushdown']),
  ex('skull-crusher', 'Skull Crusher', 'barbell', ['triceps'], 2.5, 90, [8, 12], [
    'Lower to the forehead or just behind; elbows stay put.',
  ], ['triceps-pushdown', 'close-grip-bench']),

  // ---- Core ----
  ex('plank', 'Plank', 'bodyweight', ['core'], 0, 60, [1, 1], [
    'Squeeze glutes, tuck ribs, breathe. Log seconds as reps.',
  ]),
  ex('hanging-knee-raise', 'Hanging Knee Raise', 'bodyweight', ['core'], 0, 90, [8, 15], [
    'Curl the pelvis, don’t just swing the legs.',
  ], ['cable-crunch']),
  ex('cable-crunch', 'Cable Crunch', 'cable', ['core'], 2.5, 90, [10, 15], [
    'Kneel, crunch the ribs toward the pelvis; hips stay still.',
  ], ['hanging-knee-raise']),
  ex('ab-wheel', 'Ab Wheel Rollout', 'bodyweight', ['core'], 0, 90, [6, 12], [
    'Only roll as far as you can keep the back flat.',
  ], ['plank']),
];

export const EXERCISE_MAP: Record<string, ExerciseDef> = Object.fromEntries(
  EXERCISES.map((e) => [e.id, e]),
);

export function exerciseName(id: string): string {
  return EXERCISE_MAP[id]?.name ?? id;
}
