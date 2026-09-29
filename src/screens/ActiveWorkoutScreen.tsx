/**
 * Active Workout: single scrolling session view. Exercise cards with set
 * rows, current set highlighted, rest timer pinned bottom. One tap logs
 * the prescribed set; tap-and-adjust for deviations.
 */
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlateKeyboard, StepperPad } from '../components/PlateKeyboard';
import { RestTimerBar } from '../components/RestTimerBar';
import { RpeKeyboard } from '../components/RpeKeyboard';
import { EXERCISE_MAP } from '../content/exercises';
import { PROGRAM_MAP } from '../content/programs';
import { formatWeight } from '../core/units';
import {
  EntryRecord,
  SetRecord,
  addSetToEntry,
  deleteEntry,
  deleteSet,
  deleteWorkout,
  getActiveGym,
  getWorkout,
  updateSet,
} from '../db/repos';
import { Button, Card, Label, Row, Screen, Separator } from '../design/components';
import { Haptic } from '../design/haptics';
import { TOUCH, spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { completeWorkout, exerciseDisplayName, recordSetPRs } from '../services/workoutFlow';
import { useDbQuery, useSettings } from '../state/hooks';
import { startRest } from '../state/restTimer';
import { addSessionPREvents, takeSessionPREvents } from '../state/session';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'ActiveWorkout'>;

export function ActiveWorkoutScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const settings = useSettings();
  const gym = useDbQuery(() => getActiveGym());
  const workout = useDbQuery(() => getWorkout(route.params.workoutId), [route.params.workoutId]);
  const [editing, setEditing] = useState<{ set: SetRecord; entry: EntryRecord } | null>(null);
  const [prFlash, setPrFlash] = useState<string | null>(null);

  const showRpe = useMemo(() => {
    if (!workout?.programId) return true; // freestyle: RPE available
    return PROGRAM_MAP[workout.programId]?.showRpe ?? true;
  }, [workout?.programId]);

  if (!workout) return <Screen />;

  const allSets = workout.entries.flatMap((e) => e.sets);
  const completedCount = allSets.filter((s) => s.completedAt !== null).length;
  const currentSetId = allSets.find((s) => s.completedAt === null)?.id ?? null;

  const completeSet = (entry: EntryRecord, set: SetRecord) => {
    Haptic.success();
    updateSet(set.id, { completedAt: Date.now() });
    if (set.kind !== 'warmup') {
      const events = recordSetPRs(
        set.exerciseId,
        set.actualWeightKg ?? set.targetWeightKg ?? 0,
        set.actualReps ?? set.targetReps ?? 0,
      );
      if (events.length > 0) {
        addSessionPREvents(events);
        setPrFlash('PR! 🎉');
        setTimeout(() => setPrFlash(null), 2500);
      }
    }
    startRest(entry.restSeconds);
  };

  const uncompleteSet = (set: SetRecord) => {
    updateSet(set.id, { completedAt: null });
  };

  const finish = () => {
    const doFinish = () => {
      const outcome = completeWorkout(workout);
      navigation.replace('Summary', {
        workoutId: workout.id,
        events: outcome.progressionEvents,
        prEvents: takeSessionPREvents(),
        milestones: outcome.milestones,
      });
    };
    if (completedCount === 0) {
      Alert.alert('Nothing logged', 'Discard this workout?', [
        { text: 'Keep going', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            if (!deleteWorkout(workout.id)) {
              Alert.alert('Already removed', 'This workout was already deleted; the list will refresh.');
            }
            navigation.goBack();
          },
        },
      ]);
      return;
    }
    const remaining = allSets.length - completedCount;
    if (remaining > 0) {
      Alert.alert('Finish workout?', `${remaining} planned ${remaining === 1 ? 'set' : 'sets'} not logged.`, [
        { text: 'Keep going', style: 'cancel' },
        { text: 'Finish', onPress: doFinish },
      ]);
      return;
    }
    doFinish();
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + spacing.s, flex: 1 }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: spacing.l }}>
          <View>
            <Label variant="title">{workout.dayName ?? 'Freestyle'}</Label>
            <Label variant="footnote" color="secondary" mono>
              {completedCount}/{allSets.length} sets
            </Label>
          </View>
          <Row style={{ gap: spacing.l }}>
            {prFlash && (
              <Label variant="headline" color="accent">
                {prFlash}
              </Label>
            )}
            <Button kind="primary" title="Finish" onPress={finish} />
          </Row>
        </Row>

        <ScrollView
          style={{ flex: 1, marginTop: spacing.m }}
          contentContainerStyle={{ paddingHorizontal: spacing.l, paddingBottom: 140 }}
        >
          {workout.entries.map((entry) => (
            <Card key={entry.id} style={{ marginBottom: spacing.m, padding: spacing.m }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: spacing.s }}>
                <Label variant="headline">{exerciseDisplayName(entry.exerciseId)}</Label>
                <Pressable
                  accessibilityLabel={`remove ${exerciseDisplayName(entry.exerciseId)}`}
                  hitSlop={8}
                  onPress={() =>
                    Alert.alert('Remove exercise?', exerciseDisplayName(entry.exerciseId), [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Remove', style: 'destructive', onPress: () => deleteEntry(entry.id) },
                    ])
                  }
                >
                  <Ionicons name="ellipsis-horizontal" size={20} color={t.tertiaryLabel} />
                </Pressable>
              </Row>
              {entry.sets.map((set, i) => {
                const done = set.completedAt !== null;
                const isCurrent = set.id === currentSetId;
                return (
                  <View key={set.id}>
                    {i > 0 && <Separator />}
                    <Row
                      style={[
                        styles.setRow,
                        isCurrent && { backgroundColor: t.accent + '14', borderRadius: 10 },
                      ]}
                    >
                      <Label
                        variant="footnote"
                        color={set.kind === 'warmup' ? 'tertiary' : 'secondary'}
                        style={{ width: 52 }}
                      >
                        {set.kind === 'warmup' ? 'warm' : set.kind === 'amrap' ? 'AMRAP' : `set ${entry.sets.filter((x) => x.kind !== 'warmup').indexOf(set) + 1}`}
                      </Label>
                      <Pressable
                        style={{ flex: 1, minHeight: TOUCH, justifyContent: 'center' }}
                        accessibilityLabel={`edit set: ${formatWeight(set.actualWeightKg ?? 0, settings.unit)} for ${set.actualReps ?? 0} reps`}
                        onPress={() => setEditing({ set, entry })}
                      >
                        <Row style={{ gap: spacing.s }}>
                          <Label variant="body" mono>
                            {set.actualWeightKg !== null && set.actualWeightKg > 0
                              ? formatWeight(set.actualWeightKg, settings.unit)
                              : 'bodyweight'}
                          </Label>
                          <Label variant="body" color="secondary" mono>
                            × {set.actualReps ?? 0}
                            {set.kind === 'amrap' && !done ? '+' : ''}
                          </Label>
                          {set.rpe !== null && (
                            <Label variant="footnote" color="tertiary" mono>
                              @{set.rpe}
                            </Label>
                          )}
                          {set.isFailure && (
                            <Label variant="footnote" color="accent">
                              F
                            </Label>
                          )}
                        </Row>
                      </Pressable>
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: done }}
                        accessibilityLabel={done ? 'set logged, tap to unlog' : 'log set'}
                        hitSlop={8}
                        onPress={() => (done ? uncompleteSet(set) : completeSet(entry, set))}
                        style={[
                          styles.check,
                          {
                            backgroundColor: done ? t.success : 'transparent',
                            borderColor: done ? t.success : t.separator,
                          },
                        ]}
                      >
                        {done && <Ionicons name="checkmark" size={22} color="#fff" />}
                      </Pressable>
                    </Row>
                  </View>
                );
              })}
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  addSetToEntry(entry.id, entry.exerciseId, {
                    kind: 'working',
                    targetWeightKg: entry.sets[entry.sets.length - 1]?.targetWeightKg ?? null,
                    targetReps: entry.sets[entry.sets.length - 1]?.targetReps ?? null,
                  })
                }
                style={{ paddingVertical: spacing.s, alignItems: 'center' }}
              >
                <Label variant="callout" color="accent">
                  + add set
                </Label>
              </Pressable>
            </Card>
          ))}

          <Button
            kind="secondary"
            title="+ Add exercise"
            onPress={() => navigation.navigate('ExercisePicker', { workoutId: workout.id })}
          />
          <Button
            kind="destructive"
            title="Discard workout"
            onPress={() =>
              Alert.alert('Discard workout?', 'All logged sets from this session will be deleted.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Discard',
                  style: 'destructive',
                  onPress: () => {
                    if (!deleteWorkout(workout.id)) {
                      Alert.alert('Already removed', 'This workout was already deleted; the list will refresh.');
                    }
                    navigation.goBack();
                  },
                },
              ])
            }
            style={{ marginTop: spacing.s }}
          />
        </ScrollView>

        <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom }}>
          <RestTimerBar />
        </View>
      </View>

      <SetEditorSheet
        editing={editing}
        onClose={() => setEditing(null)}
        showRpe={showRpe}
        gymBarKg={gym.barWeightKg}
      />
    </Screen>
  );
}

