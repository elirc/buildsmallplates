# Take-home: editable exercise entry notes with the same mutation contract

Time box: 3 to 4 hours. Work in this repository. The acceptance criteria are the specification.

## Brief

A set can carry a note (`note` is in the `updateSet` mapping at `src/db/repos.ts:439`), but an exercise entry cannot. Lifters want a note per exercise within a workout, such as "left shoulder tight, cut the last set", plus a way to reorder an entry within its workout.

Add two repository operations and wire them into the active workout screen:

1. `updateEntry(entryId, fields)` where `fields` is a partial of `{ note, restSeconds }`. `restSeconds` must be a finite, non-negative whole number of at most 3600; `note` is text of at most 500 characters and may be cleared with an explicit `null`.
2. `moveEntry(entryId, direction)` where `direction` is `'up'` or `'down'`, swapping the entry's `order_index` with its neighbour inside the same workout.

## Acceptance criteria

1. `updateEntry` follows the shape of `updateSet` exactly: a column mapping that is the only field-name-to-column translation, one pass that validates as it binds, `undefined` skipped, `null` bound through, `false` for an empty column list and `false` when `result.changes === 0`, and `bump()` only after a real change (`src/db/repos.ts:451` to `:467`).
2. The numeric policy lives in `src/core/setValidation.ts` alongside `assertValidSetNumber`, or in a sibling function in that file, not inline in the repository. It throws before any SQL runs.
3. `moveEntry` writes two rows and therefore runs inside `withTransactionSync`, the way `createWorkout` does at `src/db/repos.ts:409`. It returns `false` when the entry does not exist or is already at the end it is moving toward, and notifies once when it moves.
4. Every value reaching SQL is a bound parameter. No identifier or value is interpolated into a SQL string.
5. The screen branches on both booleans. A `false` from `updateEntry` shows an "already removed" style message and lets the list re-query, matching the existing handling at `src/screens/ActiveWorkoutScreen.tsx:388`. A `false` from `moveEntry` is not an error the user needs to see; say in your notes why the two are treated differently.
6. No regression: the existing 93 cases still pass and `tsc --noEmit` still exits zero.

## What to submit

- A branch or patch with the repository, validation, screen and test changes, plus any schema change needed for the entry note column, including its `PRAGMA user_version` bump in `src/db/database.ts` (the current version is written at line 114).
- New tests in `src/db/__tests__/repos-mutations.test.ts`, following the hoisted-mock pattern at lines 3 to 9 of that file. Run with `npm test`, which is `vitest run`; for a full-suite run matching the recorded verification, use `npx vitest run --maxWorkers=1 --testTimeout=30000`.
- `NOTES.md` at the project root, one page: the migration you wrote and what it does to an existing database, why the two booleans get different UI treatment, and what you left undone.

## Grading rubric

| Criterion | Strong submission | Weak submission |
|---|---|---|
| Contract fidelity | `updateEntry` is recognisably the same function as `updateSet`: allow-list, single pass, `false` before `bump()`, and the same undefined-versus-null distinction | An `Object.entries(fields)` loop that trusts the caller's keys, or a `bump()` that runs whether or not a row changed |
| Validation placement | The numeric rule throws from `src/core/setValidation.ts` before any SQL, with a test asserting `runSync` was never called, mirroring `src/db/__tests__/repos-mutations.test.ts:51` | Validation inline in the repository, or after the UPDATE, or expressed only as a TypeScript type so a runtime value slips through |
| Transaction use | `moveEntry`'s two writes are inside `withTransactionSync`, and `bump()` is called after the transaction, not inside it | Two bare `runSync` calls, so a failure between them leaves two entries sharing an `order_index` |
| Parameter binding | Every value bound; the SQL string contains only mapping-derived column names | An id or a note interpolated into the statement |
| Migration | The schema change is versioned, the `user_version` bump is present, and the notes say what happens to a database created before the change | A column added to the create-table block with no version bump, so existing installs never get it and fail on first write |
| Tests | Asserts the bound parameters, the return value and the listener count, plus the boundary cases: 3601 seconds, a negative, a fractional, an explicit null note, and a stale id | Asserts only the return value, so a dropped `bump()` or a wrong column name passes |
| Notes | Explains the different UI treatment of the two booleans and names what is still unproven by the mocked seam | Silence on either |

## Reviewer's notes

The first read is the shape of `updateEntry` next to `updateSet`. This repository has one mutation contract, and the value of a contract is that it is the same everywhere. A submission that invents a second convention, throwing where the sibling returns `false`, or returning the updated row where the sibling returns a boolean, has made the codebase worse even if the function itself is correct. The interesting judgement call is `note`: it is in `updateSet`'s `nonNumeric` exemption set at `src/db/repos.ts:450` and therefore has no length check at all today, so a candidate who adds a 500-character rule for the entry note should notice the inconsistency and say something about it in the notes rather than silently diverging.

Second is the transaction in `moveEntry`. Two rows must swap, and `withTransactionSync` at `src/db/repos.ts:409` is the pattern. Watch where `bump()` goes: inside the transaction callback it notifies subscribers about a write that may still roll back, which is exactly why every existing multi-statement writer calls it afterwards, as `addEntryToWorkout` does at `src/db/repos.ts:498` onward.

Third is the migration. `src/db/database.ts` reads `PRAGMA user_version` at line 25 and writes it at line 114 after the create block. A candidate who edits the create-table SQL and stops has written a change that works on a fresh install and breaks on every existing one, which is the single most common failure in this exercise and the thing the notes question exists to surface.

Fourth, criterion 5's asymmetry. A `false` from `updateEntry` means the entry is gone, which the user needs to know because their edit is lost. A `false` from `moveEntry` usually means "already at the top", which is not a failure worth a modal. A candidate who argues that the second should therefore not share a return type with the first, and proposes a small result union instead, is thinking about API design rather than pattern-matching, and should be credited for it as long as they keep the repository free of UI copy, which is the reason the existing screens own their messages.

Finally, the honesty question. The tests here mock the database entirely (`src/db/__tests__/repos-mutations.test.ts:9`), so a submission cannot prove the migration ran, cannot prove the swap left no duplicate `order_index`, and cannot prove anything about a real SQLite file. `astraupskill/VERIFICATION.md` already says this about the existing suite. Notes that repeat it about the new code are a signal; notes that claim the migration is verified are a stronger signal in the other direction.
