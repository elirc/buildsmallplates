/**
 * Trial gate. Days 1–14 fully unlocked; afterwards logging locks but history
 * stays readable and exportable forever — data is never held hostage.
 */
export const TRIAL_DAYS = 14;

export interface AccessInfo {
  state: 'trial' | 'expired' | 'purchased';
  daysLeft: number;
  canLog: boolean;
}

export function accessInfo(
  trialStartedAt: number | null,
  purchased: boolean,
  now: number = Date.now(),
): AccessInfo {
  if (purchased) return { state: 'purchased', daysLeft: 0, canLog: true };
  const started = trialStartedAt ?? now;
  const elapsedDays = (now - started) / 86_400_000;
  const daysLeft = Math.max(0, Math.ceil(TRIAL_DAYS - elapsedDays));
  if (elapsedDays < TRIAL_DAYS) return { state: 'trial', daysLeft, canLog: true };
  return { state: 'expired', daysLeft: 0, canLog: false };
}
