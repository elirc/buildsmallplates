/**
 * Central haptics service. Every meaningful state change gets at most one
 * haptic; the settings toggle silences everything in one place.
 */
import * as ExpoHaptics from 'expo-haptics';

let enabled = true;

export function setHapticsEnabled(v: boolean): void {
  enabled = v;
}

function guard(fn: () => Promise<unknown>): void {
  if (!enabled) return;
  fn().catch(() => {
    /* haptics are best-effort */
  });
}

export const Haptic = {
  /** Plate added, key tapped. */
  light: () => guard(() => ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Light)),
  /** Plate removed. */
  rigid: () => guard(() => ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Rigid)),
  medium: () => guard(() => ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Medium)),
  /** Set completed, target hit exactly. */
  success: () =>
    guard(() => ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success)),
  warning: () =>
    guard(() => ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Warning)),
  /** Picker detents. */
  selection: () => guard(() => ExpoHaptics.selectionAsync()),
  /** Rest timer done: double tap pattern. */
  timerDone: () => {
    guard(() => ExpoHaptics.notificationAsync(ExpoHaptics.NotificationFeedbackType.Success));
    setTimeout(
      () => guard(() => ExpoHaptics.impactAsync(ExpoHaptics.ImpactFeedbackStyle.Heavy)),
      180,
    );
  },
};
