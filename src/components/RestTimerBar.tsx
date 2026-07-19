/**
 * Live-Activity-style rest timer banner pinned to the bottom of the
 * active workout. Haptic double-tap when done.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Label, Row } from '../design/components';
import { Haptic } from '../design/haptics';
import { spacing, useTheme } from '../design/theme';
import {
  adjustRest,
  clearRest,
  getRestTimer,
  remainingSeconds,
  subscribeRestTimer,
} from '../state/restTimer';

export function RestTimerBar() {
  const t = useTheme();
  const [, force] = useState(0);
  const firedRef = useRef(false);

  useEffect(() => {
    const unsub = subscribeRestTimer(() => force((n) => n + 1));
    const interval = setInterval(() => {
      const { endsAt } = getRestTimer();
      if (endsAt !== null) {
        force((n) => n + 1);
        if (remainingSeconds() === 0 && !firedRef.current) {
          firedRef.current = true;
          Haptic.timerDone();
          setTimeout(() => {
            clearRest();
            firedRef.current = false;
          }, 4000);
        }
      }
    }, 250);
    return () => {
      unsub();
      clearInterval(interval);
    };
  }, []);

  const { endsAt, totalSeconds } = getRestTimer();
  if (endsAt === null) return null;

  const remaining = remainingSeconds();
  const done = remaining === 0;
  const progress = totalSeconds > 0 ? 1 - remaining / totalSeconds : 1;
  const mm = Math.floor(remaining / 60);
  const ss = remaining % 60;

  return (
    <View style={[styles.bar, { backgroundColor: t.cardElevated, borderColor: t.separator }]}>
      <View
        style={[
          { position: 'absolute', top: 0, bottom: 0, left: 0 },
          {
            backgroundColor: done ? t.success : t.accent,
            opacity: 0.15,
            borderRadius: 16,
            width: `${Math.min(100, progress * 100)}%`,
          },
        ]}
      />
      <Row style={{ justifyContent: 'space-between', flex: 1 }}>
        <Row style={{ gap: spacing.m }}>
          <Label variant="title" mono style={{ color: done ? t.success : t.label }}>
            {done ? 'GO' : `${mm}:${ss.toString().padStart(2, '0')}`}
          </Label>
          <Label variant="footnote" color="secondary">
            {done ? 'rested — next set' : 'resting'}
          </Label>
        </Row>
        <Row style={{ gap: spacing.s }}>
          {!done && (
            <>
              <TimerKey label="−30" onPress={() => adjustRest(-30)} />
              <TimerKey label="+30" onPress={() => adjustRest(30)} />
            </>
          )}
          <TimerKey label="✕" onPress={() => clearRest()} />
        </Row>
      </Row>
    </View>
  );
}

function TimerKey({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === '✕' ? 'dismiss rest timer' : `${label} seconds`}
      onPress={() => {
        Haptic.light();
        onPress();
      }}
      style={({ pressed }) => [
        styles.timerKey,
        { backgroundColor: t.card, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Label variant="callout" mono>
        {label}
      </Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginHorizontal: spacing.l,
    marginBottom: spacing.m,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  timerKey: {
    minWidth: 44,
    minHeight: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s,
  },
});
