import { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { CircleCheck, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { create } from 'zustand';
import { colors, fonts } from '@/theme';
import { Text } from './Text';

type Tone = 'primary' | 'danger' | 'success';

export interface DialogOptions {
  title: string;
  message?: string;
  /** `danger` para ações destrutivas (botão vermelho), `success` para boas notícias. */
  tone?: Tone;
  icon?: LucideIcon;
  confirmLabel?: string;
  cancelLabel?: string;
}

interface Config extends Omit<DialogOptions, 'cancelLabel'> {
  id: number;
  /** `null` = só um botão (aviso). */
  cancelLabel: string | null;
}

interface DialogState {
  current: Config | null;
  open: boolean;
  /** Quantos bottom sheets estão abertos: o diálogo passa a aparecer dentro do sheet, que é um Modal nativo. */
  sheetLayers: number;
}

const useDialogStore = create<DialogState>(() => ({ current: null, open: false, sheetLayers: 0 }));

let seq = 0;
let resolver: ((ok: boolean) => void) | null = null;

function present(cfg: Omit<Config, 'id'>): Promise<boolean> {
  resolver?.(false);
  return new Promise<boolean>((resolve) => {
    resolver = resolve;
    useDialogStore.setState({ current: { ...cfg, id: ++seq }, open: true });
  });
}

function settle(ok: boolean) {
  const r = resolver;
  resolver = null;
  useDialogStore.setState({ open: false });
  r?.(ok);
  // Mantém o conteúdo até a animação de saída terminar.
  setTimeout(() => {
    if (!useDialogStore.getState().open) useDialogStore.setState({ current: null });
  }, 220);
}

/**
 * Diálogos no estilo do app, no lugar de `Alert.alert`.
 * `await dialog.confirm(...)` devolve `true` se a pessoa confirmou. Tocar fora ou voltar equivale a cancelar.
 */
export const dialog = {
  confirm: (o: DialogOptions) =>
    present({ tone: 'primary', confirmLabel: 'Confirmar', ...o, cancelLabel: o.cancelLabel ?? 'Cancelar' }),
  alert: async (o: Omit<DialogOptions, 'cancelLabel'>) => {
    await present({ tone: 'primary', confirmLabel: 'Entendi', ...o, cancelLabel: null });
  },
  /** Fecha o diálogo aberto (botão voltar do Android). Devolve `true` se havia um. */
  dismiss: () => {
    if (!useDialogStore.getState().open) return false;
    settle(false);
    return true;
  },
};

/** Usado pelo BottomSheet para avisar que o diálogo deve aparecer dentro dele. */
export function useSheetLayer() {
  useEffect(() => {
    useDialogStore.setState((s) => ({ sheetLayers: s.sheetLayers + 1 }));
    return () => useDialogStore.setState((s) => ({ sheetLayers: Math.max(0, s.sheetLayers - 1) }));
  }, []);
}

const toneStyle: Record<Tone, { icon: LucideIcon; fg: string; soft: string; solid: string; onSolid: string }> = {
  primary: { icon: Info, fg: colors.primary, soft: colors.primarySoft, solid: colors.primary, onSolid: colors.onPrimary },
  danger: { icon: TriangleAlert, fg: colors.danger, soft: colors.dangerBg, solid: colors.danger, onSolid: '#FFFFFF' },
  success: { icon: CircleCheck, fg: colors.success, soft: colors.successBg, solid: colors.success, onSolid: '#FFFFFF' },
};

/**
 * Monte uma vez na raiz do app. Os bottom sheets montam o próprio (`inSheet`),
 * porque um Modal nativo sempre fica por cima da árvore principal.
 */
export function DialogHost({ inSheet = false }: { inSheet?: boolean }) {
  const current = useDialogStore((s) => s.current);
  const open = useDialogStore((s) => s.open);
  const layers = useDialogStore((s) => s.sheetLayers);
  const p = useSharedValue(0);

  useEffect(() => {
    p.set(withTiming(open ? 1 : 0, { duration: open ? 240 : 160, easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.quad) }));
  }, [open, p]);

  const id = current?.id;
  const danger = current?.tone === 'danger';
  useEffect(() => {
    if (id !== undefined && danger) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
  }, [id, danger]);

  // O Modal do sheet trata o botão voltar sozinho; só a raiz precisa escutar.
  const visibleHere = !!current && (inSheet || layers === 0);
  useEffect(() => {
    if (inSheet || !open || !visibleHere) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => dialog.dismiss());
    return () => sub.remove();
  }, [inSheet, open, visibleHere]);

  const scrim = useAnimatedStyle(() => ({ opacity: p.get() }));
  const card = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ scale: interpolate(p.get(), [0, 1], [0.9, 1]) }, { translateY: interpolate(p.get(), [0, 1], [14, 0]) }],
  }));

  if (!current || !visibleHere) return null;

  const t = toneStyle[current.tone ?? 'primary'];
  const Icon = current.icon ?? t.icon;
  const single = current.cancelLabel === null;

  return (
    <View style={styles.root} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => settle(single)}
          accessibilityRole="button"
          accessibilityLabel={single ? 'Fechar aviso' : 'Cancelar'}
        />
      </Animated.View>

      <Animated.View style={[styles.card, card]} accessibilityViewIsModal accessibilityRole="alert">
        <View style={[styles.iconWrap, { backgroundColor: t.soft }]}>
          <Icon size={28} color={t.fg} strokeWidth={1.7} />
        </View>
        <Text variant="heading" center style={styles.title}>{current.title}</Text>
        {current.message ? <Text center style={styles.message}>{current.message}</Text> : null}

        <View style={styles.actions}>
          <Pressable
            onPress={() => settle(true)}
            accessibilityRole="button"
            accessibilityLabel={current.confirmLabel}
            style={({ pressed }) => [styles.btn, { backgroundColor: t.solid, opacity: pressed ? 0.85 : 1 }]}
          >
            <Text style={[styles.btnText, { color: t.onSolid }]}>{current.confirmLabel}</Text>
          </Pressable>
          {current.cancelLabel !== null ? (
            <Pressable
              onPress={() => settle(false)}
              accessibilityRole="button"
              accessibilityLabel={current.cancelLabel}
              style={({ pressed }) => [styles.btn, styles.btnGhost, pressed && { backgroundColor: colors.primarySoft }]}
            >
              <Text style={[styles.btnText, { color: colors.brown }]}>{current.cancelLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 28, zIndex: 200, elevation: 200 },
  scrim: { backgroundColor: 'rgba(36,12,20,0.55)' },
  card: {
    width: '100%', maxWidth: 360, alignItems: 'center', backgroundColor: colors.paper, borderRadius: 28,
    borderWidth: 1, borderColor: colors.line, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 16,
    shadowColor: colors.shadow, shadowOpacity: 0.28, shadowRadius: 28, shadowOffset: { width: 0, height: 14 }, elevation: 24,
  },
  iconWrap: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { marginBottom: 8 },
  message: { fontSize: 15, lineHeight: 22, color: colors.brown, marginBottom: 6 },
  actions: { alignSelf: 'stretch', gap: 6, marginTop: 18 },
  btn: { minHeight: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnGhost: { minHeight: 46 },
  btnText: { fontFamily: fonts.sansMedium, fontSize: 15, letterSpacing: 0.3, textAlign: 'center' },
});
