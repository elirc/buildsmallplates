# Interview preparation from Small Plates

Small Plates is an Expo and React Native lifting log: SQLite through `expo-sqlite` with synchronous calls, a repository module that owns every write, a pure progression engine, and screens that re-render from a version counter. The `astraupskill/` course walks the repository's mutation contract and the change it made. This folder turns the same project into interview material for a CRUD web-app role.

## The pitch

"I gave every mutation in the repository an observable contract. `updateSet` used to run the UPDATE and always notify subscribers, whether or not a row changed. Now it makes one pass over a column allow-list, validating each value as it binds it so the validated fields and the bound columns cannot drift apart (`src/db/repos.ts:451`), skips `undefined` while passing `null` through as a deliberate clear, returns `false` when `result.changes` is zero (`src/db/repos.ts:465`), and only calls `bump()` on a real change. `deleteSet`, `deleteEntry`, `deleteWorkout` and `finishWorkout` return the same boolean, and the screens branch on it: `src/screens/ActiveWorkoutScreen.tsx:388` shows an 'Already removed' alert instead of pretending the delete worked. `completeWorkout` uses the boolean as a precondition (`src/services/workoutFlow.ts:90`), so a repeated tap cannot advance the program twice. The suite has 93 Vitest cases; the last recorded run (92 cases, before the final regression test was added) passed with `tsc --noEmit` exiting zero."

## Which stack this maps to

The app is TypeScript, React 19 hooks and SQLite; there is no server and no HTTP. Chapter `astraupskill/08-WEB-TRANSLATION.md` exists precisely to bridge that, mapping the boolean contract onto `PATCH /sets/:id` with 400, 404, 409 and 200 on Express, Zod and Prisma, including the `updateMany` with a `finishedAt: null` predicate that makes the check and the write one statement. The answers here are framed that way: what the app does, then what the same decision is called on a Node or .NET service. Two facts to volunteer: the repository tests mock `runSync`, so they prove the JavaScript contract and not SQLite's foreign-key cascades or durability, and nothing has been run on a device or emulator. `astraupskill/VERIFICATION.md` states both.

## Two weeks

- Days 1-3: [01-INTERVIEW-QUESTIONS.md](01-INTERVIEW-QUESTIONS.md) with `src/db/repos.ts` open.
- Days 4-5: [02-STORIES-AND-RESUME.md](02-STORIES-AND-RESUME.md).
- Days 6-8: [03-CODE-READING-DRILL.md](03-CODE-READING-DRILL.md), cold and timed.
- Days 9-11: [04-TAKE-HOME.md](04-TAKE-HOME.md), graded with its own rubric.
- Days 12-13: [05-SYSTEM-DESIGN-FOLLOWUPS.md](05-SYSTEM-DESIGN-FOLLOWUPS.md) at a whiteboard.
- Every day: [06-FLASHCARDS.md](06-FLASHCARDS.md).

Run the suite with `npm test` from the project root, which is `vitest run`; the recorded verification used `npx vitest run --maxWorkers=1 --testTimeout=30000` because a seeded plate-math property test takes about seven seconds.
