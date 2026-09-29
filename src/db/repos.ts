/**
 * Repositories: plain synchronous functions over the singleton database.
 * Screens re-query on focus; a tiny version counter invalidates memoized views.
 */
import { ExercisePRState, emptyPRState } from '../core/oneRepMax';
import { DEFAULT_GYM_KG, DEFAULT_LB_PLATES, GymProfile, LB } from '../core/plateMath';
import { Unit } from '../core/units';
import { RunState, SetKind } from '../engine/types';
import { getDb, newId } from './database';
import { assertValidSetNumber, SetNumericField } from '../core/setValidation';

// ---- change notification (useSyncExternalStore-compatible) ----

let version = 0;
const listeners = new Set<() => void>();

export function dbVersion(): number {
  return version;
}

export function subscribeDb(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function bump(): void {
  version++;
  listeners.forEach((l) => l());
}

// ---- settings ----

export interface AppSettings {
  unit: Unit;
  restTimerSound: boolean;
  haptics: boolean;
  trialStartedAt: number | null;
  purchased: boolean;
  activeGymId: string;
  onboarded: boolean;
}

const SETTINGS_DEFAULTS: AppSettings = {
  unit: 'kg',
  restTimerSound: true,
  haptics: true,
  trialStartedAt: null,
  purchased: false,
  activeGymId: 'default-kg',
  onboarded: false,
};

export function getSettings(): AppSettings {
  const rows = getDb().getAllSync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    unit: (map.unit as Unit) ?? SETTINGS_DEFAULTS.unit,
    restTimerSound: map.restTimerSound !== '0',
    haptics: map.haptics !== '0',
    trialStartedAt: map.trialStartedAt ? Number(map.trialStartedAt) : null,
    purchased: map.purchased === '1',
    activeGymId: map.activeGymId ?? SETTINGS_DEFAULTS.activeGymId,
    onboarded: map.onboarded === '1',
  };
}

export function setSetting(key: keyof AppSettings, value: string | number | boolean | null): void {
  const str =
    value === null ? '' : typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
  getDb().runSync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, str],
  );
  bump();
}

// ---- gym profiles ----

export function ensureSeedData(): void {
  const db = getDb();
  const count = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM gym_profiles');
  if ((count?.n ?? 0) === 0) {
    db.runSync(
      'INSERT INTO gym_profiles (id, name, bar_weight_kg, plates_json, is_active) VALUES (?, ?, ?, ?, 1)',
      [
        DEFAULT_GYM_KG.id,
        DEFAULT_GYM_KG.name,
        DEFAULT_GYM_KG.barWeightKg,
        JSON.stringify(DEFAULT_GYM_KG.plates),
      ],
    );
    db.runSync(
      'INSERT INTO gym_profiles (id, name, bar_weight_kg, plates_json, is_active) VALUES (?, ?, ?, ?, 0)',
      ['default-lb', 'LB Gym', 45 * LB, JSON.stringify(DEFAULT_LB_PLATES)],
    );
  }
  const settings = getSettings();
  if (settings.trialStartedAt === null) {
    setSetting('trialStartedAt', Date.now());
  }
}

interface GymRow {
  id: string;
  name: string;
  bar_weight_kg: number;
  plates_json: string;
  is_active: number;
}

function rowToGym(r: GymRow): GymProfile {
  return {
    id: r.id,
    name: r.name,
    barWeightKg: r.bar_weight_kg,
    plates: JSON.parse(r.plates_json),
  };
}

export function listGyms(): GymProfile[] {
  return getDb()
    .getAllSync<GymRow>('SELECT * FROM gym_profiles ORDER BY name')
    .map(rowToGym);
}

export function getActiveGym(): GymProfile {
  const r = getDb().getFirstSync<GymRow>(
    'SELECT * FROM gym_profiles WHERE is_active = 1 LIMIT 1',
  );
  return r ? rowToGym(r) : DEFAULT_GYM_KG;
}

