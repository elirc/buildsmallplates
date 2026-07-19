import { describe, expect, it } from 'vitest';
import { DEFAULT_GYM_KG, isAchievable } from '../plateMath';
import { generateWarmup } from '../warmup';

describe('generateWarmup', () => {
  it('empty for bar-weight work sets', () => {
    expect(generateWarmup(20, DEFAULT_GYM_KG)).toEqual([]);
  });

  it('starts with the empty bar', () => {
    const w = generateWarmup(100, DEFAULT_GYM_KG);
    expect(w[0]).toEqual({ weightKg: 20, reps: 5, label: 'bar' });
  });

  it('ramps below the work weight, ascending, deduped', () => {
    const w = generateWarmup(100, DEFAULT_GYM_KG);
    for (let i = 1; i < w.length; i++) {
      expect(w[i].weightKg).toBeGreaterThan(w[i - 1].weightKg);
    }
    expect(w[w.length - 1].weightKg).toBeLessThan(100);
  });

  it('every warmup weight is plate-achievable (property)', () => {
    for (let work = 25; work <= 200; work += 7.5) {
      for (const s of generateWarmup(work, DEFAULT_GYM_KG)) {
        expect(isAchievable(s.weightKg, DEFAULT_GYM_KG)).toBe(true);
      }
    }
  });

  it('light work weights collapse to fewer sets', () => {
    const w = generateWarmup(30, DEFAULT_GYM_KG);
    expect(w.length).toBeLessThanOrEqual(2);
    expect(w[0].label).toBe('bar');
  });
});
