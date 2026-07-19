/**
 * Program explainer + day breakdown → start (via starting-weight review).
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PROGRAM_MAP } from '../content/programs';
import { getActiveRun } from '../db/repos';
import { Button, Card, Label, Row, Screen, SectionHeader, Separator } from '../design/components';
import { spacing } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { exerciseDisplayName } from '../services/workoutFlow';
import { useDbQuery } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'ProgramDetail'>;

export function ProgramDetailScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const program = PROGRAM_MAP[params.programId];
  const activeRun = useDbQuery(() => getActiveRun());

  if (!program) return <Screen />;

  const schemeLabel = (slot: (typeof program.days)[0]['slots'][0]) =>
    slot.scheme.type === 'linear'
      ? `${slot.scheme.sets}×${slot.scheme.reps}`
      : `${slot.scheme.sets}×${slot.scheme.repMin}–${slot.scheme.repMax}`;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="largeTitle">{program.name}</Label>
        <Label variant="callout" color="secondary" style={{ marginTop: spacing.xs }}>
          {program.tagline}
        </Label>

        <Card style={{ marginTop: spacing.l }}>
          <Label variant="body" style={{ lineHeight: 24 }}>
            {program.explainer}
          </Label>
        </Card>

        {program.days.map((day) => (
          <View key={day.id}>
            <SectionHeader title={day.name} />
            <Card>
              {day.slots.map((slot, i) => (
                <View key={slot.id}>
                  {i > 0 && <Separator />}
                  <Row style={{ justifyContent: 'space-between', paddingVertical: spacing.m }}>
                    <Label variant="body">{exerciseDisplayName(slot.exerciseId)}</Label>
                    <Label variant="body" color="secondary" mono>
                      {schemeLabel(slot)}
                    </Label>
                  </Row>
                </View>
              ))}
            </Card>
          </View>
        ))}

        {activeRun && activeRun.programId !== program.id && (
          <Label variant="footnote" color="accent" style={{ marginTop: spacing.l }}>
            Starting this program will pause your current one ({PROGRAM_MAP[activeRun.programId]?.name ?? activeRun.programId}).
          </Label>
        )}

        <Button
          title={activeRun?.programId === program.id ? 'Already running' : 'Start this program'}
          disabled={activeRun?.programId === program.id}
          onPress={() => navigation.navigate('StartWeights', { programId: program.id })}
          style={{ marginTop: spacing.xl }}
        />
        <Button kind="ghost" title="Back" onPress={() => navigation.goBack()} />
      </ScrollView>
    </Screen>
  );
}
