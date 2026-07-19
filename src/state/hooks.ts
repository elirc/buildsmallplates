/**
 * Query hooks: screens subscribe to the db version counter and re-run
 * their query whenever any repository writes.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { AppSettings, dbVersion, getSettings, subscribeDb } from '../db/repos';

export function useDbVersion(): number {
  return useSyncExternalStore(subscribeDb, dbVersion);
}

export function useDbQuery<T>(query: () => T, deps: unknown[] = []): T {
  const version = useDbVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(query, [version, ...deps]);
}

export function useSettings(): AppSettings {
  return useDbQuery(() => getSettings());
}
