# Verification and limits

The final staged source passed **92 tests** and TypeScript checking on Windows with Node 22.16.0, npm 10.9.2, Expo 57.0.7, React Native 0.86.0, TypeScript 6.0.3 and Vitest 4.1.10. A normal locked `npm ci` completed with exit zero and installed 544 packages. Install scripts were enabled. A private package cache was used; no global cache cleanup or dependency migration was needed.

## Reproduce the checks

From this project's root, install the lockfile and run:

```powershell
npm ci --no-audit --no-fund
npx vitest run --maxWorkers=1 --testTimeout=30000   # what package.json's "test" runs, with the recorded bounds
npm run typecheck
```

The recorded run invoked the installed Vitest CLI with those worker/time bounds and a JSON reporter. It passed all 92 cases with zero failures and zero skipped cases in 35.46 seconds. The type check directly invoked the installed TypeScript CLI with `--noEmit`, exited zero and took 88.64 seconds. These are elapsed times on this machine, not performance guarantees. [Machine-readable evidence](evidence.json) records exact commands, exits and central raw-report locations.

The 30-second test limit is deliberate. An earlier parallel run passed 91 cases but the existing seeded plate-math property test ran for 6.66 seconds, beyond the default five-second limit. The final run uses one worker and retains all three gyms, 200 targets per gym and three rounding modes. It does not skip assertions or substitute an expected pass count. Earlier test-mock type errors were corrected before the successful type check.

## What the evidence establishes

The tests exercise numeric validation, mixed undefined patches, explicit null clearing, stale update/delete results, change-notification counts, one timestamp used for persistence and return values, and program progression saved only once across repeated completion. Existing core tests remain enabled. Repository tests use the project's database seam and mocked responses. The completion regression calls the actual progression code with an existing program while controlling persistence collaborators.

This is **not a native SQLite or device verification**. A mocked `runSync` response establishes the JavaScript contract; it cannot prove SQLite foreign-key cascades, filesystem durability or native module behavior. No Android/iOS release build, emulator run, UI interaction or browser run is claimed. Before release, use a disposable native database to test cascades, restart persistence and user-visible error recovery, then exercise the workout screen on a device.

## Preservation and remaining boundaries

The exact original [repository](snapshots/repos-before.ts.txt) and [workout service](snapshots/workoutFlow-before.ts.txt) are preserved as noncompiling text snapshots. Compare them with the live source and the worked-change guide. The application remains local-only: no account system, server authorization, remote synchronization, off-device backup or concurrent-device conflict handling was added. Finishing a workout prevents an ordinary repeat from advancing progression again, but completion and subsequent program-state writes are not a new multi-write transaction. Native failure recovery across those writes remains a separate engineering exercise.
