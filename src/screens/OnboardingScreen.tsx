/**
 * 60-second onboarding interview: experience, days available, units →
 * one recommended program. The beginner makes exactly one decision.
 */
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Unit } from '../core/units';
import { setActiveGym, setSetting } from '../db/repos';
import { Button, Card, Label, Screen } from '../design/components';
import { Haptic } from '../design/haptics';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;

type Experience = 'new' | 'some' | 'returning';

export function recommendProgram(experience: Experience, days: number): string {
  if (days <= 2) return 'full-body-2x';
  if (experience === 'new') return 'slp';
  if (experience === 'some') return 'classic-5x5';
  return days >= 4 ? 'upper-lower' : 'ppl';
}

export function OnboardingScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const [experience, setExperience] = useState<Experience | null>(null);
  const [days, setDays] = useState<number | null>(null);
  const [unit, setUnit] = useState<Unit>('kg');

  const ready = experience !== null && days !== null;

  const proceed = () => {
    if (!ready) return;
    setSetting('unit', unit);
    setActiveGym(unit === 'kg' ? 'default-kg' : 'default-lb');
    setSetting('onboarded', true);
    const programId = recommendProgram(experience!, days!);
    navigation.reset({
      index: 1,
      routes: [
        { name: 'Tabs' },
        { name: 'ProgramDetail', params: { programId, fromOnboarding: true } },
      ],
    });
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.xxl,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="largeTitle">Small Plates</Label>
        <Label variant="body" color="secondary" style={{ marginTop: spacing.s }}>
          Start small. Lift big. Answer two questions and we'll hand you a proven plan.
        </Label>

        <Question title="How much lifting have you done?">
          <Choice
            label="I'm brand new"
            selected={experience === 'new'}
            onPress={() => setExperience('new')}
          />
          <Choice
            label="A few months, on and off"
            selected={experience === 'some'}
            onPress={() => setExperience('some')}
          />
          <Choice
            label="A year or more / coming back"
            selected={experience === 'returning'}
            onPress={() => setExperience('returning')}
          />
        </Question>

        <Question title="How many days a week can you train?">
          {[2, 3, 4].map((d) => (
            <Choice
              key={d}
              label={`${d} days`}
              selected={days === d}
              onPress={() => setDays(d)}
            />
          ))}
        </Question>

        <Question title="Which units does your gym use?">
          <Choice label="Kilograms" selected={unit === 'kg'} onPress={() => setUnit('kg')} />
          <Choice label="Pounds" selected={unit === 'lb'} onPress={() => setUnit('lb')} />
        </Question>

        <Button
          title="See my program"
          disabled={!ready}
          onPress={proceed}
          style={{ marginTop: spacing.xxl }}
        />
        <Pressable
          onPress={() => {
            setSetting('onboarded', true);
            navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
          }}
          style={{ alignItems: 'center', marginTop: spacing.l }}
        >
          <Label variant="callout" color="secondary">
            Skip — I'll log freestyle
          </Label>
        </Pressable>
      </ScrollView>
    </Screen>
  );

  function Question({ title, children }: { title: string; children: React.ReactNode }) {
    return (
      <View style={{ marginTop: spacing.xxl }}>
        <Label variant="headline" style={{ marginBottom: spacing.m }}>
          {title}
        </Label>
        <View style={{ gap: spacing.s }}>{children}</View>
      </View>
    );
  }

  function Choice({
    label,
    selected,
    onPress,
  }: {
    label: string;
    selected: boolean;
    onPress: () => void;
  }) {
    return (
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={() => {
          Haptic.selection();
          onPress();
        }}
      >
        <Card
          style={{
            borderWidth: 1.5,
            borderColor: selected ? t.accent : 'transparent',
            paddingVertical: spacing.m,
          }}
        >
          <Label variant="body" color={selected ? 'accent' : 'primary'}>
            {label}
          </Label>
        </Card>
      </Pressable>
    );
  }
}
