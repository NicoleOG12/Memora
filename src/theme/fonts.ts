import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_700Bold,
} from '@expo-google-fonts/playfair-display';
import { Lora_400Regular, Lora_400Regular_Italic, Lora_500Medium } from '@expo-google-fonts/lora';
import { Caveat_500Medium, Caveat_700Bold } from '@expo-google-fonts/caveat';
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';

/** Arquivos de fonte carregados no boot (expo-font). */
export const fontAssets = {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_400Regular_Italic,
  PlayfairDisplay_700Bold,
  Lora_400Regular,
  Lora_400Regular_Italic,
  Lora_500Medium,
  Caveat_500Medium,
  Caveat_700Bold,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
  SpecialElite_400Regular,
};

export const fonts = {
  display: 'PlayfairDisplay_700Bold',
  displayRegular: 'PlayfairDisplay_400Regular',
  displayItalic: 'PlayfairDisplay_400Regular_Italic',
  serif: 'Lora_400Regular',
  serifItalic: 'Lora_400Regular_Italic',
  serifMedium: 'Lora_500Medium',
  hand: 'Caveat_500Medium',
  handBold: 'Caveat_700Bold',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
  type: 'SpecialElite_400Regular',
} as const;

export type FontKey = keyof typeof fonts;

/** Fontes disponíveis para o usuário aplicar em textos nas páginas. */
export const textFontOptions: { key: FontKey; label: string }[] = [
  { key: 'display', label: 'Playfair' },
  { key: 'displayItalic', label: 'Playfair Itálico' },
  { key: 'serif', label: 'Lora' },
  { key: 'serifItalic', label: 'Lora Itálico' },
  { key: 'hand', label: 'Caveat' },
  { key: 'handBold', label: 'Caveat Negrito' },
  { key: 'type', label: 'Máquina de escrever' },
  { key: 'sans', label: 'DM Sans' },
  { key: 'sansBold', label: 'DM Sans Negrito' },
];
