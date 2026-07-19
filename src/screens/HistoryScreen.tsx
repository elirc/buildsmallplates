/**
 * History: calendar-style list of past workouts. Missed days are silent —
 * no streak-shaming, ever.
 */
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatWeight } from '../core/units';
import { WorkoutRecord, listCompletedWorkouts } from '../db/repos';
import { Card, Label, Row, Screen } from '../design/components';
import { spacing } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const settings = useSettings();
  const workouts = useDbQuery(() => listCompletedWorkouts());

  const renderItem = ({ item }: { item: WorkoutRecord }) => {
    const sets = item.entries.flatMap((e) => e.sets).filter((s) => s.completedAt !== null);
    const volume = sets.reduce((sum, s) => sum + (s.actualWeightKg ?? 0) * (s.actualReps ?? 0), 0);
    const d = new Date(item.startedAt);
    return (
      <Pressable onPress={() => navigation.navigate('WorkoutDetail', { workoutId: item.id })}>
        <Card style={{ marginHorizontal: spacing.l, marginBottom: spacing.m }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label variant="headline">{item.dayName ?? 'Freestyle'}</Label>
            <Label variant="footnote" color="secondary">
              {d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}
            </Label>
          </Row>
          <Label variant="footnote" color="secondary" style={{ marginTop: spacing.xs }} mono>
            {sets.length} sets · {formatWeight(volume, settings.unit)} ·{' '}
            {Math.max(1, Math.round(item.durationSeconds / 60))} min
          </Label>
        </Card>
      </Pressable>
    );
  };

  return (
    <Screen>
      <FlatList
        data={workouts}
        keyExtractor={(w) => w.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        ListHeaderComponent={
          <View style={{ paddingTop: insets.top + spacing.l, padding: spacing.l }}>
            <Label variant="largeTitle">History</Label>
          </View>
        }
        ListEmptyComponent={
          <View style={{ alignItems: 'center', marginTop: spacing.xxl, paddingHorizontal: spacing.xl }}>
            <Label variant="headline" color="secondary">
              No workouts yet
            </Label>
            <Label variant="callout" color="tertiary" style={{ marginTop: spacing.s, textAlign: 'center' }}>
              Your finished sessions will appear here.
            </Label>
          </View>
        }
      />
    </Screen>
  );
}
