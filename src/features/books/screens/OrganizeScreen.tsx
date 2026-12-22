import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, SectionList, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BookOpen, ChevronLeft, ChevronRight, Lock, Search, SearchX, Star } from 'lucide-react-native';
import { Chip, EmptyState, IconButton, PaperBackground, Screen, ScreenHeader, Text, Tip, toast } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';
import { useAuthStore } from '@/features/auth/authService';
import { roleOf, subscribeBook } from '@/features/books/bookService';
import { movePage, subscribePages } from '@/features/pages/pagesService';
import { PageView } from '@/features/pages/render/PageView';
import { formatDate } from '@/lib/utils';
import { PAGE_ASPECT, type Book, type ElementType, type Page } from '@/types/domain';

type Tab = 'timeline' | 'index' | 'order';
type TypeFilter = 'all' | 'text' | 'image' | 'audio' | 'video' | 'sticker' | 'drawing';

const tabs: { key: Tab; label: string; help: string }[] = [
  { key: 'timeline', label: 'Linha do tempo', help: 'Suas páginas organizadas por data. Toque numa página para abri-la.' },
  { key: 'index', label: 'Capítulos', help: 'Os capítulos e as páginas marcadas do livro.' },
  { key: 'order', label: 'Ordem', help: 'Mude a posição das páginas dentro do livro.' },
];
const typeFilters: { key: TypeFilter; label: string }[] = [
  { key: 'all', label: 'Tudo' },
  { key: 'text', label: 'Textos' },
  { key: 'image', label: 'Fotos' },
  { key: 'audio', label: 'Áudios' },
  { key: 'video', label: 'Vídeos' },
  { key: 'sticker', label: 'Adesivos' },
  { key: 'drawing', label: 'Desenhos' },
];

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** A busca aceita palavras, "25/12/2024", "12/2024", "2024-12", "2024" ou o nome do mês. */
function matchesQuery(p: Page, raw: string): boolean {
  const q = norm(raw.trim());
  if (!q) return true;
  const text = norm(`${p.title ?? ''} ${p.chapterTitle ?? ''} ${p.searchText ?? ''}`);
  if (text.includes(q)) return true;
  if (!p.date) return false;
  const [y, m, d] = p.date.split('-');
  const br = q.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (br) return y === br[3] && Number(m) === Number(br[2]) && Number(d) === Number(br[1]);
  const mY = q.match(/^(\d{1,2})\/(\d{4})$/);
  if (mY) return y === mY[2] && Number(m) === Number(mY[1]);
  if (p.date.startsWith(q)) return true;
  const monthIdx = MONTHS.findIndex((mn) => norm(mn).startsWith(q) && q.length >= 3);
  return monthIdx >= 0 && Number(m) === monthIdx + 1;
}

const hasType = (p: Page, t: TypeFilter) => t === 'all' || (p.contentTypes as ElementType[] | undefined)?.includes(t as ElementType);

function snippet(p: Page): string {
  const s = (p.searchText ?? '').replace(p.title?.toLowerCase() ?? '', '').trim();
  return s.length > 90 ? `${s.slice(0, 90)}…` : s;
}

interface Item { page: Page; position: number }
interface Section { title: string; data: Item[] }

/** Agrupa por ano → mês, com os dias dentro de cada item. Páginas sem data vão ao final. */
function buildSections(items: Item[]): Section[] {
  const dated = items.filter((i) => i.page.date).sort((a, b) => a.page.date!.localeCompare(b.page.date!) || a.position - b.position);
  const map = new Map<string, Item[]>();
  for (const it of dated) {
    const [y, m] = it.page.date!.split('-');
    const key = `${MONTHS[Number(m) - 1]} de ${y}`;
    map.set(key, [...(map.get(key) ?? []), it]);
  }
  const sections: Section[] = [...map.entries()].map(([title, data]) => ({ title, data }));
  const undated = items.filter((i) => !i.page.date);
  if (undated.length) sections.push({ title: 'Sem data', data: undated });
  return sections;
}

