import { describe, expect, it } from 'vitest';
import { DEFAULT_GYM_KG, GymProfile, isAchievable } from '../../core/plateMath';
import {
  advance,
  dayForSession,
  initRunState,
  planSession,
} from '../progression';
import {
  ProgramDef,
  SessionResult,
  SetResult,
} from '../types';

const gym = DEFAULT_GYM_KG;

const microlessGym: GymProfile = {
  id: 'no-micro',
  name: 'No micros',
  barWeightKg: 20,
  plates: [
    { weightKg: 20, pairs: 4 },
    { weightKg: 10, pairs: 2 },
    { weightKg: 5, pairs: 2 },
  ],
};

/** Minimal 5×5-style A/B program for tests. */
const linearProgram: ProgramDef = {
  id: 'test-5x5',
  version: 1,
  name: 'Test 5×5',
  tagline: '',
  level: 'novice',
  daysPerWeek: 3,
  explainer: '',
  showRpe: false,
  days: [
    {
      id: 'day-a',
      name: 'Workout A',
      slots: [
        {
          id: 'day-a/squat',
          exerciseId: 'back-squat',
          substitutions: [],
          scheme: { type: 'linear', sets: 5, reps: 5, incrementKg: 2.5, deloadAfterFails: 3, deloadPct: 10 },
          restSeconds: 180,
          warmup: 'ramped',
          defaultStartKg: 60,
        },
        {
          id: 'day-a/bench',
          exerciseId: 'bench-press',
          substitutions: [],
          scheme: { type: 'linear', sets: 5, reps: 5, incrementKg: 2.5, deloadAfterFails: 3, deloadPct: 10, amrapLastSet: true },
          restSeconds: 180,
          warmup: 'ramped',
          defaultStartKg: 40,
        },
      ],
    },
    {
      id: 'day-b',
      name: 'Workout B',
      slots: [
        {
          id: 'day-b/deadlift',
          exerciseId: 'deadlift',
          substitutions: [],
          scheme: { type: 'linear', sets: 1, reps: 5, incrementKg: 5, deloadAfterFails: 3, deloadPct: 10 },
          restSeconds: 240,
          warmup: 'ramped',
          defaultStartKg: 80,
        },
      ],
    },
  ],
  schedule: { pattern: ['day-a', 'day-b'] },
};

const doubleProgram: ProgramDef = {
  id: 'test-double',
  version: 1,
  name: 'Test Double',
  tagline: '',
  level: 'intermediate',
  daysPerWeek: 4,
  explainer: '',
  showRpe: true,
  days: [
    {
      id: 'upper',
      name: 'Upper',
      slots: [
        {
          id: 'upper/row',
          exerciseId: 'barbell-row',
          substitutions: [],
          scheme: { type: 'double', sets: 3, repMin: 8, repMax: 12, incrementKg: 2.5 },
          restSeconds: 120,
          warmup: 'none',
          defaultStartKg: 40,
        },
      ],
    },
  ],
  schedule: { pattern: ['upper'] },
};

function workingSets(n: number, weightKg: number, reps: number, lastKind: 'working' | 'amrap' = 'working'): SetResult[] {
  return Array.from({ length: n }, (_, i) => ({
    kind: i === n - 1 ? lastKind : ('working' as const),
    weightKg,
    reps,
  }));
}

function dayAResult(squatReps: number, benchLastReps = 5): SessionResult {
  return {
    dayId: 'day-a',
    slots: [
      { slotId: 'day-a/squat', sets: workingSets(5, 60, squatReps) },
      {
        slotId: 'day-a/bench',
        sets: [
          ...workingSets(4, 40, 5),
          { kind: 'amrap', weightKg: 40, reps: benchLastReps },
        ],
      },
    ],
  };
}

describe('initRunState / planSession', () => {
  it('seeds default weights and reps', () => {
    const s = initRunState(linearProgram);
    expect(s.slots['day-a/squat'].weightKg).toBe(60);
    expect(s.slots['day-a/squat'].currentReps).toBe(5);
    expect(s.slots['upper/row']).toBeUndefined();
  });

  it('honors onboarding start-weight overrides', () => {
    const s = initRunState(linearProgram, { 'day-a/squat': 20 });
    expect(s.slots['day-a/squat'].weightKg).toBe(20);
  });

  it('plans warmups + 5 working sets, AMRAP flagged on last bench set', () => {
    const s = initRunState(linearProgram);
    const plan = planSession(linearProgram, s, gym);
    expect(plan.dayId).toBe('day-a');
    const squat = plan.slots[0];
    const working = squat.sets.filter((x) => x.kind !== 'warmup');
    expect(working).toHaveLength(5);
    expect(working.every((x) => x.targetWeightKg === 60 && x.targetReps === 5)).toBe(true);
    expect(squat.sets.some((x) => x.kind === 'warmup')).toBe(true);
    const bench = plan.slots[1];
    const benchWork = bench.sets.filter((x) => x.kind !== 'warmup');
    expect(benchWork[benchWork.length - 1].kind).toBe('amrap');
  });

  it('schedule alternates A/B', () => {
    expect(dayForSession(linearProgram, 0)).toBe('day-a');
    expect(dayForSession(linearProgram, 1)).toBe('day-b');
    expect(dayForSession(linearProgram, 2)).toBe('day-a');
  });
});

