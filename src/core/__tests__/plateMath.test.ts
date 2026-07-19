import { describe, expect, it } from 'vitest';
import {
  DEFAULT_GYM_KG,
  DEFAULT_LB_PLATES,
  GymProfile,
  LB,
  achievableWeights,
  isAchievable,
  plateBreakdown,
  roundToAchievable,
} from '../plateMath';

const kgGym = DEFAULT_GYM_KG;

const lbGym: GymProfile = {
  id: 'lb',
  name: 'LB Gym',
  barWeightKg: 45 * LB,
  plates: DEFAULT_LB_PLATES,
};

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

describe('plateBreakdown', () => {
  it('bar only', () => {
    const b = plateBreakdown(20, kgGym)!;
    expect(b.perSide).toEqual([]);
    expect(b.totalKg).toBe(20);
    expect(b.exact).toBe(true);
  });

  it('60 kg = 20/side', () => {
    const b = plateBreakdown(60, kgGym)!;
    expect(b.perSide).toEqual([20]);
    expect(b.exact).toBe(true);
  });

  it('102.5 kg uses micro plates', () => {
    const b = plateBreakdown(102.5, kgGym)!;
    expect(b.totalKg).toBe(102.5);
    expect(b.exact).toBe(true);
    expect(b.perSide.reduce((s, p) => s + p, 0)).toBeCloseTo(41.25, 5);
  });

  it('below bar weight is impossible', () => {
    expect(plateBreakdown(15, kgGym)).toBeNull();
  });

  it('inexact target returns closest under with exact=false', () => {
    const b = plateBreakdown(61, kgGym)!;
    expect(b.exact).toBe(false);
    expect(b.totalKg).toBeLessThanOrEqual(61);
  });

  it('respects limited pair counts', () => {
    const tiny: GymProfile = {
      id: 't',
      name: 't',
      barWeightKg: 20,
      plates: [{ weightKg: 20, pairs: 1 }],
    };
    expect(isAchievable(60, tiny)).toBe(true);
    expect(isAchievable(100, tiny)).toBe(false);
  });

  it('finds exact combos greedy would miss', () => {
    // Per side 30: greedy takes 25 then can't finish with only 15s remaining.
    const tricky: GymProfile = {
      id: 'tr',
      name: 'tr',
      barWeightKg: 20,
      plates: [
        { weightKg: 25, pairs: 1 },
        { weightKg: 15, pairs: 2 },
      ],
    };
    const b = plateBreakdown(80, tricky)!; // 30/side = 15+15
    expect(b.exact).toBe(true);
    expect(b.perSide).toEqual([15, 15]);
  });
});

describe('achievableWeights', () => {
  it('starts at bar and is sorted unique', () => {
    const ws = achievableWeights(kgGym);
    expect(ws[0]).toBe(20);
    for (let i = 1; i < ws.length; i++) expect(ws[i]).toBeGreaterThan(ws[i - 1]);
  });

  it('every listed weight is actually loadable (property)', () => {
    for (const w of achievableWeights(kgGym)) {
      expect(isAchievable(w, kgGym)).toBe(true);
    }
  });

  it('lb gym property holds too', () => {
    for (const w of achievableWeights(lbGym)) {
      expect(isAchievable(w, lbGym)).toBe(true);
    }
  });
});

describe('roundToAchievable', () => {
  it('exact stays exact', () => {
    expect(roundToAchievable(62.5, kgGym)).toBe(62.5);
  });

  it('nearest rounds 61 down to 60', () => {
    expect(roundToAchievable(61, kgGym)).toBe(60);
  });

  it('ties round down', () => {
    // 61.25 sits between 60 and 62.5
    expect(roundToAchievable(61.25, kgGym)).toBe(60);
  });

  it('down mode never exceeds target', () => {
    for (const t of [21, 33.3, 47.9, 61.1, 99.9, 150.01]) {
      expect(roundToAchievable(t, kgGym, 'down')).toBeLessThanOrEqual(t);
    }
  });

  it('up mode never undershoots (within inventory range)', () => {
    for (const t of [21, 33.3, 47.9, 61.1, 99.9]) {
      expect(roundToAchievable(t, kgGym, 'up')).toBeGreaterThanOrEqual(t);
    }
  });

  it('every rounded value is plate-achievable (property, random targets)', () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (const gym of [kgGym, lbGym, microlessGym]) {
      for (let i = 0; i < 200; i++) {
        const target = gym.barWeightKg + rand() * 180;
        for (const mode of ['nearest', 'down', 'up'] as const) {
          const w = roundToAchievable(target, gym, mode);
          expect(isAchievable(w, gym)).toBe(true);
        }
      }
    }
  });
});
