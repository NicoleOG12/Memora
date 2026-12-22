import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image as RNImage, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, useExclusiveGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { fonts, textures } from '@/theme';
import { PageView } from '@/features/pages/render/PageView';
import { BookCover } from '@/features/books/components/BookCover';
import { PAGE_ASPECT, type Book, type Page } from '@/types/domain';
import { toRoman } from '@/lib/utils';
import { centerShift, lastPosition, sidesAt, type Side } from '../lib/spreads';

interface Props {
  book: Book;
  pages: Page[];
  /** Posição atual (0 = capa). Controlado pelo pai. */
  position: number;
  onPositionChange: (k: number) => void;
  /** Toque no miolo de uma página (não nas bordas). */
  onTapPage?: (pageIndex: number) => void;
  /** Renderiza páginas de cápsula do tempo ainda bloqueadas. */
  renderLocked?: (page: Page, width: number) => React.ReactNode;
  width: number;
}

const DURATION = 520;

/** Fora do render: o relógio é lido num helper, não durante a renderização. */
function isSealedNow(page: Page): boolean {
  return !!page.sealed && !!page.unlockAt && page.unlockAt > Date.now();
}

function pageNumber(theme: Book['theme'], index: number): string {
  const n = index + 1;
  switch (theme.numbering) {
    case 'roman': return toRoman(n);
    case 'ornate': return `— ${n} —`;
    case 'none': return '';
    default: return `${n}`;
  }
}

interface FaceProps {
  side: Side;
  pages: Page[];
  book: Book;
  w: number;
  h: number;
  gutter: 'left' | 'right';
  renderLocked?: Props['renderLocked'];
}

/** Uma face (um lado do livro). Sem gestos: quem captura toques é o detector do livro. */
const SideFace = memo(function SideFace({ side, pages, book, w, h, gutter, renderLocked }: FaceProps) {
  if (side.kind === 'none') return <View style={{ width: w, height: h }} />;

  if (side.kind === 'cover') {
    return <BookCover title={book.title} subtitle={book.description} theme={book.theme} image={book.coverImage} width={w} height={h} shared={book.isShared} />;
  }

  if (side.kind === 'backcover') {
    const tex = book.theme.material === 'leather' ? textures.leather : book.theme.material === 'cloth' ? textures.cloth : textures.paper;
    return (
      <View style={{ width: w, height: h, backgroundColor: book.theme.coverColor, borderRadius: 3, overflow: 'hidden' }}>
        <RNImage source={tex} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.5 }]} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: h * 0.08 }}>
          <Text style={{ fontFamily: fonts.hand, color: book.theme.accentColor, fontSize: w * 0.08 }}>Memora</Text>
        </View>
      </View>
    );
  }

  if (side.kind === 'inside' || side.kind === 'blank') {
    return (
      <View style={{ width: w, height: h, backgroundColor: book.theme.paperColor }}>
        <RNImage source={textures.paper} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.15 }]} />
        {side.kind === 'inside' ? <View style={[StyleSheet.absoluteFill, { backgroundColor: book.theme.coverColor, opacity: 0.12 }]} /> : null}
        <LinearGradient
          colors={gutter === 'left' ? ['rgba(60,35,15,0)', 'rgba(60,35,15,0.28)'] : ['rgba(60,35,15,0.28)', 'rgba(60,35,15,0)']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', top: 0, bottom: 0, width: w * 0.1, [gutter === 'left' ? 'right' : 'left']: 0 }}
        />
      </View>
    );
  }

  const page = pages[side.index];
  if (!page) return <View style={{ width: w, height: h }} />;
  const locked = isSealedNow(page);
  const num = pageNumber(book.theme, side.index);
  const edge = gutter === 'left' ? 'left' : 'right';
  return (
    <View style={{ width: w, height: h }}>
      {locked && renderLocked ? (
        renderLocked(page, w)
      ) : (
        <PageView theme={book.theme} background={page.background} elements={page.elements} width={w} gutter={gutter} interactive={true} />
      )}
      {page.bookmarked ? <View style={[styles.ribbon, { [edge]: w * 0.1 }]} /> : null}
      {num ? (
        <Text
          style={{
            position: 'absolute', bottom: h * 0.025, [edge]: w * 0.1,
            fontFamily: fonts.displayItalic, fontSize: Math.max(9, w * 0.04), color: 'rgba(90,60,35,0.7)',
          }}
        >
          {num}
        </Text>
      ) : null}
    </View>
  );
});

/**
 * Livro aberto com duas páginas e virada realista.
 *
 * O espalhamento ATUAL fica estático ao fundo. A folha que vira é um cartão com duas faces
 * (frente = página que sai; verso = página que chega ao lado oposto), girado em Y em torno da
 * lombada com `perspective`. Atrás dele fica revelado o espalhamento de DESTINO.
 */
