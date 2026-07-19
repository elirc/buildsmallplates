/**
 * Session-scoped scratch state: PR events accumulated while a workout is
 * in progress, consumed by the summary screen. Cleared when a workout starts.
 */
import { PREvent } from '../core/oneRepMax';

let prEvents: PREvent[] = [];

export function resetSessionEvents(): void {
  prEvents = [];
}

export function addSessionPREvents(events: PREvent[]): void {
  prEvents.push(...events);
}

export function takeSessionPREvents(): PREvent[] {
  const out = prEvents;
  prEvents = [];
  return out;
}
