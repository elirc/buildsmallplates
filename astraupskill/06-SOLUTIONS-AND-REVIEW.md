# Complete solutions and review

Before running snippets, use the explicit `runSync(sql: string, params?: unknown[])` fake from `repos-mutations.test.ts`. Reset mocks in `beforeEach`, unsubscribe listeners, and restore `Date.now` in `finally`. These practices prevent notification counts, SQL call history, or clocks leaking between cases.

Each assertion targets an original defect: mixed undefined fails if the second loop validates omitted fields; stale update/delete fails if `bump` is unconditional; the delete success case catches missing notifications; changing `Date.now` detects separate INSERT and return timestamps; and the program retry case catches a service that ignores false finish.

Native integration belongs in a separate suite:

```ts
const db = openDatabaseSync(':memory:');
db.execSync('PRAGMA foreign_keys = ON');
migrate(db); setDbForTesting(db);
const w = createWorkout({programId:null, programDayId:null, sessionIndex:null,
  dayName:null, entries:[{exerciseId:'squat',slotId:null,restSeconds:120,
  sets:[{kind:'working',targetWeightKg:80,targetReps:5}]}]});
expect(deleteWorkout(w.id)).toBe(true);
expect(db.getFirstSync('SELECT COUNT(*) AS n FROM set_entries')).toEqual({n:0});
```

This proves real cascade wiring; a spy proves only repository call contracts. Keep both layers and state their limits.

Practice answer 1: the trusted mapping is the security boundary. Values such as `82.5` and `set-17` are parameters; a caller never supplies a SQL column. Practice answer 4: a false result means the row was missing or already complete, so the UI can re-read and explain that the workout is no longer editable; a thrown error means persistence failed, so the UI should keep the screen open and offer retry. Neither alert belongs in the repository. These answers complete the numbered exercises and preserve the separation between data contract and interaction policy.

These solutions correspond to the staged Vitest harness. They are executable patterns, not pseudocode.

```ts
it('skips undefined and binds null', () => {
  expect(updateSet('s1', { actualReps: 8, actualWeightKg: undefined })).toBe(true);
  expect(runSync.mock.calls[0][1]).toEqual([8, 's1']);
  vi.clearAllMocks();
  runSync.mockReturnValue({ changes: 1, sql: '', params: [] });
  expect(updateSet('s1', { actualWeightKg: null })).toBe(true);
  expect(runSync.mock.calls[0][1]).toEqual([null, 's1']);
});

it('rejects invalid input before SQL', () => {
  expect(() => updateSet('s1', { actualReps: 2.5 })).toThrow();
  expect(() => updateSet('s1', { actualWeightKg: Number.NaN })).toThrow();
  expect(runSync).not.toHaveBeenCalled();
});
```

These cases detect the original undefined bug and prove null remains a clear operation. For stale rows and notifications:

```ts
it('returns false and does not bump for stale update/delete', () => {
  const listener = vi.fn();
  const stop = subscribeDb(listener);
  runSync.mockReturnValue({ changes: 0, sql: '', params: [] });
  expect(updateSet('missing', { actualReps: 8 })).toBe(false);
  expect(deleteSet('missing')).toBe(false);
  expect(listener).not.toHaveBeenCalled();
  stop();
});

it('notifies after a successful delete', () => {
  const listener = vi.fn();
  const stop = subscribeDb(listener);
  expect(deleteSet('s1')).toBe(true);
  expect(listener).toHaveBeenCalledTimes(1);
  stop();
});
```

For timestamp consistency, vary the clock and compare the INSERT value to the returned record:

```ts
it('uses one start timestamp', () => {
  const oldNow = Date.now; let tick = 1000;
  Date.now = () => tick++;
  try {
    const record = startRun({ programId: 'p', programVersion: 1, sessionIndex: 0, slots: {} });
    const params = runSync.mock.calls[1][1];
    expect(params?.[3]).toBe(record.startedAt);
  } finally { Date.now = oldNow; }
});
```

For repeated program completion, the harness mocks `advance`, returns an active `slp` run, and uses a true result followed by false:

```ts
it('advances and saves once across retries', () => {
  getActiveRun.mockReturnValue({ id: 'run-1', programId: 'slp', state: {}, isActive: true });
  finishWorkout.mockReturnValueOnce(true).mockReturnValueOnce(false);
  const w = { ...workout, programId: 'slp', programDayId: 'day-a' };
  completeWorkout(w); completeWorkout(w);
  expect(advance).toHaveBeenCalledTimes(1);
  expect(saveRunState).toHaveBeenCalledTimes(1);
});
```

The review rule is to keep validation in repositories, navigation in screens, and progression in the service. A mock proves call ordering and contracts; only native SQLite proves cascades. An expected count is never evidence until the command actually runs.
