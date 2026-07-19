/**
 * Single unlock screen, friendly copy. One-time purchase; the store
 * integration is a stub seam (react-native-iap / StoreKit wrapper in a
 * production build). History and export are never gated.
 */
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accessInfo } from '../core/trial';
import { setSetting } from '../db/repos';
import { Button, Card, Label, Screen } from '../design/components';
import { Haptic } from '../design/haptics';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const PERKS = [
  'Every program, forever',
  'Unlimited logging & history',
  'All future 1.x updates',
  'Family Sharing included',
  'No subscription. No account. No tracking.',
];

export function PaywallScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const settings = useSettings();
  const access = accessInfo(settings.trialStartedAt, settings.purchased);

  const purchase = () => {
    // Store purchase seam: in production this calls the platform IAP flow
    // and only sets the flag on a verified transaction.
    Haptic.success();
    setSetting('purchased', true);
    navigation.goBack();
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
        <Label variant="largeTitle">Own it. Once.</Label>
        <Label variant="body" color="secondary" style={{ marginTop: spacing.s }}>
          {access.state === 'purchased'
            ? 'Small Plates is unlocked. Thank you for supporting one-time-purchase software.'
            : access.state === 'trial'
              ? `You have ${access.daysLeft} free ${access.daysLeft === 1 ? 'day' : 'days'} left. Unlock now and never think about it again.`
              : 'Your trial has ended. Your data is yours forever — unlock to keep logging.'}
        </Label>

        {access.state !== 'purchased' && (
          <>
            <Card style={{ marginTop: spacing.xl }}>
              {PERKS.map((p, i) => (
                <View key={i} style={{ paddingVertical: spacing.s }}>
                  <Label variant="body">✓ {p}</Label>
                </View>
              ))}
            </Card>
            <Button title="Unlock — $12.99" onPress={purchase} style={{ marginTop: spacing.xl }} />
            <Label variant="footnote" color="tertiary" style={{ textAlign: 'center', marginTop: spacing.m }}>
              One-time purchase. Even if you never buy, your history stays readable and exportable.
            </Label>
          </>
        )}

        <Button kind="ghost" title="Close" onPress={() => navigation.goBack()} style={{ marginTop: spacing.l }} />
      </ScrollView>
    </Screen>
  );
}
