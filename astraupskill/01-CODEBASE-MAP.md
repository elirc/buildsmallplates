# Codebase map

## Layers

| Folder | Owns | Talks to |
|---|---|---|
| `App.tsx` | navigation tree; on mount calls `ensureSeedData()` and reads `onboarded` (`App.tsx:68-72`) | `src/db/repos.ts` |
| `src/screens/` | interaction policy: haptics, alerts, navigation | repos (reads via `useDbQuery`, writes directly), `src/services/workoutFlow.ts` |
| `src/services/workoutFlow.ts` | orchestration: start a workout from a plan, record PRs, finish + progress + milestones | repos, `src/engine/progression.ts`, `src/core/oneRepMax.ts` |
| `src/engine/` | pure progression rules: `(program, state, results, gym) → next state + events` | `src/core/plateMath.ts`, `src/core/warmup.ts` |
| `src/core/` | pure calculations: units, plate math, 1RM/PRs, warmups, trial gate, export, set validation | nothing (most files have no imports) |
| `src/db/database.ts` | the singleton `expo-sqlite` connection, `PRAGMA foreign_keys = ON`, schema migration, `newId()` | `expo-sqlite` |
| `src/db/repos.ts` | every SQL statement; row ↔ record mapping; the change counter | `database.ts`, `core/setValidation.ts` |
| `src/state/hooks.ts` | `useDbVersion` / `useDbQuery`: re-run a query when the counter moves | `repos.ts` |

## Data model (`src/db/database.ts:24-116`)

`workouts` → `exercise_entries` (`workout_id … ON DELETE CASCADE`, line 69) → `set_entries` (`entry_id … ON DELETE CASCADE`, line 79). Other tables: `settings` (key/value), `gym_profiles`, `program_runs` (state stored as JSON), `pr_state` (JSON per exercise), `milestones`, and `custom_exercises`, which nothing in `src/` reads or writes yet. Cascades work only because `getDb()` runs `PRAGMA foreign_keys = ON` on the connection it opens (`database.ts:11`); SQLite defaults it to off.

## The write → bump → re-query loop

1. A screen handler calls a repository function, e.g. `updateSet(set.id, { actualReps: reps + 1 })` (`src/screens/ActiveWorkoutScreen.tsx:365`).
2. The repository runs one parameterized statement and, if `changes > 0`, calls `bump()` (`repos.ts:26-29`), which increments `version` and calls every listener.
3. `useDbVersion` is a `useSyncExternalStore` subscription on that counter (`hooks.ts:8-10`); `useDbQuery` memoizes the query on `[version, ...deps]` (`hooks.ts:12-16`).
4. The screen's `useDbQuery(() => getWorkout(id), [id])` (`ActiveWorkoutScreen.tsx:48`) re-runs, `rowToWorkout` + `loadEntries` rebuild the nested record, and React re-renders.

Every bump invalidates every subscribed query, not just the ones touching the changed table. That is a deliberate simplicity trade-off; `getWorkout` issues one query per entry for its sets (`repos.ts:323-340`), so measure before optimizing.

## The finish path

`ActiveWorkoutScreen.finish` → `completeWorkout(workout)` (`workoutFlow.ts:89`) → `finishWorkout` (`repos.ts:521`):

1. `finishWorkout` reads the row; returns `false` if it is missing or already completed; otherwise updates `is_completed`, `finished_at`, `duration_seconds`, `note`, bumps, returns `true`.
2. On `false`, `completeWorkout` returns empty events immediately (`:90-92`).
3. For a program workout whose program matches the active run, it projects completed non-warmup sets into a `SessionResult` (`:99-115`), calls `advance`, and saves the new run state (`:117-118`).
4. It counts completed workouts and records any newly reached milestone (`:123-133`).

Steps 1, 3 and 4 are separate writes, not one transaction. [extended-course/02-completion-gap.md](extended-course/02-completion-gap.md) is about what that means.

## Where the booleans are used

| Call site | Uses the result? |
|---|---|
| `deleteWorkout` in `ActiveWorkoutScreen.tsx:102`, `:262`, `WorkoutDetailScreen.tsx:90` | yes — "Already removed" alert |
| `deleteSet` in `ActiveWorkoutScreen.tsx:388` | yes |
| `deleteEntry` in `ActiveWorkoutScreen.tsx:156` | no |
| every `updateSet` call in `ActiveWorkoutScreen.tsx` (`:65`, `:82`, `:345`, `:351`, `:356`, `:365`, `:372`, `:381`) | no |
| `finishWorkout` in `workoutFlow.ts:90` | yes — guard |

The unused results are the subject of Exercises 3 and 4.
