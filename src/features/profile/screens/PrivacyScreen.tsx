import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { Text } from '@/components/ui';
import { colors, fonts } from '@/theme';
import { defaultSettings, updateMySettings, useAuthStore } from '@/features/auth/authService';
import type { Visibility } from '@/types/domain';
import { Group, PlainRow, SubScreen } from '../components/Parts';

const visibilityOptions: { key: Visibility; label: string; help: string }[] = [
  { key: 'private', label: 'Só eu', help: 'Só você vê o livro. Você pode convidar pessoas depois.' },
  { key: 'shared', label: 'Com convidados', help: 'Pensado para livros feitos junto com outras pessoas.' },
  { key: 'link', label: 'Com link', help: 'Quem tiver o link consegue ler o livro.' },
];

export const visibilityLabel = (v: Visibility) => visibilityOptions.find((o) => o.key === v)?.label ?? 'Só eu';

export function PrivacyScreen() {
  const profile = useAuthStore((s) => s.profile);
  const settings = { ...defaultSettings, ...profile?.settings };

  return (
    <SubScreen title="Privacidade" subtitle="Quem pode te encontrar e ver seus livros">
      <Group title="Livros novos">
        {visibilityOptions.map((o, i) => {
          const on = settings.defaultVisibility === o.key;
          return (
            <Pressable
              key={o.key}
              onPress={() => updateMySettings({ defaultVisibility: o.key })}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[styles.option, i < visibilityOptions.length - 1 && styles.divider]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: fonts.sansMedium, fontSize: 16, color: colors.darkBrown }}>{o.label}</Text>
                <Text variant="caption">{o.help}</Text>
              </View>
              <View style={[styles.radio, on && styles.radioOn]}>{on ? <Check size={14} color={colors.onPrimary} strokeWidth={2.2} /> : null}</View>
            </Pressable>
          );
        })}
      </Group>
      <Text variant="caption" style={{ marginHorizontal: 6, marginTop: -12, marginBottom: 24 }}>
        Vale só para livros que você criar daqui para frente. Cada livro pode ter sua própria configuração.
      </Text>

      <Group title="Convites">
        <PlainRow last>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 16, color: colors.darkBrown }}>Aceitar convites por e-mail</Text>
              <Text variant="caption">Se desligar, ninguém consegue te convidar para um livro pelo seu e-mail.</Text>
            </View>
            <Switch
              value={settings.discoverableByEmail}
              onValueChange={(v) => updateMySettings({ discoverableByEmail: v })}
              trackColor={{ true: colors.primary, false: colors.sand }}
            />
          </View>
        </PlainRow>
      </Group>
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 16, paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.sand },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.tan, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: colors.primary, borderColor: colors.primary },
});
