/**
 * Plain-language explainer sheets: RPE, deloads, AMRAP, programs.
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EDUCATION_MAP } from '../content/education';
import { PROGRAM_MAP } from '../content/programs';
import { Button, Label, Screen } from '../design/components';
import { spacing } from '../design/theme';
import { RootStackParamList } from '../navigation/types';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'Explainer'>;

export function ExplainerScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();

  const sheet = params.educationId ? EDUCATION_MAP[params.educationId] : undefined;
  const program = params.programId ? PROGRAM_MAP[params.programId] : undefined;

  const title = sheet?.title ?? program?.name ?? '';
  const body = sheet?.body ?? program?.explainer ?? '';

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.xl,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="title">{title}</Label>
        <Label variant="body" style={{ marginTop: spacing.l, lineHeight: 26 }}>
          {body}
        </Label>
        <Button kind="ghost" title="Done" onPress={() => navigation.goBack()} style={{ marginTop: spacing.xl }} />
      </ScrollView>
    </Screen>
  );
}
