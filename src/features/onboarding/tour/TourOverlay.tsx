import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MousePointerClick } from 'lucide-react-native';
import { Button, Text } from '@/components/ui';
import { colors, radius } from '@/theme';
import { getTourTarget, type TourNode } from './TourTarget';
import { tourSteps, useTour, type TourScreen, type TourStep } from './tourStore';

const DIM = 'rgba(36,12,20,0.74)';
const PAD = 8;

interface Rect { x: number; y: number; w: number; h: number }

function Spotlight({ step, index }: { step: TourStep; index: number }) {
  const insets = useSafeAreaInsets();
  const rootRef = useRef<TourNode>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [rect, setRect] = useState<Rect | null>(null);
  const [pulse] = useState(() => new Animated.Value(0));
  const finish = useTour((s) => s.finish);
  const next = useTour((s) => s.next);
  const last = index === tourSteps.length - 1;
  const passThrough = !!step.event || !!step.touch;

  // Anel que "respira" em volta do destaque.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  // Mede o alvo em relação a este overlay (dentro de um modal a origem não é a da janela).
  useEffect(() => {
    const target = step.target;
    if (!target) return undefined;
    let alive = true;
    const clear = () => setRect((prev) => (prev ? null : prev));
    const measure = () => {
      const t = getTourTarget(target);
      const r = rootRef.current;
      if (!t || !r) {
        clear();
        return;
      }
      r.measureInWindow((ox, oy) => {
        t.measureInWindow((x, y, w, h) => {
          if (!alive) return;
          if (w <= 0 || h <= 0) {
            clear();
            return;
          }
          const n = { x: x - ox, y: y - oy, w, h };
          setRect((p) => (p && Math.abs(p.x - n.x) < 1 && Math.abs(p.y - n.y) < 1 && Math.abs(p.w - n.w) < 1 && Math.abs(p.h - n.h) < 1 ? p : n));
        });
      });
    };
    const first = setTimeout(measure, 60);
    const timer = setInterval(measure, 250);
    return () => { alive = false; clearTimeout(first); clearInterval(timer); };
  }, [step.target]);

  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const hole = rect && size.w
    ? (() => {
        const x = Math.max(0, rect.x - PAD);
        const y = Math.max(0, rect.y - PAD);
        return { x, y, w: Math.max(0, Math.min(size.w - x, rect.w + PAD * 2)), h: Math.max(0, Math.min(size.h - y, rect.h + PAD * 2)) };
      })()
    : null;

  const onCta = () => {
    if (last) {
      finish();
      router.dismissTo('/(app)');
    } else {
      next();
    }
  };

  // Cartão: do lado do destaque com mais espaço; centralizado quando não há destaque.
  const card = (() => {
    if (!size.w) return { opacity: 0 } as const;
    if (!step.target) return { top: 0, bottom: 0, justifyContent: 'center' } as const;
    if (!hole || step.pin === 'bottom') return { bottom: insets.bottom + 16 } as const;
    const above = hole.y;
    const below = size.h - (hole.y + hole.h);
    return below >= above ? ({ top: hole.y + hole.h + 14 } as const) : ({ bottom: size.h - hole.y + 14 } as const);
  })();

  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });

  return (
    <View ref={rootRef} collapsable={false} style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={onLayout}>
      {size.w > 0 && !hole ? <View pointerEvents={step.target ? 'none' : 'auto'} style={[StyleSheet.absoluteFill, { backgroundColor: DIM }]} /> : null}

      {size.w > 0 && hole ? (
        <>
          <View style={[styles.abs, { top: 0, left: 0, width: size.w, height: hole.y, backgroundColor: DIM }]} />
          <View style={[styles.abs, { top: hole.y + hole.h, left: 0, width: size.w, height: size.h - hole.y - hole.h, backgroundColor: DIM }]} />
          <View style={[styles.abs, { top: hole.y, left: 0, width: hole.x, height: hole.h, backgroundColor: DIM }]} />
          <View style={[styles.abs, { top: hole.y, left: hole.x + hole.w, width: size.w - hole.x - hole.w, height: hole.h, backgroundColor: DIM }]} />
          {passThrough ? null : <View style={[styles.abs, { top: hole.y, left: hole.x, width: hole.w, height: hole.h }]} />}
          <Animated.View
            pointerEvents="none"
            style={[styles.ring, { top: hole.y, left: hole.x, width: hole.w, height: hole.h, opacity: ringOpacity }]}
          />
        </>
      ) : null}

      <View style={[styles.cardWrap, card]} pointerEvents="box-none">
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text variant="caption" style={{ color: colors.link }}>Passo {index + 1} de {tourSteps.length}</Text>
            {last ? null : (
              <Pressable onPress={finish} hitSlop={12} accessibilityRole="button" accessibilityLabel="Pular o tutorial">
                <Text variant="caption" style={{ color: colors.muted }}>Pular tutorial</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.progress}>
            <View style={[styles.progressFill, { width: `${((index + 1) / tourSteps.length) * 100}%` }]} />
          </View>
          <Text variant="heading" style={{ marginTop: 10 }}>{step.title}</Text>
          <Text variant="body" color={colors.brown} style={{ marginTop: 4 }}>{step.body}</Text>
          {step.event ? (
            <View style={styles.hint}>
              <MousePointerClick size={16} color={colors.primary} strokeWidth={1.5} />
              <Text variant="caption" style={{ color: colors.primary }}>Toque no que está em destaque para continuar</Text>
            </View>
          ) : (
            <Button title={step.cta ?? 'Continuar'} onPress={onCta} style={{ marginTop: 14 }} />
          )}
        </View>
      </View>
    </View>
  );
}

/** Mostra o passo atual do tour guiado quando ele pertence a esta tela. Renderize no fim de cada tela envolvida. */
export function TourOverlay({ screen }: { screen: TourScreen }) {
  const active = useTour((s) => s.active);
  const index = useTour((s) => s.index);
  const step = tourSteps[index];
  if (!active || !step || step.screen !== screen) return null;
  return <Spotlight key={step.id} step={step} index={index} />;
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  ring: { position: 'absolute', borderRadius: 18, borderWidth: 2, borderColor: colors.gold },
  cardWrap: { position: 'absolute', left: 16, right: 16 },
  card: {
    padding: 18, borderRadius: radius.lg, backgroundColor: colors.cream, borderWidth: 1, borderColor: colors.line,
    shadowColor: colors.shadow, shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 12,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progress: { height: 3, borderRadius: 2, backgroundColor: colors.line, marginTop: 8, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 2, backgroundColor: colors.primary },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
});
