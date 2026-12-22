import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ArrowLeft, X, type LucideIcon } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, fonts, radius } from '@/theme';
import { Text } from './Text';
import { IconButton } from './Ornament';
import { Button } from './Button';

/** Cabeçalho padrão: voltar/fechar à esquerda, título (e subtítulo) ao lado, ações à direita. */
export function ScreenHeader({
  title, subtitle, onBack, closeIcon, right,
}: { title: string; subtitle?: string; onBack?: () => void; closeIcon?: boolean; right?: React.ReactNode }) {
  return (
    <View style={styles.header}>
      <IconButton
        icon={closeIcon ? X : ArrowLeft}
        label={closeIcon ? 'Fechar' : 'Voltar'}
        onPress={onBack ?? (() => router.back())}
      />
      <View style={{ flex: 1 }}>
        <Text variant="heading" numberOfLines={1}>{title}</Text>
        {subtitle ? <Text variant="caption" numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Estado vazio: ícone, o que aconteceu, o que fazer e (opcional) botão de ação. */
export function EmptyState({
  icon: Icon, title, message, actionLabel, onAction, style,
}: { icon: LucideIcon; title: string; message: string; actionLabel?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.empty, style]}>
      <View style={styles.emptyIcon}><Icon size={28} color={colors.primary} strokeWidth={1.3} /></View>
      <Text variant="heading" center>{title}</Text>
      <Text variant="body" center color={colors.muted} style={{ maxWidth: 300 }}>{message}</Text>
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} style={{ marginTop: 10 }} /> : null}
    </View>
  );
}

type BannerKind = 'error' | 'success' | 'info';
const bannerStyle: Record<BannerKind, { bg: string; fg: string; border: string }> = {
  error: { bg: colors.dangerBg, fg: colors.danger, border: '#EFCFCA' },
  success: { bg: colors.successBg, fg: colors.success, border: '#D3E1CA' },
  info: { bg: colors.infoBg, fg: colors.brown, border: colors.line },
};

/** Mensagem em linha (erro, sucesso ou informação) com ação opcional (ex.: "Tentar de novo"). */
export function Banner({
  kind = 'info', message, actionLabel, onAction, style,
}: { kind?: BannerKind; message: string; actionLabel?: string; onAction?: () => void; style?: StyleProp<ViewStyle> }) {
  const b = bannerStyle[kind];
  return (
    <View
      accessibilityRole={kind === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: b.bg, borderColor: b.border }, style]}
    >
      <Text variant="caption" style={{ flex: 1, color: b.fg, fontSize: 14, lineHeight: 20 }}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button">
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: b.fg, textDecorationLine: 'underline' }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Opção selecionável (filtros, escolhas curtas). Área de toque ≥ 40pt. */
export function Chip({ label, on, onPress, icon: Icon, count }: { label: string; on?: boolean; onPress: () => void; icon?: LucideIcon; count?: number }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={[styles.chip, on && styles.chipOn]}
    >
      {Icon ? <Icon size={15} color={on ? colors.primary : colors.brown} strokeWidth={1.6} /> : null}
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: on ? colors.primary : colors.brown }}>{label}</Text>
      {count !== undefined ? (
        <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: on ? colors.link : colors.muted }}>{count}</Text>
      ) : null}
    </Pressable>
  );
}

/** Seção de tela: título + explicação opcional + conteúdo. */
export function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={{ gap: 3 }}>
        <Text variant="heading" style={{ fontSize: 18, lineHeight: 24 }}>{title}</Text>
        {description ? <Text variant="caption">{description}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** Linha de configuração: título, explicação e controle à direita (Switch, seta…). */
export function SettingRow({ title, description, right }: { title: string; description?: string; right: React.ReactNode }) {
  return (
    <View style={styles.setting}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.darkBrown }}>{title}</Text>
        {description ? <Text variant="caption">{description}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** Tela padrão com SafeArea. */
export function Screen({ children, edges }: { children: React.ReactNode; edges?: ('top' | 'bottom' | 'left' | 'right')[] }) {
  return <SafeAreaView style={{ flex: 1 }} edges={edges}>{children}</SafeAreaView>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingTop: 4, paddingBottom: 6, minHeight: 58 },
  empty: { alignItems: 'center', gap: 10, paddingHorizontal: 32, paddingTop: 56 },
  emptyIcon: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: 1 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 16, borderRadius: radius.pill,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.sand,
  },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  section: { gap: 12, marginBottom: 28 },
  setting: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
});
