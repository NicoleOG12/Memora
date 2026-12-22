import { memo, useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle, Defs, G, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Pause, Play } from 'lucide-react-native';
import { colors, fonts } from '@/theme';
import { optimizedUrl } from '@/features/media/cloudinary';
import { DrawingPaths } from './brushes';
import type {
  AudioElement,
  DrawingElement,
  ImageElement,
  PageElement,
  ShapeElement,
  StickerElement,
  TapeElement,
  TextElement,
  VideoElement,
} from '@/types/domain';

export function fontFamilyFor(key: string): string {
  return (fonts as Record<string, string>)[key] ?? fonts.serif;
}

// ---------------- Texto ----------------
function TextBody({ el }: { el: TextElement }) {
  return (
    <View style={[styles.fill, el.background ? { backgroundColor: el.background, padding: 6, borderRadius: 2 } : null]}>
      <Text
        style={{
          fontFamily: fontFamilyFor(el.fontKey),
          fontSize: el.fontSize,
          color: el.color,
          textAlign: el.align,
          lineHeight: el.fontSize * (el.lineHeight ?? 1.3),
        }}
      >
        {el.text}
      </Text>
    </View>
  );
}

// ---------------- Imagem ----------------
function ImageBody({ el, width, height }: { el: ImageElement; width: number; height: number }) {
  const uri = optimizedUrl(el.image.url, Math.min(1200, width * 3));
  const crop = el.crop;
  const frame = el.frame;
  const inset = frame === 'polaroid' ? 8 : frame === 'white' ? 6 : frame === 'film' ? 14 : 0;
  const bottom = frame === 'polaroid' ? 34 : inset;
  const innerW = width - inset * 2;
  const innerH = height - inset - bottom;

  // Recorte: a imagem é desenhada maior e deslocada dentro de uma janela com overflow oculto.
  const imgStyle = crop
    ? {
        position: 'absolute' as const,
        width: innerW / crop.w,
        height: innerH / crop.h,
        left: -(crop.x * innerW) / crop.w,
        top: -(crop.y * innerH) / crop.h,
      }
    : ABS_FILL;

  return (
    <View
      style={[
        styles.fill,
        frame !== 'none' && {
          backgroundColor: frame === 'film' ? '#1b1410' : el.borderColor ?? '#FFFDF7',
          shadowColor: '#2A1708',
          shadowOpacity: 0.28,
          shadowRadius: 5,
          shadowOffset: { width: 0, height: 2 },
          elevation: 3,
        },
        frame === 'round' && { borderRadius: Math.min(width, height) / 2, overflow: 'hidden' },
      ]}
    >
      <View
        style={{
          position: 'absolute', left: inset, top: inset, width: innerW, height: innerH, overflow: 'hidden',
          borderRadius: frame === 'round' ? Math.min(innerW, innerH) / 2 : 0,
        }}
      >
        <Image source={{ uri }} style={imgStyle} contentFit="cover" transition={150} />
      </View>
      {frame === 'tape' ? (
        <View style={[styles.tapeTop, { left: width / 2 - 28 }]} />
      ) : null}
      {frame === 'film' ? (
        <>
          {Array.from({ length: Math.max(2, Math.floor(height / 18)) }, (_, i) => (
            <View key={i} style={[styles.hole, { left: 3, top: 6 + i * 18 }]} />
          ))}
          {Array.from({ length: Math.max(2, Math.floor(height / 18)) }, (_, i) => (
            <View key={`r${i}`} style={[styles.hole, { right: 3, top: 6 + i * 18 }]} />
          ))}
        </>
      ) : null}
      {el.caption ? (
        <Text
          numberOfLines={1}
          style={{
            position: 'absolute', bottom: frame === 'polaroid' ? 7 : 2, left: 6, right: 6, textAlign: 'center',
            fontFamily: fonts.hand, fontSize: frame === 'polaroid' ? 19 : 15, color: frame === 'none' ? '#fff' : colors.brown,
          }}
        >
          {el.caption}
        </Text>
      ) : null}
    </View>
  );
}

// ---------------- Adesivo ----------------
function StickerBody({ el, width, height }: { el: StickerElement; width: number; height: number }) {
  if (el.source === 'remote' && el.uri) {
    return <Image source={{ uri: el.uri }} style={styles.fill} contentFit="contain" tintColor={el.tint ?? undefined} />;
  }
  return (
    <View style={[styles.fill, styles.center]}>
      <Text style={{ fontSize: Math.min(width, height) * 0.78, lineHeight: Math.min(width, height) * 0.95, textAlign: 'center' }}>
        {el.glyph}
      </Text>
    </View>
  );
}

