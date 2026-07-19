/**
 * Custom plate keyboard for barbell exercises. One key per plate in the
 * user's inventory: tap adds one per side, long-press removes.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { GymProfile, plateBreakdown } from '../core/plateMath';
import { Unit, formatWeight, fromDisplay, roundDisplay, toDisplay } from '../core/units';
import { Label, Row } from '../design/components';
import { Haptic } from '../design/haptics';
import { TOUCH, spacing, useTheme } from '../design/theme';
import { BarbellView } from './BarbellView';

const EPS = 1e-4;

export function PlateKeyboard({
  valueKg,
  onChange,
  gym,
  unit,
  targetKg,
  incrementKg = 2.5,
}: {
  valueKg: number;
  onChange: (kg: number) => void;
  gym: GymProfile;
  unit: Unit;
  targetKg?: number;
  incrementKg?: number;
}) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [numericMode, setNumericMode] = useState(false);
  const [numericText, setNumericText] = useState('');

  const breakdown = useMemo(() => plateBreakdown(valueKg, gym), [valueKg, gym]);
  const perSide = breakdown?.perSide ?? [];
  const perSideSum = perSide.reduce((s, p) => s + p, 0);

  const uniquePlates = useMemo(
    () =>
      [...gym.plates]
        .filter((p) => p.pairs > 0 && p.weightKg > 0)
        .sort((a, b) => b.weightKg - a.weightKg),
    [gym],
  );

  const countOnBar = (plateKg: number) =>
    perSide.filter((p) => Math.abs(p - plateKg) < EPS).length;

  const setValue = (kg: number) => {
    const v = Math.max(gym.barWeightKg, Math.round(kg * 1000) / 1000);
    onChange(v);
    if (targetKg !== undefined && Math.abs(v - targetKg) < EPS) {
      Haptic.success();
    }
  };

  const addPlate = (plateKg: number, pairs: number) => {
    if (countOnBar(plateKg) >= pairs) {
      Haptic.warning();
      return;
    }
    Haptic.light();
    setValue(valueKg + plateKg * 2);
  };

  const removePlate = (plateKg: number) => {
    if (countOnBar(plateKg) === 0) return;
    Haptic.rigid();
    setValue(valueKg - plateKg * 2);
  };

  const plateLabel = (kg: number) =>
    unit === 'kg' ? String(roundDisplay(kg)) : String(roundDisplay(toDisplay(kg, 'lb')));

  return (
    <View>
      <View style={{ alignItems: 'center', marginBottom: spacing.m }}>
        <BarbellView perSide={perSide} width={Math.min(width - spacing.l * 2, 380)} />
        <Row style={{ gap: spacing.s, marginTop: spacing.xs }}>
          <Label variant="title" mono>
            {formatWeight(valueKg, unit)}
          </Label>
          <Label variant="callout" color="secondary" mono>
            {formatWeight(perSideSum, unit, false)}/side
          </Label>
        </Row>
        {targetKg !== undefined && Math.abs(valueKg - targetKg) > EPS && (
          <Label variant="footnote" color="secondary" mono>
            target {formatWeight(targetKg, unit)}
          </Label>
        )}
        {breakdown && !breakdown.exact && (
          <Label variant="footnote" color="accent">
            closest loadable shown
          </Label>
        )}
      </View>

      {numericMode ? (
        <View style={{ paddingHorizontal: spacing.l, gap: spacing.m }}>
          <TextInput
            autoFocus
            keyboardType="decimal-pad"
            value={numericText}
            onChangeText={setNumericText}
            onSubmitEditing={() => {
              const parsed = parseFloat(numericText.replace(',', '.'));
              if (!Number.isNaN(parsed)) setValue(fromDisplay(parsed, unit));
              setNumericMode(false);
            }}
            placeholder={`weight in ${unit}`}
            placeholderTextColor={t.tertiaryLabel}
            style={{
              backgroundColor: t.cardElevated,
              color: t.label,
              borderRadius: 12,
              padding: spacing.l,
              fontSize: 22,
              fontVariant: ['tabular-nums'],
            }}
          />
          <Key label="plates" onPress={() => setNumericMode(false)} theme={t} wide />
        </View>
      ) : (
        <View style={styles.keys}>
          {uniquePlates.map((p) => {
            const n = countOnBar(p.weightKg);
            return (
              <Pressable
                key={p.weightKg}
                accessibilityLabel={`add ${plateLabel(p.weightKg)} ${unit === 'kg' ? 'kilogram' : 'pound'} plate, ${n} on bar`}
                onPress={() => addPlate(p.weightKg, p.pairs)}
                onLongPress={() => removePlate(p.weightKg)}
                delayLongPress={250}
                style={({ pressed }) => [
                  styles.key,
                  {
                    backgroundColor: t.cardElevated,
                    borderColor: t.plateColor(p.weightKg),
                    opacity: pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Label variant="headline" mono>
                  {plateLabel(p.weightKg)}
                </Label>
                {n > 0 && (
                  <View style={[styles.badge, { backgroundColor: t.accent }]}>
                    <Label variant="caption" style={{ color: '#fff' }} mono>
                      {n}
                    </Label>
                  </View>
                )}
              </Pressable>
            );
          })}
          <Key label="BAR" onPress={() => { Haptic.rigid(); setValue(gym.barWeightKg); }} theme={t} />
          <Key
            label={`−${unit === 'kg' ? incrementKg : roundDisplay(toDisplay(incrementKg, 'lb'))}`}
            onPress={() => { Haptic.light(); setValue(valueKg - incrementKg); }}
            theme={t}
          />
          <Key
            label={`+${unit === 'kg' ? incrementKg : roundDisplay(toDisplay(incrementKg, 'lb'))}`}
            onPress={() => { Haptic.light(); setValue(valueKg + incrementKg); }}
            theme={t}
          />
          <Key label="123" onPress={() => { setNumericText(''); setNumericMode(true); }} theme={t} />
        </View>
      )}
      <Label variant="caption" color="tertiary" style={{ textAlign: 'center', marginTop: spacing.s }}>
        tap adds a plate per side · hold removes
      </Label>
    </View>
  );
}

function Key({
  label,
  onPress,
  theme,
  wide = false,
}: {
  label: string;
  onPress: () => void;
  theme: ReturnType<typeof useTheme>;
  wide?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.key,
        wide && { minWidth: '100%' },
        { backgroundColor: theme.cardElevated, borderColor: theme.separator, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Label variant="headline" mono>
        {label}
      </Label>
    </Pressable>
  );
}

/** Stepper-pad variant for dumbbell/machine/cable exercises. */
export function StepperPad({
  valueKg,
  onChange,
  unit,
}: {
  valueKg: number;
  onChange: (kg: number) => void;
  unit: Unit;
}) {
  const t = useTheme();
  const steps = unit === 'kg' ? [1, 2.5, 5] : [2.5 * 0.45359237, 5 * 0.45359237, 10 * 0.45359237];
  const stepLabel = (s: number) => (unit === 'kg' ? String(s) : String(roundDisplay(toDisplay(s, 'lb'))));
  const set = (kg: number) => onChange(Math.max(0, Math.round(kg * 1000) / 1000));
  return (
    <View>
      <View style={{ alignItems: 'center', marginBottom: spacing.m }}>
        <Label variant="largeTitle" mono>
          {formatWeight(valueKg, unit)}
        </Label>
      </View>
      <View style={styles.keys}>
        {steps.map((s) => (
          <Key key={`-${s}`} label={`−${stepLabel(s)}`} onPress={() => { Haptic.light(); set(valueKg - s); }} theme={t} />
        ))}
        {steps.map((s) => (
          <Key key={`+${s}`} label={`+${stepLabel(s)}`} onPress={() => { Haptic.light(); set(valueKg + s); }} theme={t} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  keys: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.s,
    justifyContent: 'center',
    paddingHorizontal: spacing.l,
  },
  key: {
    minWidth: 64,
    minHeight: TOUCH + 4,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.m,
  },
  badge: {
    position: 'absolute',
    top: -6,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
});