describe('linear progression', () => {
  it('all reps hit → +2.5 kg next session', () => {
    const s0 = initRunState(linearProgram);
    const { state, events } = advance(linearProgram, s0, dayAResult(5), gym);
    expect(state.slots['day-a/squat'].weightKg).toBe(62.5);
    expect(state.sessionIndex).toBe(1);
    expect(events.some((e) => e.type === 'increment' && e.slotId === 'day-a/squat')).toBe(true);
  });

  it('missed reps → repeat same weight', () => {
    const s0 = initRunState(linearProgram);
    const { state, events } = advance(linearProgram, s0, dayAResult(4), gym);
    expect(state.slots['day-a/squat'].weightKg).toBe(60);
    expect(state.slots['day-a/squat'].failStreak).toBe(1);
    expect(events.some((e) => e.type === 'repeat' && e.slotId === 'day-a/squat')).toBe(true);
  });

  it('third consecutive miss → deload 10% rounded to plates', () => {
    let s = initRunState(linearProgram);
    // Sessions land on day-a only when sessionIndex is even; drive day-a three times.
    for (let i = 0; i < 3; i++) {
      s = { ...s, sessionIndex: i * 2 }; // force day-a
      const out = advance(linearProgram, s, dayAResult(4), gym);
      s = out.state;
      if (i === 2) {
        expect(out.events.some((e) => e.type === 'deload')).toBe(true);
      }
    }
    // 60 * 0.9 = 54 → nearest achievable (54 not loadable? 54 not multiple of 2.5 → 53.75? no: 1.25 micros make 52.5, 53.75... wait)
    const w = s.slots['day-a/squat'].weightKg;
    expect(w).toBeLessThan(60);
    expect(isAchievable(w, gym)).toBe(true);
    expect(s.slots['day-a/squat'].failStreak).toBe(0);
    expect(s.slots['day-a/squat'].deloadCount).toBe(1);
  });

  it('second deload on same lift → graduation nudge', () => {
    let s = initRunState(linearProgram);
    let nudged = false;
    for (let i = 0; i < 6; i++) {
      s = { ...s, sessionIndex: i * 2 };
      const out = advance(linearProgram, s, dayAResult(4), gym);
      s = out.state;
      if (out.events.some((e) => e.type === 'graduationNudge')) nudged = true;
    }
    expect(nudged).toBe(true);
    expect(s.slots['day-a/squat'].deloadCount).toBe(2);
  });

  it('success resets the fail streak', () => {
    let s = initRunState(linearProgram);
    s = advance(linearProgram, s, dayAResult(4), gym).state; // miss
    s = { ...s, sessionIndex: 0 };
    s = advance(linearProgram, s, dayAResult(5), gym).state; // hit
    expect(s.slots['day-a/squat'].failStreak).toBe(0);
  });

  it('failure flag counts as a miss even at target reps', () => {
    const s0 = initRunState(linearProgram);
    const result = dayAResult(5);
    result.slots[0].sets[4].isFailure = true;
    const { state } = advance(linearProgram, s0, result, gym);
    expect(state.slots['day-a/squat'].weightKg).toBe(60);
  });

  it('AMRAP big overshoot → double-increment suggestion, standard increment applied', () => {
    const s0 = initRunState(linearProgram);
    const { state, events } = advance(linearProgram, s0, dayAResult(5, 12), gym);
    expect(state.slots['day-a/bench'].weightKg).toBe(42.5); // engine proposes, lifter disposes
    const ev = events.find((e) => e.type === 'amrapDouble');
    expect(ev).toBeDefined();
    if (ev && ev.type === 'amrapDouble') {
      expect(ev.suggestedKg).toBe(45);
      expect(ev.standardKg).toBe(42.5);
    }
  });

  it('AMRAP modest overshoot → no suggestion', () => {
    const s0 = initRunState(linearProgram);
    const { events } = advance(linearProgram, s0, dayAResult(5, 8), gym);
    expect(events.some((e) => e.type === 'amrapDouble')).toBe(false);
  });

  it('no micro-plates: unloadable +2.5 holds weight and adds a rep', () => {
    const s0 = initRunState(linearProgram);
    const { state, events } = advance(linearProgram, s0, dayAResult(5), microlessGym);
    const squat = state.slots['day-a/squat'];
    // 62.5 unreachable (smallest pair = 5 kg step → 60 → 70 too big a jump? 70-60=10 > 2*2.5)
    expect(squat.weightKg).toBe(60);
    expect(squat.currentReps).toBe(6);
    expect(events.some((e) => e.type === 'microplateHint')).toBe(true);
  });

  it('deadlift +5 works in microless gym (10 kg total per pair of 5s)', () => {
    let s = initRunState(linearProgram);
    s = { ...s, sessionIndex: 1 }; // day-b
    const result: SessionResult = {
      dayId: 'day-b',
      slots: [{ slotId: 'day-b/deadlift', sets: workingSets(1, 80, 5) }],
    };
    const { state } = advance(linearProgram, s, result, microlessGym);
    expect(state.slots['day-b/deadlift'].weightKg).toBe(90); // +10 within 2× increment
  });

  it('skipped exercise: no change, no penalty', () => {
    const s0 = initRunState(linearProgram);
    const result: SessionResult = {
      dayId: 'day-a',
      slots: [{ slotId: 'day-a/squat', sets: workingSets(5, 60, 5) }],
    };
    const { state } = advance(linearProgram, s0, result, gym);
    expect(state.slots['day-a/bench'].weightKg).toBe(40);
    expect(state.slots['day-a/bench'].failStreak).toBe(0);
  });

  it('every computed target is plate-achievable across a long run (property)', () => {
    let s = initRunState(linearProgram);
    let seed = 7;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 60; i++) {
      const plan = planSession(linearProgram, s, gym);
      for (const slot of plan.slots) {
        for (const set of slot.sets) {
          expect(isAchievable(set.targetWeightKg, gym)).toBe(true);
        }
      }
      const result: SessionResult = {
        dayId: plan.dayId,
        slots: plan.slots.map((slot) => ({
          slotId: slot.slotId,
          sets: slot.sets
            .filter((x) => x.kind !== 'warmup')
            .map((x) => ({
              kind: x.kind,
              weightKg: x.targetWeightKg,
              reps: rand() < 0.7 ? x.targetReps : x.targetReps - 1,
            })),
        })),
      };
      s = advance(linearProgram, s, result, gym).state;
      for (const slot of Object.values(s.slots)) {
        expect(isAchievable(slot.weightKg, gym)).toBe(true);
      }
    }
  });
});

