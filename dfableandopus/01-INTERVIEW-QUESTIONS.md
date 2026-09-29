# Interview questions on Small Plates

23 questions with model answers. Paths are relative to the project root. Where a question is about a server, the app's own behavior comes first and the translation second.

## Screening

**S1 (junior). What is the data model?**
SQLite, created in `src/db/database.ts`. A workout owns exercise entries, and an entry owns set entries; both child links are declared `ON DELETE CASCADE` (`src/db/database.ts:69` and `:79`), and foreign keys are switched on explicitly with `PRAGMA foreign_keys = ON` at line 11, because SQLite does not enforce them by default. Schema versioning uses `PRAGMA user_version`, read at line 25 and written at line 114 after the migration block. Around that sit settings, gyms, program runs, per-exercise PR state and milestones.

**S2 (junior). Where does business logic live, and what does the UI own?**
The repository, `src/db/repos.ts`, owns every write and decides which columns may change. The screens own keyboard state, haptics and presentation, and react to the result. The clearest example of the split is the delete flow: the repository returns a boolean and the screen decides what to say about it, at `src/screens/ActiveWorkoutScreen.tsx:388`.

**S3 (junior). How does the UI know something changed?**
A version counter plus subscribers. `src/db/repos.ts:26` defines `bump()`, which increments `version` and calls every listener; `subscribeDb` at line 21 registers one and returns the unsubscribe function. `src/state/hooks.ts:9` wires that into React with `useSyncExternalStore(subscribeDb, dbVersion)`, and `useDbQuery` at line 12 re-runs its query whenever the version changes. There is no query cache and no per-table invalidation: any write re-runs every mounted query.

**S4 (junior). Which fields can a set update touch, and how is that enforced?**
An explicit allow-list. `updateSet` at `src/db/repos.ts:433` accepts a `Partial<Pick<SetRecord, ...>>` of seven fields, and the `mapping` object at line 439 is the only place a TypeScript field name becomes a SQL column. The loop at line 451 walks the mapping, not the incoming object, so a key that is not in the mapping is neither bound nor validated. The regression for that is the test at `src/db/__tests__/repos-mutations.test.ts:83`, which passes a `nickname` field and asserts the SQL contains `actual_reps = ?` and not `nickname`.

**S5 (junior). How is SQL injection avoided?**
Every value is a bound parameter. The statement is assembled from `cols`, which only ever contains strings taken from the mapping's values, and the values go into `vals` and are passed to `runSync` separately (`src/db/repos.ts:464`). No user-supplied text ever enters the SQL string.

**S6 (mid). What is the difference between an absent field and a null one?**
It is the core of the patch contract. `undefined` means "leave this column alone" and is skipped at `src/db/repos.ts:454`; `null` means "clear this column" and is bound through. That is why the test at `src/db/__tests__/repos-mutations.test.ts:25` asserts the bound parameters are exactly `[null, 's1']` for `{ actualWeightKg: null }`, while line 22 asserts `[8, 's1']` for `{ actualReps: 8, actualWeightKg: undefined }`.

**S7 (mid). What does a mutation return, and why?**
A boolean derived from the affected row count. `src/db/repos.ts:465` returns `false` when `result.changes === 0`, before `bump()`. The information is "did anything actually change", which is what the caller needs to decide whether to notify subscribers and what to tell the user. Four functions share the contract: `updateSet`, `deleteSet` (`:484`), `deleteEntry` (`:514`) and `deleteWorkout` (`:534`), and `finishWorkout` (`:521`) has the same shape from a different check.

## Deep dive

**D1 (mid). Describe the change the course works through.**
`updateSet` used to run the UPDATE and always call `bump()`. Three problems: an update against a stale id notified every subscriber for nothing, an invalid number like 2.5 reps reached SQL and corrupted every derived metric computed from it, and the caller could not tell success from a no-op. The rewritten function validates as it binds in one pass (`src/db/repos.ts:451`), returns `false` for an empty column list at line 462 and for `changes === 0` at line 465, and calls `bump()` only on a real change. The exact pre-change file is preserved as `astraupskill/snapshots/repos-before.ts.txt`.

