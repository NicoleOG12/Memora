import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Camera } from 'lucide-react-native';
import { Button, PlainInput, Text, toast } from '@/components/ui';
import { colors } from '@/theme';
import { authErrorMessage, updateMyProfile, useAuthStore } from '@/features/auth/authService';
import { pickAndUploadImage } from '@/features/media/pickers';
import { optimizedUrl } from '@/features/media/cloudinary';
import { Avatar, Group, PlainRow, SubScreen } from '../components/Parts';

export function EditProfileScreen() {
  const user = useAuthStore((s) => s.user)!;
  const profile = useAuthStore((s) => s.profile);

  const [name, setName] = useState(profile?.displayName ?? user.displayName ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [nameError, setNameError] = useState('');

  // Preenche os campos uma única vez, quando o perfil chega do Firestore.
  const filledRef = useRef(!!profile);
  useEffect(() => {
    if (profile && !filledRef.current) {
      filledRef.current = true;
      setName(profile.displayName);
      setBio(profile.bio ?? '');
    }
  }, [profile]);

  const photo = profile?.photoURL ?? user.photoURL ?? null;
  const dirty = name.trim() !== (profile?.displayName ?? '') || bio.trim() !== (profile?.bio ?? '');

  const save = async () => {
    if (name.trim().length < 2) { setNameError('Digite pelo menos 2 letras.'); return; }
    setNameError('');
    setSaving(true);
    try {
      await updateMyProfile({ displayName: name.trim(), bio: bio.trim() });
      toast.success('Perfil salvo');
    } catch (e) {
      toast.error(authErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async () => {
    setPhotoBusy(true);
    try {
      const res = await pickAndUploadImage('library', 'profile');
      if (res) {
        await updateMyProfile({ photoURL: optimizedUrl(res.url, 400) });
        toast.success('Foto atualizada');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível trocar a foto. Tente de novo.');
    } finally {
      setPhotoBusy(false);
    }
  };

  return (
    <SubScreen title="Editar perfil" subtitle="Aparece para quem participa dos seus livros">
      <View style={styles.photoWrap}>
        <Pressable onPress={changePhoto} disabled={photoBusy} accessibilityRole="button" accessibilityLabel="Trocar foto de perfil" style={styles.photoFrame}>
          <Avatar uri={photo} name={name} size={100} />
          <View style={styles.cam}><Camera size={15} color={colors.onPrimary} strokeWidth={1.6} /></View>
        </Pressable>
        <Text variant="caption">{photoBusy ? 'Enviando a foto…' : 'Toque na foto para trocar'}</Text>
      </View>

      <Group title="Seus dados">
        <PlainRow>
          <View style={{ gap: 6, paddingVertical: 6 }}>
            <Text variant="label">Nome</Text>
            <PlainInput
              value={name}
              onChangeText={(t) => { setName(t); if (nameError) setNameError(''); }}
              maxLength={60}
              autoCapitalize="words"
              placeholder="Como você quer ser chamado(a)"
            />
            {nameError ? <Text variant="caption" color={colors.danger}>{nameError}</Text> : null}
          </View>
        </PlainRow>
        <PlainRow last>
          <View style={{ gap: 6, paddingVertical: 6 }}>
            <Text variant="label">Sobre mim</Text>
            <PlainInput
              value={bio}
              onChangeText={setBio}
              maxLength={200}
              multiline
              style={{ minHeight: 80, textAlignVertical: 'top' }}
              placeholder="Uma frase sobre você (opcional)"
            />
            <Text variant="caption">{bio.length}/200</Text>
          </View>
        </PlainRow>
      </Group>

      <Group title="E-mail da conta">
        <PlainRow last>
          <Text style={{ paddingVertical: 8 }}>{user.email}</Text>
        </PlainRow>
      </Group>

      <Button title="Salvar alterações" onPress={save} loading={saving} disabled={!dirty} />
    </SubScreen>
  );
}

const styles = StyleSheet.create({
  photoWrap: { alignItems: 'center', gap: 8, marginBottom: 24 },
  photoFrame: {
    width: 108, height: 108, padding: 4, backgroundColor: '#fff', borderRadius: 54, shadowColor: colors.shadow,
    shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4,
  },
  cam: {
    position: 'absolute', right: -2, bottom: -2, width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.cream,
  },
});
