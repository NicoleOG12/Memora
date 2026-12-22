import type { BookTheme, PageBackground, PaperKind, ThemeId } from '@/types/domain';

export interface ThemePreset {
  id: ThemeId;
  name: string;
  tagline: string;
  theme: BookTheme;
}

const base = {
  headingFont: 'display',
  bodyFont: 'serif',
  numbering: 'arabic',
  frame: 'double',
  titlePosition: 'top',
} as const;

export const themePresets: ThemePreset[] = [
  {
    id: 'vintage',
    name: 'Vintage',
    tagline: 'Couro envelhecido e papel marfim',
    theme: {
      id: 'vintage', coverColor: '#5B3A29', coverTextColor: '#F5E9CF', accentColor: '#C9A24D',
      material: 'leather', paper: 'cream', paperColor: '#F7EFDC', ...base, numbering: 'roman',
    },
  },
  {
    id: 'romantic',
    name: 'Romântico',
    tagline: 'Vinho profundo e dourado suave',
    theme: {
      id: 'romantic', coverColor: '#7B2D3B', coverTextColor: '#F3D5CF', accentColor: '#D9B27C',
      material: 'cloth', paper: 'white', paperColor: '#FFFDF7', ...base, headingFont: 'displayItalic', bodyFont: 'serifItalic', numbering: 'ornate', titlePosition: 'center',
    },
  },
  {
    id: 'minimal',
    name: 'Minimalista',
    tagline: 'Linho claro, calma e espaço',
    theme: {
      id: 'minimal', coverColor: '#E8DFCF', coverTextColor: '#3A2F25', accentColor: '#3B2A20',
      material: 'paper', paper: 'white', paperColor: '#FFFFFF', ...base, headingFont: 'sans', bodyFont: 'sans', frame: 'none', titlePosition: 'bottom',
    },
  },
  {
    id: 'nature',
    name: 'Natureza',
    tagline: 'Verde-musgo e folhas prensadas',
    theme: {
      id: 'nature', coverColor: '#2F4A3A', coverTextColor: '#F5E9CF', accentColor: '#E8C98A',
      material: 'cloth', paper: 'kraft', paperColor: '#EBDDBB', ...base, frame: 'corners', titlePosition: 'center',
    },
  },
  {
    id: 'travel',
    name: 'Viagens',
    tagline: 'Papel kraft e carimbos de passaporte',
    theme: {
      id: 'travel', coverColor: '#B5654A', coverTextColor: '#FFFFFF', accentColor: '#F0E6D2',
      material: 'leather', paper: 'kraft', paperColor: '#EBDDBB', ...base, headingFont: 'type', bodyFont: 'type', frame: 'corners',
    },
  },
  {
    id: 'retro',
    name: 'Retrô',
    tagline: 'Anos 70, mostarda e petróleo',
    theme: {
      id: 'retro', coverColor: '#2F5D62', coverTextColor: '#F5E9CF', accentColor: '#E8C98A',
      material: 'cloth', paper: 'dots', paperColor: '#F7EFDC', ...base, headingFont: 'handBold', bodyFont: 'type', frame: 'simple', titlePosition: 'center',
    },
  },
  {
    id: 'scrapbook',
    name: 'Scrapbook',
    tagline: 'Papéis soltos, fitas e rabiscos',
    theme: {
      id: 'scrapbook', coverColor: '#D8A7A0', coverTextColor: '#3A2F25', accentColor: '#8FA58B',
      material: 'paper', paper: 'grid', paperColor: '#FFFDF7', ...base, headingFont: 'handBold', bodyFont: 'hand', numbering: 'none', frame: 'simple', titlePosition: 'center',
    },
  },
  {
    id: 'midnight',
    name: 'Meia-noite',
    tagline: 'Azul-marinho e prata discreta',
    theme: {
      id: 'midnight', coverColor: '#26384F', coverTextColor: '#F0E6D2', accentColor: '#B9BEC4',
      material: 'leather', paper: 'cream', paperColor: '#FFFDF7', ...base, headingFont: 'displayItalic', frame: 'double', titlePosition: 'center',
    },
  },
  {
    id: 'blush',
    name: 'Rosé',
    tagline: 'Rosa antigo e verde-sálvia',
    theme: {
      id: 'blush', coverColor: '#E7B7A8', coverTextColor: '#3A2F25', accentColor: '#7B2D3B',
      material: 'cloth', paper: 'white', paperColor: '#F6E4DE', ...base, headingFont: 'displayItalic', bodyFont: 'serif', frame: 'simple', titlePosition: 'bottom',
    },
  },
];

export const getPreset = (id: ThemeId): ThemePreset =>
  themePresets.find((t) => t.id === id) ?? themePresets[0];

export const paperOptions: { key: PaperKind; label: string }[] = [
  { key: 'cream', label: 'Creme' },
  { key: 'white', label: 'Branco' },
  { key: 'kraft', label: 'Kraft' },
  { key: 'lines', label: 'Pautado' },
  { key: 'grid', label: 'Quadriculado' },
  { key: 'dots', label: 'Pontilhado' },
];

/** Combinações prontas de fonte (título + texto), no lugar de duas listas longas. */
export const fontPairs: { key: string; label: string; heading: string; body: string }[] = [
  { key: 'classic', label: 'Clássica', heading: 'display', body: 'serif' },
  { key: 'romantic', label: 'Romântica', heading: 'displayItalic', body: 'serifItalic' },
  { key: 'modern', label: 'Moderna', heading: 'sans', body: 'sans' },
  { key: 'handmade', label: 'Manuscrita', heading: 'handBold', body: 'hand' },
  { key: 'typewriter', label: 'Datilografada', heading: 'type', body: 'type' },
  { key: 'mixed', label: 'Mista', heading: 'handBold', body: 'serif' },
];

export const defaultPageBackground = (): PageBackground => ({ kind: 'theme', opacity: 1 });
