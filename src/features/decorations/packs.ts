/**
 * Registro de pacotes de decorações.
 *
 * Para adicionar um novo pacote no futuro, basta criar um `StickerPack` e chamá-lo em
 * `registerPack(...)` (ou adicioná-lo à lista `packs`). Os pacotes podem ser:
 *  - 'glyph':  itens locais baseados em emoji/caractere (zero download);
 *  - 'remote': itens por URL (ex.: OpenMoji via CDN, unDraw, Icons8) — salvos como URL no elemento.
 */
export interface StickerItem {
  id: string;
  /** Emoji/caractere (pacotes locais). */
  glyph?: string;
  /** URL da imagem (pacotes remotos). */
  uri?: string;
  label: string;
  /** Palavras-chave para busca. */
  tags?: string[];
}

export interface StickerPack {
  id: string;
  name: string;
  category: 'flores' | 'natureza' | 'viagem' | 'amor' | 'celebração' | 'papelaria' | 'comida' | 'ilustrações';
  style: 'emoji' | 'ilustrado' | 'vetor';
  kind: 'glyph' | 'remote';
  source?: string;
  license?: string;
  items: StickerItem[];
}

const g = (id: string, glyph: string, label: string, tags: string[] = []): StickerItem => ({ id, glyph, label, tags });

/** OpenMoji (CC BY-SA 4.0). SVGs servidos pela CDN do jsDelivr a partir do pacote npm oficial. */
const OPENMOJI_BASE = 'https://cdn.jsdelivr.net/npm/openmoji@15.1.0/color/svg';
const om = (hex: string, label: string, tags: string[] = []): StickerItem => ({
  id: hex,
  uri: `${OPENMOJI_BASE}/${hex}.svg`,
  label,
  tags,
});

const localPacks: StickerPack[] = [
  {
    id: 'flores', name: 'Flores', category: 'flores', style: 'emoji', kind: 'glyph',
    items: [
      g('f1', '🌸', 'Flor de cerejeira'), g('f2', '🌷', 'Tulipa'), g('f3', '🌹', 'Rosa'), g('f4', '🌻', 'Girassol'),
      g('f5', '🌼', 'Margarida'), g('f6', '🌺', 'Hibisco'), g('f7', '🪻', 'Lavanda'), g('f8', '💐', 'Buquê'),
      g('f9', '🥀', 'Flor seca'), g('f10', '🪷', 'Lótus'), g('f11', '🍀', 'Trevo'), g('f12', '🌿', 'Ramo'),
    ],
  },
  {
    id: 'natureza', name: 'Natureza', category: 'natureza', style: 'emoji', kind: 'glyph',
    items: [
      g('n1', '🍂', 'Folhas secas'), g('n2', '🍁', 'Folha de bordo'), g('n3', '🌲', 'Pinheiro'), g('n4', '🌙', 'Lua'),
      g('n5', '⭐', 'Estrela'), g('n6', '☀️', 'Sol'), g('n7', '🌈', 'Arco-íris'), g('n8', '🦋', 'Borboleta'),
      g('n9', '🐝', 'Abelha'), g('n10', '🐚', 'Concha'), g('n11', '🪶', 'Pena'), g('n12', '🍄', 'Cogumelo'),
    ],
  },
  {
    id: 'viagem', name: 'Viagens', category: 'viagem', style: 'emoji', kind: 'glyph',
    items: [
      g('v1', '✈️', 'Avião'), g('v2', '🧳', 'Mala'), g('v3', '🗺️', 'Mapa'), g('v4', '🧭', 'Bússola'),
      g('v5', '📷', 'Câmera'), g('v6', '🏖️', 'Praia'), g('v7', '⛰️', 'Montanha'), g('v8', '🚂', 'Trem'),
      g('v9', '⛵', 'Veleiro'), g('v10', '🎫', 'Bilhete'), g('v11', '🏕️', 'Camping'), g('v12', '📍', 'Marcador'),
    ],
  },
  {
    id: 'amor', name: 'Amor e amizade', category: 'amor', style: 'emoji', kind: 'glyph',
    items: [
      g('a1', '❤️', 'Coração'), g('a2', '🧡', 'Coração laranja'), g('a3', '💌', 'Carta de amor'), g('a4', '💕', 'Corações'),
      g('a5', '💛', 'Coração amarelo'), g('a6', '💚', 'Coração verde'), g('a7', '🤍', 'Coração branco'), g('a8', '🫶', 'Mãos de coração'),
      g('a9', '💍', 'Aliança'), g('a10', '🥂', 'Brinde'), g('a11', '🧸', 'Ursinho'), g('a12', '🎀', 'Laço'),
    ],
  },
  {
    id: 'celebracao', name: 'Celebração', category: 'celebração', style: 'emoji', kind: 'glyph',
    items: [
      g('c1', '🎉', 'Confete'), g('c2', '🎂', 'Bolo'), g('c3', '🎈', 'Balão'), g('c4', '🎁', 'Presente'),
      g('c5', '✨', 'Brilho'), g('c6', '🎊', 'Festa'), g('c7', '🕯️', 'Vela'), g('c8', '🎄', 'Árvore de Natal'),
      g('c9', '🎆', 'Fogos'), g('c10', '🪅', 'Piñata'), g('c11', '🍾', 'Champanhe'), g('c12', '🏆', 'Troféu'),
    ],
  },
  {
    id: 'papelaria', name: 'Papelaria', category: 'papelaria', style: 'emoji', kind: 'glyph',
    items: [
      g('p1', '📌', 'Alfinete'), g('p2', '📎', 'Clipe'), g('p3', '✂️', 'Tesoura'), g('p4', '🖋️', 'Caneta-tinteiro'),
      g('p5', '📝', 'Nota'), g('p6', '🔖', 'Marcador'), g('p7', '📮', 'Caixa de correio'), g('p8', '🗝️', 'Chave antiga'),
      g('p9', '🕰️', 'Relógio'), g('p10', '📜', 'Pergaminho'), g('p11', '🪡', 'Agulha'), g('p12', '🧵', 'Linha'),
    ],
  },
  {
    id: 'comida', name: 'Comidinhas', category: 'comida', style: 'emoji', kind: 'glyph',
    items: [
      g('d1', '☕', 'Café'), g('d2', '🍰', 'Torta'), g('d3', '🍓', 'Morango'), g('d4', '🍋', 'Limão'),
      g('d5', '🥐', 'Croissant'), g('d6', '🍷', 'Vinho'), g('d7', '🍕', 'Pizza'), g('d8', '🧁', 'Cupcake'),
      g('d9', '🍒', 'Cerejas'), g('d10', '🫖', 'Bule'), g('d11', '🍯', 'Mel'), g('d12', '🥞', 'Panquecas'),
    ],
  },
];

