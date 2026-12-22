import { useMemo } from 'react';
import { Svg, Path } from 'react-native-svg';
import { colors } from '@/theme';
import { brushArrow, type Pt } from './brushStroke';

interface Props {
  width: number;
  height: number;
  from: Pt;
  to: Pt;
  bend: number;
  seed: number;
}

/** Seta de pincel em vinho, da cauda (`from`) até a ponta (`to`). O contorno creme garante leitura sobre o fundo escuro do tour. */
export function BrushArrow({ width, height, from, to, bend, seed }: Props) {
  const shape = useMemo(
    () => brushArrow({ x: from.x, y: from.y }, { x: to.x, y: to.y }, bend, seed),
    [from.x, from.y, to.x, to.y, bend, seed],
  );
  return (
    <Svg width={width} height={height} pointerEvents="none">
      {shape.fills.map((d, i) => (
        <Path key={`h${i}`} d={d} fill={colors.cream} stroke={colors.cream} strokeWidth={1.6} strokeLinejoin="round" />
      ))}
      {shape.fills.map((d, i) => (
        <Path key={`f${i}`} d={d} fill={colors.primary} stroke={colors.primary} strokeWidth={0.4} strokeLinejoin="round" />
      ))}
      {shape.streaks.map((s, i) => (
        <Path key={`s${i}`} d={s.d} fill="none" stroke={colors.cream} strokeOpacity={0.35} strokeWidth={0.6} strokeDasharray={s.dash} />
      ))}
    </Svg>
  );
}
