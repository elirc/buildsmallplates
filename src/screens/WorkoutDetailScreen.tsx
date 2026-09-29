/**
 * Past workout detail. Deletable; sets shown exactly as logged.
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatWeight } from '../core/units';
import { deleteWorkout, getWorkout } from '../db/repos';
import { Button, Card, Label, Row, Screen, Separator } from '../design/components';
import { spacing } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { exerciseDisplayName } from '../services/workoutFlow';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'WorkoutDetail'>;

export function WorkoutDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const settings = useSettings();
  const workout = useDbQuery(() => getWorkout(params.workoutId), [params.workoutId]);

  if (!workout) return <Screen />;

  const d = new Date(workout.startedAt);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="largeTitle">{workout.dayName ?? 'Freestyle'}</Label>
        <Label variant="callout" color="secondary" style={{ marginTop: spacing.xs }}>
          {d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })} ·{' '}
          {Math.max(1, Math.round(workout.durationSeconds / 60))} min
        </Label>

        {workout.entries.map((entry) => (
          <Card key={entry.id} style={{ marginTop: spacing.m }}>
            <Label variant="headline">{exerciseDisplayName(entry.exerciseId)}</Label>
            <View style={{ marginTop: spacing.s }}>
              {entry.sets
                .filter((s) => s.completedAt !== null)
                .map((set, i) => (
                  <View key={set.id}>
                    {i > 0 && <Separator />}
                    <Row style={{ justifyContent: 'space-between', paddingVertical: spacing.s }}>
                      <Label variant="footnote" color={set.kind === 'warmup' ? 'tertiary' : 'secondary'}>
                        {set.kind === 'warmup' ? 'warm-up' : set.kind === 'amrap' ? 'AMRAP' : `set ${i + 1}`}
                      </Label>
                      <Label variant="body" mono>
                        {set.actualWeightKg && set.actualWeightKg > 0
                          ? formatWeight(set.actualWeightKg, settings.unit)
                          : 'bw'}{' '}
                        × {set.actualReps ?? 0}
                        {set.rpe !== null ? `  @${set.rpe}` : ''}
                        {set.isFailure ? '  F' : ''}
                      </Label>
                    </Row>
                  </View>
                ))}
            </View>
          </Card>
        ))}

        {workout.note !== '' && (
          <Card style={{ marginTop: spacing.m }}>
            <Label variant="body">{workout.note}</Label>
          </Card>
        )}

        <Button
          kind="destructive"
          title="Delete workout"
          onPress={() =>
            Alert.alert('Delete workout?', 'This cannot be undone.', [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Delete',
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
          style={{ marginTop: spacing.xl }}
        />
        <Button kind="ghost" title="Back" onPress={() => navigation.goBack()} />
      </ScrollView>
    </Screen>
  );
}