describe('double progression', () => {
  function rowResult(reps: number): SessionResult {
    return {
      dayId: 'upper',
      slots: [{ slotId: 'upper/row', sets: workingSets(3, 40, reps) }],
    };
  }

  it('hit current target below max → +1 rep', () => {
    const s0 = initRunState(doubleProgram);
    const { state, events } = advance(doubleProgram, s0, rowResult(8), gym);
    expect(state.slots['upper/row'].currentReps).toBe(9);
    expect(state.slots['upper/row'].weightKg).toBe(40);
    expect(events.some((e) => e.type === 'repProgress')).toBe(true);
  });

  it('top of range hit → +weight, reps reset to bottom', () => {
    let s = initRunState(doubleProgram);
    s.slots['upper/row'].currentReps = 12;
    const { state, events } = advance(doubleProgram, s, rowResult(12), gym);
    expect(state.slots['upper/row'].weightKg).toBe(42.5);
    expect(state.slots['upper/row'].currentReps).toBe(8);
    expect(events.some((e) => e.type === 'increment')).toBe(true);
  });

  it('miss → repeat; three misses → 10% deload and rep reset', () => {
    let s = initRunState(doubleProgram);
    s.slots['upper/row'].currentReps = 10;
    s.slots['upper/row'].weightKg = 60;
    for (let i = 0; i < 3; i++) {
      const out = advance(doubleProgram, s, rowResult(9), gym);
      s = out.state;
      if (i < 2) {
        expect(out.events.some((e) => e.type === 'repeat')).toBe(true);
      } else {
        expect(out.events.some((e) => e.type === 'deload')).toBe(true);
      }
    }
    expect(s.slots['upper/row'].weightKg).toBeLessThan(60);
    expect(s.slots['upper/row'].currentReps).toBe(8);
    expect(isAchievable(s.slots['upper/row'].weightKg, gym)).toBe(true);
  });

  it('no micro-plates at range top → keeps adding reps past the range', () => {
    let s = initRunState(doubleProgram);
    s.slots['upper/row'].currentReps = 12;
    const { state, events } = advance(doubleProgram, s, rowResult(12), microlessGym);
    expect(state.slots['upper/row'].weightKg).toBe(40);
    expect(state.slots['upper/row'].currentReps).toBe(13);
    expect(events.some((e) => e.type === 'microplateHint')).toBe(true);
  });
});
