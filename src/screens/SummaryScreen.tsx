/**
 * Session summary — the retention moment. Duration, volume, PRs, and
 * "Next time: Squat 62.5 kg ↑".
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatWeight } from '../core/units';
import { getWorkout } from '../db/repos';
import { Button, Card, Label, Row, Screen, Separator } from '../design/components';
import { Haptic } from '../design/haptics';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { exerciseDisplayName, milestoneTitle } from '../services/workoutFlow';
import { useDbQuery, useSettings } from '../state/hooks';
import { clearRest } from '../state/restTimer';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'Summary'>;

export function SummaryScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const settings = useSettings();
  const workout = useDbQuery(() => getWorkout(params.workoutId), [params.workoutId]);

  useEffect(() => {
    clearRest();
    if (params.milestones.length > 0 || params.prEvents.length > 0) {
      Haptic.timerDone();
    }
  }, [params.milestones.length, params.prEvents.length]);

  if (!workout) return <Screen />;

  const completedSets = workout.entries.flatMap((e) => e.sets).filter((s) => s.completedAt !== null);
  const volumeKg = completedSets.reduce(
    (sum, s) => sum + (s.actualWeightKg ?? 0) * (s.actualReps ?? 0),
    0,
  );
  const minutes = Math.max(1, Math.round(workout.durationSeconds / 60));

  const nextTargets = params.events.filter(
    (e) => e.type === 'increment' || e.type === 'repeat' || e.type === 'deload' || e.type === 'repProgress',
  );

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.xl,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        {params.milestones.map((m) => (
          <Card key={m} style={{ marginBottom: spacing.m, borderWidth: 1.5, borderColor: t.accent, alignItems: 'center' }}>
            <Label variant="largeTitle">🏆</Label>
            <Label variant="title" style={{ textAlign: 'center' }}>
              {milestoneTitle(m)}
            </Label>
          </Card>
        ))}

        <Label variant="largeTitle">Done.</Label>
        <Label variant="body" color="secondary" style={{ marginTop: spacing.xs }}>
          {workout.dayName ?? 'Freestyle'} · {minutes} min · {completedSets.length} sets ·{' '}
          {formatWeight(volumeKg, settings.unit)} moved
        </Label>

        {params.prEvents.length > 0 && (
          <Card style={{ marginTop: spacing.l }}>
            <Label variant="headline" color="accent">
              Personal records
            </Label>
            <View style={{ marginTop: spacing.s, gap: spacing.s }}>
              {params.prEvents.map((pr, i) => (
                <Label key={i} variant="body">
                  {exerciseDisplayName(pr.exerciseId)} —{' '}
                  {pr.kind === 'e1rm'
                    ? `est. 1RM ${formatWeight(pr.e1rmKg ?? 0, settings.unit)}`
                    : pr.kind === 'weight'
                      ? `heaviest ever: ${formatWeight(pr.weightKg, settings.unit)}`
                      : `${pr.reps} reps at ${formatWeight(pr.weightKg, settings.unit)}`}
                </Label>
              ))}
            </View>
          </Card>
        )}

        {nextTargets.length > 0 && (
          <Card style={{ marginTop: spacing.l }}>
            <Label variant="headline">Next time</Label>
            <View style={{ marginTop: spacing.s }}>
              {nextTargets.map((e, i) => (
                <View key={i}>
                  {i > 0 && <Separator />}
                  <Row style={{ justifyContent: 'space-between', paddingVertical: spacing.m }}>
                    <Label variant="body">{exerciseDisplayName(e.exerciseId)}</Label>
                    {e.type === 'increment' && (
                      <Label variant="body" color="success" mono>
                        {formatWeight(e.toKg, settings.unit)} ↑
                      </Label>
                    )}
                    {e.type === 'repeat' && (
                      <Label variant="body" color="secondary" mono>
                        {formatWeight(e.weightKg, settings.unit)} again
                      </Label>
                    )}
                    {e.type === 'deload' && (
                      <Label variant="body" color="accent" mono>
                        {formatWeight(e.toKg, settings.unit)} ↓ deload
                      </Label>
                    )}
                    {e.type === 'repProgress' && (
                      <Label variant="body" color="success" mono>
                        {e.toReps} reps ↑
                      </Label>
                    )}
                  </Row>
                </View>
              ))}
            </View>
            {params.events.some((e) => e.type === 'deload') && (
              <Label variant="footnote" color="secondary">
                A deload is planned, not failure — you rebuild past the old wall.
              </Label>
            )}
            {params.events.some((e) => e.type === 'amrapDouble') && (
              <Label variant="footnote" color="accent" style={{ marginTop: spacing.s }}>
                Big AMRAP! Consider jumping double next session — your call.
              </Label>
            )}
            {params.events.some((e) => e.type === 'microplateHint') && (
              <Label variant="footnote" color="secondary" style={{ marginTop: spacing.s }}>
                Your gym can't load a smaller jump, so we added a rep instead. Micro-plates would unlock steadier progress.
              </Label>
            )}
          </Card>
        )}

        <Button
          title="Done"
          onPress={() => navigation.navigate('Tabs')}
          style={{ marginTop: spacing.xl }}
        />
      </ScrollView>
    </Screen>
  );
}
