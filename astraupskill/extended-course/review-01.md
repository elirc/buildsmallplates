# Review: edits, invalidation, and interrupted completion

## SP-01.1: Patch matrix

An absent property and a present undefined property are omitted from the SQL assignment list. Null is bound as an explicit clearing value. Zero is processed as a number rather than omitted through truthiness. A nonnumeric, non-null repetition value throws before SQL execution. In the mixed valid-note and invalid-repetition case, no partial note write occurs because the mapping loop finishes before the single SQL statement is executed.

Full credit requires a separate entry for each case and a distinction between no SQL call and a call returning zero changes. Those outcomes can both return false in some paths but represent different causes. A form-design answer should preserve clearing intent without converting every untouched input into null.

## SP-01.2: Notification contract

A deletion that affects zero rows returns false and produces no version increment or listener callback. Executing a SQL statement is not itself the notification criterion used by the helper. Capture the version before the call and assert an unchanged value afterward. Keep the unsubscribe callback and invoke it during cleanup so later writes cannot pollute this test's callback count.

For a real deletion, expect a one-step version increase and one callback for the registered listener. That assertion tests repository invalidation behavior. It does not prove that every React screen rendered once, because subscription updates, query evaluation, and rendering have their own behavior. Reviewers should reject an answer that stretches a callback count into a native UI performance claim.

## SP-01.3: Query identity

The workout identifier needs to appear among the explicit dependencies when the query closes over it and the screen can change that identifier without a database write. A dependency change can then invalidate the memoized query even if the repository version remains unchanged. Before reporting an actual defect, inspect the screen's `useDbQuery` call and navigation lifecycle. Remounting or correctly supplied dependencies may already satisfy the requirement.

The exercise is about the hook contract, not a mandate to replace the state layer. A focused test or review can expose a missing dependency without adding a global cache. Strong answers explain the smallest evidence needed to decide whether the scenario occurs.

## SP-02.1: Set projection

The warmup is excluded even if completed. The unfinished working set is excluded. The entry without a slot identifier is excluded before its sets are projected. The completed working set in a slotted entry contributes, and null actual repetitions become zero. Null weight similarly becomes zero, while null RPE becomes undefined. The projected result therefore does not retain a distinction between absent actual repetitions and an explicitly recorded numeric zero.

A correct answer does not decide what the progression engine does with that zero without reading its rules. The orchestration trace establishes the input. The engine lesson must establish the resulting state. Keeping those two steps separate prevents accidental invention of progression behavior.

## SP-02.2: Interrupted finish

Completion can remain saved when the later run-state write throws. On the second invocation, `finishWorkout` sees a completed row and returns false, causing the orchestration to return empty events and milestones. Removing the early return can replay successfully applied progression on ordinary duplicate attempts, so it is not a safe general fix.

A proposed durable marker should identify the workout and target run, distinguish pending from applied progression, and allow retries to converge without applying twice. A proposed transaction should actually encompass the relevant database writes and define notification timing. Merely wrapping a pure engine call does not roll back an earlier completion write. Full credit requires a failure schedule for the proposed repair as well as its happy path.

## SP-02.3: Run ownership

The visible compatibility check compares the active run's program identifier with the workout's program identifier. It does not prove that the active run is the same run instance that originally produced the workout. A stronger design would persist or otherwise establish the intended run identity, then define what happens when that run is stopped, replaced, or no longer available.

Do not silently redirect old session results into a new run merely because the program definitions match. Conversely, do not declare all such behavior wrong without a product policy. The exercise asks you to make ownership explicit. A reviewable proposal includes a late-completion scenario and a rule for which state, if any, may advance.

## Readiness rubric

You are ready for the next installment when you can trace a patch without confusing omission and clearing, trace a notification without treating it as durable synchronization, and explain an interrupted completion without assuming synchronous calls form a transaction. Submit the patch table and completion timeline together. Each should separate actual source behavior from a proposed improvement and name the evidence that a native database experiment would still need to supply.
