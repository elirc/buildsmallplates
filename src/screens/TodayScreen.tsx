/**
 * Today: the next scheduled session with targets and plate breakdowns,
 * or freestyle. The single most-seen screen in the app.
 */
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PROGRAM_MAP } from '../content/programs';
import { plateBreakdown } from '../core/plateMath';
import { accessInfo } from '../core/trial';
import { formatWeight, roundDisplay, toDisplay } from '../core/units';
import { getActiveGym, getActiveRun, getInProgressWorkout } from '../db/repos';
import { Button, Card, Label, Row, Screen, Separator } from '../design/components';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import {
  exerciseDisplayName,
  nextPlannedSession,
  startFreestyleWorkout,
  startProgramWorkout,
} from '../services/workoutFlow';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function TodayScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const settings = useSettings();
  const gym = useDbQuery(() => getActiveGym());
  const run = useDbQuery(() => getActiveRun());
  const next = useDbQuery(() => nextPlannedSession());
  const inProgress = useDbQuery(() => getInProgressWorkout());
  const access = accessInfo(settings.trialStartedAt, settings.purchased);

  const program = run ? PROGRAM_MAP[run.programId] : null;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Row style={{ justifyContent: 'space-between' }}>
          <Label variant="largeTitle">Today</Label>
          <Pressable
            accessibilityLabel="plate calculator"
            onPress={() => navigation.navigate('PlateCalculator')}
            hitSlop={12}
          >
            <Ionicons name="calculator" size={24} color={t.accent} />
          </Pressable>
        </Row>

        {access.state === 'trial' && access.daysLeft <= 5 && (
          <Pressable onPress={() => navigation.navigate('Paywall')}>
            <Card style={{ marginTop: spacing.m, borderWidth: 1, borderColor: t.accent }}>
              <Label variant="callout">
                {access.daysLeft} trial {access.daysLeft === 1 ? 'day' : 'days'} left — unlock Small Plates once, keep it forever.
              </Label>
            </Card>
          </Pressable>
        )}

        {access.state === 'expired' && (
          <Card style={{ marginTop: spacing.l }}>
            <Label variant="headline">Trial ended</Label>
            <Label variant="callout" color="secondary" style={{ marginTop: spacing.s }}>
              Your history stays readable and exportable forever. Unlock once to keep logging.
            </Label>
            <Button
              title="Unlock Small Plates"
              onPress={() => navigation.navigate('Paywall')}
              style={{ marginTop: spacing.l }}
            />
          </Card>
        )}

        {inProgress && access.canLog && (
          <Card style={{ marginTop: spacing.l, borderWidth: 1, borderColor: t.success }}>
            <Label variant="headline">Workout in progress</Label>
            <Label variant="callout" color="secondary" style={{ marginTop: spacing.xs }}>
              {inProgress.dayName ?? 'Freestyle'} · started{' '}
              {new Date(inProgress.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Label>
            <Button
              title="Resume workout"
              onPress={() => navigation.navigate('ActiveWorkout', { workoutId: inProgress.id })}
              style={{ marginTop: spacing.l }}
            />
          </Card>
        )}

        {access.canLog && !inProgress && (
          <>
            {next && program ? (
              <>
                <Card style={{ marginTop: spacing.l }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Label variant="footnote" color="secondary">
                        {program.name} · session {next.plan.sessionIndex + 1}
                      </Label>
                      <Label variant="title" style={{ marginTop: 2 }}>
                        {next.plan.dayName}
                      </Label>
                    </View>
                    <Pressable
                      accessibilityLabel="about this program"
                      onPress={() => navigation.navigate('Explainer', { programId: program.id })}
                      hitSlop={12}
                    >
                      <Ionicons name="information-circle-outline" size={24} color={t.secondaryLabel} />
                    </Pressable>
                  </Row>
                  <View style={{ marginTop: spacing.m, gap: spacing.m }}>
                    {next.plan.slots.map((slot) => {
                      const working = slot.sets.filter((s) => s.kind !== 'warmup');
                      const weight = working[0]?.targetWeightKg ?? 0;
                      const bd = weight > gym.barWeightKg ? plateBreakdown(weight, gym) : null;
                      return (
                        <View key={slot.slotId}>
                          <Separator />
                          <Row style={{ justifyContent: 'space-between', marginTop: spacing.m }}>
                            <Label variant="headline">{exerciseDisplayName(slot.exerciseId)}</Label>
                            <Label variant="headline" mono>
                              {working.length}×{working[0]?.targetReps ?? 0}
                              {weight > 0 ? ` @ ${formatWeight(weight, settings.unit)}` : ''}
                            </Label>
                          </Row>
                          {bd && bd.perSide.length > 0 && (
                            <Label variant="footnote" color="secondary" mono>
                              {bd.perSide
                                .map((p) => roundDisplay(toDisplay(p, settings.unit)))
                                .join(' · ')}{' '}
                              per side
                            </Label>
                          )}
                        </View>
                      );
                    })}
                  </View>
                  <Button
                    title="Start workout"
                    onPress={() => {
                      const w = startProgramWorkout(next.plan);
                      navigation.navigate('ActiveWorkout', { workoutId: w.id });
                    }}
                    style={{ marginTop: spacing.xl }}
                  />
                </Card>
              </>
            ) : (
              <Card style={{ marginTop: spacing.l }}>
                <Label variant="headline">No program running</Label>
                <Label variant="callout" color="secondary" style={{ marginTop: spacing.s }}>
                  Pick a proven beginner program and the app will handle the weights, the progression, and the plate math.
                </Label>
                <Button
                  title="Choose a program"
                  onPress={() => navigation.navigate('ProgramPicker')}
                  style={{ marginTop: spacing.l }}
                />
              </Card>
            )}

            <Card style={{ marginTop: spacing.m }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, paddingRight: spacing.m }}>
                  <Label variant="headline">Freestyle workout</Label>
                  <Label variant="footnote" color="secondary" style={{ marginTop: 2 }}>
                    Blank slate — log anything
                  </Label>
                </View>
                <Button
                  kind="secondary"
                  title="Start"
                  onPress={() => {
                    const w = startFreestyleWorkout();
                    navigation.navigate('ActiveWorkout', { workoutId: w.id });
                  }}
                />
              </Row>
            </Card>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}
