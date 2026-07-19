/**
 * Reusable design-system components.
 */
import React, { PropsWithChildren } from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { Haptic } from './haptics';
import { TOUCH, Theme, spacing, type, useTheme } from './theme';

export function Screen({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const t = useTheme();
  return <View style={[{ flex: 1, backgroundColor: t.background }, style]}>{children}</View>;
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.card,
          borderRadius: 14,
          padding: spacing.l,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Label({
  children,
  variant = 'body',
  color,
  mono = false,
  style,
  numberOfLines,
}: PropsWithChildren<{
  variant?: keyof Omit<typeof type, 'mono'>;
  color?: 'primary' | 'secondary' | 'tertiary' | 'accent' | 'success' | string;
  mono?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}>) {
  const t = useTheme();
  const c =
    color === 'secondary'
      ? t.secondaryLabel
      : color === 'tertiary'
        ? t.tertiaryLabel
        : color === 'accent'
          ? t.accent
          : color === 'success'
            ? t.success
            : color === 'primary' || color === undefined
              ? t.label
              : color;
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[type[variant], { color: c }, mono && { fontVariant: ['tabular-nums'] }, style]}
    >
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  kind = 'primary',
  disabled = false,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const bg =
    kind === 'primary'
      ? t.accent
      : kind === 'secondary'
        ? t.cardElevated
        : kind === 'destructive'
          ? 'transparent'
          : 'transparent';
  const fg =
    kind === 'primary' ? '#FFFFFF' : kind === 'destructive' ? t.accent : t.label;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() => {
        Haptic.light();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Text style={[type.headline, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Row({
  children,
  style,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>;
}

export function Separator() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.separator }} />;
}

export function SectionHeader({ title }: { title: string }) {
  return (
    <Label variant="footnote" color="secondary" style={{ marginBottom: spacing.s, marginTop: spacing.xl, textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {title}
    </Label>
  );
}

export function themedStyles(_t: Theme) {
  return styles;
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH + 6,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.m,
  },
});
