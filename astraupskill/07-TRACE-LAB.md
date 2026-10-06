# Trace lab: from tap to stored row

Fill in each table from the source before checking the answer column. All line numbers are in `src/screens/ActiveWorkoutScreen.tsx` unless another file is named.

## Lab A — tick a set

The lifter taps the check on set `set-17`.

| Step | Where | Value |
|---|---|---|
| handler | `completeSet`, `:63` | `updateSet('set-17', { completedAt: 1710000000000 })` |
| columns collected | `repos.ts:451-461` | `['completed_at = ?']` (timestamp skips numeric validation) |
| SQL | `repos.ts:464` | `UPDATE set_entries SET completed_at = ? WHERE id = ?` with `[1710000000000, 'set-17']` |
| SQLite answer | | `{ changes: 1 }` |
| repository | `repos.ts:465-467` | `bump()`, returns `true` |
| re-render | `hooks.ts:12-16` → `getWorkout` | `completedAt` non-null; completed count +1; `currentSetId` moves to the next unfinished set (`:59-61`) |
| side effects | `:66-78` | for a non-warmup set, `recordSetPRs` → `savePRState` (another bump); rest timer starts |

Now change one thing: another screen deleted the set first. Fill in the same rows. (`changes: 0`, returns `false`, no bump — but `recordSetPRs` and `startRest` still run. That is Exercise 5.)

## Lab B — an invalid edit

The rep keyboard somehow produces `8.5`.

| Step | Value |
|---|---|
| `updateSet('set-17', { actualReps: 8.5 })` | loop reaches `actualReps` |
| `assertValidSetNumber('actualReps', 8.5)` | throws `actualReps must be non-negative whole` |
| SQL calls | 0 |
| bumps | 0 |
| what the user sees | nothing handles the throw in the screen; in development a red error screen. The repository deliberately does not choose copy or haptics. |

## Lab C — delete a workout

`deleteWorkout('workout-4')` from `WorkoutDetailScreen.tsx:90`.

| Step | Value |
|---|---|
| SQL | `DELETE FROM workouts WHERE id = ?` with `['workout-4']` (`repos.ts:535`) |
| cascade | its `exercise_entries` rows go (`database.ts:69`), and their `set_entries` rows go (`database.ts:79`) — **only** because `PRAGMA foreign_keys = ON` ran at connection open (`database.ts:11`) |
| repository | `changes: 1` → bump → `true` |
| history | `HistoryScreen`'s `useDbQuery(() => listCompletedWorkouts())` re-runs; the card disappears |
| second delete | `changes: 0` → `false` → "Already removed" alert (`WorkoutDetailScreen.tsx:91`) |

Question: which part of this trace is verified by the existing tests, and which only by reading? (Only the repository's return value and bump behavior for `deleteSet` are tested, against a mock; the cascade is not tested at all.)

## Lab D — finish a program workout twice

| Step | First tap | Second tap |
|---|---|---|
| `finishWorkout` (`repos.ts:521`) | row incomplete → UPDATE → bump → `true` | row completed → `false` |
| guard (`workoutFlow.ts:90`) | continue | return `{ progressionEvents: [], milestones: [] }` |
| `getActiveRun` + program match (`:95-96`) | run for `slp` found | — |
| `SessionResult` (`:99-115`) | completed non-warmup sets only; null weight/reps become 0 | — |
| `advance` → `saveRunState` (`:117-118`) | next state saved | — |
| milestones (`:123-133`) | count completed workouts; record any new threshold | — |

`workoutFlow.test.ts:56-66` executes exactly this two-tap trace with mocks and asserts `advance` and `saveRunState` each ran once.