const remotePacks: StickerPack[] = [
  {
    id: 'openmoji-flores', name: 'OpenMoji · Flores', category: 'flores', style: 'ilustrado', kind: 'remote',
    source: 'OpenMoji', license: 'CC BY-SA 4.0 — openmoji.org',
    items: [
      om('1F338', 'Flor de cerejeira', ['flor']), om('1F33B', 'Girassol'), om('1F339', 'Rosa'), om('1F337', 'Tulipa'),
      om('1F33C', 'Margarida'), om('1F33A', 'Hibisco'), om('1F490', 'Buquê'), om('1FAB7', 'Lótus'),
    ],
  },
  {
    id: 'openmoji-amor', name: 'OpenMoji · Amor', category: 'amor', style: 'ilustrado', kind: 'remote',
    source: 'OpenMoji', license: 'CC BY-SA 4.0 — openmoji.org',
    items: [
      om('2764', 'Coração'), om('1F48C', 'Carta de amor'), om('1F495', 'Dois corações'), om('1F496', 'Coração brilhante'),
      om('1F497', 'Coração crescente'), om('1F498', 'Coração com flecha'), om('1F9F8', 'Ursinho'), om('1F380', 'Laço'),
    ],
  },
  {
    id: 'openmoji-viagem', name: 'OpenMoji · Viagem', category: 'viagem', style: 'ilustrado', kind: 'remote',
    source: 'OpenMoji', license: 'CC BY-SA 4.0 — openmoji.org',
    items: [
      om('2708', 'Avião'), om('1F9F3', 'Mala'), om('1F5FA', 'Mapa'), om('1F9ED', 'Bússola'),
      om('1F4F7', 'Câmera'), om('1F3D6', 'Praia'), om('26F0', 'Montanha'), om('1F682', 'Locomotiva'),
    ],
  },
];

const registry: StickerPack[] = [...localPacks, ...remotePacks];

export const getPacks = (): StickerPack[] => registry;

/** Permite adicionar novos pacotes (ex.: baixados do Firestore/CDN) em tempo de execução. */
export function registerPack(pack: StickerPack): void {
  const i = registry.findIndex((p) => p.id === pack.id);
  if (i >= 0) registry[i] = pack;
  else registry.push(pack);
}

export const packCategories = (): string[] => Array.from(new Set(registry.map((p) => p.category)));

export function searchStickers(q: string): { pack: StickerPack; item: StickerItem }[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const out: { pack: StickerPack; item: StickerItem }[] = [];
  for (const pack of registry)
    for (const item of pack.items)
      if (item.label.toLowerCase().includes(t) || item.tags?.some((x) => x.includes(t))) out.push({ pack, item });
  return out;
}

// ---------- Fitas washi, papéis e texturas ----------
export const washiPalette: { color: string; pattern: 'solid' | 'stripes' | 'dots' | 'check'; label: string }[] = [
  { color: '#E8C27A', pattern: 'stripes', label: 'Mostarda listrada' },
  { color: '#D98B8B', pattern: 'dots', label: 'Rosa de bolinhas' },
  { color: '#9DAF8A', pattern: 'check', label: 'Verde xadrez' },
  { color: '#A9C1C9', pattern: 'stripes', label: 'Azul listrada' },
  { color: '#7A1F2B', pattern: 'solid', label: 'Bordô liso' },
  { color: '#F1E3B8', pattern: 'dots', label: 'Creme de bolinhas' },
  { color: '#C97B63', pattern: 'check', label: 'Terracota xadrez' },
  { color: '#5F6B3A', pattern: 'stripes', label: 'Oliva listrada' },
];

export const paperChips: { fill: string; label: string; shape: 'rect' | 'torn' | 'ellipse' }[] = [
  { fill: '#F3E8CE', label: 'Papel creme', shape: 'rect' },
  { fill: '#E3CFA6', label: 'Papel kraft', shape: 'torn' },
  { fill: '#F6D9D0', label: 'Papel rosado', shape: 'torn' },
  { fill: '#D9E2C8', label: 'Papel menta', shape: 'rect' },
  { fill: '#FFF8E1', label: 'Etiqueta', shape: 'ellipse' },
  { fill: '#C9D6DF', label: 'Papel azulado', shape: 'torn' },
];

export const backgroundSwatches = [
  '#FFFDF7', '#F3E8CE', '#E3CFA6', '#F6D9D0', '#D9E2C8', '#C9D6DF', '#E9D9A0', '#3A2418', '#7A1F2B', '#5F6B3A',
];