**D2 (mid). Why is validation in the same loop as binding rather than a second pass?**
Because two loops can drift. An earlier version had a binding loop over the mapping and a separate validation loop over `Object.entries(fields)`, so the set of validated fields and the set of bound columns were maintained independently. The visible symptom was that a field outside the mapping, which is never written, was still run through the numeric check and could throw "must be a number" for a column that does not exist. One pass over the mapping makes the two lists the same list by construction, which is what the comment at `src/db/repos.ts:448` says and what the test at `src/db/__tests__/repos-mutations.test.ts:83` pins.

**D3 (mid). Four fields skip the numeric validation. Which, and why?**
`note`, `kind`, `isFailure` and `completedAt`, collected in the `nonNumeric` set at `src/db/repos.ts:450`. The first two are text and an enum; `isFailure` is a boolean, converted to SQLite's integer representation at line 460 because SQLite has no boolean type. `completedAt` is the interesting one: it is a number, a millisecond timestamp, but it is deliberately exempt from the set-number policy, because `assertValidSetNumber` is about values that would corrupt derived workout metrics, and a timestamp is not one of them. `astraupskill/03-WORKED-CHANGE.md` calls that out explicitly so nobody assumes exemption means non-numeric.

**D4 (mid). What exactly does `assertValidSetNumber` refuse?**
`src/core/setValidation.ts:4`. Non-finite values first, which catches `NaN` and both infinities. Then negatives, and non-integers specifically for `actualReps`, so 2.5 reps throws while 2.5 kg is fine. Then an upper bound on `rpe` only, refusing above 10 at line 9. It throws rather than returning a result, and it runs before any SQL, so the test at `src/db/__tests__/repos-mutations.test.ts:51` can assert both `runSync` and the listener were never called.

**D5 (mid). Why does the repository not do the alerting itself?**
Because the repository must not own the user-facing copy or the navigation. It returns a fact, "no row changed", and the screen decides. `src/screens/ActiveWorkoutScreen.tsx:388` branches on `deleteSet` and shows "Already removed", then calls `onClose()` either way, because the set is gone in both cases. The same pattern appears at `ActiveWorkoutScreen.tsx:102` and `:262` and at `src/screens/WorkoutDetailScreen.tsx:90` for `deleteWorkout`. Before that change, the screens ignored the return value and a deleted-elsewhere row produced a silent no-op that looked like success.

**D6 (mid). Walk `completeWorkout` and say what the boolean protects.**
`src/services/workoutFlow.ts:89`. The first statement is `if (!finishWorkout(workout.id, note)) return { progressionEvents: [], milestones: [] };`. `finishWorkout` at `src/db/repos.ts:521` reads the workout and returns `false` when it is missing or already completed, on the guard `if (!w || w.is_completed === 1) return false;` at `src/db/repos.ts:525`, so the guard means a second tap cannot reach `advance`, `saveRunState` or the milestone evaluation. Without it, a retried completion would run the pure progression engine again against an already-advanced run state and save it, double-advancing the program. The test at `src/services/__tests__/workoutFlow.test.ts:56` asserts the advance and save happen once even if completion is retried.

**D7 (mid). What breaks if you delete line 465 of `repos.ts`?**
Line 465 is `if (result.changes === 0) return false;`. Removing it makes `updateSet` always return `true` and always `bump()`. Every mounted `useDbQuery` re-runs on a write that changed nothing, and the screens' "already removed" branches become unreachable, so a set deleted on another screen appears to edit successfully. Two tests fail immediately: `src/db/__tests__/repos-mutations.test.ts:34` asserts a stale update returns `false` and the listener is not called.

