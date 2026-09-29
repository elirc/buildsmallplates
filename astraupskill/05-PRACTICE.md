# Practice exercises

Progressive sequence: write a pure validation table; wrap a fake `runSync` and verify parameters; subscribe a listener and verify zero-row deletes; mock finish and prove early return; finally use migrated SQLite and check cascade counts. At each step record the confidence added and the behavior still untested.

For every exercise, write exact inputs and expected outputs. A valid update ends `true / SQL once / bump once / read 8`; a missing delete ends `false / SQL once / bump zero`; invalid infinity ends `throw / SQL zero / stored value unchanged`. Then extend the trace through `completeWorkout`: finish, session result, advance, save run, count, milestone. Insert a false finish and show why the guard must occur before every domain side effect.

Exercise 1: Read `updateSet` and list every field that can be changed. Explain why a dynamic column name from user input would be unsafe even when values use parameters. Write a fixed mapping for a hypothetical `durationSeconds` field and state where its validation belongs.

Exercise 2: Design a test matrix for numeric set edits. Include valid zero reps for an unlogged set, a positive decimal weight, null RPE, `NaN`, positive infinity, negative weight, fractional reps, and RPE 10.5. For each case, predict whether SQL should run and whether the database version should bump.

Exercise 3: Follow delete behavior through the schema. Starting with a workout id, identify which rows are removed by `ON DELETE CASCADE`. Explain why explicit child deletes could be redundant, and name a reason a transaction would still be useful if a future implementation performed multiple independent cleanup writes.

Exercise 4: Review `finishWorkout`. Propose a UI response for a false result caused by an already completed workout and a separate response for a thrown SQLite error. Keep navigation decisions in the screen and persistence decisions in the repository.

Exercise 5: Find the two time reads in the old `startRun` implementation. Explain how a single captured value improves returned-record consistency, while acknowledging that device clock changes can still affect wall-clock ordering.

Exercise 6: Sketch an integration test using `setDbForTesting`. Arrange schema, insert through `createWorkout`, mutate through `updateSet`, read through `getWorkout`, delete through `deleteWorkout`, and assert the final child counts. Identify which parts would be awkward in a pure unit test.

For each answer, include the observable evidence you would assert, the smallest fixture, and one limitation. Compare with [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md), then improve your explanation rather than copying it.

Expected-output drill: an existing id with `{actualReps: 8}` should produce `true`, one changed row, one notification, and a later read of 8. A missing id should produce `false` and no notification. Infinity should throw before SQLite. Code-review drill: concatenating an id into DELETE risks SQL alteration and quoting bugs; bumping before the write creates false cache invalidation on exceptions. Extension drill: propose a stable mutation error code, list tests and UI copy it would require, and explain why that is a follow-up beyond this bounded patch.

## Exercise 7: make `updateSet` honest in the UI

The three delete call sites now branch on the repository's boolean (fix pass): `true` closes, `false` shows "already removed" and lets the screen re-query. `updateSet` returns the same boolean and the screen still ignores it (`ActiveWorkoutScreen.tsx`: the weight, reps and RPE handlers). Wire it: on `false`, show the stale message and re-query instead of leaving the control showing a value the database refused. Then justify, in one paragraph, why the repository must *not* own the copy (the text, the alert, the navigation): it knows whether a row changed, it does not know what screen you are on or what the user was doing; a repository that calls `Alert` cannot be tested with the mutation-contract suite. Acceptance: a test in `repos-mutations.test.ts` style proves `updateSet` returns `false` for a stale id without notifying; a screen-level test (or a manual trace in your notebook) shows the message and the re-query.

