/**
 * The brain. Pure, deterministic: (program, state, results, gym) → next state + events.
 * No persistence imports; operates on value snapshots only.
 */
import { GymProfile, roundToAchievable } from '../core/plateMath';
import { generateWarmup } from '../core/warmup';
import {
  AdvanceOutcome,
  PlannedSet,
  PlannedSlot,
  ProgramDef,
  ProgramSlot,
  ProgressionEvent,
  RunState,
  SessionPlan,
  SessionResult,
  SlotResult,
  SlotState,
} from './types';

const EPS = 1e-6;

/** How many extra reps over target an AMRAP must hit to suggest a double jump. */
export const AMRAP_DOUBLE_MARGIN = 5;
/** Deloads on the same lift before we nudge toward double progression. */
export const GRADUATION_DELOAD_COUNT = 2;
/** Max plate-rounded jump we accept before falling back to hold-weight-add-rep. */
const MAX_JUMP_FACTOR = 2;

export function initRunState(
  program: ProgramDef,
  startWeights?: Record<string, number>,
): RunState {
  const slots: Record<string, SlotState> = {};
  for (const day of program.days) {
    for (const slot of day.slots) {
      slots[slot.id] = {
        weightKg: startWeights?.[slot.id] ?? slot.defaultStartKg,
        currentReps: initialReps(slot),
        failStreak: 0,
        deloadCount: 0,
      };
    }
  }
  return {
    programId: program.id,
    programVersion: program.version,
    sessionIndex: 0,
    slots,
  };
}

function initialReps(slot: ProgramSlot): number {
  return slot.scheme.type === 'linear' ? slot.scheme.reps : slot.scheme.repMin;
}

export function dayForSession(program: ProgramDef, sessionIndex: number): string {
  const pattern = program.schedule.pattern;
  return pattern[sessionIndex % pattern.length];
}

/** Build the concrete plan for the next session (Today screen + active workout). */
export function planSession(
  program: ProgramDef,
  state: RunState,
  gym: GymProfile,
): SessionPlan {
  const dayId = dayForSession(program, state.sessionIndex);
  const day = program.days.find((d) => d.id === dayId);
  if (!day) throw new Error(`Program ${program.id} has no day ${dayId}`);

  const slots: PlannedSlot[] = day.slots.map((slot) => {
    const s = state.slots[slot.id];
    const weight = s?.weightKg ?? slot.defaultStartKg;
    const reps = s?.currentReps ?? initialReps(slot);
    const sets: PlannedSet[] = [];

    if (slot.warmup === 'ramped') {
      for (const w of generateWarmup(weight, gym)) {
        sets.push({ kind: 'warmup', targetWeightKg: w.weightKg, targetReps: w.reps });
      }
    }
    const workingCount = slot.scheme.sets;
    const amrapLast = slot.scheme.type === 'linear' && !!slot.scheme.amrapLastSet;
    for (let i = 0; i < workingCount; i++) {
      const isLast = i === workingCount - 1;
      sets.push({
        kind: amrapLast && isLast ? 'amrap' : 'working',
        targetWeightKg: weight,
        targetReps: reps,
      });
    }
    return {
      slotId: slot.id,
      exerciseId: s?.substitutedExerciseId ?? slot.exerciseId,
      restSeconds: slot.restSeconds,
      sets,
    };
  });

  return { dayId, dayName: day.name, sessionIndex: state.sessionIndex, slots };
}

/** All working/amrap sets hit at least the target rep count and none flagged failure. */
function slotSucceeded(result: SlotResult, targetReps: number): boolean {
  const workSets = result.sets.filter((s) => s.kind !== 'warmup');
  if (workSets.length === 0) return false;
  return workSets.every((s) => s.reps >= targetReps && !s.isFailure);
}

/**
 * Round `current + increment` to a loadable weight. If the gym can't express
 * the increment (no micro-plates), returns null → caller holds weight + adds a rep.
 */
