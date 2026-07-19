/**
 * Design tokens. Near-monochrome base + one accent ("Bumper Red").
 * Semantic colors only; light and dark by construction.
 */
import { useColorScheme } from 'react-native';

export const ACCENT = '#E5484D';

export interface Theme {
  dark: boolean;
  accent: string;
  background: string;
  card: string;
  cardElevated: string;
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  separator: string;
  success: string;
  warning: string;
  /** Plate colors keyed by kg weight (IPF convention). */
  plateColor: (weightKg: number) => string;
}

const PLATE_COLORS_KG: Array<[number, string]> = [
  [25, '#E5484D'], // red
  [20, '#3B82F6'], // blue
  [15, '#EAB308'], // yellow
  [10, '#22C55E'], // green
  [5, '#F8FAFC'], // white
  [2.5, '#64748B'], // gray
  [1.25, '#A3A3A3'],
];

function plateColorFor(weightKg: number, dark: boolean): string {
  for (const [w, c] of PLATE_COLORS_KG) {
    if (Math.abs(weightKg - w) < 0.01) return c;
  }
  // lb plates & odd sizes: neutral steel
  if (weightKg >= 15) return '#475569';
  return dark ? '#8A8A93' : '#94A3B8';
}

export const darkTheme: Theme = {
  dark: true,
  accent: ACCENT,
  background: '#0A0A0B',
  card: '#151517',
  cardElevated: '#1E1E21',
  label: '#F5F5F7',
  secondaryLabel: '#A0A0A8',
  tertiaryLabel: '#5C5C64',
  separator: '#26262A',
  success: '#30D158',
  warning: '#FFD60A',
  plateColor: (w) => plateColorFor(w, true),
};

export const lightTheme: Theme = {
  dark: false,
  accent: ACCENT,
  background: '#F2F2F7',
  card: '#FFFFFF',
  cardElevated: '#FFFFFF',
  label: '#111113',
  secondaryLabel: '#66666E',
  tertiaryLabel: '#AEAEB6',
  separator: '#E3E3E8',
  success: '#248A3D',
  warning: '#B8860B',
  plateColor: (w) => plateColorFor(w, false),
};

export function useTheme(): Theme {
  return useColorScheme() === 'light' ? lightTheme : darkTheme;
}

export const spacing = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
} as const;

export const type = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const },
  title: { fontSize: 22, fontWeight: '700' as const },
  headline: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 17, fontWeight: '400' as const },
  callout: { fontSize: 15, fontWeight: '400' as const },
  footnote: { fontSize: 13, fontWeight: '400' as const },
  caption: { fontSize: 11, fontWeight: '500' as const },
  /** Workout numbers: monospaced digits everywhere — no layout jitter. */
  mono: { fontVariant: ['tabular-nums'] as const },
};

/** Minimum touch target. */
export const TOUCH = 44;
