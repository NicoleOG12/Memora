import type { ReactNode } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { PaperBackground, Screen, ScreenHeader, Text } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';

/** Moldura padrão das subtelas do perfil: cabeçalho com voltar, rolagem e teclado. */
export function SubScreen({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <PaperBackground>
      <Screen>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScreenHeader title={title} subtitle={subtitle} />
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
    </PaperBackground>
  );
}

/** Grupo de linhas dentro de um cartão, com título pequeno acima. */
export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={{ marginBottom: 24 }}>
      {title ? <Text variant="label" style={styles.groupTitle}>{title}</Text> : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

/** Linha de menu: ícone em círculo, título, resumo e seta. Use `last` na última linha do grupo. */
export function MenuRow({
  icon: Icon, title, hint, onPress, last, danger,
}: { icon: LucideIcon; title: string; hint?: string; onPress: () => void; last?: boolean; danger?: boolean }) {
  const fg = danger ? colors.danger : colors.darkBrown;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hint ? `${title}. ${hint}` : title}
      style={({ pressed }) => [styles.row, !last && styles.rowDivider, pressed && { backgroundColor: colors.primarySoft }]}
    >
      <View style={[styles.rowIcon, danger && { backgroundColor: colors.dangerBg }]}>
        <Icon size={19} color={danger ? colors.danger : colors.primary} strokeWidth={1.5} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 16, color: fg }}>{title}</Text>
        {hint ? <Text variant="caption" numberOfLines={1}>{hint}</Text> : null}
      </View>
      <ChevronRight size={18} color={colors.tan} strokeWidth={1.5} />
    </Pressable>
  );
}

/** Linha de um grupo que não navega (ex.: interruptor), com o mesmo ritmo visual das demais. */
export function PlainRow({ children, last }: { children: ReactNode; last?: boolean }) {
  return <View style={[styles.plain, !last && styles.rowDivider]}>{children}</View>;
}

export function Avatar({ uri, name, size }: { uri: string | null; name: string; size: number }) {
  const r = size / 2;
  return uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: r }} />
  ) : (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fonts.display, fontSize: size * 0.4, color: colors.onPrimary }}>{(name || '?').slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48 },
  groupTitle: { marginBottom: 8, marginLeft: 6, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8, fontSize: 12 },
  card: {
    backgroundColor: colors.paper, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.sand },
  rowIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  plain: { paddingHorizontal: 16, paddingVertical: 8 },
});
