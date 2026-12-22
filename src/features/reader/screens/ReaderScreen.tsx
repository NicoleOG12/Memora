import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Download, Ellipsis, LayoutGrid, List, Lock, Pencil, Plus, Route, Settings2, Share2, Star, Trash2, X,
  type LucideIcon,
} from 'lucide-react-native';
import { ActionRow, BottomSheet, Button, IconButton, Ornament, Text, Tip, dialog, toast } from '@/components/ui';
import { colors, fonts, radius, textures } from '@/theme';
import { useAuthStore } from '@/features/auth/authService';
import { roleOf, subscribeBook } from '@/features/books/bookService';
import { deletePage, insertPageAfter, sealPage, subscribePages, unsealPage, updatePageMeta } from '@/features/pages/pagesService';
import { PageView } from '@/features/pages/render/PageView';
import { formatDate } from '@/lib/utils';
import type { Book, Page } from '@/types/domain';
import { PAGE_ASPECT } from '@/types/domain';
import { TourOverlay, TourTarget, tourEvent, useTour } from '@/features/onboarding/tour';
import { OpenBook } from '../components/OpenBook';
import { lastPosition, positionOfPage, sidesAt } from '../lib/spreads';

const nowMs = () => Date.now();
const isLocked = (p: Page) => !!p.sealed && !!p.unlockAt && p.unlockAt > nowMs();
const isReadyToOpen = (p: Page) => !!p.sealed && !!p.unlockAt && p.unlockAt <= nowMs();

function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return { d, h, m, sec };
}

