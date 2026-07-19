import { describe, expect, it } from 'vitest';
import { detectPRs, emptyPRState, estimatedOneRepMax } from '../oneRepMax';

describe('estimatedOneRepMax', () => {
  it('1 rep is the weight itself', () => {
    expect(estimatedOneRepMax(100, 1)).toBe(100);
  });

  it('Epley at 5 reps', () => {
    expect(estimatedOneRepMax(100, 5)).toBeCloseTo(116.67, 2);
  });

  it('caps reps beyond 10', () => {
    expect(estimatedOneRepMax(60, 15)).toBe(estimatedOneRepMax(60, 10));
  });

  it('garbage in, zero out', () => {
    expect(estimatedOneRepMax(0, 5)).toBe(0);
    expect(estimatedOneRepMax(100, 0)).toBe(0);
  });
});

describe('detectPRs', () => {
  it('first ever set establishes baselines silently (no PR spam on day one)', () => {
    const { events, state } = detectPRs('squat', { weightKg: 60, reps: 5 }, emptyPRState());
    expect(events).toEqual([]);
    expect(state.bestWeightKg).toBe(60);
    expect(state.bestE1rmKg).toBeGreaterThan(60);
  });

  it('heavier weight fires weight + e1rm PRs', () => {
    const s1 = detectPRs('squat', { weightKg: 60, reps: 5 }, emptyPRState()).state;
    const { events } = detectPRs('squat', { weightKg: 62.5, reps: 5 }, s1);
    const kinds = events.map((e) => e.kind).sort();
    expect(kinds).toContain('weight');
    expect(kinds).toContain('e1rm');
  });

  it('more reps at same weight fires repsAtWeight', () => {
    const s1 = detectPRs('bench', { weightKg: 60, reps: 5 }, emptyPRState()).state;
    const { events } = detectPRs('bench', { weightKg: 60, reps: 6 }, s1);
    expect(events.some((e) => e.kind === 'repsAtWeight')).toBe(true);
  });

  it('lighter easier set fires nothing', () => {
    const s1 = detectPRs('bench', { weightKg: 60, reps: 5 }, emptyPRState()).state;
    const { events } = detectPRs('bench', { weightKg: 40, reps: 3 }, s1);
    expect(events).toEqual([]);
  });

  it('state is not mutated', () => {
    const s1 = emptyPRState();
    detectPRs('dl', { weightKg: 100, reps: 5 }, s1);
    expect(s1.bestWeightKg).toBe(0);
  });
});
