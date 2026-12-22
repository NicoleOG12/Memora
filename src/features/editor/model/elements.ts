import { shortId, now } from '@/lib/utils';
import {
  PAGE_HEIGHT,
  PAGE_WIDTH,
  type AudioElement,
  type CloudImage,
  type DrawingElement,
  type FrameKind,
  type ImageElement,
  type PageElement,
  type ShapeElement,
  type StickerElement,
  type TapeElement,
  type TextElement,
  type VideoElement,
} from '@/types/domain';

export const MIN_SIZE = 24;
export const MAX_SIZE = PAGE_WIDTH * 3;

export const nextZ = (els: PageElement[]): number => els.reduce((m, e) => Math.max(m, e.z), -1) + 1;

/** Normaliza z para 0..n-1 mantendo a ordem relativa. */
export const normalizeZ = (els: PageElement[]): PageElement[] =>
  [...els].sort((a, b) => a.z - b.z).map((e, i) => (e.z === i ? e : { ...e, z: i }));

/** Posição inicial centralizada, com leve deslocamento para elementos não ficarem empilhados exatamente. */
function placed(w: number, h: number, els: PageElement[]) {
  const n = els.length % 6;
  return {
    x: Math.round((PAGE_WIDTH - w) / 2 + n * 8),
    y: Math.round((PAGE_HEIGHT - h) / 2 + n * 8),
    width: w,
    height: h,
    rotation: 0,
    z: nextZ(els),
    createdAt: now(),
    updatedAt: now(),
  };
}

export type TextPreset = 'title' | 'subtitle' | 'body' | 'caption' | 'letter' | 'handwritten';

const textPresets: Record<TextPreset, Omit<TextElement, keyof ReturnType<typeof placed> | 'id' | 'type'> & { w: number; h: number }> = {
  title: { text: 'Título', fontKey: 'display', fontSize: 34, color: '#3A2418', align: 'center', w: 280, h: 52 },
  subtitle: { text: 'Subtítulo', fontKey: 'displayItalic', fontSize: 22, color: '#6B4429', align: 'center', w: 260, h: 36 },
  body: { text: 'Escreva aqui…', fontKey: 'serif', fontSize: 16, color: '#2B1D14', align: 'left', lineHeight: 1.45, w: 260, h: 90 },
  caption: { text: 'legenda', fontKey: 'type', fontSize: 12, color: '#6B4429', align: 'center', w: 180, h: 22 },
  letter: { text: 'Querido(a)…\n\n', fontKey: 'hand', fontSize: 22, color: '#2B1D14', align: 'left', lineHeight: 1.25, w: 290, h: 220 },
  handwritten: { text: 'um recadinho', fontKey: 'handBold', fontSize: 28, color: '#7A1F2B', align: 'center', w: 240, h: 44 },
};

export function createText(preset: TextPreset, els: PageElement[]): TextElement {
  const { w, h, ...rest } = textPresets[preset];
  return { id: shortId(), type: 'text', ...rest, ...placed(w, h, els) };
}

export function createImage(image: CloudImage, els: PageElement[], frame: FrameKind = 'white'): ImageElement {
  const ratio = image.width && image.height ? image.width / image.height : 1;
  const maxW = 240;
  const w = ratio >= 1 ? maxW : Math.round(maxW * ratio * 1.1);
  const h = Math.round(w / ratio);
  return { id: shortId(), type: 'image', image, frame, crop: null, ...placed(w, h, els) };
}

export function createSticker(
  s: Pick<StickerElement, 'stickerId' | 'source'> & Partial<Pick<StickerElement, 'uri' | 'glyph'>>,
  els: PageElement[],
  size = 96,
): StickerElement {
  return { id: shortId(), type: 'sticker', tint: null, ...s, ...placed(size, size, els) };
}

export function createTape(els: PageElement[], color = '#E8C27A', pattern: TapeElement['pattern'] = 'stripes'): TapeElement {
  return { id: shortId(), type: 'tape', color, pattern, opacity: 0.85, ...placed(130, 32, els), rotation: -8 };
}

export function createShape(shape: ShapeElement['shape'], els: PageElement[], fill = '#F3E8CE'): ShapeElement {
  const size = shape === 'stamp' ? { w: 120, h: 120 } : { w: 200, h: 140 };
  return {
    id: shortId(), type: 'shape', shape, fill, stroke: shape === 'stamp' ? '#7A1F2B' : null, strokeWidth: 2,
    label: shape === 'stamp' ? 'MEMORA' : undefined, ...placed(size.w, size.h, els),
  };
}

export function createDrawing(paths: DrawingElement['paths'], box: { x: number; y: number; width: number; height: number }, els: PageElement[]): DrawingElement {
  return {
    id: shortId(), type: 'drawing', paths, vw: box.width, vh: box.height, x: box.x, y: box.y, width: box.width, height: box.height,
    rotation: 0, z: nextZ(els), createdAt: now(), updatedAt: now(),
  };
}

export function createAudio(url: string, durationMs: number | undefined, els: PageElement[], publicId?: string): AudioElement {
  return { id: shortId(), type: 'audio', url, publicId, durationMs, label: 'Áudio', ...placed(220, 64, els) };
}

export function createVideo(url: string, els: PageElement[], posterUrl?: string, publicId?: string, durationMs?: number): VideoElement {
  return { id: shortId(), type: 'video', url, posterUrl, publicId, durationMs, ...placed(240, 160, els) };
}