**D8 (mid). `finishWorkout` reads then writes. Is that a race?**
It is, and the honest answer names the scope. `src/db/repos.ts:521` does a `SELECT` for the workout, checks `is_completed`, then runs an `UPDATE` without repeating that predicate. Between the two statements another writer could complete the workout. In this app the risk is near zero, because `expo-sqlite`'s synchronous API runs on one JavaScript thread and there is a single local user. On a server the same shape is a real bug, and the fix is the one `astraupskill/08-WEB-TRANSLATION.md` shows: put the predicate inside the write, `updateMany({ where: { id, workout: { finishedAt: null } } })`, and use the affected count as the answer.

**D9 (mid). How would this contract look as an HTTP API?**
`astraupskill/08-WEB-TRANSLATION.md` maps it. A throw from `assertValidSetNumber` becomes a 400 from a Zod schema before any query. `changes === 1` becomes 200 with the updated row. `changes === 0` becomes 404, and the client shows the same "already removed" message the screen shows today. The completed-workout guard becomes a 409. The important line is the `updateMany` with a `finishedAt: null` predicate: two clients racing to edit a set on a workout being completed get one 200 and one 409, never a stale write, because the check and the write are one statement.

**D10 (mid). Where are transactions used, and where are they not?**
`withTransactionSync` wraps multi-statement writes: `setActiveGym` (`src/db/repos.ts:137`), `startRun` (`:194`), `createWorkout` (`:409`) and `addEntryToWorkout` (`:498`), each of which inserts or updates several rows that must land together. Single-statement mutations such as `updateSet` and `deleteSet` do not need one, because one statement is already atomic. Note what the transaction does not cover: `bump()` is called after the transaction commits, which is correct, since notifying subscribers about a write that then rolled back would be worse.

**D11 (mid). What is the honest limit of the test suite?**
The repository tests mock the database seam: `src/db/__tests__/repos-mutations.test.ts:3` builds `runSync` and `withTransactionSync` inside `vi.hoisted` and line 9 mocks `../database` to return them. So the assertions are about which SQL was issued, which parameters were bound, what was returned and how many times listeners fired. They cannot prove the `ON DELETE CASCADE` at `src/db/database.ts:69` actually removes children, nor filesystem durability, nor any native module behavior. `astraupskill/VERIFICATION.md` states this and says a disposable native database is the way to cover cascades and restart persistence. Nothing has been run on a device, an emulator or a browser.

## Behavioral

**B1. Tell me about a change that made failures visible.**
Situation: Small Plates' repository wrote to SQLite and always notified subscribers, so a caller could not tell a real change from a no-op and an invalid number reached the database. Task: give every mutation a contract callers could act on. Action: I made `updateSet` validate as it binds over a column allow-list, skip `undefined` while passing `null` through, and return `false` both for an empty column list and for a zero affected-row count (`src/db/repos.ts:462` and `:465`), with `bump()` only on a real change. I gave `deleteSet`, `deleteEntry`, `deleteWorkout` and `finishWorkout` the same boolean, then changed the four call sites to branch on it rather than ignore it. Result: 93 Vitest cases pass with `tsc --noEmit` at exit zero, and a set removed on another screen now produces an explicit "Already removed" message instead of a silent no-op that looked like success.

**B2. Describe a bug you found in your own first fix.**
Situation: the first version of `updateSet` had two loops, one binding columns from a mapping and one validating over the caller's object. Task: decide whether that was acceptable. Action: I noticed the two loops maintained independent lists, so a field outside the mapping was never written but was still run through the numeric check and could throw "must be a number" for a column that does not exist. I collapsed them into a single pass over the mapping, so the validated fields and the bound columns are the same list by construction, and wrote the reason into the code at `src/db/repos.ts:448`. Result: a regression test at `src/db/__tests__/repos-mutations.test.ts:83` passes an unknown `nickname` field and asserts it is neither validated nor present in the SQL, and the suite went from 92 to 93 cases.

