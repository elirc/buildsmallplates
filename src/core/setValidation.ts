export type SetNumericField = 'actualWeightKg' | 'actualReps' | 'rpe';

/** Validate values that would otherwise corrupt derived workout metrics. */
export function assertValidSetNumber(field: SetNumericField, value: number): void {
  if (!Number.isFinite(value)) throw new Error(`${field} must be a finite number`);
  if (value < 0 || (field === 'actualReps' && !Number.isInteger(value))) {
    throw new Error(`${field} must be non-negative${field === 'actualReps' ? ' whole' : ''}`);
  }
  if (field === 'rpe' && value > 10) throw new Error('rpe must be between 0 and 10');
}