// ---------------- Washi tape ----------------
function TapeBody({ el, width, height }: { el: TapeElement; width: number; height: number }) {
  const id = `tp-${el.id}`;
  return (
    <Svg width={width} height={height} style={{ opacity: el.opacity ?? 0.85 }}>
      <Defs>
        {el.pattern === 'stripes' ? (
          <Pattern id={id} width={10} height={10} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <Rect width={10} height={10} fill={el.color} />
            <Rect width={4} height={10} fill="#FFFFFF" opacity={0.55} />
          </Pattern>
        ) : el.pattern === 'dots' ? (
          <Pattern id={id} width={12} height={12} patternUnits="userSpaceOnUse">
            <Rect width={12} height={12} fill={el.color} />
            <Circle cx={6} cy={6} r={2.2} fill="#FFFFFF" opacity={0.7} />
          </Pattern>
        ) : el.pattern === 'check' ? (
          <Pattern id={id} width={12} height={12} patternUnits="userSpaceOnUse">
            <Rect width={12} height={12} fill={el.color} />
            <Rect width={6} height={6} fill="#FFFFFF" opacity={0.5} />
            <Rect x={6} y={6} width={6} height={6} fill="#FFFFFF" opacity={0.5} />
          </Pattern>
        ) : null}
      </Defs>
      {/* bordas serrilhadas nas pontas */}
      <Path
        d={`M3 0 H${width - 3} l-3 ${height / 6} l3 ${height / 6} l-3 ${height / 6} l3 ${height / 6} l-3 ${height / 6} l3 ${height / 6} H3 l3 -${height / 6} l-3 -${height / 6} l3 -${height / 6} l-3 -${height / 6} l3 -${height / 6} l-3 -${height / 6} Z`}
        fill={el.pattern === 'solid' ? el.color : `url(#${id})`}
      />
    </Svg>
  );
}

// ---------------- Formas / carimbo / papel rasgado ----------------
function tornPath(w: number, h: number): string {
  const step = 14;
  let d = `M0 6`;
  for (let x = step; x <= w; x += step) d += ` L${x} ${(x / step) % 2 ? 0 : 7}`;
  d += ` L${w} ${h - 6}`;
  for (let x = w - step; x >= 0; x -= step) d += ` L${x} ${(x / step) % 2 ? h : h - 7}`;
  return `${d} Z`;
}

function ShapeBody({ el, width, height }: { el: ShapeElement; width: number; height: number }) {
  if (el.shape === 'stamp') {
    const c = el.stroke ?? colors.burgundy;
    const r = Math.min(width, height) / 2 - 4;
    return (
      <Svg width={width} height={height} style={{ opacity: 0.88 }}>
        <Circle cx={width / 2} cy={height / 2} r={r} stroke={c} strokeWidth={3} fill="none" strokeDasharray="1 0" />
        <Circle cx={width / 2} cy={height / 2} r={r - 7} stroke={c} strokeWidth={1.2} fill="none" />
        <SvgText x={width / 2} y={height / 2 + 5} fill={c} fontSize={Math.max(11, r / 3)} fontWeight="bold" textAnchor="middle" fontFamily={fonts.type}>
          {el.label ?? ''}
        </SvgText>
      </Svg>
    );
  }
  return (
    <Svg width={width} height={height}>
      <G>
        {el.shape === 'ellipse' ? (
          <Rect x={0} y={0} width={width} height={height} rx={Math.min(width, height) / 2} fill={el.fill} stroke={el.stroke ?? 'none'} strokeWidth={el.strokeWidth ?? 0} />
        ) : el.shape === 'torn' ? (
          <Path d={tornPath(width, height)} fill={el.fill} stroke={el.stroke ?? 'none'} strokeWidth={el.strokeWidth ?? 0} />
        ) : (
          <Rect x={0} y={0} width={width} height={height} fill={el.fill} stroke={el.stroke ?? 'none'} strokeWidth={el.strokeWidth ?? 0} />
        )}
      </G>
    </Svg>
  );
}

