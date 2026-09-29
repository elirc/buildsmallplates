# Code reading drill: Small Plates on a shared screen

Six drills, timed like a live screen-share round. Answer out loud before opening the details.

## Drill 1: explain this function (5 minutes)

From `src/db/repos.ts:451`:

```ts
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
```

Explain every guard, then say what iterating `fields` instead of `mapping` would change.

<details>
<summary>Answer</summary>

The loop is over the developer-controlled `mapping` at `src/db/repos.ts:439`, so only the seven known columns can ever be written and a caller-supplied key that is not in the mapping is invisible to this function. `k in fields` distinguishes "not mentioned" from "mentioned"; `v === undefined` then treats an explicitly undefined value the same as absent, which matters because a UI that spreads optional state produces undefined rather than an omitted key.

`v !== null` is what makes an explicit null a clear rather than a validation failure, and `nonNumeric` exempts the text, enum, boolean and timestamp fields from the set-number policy. `completedAt` being in that set is the one that surprises people: it is a number, but `assertValidSetNumber` exists for values that corrupt derived workout metrics, and a millisecond timestamp is not one.

The boolean conversion at the `vals.push` is necessary because SQLite has no boolean type; `isFailure` becomes 1 or 0.

`cols.length === 0` returns `false` for a patch that selected nothing, which shares a signal with "no row matched". In the app that is fine; on the HTTP version the two must be split, and `astraupskill/08-WEB-TRANSLATION.md` does so, refining the Zod schema to require at least one field and answering 400.

Iterating `fields` would reverse the relationship: the caller would decide which keys are considered, and each iteration would need a lookup into the mapping plus a decision about what to do with a miss. That is precisely the two-list shape the single pass replaced, and the comment at `src/db/repos.ts:448` records why.
</details>

## Drill 2: spot the bug (3 minutes)

A mutated copy of the same function's tail. The real code is `src/db/repos.ts:462`.

```ts
  if (cols.length === 0) return false;
  vals.push(setId);
  const result = getDb().runSync(`UPDATE set_entries SET ${cols.join(', ')} WHERE id = ?`, vals);
  bump();
  return result.changes > 0;
```

<details>
<summary>Answer</summary>

`bump()` moved above the change check, so it now runs unconditionally. The return value is still correct, which is what makes this subtle: a caller that branches on the boolean behaves properly, and the only symptom is that every mounted `useDbQuery` re-runs after an update that changed nothing. On a stale id, every screen in the app re-queries for no reason.

The real order is `if (result.changes === 0) return false;` at line 465, then `bump()`, then `return true`. Notification is a statement that something changed, so it must be downstream of the evidence that something changed.

The test at `src/db/__tests__/repos-mutations.test.ts:34` catches it, and note how: it asserts `expect(listener).not.toHaveBeenCalled()` rather than only checking the return value, which is the assertion that survives this mutation.
</details>

## Drill 3: spot the bug (3 minutes)

A mutated copy of the completion service. The real code is `src/services/workoutFlow.ts:89`.

```ts
export function completeWorkout(workout: WorkoutRecord, note = ''): FinishOutcome {
  let progressionEvents: ProgressionEvent[] = [];
  const run = getActiveRun();
  if (workout.programId && workout.programDayId && run && run.programId === workout.programId) {
    const program = PROGRAM_MAP[workout.programId];
    if (program) {
      const outcome = advance(program, run.state, buildSessionResult(workout), getActiveGym());
      saveRunState(run.id, outcome.state);
      progressionEvents = outcome.events;
    }
  }
  finishWorkout(workout.id, note);
  return { progressionEvents, milestones: evaluateMilestones() };
}
```

<details>
<summary>Answer</summary>

The durable guard has been demoted to a fire-and-forget call at the end, and its return value is discarded. Two consequences. A second tap on finish now advances the program again: `advance` runs against the already-advanced run state and `saveRunState` persists it, so the lifter's working weights jump twice from one workout. And a workout that no longer exists, deleted on another screen, still produces progression events and milestones for a session that was never completed.

