# Small Plates CRUD reliability course

This course turns one realistic maintenance change into a junior-to-mid level study path. Small Plates is an Expo SDK 57 React Native app. It stores workouts, exercise entries, and sets in a local SQLite database through synchronous repository functions in `src/db/repos.ts`. The UI reads records with `useDbQuery`, then calls repository mutations when a lifter edits a set, removes a set, discards a workout, or finishes a workout.

The worked change is deliberately narrow. The repository now rejects non-finite numeric set values, negative weights or repetitions, and non-whole repetitions. It returns a boolean from update and delete operations so callers can distinguish “a row changed” from “the id was missing”. It only bumps the database version after a real change, and finishing an already completed workout is a no-op. `startRun` also uses one captured timestamp for the inserted row and returned record.

Read the files in order. The map explains where data crosses boundaries. Concepts explains SQL parameters, transactions, affected-row counts, validation ownership, and notification state. The worked change walks through the patch. Testing describes meaningful checks and debugging tactics. Practice contains exercises; solutions show one defensible answer and review questions. Trace Lab asks you to follow a tap from `ActiveWorkoutScreen` to SQLite and back.

This is a local-first design. There is no server, account, synchronization protocol, or claim that the app can recover a damaged database. A repository boolean is useful evidence for a UI, but a production product would still need visible error handling and perhaps retries. The course uses the existing architecture so a learner can compare the staged code with the preserved baseline. Start at [01-CODEBASE-MAP.md](01-CODEBASE-MAP.md).

The course is also a review artifact. Every claim should be traceable to a source path, test assertion, or the Expo SDK 57 reference. When a command was unavailable, the verification guide says so. The snapshot directory preserves the old behavior that matters to the lesson while the immutable baseline preserves every original file hash. Learning outcomes are practical: identify a CRUD boundary, explain bound SQL values, choose a transaction boundary, add runtime validation, interpret affected-row counts, write seam tests, and review a service that ignores a repository result. You should also state what the patch does not prove: local SQLite provides no remote conflict resolution, backup, or multi-device consistency.


Use a notebook with five columns: user action, domain object, persistence call, observable result, and limitation. For “tap plus one rep”, write SetRecord, updateSet, `{changes:1}`, refreshed row, and “no remote sync”. For “discard empty workout”, write WorkoutRecord, deleteWorkout, cascade, history card removed, and “no undo”. This practice makes a junior explanation concrete enough for a mid-level review. The files repeat the same scenario at increasing depth: map first, concepts second, code third, tests fourth, exercises fifth, trace last.

## Prerequisites and glossary

**Prerequisites:** TypeScript, React function components and hooks, an `UPDATE ... WHERE id = ?` statement, and reading a test assertion. The browser CRUD course in `04 JavaScript Training/react` is a natural predecessor if you have not yet followed one save from draft to stored record.

| Term | Meaning here | Where in this project |
|---|---|---|
| repository function | A plain synchronous function that owns one SQL statement; screens never write SQL. | `src/db/repos.ts` (`updateSet`, `deleteSet`, `finishWorkout`) |
| bound parameter | Values travel as `?` placeholders, not string concatenation. | `UPDATE set_entries SET ${cols.join(', ')} WHERE id = ?` in `updateSet`, `src/db/repos.ts` |
| affected-row count | The `changes` field that separates "a row changed" from "that id was missing". | `result.changes === 0` in `updateSet`, `src/db/repos.ts` |
| version counter / bump | An in-process counter raised only after a real change, so views re-query. | `bump()` and `dbVersion()` in `src/db/repos.ts` |
| subscribed read | The hook that re-runs a query when that counter moves. | `useDbQuery` in `src/state/hooks.ts` |
| transaction | A group of statements applied together or not at all. | `database.withTransactionSync(...)` in `migrate`, `src/db/database.ts` |
| schema version | The stored number that decides which migration steps still need to run. | `PRAGMA user_version` in `migrate`, `src/db/database.ts` |
| cascade delete | Child rows removed by the database when their parent row goes. | `ON DELETE CASCADE` on `set_entries` and `exercise_entries` in `src/db/database.ts` |
| boundary validation | Rejecting non-finite, negative or fractional set numbers before any write. | `assertValidSetNumber` in `src/core/setValidation.ts` |
| no-op | An accepted call that changes nothing, such as finishing an already finished workout. | `finishWorkout` in `src/db/repos.ts` |
| record type | The shape a screen receives, distinct from the snake_case database row. | `WorkoutRecord`, `EntryRecord`, `SetRecord` in `src/db/repos.ts` |
| identity | A client-generated id, allocated once and never reused. | `newId()` in `src/db/database.ts` |



## Extended source-grounded course

Continue with the [extended course](extended-course/README.md) for deeper source traces, independent exercises, and separate reviews. The extension is being delivered in installments; its navigation identifies the material currently available.
