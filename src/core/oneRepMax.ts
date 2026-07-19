/**
 * Estimated 1RM via Epley, capped sensibly for high-rep sets:
 * beyond 10 reps the formula inflates, so reps are clamped to 10.
 */
export function estimatedOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  const cappedReps = Math.min(reps, 10);
  return Math.round(weightKg * (1 + cappedReps / 30) * 100) / 100;
}

export interface SetLike {
  weightKg: number;
  reps: number;
}

export type PRKind = 'e1rm' | 'weight' | 'repsAtWeight';

export interface PREvent {
  kind: PRKind;
  exerciseId: string;
  weightKg: number;
  reps: number;
  /** For e1rm PRs, the new estimated max. */
  e1rmKg?: number;
}

export interface ExercisePRState {
  bestE1rmKg: number;
  bestWeightKg: number;
  /** weightKg (rounded to 2dp string key) -> best reps at that weight */
  bestRepsAtWeight: Record<string, number>;
}

export function emptyPRState(): ExercisePRState {
  return { bestE1rmKg: 0, bestWeightKg: 0, bestRepsAtWeight: {} };
}

function weightKey(w: number): string {
  return (Math.round(w * 100) / 100).toFixed(2);
}

/**
 * Feed a completed working set; returns any PR events and the updated state.
 * Pure — persistence decides what to do with it.
 */
export function detectPRs(
  exerciseId: string,
  set: SetLike,
  state: ExercisePRState,
): { events: PREvent[]; state: ExercisePRState } {
  const events: PREvent[] = [];
  const next: ExercisePRState = {
    bestE1rmKg: state.bestE1rmKg,
    bestWeightKg: state.bestWeightKg,
    bestRepsAtWeight: { ...state.bestRepsAtWeight },
  };
  if (set.weightKg <= 0 || set.reps <= 0) return { events, state: next };

  const e1rm = estimatedOneRepMax(set.weightKg, set.reps);
  if (e1rm > next.bestE1rmKg) {
    if (next.bestE1rmKg > 0) {
      events.push({ kind: 'e1rm', exerciseId, weightKg: set.weightKg, reps: set.reps, e1rmKg: e1rm });
    }
    next.bestE1rmKg = e1rm;
  }
  if (set.weightKg > next.bestWeightKg) {
    if (next.bestWeightKg > 0) {
      events.push({ kind: 'weight', exerciseId, weightKg: set.weightKg, reps: set.reps });
    }
    next.bestWeightKg = set.weightKg;
  }
  const key = weightKey(set.weightKg);
  const prevReps = next.bestRepsAtWeight[key] ?? 0;
  if (set.reps > prevReps) {
    if (prevReps > 0) {
      events.push({ kind: 'repsAtWeight', exerciseId, weightKg: set.weightKg, reps: set.reps });
    }
    next.bestRepsAtWeight[key] = set.reps;
  }
  return { events, state: next };
}