function OpenBookImpl({ book, pages, position, onPositionChange, onTapPage, renderLocked, width }: Props) {
  const { height: winH } = useWindowDimensions();
  const n = pages.length;
  const last = lastPosition(n);

  const pageW = Math.min(width / 2, winH * 0.6 * PAGE_ASPECT);
  const pageH = pageW / PAGE_ASPECT;

  /** 0 = parado; (0,1] = virando para frente; [-1,0) = para trás. */
  const turn = useSharedValue(0);
  const busy = useRef(false);
  const dragging = useRef<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const [view, setView] = useState({ from: position, to: position });

  // Sincroniza mudanças externas de posição (índice, miniaturas) quando não há animação.
  useEffect(() => {
    if (!busy.current) {
      turn.set(0);
      setView({ from: position, to: position });
    }
  }, [position, turn]);

  const finish = useCallback(
    (to: number) => {
      busy.current = false;
      dragging.current = null;
      onPositionChange(to);
      turn.set(0);
      setView({ from: to, to });
    },
    [onPositionChange, turn],
  );

  const go = useCallback(
    (dir: 1 | -1) => {
      if (busy.current) return;
      const to = Math.min(last, Math.max(0, position + dir));
      if (to === position) return;
      busy.current = true;
      setView({ from: position, to });
      Haptics.selectionAsync().catch(() => undefined);
      turn.set(
        withTiming(dir, { duration: DURATION, easing: Easing.inOut(Easing.cubic) }, (done) => {
          'worklet';
          if (done) scheduleOnRN(finish, to);
        }),
      );
    },
    [finish, last, position, turn],
  );

  const pan = usePanGesture({
    runOnJS: true,
    activeOffsetX: [-12, 12],
    failOffsetY: [-28, 28],
    onUpdate: (e) => {
      if (!dragging.current) {
        if (busy.current) return;
        const dir: 1 | -1 = e.translationX < 0 ? 1 : -1;
        const to = Math.min(last, Math.max(0, position + dir));
        if (to === position) return;
        dragging.current = { dir, from: position, to };
        busy.current = true;
        setView({ from: position, to });
      }
      const d = dragging.current;
      const against = e.translationX * d.dir > 0;
      const progress = against ? 0 : Math.min(1, Math.abs(e.translationX) / (pageW * 1.1));
      turn.set(d.dir * progress);
    },
    onDeactivate: (e) => {
      const d = dragging.current;
      if (!d) return;
      const progress = Math.abs(turn.get());
      const flick = Math.abs(e.velocityX) > 600 && e.velocityX * d.dir < 0;
      if (progress > 0.35 || flick) {
        Haptics.selectionAsync().catch(() => undefined);
        turn.set(
          withTiming(d.dir, { duration: DURATION * (1 - progress) + 120, easing: Easing.out(Easing.cubic) }, (done) => {
            'worklet';
            if (done) scheduleOnRN(finish, d.to);
          }),
        );
      } else {
        turn.set(
          withTiming(0, { duration: 240 }, (done) => {
            'worklet';
            if (done) scheduleOnRN(finish, d.from);
          }),
        );
      }
    },
  });

  // Toque: capa/contracapa viram; bordas viram; miolo seleciona a página tocada.
  const tap = useTapGesture({
    runOnJS: true,
    onDeactivate: (e) => {
      if (busy.current) return;
      if (position === 0) return go(1);
      if (position === last) return go(-1);
      const total = pageW * 2;
      if (e.x < total * 0.12) return go(-1);
      if (e.x > total * 0.88) return go(1);
      const sides = sidesAt(position, n);
      const side = e.x < pageW ? sides.left : sides.right;
      if (side.kind === 'page') onTapPage?.(side.index);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);

  const { from, to } = view;
  const cur = useMemo(() => sidesAt(from, n), [from, n]);
  const dest = useMemo(() => sidesAt(to, n), [to, n]);
  const forward = to >= from;

  const face = { pages, book, w: pageW, h: pageH, renderLocked };
  const staticLeft = forward ? cur.left : dest.left;
  const staticRight = forward ? dest.right : cur.right;
  const flipFront = forward ? cur.right : cur.left;
  const flipBack = forward ? dest.left : dest.right;

  const shiftFrom = centerShift(from, n);
  const shiftTo = centerShift(to, n);

  const container = useAnimatedStyle(() => {
    const p = Math.min(1, Math.abs(turn.value));
    const shift = interpolate(p, [0, 1], [shiftFrom, shiftTo], Extrapolation.CLAMP);
    return { transform: [{ translateX: shift * (pageW / 2) }] };
  });

  const closed = shiftFrom !== 0 && shiftTo === shiftFrom;

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[{ width: pageW * 2, height: pageH, alignSelf: 'center' }, container]}>
        <View style={[styles.bookShadow, { width: pageW * 2, height: pageH }]} pointerEvents="none" />
        {!closed ? <View style={[styles.stack, { left: -3, width: pageW * 2 + 6, height: pageH + 4 }]} pointerEvents="none" /> : null}

        <View style={{ flexDirection: 'row', width: pageW * 2, height: pageH }}>
          <View style={{ width: pageW, height: pageH }}>
            <SideFace side={staticLeft} gutter="left" {...face} />
          </View>
          <View style={{ width: pageW, height: pageH }}>
            <SideFace side={staticRight} gutter="right" {...face} />
          </View>
        </View>

        <FlipLeaf
          turn={turn}
          forward={forward}
          pageW={pageW}
          pageH={pageH}
          front={<SideFace side={flipFront} gutter={forward ? 'right' : 'left'} {...face} />}
          back={<SideFace side={flipBack} gutter={forward ? 'left' : 'right'} {...face} />}
        />

        {!closed ? (
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(40,22,8,0)', 'rgba(40,22,8,0.35)', 'rgba(40,22,8,0)']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={{ position: 'absolute', left: pageW - 10, width: 20, top: 0, bottom: 0 }}
          />
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}

interface LeafProps {
  turn: SharedValue<number>;
  forward: boolean;
  pageW: number;
  pageH: number;
  front: React.ReactNode;
  back: React.ReactNode;
}

/** Folha rotativa de duas faces com sombreamento dinâmico. */
function FlipLeaf({ turn, forward, pageW, pageH, front, back }: LeafProps) {
  const progress = () => {
    'worklet';
    return Math.min(1, Math.abs(turn.value));
  };

  // Pivô na lombada: ao avançar, a borda ESQUERDA da folha direita; ao voltar, a borda DIREITA da esquerda.
  const leaf = useAnimatedStyle(() => {
    const t = progress();
    const angle = interpolate(t, [0, 1], [0, 180]);
    const sign = forward ? -1 : 1;
    const pivot = forward ? -pageW / 2 : pageW / 2;
    return {
      opacity: t === 0 ? 0 : 1,
      transform: [{ perspective: 1600 }, { translateX: pivot }, { rotateY: `${sign * angle}deg` }, { translateX: -pivot }],
    };
  });
  const frontStyle = useAnimatedStyle(() => ({ opacity: progress() < 0.5 ? 1 : 0 }));
  const backStyle = useAnimatedStyle(() => ({ opacity: progress() >= 0.5 ? 1 : 0 }));
  const shade = useAnimatedStyle(() => ({ opacity: interpolate(progress(), [0, 0.5, 1], [0, 0.35, 0], Extrapolation.CLAMP) }));
  const cast = useAnimatedStyle(() => ({ opacity: interpolate(progress(), [0, 0.5, 1], [0, 0.45, 0], Extrapolation.CLAMP) }));

  const left = forward ? pageW : 0;
  return (
    <>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, height: pageH, width: pageW, left }, cast]}>
        <LinearGradient
          colors={forward ? ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'] : ['rgba(0,0,0,0)', 'rgba(0,0,0,0.5)']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, left, width: pageW, height: pageH }, leaf]}>
        <Animated.View style={[StyleSheet.absoluteFill, frontStyle]}>{front}</Animated.View>
        {/* O verso é espelhado para ficar legível depois da rotação de 180°. */}
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scaleX: -1 }] }, backStyle]}>{back}</Animated.View>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, shade]}>
          <LinearGradient
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']}
            start={{ x: forward ? 0 : 1, y: 0 }} end={{ x: forward ? 1 : 0, y: 0 }} style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </Animated.View>
    </>
  );
}

export const OpenBook = memo(OpenBookImpl);

const styles = StyleSheet.create({
  bookShadow: {
    position: 'absolute', top: 6, left: 0, backgroundColor: 'rgba(0,0,0,0.0)',
    shadowColor: '#14060c', shadowOpacity: 0.5, shadowRadius: 22, shadowOffset: { width: 0, height: 14 },
  },
  stack: { position: 'absolute', top: 2, backgroundColor: '#E9DCC0', borderRadius: 2, borderWidth: 0.5, borderColor: 'rgba(90,60,35,0.4)' },
  ribbon: { position: 'absolute', top: 0, width: 14, height: 46, backgroundColor: '#7A1F2B', borderBottomLeftRadius: 1, borderBottomRightRadius: 1 },
});