**B3. Tell me about protecting an operation from being run twice.**
Situation: finishing a workout advances the program, saves run state and records milestones, and a user can tap the button twice. Task: make a repeated completion harmless. Action: I made `finishWorkout` return `false` when the workout is missing or already completed, and made that the first statement of `completeWorkout` at `src/services/workoutFlow.ts:90`, returning an empty outcome. The durable check, not the UI, is what decides; disabling the button would have been a screen-level guess. Result: the test at `src/services/__tests__/workoutFlow.test.ts:56` asserts the program advance and the run-state save happen once even when completion is retried, and `:39` covers the case where finish finds no mutable row at all.

**B4. When did you write down a limit rather than smooth over it?**
Situation: the repository suite is fast and green because it mocks the database. Task: decide what to claim. Action: I recorded in `astraupskill/VERIFICATION.md` that a mocked `runSync` establishes the JavaScript contract and cannot prove SQLite cascades, filesystem durability or native module behavior, and that no Android, iOS, emulator or browser run is claimed. I also recorded why the run uses one worker and a 30-second timeout, which is that a seeded plate-math property test takes about seven seconds and exceeds Vitest's default limit, rather than quietly skipping it. Result: the record says exactly which checks were run, with their exit codes and elapsed times, and names using a disposable native database as the next step.

## Follow-ups an interviewer asks next

**F1. Every write re-runs every query. When does that stop working?**
`bump()` at `src/db/repos.ts:26` calls every listener, and `useDbQuery` re-runs its query whenever the version moves, so editing one set re-queries the workout list, the history screen and anything else mounted. On a local SQLite database with a few hundred rows that is cheap and the simplicity is worth it. It breaks when a query gets expensive or the data gets large, and the graded fix is per-table or per-key invalidation, which is what a query cache such as TanStack Query gives you, at the cost of having to declare what each mutation invalidates and getting it wrong sometimes.

**F2. The screens call the repository directly. Would you keep that?**
For deletes, yes, because there is no logic to put in between. For anything that composes, no: `completeWorkout` at `src/services/workoutFlow.ts:89` exists precisely because finishing touches the repository, the progression engine and milestones, and that orchestration does not belong in a screen. The rule I would state is that a screen may call a repository function that is a single write, and must call a service when two writes have to agree.

**F3. `updateSet` returns `false` for an empty patch. Should that be an error?**
`src/db/repos.ts:462` returns `false` when no columns were selected, which is the same signal as "no row matched". Those are different situations: one is a caller bug, the other is a stale id. In the app it does not matter, because the screens send a field. On the HTTP version it does, and `astraupskill/08-WEB-TRANSLATION.md` splits them correctly: the Zod schema refines that at least one field is present and answers 400, leaving 404 to mean only a missing row.

**F4. Would you move validation into the type system?**
Partly. The `Partial<Pick<...>>` signature at `src/db/repos.ts:433` already stops a nonexistent field at compile time for TypeScript callers, which is why the `nickname` test has to cast through `unknown` to get past it. What types cannot express here is the runtime policy: finite, non-negative, whole reps, rpe at most 10. Branded types could carry some of it, at the cost of every construction site needing a smart constructor. For a value arriving from a text input, a runtime check at the boundary is the right place, and that is what `assertValidSetNumber` is.

**F5. What is the first thing you would do to make this a real backend?**
Write the four supertest cases from the exercise at the end of `astraupskill/08-WEB-TRANSLATION.md`, 400, 404, 409 and 200, against the `PATCH /sets/:id` handler, and then add ownership, which the app does not have at all because there is exactly one local user. Every query in `src/db/repos.ts` would need a user predicate, and the place that would bite is `exerciseHistory` (`src/db/repos.ts:549`), which today joins across every workout in the database.

**F6. What is the riskiest untested assumption?**
The cascade. `deleteWorkout` at `src/db/repos.ts:534` is one `DELETE FROM workouts`, and the entries and sets disappear only because of `ON DELETE CASCADE` at `src/db/database.ts:69` and `:79` combined with `PRAGMA foreign_keys = ON` at line 11. If that pragma were ever missed on a connection, deleting a workout would silently orphan its rows and the mocked tests would not notice, because they never run real SQLite. That is the first thing I would cover with a disposable native database.
