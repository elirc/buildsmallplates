# Worked change: observable CRUD

Start with the user story: a lifter edits an existing set in an in-progress workout. The screen owns keyboard state, haptics, and display. The repository owns which columns may change and what values are durable. Initial row `{id:'set-17', actual_reps:5, actual_weight_kg:80, completed_at:null}` plus `{actualReps:8, actualWeightKg:undefined}` selects `actual_reps`, binds `[8,'set-17']`, receives `changes:1`, bumps once, and renders eight after re-query. `{actualReps:2.5}` throws before SQL, leaves five, and notifies zero listeners. This is the before/after lesson in observable terms.

The finish path follows the same ordering: screen confirmation calls the service; service asks the repository to finish; false returns an empty outcome; true derives completed non-warmup sets, calls pure progression, saves state, counts workouts, and records milestones. A repeated tap cannot replay advancement after the first durable completion. This remains local-only, without a remote transaction.

Compare [repos-before.ts.txt](snapshots/repos-before.ts.txt) with [repos.ts](../src/db/repos.ts). Before, `updateSet` ran SQL and always called `bump`; after, it skips undefined Partial fields, validates finite non-negative numbers, checks `result.changes`, and returns a boolean. The real shape is:

```ts
const mapping: Record<string, string> = {
  actualWeightKg: 'actual_weight_kg', actualReps: 'actual_reps', rpe: 'rpe',
  isFailure: 'is_failure', completedAt: 'completed_at', note: 'note', kind: 'kind',
};
for (const [k, col] of Object.entries(mapping)) {
  if (k in fields) {
    const v = (fields as Record<string, unknown>)[k];
    if (v === undefined) continue;
    cols.push(`${col} = ?`);
    vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : (v as string | number | null));
  }
}
if (cols.length === 0) return false;
for (const [key, value] of Object.entries(fields)) {
  if (value === undefined) continue;
  if (value === null || key === 'note' || key === 'kind' || key === 'isFailure' || key === 'completedAt') continue;
  if (typeof value !== 'number') throw new Error(`${key} must be a number`);
  assertValidSetNumber(key as SetNumericField, value);
}
vals.push(setId);
const result = getDb().runSync(`UPDATE set_entries SET ${cols.join(', ')} WHERE id = ?`, vals);
if (result.changes === 0) return false;
bump();
return true;
```

The two loops have different jobs. The first constructs SQL from a developer allow-list and omits undefined. The second enforces runtime numeric policy. For `{actualReps: 8, actualWeightKg: undefined}`, SQL receives `[8, 'set-17']`. For `{actualWeightKg: null}`, SQL receives `[null, 'set-17']`, intentionally clearing an optional field. For fractional reps, SQL is never called. For a stale id, SQLite reports zero and subscribers are not notified.

Notice the exclusions: `note`, `kind`, `isFailure`, and `completedAt` are valid non-numeric fields, so they bypass numeric validation. Boolean `isFailure` is converted to SQLite’s integer representation. Undefined is omitted; null is passed through. This is why an abbreviated teaching snippet can be dangerous: it may accidentally suggest that every field is numeric or that every Partial key should be written.

Deletion follows the same result contract. The schema already has `ON DELETE CASCADE` from workout to entries to sets. The repository only needs a parameterized parent delete and `changes` check; a native integration test must still verify child counts. The exact original service snapshot is [workoutFlow-before.ts.txt](snapshots/workoutFlow-before.ts.txt). Current completion starts with:

```ts
if (!finishWorkout(workout.id, note)) {
  return { progressionEvents: [], milestones: [] };
}
```

This precondition prevents a missing or already completed workout from reaching `advance`, `saveRunState`, or milestones. `startRun` captures one timestamp for both INSERT and returned record. Each change is narrow, observable, and testable.

`completedAt` is a numeric timestamp. It is exempt from the set-number validation policy; it is not a nonnumeric field. The other exemptions preserve the existing text, enum and boolean contracts.
