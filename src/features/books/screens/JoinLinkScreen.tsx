import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, PaperBackground, Text } from '@/components/ui';
import { colors } from '@/theme';
import { joinByLink } from '@/features/books/bookService';

/** Entra em um livro por link de leitura (memora://join/<token>). */
export function JoinLinkScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    joinByLink(token)
      .then((bookId) => {
        if (!cancelled) router.replace({ pathname: '/(app)/reader/[bookId]', params: { bookId } });
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => { cancelled = true; };
  }, [token, attempt]);

  return (
    <PaperBackground style={{ alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 }}>
      {error ? (
        <>
          <Text variant="heading" center>Não conseguimos abrir este livro</Text>
          <Text center color={colors.muted} style={{ maxWidth: 320 }}>
            O link pode ter sido desativado pelo dono, ou a sua conexão falhou. Tente de novo ou peça um link novo a quem te convidou.
          </Text>
          <View style={{ gap: 8, alignSelf: 'stretch', marginTop: 8 }}>
            <Button title="Tentar de novo" onPress={() => { setError(false); setAttempt((n) => n + 1); }} />
            <Button title="Ir para minha estante" kind="secondary" onPress={() => router.replace('/(app)')} />
          </View>
        </>
      ) : (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <ActivityIndicator color={colors.primary} />
          <Text variant="heading" center>Abrindo o livro…</Text>
          <Text variant="caption" center>Só um instante, estamos confirmando o seu convite.</Text>
        </View>
      )}
    </PaperBackground>
  );
}
