# Concepts behind the change

## 1. A mutation contract has four observable parts

For every repository write, a good test names all four:

| Case | Accepted? | SQL calls | Row afterwards | Notifications |
|---|---|---|---|---|
| `updateSet('s1', { actualReps: 8 })`, row exists | yes | 1 | reps = 8 | 1 |
| same patch, id missing | yes | 1 (`changes: 0`) | unchanged | 0, returns `false` |
| `updateSet('s1', { actualReps: 2.5 })` | no — throws | 0 | unchanged | 0 |
| `updateSet('s1', {})` or only `undefined` values | yes | 0 | unchanged | 0, returns `false` (`repos.ts:462`) |

"It worked" is not a test result; a row in this table is.

## 2. Values are parameters; columns come from an allow-list

`runSync(sql, params)` binds every value as a `?` placeholder, so a note containing `'; DROP TABLE` is just text. Column names cannot be parameters, so `updateSet` builds `SET actual_reps = ?, rpe = ?` only from its own `mapping` object (`repos.ts:439-447`). A key the caller invents (`nickname`) is never looked at — the loop iterates the mapping, not the caller's object. The test at `src/db/__tests__/repos-mutations.test.ts:83-91` pins that.

## 3. Absent, `undefined`, `null`, and `0` mean different things

| Patch value for `actualReps` | Effect |
|---|---|
| key absent | column untouched |
| `undefined` | column untouched (`repos.ts:454`) |
| `null` | column set to NULL — a deliberate clear |
| `0` | validated, then written; zero is not "falsy, skip" |

A form layer that sends every untouched field as `null` turns "no change" into "clear everything"; one that filters with `if (value)` silently drops a legitimate zero.

## 4. Validation belongs at the storage boundary

TypeScript says `actualReps: number`, but `NaN`, `Infinity`, and `8.5` are all numbers. Several screens call `updateSet`, so the repository is the one place every write passes. `assertValidSetNumber` (`src/core/setValidation.ts:4-10`) rejects non-finite values, negatives, fractional reps, and RPE above 10. `note`, `kind`, `isFailure`, and `completedAt` skip it (`repos.ts:450`); `completedAt` is numeric but is a timestamp, not a set measurement.

Validation happens inside the same loop that collects columns, and the single `runSync` happens after the loop (`repos.ts:451-464`). A bad value late in the patch therefore throws before anything is written — there is no partial update.

## 5. `changes` turns a missing row into an answer

`runSync` returns SQLite's affected-row count. `changes === 0` means the id did not match — usually because the user acted on a screen whose row was deleted elsewhere. Returning `false` (instead of throwing) lets the screen decide: re-query, explain, close. Not bumping keeps subscribers from re-querying for nothing.

This is **not** optimistic locking: the `WHERE` clause has only the id, so two edits to the same existing row both succeed and the last one wins. In a single-process local app that is acceptable; a synced product would need a revision column in the predicate.

## 6. Transactions vs. notifications

`createWorkout` wraps the workout, entry, and set inserts in `withTransactionSync` (`repos.ts:409-428`), so a failed set insert cannot leave an empty parent. `bump()` runs after the transaction, telling readers that committed state changed.

Synchronous does not mean atomic. `completeWorkout` performs `finishWorkout`, then `saveRunState`, then `recordMilestone` calls — each its own statement. If `saveRunState` throws, the workout stays completed and the next Finish returns early, so the progression is never applied. See [extended-course/02-completion-gap.md](extended-course/02-completion-gap.md) and Exercise 6.

## 7. Idempotency is per operation

Finishing a workout should be safe to repeat: the second call is a no-op returning `false`. Adding a set should **not** be idempotent: two taps mean two sets. The boolean from `finishWorkout` is what lets `completeWorkout` tell "I finished it" from "it was already finished" and skip progression the second time.

`finishWorkout` decides with a read (`repos.ts:524-525`) and then updates by id without checking `changes` (`:526-529`). Inside one JavaScript thread nothing can run between those two lines, so it is correct today; folding the condition into the SQL (`AND is_completed = 0`) and checking `changes` would keep it correct if the write path ever became asynchronous. That is Exercise 5.
