/**
 * ProgressionEngine types — pure value types, no persistence imports.
 * A ProgramDef is bundled content; RunState is the user's serialized progress.
 */

export interface LinearScheme {
  type: 'linear';
  sets: number;
  reps: number;
  incrementKg: number;
  /** Consecutive missed sessions before an automatic deload. */
  deloadAfterFails: number;
  /** Deload percentage, e.g. 10 = drop 10%. */
  deloadPct: number;
  /** Last working set is AMRAP; big overshoots suggest a double increment. */
  amrapLastSet?: boolean;
}

export interface DoubleScheme {
  type: 'double';
  sets: number;
  repMin: number;
  repMax: number;
  incrementKg: number;
}

export type Scheme = LinearScheme | DoubleScheme;

export interface ProgramSlot {
  /** Unique within the program, e.g. "day-a/back-squat". */
  id: string;
  exerciseId: string;
  substitutions: string[];
  scheme: Scheme;
  restSeconds: number;
  warmup: 'ramped' | 'none';
  /** Suggested starting weight for onboarding (kg). */
  defaultStartKg: number;
}

export interface ProgramDay {
  id: string;
  name: string;
  slots: ProgramSlot[];
}

export interface ProgramDef {
  id: string;
  version: number;
  name: string;
  tagline: string;
  level: 'novice' | 'intermediate';
  daysPerWeek: number;
  explainer: string;
  /** Intermediate programs surface RPE; novice programs hide it. */
  showRpe: boolean;
  days: ProgramDay[];
  /** Sessions cycle through this pattern of day ids. */
  schedule: { pattern: string[] };
}

export interface SlotState {
  weightKg: number;
  /** Current per-set rep target (moves in double progression / microplate fallback). */
  currentReps: number;
  failStreak: number;
  deloadCount: number;
  /** Set when the user swapped in a listed substitution. */
  substitutedExerciseId?: string;
}

export interface RunState {
  programId: string;
  programVersion: number;
  /** Completed session count; also indexes the schedule pattern. */
  sessionIndex: number;
  slots: Record<string, SlotState>;
}

// ---- Planning ----

export type SetKind = 'warmup' | 'working' | 'amrap';

export interface PlannedSet {
  kind: SetKind;
  targetWeightKg: number;
  targetReps: number;
}

export interface PlannedSlot {
  slotId: string;
  exerciseId: string;
  restSeconds: number;
  sets: PlannedSet[];
}

export interface SessionPlan {
  dayId: string;
  dayName: string;
  sessionIndex: number;
  slots: PlannedSlot[];
}

// ---- Results ----

export interface SetResult {
  kind: SetKind;
  weightKg: number;
  reps: number;
  isFailure?: boolean;
  rpe?: number;
}

export interface SlotResult {
  slotId: string;
  sets: SetResult[];
}

export interface SessionResult {
  dayId: string;
  slots: SlotResult[];
}

// ---- Events (the summary screen renders these) ----

export type ProgressionEvent =
  | { type: 'increment'; slotId: string; exerciseId: string; fromKg: number; toKg: number }
  | { type: 'repeat'; slotId: string; exerciseId: string; weightKg: number; missStreak: number }
  | { type: 'deload'; slotId: string; exerciseId: string; fromKg: number; toKg: number }
  | { type: 'graduationNudge'; slotId: string; exerciseId: string }
  | { type: 'amrapDouble'; slotId: string; exerciseId: string; standardKg: number; suggestedKg: number }
  | { type: 'repProgress'; slotId: string; exerciseId: string; weightKg: number; fromReps: number; toReps: number }
  | { type: 'microplateHint'; slotId: string; exerciseId: string; wantedKg: number; heldKg: number };

export interface AdvanceOutcome {
  state: RunState;
  events: ProgressionEvent[];
}