/** Face da cápsula do tempo ainda trancada, com contagem regressiva ao vivo. */
function LockedPage({ page, width }: { page: Page; width: number }) {
  const [t, setT] = useState(nowMs);
  useEffect(() => {
    const id = setInterval(() => setT(nowMs()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = countdown((page.unlockAt ?? 0) - t);
  const h = width / PAGE_ASPECT;
  const cell = (v: number, l: string) => (
    <View style={{ alignItems: 'center', minWidth: width * 0.18 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: width * 0.085, color: colors.link }}>{`${v}`.padStart(2, '0')}</Text>
      <Text style={{ fontFamily: fonts.sans, fontSize: Math.max(8, width * 0.03), color: colors.muted }}>{l}</Text>
    </View>
  );
  return (
    <View style={{ width, height: h, backgroundColor: colors.beige, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
      <Image source={textures.paper} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.15 }]} />
      <Lock size={width * 0.16} color={colors.link} strokeWidth={1.4} />
      <Text style={{ fontFamily: fonts.hand, fontSize: width * 0.08, color: colors.brown, textAlign: 'center' }}>Cápsula do tempo</Text>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {cell(left.d, 'dias')}{cell(left.h, 'horas')}{cell(left.m, 'min')}{cell(left.sec, 'seg')}
      </View>
      <Text style={{ fontFamily: fonts.serifItalic, fontSize: Math.max(9, width * 0.04), color: colors.muted }}>
        abre em {formatDate(page.unlockAt)}
      </Text>
    </View>
  );
}

const DAY = 86400000;
const capsulePresets = [
  { label: '+1 semana', ms: 7 * DAY },
  { label: '+1 mês', ms: 30 * DAY },
  { label: '+6 meses', ms: 182 * DAY },
  { label: '+1 ano', ms: 365 * DAY },
  { label: '+5 anos', ms: 5 * 365 * DAY },
];

function PageSheet({ book, page, number, canEdit, onClose }: { book: Book; page: Page; number: number; canEdit: boolean; onClose: () => void }) {
  return (
    <BottomSheet title={`Página ${number}`} subtitle="Título, capítulo, data e cápsula do tempo" onClose={onClose}>
      {(close) => <PageForm book={book} page={page} canEdit={canEdit} close={close} />}
    </BottomSheet>
  );
}

function PageForm({ book, page, canEdit, close }: { book: Book; page: Page; canEdit: boolean; close: () => void }) {
  const [title, setTitle] = useState(page.title ?? '');
  const [chapter, setChapter] = useState(page.chapterTitle ?? '');
  const [date, setDate] = useState(page.date ?? '');
  const [important, setImportant] = useState(!!page.important);
  const [unlockAt, setUnlockAt] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const dateOk = !date || /^\d{4}-\d{2}-\d{2}$/.test(date);
  /** Aceita só números e monta AAAA-MM-DD sozinho. */
  const onDate = (v: string) => {
    const d = v.replace(/\D/g, '').slice(0, 8);
    setDate([d.slice(0, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean).join('-'));
  };

  const run = async (fn: () => Promise<void>, doneMessage?: string) => {
    setBusy(true);
    try {
      await fn();
      if (doneMessage) toast.success(doneMessage);
      close();
    } catch (e) {
      void dialog.alert({ title: 'Não foi possível concluir', message: e instanceof Error ? e.message : 'Tente novamente.', tone: 'danger' });
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(
      () =>
        updatePageMeta(book.id, page, {
          title: title.trim(),
          chapterTitle: chapter.trim() || null,
          date: date || null,
          important,
        }),
      'Detalhes salvos',
    );

  return (
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {canEdit ? (
            <>
              <View style={{ gap: 4 }}>
                <Text variant="label">Título da página</Text>
                <TextInput value={title} onChangeText={setTitle} placeholder="Ex.: Nosso primeiro dia" placeholderTextColor={colors.tan} style={styles.input} />
                <Text variant="caption">Opcional. Aparece no índice e nas miniaturas.</Text>
              </View>
              <View style={{ gap: 4 }}>
                <Text variant="label">Esta página começa um capítulo?</Text>
                <TextInput value={chapter} onChangeText={setChapter} placeholder="Ex.: Infância" placeholderTextColor={colors.tan} style={styles.input} />
                <Text variant="caption">Escreva o nome do capítulo. Deixe vazio se não começar nenhum.</Text>
              </View>
              <View style={{ gap: 4 }}>
                <Text variant="label">Data da lembrança</Text>
                <TextInput value={date} onChangeText={onDate} placeholder="2026-05-20" placeholderTextColor={colors.tan} autoCapitalize="none" keyboardType="number-pad" maxLength={10}
                  style={[styles.input, !dateOk && { borderColor: colors.danger }]} />
                {!dateOk ? (
                  <Text variant="caption" color={colors.danger}>Data incompleta. Digite ano, mês e dia (ex.: 20260520).</Text>
                ) : (
                  <Text variant="caption">Opcional. Digite só os números: ano, mês e dia.</Text>
                )}
              </View>
              <Pressable onPress={() => setImportant((v) => !v)} style={styles.toggle} accessibilityRole="switch" accessibilityState={{ checked: important }}>
                <Star size={22} color={colors.gold} fill={important ? colors.gold : 'transparent'} />
                <View style={{ flex: 1 }}>
                  <Text>Momento importante</Text>
                  <Text variant="caption">Destaca esta página com uma estrela.</Text>
                </View>
              </Pressable>
              <Button title="Salvar detalhes" onPress={save} loading={busy} disabled={!dateOk} />

              <Ornament />

              <Text variant="label">Cápsula do tempo</Text>
              {isReadyToOpen(page) ? (
                <>
                  <Text variant="caption">A data chegou. Abra a cápsula para ver e editar o conteúdo guardado.</Text>
                  <Button title="Abrir cápsula" kind="olive" loading={busy} onPress={() => run(() => unsealPage(book.id, page), 'Cápsula aberta')} />
                </>
              ) : isLocked(page) ? (
                <Text variant="caption">Lacrada até {formatDate(page.unlockAt)}.</Text>
              ) : (
                <>
                  <Text variant="caption">Guarde esta página para o futuro: o conteúdo atual fica escondido de todos até a data que você escolher.</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {capsulePresets.map((p) => {
                      const target = nowMs() + p.ms;
                      const on = unlockAt !== null && Math.abs(unlockAt - target) < DAY;
                      return (
                        <Pressable key={p.label} onPress={() => setUnlockAt(target)} style={[styles.chip, on && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: on ? colors.onPrimary : colors.darkBrown }}>{p.label}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <Text variant={unlockAt ? 'hand' : 'caption'}>{unlockAt ? `Abrirá em ${formatDate(unlockAt)}` : 'Escolha quando ela poderá ser aberta.'}</Text>
                  <Button
                    title="Lacrar página"
                    kind="secondary"
                    disabled={!unlockAt}
                    loading={busy}
                    onPress={async () => {
                      const ok = await dialog.confirm({
                        title: 'Lacrar esta página?',
                        message: `Ninguém verá o conteúdo até ${formatDate(unlockAt!)}. Nem você poderá editá-la antes disso.`,
                        icon: Lock,
                        confirmLabel: 'Lacrar página',
                        cancelLabel: 'Ainda não',
                      });
                      if (ok) void run(() => sealPage(book.id, page, unlockAt!), 'Página lacrada');
                    }}
                  />
                </>
              )}

              <Ornament />
              <Button
                title="Excluir página"
                kind="danger"
                onPress={async () => {
                  const ok = await dialog.confirm({
                    title: 'Excluir esta página?',
                    message: 'O conteúdo desta página será apagado e isso não pode ser desfeito.',
                    tone: 'danger',
                    icon: Trash2,
                    confirmLabel: 'Excluir página',
                    cancelLabel: 'Manter',
                  });
                  if (ok) void run(() => deletePage(book.id, page.id), 'Página excluída');
                }}
              />
            </>
          ) : (
            <Text variant="caption">Você é leitor deste livro, então só pode ver os detalhes. Peça ao dono para te tornar editor se quiser alterar.</Text>
          )}
        </ScrollView>
  );
}

function IndexSheet({ pages, onGo, onClose }: { pages: Page[]; onGo: (i: number) => void; onClose: () => void }) {
  const chapters = pages.map((p, i) => ({ p, i })).filter((x) => !!x.p.chapterTitle);
  const marks = pages.map((p, i) => ({ p, i })).filter((x) => x.p.bookmarked);
  const row = (i: number, label: string, close: () => void, sub?: string) => (
    <Pressable key={`${label}-${i}`} onPress={() => { onGo(i); close(); }} style={styles.indexRow} accessibilityRole="button" accessibilityLabel={`${label}, página ${i + 1}`}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: fonts.display, fontSize: 17, color: colors.darkBrown }} numberOfLines={1}>{label}</Text>
        {sub ? <Text variant="caption">{sub}</Text> : null}
      </View>
      <View style={styles.dots} />
      <Text style={{ fontFamily: fonts.displayItalic, fontSize: 16, color: colors.brown }}>{i + 1}</Text>
    </Pressable>
  );
  return (
    <BottomSheet title="Índice" subtitle="Toque num item para ir até a página" onClose={onClose} maxHeight={0.75}>
      {(close) => (
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          <Text variant="label" style={{ marginBottom: 6 }}>Capítulos</Text>
          {chapters.length ? chapters.map(({ p, i }) => row(i, p.chapterTitle!, close, p.date ? formatDate(p.date) : undefined)) : (
            <Text variant="caption">Nenhum capítulo ainda. Em “Mais” › “Detalhes da página”, você pode iniciar um capítulo.</Text>
          )}
          <Ornament />
          <Text variant="label" style={{ marginBottom: 6 }}>Páginas marcadas</Text>
          {marks.length ? marks.map(({ p, i }) => row(i, p.title || `Página ${i + 1}`, close)) : (
            <Text variant="caption">Nenhuma página marcada. Em “Mais”, use “Marcar esta página” para guardar um lugar.</Text>
          )}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

function ThumbsSheet({ book, pages, current, onGo, onClose }: { book: Book; pages: Page[]; current: number; onGo: (i: number) => void; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const cols = 3;
  const w = (width - 32 - 12 * (cols - 1)) / cols;
  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.cream }}>
        <View style={styles.sheetHead}>
          <Text variant="heading" style={{ marginLeft: 16 }}>Miniaturas</Text>
          <IconButton icon={X} label="Fechar" onPress={onClose} />
        </View>
        <FlatList
          data={pages}
          numColumns={cols}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: 16, gap: 14 }}
          columnWrapperStyle={{ gap: 12 }}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => { onGo(index); onClose(); }} style={{ width: w }}>
              <View style={[styles.thumb, index === current && { borderColor: colors.primary, borderWidth: 2 }]}>
                {isLocked(item) ? (
                  <View style={{ width: w, height: w / PAGE_ASPECT, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.beige }}>
                    <Lock size={22} color={colors.link} />
                  </View>
                ) : (
                  <PageView theme={book.theme} background={item.background} elements={item.elements} width={w} />
                )}
              </View>
              <Text variant="caption" center style={{ marginTop: 4 }}>{index + 1}</Text>
            </Pressable>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

type MoreAction = 'bookmark' | 'page' | 'index' | 'thumbs' | 'organize' | 'export' | 'share';

function MoreSheet({
  hasPage, canEdit, bookmarked, onClose, onAction,
}: {
  hasPage: boolean; canEdit: boolean; bookmarked: boolean; onClose: () => void;
  onAction: (a: MoreAction) => void;
}) {
  return (
    <BottomSheet title="Mais opções" subtitle="Tudo o que você pode fazer neste livro" onClose={onClose}>
      {(close) => {
        const item = (icon: LucideIcon, label: string, hint: string, a: MoreAction) => (
          <ActionRow icon={icon} label={label} hint={hint} onPress={() => close(() => onAction(a))} />
        );
        return (
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
            <Text variant="label" style={styles.moreGroup}>Esta página</Text>
            {hasPage && canEdit ? item(Bookmark, bookmarked ? 'Remover marcador' : 'Marcar esta página', 'Guarde o lugar para voltar depois.', 'bookmark') : null}
            {hasPage ? item(Settings2, 'Detalhes da página', 'Título, capítulo, data e cápsula do tempo.', 'page') : null}
            {!hasPage ? <Text variant="caption">Este livro ainda não tem páginas.</Text> : null}

            <Text variant="label" style={styles.moreGroup}>Navegar pelo livro</Text>
            {item(List, 'Índice', 'Capítulos e páginas marcadas.', 'index')}
            {item(LayoutGrid, 'Miniaturas', 'Veja todas as páginas de uma vez.', 'thumbs')}
            {canEdit ? item(Route, 'Organizar', 'Linha do tempo, capítulos e ordem das páginas.', 'organize') : null}

            <Text variant="label" style={styles.moreGroup}>Levar para fora</Text>
            {item(Download, 'Exportar', 'Salve páginas como imagem ou PDF.', 'export')}
            {item(Share2, 'Compartilhar livro', 'Convide pessoas para ver ou editar.', 'share')}
          </ScrollView>
        );
      }}
    </BottomSheet>
  );
}

function ToolButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.toolBtn}>
      <Icon size={18} color={colors.cream} strokeWidth={1.9} />
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.cream }}>{label}</Text>
    </Pressable>
  );
}

export function ReaderScreen() {
  const { bookId, startPageId } = useLocalSearchParams<{ bookId: string; startPageId?: string }>();
  const { width } = useWindowDimensions();
  const user = useAuthStore((s) => s.user)!;

  const [book, setBook] = useState<Book | null>(null);
  const [bookLoaded, setBookLoaded] = useState(false);
  const [pages, setPages] = useState<Page[]>([]);
  const [pagesLoaded, setPagesLoaded] = useState(false);
  const [rawPosition, setPosition] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [sheet, setSheet] = useState<'none' | 'more' | 'page' | 'index' | 'thumbs'>('none');
  const startedRef = useRef(false);

  // Voltou do editor durante o tour: segue para a apresentação do menu "Mais".
  useFocusEffect(useCallback(() => { useTour.getState().focused('reader'); }, []));

  useEffect(() => subscribeBook(bookId, (b) => { setBook(b); setBookLoaded(true); }), [bookId]);
  useEffect(
    () =>
      subscribePages(bookId, (p) => {
        setPages(p);
        setPagesLoaded(true);
        if (!startedRef.current) {
          startedRef.current = true;
          const i = startPageId ? p.findIndex((x) => x.id === startPageId) : -1;
          if (i >= 0) setPosition(positionOfPage(i));
        }
      }),
    [bookId, startPageId],
  );

  const role = roleOf(book, user.uid);
  const canEdit = role === 'owner' || role === 'editor';
  const n = pages.length;
  const last = lastPosition(n);

  // Mantém a posição válida se páginas forem removidas.
  const position = Math.min(rawPosition, last);

  const sides = useMemo(() => sidesAt(position, n), [position, n]);
  const visible = [sides.left, sides.right].flatMap((s) => (s.kind === 'page' ? [s.index] : []));
  const current = selected !== null && visible.includes(selected) ? selected : visible[visible.length - 1] ?? null;
  const currentPage = current !== null ? pages[current] : undefined;

  const go = useCallback((i: number) => { setPosition(positionOfPage(i)); setSelected(i); }, []);

  const onTapPage = useCallback(
    async (i: number) => {
      setSelected(i);
      const p = pages[i];
      if (p && isReadyToOpen(p) && canEdit) {
        const ok = await dialog.confirm({
          title: 'A cápsula do tempo chegou!',
          message: 'A data que você escolheu chegou. Quer abrir esta página agora?',
          tone: 'success',
          icon: Lock,
          confirmLabel: 'Abrir cápsula',
          cancelLabel: 'Depois',
        });
        if (ok) {
          unsealPage(bookId, p)
            .then(() => toast.success('Cápsula aberta'))
            .catch((e) => dialog.alert({ title: 'Não foi possível abrir', message: e instanceof Error ? e.message : 'Tente novamente.', tone: 'danger' }));
        }
      }
    },
    [bookId, canEdit, pages],
  );

  const addPage = async () => {
    try {
      const after = current !== null ? current : n - 1;
      const id = await insertPageAfter(bookId, pages, after);
      router.push({ pathname: '/(app)/editor/[bookId]', params: { bookId, pageId: id } });
    } catch (e) {
      void dialog.alert({ title: 'Não foi possível criar a página', message: e instanceof Error ? e.message : 'Tente novamente.', tone: 'danger' });
    }
  };

  const editCurrent = () => {
    if (!currentPage) return;
    if (isLocked(currentPage) || currentPage.sealed) {
      void dialog.alert({
        title: 'Esta página está lacrada',
        message: 'Quando a data da cápsula do tempo chegar, abra a cápsula para poder editar o conteúdo.',
        icon: Lock,
      });
      return;
    }
    tourEvent('edit');
    router.push({ pathname: '/(app)/editor/[bookId]', params: { bookId, pageId: currentPage.id } });
  };

  const toggleBookmark = () => {
    if (!currentPage) return;
    const adding = !currentPage.bookmarked;
    updatePageMeta(bookId, currentPage, { bookmarked: adding })
      .then(() => toast.success(adding ? 'Página marcada' : 'Marcador removido'))
      .catch(() => toast.error('Não foi possível alterar o marcador. Tente de novo.'));
  };

  const onMore = (a: 'bookmark' | 'page' | 'index' | 'thumbs' | 'organize' | 'export' | 'share') => {
    setSheet('none');
    if (a === 'bookmark') toggleBookmark();
    else if (a === 'page' || a === 'index' || a === 'thumbs') setSheet(a);
    else if (a === 'organize') router.push({ pathname: '/(app)/book/[bookId]/organize', params: { bookId } });
    else if (a === 'export') router.push({ pathname: '/(app)/book/[bookId]/export', params: { bookId, pageIds: currentPage ? currentPage.id : undefined } });
    else router.push({ pathname: '/(app)/book/[bookId]/share', params: { bookId } });
  };

  if (!bookLoaded || !pagesLoaded) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
        <ActivityIndicator color={colors.gold} />
        <Text style={{ color: colors.sand }}>Abrindo seu livro…</Text>
      </View>
    );
  }

  if (!book) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }]}>
        <Text variant="heading" center style={{ color: colors.cream }}>Livro indisponível</Text>
        <Text center style={{ color: colors.sand, maxWidth: 300 }}>
          Este livro foi excluído ou você não tem mais acesso a ele. Se acha que é engano, peça um novo convite ao dono.
        </Text>
        <Button title="Voltar para a estante" kind="secondary" onPress={() => router.back()} />
      </View>
    );
  }

  const label =
    position === 0 ? 'Capa' : position === last ? 'Contracapa'
      : visible.length === 2 ? `Páginas ${visible[0] + 1}–${visible[1] + 1}` : visible.length === 1 ? `Página ${visible[0] + 1}` : 'Guarda';

  return (
    <View style={styles.root}>
      <Image source={textures.leather} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.35 }]} />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <IconButton icon={ArrowLeft} label="Voltar" color={colors.cream} onPress={() => router.back()} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.display, color: colors.cream, fontSize: 18 }} numberOfLines={1}>{book.title}</Text>
            <Text style={{ fontFamily: fonts.hand, color: colors.sand, fontSize: 16 }}>{label}</Text>
          </View>
          <TourTarget id="reader.more">
            <IconButton icon={Ellipsis} label="Mais opções" color={colors.cream} onPress={() => setSheet('more')} />
          </TourTarget>
        </View>

        <View style={{ flex: 1, justifyContent: 'center' }}>
          {n === 0 && position > 0 ? null : (
            <OpenBook
              book={book}
              pages={pages}
              position={position}
              onPositionChange={setPosition}
              onTapPage={onTapPage}
              renderLocked={(p, w) => <LockedPage page={p} width={w} />}
              width={width - 12}
            />
          )}
          {n === 0 ? (
            <View style={{ alignItems: 'center', gap: 12, marginTop: 24, paddingHorizontal: 32 }}>
              <Text variant="heading" center style={{ color: colors.cream }}>Um livro em branco</Text>
              <Text style={{ color: colors.sand }} center>
                {canEdit ? 'Comece adicionando a primeira página. Depois é só preencher com textos, fotos e adesivos.' : 'Ainda não há páginas neste livro. Volte mais tarde.'}
              </Text>
              {canEdit ? <Button title="Criar a primeira página" icon={Plus} onPress={addPage} /> : null}
            </View>
          ) : null}
        </View>

        {n > 0 ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            <Tip
              storageKey="reader-gestures"
              title="Como virar as páginas"
              message="Deslize para o lado ou toque nas bordas do livro. Toque numa página para selecioná-la e use “Editar” para mexer nela."
            />
          </View>
        ) : null}

        <View style={styles.bottomBar}>
          <IconButton icon={ChevronLeft} label="Página anterior" color={colors.cream} disabled={position === 0} onPress={() => setPosition((p) => Math.max(0, p - 1))} />
          <View style={styles.tools}>
            {canEdit && currentPage ? <TourTarget id="reader.edit"><ToolButton icon={Pencil} label="Editar" onPress={editCurrent} /></TourTarget> : null}
            {canEdit && n > 0 ? <ToolButton icon={Plus} label="Nova página" onPress={addPage} /> : null}
          </View>
          <TourTarget id="reader.next">
            <IconButton icon={ChevronRight} label="Próxima página" color={colors.cream} disabled={position >= last} onPress={() => { setPosition((p) => Math.min(last, p + 1)); tourEvent('turned'); }} />
          </TourTarget>
        </View>
      </SafeAreaView>

      <TourOverlay screen="reader" />

      {sheet === 'more' ? (
        <MoreSheet
          hasPage={!!currentPage}
          canEdit={canEdit}
          bookmarked={!!currentPage?.bookmarked}
          onClose={() => setSheet('none')}
          onAction={onMore}
        />
      ) : null}

      {sheet === 'page' && currentPage && current !== null ? (
        <PageSheet book={book} page={currentPage} number={current + 1} canEdit={canEdit} onClose={() => setSheet('none')} />
      ) : null}
      {sheet === 'index' ? <IndexSheet pages={pages} onGo={go} onClose={() => setSheet('none')} /> : null}
      {sheet === 'thumbs' ? <ThumbsSheet book={book} pages={pages} current={current ?? -1} onGo={go} onClose={() => setSheet('none')} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#2B1018' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 4 },
  bottomBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8 },
  tools: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  toolBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill,
    backgroundColor: 'rgba(248,243,238,0.10)', borderWidth: 1, borderColor: 'rgba(248,243,238,0.24)',
  },
  moreGroup: { marginTop: 14, marginBottom: 4, color: colors.muted },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  input: {
    borderWidth: 1, borderColor: colors.sand, borderRadius: radius.md, backgroundColor: colors.paper,
    paddingHorizontal: 14, paddingVertical: 11, fontFamily: fonts.serif, fontSize: 16, color: colors.ink,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.offWhite },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  indexRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingVertical: 8 },
  dots: { flex: 0.6, borderBottomWidth: 1, borderStyle: 'dotted', borderColor: colors.tan, marginBottom: 6 },
  thumb: {
    borderWidth: 1, borderColor: colors.sand, shadowColor: colors.shadow, shadowOpacity: 0.25, shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 }, backgroundColor: '#fff',
  },
});
