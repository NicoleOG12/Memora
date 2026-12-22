import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Lightbulb, X } from 'lucide-react-native';
import { colors, radius } from '@/theme';
import { Text } from './Text';
import { useTour } from '@/features/onboarding/tour/tourStore';

/**
 * Dica de primeiro uso. Aparece até o usuário dispensar; a escolha fica salva no aparelho.
 * `storageKey` identifica a dica (ex.: "reader-gestures").
 */
export function Tip({ storageKey, title, message }: { storageKey: string; title: string; message: string }) {
  const key = `memora:tip:${storageKey}`;
  const [visible, setVisible] = useState(false);
  const touring = useTour((s) => s.active);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then((v) => { if (alive && !v) setVisible(true); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [key]);

  const dismiss = useCallback(() => {
    setVisible(false);
    AsyncStorage.setItem(key, '1').catch(() => undefined);
  }, [key]);

  // Durante o tour guiado as dicas ficam escondidas para não competir com ele.
  if (!visible || touring) return null;
  return (
    <View style={styles.tip} accessibilityLiveRegion="polite">
      <Lightbulb size={17} color={colors.link} strokeWidth={1.5} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label">{title}</Text>
        <Text variant="caption" style={{ fontSize: 14, lineHeight: 20 }}>{message}</Text>
      </View>
      <Pressable onPress={dismiss} hitSlop={12} accessibilityRole="button" accessibilityLabel="Entendi, fechar dica">
        <X size={17} color={colors.muted} strokeWidth={1.5} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  tip: {
    flexDirection: 'row', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: colors.infoBg,
    borderWidth: 1, borderColor: colors.line,
  },
});
