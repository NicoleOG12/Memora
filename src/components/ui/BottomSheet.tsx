import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { X, type LucideIcon } from 'lucide-react-native';
import { colors, fonts } from '@/theme';
import { Text } from './Text';
import { IconButton } from './Ornament';
import { DialogHost, dialog, useSheetLayer } from './Dialog';

/** Fecha o sheet com animação; `then` roda depois que ele sumiu (ideal para navegar ou abrir um diálogo). */
type Close = (then?: () => void) => void;

interface SheetProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  /** Conteúdo, ou função que recebe `close` para fechar e continuar com outra ação. */
  children: ReactNode | ((close: Close) => ReactNode);
  /** Altura máxima como fração da tela (padrão 0,88). */
  maxHeight?: number;
}

function Body({ render, close }: { render: SheetProps['children']; close: Close }) {
  return <>{typeof render === 'function' ? render(close) : render}</>;
}

/**
 * Folha que sobe da base da tela: fundo escurecido, alça, arrastar para baixo para fechar,
 * botão X e fechar ao tocar fora. Monte-a condicionalmente: `{aberto ? <BottomSheet … /> : null}`.
 */
export function BottomSheet({ title, subtitle, onClose, children, maxHeight = 0.88 }: SheetProps) {
  useSheetLayer();
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);
  // `closing` guarda a ação pendente; `gone` vira true quando a animação de saída termina.
  const [closing, setClosing] = useState<{ then?: () => void } | null>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!gone) return;
    onClose();
    closing?.then?.();
  }, [gone, onClose, closing]);

  const close = useCallback<Close>(
    (then) => {
      if (closing && !then) return;
      setClosing({ then });
      y.set(
        withTiming(height, { duration: 230, easing: Easing.in(Easing.cubic) }, (done) => {
          'worklet';
          if (done) scheduleOnRN(setGone, true);
        }),
      );
    },
    [closing, height, y],
  );

  useEffect(() => {
    y.set(withTiming(0, { duration: 300, easing: Easing.out(Easing.cubic) }));
  }, [y]);

  // Arrastar a alça/cabeçalho para baixo.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
        onPanResponderMove: (_, g) => { y.set(Math.max(0, g.dy)); },
        onPanResponderRelease: (_, g) => {
          if (g.dy > 90 || g.vy > 0.9) {
            Haptics.selectionAsync().catch(() => undefined);
            close();
          } else {
            y.set(withSpring(0, { damping: 18, stiffness: 220 }));
          }
        },
        onPanResponderTerminate: () => { y.set(withSpring(0, { damping: 18, stiffness: 220 })); },
      }),
    [close, y],
  );

  const scrim = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [0, height * 0.6], [1, 0], 'clamp') }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));

  const onBack = () => {
    if (dialog.dismiss()) return;
    close();
  };

  return (
    <Modal transparent animationType="none" statusBarTranslucent onRequestClose={onBack}>
      <View style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityRole="button" accessibilityLabel="Fechar" />
        </Animated.View>

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.kav} pointerEvents="box-none">
          <Animated.View style={[styles.sheet, { maxHeight: height * maxHeight }, sheet]} accessibilityViewIsModal>
            <View {...pan.panHandlers}>
              <View style={styles.grabber} />
              <View style={styles.head}>
                <View style={{ flex: 1 }}>
                  <Text variant="heading" numberOfLines={1}>{title}</Text>
                  {subtitle ? <Text variant="caption" numberOfLines={2}>{subtitle}</Text> : null}
                </View>
                <IconButton icon={X} label="Fechar" onPress={() => close()} />
              </View>
            </View>
            <View style={styles.body}><Body render={children} close={close} /></View>
          </Animated.View>
        </KeyboardAvoidingView>

        <DialogHost inSheet />
      </View>
    </Modal>
  );
}

export interface SheetAction {
  label: string;
  hint?: string;
  icon: LucideIcon;
  onPress: () => void;
  /** Ação destrutiva: aparece em vermelho, separada das demais. */
  destructive?: boolean;
}

/** Linha de ação com ícone num círculo, título e explicação curta. */
export function ActionRow({ icon: Icon, label, hint, destructive, onPress }: Omit<SheetAction, 'onPress'> & { onPress: () => void }) {
  const tone = destructive ? colors.danger : colors.primary;
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: destructive ? colors.dangerBg : colors.primarySoft }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: destructive ? colors.dangerBg : colors.primarySoft }]}>
        <Icon size={20} color={tone} strokeWidth={1.8} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 16, color: destructive ? colors.danger : colors.darkBrown }}>{label}</Text>
        {hint ? <Text variant="caption">{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

/** Menu de ações: cada toque fecha o sheet e só então executa a ação. */
export function ActionSheet({ title, subtitle, actions, onClose }: { title: string; subtitle?: string; actions: SheetAction[]; onClose: () => void }) {
  const normal = actions.filter((a) => !a.destructive);
  const danger = actions.filter((a) => a.destructive);
  return (
    <BottomSheet title={title} subtitle={subtitle} onClose={onClose}>
      {(close) => (
        <View style={{ paddingBottom: 20 }}>
          {normal.map((a) => <ActionRow key={a.label} {...a} onPress={() => close(a.onPress)} />)}
          {danger.length ? <View style={styles.divider} /> : null}
          {danger.map((a) => <ActionRow key={a.label} {...a} onPress={() => close(a.onPress)} />)}
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { backgroundColor: 'rgba(36,12,20,0.55)' },
  kav: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.cream, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingBottom: 12,
    borderTopWidth: 1, borderColor: colors.line,
    shadowColor: colors.shadow, shadowOpacity: 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: -6 }, elevation: 20,
  },
  grabber: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.sand, marginTop: 10, marginBottom: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  body: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 8, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: 16 },
  rowIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 8 },
});
