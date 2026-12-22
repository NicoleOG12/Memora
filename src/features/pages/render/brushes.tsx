import { Path } from 'react-native-svg';
import type { DrawingPath } from '@/types/domain';

/** Paleta do desenho: neutros, vermelhos/rosas, laranjas/amarelos, verdes, azuis e roxos, do escuro ao claro. */
export const drawPalette = [
  '#111111', '#4A4A4A', '#8A8A8A', '#C9C9C9', '#FFFFFF', '#2B1D14', '#6B4429', '#A67B5B', '#D6C3A0',
  '#7A1F2B', '#C0392B', '#E74C3C', '#F28B82', '#FFB3C1', '#E83E8C', '#B5179E',
  '#E67E22', '#F39C12', '#F7C948', '#FFE680', '#D4A017',
  '#2E7D32', '#5F6B3A', '#7FB069', '#A8D5A2', '#16A085', '#48C9B0',
  '#0B3C5D', '#1E5AA8', '#3B82D4', '#7FB7E6', '#A9C1C9', '#5E35B1', '#9B7FD1', '#CDB4F0',
];

export type BrushKey = 'pen' | 'pencil' | 'marker' | 'brush' | 'watercolor' | 'dotted' | 'eraser';

interface BrushDef {
  key: BrushKey;
  label: string;
  /** Multiplica a espessura escolhida (marca-texto e aquarela são mais largos). */
  mult: number;
  opacity: number;
  cap: 'round' | 'butt';
  dash?: (w: number) => string;
}

export const brushes: BrushDef[] = [
  { key: 'pen', label: 'Caneta', mult: 1, opacity: 1, cap: 'round' },
  { key: 'pencil', label: 'Lápis', mult: 0.8, opacity: 0.7, cap: 'round' },
  { key: 'brush', label: 'Pincel', mult: 1.8, opacity: 0.9, cap: 'round' },
  { key: 'marker', label: 'Marca-texto', mult: 3.5, opacity: 0.4, cap: 'butt' },
  { key: 'watercolor', label: 'Aquarela', mult: 4.5, opacity: 0.22, cap: 'round' },
  { key: 'dotted', label: 'Pontilhado', mult: 1, opacity: 1, cap: 'round', dash: (w) => `0.1 ${(w * 1.7).toFixed(1)}` },
  { key: 'eraser', label: 'Borracha', mult: 1, opacity: 1, cap: 'round' },
];

/** Monta um traço pronto para guardar, já com a aparência do pincel aplicada. */
export function makePath(d: string, brush: BrushKey, color: string, size: number): DrawingPath {
  const b = brushes.find((x) => x.key === brush) ?? brushes[0];
  const width = Math.max(1, size * b.mult);
  const path: DrawingPath = { d, color, width };
  if (b.opacity !== 1) path.opacity = b.opacity;
  if (b.cap !== 'round') path.cap = b.cap;
  if (b.dash) path.dash = b.dash(width);
  return path;
}

/** Desenha os traços (usado no editor e na renderização final). Traços antigos, sem os campos novos, seguem iguais. */
export function DrawingPaths({ paths }: { paths: DrawingPath[] }) {
  return (
    <>
      {paths.map((p, i) => (
        <Path
          key={i}
          d={p.d}
          stroke={p.color}
          strokeWidth={p.width}
          strokeOpacity={p.opacity ?? 1}
          strokeLinecap={p.cap ?? 'round'}
          strokeLinejoin="round"
          strokeDasharray={p.dash}
          fill="none"
        />
      ))}
    </>
  );
}
