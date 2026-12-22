import { Image as RNImage, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Rect } from 'react-native-svg';
import { fonts, textures } from '@/theme';
import { optimizedUrl } from '@/features/media/cloudinary';
import type { Book, BookTheme, CloudImage } from '@/types/domain';

interface Props {
  title: string;
  subtitle?: string;
  theme: BookTheme;
  image?: CloudImage | null;
  width: number;
  /** Sobrescreve a altura padrão (proporção 1:1,38). */
  height?: number;
  shared?: boolean;
}

const fontFor = (k: string): string => (fonts as Record<string, string>)[k] ?? fonts.display;

const justifyFor = { top: 'flex-start', center: 'center', bottom: 'flex-end' } as const;

/** Cantoneiras em "L" nos quatro cantos. */
function cornersPath(x: number, y: number, w: number, h: number, len: number): string {
  return [
    `M${x} ${y + len} V${y} H${x + len}`,
    `M${x + w - len} ${y} H${x + w} V${y + len}`,
    `M${x + w} ${y + h - len} V${y + h} H${x + w - len}`,
    `M${x + len} ${y + h} H${x} V${y + h - len}`,
  ].join(' ');
}

/** Capa de livro: material + lombada + moldura + título gravado. Proporção 1:1,38. */
export function BookCover({ title, subtitle, theme, image, width, height: h, shared }: Props) {
  const height = h ?? width * 1.38;
  const s = width / 160; // fator de escala tipográfico
  const frame = theme.frame ?? 'double';
  const position = theme.titlePosition ?? 'top';
  const tex = theme.material === 'leather' ? textures.leather : theme.material === 'cloth' ? textures.cloth : textures.paper;
  return (
    <View
      style={{
        width, height, borderRadius: 4 * s + 2, borderTopLeftRadius: 2, borderBottomLeftRadius: 2,
        backgroundColor: theme.coverColor, overflow: 'hidden',
        shadowColor: '#3A1520', shadowOpacity: 0.28, shadowRadius: 12 * s, shadowOffset: { width: 2 * s, height: 7 * s }, elevation: 6,
      }}
    >
      {image ? <Image source={{ uri: optimizedUrl(image.url, width * 3) }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <RNImage source={tex} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: image ? 0.35 : 0.6 }]} />
      {image ? <LinearGradient colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.55)']} style={StyleSheet.absoluteFill} /> : null}

      {/* moldura gravada */}
      {!image && frame !== 'none' ? (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          {frame === 'corners' ? (
            <Path d={cornersPath(12 * s, 12 * s, width - 24 * s, height - 24 * s, 22 * s)} stroke={theme.accentColor} strokeWidth={1.4 * s} fill="none" opacity={0.9} />
          ) : (
            <Rect x={10 * s} y={10 * s} width={width - 20 * s} height={height - 20 * s} stroke={theme.accentColor} strokeWidth={1.2 * s} fill="none" opacity={0.85} />
          )}
          {frame === 'double' ? (
            <Rect x={14 * s} y={14 * s} width={width - 28 * s} height={height - 28 * s} stroke={theme.accentColor} strokeWidth={0.6 * s} fill="none" opacity={0.6} />
          ) : null}
        </Svg>
      ) : null}

      <View style={[styles.titleWrap, { paddingHorizontal: 22 * s, paddingVertical: 30 * s, justifyContent: justifyFor[position] }]}>
        <Text
          numberOfLines={3}
          style={{
            fontFamily: fontFor(theme.headingFont), fontSize: Math.max(11, 19 * s), lineHeight: Math.max(14, 24 * s),
            color: image ? '#FFF8E8' : theme.coverTextColor, textAlign: 'center',
            textShadowColor: image ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.25)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 },
          }}
        >
          {title || 'Sem título'}
        </Text>
        {!image && frame !== 'none' ? (
          <View style={{ marginTop: 8 * s, width: 28 * s, height: Math.max(1, s), backgroundColor: theme.accentColor, opacity: 0.8 }} />
        ) : null}
        {subtitle ? (
          <Text numberOfLines={2} style={{ marginTop: 6 * s, fontFamily: fonts.hand, fontSize: Math.max(10, 15 * s), color: image ? '#FFF1D6' : theme.accentColor, textAlign: 'center' }}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      {/* lombada */}
      <LinearGradient
        colors={['rgba(0,0,0,0.45)', 'rgba(0,0,0,0.12)', 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0)']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 16 * s }}
      />
      {/* fita marcadora de compartilhado */}
      {shared ? <View style={{ position: 'absolute', right: 14 * s, top: 0, width: 12 * s, height: 30 * s, backgroundColor: '#7A1F2B', borderBottomLeftRadius: 1, borderBottomRightRadius: 1 }} /> : null}
    </View>
  );
}

export const coverFromBook = (b: Book, width: number, shared?: boolean) => (
  <BookCover title={b.title} theme={b.theme} image={b.coverImage} width={width} shared={shared ?? b.isShared} />
);

const styles = StyleSheet.create({ titleWrap: { flex: 1, alignItems: 'center' } });
