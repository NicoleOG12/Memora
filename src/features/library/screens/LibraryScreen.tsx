import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Archive, ArchiveRestore, BookOpen, Copy, Heart, HeartOff, Library, MoreHorizontal, Palette, Plus, Search, SearchX, Share2, Trash2, User, Users, X,
} from 'lucide-react-native';
import { ActionSheet, Banner, Chip, EmptyState, IconButton, PaperBackground, Text, Tip, dialog, toast, type SheetAction } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';
import { useAuthStore } from '@/features/auth/authService';
import { deleteBook, duplicateBook, roleOf, setArchived, subscribeBooks, toggleFavorite } from '@/features/books/bookService';
import { BookCover } from '@/features/books/components/BookCover';
import { TourOverlay, tourEvent, useTour, useTourRef } from '@/features/onboarding/tour';
import { formatDate } from '@/lib/utils';
import type { Book } from '@/types/domain';

type Filter = 'all' | 'fav' | 'mine' | 'shared' | 'archived';
const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Todos' },
  { key: 'fav', label: 'Favoritos' },
  { key: 'mine', label: 'Meus' },
  { key: 'shared', label: 'Compartilhados' },
  { key: 'archived', label: 'Arquivados' },
];

const COLS = 2;

/** Agrupa livros em prateleiras de COLS livros. */
function toShelves(books: Book[]): Book[][] {
  const rows: Book[][] = [];
  for (let i = 0; i < books.length; i += COLS) rows.push(books.slice(i, i + COLS));
  return rows;
}