// ---------------- Desenho ----------------
function DrawingBody({ el, width, height }: { el: DrawingElement; width: number; height: number }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${el.vw} ${el.vh}`}>
      <DrawingPaths paths={el.paths} />
    </Svg>
  );
}

// ---------------- Áudio ----------------
function AudioBody({ el, interactive }: { el: AudioElement; interactive: boolean }) {
  const player = useAudioPlayer({ uri: el.url });
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (status.didJustFinish) player.seekTo(0).catch(() => undefined);
  }, [status.didJustFinish, player]);

  const toggle = async () => {
    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      if (status.playing) {
        player.pause();
      } else {
        player.play();
      }
    } catch (e) {
      console.warn('Erro ao reproduzir áudio:', e);
    }
  };

  const dur = status.duration || (el.durationMs ?? 0) / 1000;
  const pct = dur ? Math.min(1, status.currentTime / dur) : 0;
  return (
    <View style={[styles.fill, styles.audio]}>
      <Pressable
        disabled={!interactive}
        onPress={toggle}
        style={styles.playBtn}
        hitSlop={12}
        accessibilityLabel={status.playing ? 'Pausar áudio' : 'Tocar áudio'}
      >
        {status.playing ? <Pause size={18} color="#FBEFD9" /> : <Play size={18} color="#FBEFD9" />}
      </Pressable>
      <View style={{ flex: 1, gap: 4 }}>
        <Text numberOfLines={1} style={{ fontFamily: fonts.hand, fontSize: 18, color: colors.brown }}>{el.label ?? 'Áudio'}</Text>
        <View style={styles.track}><View style={[styles.trackFill, { width: `${pct * 100}%` }]} /></View>
      </View>
    </View>
  );
}

// ---------------- Vídeo ----------------
function VideoStatic({ el }: { el: VideoElement }) {
  return (
    <View style={[styles.fill, styles.center, { backgroundColor: '#1b1410', borderRadius: 3, overflow: 'hidden' }]}>
      {el.posterUrl ? <Image source={{ uri: el.posterUrl }} style={styles.fill} contentFit="cover" /> : null}
      <View style={[styles.playBtn, { position: 'absolute' }]}><Play size={18} color="#FBEFD9" /></View>
    </View>
  );
}

function VideoBody({ el, interactive }: { el: VideoElement; interactive: boolean }) {
  const player = useVideoPlayer({ uri: el.url }, (p) => {
    p.loop = false;
  });
  return (
    <View style={[styles.fill, { backgroundColor: '#000', borderRadius: 3, overflow: 'hidden' }]}>
      <VideoView player={player} style={styles.fill} contentFit="cover" nativeControls={interactive} fullscreenOptions={{ enable: interactive }} />
    </View>
  );
}

interface Props {
  el: PageElement;
  /** Permite reproduzir áudio/vídeo (leitor) — no editor desabilitamos para não conflitar com gestos. */
  interactive?: boolean;
}

function ElementBodyImpl({ el, interactive = false }: Props) {
  switch (el.type) {
    case 'text': return <TextBody el={el} />;
    case 'image': return <ImageBody el={el} width={el.width} height={el.height} />;
    case 'sticker': return <StickerBody el={el} width={el.width} height={el.height} />;
    case 'tape': return <TapeBody el={el} width={el.width} height={el.height} />;
    case 'shape': return <ShapeBody el={el} width={el.width} height={el.height} />;
    case 'drawing': return <DrawingBody el={el} width={el.width} height={el.height} />;
    case 'audio': return <AudioBody el={el} interactive={interactive} />;
    case 'video': return interactive ? <VideoBody el={el} interactive /> : <VideoStatic el={el} />;
  }
}

export const ElementBody = memo(ElementBodyImpl);

const ABS_FILL = { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 } as const;

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  center: { alignItems: 'center', justifyContent: 'center' },
  tapeTop: { position: 'absolute', top: -8, width: 56, height: 18, backgroundColor: 'rgba(232,194,122,0.75)', transform: [{ rotate: '-4deg' }] },
  hole: { position: 'absolute', width: 7, height: 9, borderRadius: 1.5, backgroundColor: '#F3E8CE' },
  audio: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, backgroundColor: '#F4E9CF',
    borderWidth: 1, borderColor: colors.sand, borderRadius: 32,
    shadowColor: '#2A1708', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  playBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.burgundy, alignItems: 'center', justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(107,68,41,0.2)', overflow: 'hidden' },
  trackFill: { height: 4, backgroundColor: colors.burgundy },
});
