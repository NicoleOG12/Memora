import { Svg, Path, Rect } from 'react-native-svg';

/**
 * Geometria do livro da marca (viewBox 400 x 546). É a fonte única: a splash animada e o script
 * `scripts/generate-brand.py` (ícones do app) desenham exatamente estas formas.
 */
export const BRAND = {
  gold: '#C9A24D',
  cover: '#6B2737',
  spine: '#561C29',
} as const;

export const BOOK_W = 400;
export const BOOK_H = 546;
export const FRAME = { x: 81, y: 29, w: 283, h: 489, r: 12 };
export const HEART = { x: 157, y: 201, w: 130, h: 118 };
export const HEART_PATH =
  'M65 118 C30 85 0 62 0 35 C0 14 16 0 34 0 C48 0 59 8 65 20 C71 8 82 0 96 0 C114 0 130 14 130 35 C130 62 100 85 65 118 Z';
export const COVER_PATH =
  'M8 0 H372 A28 28 0 0 1 400 28 V518 A28 28 0 0 1 372 546 H8 A8 8 0 0 1 0 538 V8 A8 8 0 0 1 8 0 Z';
export const SPINE_PATH = 'M8 0 H52 V546 H8 A8 8 0 0 1 0 538 V8 A8 8 0 0 1 8 0 Z';
export const UNDERLINE = { x1: 186, x2: 258, y: 382 };

/** Logo estático: livro vinho com moldura e coração dourados. `width` define o tamanho; a altura segue a proporção. */
export function BookLogo({ width = 56 }: { width?: number }) {
  const height = Math.round((width * BOOK_H) / BOOK_W);
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${BOOK_W} ${BOOK_H}`} accessibilityLabel="Memora">
      <Path d={COVER_PATH} fill={BRAND.cover} />
      <Path d={SPINE_PATH} fill={BRAND.spine} />
      <Path d="M52 0 V546" stroke={BRAND.gold} strokeWidth={1.5} opacity={0.7} />
      <Rect
        x={FRAME.x}
        y={FRAME.y}
        width={FRAME.w}
        height={FRAME.h}
        rx={FRAME.r}
        fill="none"
        stroke={BRAND.gold}
        strokeWidth={3}
      />
      <Path
        d={HEART_PATH}
        fill={BRAND.gold}
        transform={`translate(${HEART.x} ${HEART.y})`}
      />
      <Path
        d={`M${UNDERLINE.x1} ${UNDERLINE.y} H${UNDERLINE.x2}`}
        stroke={BRAND.gold}
        strokeWidth={3}
        strokeLinecap="round"
      />
    </Svg>
  );
}