export function setActiveGym(id: string): void {
  const db = getDb();
  db.withTransactionSync(() => {
    db.runSync('UPDATE gym_profiles SET is_active = 0');
    db.runSync('UPDATE gym_profiles SET is_active = 1 WHERE id = ?', [id]);
  });
  bump();
}

export function saveGym(gym: GymProfile): void {
  getDb().runSync(
    `INSERT INTO gym_profiles (id, name, bar_weight_kg, plates_json, is_active)
     VALUES (?, ?, ?, ?, 0)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name,
       bar_weight_kg = excluded.bar_weight_kg, plates_json = excluded.plates_json`,
    [gym.id, gym.name, gym.barWeightKg, JSON.stringify(gym.plates)],
  );
  bump();
}

// ---- program runs ----

export interface ProgramRunRecord {
  id: string;
  programId: string;
  programVersion: number;
  startedAt: number;
  state: RunState;
  isActive: boolean;
}

interface RunRow {
  id: string;
  program_id: string;
  program_version: number;
  started_at: number;
  state_json: string;
  is_active: number;
}

export function getActiveRun(): ProgramRunRecord | null {
  const r = getDb().getFirstSync<RunRow>(
    'SELECT * FROM program_runs WHERE is_active = 1 ORDER BY started_at DESC LIMIT 1',
  );
  if (!r) return null;
  return {
    id: r.id,
    programId: r.program_id,
    programVersion: r.program_version,
    startedAt: r.started_at,
    state: JSON.parse(r.state_json),
    isActive: true,
  };
}

export function startRun(state: RunState): ProgramRunRecord {
  const db = getDb();
  const id = newId();
  const startedAt = Date.now();
  db.withTransactionSync(() => {
    db.runSync('UPDATE program_runs SET is_active = 0');
    db.runSync(
      'INSERT INTO program_runs (id, program_id, program_version, started_at, state_json, is_active) VALUES (?, ?, ?, ?, ?, 1)',
      [id, state.programId, state.programVersion, startedAt, JSON.stringify(state)],
    );
  });
  bump();
  return {
    id,
    programId: state.programId,
    programVersion: state.programVersion,
    startedAt,
    state,
    isActive: true,
  };
}

export function saveRunState(runId: string, state: RunState): void {
  getDb().runSync('UPDATE program_runs SET state_json = ? WHERE id = ?', [
    JSON.stringify(state),
    runId,
  ]);
  bump();
}

export function stopActiveRun(): void {
  getDb().runSync('UPDATE program_runs SET is_active = 0');
  bump();
}

// ---- workouts ----

export interface SetRecord {
  id: string;
  entryId: string;
  exerciseId: string;
  orderIndex: number;
  kind: SetKind;
  targetWeightKg: number | null;
  targetReps: number | null;
  actualWeightKg: number | null;
  actualReps: number | null;
  rpe: number | null;
  isFailure: boolean;
  completedAt: number | null;
  note: string;
}

export interface EntryRecord {
  id: string;
  workoutId: string;
  exerciseId: string;
  slotId: string | null;
  orderIndex: number;
  restSeconds: number;
  sets: SetRecord[];
}

export interface WorkoutRecord {
  id: string;
  startedAt: number;
  finishedAt: number | null;
  durationSeconds: number;
  note: string;
  programId: string | null;
  programDayId: string | null;
  sessionIndex: number | null;
  dayName: string | null;
  isCompleted: boolean;
  entries: EntryRecord[];
}

interface WorkoutRow {
  id: string;
  started_at: number;
  finished_at: number | null;
  duration_seconds: number;
  note: string;
  program_id: string | null;
  program_day_id: string | null;
  session_index: number | null;
  day_name: string | null;
  is_completed: number;
}

interface EntryRow {
  id: string;
  workout_id: string;
  exercise_id: string;
  slot_id: string | null;
  order_index: number;
  rest_seconds: number;
}

