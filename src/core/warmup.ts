import { GymProfile, roundToAchievable } from './plateMath';

export interface WarmupSet {
  weightKg: number;
  reps: number;
  /** 'bar' | percentage label for the UI, e.g. '60%' */
  label: string;
}

/**
 * Ramped warmup: bar → 40% → 60% → 80% of the work weight,
 * each rounded DOWN to what's loadable, deduplicated, reps tapering 5→3→2.
 * Work weights at/near the bar get fewer (or zero) warmup sets.
 */
export function generateWarmup(
  workWeightKg: number,
  profile: GymProfile,
): WarmupSet[] {
  const bar = profile.barWeightKg;
  if (workWeightKg <= bar + 0.01) return [];

  const sets: WarmupSet[] = [{ weightKg: bar, reps: 5, label: 'bar' }];
  const steps: Array<{ pct: number; reps: number }> = [
    { pct: 0.4, reps: 5 },
    { pct: 0.6, reps: 3 },
    { pct: 0.8, reps: 2 },
  ];
  for (const step of steps) {
    const raw = workWeightKg * step.pct;
    if (raw <= bar + 0.01) continue;
    const rounded = roundToAchievable(raw, profile, 'down');
    if (rounded <= bar + 0.01) continue;
    if (rounded >= workWeightKg - 0.01) continue;
    const last = sets[sets.length - 1];
    if (Math.abs(last.weightKg - rounded) < 0.01) continue;
    sets.push({
      weightKg: rounded,
      reps: step.reps,
      label: `${Math.round(step.pct * 100)}%`,
    });
  }
  return sets;
}
