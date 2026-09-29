/**
 * Orchestration between screens, the progression engine, and the database.
 */
import { EXERCISE_MAP } from '../content/exercises';
import { PROGRAM_MAP } from '../content/programs';
import { PREvent, detectPRs } from '../core/oneRepMax';
import { advance, planSession } from '../engine/progression';
import { ProgressionEvent, SessionPlan, SessionResult } from '../engine/types';
import {
  NewEntryInput,
  WorkoutRecord,
  countCompletedWorkouts,
  createWorkout,
  finishWorkout,
  getActiveGym,
  getActiveRun,
  getPRState,
  recordMilestone,
  savePRState,
  saveRunState,
} from '../db/repos';
import { resetSessionEvents } from '../state/session';

/** The next planned session for the active program run, or null. */
export function nextPlannedSession(): { plan: SessionPlan; runId: string } | null {
  const run = getActiveRun();
  if (!run) return null;
  const program = PROGRAM_MAP[run.programId];
  if (!program) return null;
  const gym = getActiveGym();
  return { plan: planSession(program, run.state, gym), runId: run.id };
}

export function startProgramWorkout(plan: SessionPlan): WorkoutRecord {
  resetSessionEvents();
  const entries: NewEntryInput[] = plan.slots.map((slot) => ({
    exerciseId: slot.exerciseId,
    slotId: slot.slotId,
    restSeconds: slot.restSeconds,
    sets: slot.sets.map((s) => ({
      kind: s.kind,
      targetWeightKg: s.targetWeightKg,
      targetReps: s.targetReps,
    })),
  }));
  const run = getActiveRun();
  return createWorkout({
    programId: run?.programId ?? null,
    programDayId: plan.dayId,
    sessionIndex: plan.sessionIndex,
    dayName: plan.dayName,
    entries,
  });
}

export function startFreestyleWorkout(): WorkoutRecord {
  resetSessionEvents();
  return createWorkout({
    programId: null,
    programDayId: null,
    sessionIndex: null,
    dayName: null,
    entries: [],
  });
}

/** Detect + persist PRs for a just-completed working set. Returns new events. */
export function recordSetPRs(
  exerciseId: string,
  weightKg: number,
  reps: number,
): PREvent[] {
  if (weightKg <= 0 || reps <= 0) return [];
  const state = getPRState(exerciseId);
  const { events, state: next } = detectPRs(exerciseId, { weightKg, reps }, state);
  savePRState(exerciseId, next);
  return events;
}

export interface FinishOutcome {
  progressionEvents: ProgressionEvent[];
  milestones: string[];
}

/**
 * Finish a workout: persist completion, advance the program run if this was
 * a program session, and evaluate milestones.
 */
export function completeWorkout(workout: WorkoutRecord, note = ''): FinishOutcome {
  if (!finishWorkout(workout.id, note)) {
    return { progressionEvents: [], milestones: [] };
  }

  let progressionEvents: ProgressionEvent[] = [];
  const run = getActiveRun();
  if (workout.programId && workout.programDayId && run && run.programId === workout.programId) {
    const program = PROGRAM_MAP[workout.programId];
    if (program) {
      const result: SessionResult = {
        dayId: workout.programDayId,
        slots: workout.entries
          .filter((e) => e.slotId !== null)
          .map((e) => ({
            slotId: e.slotId!,
            sets: e.sets
              .filter((s) => s.completedAt !== null && s.kind !== 'warmup')
              .map((s) => ({
                kind: s.kind,
                weightKg: s.actualWeightKg ?? 0,
                reps: s.actualReps ?? 0,
                isFailure: s.isFailure,
                rpe: s.rpe ?? undefined,
              })),
          })),
      };
      const gym = getActiveGym();
      const outcome = advance(program, run.state, result, gym);
      saveRunState(run.id, outcome.state);
      progressionEvents = outcome.events;
    }
  }

  const milestones: string[] = [];
  const count = countCompletedWorkouts();
  const thresholds: Array<[string, number]> = [
    ['first-workout', 1],
    ['workouts-10', 10],
    ['workouts-50', 50],
    ['workouts-100', 100],
  ];
  for (const [id, n] of thresholds) {
    if (count >= n && recordMilestone(id)) milestones.push(id);
  }
  return { progressionEvents, milestones };
}

export function milestoneTitle(id: string): string {
  switch (id) {
    case 'first-workout':
      return 'First workout logged. It begins.';
    case 'workouts-10':
      return '10 workouts. A habit is forming.';
    case 'workouts-50':
      return '50 workouts. This is who you are now.';
    case 'workouts-100':
      return '100 workouts. Veteran status.';
    default:
      return id;
  }
}

export function exerciseDisplayName(id: string): string {
  return EXERCISE_MAP[id]?.name ?? id;
}
