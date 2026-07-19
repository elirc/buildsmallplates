/**
 * Settings: units, gym profiles & plate inventory, toggles, program,
 * export (never gated), unlock, learn.
 */
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EDUCATION } from '../content/education';
import { PROGRAM_MAP } from '../content/programs';
import { GymProfile } from '../core/plateMath';
import { accessInfo } from '../core/trial';
import { formatWeight, roundDisplay, toDisplay } from '../core/units';
import {
  getActiveGym,
  getActiveRun,
  listGyms,
  saveGym,
  setActiveGym,
  setSetting,
  stopActiveRun,
} from '../db/repos';
import { Button, Card, Label, Row, Screen, SectionHeader, Separator } from '../design/components';
import { Haptic, setHapticsEnabled } from '../design/haptics';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { exportWorkouts } from '../services/share';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export function SettingsScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const settings = useSettings();
  const gyms = useDbQuery(() => listGyms());
  const activeGym = useDbQuery(() => getActiveGym());
  const run = useDbQuery(() => getActiveRun());
  const [editingPlates, setEditingPlates] = useState(false);
  const access = accessInfo(settings.trialStartedAt, settings.purchased);

  const adjustPairs = (gym: GymProfile, plateKg: number, delta: number) => {
    Haptic.selection();
    const plates = gym.plates.map((p) =>
      Math.abs(p.weightKg - plateKg) < 0.001
        ? { ...p, pairs: Math.max(0, Math.min(10, p.pairs + delta)) }
        : p,
    );
    saveGym({ ...gym, plates });
  };

  const adjustBar = (gym: GymProfile, deltaKg: number) => {
    Haptic.selection();
    saveGym({ ...gym, barWeightKg: Math.max(5, gym.barWeightKg + deltaKg) });
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="largeTitle">Settings</Label>

        <SectionHeader title="Units" />
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label variant="body">Weight unit</Label>
            <Row style={{ gap: spacing.s }}>
              {(['kg', 'lb'] as const).map((u) => (
                <Pressable
                  key={u}
                  onPress={() => {
                    Haptic.selection();
                    setSetting('unit', u);
                  }}
                  style={{
                    paddingHorizontal: spacing.l,
                    paddingVertical: spacing.s,
                    borderRadius: 10,
                    backgroundColor: settings.unit === u ? t.accent : t.cardElevated,
                  }}
                >
                  <Label variant="headline" style={{ color: settings.unit === u ? '#fff' : t.label }}>
                    {u}
                  </Label>
                </Pressable>
              ))}
            </Row>
          </Row>
        </Card>

        <SectionHeader title="Gym & plates" />
        <Card>
          {gyms.map((g, i) => (
            <View key={g.id}>
              {i > 0 && <Separator />}
              <Pressable
                onPress={() => setActiveGym(g.id)}
                style={{ paddingVertical: spacing.m }}
                accessibilityRole="radio"
                accessibilityState={{ selected: g.id === activeGym.id }}
              >
                <Row style={{ justifyContent: 'space-between' }}>
                  <Label variant="body" color={g.id === activeGym.id ? 'accent' : 'primary'}>
                    {g.name}
                  </Label>
                  <Label variant="footnote" color="secondary" mono>
                    bar {formatWeight(g.barWeightKg, settings.unit)}
                  </Label>
                </Row>
              </Pressable>
            </View>
          ))}
          <Separator />
          <Pressable
            onPress={() => setEditingPlates(!editingPlates)}
            style={{ paddingTop: spacing.m, alignItems: 'center' }}
          >
            <Label variant="callout" color="accent">
              {editingPlates ? 'Done editing' : `Edit ${activeGym.name} plates & bar`}
            </Label>
          </Pressable>
          {editingPlates && (
            <View style={{ marginTop: spacing.m }}>
              <Row style={{ justifyContent: 'space-between', paddingVertical: spacing.s }}>
                <Label variant="body">Bar weight</Label>
                <Row style={{ gap: spacing.m }}>
                  <MiniBtn label="−2.5" onPress={() => adjustBar(activeGym, -2.5)} />
                  <Label variant="body" mono>
                    {formatWeight(activeGym.barWeightKg, settings.unit)}
                  </Label>
                  <MiniBtn label="+2.5" onPress={() => adjustBar(activeGym, 2.5)} />
                </Row>
              </Row>
              <Separator />
              {activeGym.plates.map((p) => (
                <Row
                  key={p.weightKg}
                  style={{ justifyContent: 'space-between', paddingVertical: spacing.s }}
                >
                  <Row style={{ gap: spacing.s }}>
                    <View
                      style={{
                        width: 12,
                        height: 22,
                        borderRadius: 3,
                        backgroundColor: t.plateColor(p.weightKg),
                      }}
                    />
                    <Label variant="body" mono>
                      {roundDisplay(toDisplay(p.weightKg, settings.unit))} {settings.unit}
                    </Label>
                  </Row>
                  <Row style={{ gap: spacing.m }}>
                    <MiniBtn label="−" onPress={() => adjustPairs(activeGym, p.weightKg, -1)} />
                    <Label variant="body" mono style={{ minWidth: 60, textAlign: 'center' }}>
                      {p.pairs} {p.pairs === 1 ? 'pair' : 'pairs'}
                    </Label>
                    <MiniBtn label="+" onPress={() => adjustPairs(activeGym, p.weightKg, 1)} />
                  </Row>
                </Row>
              ))}
              <Label variant="caption" color="tertiary" style={{ marginTop: spacing.s }}>
                Set pairs to 0 for plates your gym doesn't have. Micro-plates unlock smaller jumps.
              </Label>
            </View>
          )}
        </Card>

        <SectionHeader title="Program" />
        <Card>
          {run ? (
            <>
              <Label variant="body">{PROGRAM_MAP[run.programId]?.name ?? run.programId}</Label>
              <Label variant="footnote" color="secondary" style={{ marginTop: 2 }}>
                {run.state.sessionIndex} sessions completed
              </Label>
              <Row style={{ gap: spacing.m, marginTop: spacing.m }}>
                <Button
                  kind="secondary"
                  title="Switch program"
                  onPress={() => navigation.navigate('ProgramPicker')}
                />
                <Button
                  kind="destructive"
                  title="Stop"
                  onPress={() =>
                    Alert.alert('Stop program?', 'Your history is kept. You can start any program later.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Stop', style: 'destructive', onPress: () => stopActiveRun() },
                    ])
                  }
                />
              </Row>
            </>
          ) : (
            <Button title="Choose a program" onPress={() => navigation.navigate('ProgramPicker')} />
          )}
        </Card>

        <SectionHeader title="Feedback" />
        <Card>
          <Row style={{ justifyContent: 'space-between', paddingVertical: spacing.s }}>
            <Label variant="body">Haptics</Label>
            <Switch
              value={settings.haptics}
              onValueChange={(v) => {
                setSetting('haptics', v);
                setHapticsEnabled(v);
              }}
              trackColor={{ true: t.accent }}
            />
          </Row>
          <Separator />
          <Row style={{ justifyContent: 'space-between', paddingVertical: spacing.s }}>
            <Label variant="body">Rest timer sound</Label>
            <Switch
              value={settings.restTimerSound}
              onValueChange={(v) => setSetting('restTimerSound', v)}
              trackColor={{ true: t.accent }}
            />
          </Row>
        </Card>

        <SectionHeader title="Learn" />
        <Card>
          {EDUCATION.map((e, i) => (
            <View key={e.id}>
              {i > 0 && <Separator />}
              <Pressable
                onPress={() => navigation.navigate('Explainer', { educationId: e.id })}
                style={{ paddingVertical: spacing.m }}
              >
                <Label variant="body">{e.title}</Label>
              </Pressable>
            </View>
          ))}
        </Card>

        <SectionHeader title="Your data" />
        <Card>
          <Label variant="footnote" color="secondary">
            Everything lives on this device. Export is never gated — even after the trial.
          </Label>
          <Row style={{ gap: spacing.m, marginTop: spacing.m }}>
            <Button kind="secondary" title="Export CSV" onPress={() => exportWorkouts('csv')} />
            <Button kind="secondary" title="Export JSON" onPress={() => exportWorkouts('json')} />
          </Row>
        </Card>

        <SectionHeader title="Purchase" />
        <Card>
          <Label variant="body">
            {access.state === 'purchased'
              ? 'Unlocked — thank you! 🎉'
              : access.state === 'trial'
                ? `Trial: ${access.daysLeft} ${access.daysLeft === 1 ? 'day' : 'days'} left`
                : 'Trial ended'}
          </Label>
          {access.state !== 'purchased' && (
            <Button
              title="Unlock Small Plates"
              onPress={() => navigation.navigate('Paywall')}
              style={{ marginTop: spacing.m }}
            />
          )}
        </Card>

        <Label variant="caption" color="tertiary" style={{ textAlign: 'center', marginTop: spacing.xxl }}>
          Small Plates · start small, lift big{'\n'}No servers. No tracking. No subscription.{'\n\n'}
          Training guidance is educational, not medical advice. Consult a professional before
          starting a new exercise program.
        </Label>
      </ScrollView>
    </Screen>
  );

  function MiniBtn({ label, onPress }: { label: string; onPress: () => void }) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => ({
          minWidth: 36,
          height: 32,
          borderRadius: 8,
          backgroundColor: t.cardElevated,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: spacing.s,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Label variant="callout" mono>
          {label}
        </Label>
      </Pressable>
    );
  }
}
