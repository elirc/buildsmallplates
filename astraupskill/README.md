# Small Plates CRUD reliability course

Small Plates is an Expo SDK 57 React Native app that stores workouts, exercise entries, and sets in one on-device SQLite database through synchronous repository functions in `src/db/repos.ts`. Screens read through `useDbQuery` (`src/state/hooks.ts`) and write by calling repository functions directly.

This course follows one bounded maintenance change through that stack. After the change:

- `updateSet` validates numeric fields (`assertValidSetNumber`, `src/core/setValidation.ts`) in the same pass that picks columns, skips `undefined`, binds `null` as a deliberate clear, and returns `false` without notifying when SQLite reports zero changed rows (`src/db/repos.ts:433-468`).
- `deleteSet`, `deleteEntry`, and `deleteWorkout` return the same boolean (`:484`, `:514`, `:534`).
- `finishWorkout` returns `false` for a missing or already completed workout (`:521-532`), and `completeWorkout` stops there instead of advancing the program again (`src/services/workoutFlow.ts:90-92`).
- `startRun` uses one captured timestamp for the inserted row and the returned record (`:193`).

The exact pre-change files are kept as text snapshots: [repos-before.ts.txt](snapshots/repos-before.ts.txt) and [workoutFlow-before.ts.txt](snapshots/workoutFlow-before.ts.txt).

## Route

| File | You will |
|---|---|
| [01-CODEBASE-MAP](01-CODEBASE-MAP.md) | follow a tap from a screen to SQLite and back |
| [02-CONCEPTS](02-CONCEPTS.md) | learn the mutation contract: acceptance, SQL, row state, notification |
| [03-WORKED-CHANGE](03-WORKED-CHANGE.md) | read the real diff against the snapshots |
| [04-TESTING-AND-DEBUGGING](04-TESTING-AND-DEBUGGING.md) | see what the 93 test cases cover and what mocks cannot prove |
| [05-PRACTICE](05-PRACTICE.md) | 7 exercises, easy → hard, each with a Check |
| [06-SOLUTIONS-AND-REVIEW](06-SOLUTIONS-AND-REVIEW.md) | answers and a review rubric |
| [07-TRACE-LAB](07-TRACE-LAB.md) | fill in tap-to-row traces |
| [08-WEB-TRANSLATION](08-WEB-TRANSLATION.md) | map the same contract onto an HTTP handler |
| [VERIFICATION](VERIFICATION.md) | what was executed, when, and the limits |
| [extended-course/](extended-course/README.md) | deeper chapters on patch ownership, the completion gap, and a runnable validation lab |

The sibling folder [`dfableandopus/`](../dfableandopus/README.md) turns the same change into interview preparation.

**Prerequisites:** TypeScript, React function components and hooks, a SQL `UPDATE ... WHERE id = ?`, and reading a Vitest assertion.

## Glossary

| Term | Meaning here | Where |
|---|---|---|
| repository function | a synchronous function that owns its SQL; screens never write SQL | `src/db/repos.ts` |
| bound parameter | values travel as `?` placeholders, never string concatenation | `UPDATE set_entries SET ${cols.join(', ')} WHERE id = ?` (`repos.ts:464`) |
| column allow-list | the fixed `mapping` that decides which columns a patch may touch | `repos.ts:439-447` |
| affected-row count | SQLite's `changes`, separating "a row changed" from "no such id" | `repos.ts:465` |
| version counter / bump | an in-memory counter raised after a real change so subscribed reads re-run | `bump()` `repos.ts:26-29` |
| subscribed read | a hook that re-runs its query when the counter moves | `useDbQuery`, `src/state/hooks.ts:12-16` |
| transaction | statements applied together or not at all | `withTransactionSync` in `createWorkout`, `startRun`, `setActiveGym`, `addEntryToWorkout`, `migrate` |
| schema version | the stored number that decides whether migration runs | `PRAGMA user_version`, `src/db/database.ts:25-27` |
| cascade delete | child rows removed by SQLite when their parent goes | `ON DELETE CASCADE`, `database.ts:69` and `:79` |
| boundary validation | rejecting non-finite, negative, fractional-rep, or RPE > 10 values before any write | `src/core/setValidation.ts:4-10` |
| no-op | an accepted call that changes nothing, such as finishing a finished workout | `finishWorkout` |

## Scope

Local-only by design: no server, account, sync, or backup. The repository tests replace `getDb()` with a mock, so they prove the JavaScript contract, not SQLite's cascades or durability; nothing in this course has been run on a device or emulator.