function nextLoadableWeight(
  currentKg: number,
  incrementKg: number,
  gym: GymProfile,
): number | null {
  // Bodyweight slots (increment 0) progress by reps, never by load.
  if (incrementKg <= 0) return null;
  const wanted = currentKg + incrementKg;
  let next = roundToAchievable(wanted, gym, 'nearest');
  if (next <= currentKg + EPS) {
    next = roundToAchievable(wanted, gym, 'up');
  }
  if (next <= currentKg + EPS) return null;
  if (next - currentKg > incrementKg * MAX_JUMP_FACTOR + EPS) return null;
  return next;
}

export function advance(
  program: ProgramDef,
  state: RunState,
  result: SessionResult,
  gym: GymProfile,
): AdvanceOutcome {
  const day = program.days.find((d) => d.id === result.dayId);
  if (!day) throw new Error(`Program ${program.id} has no day ${result.dayId}`);

  const events: ProgressionEvent[] = [];
  const nextSlots: Record<string, SlotState> = { ...state.slots };

  for (const slot of day.slots) {
    const slotResult = result.slots.find((r) => r.slotId === slot.id);
    const prev = state.slots[slot.id] ?? {
      weightKg: slot.defaultStartKg,
      currentReps: initialReps(slot),
      failStreak: 0,
      deloadCount: 0,
    };
    if (!slotResult || slotResult.sets.filter((s) => s.kind !== 'warmup').length === 0) {
      // Skipped exercise: no change, no penalty.
      continue;
    }
    const exerciseId = prev.substitutedExerciseId ?? slot.exerciseId;
    const outcome =
      slot.scheme.type === 'linear'
        ? advanceLinear(slot, prev, slotResult, gym, exerciseId, slot.scheme)
        : advanceDouble(slot, prev, slotResult, gym, exerciseId, slot.scheme);
    nextSlots[slot.id] = outcome.state;
    events.push(...outcome.events);
  }

  return {
    state: {
      ...state,
      sessionIndex: state.sessionIndex + 1,
      slots: nextSlots,
    },
    events,
  };
}

function advanceLinear(
  slot: ProgramSlot,
  prev: SlotState,
  result: SlotResult,
  gym: GymProfile,
  exerciseId: string,
  scheme: Extract<ProgramSlot['scheme'], { type: 'linear' }>,
): { state: SlotState; events: ProgressionEvent[] } {
  const events: ProgressionEvent[] = [];
  const succeeded = slotSucceeded(result, prev.currentReps);

  if (succeeded) {
    const next = nextLoadableWeight(prev.weightKg, scheme.incrementKg, gym);
    let state: SlotState;
    if (next === null) {
      state = { ...prev, currentReps: prev.currentReps + 1, failStreak: 0 };
      if (scheme.incrementKg > 0) {
        events.push({
          type: 'microplateHint',
          slotId: slot.id,
          exerciseId,
          wantedKg: prev.weightKg + scheme.incrementKg,
          heldKg: prev.weightKg,
        });
      }
      events.push({
        type: 'repProgress',
        slotId: slot.id,
        exerciseId,
        weightKg: prev.weightKg,
        fromReps: prev.currentReps,
        toReps: prev.currentReps + 1,
      });
    } else {
      state = {
        ...prev,
        weightKg: next,
        currentReps: scheme.reps,
        failStreak: 0,
      };
      events.push({
        type: 'increment',
        slotId: slot.id,
        exerciseId,
        fromKg: prev.weightKg,
        toKg: next,
      });
      // AMRAP overshoot → suggest jumping double next time (user confirms in UI).
      if (scheme.amrapLastSet) {
        const workSets = result.sets.filter((s) => s.kind !== 'warmup');
        const last = workSets[workSets.length - 1];
        if (last && last.kind === 'amrap' && last.reps >= prev.currentReps + AMRAP_DOUBLE_MARGIN) {
          const doubled = nextLoadableWeight(prev.weightKg, scheme.incrementKg * 2, gym);
          if (doubled !== null && doubled > next + EPS) {
            events.push({
              type: 'amrapDouble',
              slotId: slot.id,
              exerciseId,
              standardKg: next,
              suggestedKg: doubled,
            });
          }
        }
      }
    }
    return { state, events };
  }

  // Missed reps.
  const failStreak = prev.failStreak + 1;
  if (failStreak >= scheme.deloadAfterFails) {
    const raw = prev.weightKg * (1 - scheme.deloadPct / 100);
    const deloaded = Math.max(
      gym.barWeightKg,
      roundToAchievable(raw, gym, 'nearest'),
    );
    const deloadCount = prev.deloadCount + 1;
    events.push({
      type: 'deload',
      slotId: slot.id,
      exerciseId,
      fromKg: prev.weightKg,
      toKg: deloaded,
    });
    if (deloadCount >= GRADUATION_DELOAD_COUNT) {
      events.push({ type: 'graduationNudge', slotId: slot.id, exerciseId });
    }
    return {
      state: {
        ...prev,
        weightKg: deloaded,
        currentReps: scheme.reps,
        failStreak: 0,
        deloadCount,
      },
      events,
    };
  }
  events.push({
    type: 'repeat',
    slotId: slot.id,
    exerciseId,
    weightKg: prev.weightKg,
    missStreak: failStreak,
  });
  return { state: { ...prev, failStreak }, events };
}

