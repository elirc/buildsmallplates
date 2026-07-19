/**
 * Units — canonical storage is ALWAYS kilograms. Display converts at the edge.
 */

export type Unit = 'kg' | 'lb';

export const KG_PER_LB = 0.45359237;
export const LB_PER_KG = 1 / KG_PER_LB;

export function kgToLb(kg: number): number {
  return kg * LB_PER_KG;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/** Convert a canonical kg value into the user's display unit. */
export function toDisplay(kg: number, unit: Unit): number {
  return unit === 'kg' ? kg : kgToLb(kg);
}

/** Convert a value entered in the user's display unit into canonical kg. */
export function fromDisplay(value: number, unit: Unit): number {
  return unit === 'kg' ? value : lbToKg(value);
}

/** Round to a sane display precision (2 decimals max, trimming float noise). */
export function roundDisplay(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Format a kg value in the user's unit, e.g. "62.5 kg" / "135 lb".
 * Trims trailing zeros: 60 -> "60", 62.5 -> "62.5".
 */
export function formatWeight(kg: number, unit: Unit, withUnit = true): string {
  const v = roundDisplay(toDisplay(kg, unit));
  const s = Number.isInteger(v) ? String(v) : String(v);
  return withUnit ? `${s} ${unit}` : s;
}

/** Round a display-unit value to the nearest step (e.g. 2.5). */
export function roundToStep(value: number, step: number): number {
  if (step <= 0) return value;
  return roundDisplay(Math.round(value / step) * step);
}
