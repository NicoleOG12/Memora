import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import type { LucideIcon } from 'lucide-react-native';
import { colors, fonts, radius } from '@/theme';
import { Text } from './Text';

type Kind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'olive';

interface Props {
  title: string;
  onPress?: () => void;
  kind?: Kind;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  icon?: LucideIcon;
}

const palette: Record<Kind, { bg: string; pressed: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.onPrimary, border: colors.primary },
  olive: { bg: colors.success, pressed: '#405A38', fg: '#FFFFFF', border: colors.success },
  secondary: { bg: 'transparent', pressed: colors.primarySoft, fg: colors.primary, border: colors.primaryBorder },
  ghost: { bg: 'transparent', pressed: colors.primarySoft, fg: colors.link, border: 'transparent' },
  danger: { bg: 'transparent', pressed: colors.dangerBg, fg: colors.danger, border: 'rgba(179,55,47,0.4)' },
};

export function Button({ title, onPress, kind = 'primary', loading, disabled, style, small, icon: Icon }: Props) {
  const p = palette[kind];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        kind === 'primary' && styles.primaryShadow,
        { backgroundColor: pressed && !off ? p.pressed : p.bg, borderColor: p.border, opacity: disabled ? 0.45 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <>
          {Icon ? <Icon size={small ? 16 : 18} color={p.fg} strokeWidth={1.6} /> : null}
          <Text style={{ color: p.fg, fontFamily: fonts.sansMedium, fontSize: small ? 14 : 15, letterSpacing: 0.3 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 50,
    paddingHorizontal: 24,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: 44, paddingHorizontal: 18 },
  primaryShadow: {
    shadowColor: colors.shadow, shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
});
