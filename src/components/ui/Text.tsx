import { Text as RNText, type TextProps, type TextStyle, StyleSheet } from 'react-native';
import { colors, fonts } from '@/theme';

type Variant = 'title' | 'heading' | 'subtitle' | 'body' | 'bodyItalic' | 'label' | 'caption' | 'hand' | 'handLarge';

const variants: Record<Variant, TextStyle> = {
  title: { fontFamily: fonts.displayRegular, fontSize: 30, lineHeight: 38, color: colors.darkBrown, letterSpacing: 0.2 },
  heading: { fontFamily: fonts.displayRegular, fontSize: 21, lineHeight: 28, color: colors.darkBrown },
  subtitle: { fontFamily: fonts.displayItalic, fontSize: 16, lineHeight: 22, color: colors.brown },
  body: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 25, color: colors.ink },
  bodyItalic: { fontFamily: fonts.serifItalic, fontSize: 15, lineHeight: 22, color: colors.brown },
  /** Título de seção / rótulo de campo. */
  label: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 18, color: colors.brown, letterSpacing: 0.3 },
  caption: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.muted },
  hand: { fontFamily: fonts.hand, fontSize: 20, lineHeight: 24, color: colors.brown },
  handLarge: { fontFamily: fonts.handBold, fontSize: 30, lineHeight: 34, color: colors.darkBrown },
};

interface Props extends TextProps {
  variant?: Variant;
  color?: string;
  center?: boolean;
}

export function Text({ variant = 'body', color, center, style, ...rest }: Props) {
  return (
    <RNText
      {...rest}
      style={[variants[variant], color ? { color } : null, center ? styles.center : null, style]}
    />
  );
}

const styles = StyleSheet.create({ center: { textAlign: 'center' } });