interface SetRow {
  id: string;
  entry_id: string;
  exercise_id: string;
  order_index: number;
  kind: string;
  target_weight_kg: number | null;
  target_reps: number | null;
  actual_weight_kg: number | null;
  actual_reps: number | null;
  rpe: number | null;
  is_failure: number;
  completed_at: number | null;
  note: string;
}

function rowToSet(r: SetRow): SetRecord {
  return {
    id: r.id,
    entryId: r.entry_id,
    exerciseId: r.exercise_id,
    orderIndex: r.order_index,
    kind: r.kind as SetKind,
    targetWeightKg: r.target_weight_kg,
    targetReps: r.target_reps,
    actualWeightKg: r.actual_weight_kg,
    actualReps: r.actual_reps,
    rpe: r.rpe,
    isFailure: r.is_failure === 1,
    completedAt: r.completed_at,
    note: r.note,
  };
}

function loadEntries(workoutId: string): EntryRecord[] {
  const db = getDb();
  const entries = db.getAllSync<EntryRow>(
    'SELECT * FROM exercise_entries WHERE workout_id = ? ORDER BY order_index',
    [workoutId],
  );
  return entries.map((e) => ({
    id: e.id,
    workoutId: e.workout_id,
    exerciseId: e.exercise_id,
    slotId: e.slot_id,
    orderIndex: e.order_index,
    restSeconds: e.rest_seconds,
    sets: db
      .getAllSync<SetRow>('SELECT * FROM set_entries WHERE entry_id = ? ORDER BY order_index', [e.id])
      .map(rowToSet),
  }));
}

function rowToWorkout(r: WorkoutRow): WorkoutRecord {
  return {
    id: r.id,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    durationSeconds: r.duration_seconds,
    note: r.note,
    programId: r.program_id,
    programDayId: r.program_day_id,
    sessionIndex: r.session_index,
    dayName: r.day_name,
    isCompleted: r.is_completed === 1,
    entries: loadEntries(r.id),
  };
}

export function getWorkout(id: string): WorkoutRecord | null {
  const r = getDb().getFirstSync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', [id]);
  return r ? rowToWorkout(r) : null;
}

export function getInProgressWorkout(): WorkoutRecord | null {
  const r = getDb().getFirstSync<WorkoutRow>(
    'SELECT * FROM workouts WHERE is_completed = 0 ORDER BY started_at DESC LIMIT 1',
  );
  return r ? rowToWorkout(r) : null;
}

export function listCompletedWorkouts(limit = 200): WorkoutRecord[] {
  return getDb()
    .getAllSync<WorkoutRow>(
      'SELECT * FROM workouts WHERE is_completed = 1 ORDER BY started_at DESC LIMIT ?',
      [limit],
    )
    .map(rowToWorkout);
}

export function countCompletedWorkouts(): number {
  return (
    getDb().getFirstSync<{ n: number }>(
      'SELECT COUNT(*) AS n FROM workouts WHERE is_completed = 1',
    )?.n ?? 0
  );
}

export interface NewSetInput {
  kind: SetKind;
  targetWeightKg: number | null;
  targetReps: number | null;
}

export interface NewEntryInput {
  exerciseId: string;
  slotId: string | null;
  restSeconds: number;
  sets: NewSetInput[];
}

