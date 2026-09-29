# Trace lab: from tap to stored row

Sample trace: tap `set-17`; handler sends `{completedAt: 1710000000000}`; repository binds `[1710000000000, 'set-17']`; SQLite reports `changes: 1`; repository returns true; version increments; `getWorkout` maps the timestamp; render increments completed count. A missing id ends false with no bump. Infinity ends validation exception with no SQL. Deleting `workout-4` should remove entries and sets through cascade, which a child-count assertion verifies.

Start in `ActiveWorkoutScreen.completeSet`. A lifter taps a set row, and the handler calls `updateSet(set.id, { completedAt: Date.now() })`. The repository builds a fixed SQL column list, validates the patch, binds the timestamp as a parameter, and executes `UPDATE set_entries SET completed_at = ? WHERE id = ?`. SQLite reports `changes`. If it is zero, the function returns false and the subscriber version does not change. If it is positive, `bump` increments the version and listeners fire.

The `useDbQuery` hook observes that version. It re-runs `getWorkout(route.params.workoutId)`. `getWorkout` selects the workout, `rowToWorkout` converts scalar columns, and `loadEntries` selects its entries and sets. The updated `completed_at` becomes a non-null `completedAt`, so the screen’s completed count and current-set selection change on render. This is the complete read-after-write loop.

Now trace an invalid edit. The weight keyboard calls `updateSet` with a number. If the number is negative or non-finite, validation throws before `runSync`; no row is written and no notification fires. A screen-level error boundary or handler would need to present recovery. The repository deliberately does not decide copy, haptics, or navigation.

Trace deletion next. `deleteWorkout` executes one parameterized delete. SQLite cascades entries and sets according to `database.ts`. A positive affected count bumps the version; a stale id returns false. `HistoryScreen` re-queries and removes the card. Finally, trace `startRun`: one `startedAt` value enters SQLite and the returned record, preventing a boundary mismatch. Write down each boundary, input, output, and failure mode. That habit turns a UI symptom into a narrow hypothesis.

Sample outputs make the trace testable: an existing `set-17` completion should produce `{changes: 1}`, repository `true`, version `+1`, and a read with the supplied timestamp. A missing id should produce `{changes: 0}`, repository `false`, and no version change. Infinity should produce a validation exception and no SQL call. For a workout delete, assert the parent result and child counts after the cascade; a parent-only assertion cannot detect a misconfigured foreign-key pragma.


Repeat the trace for program completion: screen → service finish → SessionResult → active run → advance → save state → milestones. A second tap ends at repository false, so downstream calls must have count zero. The test call counts are the executable form of this causal trace.

## The write at the end of the trace

This is the repository function the tap reaches, from `src/db/repos.ts:433-467`. The single pass over `mapping` is what keeps the validated fields and the bound columns the same list, and `result.changes === 0` is the missing-id branch that returns `false` without bumping the version.

```ts
export function updateSet(
  setId: string,
  fields: Partial<Pick<SetRecord, 'actualWeightKg' | 'actualReps' | 'rpe' | 'isFailure' | 'completedAt' | 'note' | 'kind'>>,
): boolean {
  const cols: string[] = [];
  const vals: (string | number | null)[] = [];
  const mapping: Record<string, string> = {
    actualWeightKg: 'actual_weight_kg',
    actualReps: 'actual_reps',
    rpe: 'rpe',
    isFailure: 'is_failure',
    completedAt: 'completed_at',
    note: 'note',
    kind: 'kind',
  };
  const nonNumeric = new Set(['note', 'kind', 'isFailure', 'completedAt']);
  for (const [k, col] of Object.entries(mapping)) {
    if (!(k in fields)) continue;
    const v = (fields as Record<string, unknown>)[k];
    if (v === undefined) continue;
    if (v !== null && !nonNumeric.has(k)) {
      if (typeof v !== 'number') throw new Error(`${k} must be a number`);
      assertValidSetNumber(k as SetNumericField, v);
    }
    cols.push(`${col} = ?`);
    vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : (v as string | number | null));
  }
  if (cols.length === 0) return false;
  vals.push(setId);
  const result = getDb().runSync(`UPDATE set_entries SET ${cols.join(', ')} WHERE id = ?`, vals);
  if (result.changes === 0) return false;
  bump();
  return true;
}
```

