# Flashcards: Small Plates

Cover the right column. Paths are relative to the project root.

| Question | Answer |
|---|---|
| Which module owns every write? | `src/db/repos.ts` |
| How do screens learn about a change? | A version counter plus listeners: `bump()` at `src/db/repos.ts:26`, `subscribeDb` at `:21` |
| Which React API wires that up? | `useSyncExternalStore(subscribeDb, dbVersion)`, `src/state/hooks.ts:9` |
| What does `useDbQuery` do on a version change? | Re-runs its query; there is no per-table invalidation, `src/state/hooks.ts:12` |
| Signature of `updateSet` | `(setId, fields: Partial<Pick<SetRecord, ...>>) => boolean`, `src/db/repos.ts:433` |
| Which seven fields are patchable on a set? | `actualWeightKg`, `actualReps`, `rpe`, `isFailure`, `completedAt`, `note`, `kind` |
| What is the `mapping` object for? | The only field-name-to-column translation, `src/db/repos.ts:439` |
| Why loop over `mapping` rather than `fields`? | Validated fields and bound columns are then the same list by construction and cannot drift |
| What happens to an `undefined` field? | Skipped, meaning leave the column alone, `src/db/repos.ts:454` |
| What happens to an explicit `null`? | Bound through, meaning clear the column deliberately |
| Which fields skip numeric validation, and why? | `note`, `kind`, `isFailure`, `completedAt` in the `nonNumeric` set at `src/db/repos.ts:450` |
| Is `completedAt` non-numeric? | No, it is a millisecond timestamp; it is exempt from the set-number policy, not from being a number |
| How is a boolean stored? | Converted to 1 or 0 at `src/db/repos.ts:460`, because SQLite has no boolean type |
| What does an empty column list return? | `false`, `src/db/repos.ts:462` |
| What does a zero affected-row count return? | `false`, before `bump()`, `src/db/repos.ts:465` |
| What does `assertValidSetNumber` reject? | Non-finite values, negatives, non-integer `actualReps`, and `rpe` above 10, `src/core/setValidation.ts:4` |
| Does validation run before or after SQL? | Before; the test at `src/db/__tests__/repos-mutations.test.ts:51` asserts `runSync` was never called |
| Which four functions share the boolean contract? | `updateSet`, `deleteSet` (`:484`), `deleteEntry` (`:514`), `deleteWorkout` (`:534`) |
| What does `finishWorkout` return `false` for? | A missing workout or one already completed, guard at `src/db/repos.ts:525` |
| Where is that boolean used as a precondition? | The first statement of `completeWorkout`, `src/services/workoutFlow.ts:90` |
| What does that precondition prevent? | A repeated finish re-running `advance`, `saveRunState` and the milestone evaluation |
| How does a screen react to `false` from `deleteSet`? | An "Already removed" alert, then it closes and the list re-queries, `src/screens/ActiveWorkoutScreen.tsx:388` |
| How many delete call sites branch on the boolean? | Four: `ActiveWorkoutScreen.tsx:102`, `:262`, `:388`, and `WorkoutDetailScreen.tsx:90` |
| Which writes use a transaction? | `setActiveGym` (`:137`), `startRun` (`:194`), `createWorkout` (`:409`), `addEntryToWorkout` (`:498`) |
| Is `bump()` inside or outside the transaction? | Outside, after it commits; notifying about a rolled-back write would be worse |
| Why does `startRun` capture one timestamp? | So the inserted row and the returned record cannot disagree; asserted at `repos-mutations.test.ts:70` |
| How does that test make it fail if two calls happen? | It replaces `Date.now` with an incrementing counter and restores it in a `finally` |
| How are parent-child deletes handled? | `ON DELETE CASCADE` at `src/db/database.ts:69` and `:79`, with `PRAGMA foreign_keys = ON` at `:11` |
| How is the schema versioned? | `PRAGMA user_version`, read at `src/db/database.ts:25` and written at `:114` |
| Where does the migration block run? | Inside `withTransactionSync`, `src/db/database.ts:29` |
| How is SQL injection avoided? | Values are always bound; the statement is built only from mapping-derived column names |
| Which test proves an unmapped field is ignored? | `repos-mutations.test.ts:83`, asserting the SQL contains `actual_reps = ?` and not `nickname` |
| Which test proves a stale update does not notify? | `repos-mutations.test.ts:34` |
| Which test proves null clears a value? | `repos-mutations.test.ts:25`, asserting the bound parameters are `[null, 's1']` |
| How is the database faked in tests? | `vi.hoisted` fakes plus `vi.mock('../database', ...)`, `repos-mutations.test.ts:3` and `:9` |
| What is `withTransactionSync` mocked as? | A pass-through that calls its callback, so grouping is exercised but rollback is not |
| Test count and runner | 93 cases on Vitest (81 `it` + 12 `it.each` rows; last recorded run executed 92); `npm test` runs `vitest run` |
| Why did the recorded run use one worker and a 30s timeout? | A seeded plate-math property test takes about seven seconds, past Vitest's default limit |
| What the tests cannot prove | SQLite cascades, foreign-key enforcement, durability, native module behavior; no device or emulator run |
| Server equivalent of a validation throw | 400 from a Zod schema before any query, `astraupskill/08-WEB-TRANSLATION.md` |
| Server equivalent of `changes === 0` | 404, and the client shows the same "already removed" message |
| Server equivalent of the completed-workout guard | 409, with a `finishedAt: null` predicate inside `updateMany` so the check and the write are one statement |
| Why does that predicate matter? | Two clients racing get one 200 and one 409, never a stale write |
| Read limit on completed workouts | 200 by default, `src/db/repos.ts:370`; a cap, not pagination |
| Read limit on exercise history | 500 by default, `src/db/repos.ts:549` |
| What does the app have no concept of? | A user; no query carries an ownership predicate, because the database belongs to the device |
