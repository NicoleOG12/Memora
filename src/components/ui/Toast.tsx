import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { CircleAlert, CircleCheck, Info } from 'lucide-react-native';
import { colors } from '@/theme';
import { Text } from './Text';

type ToastKind = 'success' | 'error' | 'info';
interface ToastState {
  id: number;
  message: string;
  kind: ToastKind;
  show: (message: string, kind?: ToastKind) => void;
  hide: () => void;
}

const useToastStore = create<ToastState>((set) => ({
  id: 0,
  message: '',
  kind: 'info',
  show: (message, kind = 'info') => set((s) => ({ message, kind, id: s.id + 1 })),
  hide: () => set({ message: '' }),
}));

/** Feedback rápido e não bloqueante ("Link copiado", "Salvo"). Use no lugar de Alert para confirmações. */
export const toast = {
  success: (m: string) => useToastStore.getState().show(m, 'success'),
  error: (m: string) => useToastStore.getState().show(m, 'error'),
  info: (m: string) => useToastStore.getState().show(m, 'info'),
};

const icons = { success: CircleCheck, error: CircleAlert, info: Info } as const;
const tones: Record<ToastKind, { fg: string; soft: string }> = {
  success: { fg: colors.success, soft: colors.successBg },
  error: { fg: colors.danger, soft: colors.dangerBg },
  info: { fg: colors.primary, soft: colors.primarySoft },
};

/** Monte uma única vez, na raiz do app. Toque no aviso para dispensá-lo. */
export function ToastHost() {
  const { id, message, kind, hide } = useToastStore();

  useEffect(() => {
    if (!message) return undefined;
    // Mensagens longas precisam de mais tempo para serem lidas.
    const t = setTimeout(hide, Math.min(8000, (kind === 'error' ? 4500 : 2600) + message.length * 35));
    return () => clearTimeout(t);
  }, [id, message, kind, hide]);

  if (!message) return null;
  const Icon = icons[kind];
  const tone = tones[kind];
  return (
    <SafeAreaView pointerEvents="box-none" style={styles.wrap} edges={['bottom']}>
      <Animated.View key={id} entering={FadeInDown.duration(260).springify().damping(16)} exiting={FadeOutDown.duration(180)} layout={LinearTransition}>
        <Pressable
          onPress={hide}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          accessibilityHint="Toque para fechar"
          style={[styles.toast, { borderLeftColor: tone.fg }]}
        >
          <View style={[styles.iconWrap, { backgroundColor: tone.soft }]}>
            <Icon size={18} color={tone.fg} strokeWidth={1.8} />
          </View>
          <Text style={{ color: colors.darkBrown, fontSize: 15, lineHeight: 21, flexShrink: 1 }}>{message}</Text>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingBottom: 90, zIndex: 100 },
  toast: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, paddingLeft: 10, paddingRight: 18, paddingVertical: 10,
    backgroundColor: colors.paper, borderRadius: 20, borderWidth: 1, borderColor: colors.line, borderLeftWidth: 4, maxWidth: 420,
    shadowColor: colors.shadow, shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 10,
  },
  iconWrap: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
