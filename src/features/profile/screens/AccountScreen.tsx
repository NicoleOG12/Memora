import { useState } from 'react';
import { View } from 'react-native';
import { KeyRound, Trash2 } from 'lucide-react-native';
import { Banner, Button, PlainInput, Text, dialog, toast } from '@/components/ui';
import { colors } from '@/theme';
import { authErrorMessage, deleteMyAccount, resetPassword, useAuthStore } from '@/features/auth/authService';
import { Group, MenuRow, PlainRow, SubScreen } from '../components/Parts';

export function AccountScreen() {
  const user = useAuthStore((s) => s.user)!;
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const sendReset = async () => {
    if (!user.email) return;
    try {
      await resetPassword(user.email);
      toast.success(`Enviamos um link para ${user.email}. Veja também a caixa de spam.`);
    } catch (e) {
      toast.error(authErrorMessage(e));
    }
  };

  const confirmDelete = async () => {
    if (!password) { setDeleteError('Digite sua senha para confirmar.'); return; }
    setDeleteError('');
    setBusy(true);
    try {
      await deleteMyAccount(password);
    } catch (e) {
      setDeleteError(authErrorMessage(e));
      setBusy(false);
    }
  };

  const askDelete = async () => {
    const ok = await dialog.confirm({
      title: 'Excluir sua conta?',
      message: 'Seu perfil e os livros em que você é o único dono serão apagados para sempre. Isso não pode ser desfeito. Você ainda vai confirmar com a sua senha.',
      tone: 'danger',
      icon: Trash2,
      confirmLabel: 'Continuar',
      cancelLabel: 'Manter minha conta',
    });
    if (ok) setDeleting(true);
  };

  return (
    <SubScreen title="Segurança e conta" subtitle={user.email ?? undefined}>
      <Group title="Senha">
        <MenuRow icon={KeyRound} title="Trocar a senha" hint="Enviamos um link para o seu e-mail" onPress={sendReset} last />
      </Group>

      <Group title="Zona de risco">
        {deleting ? (
          <PlainRow last>
            <View style={{ gap: 10, paddingVertical: 8 }}>
              <Banner kind="error" message="Última etapa: digite sua senha para confirmar a exclusão definitiva." />
              <PlainInput value={password} onChangeText={(t) => { setPassword(t); if (deleteError) setDeleteError(''); }} secureTextEntry placeholder="Senha atual" autoCapitalize="none" />
              {deleteError ? <Text variant="caption" color={colors.danger}>{deleteError}</Text> : null}
              <Button title="Excluir minha conta para sempre" kind="danger" onPress={confirmDelete} loading={busy} />
              <Button title="Cancelar" kind="ghost" onPress={() => { setDeleting(false); setPassword(''); setDeleteError(''); }} />
            </View>
          </PlainRow>
        ) : (
          <MenuRow icon={Trash2} title="Excluir minha conta" hint="Apaga seu perfil e os livros que só você possui" onPress={askDelete} danger last />
        )}
      </Group>
    </SubScreen>
  );
}
