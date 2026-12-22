import { Svg, Path } from 'react-native-svg';
import { colors } from '@/theme';

const SHAFT = 'M6 93 C4 50 32 21 88 21 L89 26 C42 27 13 54 8 93 Z';
const BARB_TOP = 'M68 10 L90 23';
const BARB_BOTTOM = 'M70 41 L90 25';

/** Seta de pincel em vinho, apontando para a direita. O contorno creme garante leitura sobre o fundo escuro do tour. */
export function BrushArrow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={SHAFT} fill={colors.cream} stroke={colors.cream} strokeWidth={3.6} strokeLinejoin="round" />
      <Path d={BARB_TOP} stroke={colors.cream} strokeWidth={8.6} strokeLinecap="round" />
      <Path d={BARB_BOTTOM} stroke={colors.cream} strokeWidth={8.6} strokeLinecap="round" />
      <Path d={SHAFT} fill={colors.primary} stroke={colors.primary} strokeWidth={1} strokeLinejoin="round" />
      <Path d={BARB_TOP} stroke={colors.primary} strokeWidth={5} strokeLinecap="round" />
      <Path d={BARB_BOTTOM} stroke={colors.primary} strokeWidth={5} strokeLinecap="round" />
      <Path d="M10 86 C14 56 38 34 84 30" fill="none" stroke={colors.cream} strokeOpacity={0.4} strokeWidth={0.9} strokeLinecap="round" />
    </Svg>
  );
}
