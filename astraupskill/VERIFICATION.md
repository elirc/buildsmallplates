# Verification and limits

## Recorded run (2026-09-12)

On Windows with Node 22.16.0, npm 10.9.2, Expo 57.0.7, React Native 0.86.0, TypeScript 6.0.3 and Vitest 4.1.10, after a locked `npm ci` (544 packages, exit 0):

```sh
npx vitest run --maxWorkers=1 --testTimeout=30000
npm run typecheck
```

Vitest passed **92 of 92** cases, 0 failed, 0 skipped, in 35.46 s; `tsc --noEmit` exited 0 in 88.64 s. One worker and a 30-second timeout were used because a seeded plate-math property test took 6.66 s in an earlier parallel run, beyond Vitest's 5-second default; no assertion was skipped. [evidence.json](evidence.json) records the commands and exit codes. Its `cwd`, `log`, and `rawTests` fields point to the staging folder on the machine that produced them; those logs are not in this repo.

## Status note (2026-10-06)

- A static count of the current test files gives **93** cases (81 `it` + 12 `it.each` rows). The extra case is most likely `repos-mutations.test.ts:83` ("ignores a field outside the mapping"), which pins the single-pass fix; the 93-case suite has no recorded run in this repo. Vitest was not run during this refresh (no `npm install`).
- The Node-only commands in [04-TESTING-AND-DEBUGGING.md](04-TESTING-AND-DEBUGGING.md) and Exercises 1–3 in [05-PRACTICE.md](05-PRACTICE.md) were run on Node 22.16.0 from a fresh clone and printed the outputs quoted there, including the validation lab (reference 12/12, starter 10/12).
- Exercises 6 and 7 add Vitest cases; their expected results were derived by reading the code and the existing harnesses, not by running them.

## What the evidence establishes

Numeric validation; `undefined` skipped and `null` bound; stale update and delete return `false` without notifying; a successful delete notifies once; one timestamp in `startRun`; unknown patch keys ignored; and `completeWorkout` advancing and saving a program run once across a repeated finish. The repository tests mock `getDb()`; the service tests mock the repository module **and** `advance`, so they prove orchestration, not progression math (the engine has its own 20 tests).

## What it does not establish

No native SQLite, device, emulator, UI, or release build was exercised. Foreign-key cascades, migration, file durability, and screen error handling are unverified. The app remains local-only: no accounts, sync, backup, or multi-device conflict handling. Completion, run-state, and milestone writes are separate statements, not one transaction.

The pre-change [repository](snapshots/repos-before.ts.txt) and [workout service](snapshots/workoutFlow-before.ts.txt) are kept as non-compiling text snapshots for `git diff --no-index` comparison.
