# Solutions and review

## Exercise 1

`actualReps`: 0 ok, 8 ok, 8.5 → "must be non-negative whole", -1 → same message, `NaN` → "must be a finite number". `actualWeightKg`: 82.5 ok, `Infinity` → "must be a finite number", -0.5 → "must be non-negative". `rpe`: 0 ok, 10 ok, 10.5 → "must be between 0 and 10".

Not covered by `setValidation.test.ts`: `NaN` reps (only `NaN` weight is tested), RPE 0 accepted, and a fractional weight that is negative. None is a bug today; each is a guard someone could break without a test noticing. Note also that RPE 0 is accepted even though RPE scales normally start around 6 — the validator is a data-integrity check, not a coaching rule.

## Exercise 2

The starter fails `infinite weight` and `nan weight`. Negative infinity survives the missing guard because `-Infinity < 0` still trips the negative check. `NaN` reps would also be caught — by `Number.isInteger` — which is exactly why the lab tests `NaN` on the weight field. The fix is the original first line of the function: `if (!Number.isFinite(value)) throw …`.

## Exercise 3

1. `[25, 15, 1.25]` per side: 20 + 2 × 41.25 = 102.5.
2. 61 → 60 (60 is 1 away, 62.5 is 1.5 away). 61.25 → 60: 60 and 62.5 are both 1.25 away, and ties round **down** ("never surprise-heavier", `plateMath.ts:154-157`).
3. Without 1.25s the smallest step is 5 kg total: 61.25 → 60; 102.5 down → 100. This is why the progression engine has a "hold weight, add a rep" fallback when +2.5 kg is not loadable (`progression.test.ts:252`).

## Exercise 4

```tsx
{ text: 'Remove', style: 'destructive', onPress: () => {
    if (!deleteEntry(entry.id)) {
      Alert.alert('Already removed', 'This exercise was already removed; the workout will re-query.');
    }
  } },
```

Review point: the repository returns a fact; the screen owns the words. On `false` the database did not change, so there is nothing to re-query — the alert only explains why the tap did nothing. Do not call `bump` from the screen to force a refresh.

## Exercise 5

```ts
const completeSet = (entry: EntryRecord, set: SetRecord) => {
  if (!updateSet(set.id, { completedAt: Date.now() })) {
    Alert.alert('Set not found', 'This set was removed; the workout will refresh.');
    return;
  }
  Haptic.success();
  // ...recordSetPRs and startRest unchanged...
};
```

Moving `Haptic.success()` below the check is a small UX improvement: success feedback only for a saved set.

`uncompleteSet` and PRs: yes, it is a (minor) correctness bug — un-ticking a set leaves its PR in `pr_state`, so a mistaken tap can leave a permanent "PR". `pr_state` stores only the current best values per exercise (`ExercisePRState`), not which set produced them, so there is nothing to roll back to. Options: recompute the PR state for that exercise from `exerciseHistory` (`repos.ts:549-560`), which already filters to completed, non-warmup sets; or store PR events with their set id. Recomputing is simpler and self-healing; say what it costs (one query per un-tick).

## Exercise 6

```ts
export function finishWorkout(workoutId: string, note = ''): boolean {
  const now = Date.now();
  const db = getDb();
  const w = db.getFirstSync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', [workoutId]);
  if (!w || w.is_completed === 1) return false;
  const result = db.runSync(
    'UPDATE workouts SET is_completed = 1, finished_at = ?, duration_seconds = ?, note = ? WHERE id = ? AND is_completed = 0',
    [now, Math.max(0, Math.round((now - w.started_at) / 1000)), note, workoutId],
  );
  if (result.changes === 0) return false;
  bump();
  return true;
}
```

Review point: the JavaScript check is now an optimization and a source of `started_at`; the SQL predicate is the guarantee. That is the same compare-and-set idea a web service uses (`WHERE id = ? AND status = ?`). In this single-threaded app it changes nothing observable today; it removes an assumption that would break the day the write path became `async`.

## Exercise 7 rubric

A complete answer:

- states the current behavior precisely: the workout row is committed as completed; `advance` ran but its result was never saved; the second Finish returns early, so that session never reaches the program state;
- for **(a) one transaction**: needs a repository function (e.g. `finishProgramWorkout(workoutId, runId, nextState)`) because `withTransactionSync` lives on the `db` object and the service must not see SQL; the characterization test becomes "on `saveRunState` failure the workout is **not** completed and a retry advances once";
- for **(b) applied marker**: add a `progression_applied` column (needs `SCHEMA_VERSION` 2 and a migration step in `database.ts:24-116`); Finish sets completion, then progression + marker together; a reconciler finds completed program workouts without the marker; the test asserts a second Finish (or a reconcile call) applies the progression exactly once;
- notices that today the run is matched by **program id**, not run id (`workoutFlow.ts:96`), so either design should record which run the workout belongs to;
- says which one they would ship and why. (a) is smaller; (b) also covers crashes between separate steps and the milestone writes.

## Reviewing a solution

Approve when: the repository still owns SQL and the screen still owns words; every new branch has a test or a typecheck-visible change; nothing claims SQLite behavior that only a mock exercised. Request changes when a test was edited to pass instead of the code, or when a screen starts calling `bump` or writing SQL.
