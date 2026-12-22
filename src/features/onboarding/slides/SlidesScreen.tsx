/**
 * Tutorial em slides (9 passos). Não faz mais parte do fluxo do app (o cadastro usa o tour guiado em `../tour`),
 * mas fica preservado aqui para ser reaproveitado na landing page.
 */
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowRight, Check, type LucideIcon } from 'lucide-react-native';
import { Button, Ornament, PaperBackground, Text } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';
import { updateMyProfile } from '@/features/auth/authService';
import { BookCover } from '@/features/books/components/BookCover';
import { getPreset } from '@/features/books/themes';
import { tutorialSteps, type TutorialStep } from './slides';

/** Ilustração do passo: capas reais dos modelos ou um ícone grande com ícones menores ao redor. */
function Illustration({ step, size }: { step: TutorialStep; size: number }) {
  const Icon = step.icon;
  if (step.covers) {
    const n = step.covers.length;
    const coverW = n === 1 ? size * 0.42 : size * 0.3;
    return (
      <View style={[styles.illu, { height: size * 0.72 }]}>
        <View style={styles.coverRow}>
          {step.covers.map((c, i) => {
            const mid = (n - 1) / 2;
            const tilt = n === 1 ? 0 : (i - mid) * 7;
            return (
              <View key={c.id} style={{ transform: [{ rotate: `${tilt}deg` }, { translateY: Math.abs(i - mid) * 8 }], marginHorizontal: n === 1 ? 0 : -6 }}>
                <BookCover title={c.title} theme={getPreset(c.id).theme} width={coverW} />
              </View>
            );
          })}
        </View>
      </View>
    );
  }
  const r = size * 0.3;
  const badges = step.badges.slice(0, 4);
  // posições fixas ao redor do círculo central
  const slots = [
    { top: 0, left: size * 0.1 },
    { top: size * 0.04, right: size * 0.1 },
    { bottom: size * 0.02, left: size * 0.16 },
    { bottom: size * 0.06, right: size * 0.14 },
  ];
  return (
    <View style={[styles.illu, { height: size * 0.72 }]}>
      <View style={[styles.halo, { width: r * 2.5, height: r * 2.5, borderRadius: r * 1.25 }]} />
      <View style={[styles.core, { width: r * 1.6, height: r * 1.6, borderRadius: r * 0.8 }]}>
        <Icon size={r * 0.8} color={colors.onPrimary} strokeWidth={1.2} />
      </View>
      {badges.map((B: LucideIcon, i) => (
        <View key={i} style={[styles.badge, slots[i]]}>
          <B size={18} color={colors.primary} strokeWidth={1.4} />
        </View>
      ))}
    </View>
  );
}

function Slide({ step, width, height }: { step: TutorialStep; width: number; height: number }) {
  const illuSize = Math.min(width - 48, height * 0.42, 340);
  return (
    <View style={{ width, paddingHorizontal: 24 }}>
      <View style={{ alignItems: 'center', paddingTop: 4 }}>
        <Illustration step={step} size={illuSize} />
      </View>
      <Text variant="title" center style={{ fontSize: 28, lineHeight: 34, marginTop: 4 }}>{step.title}</Text>
      <Text variant="body" center color={colors.muted} style={{ marginTop: 8, marginBottom: 14 }}>{step.lead}</Text>
      <View style={{ gap: 10 }}>
        {step.points.map((p) => {
          const P = p.icon;
          return (
            <View key={p.title} style={styles.point}>
              <View style={styles.pointIcon}><P size={18} color={colors.primary} strokeWidth={1.5} /></View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.darkBrown }}>{p.title}</Text>
                <Text variant="caption" style={{ fontSize: 13.5, lineHeight: 19 }}>{p.text}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/**
 * Tutorial de boas-vindas. Abre sozinho após o cadastro (`onboarded === false`) e pode ser revisto pelo perfil
 * (`?replay=1`), caso em que apenas fecha, sem alterar o perfil.
 */
export function TutorialScreen({ replay = false }: { replay?: boolean }) {
  const { width, height } = useWindowDimensions();
  const listRef = useRef<FlatList<TutorialStep>>(null);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  const last = tutorialSteps.length - 1;
  const isLast = index === last;

  const finish = async () => {
    if (saving) return;
    if (replay) { router.back(); return; }
    setSaving(true);
    try {
      await updateMyProfile({ onboarded: true });
    } catch {
      // Sem conexão: segue para a estante mesmo assim; o tutorial pode reaparecer na próxima abertura.
    } finally {
      router.replace('/(app)');
    }
  };

  const goTo = (i: number) => {
    listRef.current?.scrollToIndex({ index: i, animated: true });
    setIndex(i);
  };

  const next = () => {
    Haptics.selectionAsync().catch(() => undefined);
    if (isLast) void finish();
    else goTo(index + 1);
  };

  /** Sincroniza o indicador quando o usuário desliza com o dedo. */
  const onSwipeEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    setIndex(Math.min(last, Math.max(0, i)));
  };

  return (
    <PaperBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.top}>
          <Text variant="caption">{index + 1} de {tutorialSteps.length}</Text>
          {!isLast ? (
            <Pressable onPress={() => { void finish(); }} hitSlop={12} accessibilityRole="button" accessibilityLabel="Pular tutorial" style={styles.skip}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.link }}>{replay ? 'Fechar' : 'Pular'}</Text>
            </Pressable>
          ) : null}
        </View>

        <FlatList
          ref={listRef}
          data={tutorialSteps}
          keyExtractor={(s) => s.key}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onSwipeEnd}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          renderItem={({ item }) => <Slide step={item} width={width} height={height} />}
          style={{ flex: 1 }}
        />

        <View style={styles.footer}>
          <View style={styles.dots} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: tutorialSteps.length, now: index + 1 }}>
            {tutorialSteps.map((s, i) => (
              <Pressable key={s.key} onPress={() => goTo(i)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Ir para o passo ${i + 1}`}>
                <View style={[styles.dot, i === index && styles.dotOn]} />
              </Pressable>
            ))}
          </View>
          {isLast ? <Ornament width={120} color={colors.accent} /> : null}
          <Button
            title={isLast ? (replay ? 'Concluir' : 'Começar meu primeiro livro') : 'Continuar'}
            icon={isLast ? Check : ArrowRight}
            onPress={next}
            loading={saving}
          />
        </View>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, minHeight: 48 },
  skip: { minHeight: 44, justifyContent: 'center' },
  illu: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  coverRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.line },
  core: {
    backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.shadow, shadowOpacity: 0.25, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
  badge: {
    position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.shadow, shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  point: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  pointIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: 24, paddingBottom: 12, paddingTop: 8, gap: 14 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, minHeight: 20 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sand },
  dotOn: { width: 20, backgroundColor: colors.primary },
});