/** Clona elementos para colar/duplicar: novo id, deslocamento e topo da pilha. */
export function cloneElements(src: PageElement[], els: PageElement[], offset = 14): PageElement[] {
  let z = nextZ(els);
  return [...src]
    .sort((a, b) => a.z - b.z)
    .map((e) => ({
      ...e,
      id: shortId(),
      x: Math.min(e.x + offset, PAGE_WIDTH - 24),
      y: Math.min(e.y + offset, PAGE_HEIGHT - 24),
      locked: false,
      authorId: undefined,
      z: z++,
      createdAt: now(),
      updatedAt: now(),
    }));
}

export const rotatePoint = (x: number, y: number, deg: number) => {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: x * c - y * s, y: x * s + y * c };
};

/** Encaixa a rotação em múltiplos de 45° quando próxima. */
export const snapAngle = (deg: number, tol = 4): number => {
  const n = ((deg % 360) + 360) % 360;
  const nearest = Math.round(n / 45) * 45;
  const out = Math.abs(n - nearest) <= tol ? nearest : n;
  return out > 180 ? out - 360 : out;
};

export interface Geometry {
  x: number; y: number; width: number; height: number; rotation: number;
}

/**
 * Aplica à geometria um deslocamento (dx,dy em unidades da página), escala uniforme
 * em torno do CENTRO e acréscimo de rotação. Função pura usada pelos gestos e pelo store.
 */
export function transformGeometry(
  g: Geometry,
  t: { dx?: number; dy?: number; scale?: number; dRot?: number },
): Geometry {
  const width = Math.min(MAX_SIZE, Math.max(MIN_SIZE, g.width * (t.scale ?? 1)));
  const k = width / g.width;
  const height = Math.min(MAX_SIZE, Math.max(MIN_SIZE, g.height * k));
  const cx = g.x + g.width / 2 + (t.dx ?? 0);
  const cy = g.y + g.height / 2 + (t.dy ?? 0);
  return {
    x: cx - width / 2,
    y: cy - height / 2,
    width,
    height,
    rotation: snapAngle(g.rotation + (t.dRot ?? 0)),
  };
}

/** Altera apenas a largura, mantendo fixa a borda esquerda no referencial rotacionado. */
export function resizeWidth(g: Geometry, newWidth: number): Geometry {
  const width = Math.min(MAX_SIZE, Math.max(MIN_SIZE, newWidth));
  const shift = rotatePoint((width - g.width) / 2, 0, g.rotation);
  const cx = g.x + g.width / 2 + shift.x;
  const cy = g.y + g.height / 2 + shift.y;
  return { ...g, width, x: cx - width / 2, y: cy - g.height / 2 };
}

/** Altura estimada de um texto (usada ao editar/redimensionar a largura). */
export function estimateTextHeight(t: Pick<TextElement, 'text' | 'fontSize' | 'width' | 'lineHeight'>): number {
  const charsPerLine = Math.max(1, Math.floor(t.width / (t.fontSize * 0.5)));
  const lines = t.text
    .split('\n')
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
  return Math.max(MIN_SIZE, Math.ceil(lines * t.fontSize * (t.lineHeight ?? 1.3) + 8));
}

/** Tipos cujo redimensionamento mantém a proporção. */
export const isUniformResize = (type: PageElement['type']): boolean =>
  type === 'image' || type === 'sticker' || type === 'drawing' || type === 'video';

/**
 * Redimensiona arrastando a alça do canto inferior-direito, mantendo FIXO o canto superior-esquerdo
 * no mundo (mesmo com rotação). `dx/dy` são o deslocamento da alça em unidades da página.
 */
export function resizeFromCorner(g: Geometry, dx: number, dy: number, uniform: boolean): Geometry {
  // Projeta o deslocamento no referencial local (desfaz a rotação).
  const local = rotatePoint(dx, dy, -g.rotation);
  let width: number;
  let height: number;
  if (uniform) {
    const wanted = Math.max((g.width + local.x) / g.width, (g.height + local.y) / g.height);
    const kMin = Math.max(MIN_SIZE / g.width, MIN_SIZE / g.height);
    const kMax = Math.min(MAX_SIZE / g.width, MAX_SIZE / g.height);
    const k = Math.min(kMax, Math.max(kMin, wanted));
    width = g.width * k;
    height = g.height * k;
  } else {
    width = Math.min(MAX_SIZE, Math.max(MIN_SIZE, g.width + local.x));
    height = Math.min(MAX_SIZE, Math.max(MIN_SIZE, g.height + local.y));
  }
  const cx = g.x + g.width / 2;
  const cy = g.y + g.height / 2;
  const tl = rotatePoint(-g.width / 2, -g.height / 2, g.rotation);
  const anchor = { x: cx + tl.x, y: cy + tl.y };
  const off = rotatePoint(width / 2, height / 2, g.rotation);
  return { x: anchor.x + off.x - width / 2, y: anchor.y + off.y - height / 2, width, height, rotation: g.rotation };
}

/**
 * Rotação pela alça superior. `v0` é o vetor centro→alça no início (em pontos de tela) e
 * `t` a translação do dedo; assim não precisamos medir a posição da página na tela.
 */
export function rotateFromHandle(g: Geometry, v0: { x: number; y: number }, t: { x: number; y: number }): Geometry {
  const vx = v0.x + t.x;
  const vy = v0.y + t.y;
  const deg = (Math.atan2(vy, vx) * 180) / Math.PI + 90;
  return { ...g, rotation: snapAngle(deg) };
}
