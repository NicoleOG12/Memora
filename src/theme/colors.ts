export const colors = {
  // Superfícies (do fundo para o mais elevado): creme levemente rosado, como papel envelhecido
  cream: '#F8F3EE',
  offWhite: '#FDFAF7',
  paper: '#FFFDFB',
  beige: '#F0E6DF',
  sand: '#E3D5CB',
  tan: '#A8948C',

  // Texto: marrons com um fio de vinho, para combinar com a cor principal
  brown: '#5E4147',
  darkBrown: '#3A2227',
  ink: '#2E2024',
  muted: '#81696F',
  line: '#EBDFD8',

  // Ação principal: vinho profundo sobre creme
  primary: '#6B2737',
  primaryPressed: '#561E2C',
  onPrimary: '#FBF3EE',
  /** Tom suave do vinho para fundos de seleção (chips, ícones ativos). */
  primarySoft: 'rgba(107,39,55,0.08)',
  primaryBorder: 'rgba(107,39,55,0.35)',
  /** Cor de links e destaques de texto (contraste ≥ 4,5:1 sobre o creme). */
  link: '#8A3347',
  accent: '#B0596B',

  // Estados
  danger: '#B3372F',
  dangerBg: '#F9E9E6',
  success: '#4F6B46',
  successBg: '#EBF0E5',
  infoBg: '#F6EDE7',

  // Marcadores e detalhes do livro
  burgundy: '#7A2434',
  burgundyDark: '#5A1B27',
  olive: '#5B6B3F',
  oliveDark: '#434C28',
  gold: '#B8924A',
  shadow: '#3A1520',
} as const;

/** Paletas curadas para personalizar o livro: tons harmônicos, sem cores "gritantes". */
export const bookPalettes = {
  cover: [
    '#5B3A29', '#7B2D3B', '#B5654A', '#D8A7A0', '#2F4A3A', '#8A9A78',
    '#26384F', '#2F5D62', '#3B3B3F', '#E8DFCF', '#F2E8D5', '#C9A58C',
  ],
  title: [
    '#F5E9CF', '#FFFFFF', '#E8C98A', '#F3D5CF', '#2B1D14', '#3A2F25',
  ],
  accent: [
    '#C9A24D', '#D9B27C', '#B9BEC4', '#E7B7A8', '#8FA58B', '#F0E6D2', '#B3452F', '#3B2A20',
  ],
  paper: [
    '#FFFFFF', '#FFFDF7', '#F7EFDC', '#F0E2C2', '#EBDDBB', '#F6E4DE', '#E3EBDD', '#DDE6EC',
  ],
} as const;

/** Paleta oferecida nos seletores de cor do editor. */
export const swatches = [
  '#2B1D14', '#6B4429', '#7A1F2B', '#5F6B3A', '#B8924A', '#D6C3A0',
  '#F6EFE0', '#FFFFFF', '#2F4858', '#8C5A7A', '#C97B63', '#E2B6A6',
  '#9DAF8A', '#E9D9A0', '#A9C1C9', '#111111',
];
