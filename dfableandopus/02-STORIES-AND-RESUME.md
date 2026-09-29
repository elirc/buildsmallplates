# Stories and resume material from Small Plates

## Story 1: the update that always claimed success

**Situation.** In the Small Plates lifting log, every screen re-renders from a single version counter: `bump()` at `src/db/repos.ts:26` increments it and notifies subscribers, and `useSyncExternalStore` in `src/state/hooks.ts:9` turns that into a re-query. `updateSet` ran its UPDATE and then called `bump()` unconditionally, so an edit to a set another screen had already deleted notified every subscriber and returned nothing the caller could act on. Worse, an invalid number such as 2.5 reps reached SQL and corrupted every metric derived from it.

**Task.** Give the mutation a contract the caller can branch on, and keep bad values out of the database entirely.

**Action.** I rewrote `updateSet` around a column allow-list. The `mapping` at `src/db/repos.ts:439` is the only place a field name becomes a SQL column, and the loop at line 451 walks that mapping, validating each value with `assertValidSetNumber` as it binds it. `undefined` is skipped at line 454, meaning leave the column alone; `null` is bound through, meaning clear it deliberately; booleans are converted to SQLite's integer form at line 460, because SQLite has no boolean type. An empty column list returns `false` at line 462, a zero affected-row count returns `false` at line 465, and `bump()` runs only after that.

**Result.** The contract is pinned by assertions on the actual bound parameters, not just the return value: `src/db/__tests__/repos-mutations.test.ts:22` asserts `[8, 's1']` for a patch with one defined and one undefined field, line 29 asserts `[null, 's1']` for an explicit clear, line 34 asserts a stale id returns `false` with no listener call, and line 51 asserts that 2.5 reps and `NaN` both throw before `runSync` is ever reached. The whole suite is 93 cases with `tsc --noEmit` at exit zero.

## Story 2: the two loops that could drift

**Situation.** My first version of `updateSet` had two loops: one over the column mapping that built the SQL, and one over `Object.entries(fields)` that ran the numeric policy. Both passed the tests.

**Task.** Decide whether "passes today" was good enough for the function every set edit goes through.

**Action.** The two loops maintained independent lists of fields, which meant they could disagree. The observable symptom was backwards: a field outside the mapping is never written, yet the validation loop still inspected it and could throw "must be a number" for a column that does not exist. The deeper risk is the mirror image, a field added to the mapping but not to the validation list, which would bind an unchecked value. I collapsed them into a single pass over the mapping with a `nonNumeric` exemption set at `src/db/repos.ts:450`, so the validated fields and the bound columns are the same list by construction, and wrote that reason into the comment at line 448.

**Result.** A regression test at `src/db/__tests__/repos-mutations.test.ts:83` passes an unknown `nickname` alongside a valid `actualReps`, asserts the call succeeds, and asserts the generated SQL contains `actual_reps = ?` and does not contain `nickname`. The suite grew from 92 to 93 cases and the type check still passes, including the cast the test needs to get an unknown field past the `Partial<Pick<...>>` signature at `src/db/repos.ts:433`.

## Story 3: making a repeated tap harmless

**Situation.** Finishing a workout does three durable things: it completes the row, advances the program run through the pure progression engine, and records milestones. The finish button can be tapped twice, and a screen-level disabled flag is a guess rather than a guarantee.

**Task.** Make the durable state, not the UI, decide whether the work happens.

**Action.** `finishWorkout` at `src/db/repos.ts:521` reads the workout and returns `false` when it is missing or already completed, on the guard at line 525, so the boolean is a statement about the database rather than about the screen. I made that the first line of `completeWorkout` at `src/services/workoutFlow.ts:90`, returning an empty `FinishOutcome` on `false`, which places the guard above `advance`, `saveRunState` and the milestone evaluation. I applied the same discipline to the delete paths, changing the four call sites to branch on the returned boolean: `src/screens/ActiveWorkoutScreen.tsx:102`, `:262` and `:388`, and `src/screens/WorkoutDetailScreen.tsx:90`, each showing an "Already removed" alert instead of treating a no-op as success.

**Result.** `src/services/__tests__/workoutFlow.test.ts:56` asserts the program advances and the run state saves exactly once even when completion is retried, and the test at line 39 covers the case where finish finds no mutable row at all, asserting no milestones and no progression events.

## Resume bullets

- Replaced an unconditional write-and-notify repository method with a validated, allow-list-driven update that returns whether a row actually changed, eliminating spurious re-renders and keeping non-finite, negative and fractional values out of SQLite.
- Collapsed separate validation and binding passes into one loop over the column mapping so the two lists cannot drift, covered by a regression test proving an unmapped field is neither validated nor written.
- Gave four repository mutations a single boolean contract and updated every call site to branch on it, replacing silent no-ops with an explicit "already removed" path in the UI.
- Made workout completion idempotent by using the durable completion check as a precondition, so a repeated tap cannot re-run program progression or re-record milestones.
- Documented the coverage boundary of a mocked SQLite seam, naming cascades, durability and native behavior as unproven, along with the reason the recorded run uses a single worker and a 30-second timeout.

## 60-second spoken summary

Small Plates is an Expo and React Native lifting log on SQLite. Every screen re-renders from one version counter, so any repository write notifies every mounted query. My work was on the repository's mutation contract. The update path used to run the SQL and always notify, so editing a set that had already been deleted looked exactly like a successful edit, and an invalid value like two and a half reps went straight into the database and corrupted the derived metrics. I rewrote it as one pass over a column allow-list that validates each value as it binds, skips undefined so an absent field leaves its column alone, passes null through as a deliberate clear, and returns false when the affected row count is zero, notifying only on a real change. Then I gave the deletes and the finish the same boolean and changed the call sites to actually branch on it, so the user sees "already removed" instead of nothing. Finishing a workout advances a program, so I used the same boolean as a precondition, which makes a double tap harmless. Ninety-three tests and a clean type check. The caveat I lead with is that those tests mock the SQLite seam, so they prove the JavaScript contract and not the cascades.

## What I would do next

1. Run the repository against a disposable native SQLite database. `astraupskill/VERIFICATION.md` names this first, and the specific thing to cover is that `deleteWorkout` at `src/db/repos.ts:534` is a single statement whose child cleanup depends entirely on `ON DELETE CASCADE` at `src/db/database.ts:69` and the `PRAGMA foreign_keys = ON` at line 11.
2. Exercise 7 from `astraupskill/05-PRACTICE.md`: extend the same "the repository reports, the screen reacts" treatment to `updateSet`'s remaining call sites, so an edit to a removed set is handled the way a delete already is.
3. Build the HTTP version from `astraupskill/08-WEB-TRANSLATION.md` and write its four supertest cases, 400 from the schema, 409 for a completed workout, 404 from a zero affected count, and 200 with the row.
4. Close the read-then-write gap in `finishWorkout`. It is harmless on one JavaScript thread with one local user, and it is a genuine bug the moment the same logic runs on a server, where the predicate belongs inside the write.
5. Replace the global version counter with per-query invalidation once any screen's query becomes expensive; today a set edit re-runs every mounted query, including `exerciseHistory` at `src/db/repos.ts:549`.