export function createWorkout(params: {
  programId: string | null;
  programDayId: string | null;
  sessionIndex: number | null;
  dayName: string | null;
  entries: NewEntryInput[];
}): WorkoutRecord {
  const db = getDb();
  const workoutId = newId();
  db.withTransactionSync(() => {
    db.runSync(
      'INSERT INTO workouts (id, started_at, program_id, program_day_id, session_index, day_name) VALUES (?, ?, ?, ?, ?, ?)',
      [workoutId, Date.now(), params.programId, params.programDayId, params.sessionIndex, params.dayName],
    );
    params.entries.forEach((entry, ei) => {
      const entryId = newId();
      db.runSync(
        'INSERT INTO exercise_entries (id, workout_id, exercise_id, slot_id, order_index, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
        [entryId, workoutId, entry.exerciseId, entry.slotId, ei, entry.restSeconds],
      );
      entry.sets.forEach((s, si) => {
        db.runSync(
          `INSERT INTO set_entries (id, entry_id, exercise_id, order_index, kind, target_weight_kg, target_reps, actual_weight_kg, actual_reps)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [newId(), entryId, entry.exerciseId, si, s.kind, s.targetWeightKg, s.targetReps, s.targetWeightKg, s.targetReps],
        );
      });
    });
  });
  bump();
  return getWorkout(workoutId)!;
}

export function updateSet(
  setId: string,
  fields: Partial<Pick<SetRecord, 'actualWeightKg' | 'actualReps' | 'rpe' | 'isFailure' | 'completedAt' | 'note' | 'kind'>>,
): boolean {
  const cols: string[] = [];
  const vals: (string | number | null)[] = [];
  const mapping: Record<string, string> = {
    actualWeightKg: 'actual_weight_kg',
    actualReps: 'actual_reps',
    rpe: 'rpe',
    isFailure: 'is_failure',
    completedAt: 'completed_at',
    note: 'note',
    kind: 'kind',
  };
  // One pass over the mapping: validate as we bind, so the validated fields and the bound
  // columns are the same list by construction and cannot drift apart.
  const nonNumeric = new Set(['note', 'kind', 'isFailure', 'completedAt']);
  for (const [k, col] of Object.entries(mapping)) {
    if (!(k in fields)) continue;
    const v = (fields as Record<string, unknown>)[k];
    if (v === undefined) continue;
    if (v !== null && !nonNumeric.has(k)) {
      if (typeof v !== 'number') throw new Error(`${k} must be a number`);
      assertValidSetNumber(k as SetNumericField, v);
    }
    cols.push(`${col} = ?`);
    vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : (v as string | number | null));
  }
  if (cols.length === 0) return false;
  vals.push(setId);
  const result = getDb().runSync(`UPDATE set_entries SET ${cols.join(', ')} WHERE id = ?`, vals);
  if (result.changes === 0) return false;
  bump();
  return true;
}

export function addSetToEntry(entryId: string, exerciseId: string, set: NewSetInput): void {
  const db = getDb();
  const max = db.getFirstSync<{ m: number | null }>(
    'SELECT MAX(order_index) AS m FROM set_entries WHERE entry_id = ?',
    [entryId],
  );
  db.runSync(
    `INSERT INTO set_entries (id, entry_id, exercise_id, order_index, kind, target_weight_kg, target_reps, actual_weight_kg, actual_reps)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [newId(), entryId, exerciseId, (max?.m ?? -1) + 1, set.kind, set.targetWeightKg, set.targetReps, set.targetWeightKg, set.targetReps],
  );
  bump();
}

export function deleteSet(setId: string): boolean {
  const result = getDb().runSync('DELETE FROM set_entries WHERE id = ?', [setId]);
  if (result.changes === 0) return false;
  bump();
  return true;
}

export function addEntryToWorkout(workoutId: string, entry: NewEntryInput): void {
  const db = getDb();
  const max = db.getFirstSync<{ m: number | null }>(
    'SELECT MAX(order_index) AS m FROM exercise_entries WHERE workout_id = ?',
    [workoutId],
  );
  const entryId = newId();
  db.withTransactionSync(() => {
    db.runSync(
      'INSERT INTO exercise_entries (id, workout_id, exercise_id, slot_id, order_index, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
      [entryId, workoutId, entry.exerciseId, entry.slotId, (max?.m ?? -1) + 1, entry.restSeconds],
    );
    entry.sets.forEach((s, si) => {
      db.runSync(
        `INSERT INTO set_entries (id, entry_id, exercise_id, order_index, kind, target_weight_kg, target_reps, actual_weight_kg, actual_reps)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId(), entryId, entry.exerciseId, si, s.kind, s.targetWeightKg, s.targetReps, s.targetWeightKg, s.targetReps],
      );
    });
  });
  bump();
}

export function deleteEntry(entryId: string): boolean {
  const result = getDb().runSync('DELETE FROM exercise_entries WHERE id = ?', [entryId]);
  if (result.changes === 0) return false;
  bump();
  return true;
}

export function finishWorkout(workoutId: string, note = ''): boolean {
  const now = Date.now();
  const db = getDb();
  const w = db.getFirstSync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', [workoutId]);
  if (!w || w.is_completed === 1) return false;
  db.runSync(
    'UPDATE workouts SET is_completed = 1, finished_at = ?, duration_seconds = ?, note = ? WHERE id = ?',
    [now, Math.max(0, Math.round((now - w.started_at) / 1000)), note, workoutId],
  );
  bump();
  return true;
}

export function deleteWorkout(workoutId: string): boolean {
  const result = getDb().runSync('DELETE FROM workouts WHERE id = ?', [workoutId]);
  if (result.changes === 0) return false;
  bump();
  return true;
}

// ---- per-exercise history / PRs ----

export interface HistoryPoint {
  completedAt: number;
  weightKg: number;
  reps: number;
}

export function exerciseHistory(exerciseId: string, limit = 500): HistoryPoint[] {
  return getDb().getAllSync<HistoryPoint>(
    `SELECT s.completed_at AS completedAt, s.actual_weight_kg AS weightKg, s.actual_reps AS reps
     FROM set_entries s
     JOIN exercise_entries e ON e.id = s.entry_id
     JOIN workouts w ON w.id = e.workout_id
     WHERE s.exercise_id = ? AND s.kind != 'warmup' AND s.completed_at IS NOT NULL
       AND s.actual_weight_kg IS NOT NULL AND s.actual_reps > 0 AND w.is_completed = 1
     ORDER BY s.completed_at ASC LIMIT ?`,
    [exerciseId, limit],
  );
}

export function loggedExerciseIds(): string[] {
  return getDb()
    .getAllSync<{ exercise_id: string }>(
      `SELECT DISTINCT s.exercise_id
       FROM set_entries s JOIN workouts w ON w.id = (SELECT workout_id FROM exercise_entries WHERE id = s.entry_id)
       WHERE w.is_completed = 1 AND s.completed_at IS NOT NULL`,
    )
    .map((r) => r.exercise_id);
}

export function getPRState(exerciseId: string): ExercisePRState {
  const r = getDb().getFirstSync<{ state_json: string }>(
    'SELECT state_json FROM pr_state WHERE exercise_id = ?',
    [exerciseId],
  );
  return r ? JSON.parse(r.state_json) : emptyPRState();
}

export function savePRState(exerciseId: string, state: ExercisePRState): void {
  getDb().runSync(
    'INSERT INTO pr_state (exercise_id, state_json) VALUES (?, ?) ON CONFLICT(exercise_id) DO UPDATE SET state_json = excluded.state_json',
    [exerciseId, JSON.stringify(state)],
  );
  bump();
}

// ---- milestones ----

export const MILESTONE_IDS = ['first-workout', 'workouts-10', 'workouts-50', 'workouts-100'] as const;

export function achievedMilestones(): Set<string> {
  return new Set(
    getDb()
      .getAllSync<{ id: string }>('SELECT id FROM milestones')
      .map((r) => r.id),
  );
}

export function recordMilestone(id: string): boolean {
  const existing = getDb().getFirstSync<{ id: string }>(
    'SELECT id FROM milestones WHERE id = ?',
    [id],
  );
  if (existing) return false;
  getDb().runSync('INSERT INTO milestones (id, achieved_at) VALUES (?, ?)', [id, Date.now()]);
  bump();
  return true;
}
