# Now scale it: system-design follow-ups on Small Plates

Seven questions asked after a walkthrough of the repository's mutation contract. Each answer starts from the app as it is, then names the server equivalent.

## Today's shape

```
  React Native screens (src/screens/*.tsx)
     |                                   ^
     | call a repository function        | re-render
     v                                   |
  useDbQuery  (src/state/hooks.ts:12)  --+
     useSyncExternalStore(subscribeDb, dbVersion)     <- ONE global version
     |
  src/services/workoutFlow.ts   completeWorkout()
     if (!finishWorkout(...)) return empty            <- durable guard, line 90
     advance()  ->  saveRunState()  ->  milestones
     |
  src/db/repos.ts        (every write lives here)
     updateSet: mapping allow-list -> validate-as-bind -> runSync
                changes === 0 ? false : bump()        <- lines 465-467
     withTransactionSync for multi-row writes
     |
  expo-sqlite (synchronous)   PRAGMA foreign_keys = ON
     workouts -> exercise_entries -> set_entries, ON DELETE CASCADE
     PRAGMA user_version for migrations
```

## 1. Put this behind a server. What does the boolean become?

`astraupskill/08-WEB-TRANSLATION.md` maps it exactly, and the mapping is the most portable thing in this project. A throw from `assertValidSetNumber` (`src/core/setValidation.ts:4`) becomes a 400 produced by a Zod schema before any query runs. `changes === 1` becomes 200 with the row, so the client re-renders from the response instead of from a version counter. `changes === 0` becomes 404, and the client shows the same "already removed" message the screen shows today at `src/screens/ActiveWorkoutScreen.tsx:389`. The completed-workout rule becomes 409.

The line worth defending is `updateMany({ where: { id, workout: { finishedAt: null } } })`. Putting the predicate inside the write makes the check and the write one statement, so two clients racing to edit a set on a workout that is being completed get one 200 and one 409 rather than a stale write landing after the completion. That is the same property `updateSet` already relies on with its affected-row count, moved to a world with real concurrency.

## 2. Concurrent writers. What actually protects anything today?

Very little, and that is defensible for a single-user local app. `expo-sqlite`'s synchronous API runs on one JavaScript thread, so two mutations cannot interleave mid-statement, and `withTransactionSync` groups the multi-row writes at `src/db/repos.ts:409` and `:498`. What is not protected is the read-then-write in `finishWorkout` at `src/db/repos.ts:521`: it selects the workout, checks `is_completed` at line 525 and then updates without repeating the predicate. Nothing can slip in between on one thread, so today it is correct by accident of the runtime rather than by design.

On a server it is a real bug and the fix is the standard one: fold the predicate into the UPDATE and let the affected-row count answer, or add a version column and make the update conditional on it. The trade-off against optimistic concurrency with a version is that a conditional update on a status predicate answers "was it still open", while a version answers "was it unchanged since you read it", and an editing UI needs the second.

## 3. Multi-user. Where does ownership go?

There is no user anywhere in this app: `src/db/repos.ts` has no user predicate on any query, because the database belongs to the device. Adding accounts means every read and write grows a `user_id` predicate, and the place that bites hardest is not the CRUD but the analytics. `exerciseHistory` at `src/db/repos.ts:549` and `loggedExerciseIds` at `:562` scan across every workout in the database; without a user predicate on a shared server they would return other people's lifts.

I would not add the predicate at call sites. The lesson from this codebase is that a single place owning a translation is what stops drift, the way the `mapping` at `src/db/repos.ts:439` owns field-to-column. The server equivalent is a data-access layer that takes the user from a request context and builds the predicate itself, with row-level security in Postgres as a backstop so a forgotten predicate returns nothing rather than everything.

## 4. A user with 10,000 workouts. What degrades?

Two things, in a specific order. First the notification model: `bump()` at `src/db/repos.ts:26` calls every listener, and `useDbQuery` re-runs its query on every version change, so editing one set re-runs every mounted query including the history screen. The cost is not the write, it is the fan-out of reads after the write.

Second the queries themselves. `listCompletedWorkouts` at `src/db/repos.ts:370` takes a `limit` defaulting to 200, which is a cap rather than pagination: the 201st workout is unreachable through that function. `exerciseHistory` has the same shape with a 500 limit. A cap keeps the app responsive and quietly hides data, which is fine for a home screen and wrong for a history view.

The fixes are independent. Per-query invalidation, keyed by table, replaces the global counter, at the cost of every mutation having to declare what it invalidates and occasionally getting it wrong. Cursor pagination on `(finished_at, id)` replaces the cap; it needs an index on `finished_at` and it gives up the ability to jump to an arbitrary page, which a workout history does not need.

## 5. Where do background jobs enter?

Nowhere today; every path is synchronous inside a screen interaction, which is why the app has no loading states for its own data. The first real background work is sync: once workouts live on a server, the device needs to push local changes and pull remote ones, and that is the moment the version counter stops being sufficient, because a remote change has to bump it too.

The design question is what a sync makes of the boolean contract. `changes === 0` currently means "this row is gone", and the screen says so. With sync it could also mean "this row is gone locally but exists on the server and is coming back", so the honest design gives rows a soft-delete marker and a last-writer field rather than deleting them, and reserves hard deletion for a server-side job. That is a real cost: every query grows a `deleted_at is null` predicate, and the cascade at `src/db/database.ts:69` stops being the mechanism that removes children.

## 6. Observability. What would you add before the first bad review?

Nothing is instrumented. The repository throws for invalid numbers (`src/core/setValidation.ts:5`) and returns `false` for missing rows, and both are swallowed by the screen: the throw would surface as a crash or an unhandled rejection, and the `false` becomes an alert the user dismisses.

Three additions, in order. Count the `false` returns by call site: a rising rate from `deleteSet` means rows are disappearing under users, which is a real bug somewhere else in the app. Count the throws by field name, because `assertValidSetNumber` already distinguishes `actualReps`, `actualWeightKg` and `rpe`, and a spike on one of them points at a specific input on a specific screen. Third, record the schema version read from `PRAGMA user_version` at `src/db/database.ts:25` on startup, because a migration that fails to apply is otherwise invisible until a write hits a missing column.

What none of that sees is the thing most likely to hurt: the cascade. `deleteWorkout` at `src/db/repos.ts:534` deletes one row and trusts `ON DELETE CASCADE` plus `PRAGMA foreign_keys = ON` at line 11. If that pragma were missed on some connection, children would be orphaned silently and no counter would move.

## 7. Migrations on devices you do not control. What is the risk?

This is the question that distinguishes mobile from a server, and it is worth raising unprompted. On a server there is one database and you run a migration once. Here every device has its own file at its own version, a user can skip five releases, and there is no rollback, because you cannot reach the device.

The mechanism is right: `src/db/database.ts:25` reads `PRAGMA user_version`, the migration block runs inside `withTransactionSync` at line 29, and line 114 writes the new version after the schema work, so a crash mid-migration leaves the old version and the migration runs again. What is missing is a policy for irreversible changes. Dropping or narrowing a column cannot be undone on a device that has already upgraded and then installs an older build, so the rule I would hold to is additive-only migrations plus a grace period: add the new column, write both, read the new one, and remove the old column several releases later when telemetry shows nobody is below that version. The cost is a schema that carries dead columns for months, which is the correct price for not bricking a user's training log.
