import { describe, expect, it } from 'vitest';
import {
  formatWeight,
  fromDisplay,
  kgToLb,
  lbToKg,
  roundToStep,
  toDisplay,
} from '../units';

describe('units', () => {
  it('kg⇄lb round trips', () => {
    for (const v of [20, 60, 62.5, 100, 142.5]) {
      expect(lbToKg(kgToLb(v))).toBeCloseTo(v, 9);
    }
  });

  it('45 lb bar is ~20.4 kg', () => {
    expect(lbToKg(45)).toBeCloseTo(20.412, 3);
  });

  it('display conversion honors unit', () => {
    expect(toDisplay(60, 'kg')).toBe(60);
    expect(toDisplay(60, 'lb')).toBeCloseTo(132.277, 3);
    expect(fromDisplay(132.2772, 'lb')).toBeCloseTo(60, 3);
  });

  it('formats without trailing noise', () => {
    expect(formatWeight(60, 'kg')).toBe('60 kg');
    expect(formatWeight(62.5, 'kg')).toBe('62.5 kg');
    expect(formatWeight(62.5, 'kg', false)).toBe('62.5');
  });

  it('roundToStep', () => {
    expect(roundToStep(61.2, 2.5)).toBe(60);
    expect(roundToStep(61.3, 2.5)).toBe(62.5);
    expect(roundToStep(61.2, 5)).toBe(60);
    expect(roundToStep(7, 0)).toBe(7);
  });
});
