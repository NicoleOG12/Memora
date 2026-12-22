import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Svg, Path, Rect, Defs, RadialGradient, Stop, Circle } from 'react-native-svg';
import { colors, fonts } from '@/theme';
import { GoldParticles } from '@/components/GoldParticles';
import { useSplashStore } from '@/components/splashState';
import {
  BOOK_H,
  BOOK_W,
  BRAND,
  COVER_PATH,
  FRAME,
  HEART,
  HEART_PATH,
  SPINE_PATH,
  UNDERLINE,
} from '@/components/ui/BookLogo';

const GOLD = BRAND.gold;
const BOOK_RED = BRAND.cover;
const BOOK_SPINE = BRAND.spine;

/** Tempo mínimo de exibição da animação de entrada. */
const INTRO_MS = 3000;
const EXIT_MS = 450;

// Geometria do livro: vem de BookLogo (fonte única da marca)
const FRAME_PERIMETER = 2 * (FRAME.w + FRAME.h) - (8 - 2 * Math.PI) * FRAME.r;

const AnimatedRect = Animated.createAnimatedComponent(Rect);

const TITLE = 'Memora'.split('');

function Letter({ char, index, reduce }: { char: string; index: number; reduce: boolean }) {
  const p = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce) return;
    p.value = withDelay(1150 + index * 90, withTiming(1, { duration: 550, easing: Easing.out(Easing.cubic) }));
  }, [p, index, reduce]);

  const style = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ translateY: interpolate(p.value, [0, 1], [18, 0]) }],
  }));

  return <Animated.Text style={[styles.letter, style]}>{`${char}\u00A0`}</Animated.Text>;
}

interface Props {
  /** O app já pode ser exibido (fontes carregadas e autenticação resolvida). */
  ready: boolean;
  /** Primeiro layout concluído: é seguro esconder a splash nativa. */
  onShown: () => void;
  /** Animação de saída concluída: o componente pode ser desmontado. */
  onDone: () => void;
}

/**
 * Splash animada: o livro surge, a moldura se desenha, o coração "bate" e o nome aparece letra a letra.
 * Fica sobre o app até a animação mínima terminar e o app estar pronto; então dissolve.
 */