function SetEditorSheet({
  editing,
  onClose,
  showRpe,
  gymBarKg,
}: {
  editing: { set: SetRecord; entry: EntryRecord } | null;
  onClose: () => void;
  showRpe: boolean;
  gymBarKg: number;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const gym = useDbQuery(() => getActiveGym());
  const set = useDbQuery(
    () =>
      editing
        ? (getWorkout(editing.entry.workoutId)?.entries
            .find((e) => e.id === editing.entry.id)
            ?.sets.find((s) => s.id === editing.set.id) ?? null)
        : null,
    [editing?.set.id],
  );
  const equipment = editing ? (EXERCISE_MAP[editing.set.exerciseId]?.equipment ?? 'barbell') : 'barbell';
  const increment = editing ? (EXERCISE_MAP[editing.set.exerciseId]?.incrementKg ?? 2.5) : 2.5;

  if (!editing || !set) {
    return null;
  }

  const weight = set.actualWeightKg ?? set.targetWeightKg ?? gymBarKg;
  const reps = set.actualReps ?? set.targetReps ?? 5;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.sheetBackdrop} onPress={onClose} />
      <View
        style={[
          styles.sheet,
          { backgroundColor: t.card, paddingBottom: insets.bottom + spacing.l },
        ]}
      >
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: spacing.l, marginBottom: spacing.m }}>
          <Label variant="headline">{exerciseDisplayName(set.exerciseId)}</Label>
          <Button kind="ghost" title="Done" onPress={onClose} />
        </Row>

        <ScrollView contentContainerStyle={{ paddingBottom: spacing.l }}>
          {equipment === 'barbell' ? (
            <PlateKeyboard
              valueKg={Math.max(weight, gym.barWeightKg)}
              targetKg={set.targetWeightKg ?? undefined}
              gym={gym}
              unit={settings.unit}
              incrementKg={increment}
              onChange={(kg) => updateSet(set.id, { actualWeightKg: kg })}
            />
          ) : equipment === 'bodyweight' ? null : (
            <StepperPad
              valueKg={weight}
              unit={settings.unit}
              onChange={(kg) => updateSet(set.id, { actualWeightKg: kg })}
            />
          )}

          <Row style={{ justifyContent: 'center', gap: spacing.l, marginTop: spacing.xl }}>
            <RepKey label="−" onPress={() => updateSet(set.id, { actualReps: Math.max(0, reps - 1) })} />
            <View style={{ alignItems: 'center', minWidth: 90 }}>
              <Label variant="largeTitle" mono>
                {reps}
              </Label>
              <Label variant="caption" color="secondary">
                reps
              </Label>
            </View>
            <RepKey label="+" onPress={() => updateSet(set.id, { actualReps: reps + 1 })} />
          </Row>

          {showRpe && set.kind !== 'warmup' && (
            <View style={{ marginTop: spacing.xl }}>
              <RpeKeyboard
                value={set.rpe}
                onChange={(rpe) => updateSet(set.id, { rpe })}
              />
            </View>
          )}

          <Row style={{ justifyContent: 'space-around', marginTop: spacing.xl, paddingHorizontal: spacing.l }}>
            <Button
              kind={set.isFailure ? 'primary' : 'secondary'}
              title={set.isFailure ? 'failed ✓' : 'mark failure'}
              onPress={() => updateSet(set.id, { isFailure: !set.isFailure })}
            />
            <Button
              kind="destructive"
              title="delete set"
              onPress={() => {
                // The repository reports whether a row changed; a false means another screen removed it first.
                if (!deleteSet(set.id)) {
                  Alert.alert('Already removed', 'This set was already removed; the workout will re-query.');
                }
                onClose();
              }}
            />
          </Row>
        </ScrollView>
      </View>
    </Modal>
  );
}

function RepKey({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label === '+' ? 'add rep' : 'remove rep'}
      onPress={() => {
        Haptic.light();
        onPress();
      }}
      style={({ pressed }) => [
        styles.repKey,
        { backgroundColor: t.cardElevated, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Label variant="title" mono>
        {label}
      </Label>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  setRow: {
    minHeight: TOUCH + 4,
    paddingHorizontal: spacing.s,
    gap: spacing.s,
  },
  check: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: '#00000066',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: spacing.l,
    maxHeight: '88%',
  },
  repKey: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
