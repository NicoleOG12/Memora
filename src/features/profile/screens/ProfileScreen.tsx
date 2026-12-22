import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Bell, GraduationCap, LockKeyhole, LogOut, ShieldCheck, UserPen } from 'lucide-react-native';
import { PaperBackground, Screen, ScreenHeader, Text, dialog } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';
import { defaultSettings, signOut, useAuthStore } from '@/features/auth/authService';
import { useTour } from '@/features/onboarding/tour';
import { Avatar, Group, MenuRow } from '../components/Parts';
import { visibilityLabel } from './PrivacyScreen';

/** Central do perfil: um cartão com você e atalhos para cada assunto, cada um em sua própria tela. */
export function ProfileScreen() {
  const user = useAuthStore((s) => s.user)!;
  const profile = useAuthStore((s) => s.profile);
  const settings = { ...defaultSettings, ...profile?.settings };
  const name = profile?.displayName ?? user.displayName ?? '';
  const photo = profile?.photoURL ?? user.photoURL ?? null;
  const bio = profile?.bio?.trim();

  const go = (path: string) => router.push(path as never);

  const askSignOut = async () => {
    const ok = await dialog.confirm({
      title: 'Sair da conta?',
      message: 'Você precisará entrar de novo para ver seus livros. Nada do que você escreveu será perdido.',
      icon: LogOut,
      confirmLabel: 'Sair',
      cancelLabel: 'Ficar',
    });
    if (ok) void signOut();
  };

  return (
    <PaperBackground>
      <Screen>
        <ScreenHeader title="Meu perfil" />
        <ScrollView contentContainerStyle={styles.scroll}>
          <Pressable onPress={() => go('/(app)/profile/edit')} accessibilityRole="button" accessibilityLabel="Editar meu perfil" style={styles.hero}>
            <Avatar uri={photo} name={name} size={84} />
            <View style={{ alignItems: 'center', gap: 2 }}>
              <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.darkBrown }} center numberOfLines={1}>{name || 'Sem nome'}</Text>
              <Text variant="caption" center numberOfLines={1}>{user.email}</Text>
            </View>
            {bio ? <Text variant="bodyItalic" center color={colors.brown} numberOfLines={2} style={{ marginTop: 2 }}>{bio}</Text> : null}
            <View style={styles.editPill}>
              <UserPen size={15} color={colors.primary} strokeWidth={1.6} />
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.primary }}>Editar perfil</Text>
            </View>
          </Pressable>

          <Group title="Preferências">
            <MenuRow
              icon={Bell}
              title="Notificações"
              hint={settings.notifications ? 'Ativadas' : 'Desativadas'}
              onPress={() => go('/(app)/profile/notifications')}
            />
            <MenuRow
              icon={LockKeyhole}
              title="Privacidade"
              hint={`Livros novos: ${visibilityLabel(settings.defaultVisibility)}`}
              onPress={() => go('/(app)/profile/privacy')}
              last
            />
          </Group>

          <Group title="Conta e ajuda">
            <MenuRow icon={ShieldCheck} title="Segurança e conta" hint="Senha e exclusão da conta" onPress={() => go('/(app)/profile/account')} />
            <MenuRow
              icon={GraduationCap}
              title="Ver o tutorial de novo"
              hint="Um passo a passo guiado, criando um livro de exemplo"
              onPress={() => { useTour.getState().start(true); router.dismissAll(); }}
              last
            />
          </Group>

          <Group>
            <MenuRow icon={LogOut} title="Sair da conta" onPress={askSignOut} last />
          </Group>
        </ScrollView>
      </Screen>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 48 },
  hero: {
    alignItems: 'center', gap: 10, paddingVertical: 24, paddingHorizontal: 20, marginBottom: 28,
    backgroundColor: colors.paper, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line,
  },
  editPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, minHeight: 36, paddingHorizontal: 16, borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
});
