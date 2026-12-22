import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { textures } from '@/theme';
import { PAGE_HEIGHT, PAGE_WIDTH, type BookTheme, type PageBackground, type PaperKind } from '@/types/domain';
import { Image as ExpoImage } from 'expo-image';

const paperTint: Record<PaperKind, string> = {
  cream: '#F3E8CE',
  white: '#FFFDF8',
  kraft: '#E3CFA6',
  grid: '#FFFBF0',
  lines: '#FFFBF0',
  dots: '#F9F0D8',
};

function Pattern({ kind }: { kind: PaperKind }) {
  if (kind === 'lines') {
    return (
      <Svg width={PAGE_WIDTH} height={PAGE_HEIGHT} style={StyleSheet.absoluteFill}>
        {Array.from({ length: Math.floor(PAGE_HEIGHT / 26) }, (_, i) => (
          <Line key={i} x1={0} x2={PAGE_WIDTH} y1={60 + i * 26} y2={60 + i * 26} stroke="#9DB4C0" strokeOpacity={0.45} strokeWidth={1} />
        ))}
        <Line x1={46} x2={46} y1={0} y2={PAGE_HEIGHT} stroke="#C97B63" strokeOpacity={0.4} strokeWidth={1} />
      </Svg>
    );
  }
  if (kind === 'grid') {
    const step = 20;
    return (
      <Svg width={PAGE_WIDTH} height={PAGE_HEIGHT} style={StyleSheet.absoluteFill}>
        {Array.from({ length: Math.floor(PAGE_WIDTH / step) + 1 }, (_, i) => (
          <Line key={`v${i}`} x1={i * step} x2={i * step} y1={0} y2={PAGE_HEIGHT} stroke="#8FA3A8" strokeOpacity={0.25} strokeWidth={0.6} />
        ))}
        {Array.from({ length: Math.floor(PAGE_HEIGHT / step) + 1 }, (_, i) => (
          <Line key={`h${i}`} x1={0} x2={PAGE_WIDTH} y1={i * step} y2={i * step} stroke="#8FA3A8" strokeOpacity={0.25} strokeWidth={0.6} />
        ))}
      </Svg>
    );
  }
  if (kind === 'dots') {
    const step = 20;
    const dots: React.ReactNode[] = [];
    for (let x = step; x < PAGE_WIDTH; x += step)
      for (let y = step; y < PAGE_HEIGHT; y += step) dots.push(<Circle key={`${x}-${y}`} cx={x} cy={y} r={1.1} fill="#8A7560" fillOpacity={0.45} />);
    return (
      <Svg width={PAGE_WIDTH} height={PAGE_HEIGHT} style={StyleSheet.absoluteFill}>
        <Rect width={0} height={0} />
        {dots}
      </Svg>
    );
  }
  return null;
}

interface Props {
  theme: BookTheme;
  background: PageBackground;
  /** Lado da encadernação: dá sombra interna junto à lombada. */
  gutter?: 'left' | 'right' | 'none';
}

/** Superfície da página em coordenadas lógicas: cor + padrão + textura + sombra de lombada. */
export function PaperSurface({ theme, background, gutter = 'none' }: Props) {
  const paper = background.paper ?? theme.paper;
  const base = background.kind === 'color' && background.color ? background.color : theme.paperColor || paperTint[paper];
  const showPattern = background.kind === 'theme' || background.kind === 'texture';
  return (
    <View style={[styles.fill, { backgroundColor: base }]} pointerEvents="none">
      {showPattern ? <Pattern kind={paper} /> : null}
      {background.kind === 'image' && background.image ? (
        <ExpoImage
          source={{ uri: background.image.url }}
          style={[StyleSheet.absoluteFill, { opacity: background.opacity ?? 1 }]}
          contentFit="cover"
        />
      ) : null}
      <Image source={textures.paper} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.15 }]} />
      {gutter !== 'none' ? (
        <LinearGradient
          colors={gutter === 'left' ? ['rgba(60,35,15,0.0)', 'rgba(60,35,15,0.28)'] : ['rgba(60,35,15,0.28)', 'rgba(60,35,15,0.0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.gutter, gutter === 'left' ? { right: 0 } : { left: 0 }]}
        />
      ) : null}
    </View>
  );
}

const ABS_FILL = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;

const styles = StyleSheet.create({
  fill: { ...ABS_FILL, overflow: 'hidden' },
  gutter: { position: 'absolute', top: 0, bottom: 0, width: 36 },
});
