/**
 * RPE/RIR keyboard: 6 → 10 in 0.5 steps with a live plain-language gloss.
 * RIR mode flips the same data (RIR = 10 − RPE).
 */
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Label, Row } from '../design/components';
import { Haptic } from '../design/haptics';
import { TOUCH, spacing, useTheme } from '../design/theme';

const VALUES: number[] = [];
for (let v = 6; v <= 10; v += 0.5) VALUES.push(v);

export function rpeGloss(rpe: number): string {
  if (rpe >= 10) return '10 — nothing left, no more reps';
  if (rpe >= 9.5) return '9.5 — maybe one more, maybe not';
  if (rpe >= 9) return '9 — one rep left in the tank';
  if (rpe >= 8.5) return "8.5 — could've done 1, maybe 2 more";
  if (rpe >= 8) return '8 — two solid reps left';
  if (rpe >= 7.5) return '7.5 — 2, maybe 3 more';
  if (rpe >= 7) return '7 — three reps left, moving well';
  if (rpe >= 6.5) return '6.5 — brisk but comfortable';
  return '6 — fast bar, plenty in reserve';
}

export function RpeKeyboard({
  value,
  onChange,
  onLearnMore,
}: {
  value: number | null;
  onChange: (rpe: number | null) => void;
  onLearnMore?: () => void;
}) {
  const t = useTheme();
  const [rirMode, setRirMode] = useState(false);

  const display = (v: number) => (rirMode ? `${10 - v}` : v.toString());

  return (
    <View>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: spacing.l, marginBottom: spacing.m }}>
        <Pressable onPress={() => { Haptic.selection(); setRirMode(!rirMode); }} accessibilityRole="button">
          <Label variant="callout" color="accent">
            {rirMode ? 'RIR mode' : 'RPE mode'} ⇄
          </Label>
        </Pressable>
        {onLearnMore && (
          <Pressable onPress={onLearnMore} accessibilityRole="button">
            <Label variant="callout" color="secondary">
              What’s {rirMode ? 'RIR' : 'RPE'}?
            </Label>
          </Pressable>
        )}
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {VALUES.map((v) => {
          const selected = value !== null && Math.abs(value - v) < 0.01;
          return (
            <Pressable
              key={v}
              accessibilityRole="button"
              accessibilityLabel={`${rirMode ? 'reps in reserve' : 'RPE'} ${display(v)}`}
              onPress={() => {
                Haptic.selection();
                onChange(v);
              }}
              style={[
                styles.segment,
                {
                  backgroundColor: selected ? t.accent : t.cardElevated,
                  borderColor: selected ? t.accent : t.separator,
                },
              ]}
            >
              <Label variant="headline" mono style={{ color: selected ? '#fff' : t.label }}>
                {display(v)}
              </Label>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ minHeight: 28, alignItems: 'center', marginTop: spacing.m }}>
        <Label variant="callout" color="secondary">
          {value === null
            ? rirMode
              ? 'reps left in the tank'
              : 'how hard did that set feel?'
            : rirMode
              ? `${10 - value} in reserve — ${rpeGloss(value).split('— ')[1]}`
              : rpeGloss(value)}
        </Label>
      </View>
      {value !== null && (
        <Button kind="ghost" title="clear" onPress={() => onChange(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    gap: spacing.s,
    paddingHorizontal: spacing.l,
  },
  segment: {
    minWidth: 52,
    minHeight: TOUCH,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.s,
  },
});
