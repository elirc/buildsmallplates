/**
 * Starting-weight review: prefilled "embarrassingly light" defaults,
 * per-lift adjustment, one-tap empty-bar option for barbell lifts.
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EXERCISE_MAP } from '../content/exercises';
import { PROGRAM_MAP } from '../content/programs';
import { roundToAchievable } from '../core/plateMath';
import { formatWeight } from '../core/units';
import { getActiveGym, startRun } from '../db/repos';
import { Button, Card, Label, Row, Screen } from '../design/components';
import { Haptic } from '../design/haptics';
import { spacing, useTheme } from '../design/theme';
import { initRunState } from '../engine/progression';
import { ProgramSlot } from '../engine/types';
import { RootStackParamList } from '../navigation/types';
import { exerciseDisplayName } from '../services/workoutFlow';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'StartWeights'>;

export function StartWeightsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const settings = useSettings();
  const gym = useDbQuery(() => getActiveGym());
  const program = PROGRAM_MAP[params.programId];

  // One weight per distinct exercise; applied to every slot using it.
  const distinctLifts = useMemo(() => {
    if (!program) return [];
    const seen = new Map<string, ProgramSlot>();
    for (const day of program.days) {
      for (const slot of day.slots) {
        if (!seen.has(slot.exerciseId)) seen.set(slot.exerciseId, slot);
      }
    }
    return [...seen.values()].filter((s) => s.defaultStartKg > 0);
  }, [program]);

  const [weights, setWeights] = useState<Record<string, number>>(() =>
    Object.fromEntries(
      distinctLifts.map((s) => [
        s.exerciseId,
        roundToAchievable(s.defaultStartKg, getActiveGym(), 'nearest'),
      ]),
    ),
  );

  if (!program) return <Screen />;

  const isBarbell = (exerciseId: string) => EXERCISE_MAP[exerciseId]?.equipment === 'barbell';

  const adjust = (exerciseId: string, dir: 1 | -1) => {
    Haptic.selection();
    const current = weights[exerciseId] ?? 0;
    const increment = EXERCISE_MAP[exerciseId]?.incrementKg || 2.5;
    const next = Math.max(
      isBarbell(exerciseId) ? gym.barWeightKg : 0,
      isBarbell(exerciseId)
        ? roundToAchievable(current + dir * Math.max(increment, 2.5), gym, dir === 1 ? 'up' : 'down')
        : current + dir * increment,
    );
    setWeights({ ...weights, [exerciseId]: next });
  };

  const start = () => {
    const startWeights: Record<string, number> = {};
    for (const day of program.days) {
      for (const slot of day.slots) {
        if (weights[slot.exerciseId] !== undefined) {
          startWeights[slot.id] = weights[slot.exerciseId];
        }
      }
    }
    startRun(initRunState(program, startWeights));
    navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="largeTitle">Starting weights</Label>
        <Label variant="body" color="secondary" style={{ marginTop: spacing.s }}>
          Start embarrassingly light — the weekly math catches up fast, and easy early sessions
          teach the movements while the bar is safe.
        </Label>

        <Card style={{ marginTop: spacing.l }}>
          {distinctLifts.map((slot) => {
            const w = weights[slot.exerciseId] ?? 0;
            return (
              <Row
                key={slot.exerciseId}
                style={{ justifyContent: 'space-between', paddingVertical: spacing.m }}
              >
                <View style={{ flex: 1 }}>
                  <Label variant="body">{exerciseDisplayName(slot.exerciseId)}</Label>
                  {isBarbell(slot.exerciseId) && Math.abs(w - gym.barWeightKg) < 0.01 && (
                    <Label variant="caption" color="secondary">
                      empty bar
                    </Label>
                  )}
                </View>
                <Row style={{ gap: spacing.m }}>
                  <StepBtn label="−" onPress={() => adjust(slot.exerciseId, -1)} />
                  <Label variant="headline" mono style={{ minWidth: 76, textAlign: 'center' }}>
                    {formatWeight(w, settings.unit)}
                  </Label>
                  <StepBtn label="+" onPress={() => adjust(slot.exerciseId, 1)} />
                </Row>
              </Row>
            );
          })}
        </Card>

        <Pressable
          onPress={() => {
            Haptic.rigid();
            setWeights(
              Object.fromEntries(
                distinctLifts.map((s) => [
                  s.exerciseId,
                  isBarbell(s.exerciseId) ? gym.barWeightKg : weights[s.exerciseId] ?? s.defaultStartKg,
                ]),
              ),
            );
          }}
          style={{ alignItems: 'center', marginTop: spacing.l }}
        >
          <Label variant="callout" color="accent">
            Set all barbell lifts to the empty bar
          </Label>
        </Pressable>

        <Button title={`Start ${program.name}`} onPress={start} style={{ marginTop: spacing.xl }} />
        <Button kind="ghost" title="Back" onPress={() => navigation.goBack()} />
      </ScrollView>
    </Screen>
  );

  function StepBtn({ label, onPress }: { label: string; onPress: () => void }) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => ({
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: t.cardElevated,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Label variant="headline">{label}</Label>
      </Pressable>
    );
  }
}
