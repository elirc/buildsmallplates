/**
 * Progress: per-exercise strength trends. Deliberately light — progress is
 * the product, not vanity dashboards.
 */
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { estimatedOneRepMax } from '../core/oneRepMax';
import { formatWeight } from '../core/units';
import { exerciseHistory, loggedExerciseIds } from '../db/repos';
import { Card, Label, Row, Screen } from '../design/components';
import { spacing } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { exerciseDisplayName } from '../services/workoutFlow';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;

interface ProgressRow {
  exerciseId: string;
  bestE1rm: number;
  lastWeight: number;
  sessions: number;
}

export function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const settings = useSettings();

  const rows = useDbQuery<ProgressRow[]>(() =>
    loggedExerciseIds()
      .map((exerciseId) => {
        const history = exerciseHistory(exerciseId);
        if (history.length === 0) return null;
        let bestE1rm = 0;
        for (const h of history) {
          bestE1rm = Math.max(bestE1rm, estimatedOneRepMax(h.weightKg, h.reps));
        }
        const days = new Set(history.map((h) => new Date(h.completedAt).toDateString()));
        return {
          exerciseId,
          bestE1rm,
          lastWeight: history[history.length - 1].weightKg,
          sessions: days.size,
        };
      })
      .filter((r): r is ProgressRow => r !== null)
      .sort((a, b) => b.bestE1rm - a.bestE1rm),
  );

  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={(r) => r.exerciseId}
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        ListHeaderComponent={
          <View style={{ paddingTop: insets.top + spacing.l, padding: spacing.l }}>
            <Label variant="largeTitle">Progress</Label>
          </View>
        }
        ListEmptyComponent={
          <View style={{ alignItems: 'center', marginTop: spacing.xxl, paddingHorizontal: spacing.xl }}>
            <Label variant="headline" color="secondary">
              Nothing to chart yet
            </Label>
            <Label variant="callout" color="tertiary" style={{ marginTop: spacing.s, textAlign: 'center' }}>
              Finish a workout and your lifts will show up here.
            </Label>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => navigation.navigate('ExerciseDetail', { exerciseId: item.exerciseId })}
          >
            <Card style={{ marginHorizontal: spacing.l, marginBottom: spacing.m }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Label variant="headline">{exerciseDisplayName(item.exerciseId)}</Label>
                <Label variant="headline" mono>
                  {formatWeight(item.bestE1rm, settings.unit)}
                </Label>
              </Row>
              <Row style={{ justifyContent: 'space-between', marginTop: spacing.xs }}>
                <Label variant="footnote" color="secondary">
                  {item.sessions} {item.sessions === 1 ? 'session' : 'sessions'}
                </Label>
                <Label variant="caption" color="tertiary">
                  est. 1RM
                </Label>
              </Row>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
}