function advanceDouble(
  slot: ProgramSlot,
  prev: SlotState,
  result: SlotResult,
  gym: GymProfile,
  exerciseId: string,
  scheme: Extract<ProgramSlot['scheme'], { type: 'double' }>,
): { state: SlotState; events: ProgressionEvent[] } {
  const events: ProgressionEvent[] = [];
  const succeeded = slotSucceeded(result, prev.currentReps);

  if (succeeded) {
    if (prev.currentReps >= scheme.repMax) {
      const next = nextLoadableWeight(prev.weightKg, scheme.incrementKg, gym);
      if (next === null) {
        // Can't load the increment: keep pushing reps past the range top.
        if (scheme.incrementKg > 0) {
          events.push({
            type: 'microplateHint',
            slotId: slot.id,
            exerciseId,
            wantedKg: prev.weightKg + scheme.incrementKg,
            heldKg: prev.weightKg,
          });
        }
        events.push({
          type: 'repProgress',
          slotId: slot.id,
          exerciseId,
          weightKg: prev.weightKg,
          fromReps: prev.currentReps,
          toReps: prev.currentReps + 1,
        });
        return {
          state: { ...prev, currentReps: prev.currentReps + 1, failStreak: 0 },
          events,
        };
      }
      events.push({
        type: 'increment',
        slotId: slot.id,
        exerciseId,
        fromKg: prev.weightKg,
        toKg: next,
      });
      return {
        state: {
          ...prev,
          weightKg: next,
          currentReps: scheme.repMin,
          failStreak: 0,
        },
        events,
      };
    }
    events.push({
      type: 'repProgress',
      slotId: slot.id,
      exerciseId,
      weightKg: prev.weightKg,
      fromReps: prev.currentReps,
      toReps: prev.currentReps + 1,
    });
    return {
      state: { ...prev, currentReps: prev.currentReps + 1, failStreak: 0 },
      events,
    };
  }

  const failStreak = prev.failStreak + 1;
  if (failStreak >= 3) {
    const deloaded = Math.max(
      gym.barWeightKg,
      roundToAchievable(prev.weightKg * 0.9, gym, 'nearest'),
    );
    events.push({
      type: 'deload',
      slotId: slot.id,
      exerciseId,
      fromKg: prev.weightKg,
      toKg: deloaded,
    });
    return {
      state: {
        ...prev,
        weightKg: deloaded,
        currentReps: scheme.repMin,
        failStreak: 0,
        deloadCount: prev.deloadCount + 1,
      },
      events,
    };
  }
  events.push({
    type: 'repeat',
    slotId: slot.id,
    exerciseId,
    weightKg: prev.weightKg,
    missStreak: failStreak,
  });
  return { state: { ...prev, failStreak }, events };
}
