# Testing and debugging

## Test inventory

`npm test` runs `vitest run` over 10 files. Counted from the source: 81 `it(...)` cases plus two `it.each` tables with 6 rows each = **93 cases**. (The last recorded run, on 2026-09-12, executed 92; one case appears to have been added afterwards — see [VERIFICATION.md](VERIFICATION.md).)

| File | Cases | Layer |
|---|---|---|
| `src/engine/__tests__/progression.test.ts` | 20 | pure engine, including a 60-session plate-achievability property |
| `src/core/__tests__/plateMath.test.ts` | 16 | pure, including seeded random-target properties |
| `src/core/__tests__/setValidation.test.ts` | 12 (two `it.each` tables) | pure validator |
| `src/content/__tests__/content.test.ts` | 9 | bundled program/exercise data integrity |
| `src/core/__tests__/oneRepMax.test.ts` | 9 | pure |
| `src/db/__tests__/repos-mutations.test.ts` | 8 | repository with a mocked `getDb()` |
| `src/core/__tests__/trial-export.test.ts` | 6 | pure |
| `src/core/__tests__/units.test.ts` | 5 | pure |
| `src/core/__tests__/warmup.test.ts` | 5 | pure |
| `src/services/__tests__/workoutFlow.test.ts` | 3 | service with mocked repos and mocked `advance` |

No test renders a screen or opens a real SQLite database.

## The two seams

**Repository seam** — `repos-mutations.test.ts:3-9` hoists a fake `db` whose `runSync` records `(sql, params)` and returns `{ changes: 1 }` by default, then `vi.mock('../database', …)` swaps it in. Tests set `runSync.mockReturnValue({ changes: 0, … })` to simulate a stale id and assert on `runSync.mock.calls[0][1]` — the exact bound values.

**Service seam** — `workoutFlow.test.ts:3-23` mocks the whole repos module and `advance`, then counts calls. It proves orchestration (what is called, how often, in which branch), not progression math — the engine tests do that.

What neither seam can prove: that SQLite cascades with `PRAGMA foreign_keys = ON`, that the schema migration runs, or that a screen shows the right alert. `database.ts` also exports `setDbForTesting` (`:18-20`) for a future real-database suite.

## Running without a full install

The pure modules with no imports — `setValidation.ts`, `plateMath.ts`, `oneRepMax.ts`, `units.ts`, `trial.ts`, `exportData.ts` — load directly in Node 22 with type stripping:

```sh
node --experimental-strip-types --no-warnings -e "import('./src/core/setValidation.ts').then(m => { for (const v of [8, 8.5, NaN]) { try { m.assertValidSetNumber('actualReps', v); console.log(v, 'ok'); } catch (e) { console.log(v, e.message); } } })"
```

prints `8 ok`, `8.5 actualReps must be non-negative whole`, `NaN actualReps must be a finite number`. Anything that imports another module (`warmup.ts`, `repos.ts`, the engine) needs Vitest, because the imports are extensionless and include type-only names.

The [extended-course validation lab](extended-course/03-validation-laboratory.md) builds on the same idea with a generated broken copy of the validator.

## Debugging by layer

| Red test in… | First suspect |
|---|---|
| `setValidation.test.ts` | the policy in `setValidation.ts:4-10` |
| `repos-mutations.test.ts` with correct validator | mapping, bound-value order, or the `changes` branch in `updateSet` |
| `workoutFlow.test.ts` | a side effect moved above the `finishWorkout` guard |
| `content.test.ts` | a program slot referencing a renamed exercise id |
| `plateMath` / `progression` property test timing out | the seeded property tests are slow; the recorded run used `--maxWorkers=1 --testTimeout=30000` |

Two practical notes from the recorded runs: "vitest is not recognized" means dependencies are not installed, not that a test failed; and a test that subscribes with `subscribeDb` must call the returned unsubscribe, or its listener counts calls from later tests.

## A manual ledger for a real database

When a real SQLite test exists, these are the fixtures: start with one set `{ actualReps: 5, actualWeightKg: 80, completedAt: null }`; apply `{ actualReps: 8, actualWeightKg: undefined }` → `{8, 80, null}`; apply `{ actualWeightKg: null }` → `{8, null, null}`; attempt `{ actualReps: 2.5 }` → unchanged; delete the parent workout → zero `set_entries` rows; delete again → `false`.
