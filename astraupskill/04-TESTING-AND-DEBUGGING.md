# Testing and debugging

The tests form three layers: pure validation cases, repository seam checks for SQL parameters and zero-row notifications, and service mocks for the false-finish guard. A spy or fake proves repository contracts but cannot prove native SQLite `PRAGMA foreign_keys` or cascade behavior; an integration test must create, update, delete, and count real rows.Typecheck had a separate mock-typing failure that was corrected afterward, so its final result must be captured independently.

To debug a red test, first identify the layer. A pure validator failure means the policy or table is wrong. A repository test failure with correct helper results suggests mapping, parameter order, or `changes` handling. A service test failure suggests orchestration ignored a repository result or called a side effect too early. A cascade failure points to connection configuration (`PRAGMA foreign_keys`) or schema setup. This localization is faster than adding logs everywhere.

A useful manual check is a before/after state ledger. Start with one set `{actualReps: 5, actualWeightKg: 80, completedAt: null}`. Apply `{actualReps: 8, actualWeightKg: undefined}` and expect `{8, 80, null}`. Apply `{actualWeightKg: null}` and expect `{8, null, null}`. Attempt `{actualReps: 2.5}` and expect the original row. Delete the id and expect one deletion and no row. Repeating deletion should return false. These examples can become fixtures for a real SQLite test once the Expo runtime is installed.

The verified run used a locked `npm ci` of 544 packages; see VERIFICATION.md. Do not confuse a test runner starting with tests passing. The earlier shared dependency attempt reached Vitest but failed transform because the Expo base config was missing; that produced zero collected tests. Root’s successful locked install is the prerequisite for authoritative results. The evidence file should contain only the command output observed after that install.

The project exposes `npm test` for the existing Vitest suite and `npm run typecheck` for TypeScript. The pure tests cover units, plate math, one-rep-max calculations, progression, content, trial logic, and exports. They do not import React Native. That boundary is valuable: a deterministic test can prove validation rules without a device, while an integration test with an in-memory SQLite database would prove SQL behavior.

For this change, add repository tests through the existing `setDbForTesting` seam and a SQLite test database when the Expo runtime is available. Arrange a workout with one set, call `updateSet` with a valid patch, and assert that `getWorkout` contains the new value. Then call it with `NaN`, infinity, negative weight, negative reps, fractional reps, and RPE above 10; assert that it throws and the stored row remains unchanged. Delete an existing id and a missing id; assert `true` then `false`. Finish once and finish again; assert the second call is false and the original completion timestamp remains.

When a check fails, separate environment failures from product failures. “vitest is not recognized” means dependencies are absent, not that a test failed. A type error about `changes` indicates a package type mismatch and should be resolved from the installed Expo SQLite declaration. A failing assertion after a valid update points to row mapping or query selection. Log ids and affected counts, never whole user records by default.

Do not edit source while tests are running. Run the focused test first, then the full suite, then typecheck. If npm installation cannot finish, record the command and limitation honestly; do not convert an unavailable check into invented evidence. The prepared check file records the bounded command and environment limitation for review. Practice the diagnosis in [07-TRACE-LAB.md](07-TRACE-LAB.md).


The most valuable regression is often negative: stale updates assert `false` and no listener call; invalid values assert zero database calls; repeated completion asserts `advance` and `saveRunState` each run once. These assertions protect boundaries that a happy-path test cannot see.

## The commands that produce this evidence

There are exactly two checks in this project, both declared in `package.json`; neither starts a device or the Expo runtime, which is why the repository-level tests above are still described as proposed.

```bash
npm test        # vitest run
npm run typecheck  # tsc --noEmit
```

