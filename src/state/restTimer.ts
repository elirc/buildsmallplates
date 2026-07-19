/**
 * Rest timer store. Wall-clock based (endsAt timestamp) so it survives
 * re-renders, navigation, and backgrounding; recomputed on every tick.
 */

export interface RestTimerState {
  endsAt: number | null;
  totalSeconds: number;
}

let state: RestTimerState = { endsAt: null, totalSeconds: 0 };
const listeners = new Set<() => void>();

export function getRestTimer(): RestTimerState {
  return state;
}

export function subscribeRestTimer(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function emit(): void {
  listeners.forEach((l) => l());
}

export function startRest(seconds: number): void {
  state = { endsAt: Date.now() + seconds * 1000, totalSeconds: seconds };
  emit();
}

export function adjustRest(deltaSeconds: number): void {
  if (state.endsAt === null) return;
  state = {
    endsAt: Math.max(Date.now(), state.endsAt + deltaSeconds * 1000),
    totalSeconds: Math.max(1, state.totalSeconds + deltaSeconds),
  };
  emit();
}

export function clearRest(): void {
  state = { endsAt: null, totalSeconds: 0 };
  emit();
}

export function remainingSeconds(now: number = Date.now()): number {
  if (state.endsAt === null) return 0;
  return Math.max(0, Math.ceil((state.endsAt - now) / 1000));
}
