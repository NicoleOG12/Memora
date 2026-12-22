import { Linking, Platform, Switch, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { BellRing } from 'lucide-react-native';
import { Text, dialog, toast } from '@/components/ui';
import { colors, fonts } from '@/theme';
import { defaultSettings, savePushToken, updateMySettings, useAuthStore } from '@/features/auth/authService';
import { Group, PlainRow, SubScreen } from '../components/Parts';

/** Pede permissão e registra o token FCM (Android). No iOS o token nativo é do APNs, não do FCM. */
async function registerPush(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  const perm = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!perm.granted) return false;
  if (Platform.OS === 'android') {
    const token = await Notifications.getDevicePushTokenAsync();
    if (typeof token.data === 'string') await savePushToken(token.data);
  }
  return true;
}

export function NotificationsScreen() {
  const profile = useAuthStore((s) => s.profile);
  const settings = { ...defaultSettings, ...profile?.settings };

  const toggle = async (on: boolean) => {
    try {
      if (on && !(await registerPush())) {
        const goToSettings = await dialog.confirm({
          title: 'Precisamos da sua permissão',
          message: 'Para receber avisos, ative as notificações do Memora nos Ajustes do aparelho.',
          icon: BellRing,
          confirmLabel: 'Abrir Ajustes',
          cancelLabel: 'Agora não',
        });
        if (goToSettings) Linking.openSettings().catch(() => undefined);
        return;
      }
      await updateMySettings({ notifications: on });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível alterar. Tente de novo.');
    }
  };

  return (
    <SubScreen title="Notificações" subtitle="Escolha quando o Memora pode te avisar">
      <Group>
        <PlainRow last>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 16, color: colors.darkBrown }}>Receber avisos</Text>
              <Text variant="caption">Convites, alterações nos livros e cápsulas do tempo que abriram.</Text>
            </View>
            <Switch value={settings.notifications} onValueChange={toggle} trackColor={{ true: colors.primary, false: colors.sand }} />
          </View>
        </PlainRow>
      </Group>
      <Text variant="caption" style={{ marginHorizontal: 6 }}>
        Se você negou a permissão antes, ative as notificações do Memora nos Ajustes do aparelho.
      </Text>
    </SubScreen>
  );
}
