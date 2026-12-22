import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowRight, Camera, Mic, PenLine, Users, type LucideIcon } from 'lucide-react-native';
import { Button, Ornament, PaperBackground, Text } from '@/components/ui';
import { GoldParticles } from '@/components/GoldParticles';
import { useSplashStore } from '@/components/splashState';
import { colors, fonts, radius } from '@/theme';
import { BookCover } from '@/features/books/components/BookCover';
import { getPreset } from '@/features/books/themes';
import type { ThemeId } from '@/types/domain';

/** Entra suavemente (sobe e aparece) quando `go` fica verdadeiro. */
function Reveal({ go, delay, from = 18, style, children }: { go: boolean; delay: number; from?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);

  useEffect(() => {
    if (!go) return;
    p.set(reduce ? 1 : withDelay(delay, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) })));
  }, [go, delay, reduce, p]);

  const anim = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: interpolate(p.get(), [0, 1], [from, 0]) }],
  }));
  return <Animated.View style={[anim, style]}>{children}</Animated.View>;
}

interface CoverSpec {
  id: ThemeId;
  title: string;
  /** Deslocamento horizontal em múltiplos da largura da capa. */
  dx: number;
  tilt: number;
  /** Quanto a capa fica mais baixa que a do meio, em múltiplos da largura. */
  drop: number;
  delay: number;
}

const COVERS: CoverSpec[] = [
  { id: 'vintage', title: 'Vovó Alice', dx: -0.74, tilt: -9, drop: 0.12, delay: 500 },
  { id: 'nature', title: 'Trilhas', dx: 0.74, tilt: 9, drop: 0.12, delay: 650 },
  { id: 'romantic', title: 'Nosso livro', dx: 0, tilt: 0, drop: 0, delay: 350 },
];

/** Capa que cai no lugar com uma mola e depois flutua devagar. */
function FloatingCover({ spec, go, width }: { spec: CoverSpec; go: boolean; width: number }) {
  const reduce = useReducedMotion();
  const enter = useSharedValue(0);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (!go) return;
    if (reduce) {
      enter.set(1);
      return;
    }
    enter.set(withDelay(spec.delay, withSpring(1, { damping: 13, stiffness: 110, mass: 0.9 })));
    const half = 2000 + (spec.delay % 500);
    bob.set(
      withDelay(
        spec.delay + 900,
        withRepeat(
          withSequence(
            withTiming(1, { duration: half, easing: Easing.inOut(Easing.sin) }),
            withTiming(0, { duration: half, easing: Easing.inOut(Easing.sin) }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [go, reduce, spec.delay, enter, bob]);

  const anim = useAnimatedStyle(() => ({
    opacity: interpolate(enter.get(), [0, 0.45], [0, 1], 'clamp'),
    transform: [
      { translateX: spec.dx * width * interpolate(enter.get(), [0, 1], [0.3, 1]) },
      { translateY: spec.drop * width + interpolate(enter.get(), [0, 1], [70, 0]) + interpolate(bob.get(), [0, 1], [0, -7]) },
      { rotate: `${interpolate(enter.get(), [0, 1], [0, spec.tilt])}deg` },
      { scale: interpolate(enter.get(), [0, 1], [0.8, 1]) },
    ],
  }));

  const book = getPreset(spec.id);
  return (
    <Animated.View style={[styles.cover, { left: '50%', marginLeft: -width / 2 }, spec.dx === 0 && { zIndex: 2 }, anim]}>
      <BookCover title={spec.title} theme={book.theme} width={width} />
    </Animated.View>
  );
}

const FEATURES: { icon: LucideIcon; label: string }[] = [
  { icon: Camera, label: 'Fotos' },
  { icon: Mic, label: 'Sons' },
  { icon: PenLine, label: 'Desenhos' },
  { icon: Users, label: 'A dois' },
];

/**
 * Primeira tela para quem não está logado: apresenta o app com capas flutuando,
 * e leva ao cadastro (ação principal) ou ao login. A animação só começa quando a splash dissolve.
 */
export function WelcomeScreen() {
  const reduce = useReducedMotion();
  const go = useSplashStore((s) => s.revealed);
  const { width, height } = useWindowDimensions();

  const coverW = Math.round(Math.min(width * 0.3, height * 0.16, 130));
  const stageH = Math.round(coverW * 1.38 + coverW * 0.12 + 28);

  return (
    <PaperBackground>
      <GoldParticles reduce={reduce} />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} bounces={false} showsVerticalScrollIndicator={false}>
          <View style={styles.top}>
            <Reveal go={go} delay={0} from={10}>
              <Text style={styles.wordmark} accessibilityRole="header" accessibilityLabel="Memora">{'\u00A0Memora\u00A0'}</Text>
            </Reveal>
            <Reveal go={go} delay={150} from={6}>
              <Ornament width={140} color={colors.accent} />
            </Reveal>
          </View>

          <View style={[styles.stage, { height: stageH }]}>
            {COVERS.map((c) => (
              <FloatingCover key={c.id} spec={c} go={go} width={coverW} />
            ))}
          </View>

          <View style={styles.copy}>
            <Reveal go={go} delay={750}>
              <Text variant="title" center style={{ fontSize: 28, lineHeight: 35 }}>Suas memórias, num livro de verdade</Text>
            </Reveal>
            <Reveal go={go} delay={900}>
              <Text variant="body" center color={colors.muted} style={{ maxWidth: 320, marginTop: 8 }}>
                Junte fotos, textos, sons e desenhos e folheie cada momento especial como num livro de papel.
              </Text>
            </Reveal>
            <View style={styles.chips}>
              {FEATURES.map((f, i) => (
                <Reveal key={f.label} go={go} delay={1050 + i * 90} from={10} style={styles.chipWrap}>
                  <View style={styles.chip}>
                    <f.icon size={14} color={colors.primary} strokeWidth={1.7} />
                    <Text style={styles.chipText} numberOfLines={1}>{f.label}</Text>
                  </View>
                </Reveal>
              ))}
            </View>
          </View>

          <Reveal go={go} delay={1400} style={styles.actions}>
            <Button title="Criar minha conta" icon={ArrowRight} onPress={() => router.push('/(auth)/register')} />
            <Button title="Já tenho conta · Entrar" kind="ghost" onPress={() => router.push('/(auth)/login')} />
            <Text variant="caption" center>Grátis e leva menos de um minuto</Text>
          </Reveal>
        </ScrollView>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 16, gap: 8 },
  top: { alignItems: 'center' },
  // O NBSP dos dois lados evita que a Caveat seja cortada nas pontas e mantém o nome centralizado.
  wordmark: { fontFamily: fonts.handBold, fontSize: 56, lineHeight: 72, color: colors.primary },
  stage: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  cover: { position: 'absolute', top: 0 },
  copy: { alignItems: 'center' },
  // As quatro etiquetas ficam sempre na mesma linha; em telas estreitas elas encolhem em vez de quebrar.
  chips: { flexDirection: 'row', flexWrap: 'nowrap', justifyContent: 'center', gap: 6, marginTop: 16, width: '100%' },
  chipWrap: { flexShrink: 1 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 7,
    borderRadius: radius.pill, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.brown, flexShrink: 1 },
  actions: { gap: 6, marginTop: 8 },
});
