# Practice exercises

Run everything from the repo root. Exercises 1–3 need only Node 22 (no `npm install`). Exercises 4–7 need `npm install` for `npm run typecheck` and Vitest. Write your prediction before you run anything. Answers: [06-SOLUTIONS-AND-REVIEW.md](06-SOLUTIONS-AND-REVIEW.md).

---

## Exercise 1 — Predict the validator (easy)

**Goal.** Know the exact numeric policy the repository enforces.

Read `src/core/setValidation.ts`. For each of these, predict "ok" or the error message: `actualReps` 0, 8, 8.5, -1, `NaN`; `actualWeightKg` 82.5, `Infinity`, -0.5; `rpe` 0, 10, 10.5.

*Hints:* there are three guards, checked in order; the integer rule applies to one field only.

**Check.** Run:

```sh
node --experimental-strip-types --no-warnings -e "import('./src/core/setValidation.ts').then(m => { const cases = [['actualReps',0],['actualReps',8],['actualReps',8.5],['actualReps',-1],['actualReps',NaN],['actualWeightKg',82.5],['actualWeightKg',Infinity],['actualWeightKg',-0.5],['rpe',0],['rpe',10],['rpe',10.5]]; for (const [f, v] of cases) { try { m.assertValidSetNumber(f, v); console.log(f, v, 'ok'); } catch (e) { console.log(f, v, '->', e.message); } } })"
```

Every line must match your prediction. Then find which of your rows `src/core/__tests__/setValidation.test.ts` does **not** cover.

---

## Exercise 2 — Repair a broken validator in the lab (easy)

**Goal.** See how a missing guard hides behind guards that still work.

Follow [extended-course/03-validation-laboratory.md](extended-course/03-validation-laboratory.md): generate the lab into a fresh temp folder, run the reference and the starter, then restore the missing guard **in the generated starter only**.

*Hints:* before running, predict which two of the twelve cases the starter fails and why negative infinity is still rejected.

**Check.** Reference prints `{"cases":12,"passed":12,"failed":0}`; the unrepaired starter prints `{"cases":12,"passed":10,"failed":2}` with `FAIL infinite weight` and `FAIL nan weight`; your repaired starter prints `"passed":12`. `git status` shows no change under `src/`.

---

## Exercise 3 — Plate math by hand (easy)

**Goal.** Understand the rounding every progression target goes through.

Using `DEFAULT_GYM_KG` in `src/core/plateMath.ts:31-58` (20 kg bar; pairs of 25, 20, 15, 10, 5, 2.5, 1.25), predict:

1. `plateBreakdown(102.5, gym).perSide`
2. `roundToAchievable(61, gym)` and `roundToAchievable(61.25, gym)`
3. With the 1.25 kg plates removed: `roundToAchievable(61.25, noMicro)` and `roundToAchievable(102.5, noMicro, 'down')`

*Hints:* read the comment above `roundToAchievable` about ties; per-side load is `(total − bar) / 2`.

**Check.**

```sh
node --experimental-strip-types --no-warnings -e "import('./src/core/plateMath.ts').then(({ plateBreakdown, roundToAchievable, DEFAULT_GYM_KG: g }) => { const noMicro = { ...g, plates: g.plates.filter(p => p.weightKg >= 2.5) }; console.log(JSON.stringify(plateBreakdown(102.5, g).perSide), roundToAchievable(61, g), roundToAchievable(61.25, g), roundToAchievable(61.25, noMicro), roundToAchievable(102.5, noMicro, 'down')); })"
```

prints `[25,15,1.25] 60 60 60 100`. Explain the second `60` in one sentence.

---

## Exercise 4 — Use `deleteEntry`'s answer (medium)

**Goal.** Finish wiring the boolean contract into the UI.

`deleteEntry` returns `false` when the entry is already gone, but its only caller ignores that (`src/screens/ActiveWorkoutScreen.tsx:156`). The three `deleteWorkout` call sites and the `deleteSet` call site (`:388-389`) already show an "Already removed" alert. Make the "Remove exercise?" confirmation do the same.

*Hints:* copy the shape at `:388-389`; keep the alert text in the screen, not the repository.

**Check.** `grep -n "deleteEntry(" src/screens/ActiveWorkoutScreen.tsx` shows the call inside an `if (!deleteEntry(entry.id))` (or equivalent), and `npm run typecheck` exits 0.

