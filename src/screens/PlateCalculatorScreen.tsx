/**
 * Standalone plate calculator: target weight → per-side breakdown with
 * the live bar rendering.
 */
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlateKeyboard } from '../components/PlateKeyboard';
import { getActiveGym } from '../db/repos';
import { Button, Label, Screen } from '../design/components';
import { spacing } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function PlateCalculatorScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const settings = useSettings();
  const gym = useDbQuery(() => getActiveGym());
  const [valueKg, setValueKg] = useState(gym.barWeightKg + 40);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="title" style={{ paddingHorizontal: spacing.l, marginBottom: spacing.l }}>
          Plate calculator
        </Label>
        <PlateKeyboard valueKg={valueKg} onChange={setValueKg} gym={gym} unit={settings.unit} />
        <Label
          variant="footnote"
          color="secondary"
          style={{ textAlign: 'center', marginTop: spacing.l }}
        >
          {gym.name} · {settings.unit === 'kg' ? `${gym.barWeightKg} kg bar` : 'bar included'}
        </Label>
        <Button
          kind="ghost"
          title="Done"
          onPress={() => navigation.goBack()}
          style={{ marginTop: spacing.l }}
        />
      </ScrollView>
    </Screen>
  );
}
