import { describe, expect, it } from 'vitest';
import { assertValidSetNumber } from '../setValidation';

describe('assertValidSetNumber', () => {
  it.each([
    ['actualWeightKg', 0],
    ['actualWeightKg', 82.5],
    ['actualReps', 0],
    ['actualReps', 8],
    ['rpe', 6],
    ['rpe', 10],
  ] as const)('accepts %s=%s', (field, value) => {
    expect(() => assertValidSetNumber(field, value)).not.toThrow();
  });

  it.each([
    ['actualWeightKg', Number.NaN],
    ['actualWeightKg', Number.POSITIVE_INFINITY],
    ['actualWeightKg', -1],
    ['actualReps', -1],
    ['actualReps', 2.5],
    ['rpe', 10.5],
  ] as const)('rejects %s=%s', (field, value) => {
    expect(() => assertValidSetNumber(field, value)).toThrow();
  });
});
