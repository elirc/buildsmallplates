/**
 * Plate math — the arithmetic that wins beginner trust.
 *
 * All weights are canonical kg. A plate inventory is what the user's gym
 * actually has, as PAIRS (a plate must go on both sides of the bar).
 */

export interface PlateSpec {
  /** Weight of a single plate in kg. */
  weightKg: number;
  /** How many PAIRS of this plate the gym has. */
  pairs: number;
}

export interface GymProfile {
  id: string;
  name: string;
  barWeightKg: number;
  plates: PlateSpec[];
}

export interface PlateBreakdown {
  /** Plates on ONE side, heaviest first. */
  perSide: number[];
  totalKg: number;
  barKg: number;
  /** True when the target could not be hit exactly and this is the closest. */
  exact: boolean;
}

/** IPF-style default kg inventory for a commercial gym. */
export const DEFAULT_KG_PLATES: PlateSpec[] = [
  { weightKg: 25, pairs: 4 },
  { weightKg: 20, pairs: 4 },
  { weightKg: 15, pairs: 2 },
  { weightKg: 10, pairs: 2 },
  { weightKg: 5, pairs: 2 },
  { weightKg: 2.5, pairs: 2 },
  { weightKg: 1.25, pairs: 2 },
];

/** Typical lb gym inventory, expressed in canonical kg. */
export const LB = 0.45359237;
export const DEFAULT_LB_PLATES: PlateSpec[] = [
  { weightKg: 45 * LB, pairs: 4 },
  { weightKg: 35 * LB, pairs: 2 },
  { weightKg: 25 * LB, pairs: 2 },
  { weightKg: 10 * LB, pairs: 4 },
  { weightKg: 5 * LB, pairs: 2 },
  { weightKg: 2.5 * LB, pairs: 2 },
];

export const DEFAULT_GYM_KG: GymProfile = {
  id: 'default-kg',
  name: 'My Gym',
  barWeightKg: 20,
  plates: DEFAULT_KG_PLATES,
};

// Loose epsilon: lb plates stored as irrational kg values accumulate float
// noise around 1e-6 when summed, so tolerance must sit well above that.
// 1e-4 kg = 0.1 g — far below any real plate difference.
const EPS = 1e-4;

function round6(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}

/**
 * Greedy per-side breakdown. Greedy is correct for standard plate sets
 * (each plate ≥ sum of all smaller ones is not guaranteed, so we fall back
 * to a bounded search when greedy misses an achievable exact load).
 */
export function plateBreakdown(
  targetKg: number,
  profile: GymProfile,
): PlateBreakdown | null {
  const { barWeightKg, plates } = profile;
  if (targetKg < barWeightKg - EPS) return null;
  const perSideTarget = (targetKg - barWeightKg) / 2;
  const sorted = [...plates]
    .filter((p) => p.pairs > 0 && p.weightKg > 0)
    .sort((a, b) => b.weightKg - a.weightKg);

  const exact = searchExact(perSideTarget, sorted);
  if (exact) {
    return {
      perSide: exact,
      totalKg: round6(barWeightKg + 2 * exact.reduce((s, p) => s + p, 0)),
      barKg: barWeightKg,
      exact: true,
    };
  }
  // Closest achievable below target via greedy.
  const greedy: number[] = [];
  let remaining = perSideTarget;
  for (const p of sorted) {
    let n = 0;
    while (n < p.pairs && p.weightKg <= remaining + EPS) {
      greedy.push(p.weightKg);
      remaining = round6(remaining - p.weightKg);
      n++;
    }
  }
  return {
    perSide: greedy,
    totalKg: round6(barWeightKg + 2 * greedy.reduce((s, p) => s + p, 0)),
    barKg: barWeightKg,
    exact: Math.abs(remaining) < EPS,
  };
}

/** Depth-first search for an exact per-side combination (small search space). */
function searchExact(target: number, sorted: PlateSpec[]): number[] | null {
  if (target < -EPS) return null;
  if (Math.abs(target) < EPS) return [];
  const result: number[] = [];
  function dfs(idx: number, remaining: number): boolean {
    if (Math.abs(remaining) < EPS) return true;
    if (idx >= sorted.length || remaining < -EPS) return false;
    const p = sorted[idx];
    const maxCount = Math.min(p.pairs, Math.floor(remaining / p.weightKg + EPS));
    for (let n = maxCount; n >= 0; n--) {
      for (let i = 0; i < n; i++) result.push(p.weightKg);
      if (dfs(idx + 1, round6(remaining - n * p.weightKg))) return true;
      for (let i = 0; i < n; i++) result.pop();
    }
    return false;
  }
  return dfs(0, target) ? result : null;
}

/**
 * Every total weight achievable with this bar + inventory, ascending.
 * Bounded: real inventories produce a few hundred values at most.
 */
export function achievableWeights(profile: GymProfile): number[] {
  const perSide = new Set<number>([0]);
  for (const p of profile.plates.filter((p) => p.pairs > 0 && p.weightKg > 0)) {
    const current = [...perSide];
    for (const base of current) {
      for (let n = 1; n <= p.pairs; n++) {
        perSide.add(round6(base + n * p.weightKg));
      }
    }
  }
  return [...perSide]
    .map((s) => round6(profile.barWeightKg + 2 * s))
    .sort((a, b) => a - b);
}

export type RoundMode = 'nearest' | 'down' | 'up';

/**
 * Round a computed target to the nearest weight actually loadable in this gym.
 * Ties round DOWN (beginner-friendly: never surprise-heavier).
 */
export function roundToAchievable(
  targetKg: number,
  profile: GymProfile,
  mode: RoundMode = 'nearest',
): number {
  const weights = achievableWeights(profile);
  if (weights.length === 0) return profile.barWeightKg;

  if (mode === 'down') {
    let candidate = weights[0];
    for (const w of weights) {
      if (w <= targetKg + EPS) candidate = w;
      else break;
    }
    return candidate;
  }
  if (mode === 'up') {
    for (const w of weights) {
      if (w >= targetKg - EPS) return w;
    }
    return weights[weights.length - 1];
  }
  // nearest; ties round down
  let best = weights[0];
  for (const w of weights) {
    const dBest = Math.abs(best - targetKg);
    const dW = Math.abs(w - targetKg);
    if (dW < dBest - EPS || (Math.abs(dW - dBest) < EPS && w < best)) best = w;
  }
  return best;
}

/** Is this exact total loadable with the profile's bar + plates? */
export function isAchievable(targetKg: number, profile: GymProfile): boolean {
  const b = plateBreakdown(targetKg, profile);
  return b !== null && b.exact && Math.abs(b.totalKg - targetKg) < EPS;
}
