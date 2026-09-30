# Laboratory: a compatible numeric-validation fault

## Why this small function is worth isolating

Read [setValidation.ts](../../src/core/setValidation.ts), then return to the numeric-field loop in [repos.ts](../../src/db/repos.ts). The repository delegates range decisions to a small pure function. That function rejects non-finite values, rejects negative values, requires whole repetitions, and caps RPE at ten. The repository separately controls whether the input is a number and whether null means clearing. Isolating the validator lets you study those numeric rules without pretending to test the complete persistence path.

This laboratory extracts the current validator into a disposable directory and creates a deliberately broken copy with the same callable signature. It does not replace the application function. The single fault removes the finite-number guard. Everything else in the extracted function remains present. This makes the exercise attributable: a failed expectation can be explained by one missing condition rather than by unrelated differences in an obsolete snapshot.

The extraction removes the TypeScript parameter and return annotations from the actual function. It does not rewrite its comparisons into a second implementation. The generator also checks the expected signature and finite guard before writing. If those source anchors change, stop and review the extraction instead of weakening the guard until it runs. The generated manifest records the source hash so a later learner can identify which version supplied the reference.

## Safety and execution

The [generator](labs/set-validation/generate.mjs) accepts one explicit absolute output path. It only permits a new direct child of the operating system's temporary directory with the required exercise prefix. Existing directories are rejected. The lab neither imports the application nor opens SQLite. It creates a reference module, starter module, test runner, and manifest. No package installation is necessary because the runner uses Node's built-in assertion facilities.

Run these commands from this course directory in PowerShell. Choose a fresh suffix whenever you regenerate. The commands intentionally leave the disposable directory available for inspection; they do not recursively delete it.

```powershell
$labOut = Join-Path ([System.IO.Path]::GetTempPath()) 'smallplates-validation-first'
node .\labs\set-validation\generate.mjs --out $labOut
node (Join-Path $labOut 'test.mjs') (Join-Path $labOut 'reference.mjs')
node (Join-Path $labOut 'test.mjs') (Join-Path $labOut 'starter.mjs')
```

The reference is expected to pass twelve cases. The starter is expected to fail two: positive infinite weight and not-a-number weight. Those are intentional failures. The other ten cases should still pass. Do not modify the tests to accept the broken behavior. Restore the missing finite guard in the disposable starter, then rerun that file. The repaired starter should pass all twelve cases while the real application file remains untouched.

If the generator refuses the output path, inspect its message and select a new valid path. Do not bypass the check by editing the generator to allow the project directory. If the source-anchor check fails, the current function no longer matches the reviewed extraction assumption. That is a source-review event, not a reason to copy a stale reference into the application.

## Predict the surprising survivors

Why do only two cases fail when a general finite-number guard disappears? Negative infinity is still less than zero, so the remaining negative-value check rejects it. A fractional repetition count is rejected by the integer condition. An RPE above ten is rejected by its upper bound. The broken starter is therefore partly correct, which is exactly what makes this a useful exercise. A handful of familiar invalid examples can pass while an important invalid category remains accepted.

The missing finite guard is not equivalent to the negative-value guard. Positive infinity is not negative. Not-a-number does not behave like an ordinary large or small number in comparisons. If the field is weight, the repetition-specific integer requirement does not apply, and there is no weight upper bound. The broken function can therefore return normally for these values. The lab makes the distinction observable without requiring a device or a database driver.

Consider why the test uses not-a-number weight rather than relying only on not-a-number repetitions. The repetition rule invokes an integer check, which rejects not-a-number even when the finite guard is absent. A test confined to repetitions could hide the missing protection for weight. Good boundary tests consider both the invalid value class and the field-specific branches it traverses.

## Evidence the laboratory does not provide

The runner passes actual JavaScript numbers to the validator. It does not test text parsing from a mobile keyboard, locale-specific decimal separators, null clearing, undefined omission, SQL parameter order, or repository notification counts. Those belong to other boundaries. A statement that this lab proves all set updates safe would exceed its scope.

It also does not test Expo's native SQLite implementation. The required [Expo 57 reference](https://docs.expo.dev/versions/v57.0.0/) was read before creating this code, but the laboratory deliberately has no native dependency. Reading framework documentation does not turn a pure Node assertion into a native-device test. Keep that distinction in your verification report.

The source hash is an identity aid, not a correctness certificate. It tells you which source bytes were used. Correctness still depends on the test cases, the extraction method, and the intended contract. A source-grounded lab can omit important cases. An exhaustive statement about all numeric values would need a stronger argument than twelve examples, even though these examples target distinct branches.

## Independent exercises

**SP-03.1: Fault prediction.** Before running the starter, predict which two named cases fail and explain why negative infinity remains rejected. Then add a proposed not-a-number repetition case on paper and predict whether it would distinguish the starter from the reference.

**SP-03.2: Repair locality.** Repair only the disposable starter. Record its results and compare the current source hash with the generated manifest. Explain why editing the application to make the exercise pass would undermine the experiment's isolation and preservation requirements.

**SP-03.3: Next boundary.** Design a repository test for a patch containing a valid note and invalid infinite weight. Specify SQL-call and notification expectations. Explain why the validator laboratory alone cannot establish those expectations, even though it supplies useful evidence about the rejection rule.

Submit the two initial result summaries, the repaired summary, and a paragraph on the missing native evidence. The exercise is complete when you can explain both the failure and the limited claim supported by the repair.