export function OrganizeScreen() {
  const { bookId } = useLocalSearchParams<{ bookId: string }>();
  const { width } = useWindowDimensions();
  const user = useAuthStore((s) => s.user)!;
  const [book, setBook] = useState<Book | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [tab, setTab] = useState<Tab>('timeline');
  const [q, setQ] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [onlyImportant, setOnlyImportant] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => subscribeBook(bookId, setBook), [bookId]);
  useEffect(() => subscribePages(bookId, setPages), [bookId]);

  const canEdit = ['owner', 'editor'].includes(roleOf(book, user.uid) ?? '');
  const open = (p: Page) => router.push({ pathname: '/(app)/reader/[bookId]', params: { bookId, startPageId: p.id } });

  const items = useMemo<Item[]>(
    () =>
      pages
        .map((page, position) => ({ page, position }))
        .filter(({ page }) => matchesQuery(page, q) && hasType(page, type) && (!onlyImportant || page.important)),
    [pages, q, type, onlyImportant],
  );
  const sections = useMemo(() => buildSections(items), [items]);
  const chapters = useMemo(() => pages.map((page, position) => ({ page, position })).filter((i) => i.page.chapterTitle), [pages]);

  const move = async (dir: -1 | 1) => {
    if (picked === null) return;
    const to = picked + dir;
    if (to < 0 || to >= pages.length) return;
    try {
      await movePage(bookId, pages, picked, to);
      setPicked(to);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível mover a página. Tente de novo.');
    }
  };

  const Thumb = ({ page, w }: { page: Page; w: number }) =>
    page.sealed && page.unlockAt && page.unlockAt > Date.now() ? (
      <View style={{ width: w, height: w / PAGE_ASPECT, backgroundColor: colors.beige, alignItems: 'center', justifyContent: 'center' }}>
        <Lock size={w * 0.3} color={colors.link} />
      </View>
    ) : book ? (
      <PageView theme={book.theme} background={page.background} elements={page.elements} width={w} />
    ) : null;

  const cols = 3;
  const gridW = (width - 32 - 12 * (cols - 1)) / cols;

  return (
    <PaperBackground>
      <Screen>
        <ScreenHeader title="Organizar" subtitle={book?.title} />

        <View style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((t) => (
            <Pressable
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[styles.tab, tab === t.key && styles.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.key }}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: tab === t.key ? colors.primary : colors.muted }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text variant="caption" style={{ paddingHorizontal: 20, paddingBottom: 8 }}>{tabs.find((t) => t.key === tab)?.help}</Text>

        {tab === 'timeline' ? (
          <View style={{ paddingHorizontal: 16, gap: 8, paddingBottom: 6 }}>
            <View style={styles.search}>
              <Search size={18} color={colors.muted} />
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder="Buscar por palavra, mês ou data"
                placeholderTextColor={colors.tan}
                style={styles.searchInput}
                autoCapitalize="none"
                returnKeyType="search"
                accessibilityLabel="Buscar páginas"
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Chip label="Importantes" icon={Star} on={onlyImportant} onPress={() => setOnlyImportant((v) => !v)} />
              {typeFilters.map((f) => (
                <Chip key={f.key} label={f.label} on={type === f.key} onPress={() => setType(f.key)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {tab === 'timeline' ? (
          <SectionList
            sections={sections}
            keyExtractor={(i) => i.page.id}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
            stickySectionHeadersEnabled={false}
            ListEmptyComponent={
              pages.length ? (
                <EmptyState
                  icon={SearchX}
                  title="Nada encontrado"
                  message="Nenhuma página combina com a busca ou os filtros escolhidos."
                  actionLabel="Limpar filtros"
                  onAction={() => { setQ(''); setType('all'); setOnlyImportant(false); }}
                />
              ) : (
                <EmptyState icon={BookOpen} title="Livro sem páginas" message="Quando você criar páginas, elas aparecem aqui organizadas pela data da lembrança." />
              )
            }
            renderSectionHeader={({ section }) => (
              <View style={{ marginTop: 16 }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.link, textTransform: 'capitalize' }}>{section.title}</Text>
                <View style={styles.rule} />
              </View>
            )}
            renderItem={({ item }) => (
              <Pressable onPress={() => open(item.page)} style={styles.entry}>
                <View style={styles.entryThumb}><Thumb page={item.page} w={64} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {item.page.important ? <Star size={14} color={colors.gold} fill={colors.gold} /> : null}
                    <Text style={{ fontFamily: fonts.display, fontSize: 16, color: colors.darkBrown, flexShrink: 1 }} numberOfLines={1}>
                      {item.page.title || item.page.chapterTitle || `Página ${item.position + 1}`}
                    </Text>
                  </View>
                  <Text variant="caption">{item.page.date ? formatDate(item.page.date) : 'Sem data'} · página {item.position + 1}</Text>
                  {snippet(item.page) ? <Text variant="caption" numberOfLines={2}>{snippet(item.page)}</Text> : null}
                </View>
              </Pressable>
            )}
          />
        ) : null}

        {tab === 'index' ? (
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
            {chapters.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="Nenhum capítulo ainda"
                message="Para criar um, abra uma página no livro, vá em “Mais” › “Detalhes da página” e escreva o nome do capítulo."
              />
            ) : null}
            {chapters.map(({ page, position }) => (
              <Pressable key={page.id} onPress={() => open(page)} style={styles.indexRow}>
                <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.darkBrown, flexShrink: 1 }} numberOfLines={1}>{page.chapterTitle}</Text>
                <View style={styles.dots} />
                <Text style={{ fontFamily: fonts.displayItalic, fontSize: 17, color: colors.brown }}>{position + 1}</Text>
              </Pressable>
            ))}
            {pages.some((p) => p.bookmarked) ? (
              <>
                <Text variant="label" style={{ marginTop: 24, marginBottom: 6 }}>Páginas marcadas</Text>
                {pages.map((p, i) => p.bookmarked ? (
                  <Pressable key={p.id} onPress={() => open(p)} style={styles.indexRow}>
                    <Text style={{ fontFamily: fonts.serif, fontSize: 16, flexShrink: 1 }} numberOfLines={1}>{p.title || `Página ${i + 1}`}</Text>
                    <View style={styles.dots} />
                    <Text style={{ fontFamily: fonts.displayItalic, fontSize: 16, color: colors.brown }}>{i + 1}</Text>
                  </Pressable>
                ) : null)}
              </>
            ) : null}
          </ScrollView>
        ) : null}

        {tab === 'order' ? (
          <>
            {canEdit && pages.length > 1 ? (
              <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
                <Tip storageKey="organize-order" title="Como mudar a ordem" message="Toque numa página para escolhê-la e use as setas para mover para antes ou depois. Segure uma página para abri-la." />
              </View>
            ) : null}
            <FlatList
              data={pages}
              numColumns={cols}
              keyExtractor={(p) => p.id}
              extraData={picked}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 110, gap: 14 }}
              columnWrapperStyle={{ gap: 12 }}
              ListEmptyComponent={<EmptyState icon={BookOpen} title="Livro sem páginas" message="Crie páginas no livro para poder organizá-las aqui." />}
              renderItem={({ item, index }) => (
                <Pressable
                  onPress={() => (canEdit ? setPicked((p) => (p === index ? null : index)) : open(item))}
                  onLongPress={() => open(item)}
                  style={{ width: gridW }}
                >
                  <View style={[styles.gridThumb, picked === index && { borderColor: colors.primary, borderWidth: 2, transform: [{ translateY: -4 }] }]}>
                    <Thumb page={item} w={gridW} />
                  </View>
                  <Text variant="caption" center style={{ marginTop: 4 }}>{index + 1}</Text>
                </Pressable>
              )}
            />
            {picked !== null ? (
              <View style={styles.mover}>
                <IconButton icon={ChevronLeft} label="Mover para antes" disabled={picked === 0} onPress={() => move(-1)} />
                <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.darkBrown }}>Página {picked + 1}</Text>
                <IconButton icon={ChevronRight} label="Mover para depois" disabled={picked >= pages.length - 1} onPress={() => move(1)} />
              </View>
            ) : null}
          </>
        ) : null}
      </Screen>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', paddingHorizontal: 16, borderBottomWidth: 1, borderColor: colors.line, marginBottom: 10 },
  tab: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderBottomWidth: 2, borderColor: 'transparent', marginBottom: -1 },
  tabOn: { borderColor: colors.primary },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: radius.pill,
    borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.paper,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontFamily: fonts.serif, fontSize: 15, color: colors.ink },
  rule: { height: 1, backgroundColor: colors.line, marginTop: 2, marginBottom: 6 },
  entry: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  entryThumb: {
    backgroundColor: '#fff', padding: 2, borderRadius: 2, shadowColor: colors.shadow, shadowOpacity: 0.14,
    shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 2, alignSelf: 'flex-start',
  },
  indexRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingVertical: 8 },
  dots: { flex: 1, borderBottomWidth: 1, borderStyle: 'dotted', borderColor: colors.tan, marginBottom: 6 },
  gridThumb: {
    borderWidth: 1, borderColor: colors.sand, backgroundColor: '#fff', shadowColor: colors.shadow, shadowOpacity: 0.14, shadowRadius: 7,
    shadowOffset: { width: 0, height: 3 },
  },
  mover: {
    position: 'absolute', bottom: 20, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12,
    backgroundColor: colors.offWhite, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.sand,
    shadowColor: colors.shadow, shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6,
  },
});
