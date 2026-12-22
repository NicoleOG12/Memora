import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { Copy, Send, UserMinus } from 'lucide-react-native';
import {
  Banner, Button, Chip, IconButton, PaperBackground, PlainInput, Screen, ScreenHeader, Section, SettingRow, Text, dialog, toast,
} from '@/components/ui';
import { colors, fonts, radius } from '@/theme';
import { useAuthStore } from '@/features/auth/authService';
import {
  inviteMember, removeMember, roleOf, setShareLink, subscribeBook, subscribeChanges, subscribeMembers,
} from '@/features/books/bookService';
import { formatDate } from '@/lib/utils';
import type { Book, ChangeLogEntry, Member, Role } from '@/types/domain';

const roleLabel: Record<Role, string> = { owner: 'Dono', editor: 'Pode editar', viewer: 'Só leitura' };
const roleHelp: Record<Exclude<Role, 'owner'>, string> = {
  editor: 'A pessoa pode adicionar páginas e mudar o conteúdo do livro.',
  viewer: 'A pessoa só pode ler o livro. Ela não consegue alterar nada.',
};

const errMsg = (e: unknown) => {
  const m = (e as { message?: string })?.message;
  return m && !m.startsWith('internal') ? m : 'Não foi possível concluir. Tente de novo.';
};

export function ShareScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const user = useAuthStore((s) => s.user)!;
  const [book, setBook] = useState<Book | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [changes, setChanges] = useState<ChangeLogEntry[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Exclude<Role, 'owner'>>('editor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showAllChanges, setShowAllChanges] = useState(false);

  useEffect(() => subscribeBook(bookId, setBook), [bookId]);
  useEffect(() => subscribeMembers(bookId, setMembers), [bookId]);
  useEffect(() => subscribeChanges(bookId, setChanges), [bookId]);

  const isOwner = roleOf(book, user.uid) === 'owner';
  const link = book?.shareToken ? `memora://join/${book.shareToken}` : null;
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

  const invite = async () => {
    if (!emailOk) { setError('Esse e-mail parece incompleto. Confira se tem “@” e o final (ex.: .com).'); return; }
    setError('');
    setBusy(true);
    try {
      await inviteMember(bookId, email.trim().toLowerCase(), role);
      toast.success('Pronto! A pessoa já pode abrir o livro.');
      setEmail('');
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleLink = async (on: boolean) => {
    setBusy(true);
    try {
      await setShareLink(bookId, on);
      toast.info(on ? 'Link ativado' : 'Link desativado. Quem tinha o link não consegue mais entrar.');
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (m: Member) => {
    const ok = await dialog.confirm({
      title: `Remover ${m.displayName}?`,
      message: `${m.displayName} não poderá mais abrir este livro. Você pode convidar de novo depois.`,
      tone: 'danger',
      icon: UserMinus,
      confirmLabel: 'Remover acesso',
      cancelLabel: 'Manter',
    });
    if (!ok) return;
    removeMember(bookId, m.uid).then(() => toast.success('Acesso removido')).catch((e) => toast.error(errMsg(e)));
  };

  const visibleChanges = showAllChanges ? changes : changes.slice(0, 5);

  return (
    <PaperBackground>
      <Screen>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScreenHeader title="Compartilhar" subtitle={book?.title} closeIcon />
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            <Section title="Quem participa" description={`${members.length} ${members.length === 1 ? 'pessoa' : 'pessoas'} com acesso a este livro.`}>
              {members.map((m) => (
                <View key={m.uid} style={styles.member}>
                  <View style={styles.avatar}>
                    <Text style={{ fontFamily: fonts.displayRegular, color: colors.onPrimary, fontSize: 16 }}>{(m.displayName || '?').slice(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.sansMedium, fontSize: 16 }} numberOfLines={1}>{m.displayName}{m.uid === user.uid ? ' (você)' : ''}</Text>
                    <Text variant="caption">{roleLabel[m.role]}</Text>
                  </View>
                  {isOwner && m.role !== 'owner' ? (
                    <IconButton icon={UserMinus} label={`Remover acesso de ${m.displayName}`} color={colors.danger} onPress={() => remove(m)} />
                  ) : null}
                </View>
              ))}
            </Section>

            {isOwner ? (
              <>
                <Section title="Convidar alguém" description="A pessoa precisa ter conta no Memora com este e-mail.">
                  <PlainInput
                    value={email}
                    onChangeText={(t) => { setEmail(t); if (error) setError(''); }}
                    placeholder="amigo@exemplo.com"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoCorrect={false}
                    returnKeyType="send"
                    onSubmitEditing={() => { void invite(); }}
                  />
                  <View style={{ gap: 6 }}>
                    <Text variant="label">O que ela poderá fazer?</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      {(['editor', 'viewer'] as const).map((r) => (
                        <Chip key={r} label={roleLabel[r]} on={role === r} onPress={() => setRole(r)} />
                      ))}
                    </View>
                    <Text variant="caption">{roleHelp[role]}</Text>
                  </View>
                  {error ? <Banner kind="error" message={error} /> : null}
                  <Button title="Convidar" icon={Send} onPress={invite} loading={busy} disabled={!email.trim()} />
                </Section>

                <Section title="Link para leitura" description="Útil para quem ainda não tem conta ou para compartilhar com várias pessoas.">
                  <SettingRow
                    title="Permitir entrar pelo link"
                    description="Quem abrir o link entra como leitor (sem editar)."
                    right={<Switch value={!!book?.shareToken} onValueChange={toggleLink} disabled={busy} trackColor={{ true: colors.primary, false: colors.sand }} />}
                  />
                  {link ? (
                    <View style={{ gap: 10 }}>
                      <View style={styles.linkBox}><Text variant="caption" selectable>{link}</Text></View>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Button
                            title="Copiar link"
                            kind="secondary"
                            icon={Copy}
                            small
                            onPress={() => Clipboard.setStringAsync(link).then(() => toast.success('Link copiado')).catch(() => toast.error('Não foi possível copiar'))}
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Button title="Enviar" kind="secondary" icon={Send} small onPress={() => Share.share({ message: `Veja meu livro "${book?.title}" no Memora: ${link}` })} />
                        </View>
                      </View>
                    </View>
                  ) : null}
                </Section>
              </>
            ) : (
              <Banner kind="info" style={{ marginBottom: 24 }} message="Só o dono do livro pode convidar pessoas ou criar links." />
            )}

            <Section title="Últimas alterações" description="Quem mudou o quê neste livro.">
              {changes.length === 0 ? (
                <Text variant="caption">Nada por aqui ainda. Quando alguém editar o livro, aparece nesta lista.</Text>
              ) : null}
              {visibleChanges.map((c) => (
                <View key={c.id} style={styles.change}>
                  <Text style={{ flex: 1 }}>
                    <Text style={{ fontFamily: fonts.sansMedium }}>{c.authorName}</Text> · {c.summary}
                  </Text>
                  <Text variant="caption">{formatDate(c.createdAt)}</Text>
                </View>
              ))}
              {changes.length > 5 ? (
                <Button
                  title={showAllChanges ? 'Mostrar menos' : `Ver todas (${changes.length})`}
                  kind="ghost"
                  small
                  onPress={() => setShowAllChanges((v) => !v)}
                />
              ) : null}
            </Section>
          </ScrollView>
        </KeyboardAvoidingView>
      </Screen>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  member: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 14, borderRadius: radius.md,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line,
  },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  linkBox: { padding: 12, borderRadius: radius.md, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.line },
  change: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
});
