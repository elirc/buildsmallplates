# Review: the finite-number laboratory

## SP-03.1: Fault prediction

The missing guard permits positive infinite weight and not-a-number weight. The negative comparison rejects negative infinity, so that case still passes its expectation. Not-a-number repetitions would also be rejected by the remaining integer check, meaning that particular case would not distinguish the two variants. This is why varying only the number while keeping every test on the same field can miss a field-dependent gap.

The useful generalization is to map tests onto branches rather than collecting arbitrary examples. Weight exercises the finite and nonnegative rules. Repetitions add integrality. RPE adds a bounded range. A proposed additional test should say which branch or interaction it probes. Ten new ordinary positive weights add less confidence about this fault than one carefully chosen non-finite value.

## SP-03.2: Repair locality

Restore the finite-number check before the range comparisons in the generated starter. The repaired variant should pass all twelve cases. Preserve the generated reference as the extraction artifact and leave the application source unchanged. Compare the source file's current hash with the manifest to verify that the exercise did not alter the function it was intended to study.

Editing the application would mix two activities: learning from a controlled fault and changing product behavior. It would also destroy the clean baseline needed to attribute the starter's failures. The exercise already provides a signature-compatible file for repairs, so there is no practical reason to replace application code with an older snapshot. Reviewers should look for the explicit disposable path in the submitted command record.

## SP-03.3: Next boundary

The repository test should pass a patch containing a valid note and infinite weight, expect a thrown validation error, and assert no SQL update call and no notification. The validator lab proves that the extracted rule rejects the numeric input. It does not prove that `updateSet` calls that rule before SQL execution, supplies the correct field, or avoids a notification when validation throws. Those orchestration properties require a test of the repository path.

A stronger test captures the starting database version and registers a listener with guaranteed cleanup. After the rejection, the version and listener count should remain unchanged. Do not claim native storage rollback from this test: no write should have been attempted at all. Rollback is a different experiment in which an earlier write occurs inside a transaction and a later operation fails.

## Review standard

A complete submission distinguishes expected starter failures from regressions, identifies the extracted source and its hash, and limits its conclusion to numeric validation. It also preserves all application files and names the missing keyboard, repository, and native evidence. A test report that says merely "all tests pass" loses the educational value of the controlled failure and hides which implementation was tested.
