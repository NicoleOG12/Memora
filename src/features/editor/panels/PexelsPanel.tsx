import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from '@/components/ui';
import { env } from '@/config/env';
import { colors, fonts, radius } from '@/theme';

export interface PexelsPhoto {
  id: number;
  photographer: string;
  pageUrl: string;
  thumb: string;
  full: string;
}

interface Props {
  onPick: (photo: PexelsPhoto) => void;
  busy?: boolean;
}

interface PixabayHit {
  id: number;
  user: string;
  pageURL: string;
  webformatURL: string;
  largeImageURL: string;
}

/** Consulta o Pixabay direto do app (sem Cloud Function, que exige o plano Blaze). */
async function search(query: string): Promise<PexelsPhoto[]> {
  if (!env.pixabayKey) throw new Error('missing-key');
  const params = new URLSearchParams({
    key: env.pixabayKey,
    q: query.slice(0, 100),
    lang: 'pt',
    image_type: 'photo',
    safesearch: 'true',
    per_page: '24',
  });
  const res = await fetch(`https://pixabay.com/api/?${params.toString()}`);
  if (!res.ok) throw new Error(`http-${res.status}`);
  const json = (await res.json()) as { hits: PixabayHit[] };
  return json.hits.map((p) => ({
    id: p.id,
    photographer: p.user,
    pageUrl: p.pageURL,
    thumb: p.webformatURL,
    full: p.largeImageURL,
  }));
}

/**
 * Busca de fotos no Pixabay. Mostramos o nome de quem enviou a foto e o link da página, como cortesia.
 */
export function PexelsPanel({ onPick, busy }: Props) {
  const [q, setQ] = useState('');
  const [photos, setPhotos] = useState<PexelsPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);

  const run = async () => {
    const term = q.trim();
    if (!term) return;
    setLoading(true);
    setError('');
    try {
      setPhotos(await search(term));
      setSearched(true);
    } catch (e: any) {
      if (__DEV__) console.warn('busca Pixabay falhou:', e?.message);
      setError(
        e?.message === 'missing-key'
          ? 'Chave do Pixabay não configurada (EXPO_PUBLIC_PIXABAY_API_KEY no .env).'
          : 'Não foi possível buscar agora. Verifique a conexão.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <TextInput
        value={q}
        onChangeText={setQ}
        onSubmitEditing={run}
        returnKeyType="search"
        placeholder="Buscar (ex.: flowers, beach, old paper)"
        placeholderTextColor={colors.tan}
        style={styles.input}
      />
      {loading || busy ? <ActivityIndicator color={colors.primary} /> : null}
      {error ? <Text variant="caption" color={colors.danger}>{error}</Text> : null}
      {searched && !photos.length && !loading ? <Text variant="caption">Nenhuma foto encontrada. Tente outra palavra, de preferência em inglês (ex.: flowers).</Text> : null}
      <ScrollView style={{ maxHeight: 220 }} contentContainerStyle={styles.grid}>
        {photos.map((p) => (
          <View key={p.id} style={styles.cell}>
            <Pressable disabled={busy} onPress={() => onPick(p)} accessibilityLabel={`Foto de ${p.photographer}`}>
              <Image source={{ uri: p.thumb }} style={styles.img} contentFit="cover" />
            </Pressable>
            <Pressable onPress={() => Linking.openURL(p.pageUrl).catch(() => undefined)}>
              <Text style={{ fontFamily: fonts.sans, fontSize: 11, color: colors.muted }} numberOfLines={1}>{p.photographer}</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
      <Text variant="caption">Fotos por Pixabay (licença gratuita).</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1, borderColor: colors.sand, borderRadius: radius.md, backgroundColor: colors.offWhite,
    paddingHorizontal: 12, paddingVertical: 8, fontFamily: fonts.serif, fontSize: 15, color: colors.ink,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: 92, gap: 2 },
  img: { width: 92, height: 92, borderRadius: 3, backgroundColor: colors.beige },
});
