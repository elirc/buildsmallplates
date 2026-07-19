import { describe, expect, it } from 'vitest';
import { buildCsv, buildJson } from '../exportData';
import { TRIAL_DAYS, accessInfo } from '../trial';

const DAY = 86_400_000;

describe('accessInfo', () => {
  it('purchased always logs', () => {
    expect(accessInfo(0, true).canLog).toBe(true);
    expect(accessInfo(null, true).state).toBe('purchased');
  });

  it('day 1 of trial', () => {
    const now = 1000;
    const info = accessInfo(now, false, now);
    expect(info.state).toBe('trial');
    expect(info.daysLeft).toBe(TRIAL_DAYS);
    expect(info.canLog).toBe(true);
  });

  it('day 14 still unlocked, day 15 locked', () => {
    const start = 0;
    expect(accessInfo(start, false, 13.5 * DAY).canLog).toBe(true);
    expect(accessInfo(start, false, 14 * DAY).canLog).toBe(false);
    expect(accessInfo(start, false, 14 * DAY).state).toBe('expired');
  });

  it('null trial start treats now as day one', () => {
    expect(accessInfo(null, false, 5 * DAY).canLog).toBe(true);
  });
});

describe('export builders', () => {
  const workouts = [
    {
      startedAt: Date.UTC(2026, 6, 19, 10),
      dayName: 'Workout A',
      programId: 'slp',
      note: '',
      entries: [
        {
          exerciseId: 'back-squat',
          sets: [
            { kind: 'working', actualWeightKg: 60, actualReps: 5, rpe: null, isFailure: false, completedAt: 1, note: '' },
            { kind: 'working', actualWeightKg: 60, actualReps: 5, rpe: 8, isFailure: false, completedAt: 2, note: 'felt, "great"' },
            { kind: 'working', actualWeightKg: 60, actualReps: 4, rpe: null, isFailure: true, completedAt: null, note: '' },
          ],
        },
      ],
    },
  ];

  it('csv includes only completed sets, escapes quotes/commas', () => {
    const csv = buildCsv(workouts, (id) => (id === 'back-squat' ? 'Back Squat' : id));
    const lines = csv.split('\n');
    expect(lines[0]).toContain('weight_kg');
    expect(lines).toHaveLength(3); // header + 2 completed sets
    expect(lines[2]).toContain('"felt, ""great"""');
    expect(lines[1]).toContain('Back Squat');
  });

  it('json round-trips', () => {
    const parsed = JSON.parse(buildJson(workouts));
    expect(parsed.app).toBe('Small Plates');
    expect(parsed.workouts).toHaveLength(1);
  });
});