The real code makes it a precondition: `if (!finishWorkout(workout.id, note)) { return { progressionEvents: [], milestones: [] }; }` at `src/services/workoutFlow.ts:90`, which sits above every other effect. The boolean comes from `finishWorkout` at `src/db/repos.ts:521`, whose guard at line 525 returns `false` for a missing or already-completed workout.

Two tests fail: `src/services/__tests__/workoutFlow.test.ts:39` asserts no advance and no milestones when finish finds no mutable row, and line 56 asserts exactly one advance and one save across a retried completion.
</details>

## Drill 4: predict the outcome (5 minutes)

Give the return value, the SQL parameters where relevant, and how many times subscribers are notified.

1. `updateSet('set-17', { actualReps: 8, actualWeightKg: undefined })` on a live row.
2. `updateSet('set-17', { actualWeightKg: null })` on a live row.
3. `updateSet('set-17', { actualReps: 2.5 })`.
4. `updateSet('set-17', { rpe: 11 })`.
5. `updateSet('set-17', { completedAt: 1758153600000 })`.
6. `updateSet('deleted-id', { actualReps: 8 })`.
7. `updateSet('set-17', { isFailure: true })`.
8. `deleteWorkout('w-3')` on a workout with two entries and eight sets.

<details>
<summary>Answers</summary>

1. **`true`, parameters `[8, 's1'-style id]`, one notification.** `actualWeightKg` is undefined so it is skipped at `src/db/repos.ts:454` and never reaches the SQL. This is the exact assertion at `src/db/__tests__/repos-mutations.test.ts:22`.
2. **`true`, parameters `[null, id]`, one notification.** `null` passes the `v !== null` guard at line 455 and is bound, clearing the column. Asserted at `repos-mutations.test.ts:29`.
3. **Throws, no SQL, no notification.** `assertValidSetNumber` at `src/core/setValidation.ts:6` rejects a non-integer `actualReps`. The test at `repos-mutations.test.ts:51` asserts `runSync` was never called.
4. **Throws, no SQL.** Only `rpe` has an upper bound, refusing above 10 at `src/core/setValidation.ts:9`.
5. **`true`, one notification, no numeric validation.** `completedAt` is in the `nonNumeric` exemption set at `src/db/repos.ts:450`, so the timestamp is bound without going through the set-number policy. It is still a number; the exemption is about policy, not type.
6. **`false`, no notification.** SQLite reports `changes === 0` and line 465 returns before `bump()`. Asserted at `repos-mutations.test.ts:34`.
7. **`true`, parameter `1`, one notification.** The boolean is converted at `src/db/repos.ts:460` because SQLite has no boolean type.
8. **`true`, one notification, and the children disappear.** `deleteWorkout` at `src/db/repos.ts:534` issues one `DELETE FROM workouts`; the entries and sets go only because of `ON DELETE CASCADE` at `src/db/database.ts:69` and `:79` with `PRAGMA foreign_keys = ON` at line 11. Say out loud that the mocked tests do not prove this, which `astraupskill/VERIFICATION.md` states.
</details>

## Drill 5: review this diff (6 minutes)

```diff
--- a/src/db/repos.ts
+++ b/src/db/repos.ts
@@ export function updateSet(
-  const mapping: Record<string, string> = {
-    actualWeightKg: 'actual_weight_kg',
-    actualReps: 'actual_reps',
-    ...
-  };
+  for (const [k, v] of Object.entries(fields)) {
+    if (v === undefined) continue;
+    cols.push(`${k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())} = ?`);
+    vals.push(v as string | number | null);
+  }
@@ export function finishWorkout(
-  bump();
-  return true;
+  return true;
@@ export function deleteWorkout(
-  const result = getDb().runSync('DELETE FROM workouts WHERE id = ?', [workoutId]);
-  if (result.changes === 0) return false;
+  getDb().runSync(`DELETE FROM set_entries WHERE entry_id IN (SELECT id FROM exercise_entries WHERE workout_id = '${workoutId}')`);
+  getDb().runSync('DELETE FROM exercise_entries WHERE workout_id = ?', [workoutId]);
+  const result = getDb().runSync('DELETE FROM workouts WHERE id = ?', [workoutId]);
+  if (result.changes === 0) return false;
```

