# Worked change: observable CRUD

## See the diff yourself

```sh
git diff --no-index astraupskill/snapshots/repos-before.ts.txt src/db/repos.ts
git diff --no-index astraupskill/snapshots/workoutFlow-before.ts.txt src/services/workoutFlow.ts
```

Everything below is taken from that output.

## `updateSet`: before

```ts
): void {
  // ...mapping...
  for (const [k, col] of Object.entries(mapping)) {
    if (k in fields) {
      cols.push(`${col} = ?`);
      const v = (fields as Record<string, unknown>)[k];
      vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : (v as string | number | null));
    }
  }
  if (cols.length === 0) return;
  vals.push(setId);
  getDb().runSync(`UPDATE set_entries SET ${cols.join(', ')} WHERE id = ?`, vals);
  bump();
}
```

Three problems: `{ actualWeightKg: undefined }` is "in" the object, so it bound `undefined` into the statement; no value was validated; and `bump()` ran even when no row matched.

## `updateSet`: after (`src/db/repos.ts:433-468`)

```ts
): boolean {
  // ...mapping...
  // One pass over the mapping: validate as we bind, so the validated fields and the bound
  // columns are the same list by construction and cannot drift apart.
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

Walk the worked example. Row `{ id: 'set-17', actual_reps: 5, actual_weight_kg: 80 }`:

| Patch | Bound values | `changes` | Returns | Bumps |
|---|---|---|---|---|
| `{ actualReps: 8, actualWeightKg: undefined }` | `[8, 'set-17']` | 1 | `true` | 1 |
| `{ actualWeightKg: null }` | `[null, 'set-17']` | 1 | `true` | 1 |
| `{ actualReps: 2.5 }` | — (throws before SQL) | — | throws | 0 |
| `{ actualReps: 8 }` on `'missing'` | `[8, 'missing']` | 0 | `false` | 0 |

Why one loop and not two: an earlier draft of this fix validated in a second loop over the **caller's** object. That meant an unknown key such as `nickname: 'heavy day'` was never bound but was still validated, throwing "must be a number" for a column that would never be written. Iterating the mapping once makes "validated" and "bound" the same list by construction. `repos-mutations.test.ts:83-91` is the regression test.

## Deletes

`deleteSet`, `deleteEntry`, `deleteWorkout` changed from `void` to the same pattern:

```ts
const result = getDb().runSync('DELETE FROM set_entries WHERE id = ?', [setId]);
if (result.changes === 0) return false;
bump();
return true;
```

The cascade to entries and sets is the schema's job (`database.ts:69`, `:79`); the repository deletes only the parent row.

## `finishWorkout` and `completeWorkout`

```diff
-export function finishWorkout(workoutId: string, note = ''): void {
+export function finishWorkout(workoutId: string, note = ''): boolean {
 ...
-  if (!w) return;
+  if (!w || w.is_completed === 1) return false;
```

```diff
-  finishWorkout(workout.id, note);
+  if (!finishWorkout(workout.id, note)) {
+    return { progressionEvents: [], milestones: [] };
+  }
```

Before, a second Finish re-ran `advance` and `saveRunState`, applying the same session to the program twice (e.g. +2.5 kg twice). The guard sits before every downstream side effect.

## `startRun`

```diff
+  const startedAt = Date.now();
   ...
-      [id, state.programId, state.programVersion, Date.now(), JSON.stringify(state)],
+      [id, state.programId, state.programVersion, startedAt, JSON.stringify(state)],
   ...
-    startedAt: Date.now(),
+    startedAt,
```

Two clock reads could differ by a millisecond, so the returned record disagreed with the stored row. `repos-mutations.test.ts:70-82` drives `Date.now` forward on every call to prove one read is used.

## What the change deliberately did not do

It did not make the screens use `updateSet`'s result, did not make `deleteEntry`'s call site use its result, did not wrap the finish path in a transaction, and did not touch progression rules. Exercises 3–6 pick these up.
