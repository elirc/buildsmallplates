/**
 * Per-exercise detail: working-weight sparkline, est. 1RM trend, best set,
 * PR list, form cues.
 */
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { EXERCISE_MAP } from '../content/exercises';
import { estimatedOneRepMax } from '../core/oneRepMax';
import { formatWeight } from '../core/units';
import { exerciseHistory, getPRState } from '../db/repos';
import { Button, Card, Label, Row, Screen, SectionHeader } from '../design/components';
import { spacing, useTheme } from '../design/theme';
import { RootStackParamList } from '../navigation/types';
import { exerciseDisplayName } from '../services/workoutFlow';
import { useDbQuery, useSettings } from '../state/hooks';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'ExerciseDetail'>;

export function ExerciseDetailScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<Nav>();
  const { params } = useRoute<Rt>();
  const settings = useSettings();
  const { width } = useWindowDimensions();
  const history = useDbQuery(() => exerciseHistory(params.exerciseId), [params.exerciseId]);
  const prState = useDbQuery(() => getPRState(params.exerciseId), [params.exerciseId]);
  const def = EXERCISE_MAP[params.exerciseId];

  /** One point per training day: the top working weight that day. */
  const daily = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const h of history) {
      const key = new Date(h.completedAt).toDateString();
      byDay.set(key, Math.max(byDay.get(key) ?? 0, h.weightKg));
    }
    return [...byDay.values()];
  }, [history]);

  const best = useMemo(() => {
    let bestSet = { weightKg: 0, reps: 0, e1rm: 0 };
    for (const h of history) {
      const e = estimatedOneRepMax(h.weightKg, h.reps);
      if (e > bestSet.e1rm) bestSet = { weightKg: h.weightKg, reps: h.reps, e1rm: e };
    }
    return bestSet;
  }, [history]);

  const chartW = width - spacing.l * 4;
  const chartH = 120;
  const points = useMemo(() => {
    if (daily.length < 2) return '';
    const min = Math.min(...daily);
    const max = Math.max(...daily);
    const range = Math.max(1e-6, max - min);
    return daily
      .map((v, i) => {
        const x = (i / (daily.length - 1)) * (chartW - 16) + 8;
        const y = chartH - 12 - ((v - min) / range) * (chartH - 24);
        return `${x},${y}`;
      })
      .join(' ');
  }, [daily, chartW]);

  const lastPoint = points.split(' ').pop()?.split(',');

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + spacing.l,
          paddingHorizontal: spacing.l,
          paddingBottom: spacing.xxl,
        }}
      >
        <Label variant="largeTitle">{exerciseDisplayName(params.exerciseId)}</Label>
        {def && (
          <Label variant="footnote" color="secondary" style={{ marginTop: spacing.xs }}>
            {def.equipment} · {def.primaryMuscles.join(', ')}
          </Label>
        )}

        {daily.length >= 2 ? (
          <Card style={{ marginTop: spacing.l }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label variant="footnote" color="secondary">
                working weight over time
              </Label>
              <Label variant="footnote" color="secondary" mono>
                {formatWeight(daily[daily.length - 1], settings.unit)}
              </Label>
            </Row>
            <Svg width={chartW} height={chartH} style={{ marginTop: spacing.s }}>
              <Polyline
                points={points}
                fill="none"
                stroke={t.accent}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {lastPoint && lastPoint.length === 2 && (
                <Circle cx={lastPoint[0]} cy={lastPoint[1]} r={4} fill={t.accent} />
              )}
            </Svg>
          </Card>
        ) : (
          <Card style={{ marginTop: spacing.l }}>
            <Label variant="callout" color="secondary">
              Log this lift on two different days to see the trend.
            </Label>
          </Card>
        )}

        {best.e1rm > 0 && (
          <Card style={{ marginTop: spacing.m }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View>
                <Label variant="footnote" color="secondary">
                  best set
                </Label>
                <Label variant="headline" mono style={{ marginTop: 2 }}>
                  {formatWeight(best.weightKg, settings.unit)} × {best.reps}
                </Label>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Label variant="footnote" color="secondary">
                  est. 1RM (Epley)
                </Label>
                <Label variant="headline" mono color="accent" style={{ marginTop: 2 }}>
                  {formatWeight(best.e1rm, settings.unit)}
                </Label>
              </View>
            </Row>
          </Card>
        )}

        {Object.keys(prState.bestRepsAtWeight).length > 0 && (
          <>
            <SectionHeader title="Rep records" />
            <Card>
              {Object.entries(prState.bestRepsAtWeight)
                .map(([w, reps]) => ({ w: parseFloat(w), reps }))
                .sort((a, b) => b.w - a.w)
                .slice(0, 8)
                .map(({ w, reps }) => (
                  <Row key={w} style={{ justifyContent: 'space-between', paddingVertical: spacing.s }}>
                    <Label variant="body" mono>
                      {formatWeight(w, settings.unit)}
                    </Label>
                    <Label variant="body" color="secondary" mono>
                      × {reps}
                    </Label>
                  </Row>
                ))}
            </Card>
          </>
        )}

        {def && def.formCues.length > 0 && (
          <>
            <SectionHeader title="Form cues" />
            <Card>
              {def.formCues.map((cue, i) => (
                <Label key={i} variant="body" style={{ marginTop: i > 0 ? spacing.s : 0, lineHeight: 22 }}>
                  · {cue}
                </Label>
              ))}
            </Card>
          </>
        )}

        <Button kind="ghost" title="Back" onPress={() => navigation.goBack()} style={{ marginTop: spacing.l }} />
      </ScrollView>
    </Screen>
  );
}