---

## Exercise 5 — Don't record a PR for a set that wasn't saved (medium)

**Goal.** Find a side effect that ignores the repository's answer.

Read `completeSet` in `ActiveWorkoutScreen.tsx:63-79`. It calls `updateSet(set.id, { completedAt: Date.now() })` and then, regardless of the result, calls `recordSetPRs` and starts the rest timer. Change it so a `false` result skips the PR detection and the rest timer and tells the user the set is gone.

Then answer in writing: `uncompleteSet` (`:81-83`) clears `completedAt` but leaves any PR that completing the set recorded. Is that a bug? What would you need to store to undo it?

*Hints:* the PR state is a JSON blob per exercise (`getPRState`/`savePRState`, `repos.ts:572-586`) with no history of which set produced it.

**Check.** In your change, `recordSetPRs` and `startRest` are reachable only on the `true` branch (read the diff), and `npm run typecheck` exits 0.

---

## Exercise 6 — Put the finish condition into the SQL (medium-hard)

**Goal.** Make `finishWorkout` decide with the database, test-first.

Today it reads the row, checks `is_completed` in JavaScript, then updates by id and ignores `changes` (`repos.ts:521-532`).

1. In `src/db/__tests__/repos-mutations.test.ts`, add `finishWorkout` to the import on line 11 and add:

   ```ts
   it('finishWorkout returns false when the conditional update changes nothing', () => {
     db.getFirstSync.mockReturnValue({ id: 'w1', started_at: 0, is_completed: 0 });
     runSync.mockReturnValue({ changes: 0, sql: '', params: [] });
     const listener = vi.fn();
     const unsubscribe = subscribeDb(listener);
     expect(finishWorkout('w1')).toBe(false);
     expect(runSync.mock.calls[0][0]).toContain('is_completed = 0');
     expect(listener).not.toHaveBeenCalled();
     unsubscribe();
   });
   ```

2. Run it and watch it fail. Then change the `UPDATE` to include `AND is_completed = 0` and return `false` without bumping when `changes === 0`. Keep the early read — it supplies `started_at` for the duration.

*Hints:* the hoisted `db.getFirstSync` is already a `vi.fn()` (`repos-mutations.test.ts:6`).

**Check.** `npx vitest run src/db/__tests__/repos-mutations.test.ts` — the new case fails before your change and all 9 pass after; `npm test` stays green.

---

## Exercise 7 — The interrupted finish (hard)

**Goal.** Pin down, with a test, the gap between "workout completed" and "program advanced", then design a fix.

1. Add to `src/services/__tests__/workoutFlow.test.ts`:

   ```ts
   it('a failed run save after completion is not retried by a second finish', () => {
     const programWorkout = { ...workout, programId: 'slp', programDayId: 'day-a' };
     getActiveRun.mockReturnValue({ id: 'run-1', programId: 'slp', state: {}, isActive: true });
     finishWorkout.mockReturnValueOnce(true).mockReturnValueOnce(false);
     saveRunState.mockImplementationOnce(() => { throw new Error('disk full'); });

     expect(() => completeWorkout(programWorkout)).toThrow('disk full');
     expect(completeWorkout(programWorkout)).toEqual({ progressionEvents: [], milestones: [] });
     expect(advance).toHaveBeenCalledTimes(1);
     expect(saveRunState).toHaveBeenCalledTimes(1);
   });
   ```

   This is a **characterization** test: it passes today and documents that the progression for that session is lost.

2. In writing, compare two fixes: (a) a repository function that runs the completion update and the run-state update inside one `withTransactionSync`; (b) a durable "progression applied" marker on the workout row that a later Finish or app start can reconcile. For each, say what the characterization test should assert afterwards.

*Hints:* `PROGRAM_MAP['slp']` exists, so the program branch runs; `advance` is mocked to return `{ state: { advanced: true }, … }` (`workoutFlow.test.ts:10`). Read [extended-course/02-completion-gap.md](extended-course/02-completion-gap.md) before step 2.

**Check.** `npx vitest run src/services/__tests__/workoutFlow.test.ts` reports 4 passing tests. Your written comparison covers the points in the Exercise 7 rubric in 06.