function Shelf({ row, width, uid, onOpen, onMenu }: { row: Book[]; width: number; uid: string; onOpen: (b: Book) => void; onMenu: (b: Book) => void }) {
  const cover = Math.min(150, (width - 24 * 2 - 28) / COLS);
  return (
    <View style={{ marginBottom: 26 }}>
      <View style={styles.shelfRow}>
        {row.map((b) => {
          const fav = b.favoriteBy?.includes(uid);
          const shared = b.ownerId !== uid || b.isShared;
          return (
            <View key={b.id} style={{ width: cover }}>
              <Pressable
                onPress={() => onOpen(b)}
                onLongPress={() => onMenu(b)}
                delayLongPress={350}
                accessibilityRole="button"
                accessibilityLabel={`Abrir livro ${b.title}`}
                accessibilityHint="Toque e segure para mais opções"
                style={({ pressed }) => [{ transform: [{ translateY: pressed ? -4 : 0 }] }]}
              >
                <BookCover title={b.title} theme={b.theme} image={b.coverImage} width={cover} shared={shared} />
                {fav ? <Heart size={18} color={colors.burgundy} fill={colors.burgundy} style={styles.fav} /> : null}
              </Pressable>
            </View>
          );
        })}
      </View>
      {/* tábua da prateleira */}
      <LinearGradient colors={['#C9AE98', '#B39580', '#8F7260']} style={styles.plank} />
      {/* legendas ficam sob a prateleira: título legível + menu sempre visível */}
      <View style={[styles.shelfRow, { marginTop: 10 }]}>
        {row.map((b) => (
          <View key={b.id} style={[styles.caption, { width: cover }]}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.displayRegular, fontSize: 15, color: colors.darkBrown }} numberOfLines={1}>{b.title}</Text>
              <Text variant="caption" numberOfLines={1}>
                {b.pageCount} {b.pageCount === 1 ? 'página' : 'páginas'} · {formatDate(b.updatedAt)}
              </Text>
            </View>
            <Pressable
              onPress={() => onMenu(b)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`Mais opções de ${b.title}`}
              style={styles.more}
            >
              <MoreHorizontal size={20} color={colors.brown} strokeWidth={1.5} />
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

export function LibraryScreen() {
  const { width } = useWindowDimensions();
  const user = useAuthStore((s) => s.user)!;
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [menuBook, setMenuBook] = useState<Book | null>(null);

  useEffect(() => {
    return subscribeBooks(
      user.uid,
      (b) => { setBooks(b); setLoading(false); setError(''); },
      () => { setLoading(false); setError('Não conseguimos carregar seus livros. Verifique sua conexão e tente de novo.'); },
    );
  }, [user.uid, attempt]);

  const counts = useMemo<Record<Filter, number>>(() => {
    const active = books.filter((b) => !b.archived);
    return {
      all: active.length,
      fav: active.filter((b) => b.favoriteBy?.includes(user.uid)).length,
      mine: active.filter((b) => b.ownerId === user.uid).length,
      shared: active.filter((b) => b.ownerId !== user.uid || b.isShared).length,
      archived: books.filter((b) => b.archived).length,
    };
  }, [books, user.uid]);

  const visible = useMemo(() => {
    const t = q.trim().toLowerCase();
    return books
      .filter((b) => (filter === 'archived' ? b.archived : !b.archived))
      .filter((b) => {
        if (filter === 'fav') return b.favoriteBy?.includes(user.uid);
        if (filter === 'mine') return b.ownerId === user.uid;
        if (filter === 'shared') return b.ownerId !== user.uid || b.isShared;
        return true;
      })
      .filter((b) => !t || b.title.toLowerCase().includes(t) || b.description.toLowerCase().includes(t))
      // favoritos primeiro, depois recentes
      .sort((a, b) => Number(b.favoriteBy?.includes(user.uid)) - Number(a.favoriteBy?.includes(user.uid)) || b.updatedAt - a.updatedAt);
  }, [books, filter, q, user.uid]);

  const open = (b: Book) => router.push({ pathname: '/(app)/reader/[bookId]', params: { bookId: b.id } });
  const fabRef = useTourRef('library.fab');
  // Se o usuário fechou o formulário no meio do tour, volta ao passo do botão "Novo livro".
  useFocusEffect(useCallback(() => { useTour.getState().focused('library'); }, []));

  const newBook = () => {
    tourEvent('open-form');
    router.push('/(app)/book/form');
  };

  const actionsFor = (b: Book): SheetAction[] => {
    const isOwner = roleOf(b, user.uid) === 'owner';
    const fav = !!b.favoriteBy?.includes(user.uid);
    const fail = (title: string) => (e: unknown) =>
      void dialog.alert({ title, message: e instanceof Error ? e.message : 'Tente novamente.', tone: 'danger' });

    const askDelete = async () => {
      const ok = await dialog.confirm({
        title: 'Excluir este livro?',
        message: `“${b.title}” e todas as suas páginas serão apagados para sempre. Não dá para desfazer.`,
        tone: 'danger',
        icon: Trash2,
        confirmLabel: 'Excluir para sempre',
        cancelLabel: 'Manter o livro',
      });
      if (ok) deleteBook(b.id).then(() => toast.success('Livro excluído')).catch(fail('Não foi possível excluir'));
    };

    return [
      { label: 'Abrir', hint: 'Ler e folhear o livro.', icon: BookOpen, onPress: () => open(b) },
      {
        label: fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos',
        hint: fav ? 'Ele deixa de ficar no topo da estante.' : 'Fica sempre no topo da estante.',
        icon: fav ? HeartOff : Heart,
        onPress: () => toggleFavorite(b).catch(fail('Não foi possível favoritar')),
      },
      ...(isOwner ? [
        {
          label: 'Editar capa e aparência', hint: 'Título, cores, fontes e papel.', icon: Palette,
          onPress: () => router.push({ pathname: '/(app)/book/form', params: { bookId: b.id } }),
        },
        {
          label: 'Compartilhar', hint: 'Convide pessoas para ver ou editar.', icon: Share2,
          onPress: () => router.push({ pathname: '/(app)/book/[bookId]/share', params: { bookId: b.id } }),
        },
        {
          label: b.archived ? 'Tirar do arquivo' : 'Arquivar',
          hint: b.archived ? 'Volta para a estante.' : 'Esconde da estante sem apagar nada.',
          icon: b.archived ? ArchiveRestore : Archive,
          onPress: () =>
            setArchived(b.id, !b.archived)
              .then(() => toast.success(b.archived ? 'Livro devolvido à estante' : 'Livro arquivado'))
              .catch(fail('Não foi possível arquivar')),
        },
      ] : []),
      {
        label: 'Fazer uma cópia', hint: 'Cria outro livro igual a este.', icon: Copy,
        onPress: () => duplicateBook(b).then(() => toast.success('Cópia criada')).catch(fail('Não foi possível duplicar')),
      },
      ...(isOwner ? [{ label: 'Excluir livro', hint: 'Apaga o livro e todas as páginas.', icon: Trash2, destructive: true, onPress: () => { void askDelete(); } }] : []),
    ];
  };

  const rows = useMemo(() => toShelves(visible), [visible]);
  const firstName = (user.displayName ?? '').split(' ')[0];

  const empty = (() => {
    if (loading || error) return null;
    if (q.trim()) {
      return <EmptyState icon={SearchX} title="Nada encontrado" message={`Nenhum livro tem “${q.trim()}” no título ou na descrição. Tente outra palavra.`} actionLabel="Limpar busca" onAction={() => setQ('')} />;
    }
    if (filter === 'archived') return <EmptyState icon={Archive} title="Nenhum livro arquivado" message="Livros arquivados ficam guardados aqui, longe da estante. Para arquivar, toque nos três pontinhos de um livro." />;
    if (filter === 'shared') return <EmptyState icon={Users} title="Nada compartilhado ainda" message="Quando alguém convidar você para um livro, ele aparece aqui. Você também pode compartilhar os seus." />;
    if (filter === 'fav') return <EmptyState icon={Heart} title="Nenhum favorito" message="Toque nos três pontinhos de um livro e escolha “Adicionar aos favoritos” para deixá-lo sempre no topo." />;
    if (filter === 'mine' && books.length > 0) return <EmptyState icon={Library} title="Você ainda não criou livros" message="Os livros que você cria aparecem aqui." actionLabel="Criar meu primeiro livro" onAction={newBook} />;
    return <EmptyState icon={Library} title="Sua estante está vazia" message="Crie um livro para guardar fotos, textos, áudios e desenhos de momentos especiais." actionLabel="Criar meu primeiro livro" onAction={newBook} />;
  })();

  return (
    <PaperBackground>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.hand, fontSize: 22, lineHeight: 24, color: colors.link }}>{firstName ? `Olá, ${firstName}` : 'Olá'}</Text>
            <Text variant="title" style={{ fontSize: 32 }}>Minha estante</Text>
          </View>
          <IconButton icon={searching ? X : Search} label={searching ? 'Fechar busca' : 'Buscar livros'} onPress={() => { setSearching((s) => !s); setQ(''); }} active={searching} />
          <IconButton icon={User} label="Meu perfil" onPress={() => router.push('/(app)/profile')} />
        </View>

        {searching ? (
          <View style={styles.search}>
            <Search size={18} color={colors.muted} strokeWidth={1.5} />
            <TextInput
              autoFocus value={q} onChangeText={setQ} placeholder="Buscar por título ou descrição"
              placeholderTextColor={colors.tan} style={styles.searchInput} returnKeyType="search" clearButtonMode="while-editing"
              accessibilityLabel="Buscar livros"
            />
          </View>
        ) : null}

        {books.length > 0 ? (
          <FlatList
            horizontal
            data={filters}
            keyExtractor={(f) => f.key}
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={styles.filters}
            renderItem={({ item }) => (
              <Chip label={item.label} count={counts[item.key]} on={filter === item.key} onPress={() => setFilter(item.key)} />
            )}
          />
        ) : null}

        {error ? (
          <Banner kind="error" message={error} actionLabel="Tentar de novo" onAction={() => { setLoading(true); setError(''); setAttempt((n) => n + 1); }} style={{ marginHorizontal: 20, marginBottom: 8 }} />
        ) : null}

        <FlatList
          data={rows}
          keyExtractor={(r) => r.map((b) => b.id).join('-')}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={books.length > 0 ? { marginBottom: 16 } : undefined}>
              {books.length > 0 ? (
                <Tip storageKey="library-menu" title="Dica" message="Toque num livro para abrir. Use os três pontinhos abaixo dele para favoritar, editar, compartilhar ou arquivar." />
              ) : null}
            </View>
          }
          renderItem={({ item }) => <Shelf row={item} width={width} uid={user.uid} onOpen={open} onMenu={setMenuBook} />}
          ListEmptyComponent={empty ?? undefined}
        />

        <Pressable ref={fabRef} collapsable={false} style={styles.fab} onPress={newBook} accessibilityRole="button" accessibilityLabel="Criar novo livro">
          <Plus size={20} color={colors.onPrimary} strokeWidth={1.6} />
          <Text style={{ color: colors.onPrimary, fontFamily: fonts.sansMedium, fontSize: 15, letterSpacing: 0.3 }}>Novo livro</Text>
        </Pressable>
      </SafeAreaView>
      <TourOverlay screen="library" />
      {menuBook ? (
        <ActionSheet title={menuBook.title} subtitle="O que você quer fazer com este livro?" actions={actionsFor(menuBook)} onClose={() => setMenuBook(null)} />
      ) : null}
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingTop: 12, paddingBottom: 4, gap: 2 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 24, marginTop: 8, paddingHorizontal: 16,
    backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.sand, borderRadius: radius.pill,
  },
  searchInput: { flex: 1, fontFamily: fonts.serif, fontSize: 16, paddingVertical: 12, color: colors.ink },
  filters: { paddingHorizontal: 24, paddingVertical: 14, gap: 8 },
  list: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 120, flexGrow: 1 },
  shelfRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', zIndex: 2 },
  plank: {
    height: 7, marginTop: -2, marginHorizontal: -6, borderRadius: 4, zIndex: 1,
    shadowColor: colors.shadow, shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  more: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
  fav: { position: 'absolute', top: -6, left: -4 },
  fab: {
    position: 'absolute', right: 24, bottom: 28, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, height: 54,
    borderRadius: 27, backgroundColor: colors.primary,
    shadowColor: colors.shadow, shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
});
