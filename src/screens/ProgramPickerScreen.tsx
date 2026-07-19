/**
 * Program library. Curated, opinionated, small.
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PROGRAMS } from '../content/programs';
import { Button, Card, Label, Row, Screen } from '../design/components';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'ProgramPicker'>;

export function ProgramPickerScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="largeTitle">Programs</Label>
        <Label variant="body" color="secondary" style={{ marginTop: spacing.xs }}>
          Proven templates. The app runs the numbers; you lift.
        </Label>
        {PROGRAMS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() =>
              navigation.navigate('ProgramDetail', {
                programId: p.id,
                fromOnboarding: route.params?.fromOnboarding,
              })
            }
          >
            <Card style={{ marginTop: spacing.m }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Label variant="headline">{p.name}</Label>
                <Label variant="caption" color="secondary" style={{ textTransform: 'uppercase' }}>
                  {p.level === 'novice' ? 'beginner' : 'intermediate'}
                </Label>
              </Row>
              <Label variant="callout" color="secondary" style={{ marginTop: spacing.xs }}>
                {p.tagline}
              </Label>
              <Label variant="footnote" color="tertiary" style={{ marginTop: spacing.s }}>
                {p.daysPerWeek} days/week ·{' '}
                {p.days[0].slots.some((s) => s.scheme.type === 'linear')
                  ? 'linear progression'
                  : 'double progression'}
              </Label>
            </Card>
          </Pressable>
        ))}
        <Button
          kind="ghost"
          title="Back"
          onPress={() => navigation.goBack()}
          style={{ marginTop: spacing.l }}
        />
      </ScrollView>
    </Screen>
  );
}
