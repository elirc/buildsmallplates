/**
 * Exercise picker for freestyle logging / adding to a session.
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EXERCISES, ExerciseDef } from '../content/exercises';
import { addEntryToWorkout, exerciseHistory, getActiveGym } from '../db/repos';
import { Card, Label, Row, Screen } from '../design/components';
import { Haptic } from '../design/haptics';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'ExercisePicker'>;

export function ExercisePickerScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return EXERCISES;
    return EXERCISES.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.primaryMuscles.some((m) => m.toLowerCase().includes(q)) ||
        e.equipment.includes(q),
    );
  }, [query]);

  const pick = (exercise: ExerciseDef) => {
    Haptic.success();
    // Prefill from last logged set of this exercise, or a sensible blank.
    const history = exerciseHistory(exercise.id, 1000);
    const last = history[history.length - 1];
    const gym = getActiveGym();
    const startWeight =
      last?.weightKg ??
      (exercise.equipment === 'barbell' ? gym.barWeightKg : exercise.equipment === 'bodyweight' ? 0 : 10);
    const reps = last?.reps ?? exercise.defaultRepRange[0];
    addEntryToWorkout(params.workoutId, {
      exerciseId: exercise.id,
      slotId: null,
      restSeconds: exercise.defaultRestSeconds,
      sets: Array.from({ length: 3 }, () => ({
        kind: 'working' as const,
        targetWeightKg: startWeight,
        targetReps: reps,
      })),
    });
    navigation.goBack();
  };

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + spacing.l, paddingHorizontal: spacing.l, flex: 1 }}>
        <Label variant="title">Add exercise</Label>
        <TextInput
          placeholder="search name, muscle, equipment"
          placeholderTextColor={t.tertiaryLabel}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          style={{
            backgroundColor: t.cardElevated,
            color: t.label,
            borderRadius: 12,
            padding: spacing.m,
            marginTop: spacing.m,
            fontSize: 17,
          }}
        />
        <FlatList
          data={filtered}
          keyExtractor={(e) => e.id}
          style={{ marginTop: spacing.m }}
          contentContainerStyle={{ paddingBottom: spacing.xxl }}
          renderItem={({ item }) => (
            <Pressable onPress={() => pick(item)}>
              <Card style={{ marginBottom: spacing.s, paddingVertical: spacing.m }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <Label variant="body">{item.name}</Label>
                  <Label variant="caption" color="tertiary">
                    {item.equipment}
                  </Label>
                </Row>
              </Card>
            </Pressable>
          )}
        />
      </View>
    </Screen>
  );
}
