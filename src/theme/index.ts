import { colors } from './colors';

export { colors, swatches, bookPalettes } from './colors';
export { fonts, fontAssets, textFontOptions, type FontKey } from './fonts';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 6, md: 12, lg: 20, pill: 999 } as const;

/** Sombra "papel sobre mesa": difusa, baixa e com um fio de vinho, nunca preta pura. */
export const shadow = {
  soft: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  lifted: {
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
} as const;

export const textures = {
  paper: require('../../assets/textures/paper.png'),
  leather: require('../../assets/textures/leather.png'),
  cloth: require('../../assets/textures/cloth.png'),
} as const;
