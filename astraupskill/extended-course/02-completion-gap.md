# Completion and the progression gap

## One button can mean several writes

Read [workoutFlow.ts](../../src/services/workoutFlow.ts) and the `finishWorkout` implementation in [repos.ts](../../src/db/repos.ts). A user sees one Finish action. The code first marks the workout completed, then may advance a program run, then evaluates milestones. The early completion guard prevents ordinary repeated completion from replaying the later work. It does not make all those writes a single atomic operation.

This lesson assumes the patch and notification model from the previous chapter. Add one distinction: synchronous functions can still perform several separately durable operations. The absence of `await` does not turn a sequence of database calls into a transaction. It can simplify interleaving within one JavaScript execution, but process termination or a thrown storage error can still interrupt the sequence after an earlier write succeeded.

Begin by writing two desired properties. First, pressing Finish twice should not advance the program twice. Second, a completed program workout should eventually have its intended progression recorded. These are related but not identical. A guard that prevents all later work once completion is recorded helps the first property while making the second harder to recover after a partial failure. Good design must describe both repetition and repair.

## The repository's completion decision

`finishWorkout` captures the current time, loads the workout row, and returns false if it is missing or already completed. Otherwise it updates completion, finish time, duration, and note, then bumps the database version and returns true. Duration is rounded from elapsed milliseconds to seconds and clamped at zero. The function's read-before-write guard is useful for the app's current synchronous repository flow, but it is not the same as a conditional SQL update that includes incomplete state in its predicate.

This distinction matters if you propose multiple writers or cross-process access later. The update predicate uses the identifier. The code does not inspect the returned affected-row count in this function. A future concurrency design should revisit that decision instead of citing the earlier read as a universal database claim. For this chapter, do not invent a second process in the deployed application. State the limitation as a boundary of the implementation and a condition under which a new requirement would need stronger coordination.

The caller returns empty progression events and milestones when `finishWorkout` returns false. That is a deliberate short circuit. It prevents the obvious sequential duplicate completion from replaying the rest of the orchestration. It also means that a test for false completion should assert absence of subsequent progression and milestone writes, not merely an empty returned array.

## Building the progression input

After successful completion, the service loads the active run. It only attempts program progression when the workout has a program identifier and day identifier, a run exists, and the run's program matches the workout's program. It then looks up the program definition. These conditions identify a compatibility check, not an explicit binding to the exact historical run that originally created the workout.

The service builds a session result from the workout object passed into the function. Entries without slot identifiers are excluded. Within included entries, only completed non-warmup sets contribute. Missing actual weight or repetitions are converted to zero for that result; nullable RPE becomes undefined. This is a transformation with domain consequences. A test should show which sets reach the engine rather than relying on a broad assertion that progression was called.

Imagine a workout entry containing one warmup, one completed working set, and one unfinished working set. The session result contains only the completed non-warmup set. Now imagine a completed set with null actual repetitions. The engine receives zero, not null. Whether that should represent failure, missing data, or a deliberate zero-repetition attempt belongs to the progression rules and user interface contract. This orchestration does not preserve every distinction from the database object.

Because the passed workout object supplies the entries, freshness matters. The service does not reload the entire workout after marking it complete. A caller that passes a stale snapshot can cause the engine to receive stale set results even if the database contains newer edits. That is a source-level observation about data flow. A concrete defect claim requires examining the screen's query and event-handler timing, rather than assuming every invocation is stale.

## Worked incident: completion succeeds, progression fails

Start with an incomplete program workout and a matching active run. The user finishes. The repository updates the workout and sends a notification. The service computes a progression outcome, but saving the run state throws a storage error. The operation does not reach its normal returned result. The workout can nevertheless remain completed because the previous completion write was not part of a surrounding transaction encompassing the run update.

The user tries again. The completion guard now returns false, so the service returns empty events and milestones without retrying progression. This schedule explains why "retry the same button" is not necessarily a repair strategy. It does not mean the application must remove the duplicate guard. Removing it without another identity mechanism could replay progression after successful earlier attempts. The design problem is how to represent and recover incomplete consequences while preserving one-time logical application.

One proposed repair is a transaction encompassing completion and program-state persistence, provided all necessary operations can share the same database connection and transaction boundary. Another is a durable completion event with a separately recorded applied marker. A third is a reconciliation mechanism that derives unapplied session results from persistent state. Each proposal must define exactly which run receives the result and how duplicate application is prevented. These are exercise designs, not implemented features.

Milestones add another boundary. After progression handling, the service counts completed workouts and checks thresholds. Recording one milestone may succeed before recording another fails. A recovery design should not assume a single boolean completion field fully describes every derived consequence. It can be helpful to divide core state from derived, recomputable state, but that classification must be explicit and tested rather than used to dismiss missing user-visible achievements.

## Time and notification in the incident

The completion timestamp comes from the repository's clock capture, while milestone timestamps are captured during milestone recording. They need not be identical. That is normal if they describe different events. A test that expects all clocks to match without a domain requirement is brittle. Conversely, a duration test should deliberately control the clock so that rounding and negative elapsed time are understandable.

The first completion write also increments the version before later work finishes. A subscriber can learn that database state changed even if the orchestration subsequently throws. The notification is not a transaction-committed signal for the whole Finish action. It represents the repository write that produced it. This is a practical reason to examine what the interface displays after a partial failure and whether its error message accurately describes persisted state.

Avoid reassuring copy such as "Nothing was saved; try again" unless the operation actually guarantees that outcome. In the incident above, completion was saved. A more accurate recovery interface might state that the workout is recorded but program updates need attention. Such a product change requires implementation and evidence; the lesson merely establishes why the wording must follow the persistence boundary.

## Independent exercises

**SP-02.1: Set projection.** Build a workout with a warmup, a completed working set with null repetitions, an unfinished working set, and an entry with no slot identifier. Predict the exact categories that enter the session result and the null conversions. Identify the distinction that is lost when null repetitions become zero.

**SP-02.2: Interrupted finish.** Draw a timeline where completion succeeds and `saveRunState` throws. Predict the second invocation and explain why removing the early return is an unsafe general repair. Propose a persistent marker or transactional boundary, clearly labeling it as a new design.

**SP-02.3: Run ownership.** A workout belongs to program P, the original run has ended, and a new active run also uses P. Describe the compatibility test currently visible in the service and the additional identity needed to guarantee that historical completion updates the intended run. Do not claim that matching program identifiers prove matching run instances.

The separate review focuses on preserving both retry safety and recoverability. An answer that achieves one by silently abandoning the other is not a complete completion protocol.