<details>
<summary>Answer: four defects</summary>

**1. The allow-list is gone.** Deriving the column name from the caller's key means any key the caller sends becomes a column fragment in the SQL string. A typo produces a SQL error at runtime instead of being ignored, and a hostile or careless caller can put arbitrary text into the statement, because `k` is interpolated rather than bound. The mapping at `src/db/repos.ts:439` exists so that only seven known strings can ever reach the SQL.

**2. Validation disappeared entirely.** With the mapping gone, so is the loop that called `assertValidSetNumber`, so 2.5 reps and `NaN` now reach SQLite. The boolean conversion at line 460 is gone too, so `isFailure: true` binds a JavaScript boolean. The test at `src/db/__tests__/repos-mutations.test.ts:51` fails, and so does the mapping test at line 83, which now finds `nickname` in the SQL.

**3. `finishWorkout` no longer notifies.** Dropping `bump()` means the workout is completed in the database and no screen knows: the in-progress workout stays on the screen until something else triggers a re-query. This is the opposite failure to drill 2, and it is the one users report as "the app is stuck", because there is no error anywhere.

**4. `deleteWorkout` hand-rolls the cascade, with string interpolation.** The `workoutId` is interpolated into the first statement rather than bound, which is a genuine injection point. The three statements are also not wrapped in `withTransactionSync`, unlike every other multi-statement write in the file such as `createWorkout` at `src/db/repos.ts:409`, so a failure between them leaves orphaned entries. And it is unnecessary: the schema's `ON DELETE CASCADE` already does this, correctly and atomically, given the pragma at `src/db/database.ts:11`.
</details>

## Drill 6: explain the test harness (4 minutes)

From `src/db/__tests__/repos-mutations.test.ts:3`:

```ts
const { db, runSync, withTransactionSync } = vi.hoisted(() => {
  const runSync = vi.fn((sql: string, params?: unknown[]) => ({ changes: 1, sql, params }));
  const withTransactionSync = vi.fn((fn: () => void) => fn());
  return { runSync, withTransactionSync, db: { runSync, withTransactionSync, getFirstSync: vi.fn() } };
});

vi.mock('../database', () => ({ getDb: () => db, newId: () => 'run-id' }));
```

What does this let the tests assert, what does it forbid them from claiming, and why is `newId` mocked?

<details>
<summary>Answer</summary>

`vi.mock` is hoisted above the imports, so the factory cannot close over an ordinary `const` declared below it; `vi.hoisted` lifts the fakes to the same level. The seam is the `../database` module, which is the only place the rest of the repository gets a database handle, so mocking one module replaces the entire persistence layer.

What it enables is assertion on the exact call: the generated SQL string, the bound parameters, the return value, and, through `subscribeDb`, how many times listeners fired. That is why the tests check `runSync.mock.calls[0][1]` rather than reading a row back; the contract under test is "which statement, with which values, and did we notify", not "what does the database contain".

`withTransactionSync` is faked as a pass-through that simply calls its callback, which means transactional grouping is exercised for control flow but not for rollback. `newId` is pinned to a constant so that inserts produce deterministic ids, which is what lets the `startRun` test at line 70 compare positional parameters rather than searching for a generated value.

What it forbids: any claim about SQLite itself. `changes: 1` is whatever the fake says, so the cascades at `src/db/database.ts:69`, foreign-key enforcement, uniqueness, durability across a restart and native module behavior are all unproven. `astraupskill/VERIFICATION.md` states this plainly and names a disposable native database as the way to cover it. The `startRun` test also shows a second technique worth naming: it replaces `Date.now` with an incrementing counter and restores it in a `finally`, so the assertion that one timestamp was used for both the insert and the returned record cannot pass by accident.
</details>
