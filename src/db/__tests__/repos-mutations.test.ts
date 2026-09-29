import { beforeEach, describe, expect, it, vi } from 'vitest';

const { db, runSync, withTransactionSync } = vi.hoisted(() => {
  const runSync = vi.fn((sql: string, params?: unknown[]) => ({ changes: 1, sql, params }));
  const withTransactionSync = vi.fn((fn: () => void) => fn());
  return { runSync, withTransactionSync, db: { runSync, withTransactionSync, getFirstSync: vi.fn() } };
});

vi.mock('../database', () => ({ getDb: () => db, newId: () => 'run-id' }));

import { deleteSet, startRun, subscribeDb, updateSet } from '../repos';

describe('repository mutation contracts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runSync.mockReturnValue({ changes: 1, sql: '', params: [] });
  });

  it('skips undefined optional fields and updates valid values', () => {
    expect(updateSet('s1', { actualReps: 8, actualWeightKg: undefined })).toBe(true);
    expect(runSync).toHaveBeenCalledTimes(1);
    expect(runSync.mock.calls[0][1]).toEqual([8, 's1']);
  });

  it('allows null to clear an optional value and notifies on a real update', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDb(listener);
    expect(updateSet('s1', { actualWeightKg: null })).toBe(true);
    expect(runSync.mock.calls[0][1]).toEqual([null, 's1']);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('returns false for a stale update without notifying', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDb(listener);
    runSync.mockReturnValue({ changes: 0, sql: '', params: [] });
    expect(updateSet('missing', { actualReps: 8 })).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('notifies once for a successful delete', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDb(listener);
    expect(deleteSet('s1')).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('rejects invalid values before SQL and notification', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDb(listener);
    expect(() => updateSet('s1', { actualReps: 2.5 })).toThrow();
    expect(() => updateSet('s1', { actualWeightKg: Number.NaN })).toThrow();
    expect(runSync).not.toHaveBeenCalled();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('returns false for a stale delete without notifying', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDb(listener);
    runSync.mockReturnValue({ changes: 0, sql: '', params: [] });
    expect(deleteSet('missing')).toBe(false);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });

  it('uses one timestamp in the inserted and returned run', () => {
    const originalNow = Date.now;
    let now = 1000;
    Date.now = () => now++;
    try {
      const record = startRun({ programId: 'p', programVersion: 1, sessionIndex: 0, dayId: 'd', completedDays: [], history: [] } as never);
      const args = runSync.mock.calls[1]?.[1];
      expect(args).toBeDefined();
      expect(args?.[3]).toBe(record.startedAt);
    } finally {
      Date.now = originalNow;
    }
  });
  it('ignores a field outside the mapping instead of validating it as a number', () => {
    // Validation and binding are one pass over the column mapping: an unknown, non-numeric field is
    // neither bound nor validated, so it cannot throw "must be a number" for a column that is never written.
    const result = updateSet('set-1', { actualReps: 5, ...( { nickname: 'heavy day' } as unknown as Record<string, never>) });
    expect(result).toBe(true);
    const sql = runSync.mock.calls.at(-1)?.[0] as string;
    expect(sql).toContain('actual_reps = ?');
    expect(sql).not.toContain('nickname');
  });
});