export function AnimatedSplash({ ready, onShown, onDone }: Props) {
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const bookW = Math.min(Math.round(width * 0.46), 200);
  const bookH = Math.round((bookW * BOOK_H) / BOOK_W);
  const haloSize = bookW * 2.6;

  const [introDone, setIntroDone] = useState(false);

  const book = useSharedValue(reduce ? 1 : 0);
  const frame = useSharedValue(reduce ? 1 : 0);
  const heart = useSharedValue(reduce ? 1 : 0);
  const beat = useSharedValue(1);
  const halo = useSharedValue(reduce ? 1 : 0);
  const orn = useSharedValue(reduce ? 1 : 0);
  const tagline = useSharedValue(reduce ? 1 : 0);
  const exit = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    const out = Easing.out(Easing.cubic);
    book.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.back(1.2)) });
    halo.value = withDelay(200, withTiming(1, { duration: 1200, easing: out }));
    frame.value = withDelay(500, withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.cubic) }));
    heart.value = withDelay(1000, withSpring(1, { damping: 8, stiffness: 150, mass: 0.8 }));
    beat.value = withDelay(
      1700,
      withSequence(
        withTiming(1.16, { duration: 170 }),
        withTiming(1, { duration: 220 }),
        withTiming(1.1, { duration: 150 }),
        withTiming(1, { duration: 260 }),
      ),
    );
    orn.value = withDelay(1900, withTiming(1, { duration: 700, easing: out }));
    tagline.value = withDelay(2200, withTiming(1, { duration: 700, easing: out }));
  }, [reduce, book, halo, frame, heart, beat, orn, tagline]);

  useEffect(() => {
    const id = setTimeout(() => setIntroDone(true), reduce ? 500 : INTRO_MS);
    return () => clearTimeout(id);
  }, [reduce]);

  useEffect(() => {
    if (!ready || !introDone) return;
    useSplashStore.getState().reveal();

    exit.value = withTiming(1, { duration: EXIT_MS, easing: Easing.in(Easing.quad) }, (finished) => {
      if (finished) scheduleOnRN(onDone);
    });
  }, [ready, introDone, exit, onDone]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + exit.value * 0.06 }] }));

  const bookStyle = useAnimatedStyle(() => ({
    opacity: interpolate(book.value, [0, 0.6], [0, 1], 'clamp'),
    transform: [
      { translateY: interpolate(book.value, [0, 1], [40, 0]) },
      { scale: interpolate(book.value, [0, 1], [0.85, 1]) },
      { rotate: `${interpolate(book.value, [0, 1], [-4, 0])}deg` },
    ],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: halo.value,
    transform: [{ scale: interpolate(halo.value, [0, 1], [0.6, 1]) }],
  }));

  const frameProps = useAnimatedProps(() => ({
    strokeDashoffset: FRAME_PERIMETER * (1 - frame.value),
  }));

  const heartStyle = useAnimatedStyle(() => ({
    opacity: interpolate(heart.value, [0, 0.4], [0, 1], 'clamp'),
    transform: [{ scale: heart.value * beat.value }],
  }));

  const groundStyle = useAnimatedStyle(() => ({
    opacity: interpolate(book.value, [0, 1], [0, 1], 'clamp'),
    transform: [{ scaleX: interpolate(book.value, [0, 1], [0.5, 1]) }],
  }));

  const ornLineLeft = useAnimatedStyle(() => ({
    opacity: orn.value,
    transform: [{ translateX: 0 }, { scaleX: orn.value }],
  }));
  const ornHeart = useAnimatedStyle(() => ({
    opacity: orn.value,
    transform: [{ scale: orn.value }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: tagline.value,
    transform: [{ translateY: interpolate(tagline.value, [0, 1], [8, 0]) }],
  }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, rootStyle]} onLayout={onShown}>
      <GoldParticles reduce={reduce} />

      <Animated.View style={[styles.content, contentStyle]}>
        <View style={{ width: bookW, height: bookH }}>
          {/* Halo dourado atrás do livro */}
          <Animated.View
            pointerEvents="none"
            style={[
              { position: 'absolute', width: haloSize, height: haloSize },
              { left: -(haloSize - bookW) / 2, top: -(haloSize - bookH) / 2 },
              haloStyle,
            ]}
          >
            <Svg width={haloSize} height={haloSize}>
              <Defs>
                <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={GOLD} stopOpacity={0.32} />
                  <Stop offset="0.55" stopColor={GOLD} stopOpacity={0.1} />
                  <Stop offset="1" stopColor={GOLD} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Circle cx={haloSize / 2} cy={haloSize / 2} r={haloSize / 2} fill="url(#halo)" />
            </Svg>
          </Animated.View>

          <Animated.View style={[StyleSheet.absoluteFill, bookStyle]}>
            <Svg width={bookW} height={bookH} viewBox={`0 0 ${BOOK_W} ${BOOK_H}`}>
              {/* Capa */}
              <Path d={COVER_PATH} fill={BOOK_RED} />
              {/* Lombada */}
              <Path d={SPINE_PATH} fill={BOOK_SPINE} />
              <Path d="M52 0 V546" stroke={GOLD} strokeWidth={1.5} opacity={0.7} />
              {/* Moldura dourada que se desenha */}
              <AnimatedRect
                x={FRAME.x}
                y={FRAME.y}
                width={FRAME.w}
                height={FRAME.h}
                rx={FRAME.r}
                fill="none"
                stroke={GOLD}
                strokeWidth={3}
                strokeLinecap="round"
                strokeDasharray={FRAME_PERIMETER}
                animatedProps={frameProps}
              />
              <Path d={`M${UNDERLINE.x1} ${UNDERLINE.y} H${UNDERLINE.x2}`} stroke={GOLD} strokeWidth={3} strokeLinecap="round" />
            </Svg>

            {/* Coração: camada própria para poder pulsar a partir do centro */}
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  left: (HEART.x / BOOK_W) * bookW,
                  top: (HEART.y / BOOK_H) * bookH,
                  width: (HEART.w / BOOK_W) * bookW,
                  height: (HEART.h / BOOK_W) * bookW,
                },
                heartStyle,
              ]}
            >
              <Svg width="100%" height="100%" viewBox={`0 0 ${HEART.w} ${HEART.h}`}>
                <Path d={HEART_PATH} fill={GOLD} />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>

        {/* Sombra no chão */}
        <Animated.View style={[styles.ground, { width: bookW * 0.85 }, groundStyle]} />

        {/* Nome do app */}
        <View style={styles.title} accessibilityRole="header" accessibilityLabel="Memora">
          {TITLE.map((c, i) => (
            <Letter key={i} char={c} index={i} reduce={reduce} />
          ))}
        </View>

        {/* Ornamento */}
        <View style={styles.ornament}>
          <Animated.View style={[styles.ornLine, ornLineLeft, { transformOrigin: 'right center' }]} />
          <Animated.View style={ornHeart}>
            <Svg width={18} height={16} viewBox={`0 0 ${HEART.w} ${HEART.h}`}>
              <Path d={HEART_PATH} fill={GOLD} />
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.ornLine, ornLineLeft, { transformOrigin: 'left center' }]} />
        </View>

        <Animated.Text style={[styles.tagline, taglineStyle]}>Suas memórias, em um só lugar</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  content: { alignItems: 'center' },
  ground: { height: 10, borderRadius: 5, marginTop: 18, backgroundColor: 'rgba(58,21,32,0.1)' },
  title: { flexDirection: 'row', marginTop: 20 },
  // O Android recorta o texto na área de conteúdo (o padding não conta), e o traço da Caveat passa do
  // avanço do glifo. Por isso cada letra leva um NBSP à direita; a margem negativa devolve o espaçamento.
  letter: {
    fontFamily: fonts.handBold,
    fontSize: 68,
    lineHeight: 90,
    color: BOOK_RED,
    marginRight: -12,
  },
  ornament: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  ornLine: { width: 56, height: 2, borderRadius: 1, backgroundColor: GOLD },
  tagline: {
    fontFamily: fonts.displayItalic,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    marginTop: 16,
    letterSpacing: 0.3,
  },
});
