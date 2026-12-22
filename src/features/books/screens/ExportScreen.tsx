import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { captureRef } from 'react-native-view-shot';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library/legacy';
import { Check, FileText, Image as ImageIcon, Lock, Share2 } from 'lucide-react-native';
import { Banner, Button, EmptyState, PaperBackground, Screen, ScreenHeader, Text, dialog, toast } from '@/components/ui';
import { colors, fonts } from '@/theme';
import { subscribeBook } from '@/features/books/bookService';
import { subscribePages } from '@/features/pages/pagesService';
import { PageView } from '@/features/pages/render/PageView';
import { PAGE_ASPECT, type Book, type Page } from '@/types/domain';

const STAGE_W = 360;
const OUT_W = 1080;
/** Tempo para imagens remotas (expo-image) terminarem de carregar antes da captura. */
const SETTLE_MS = 900;

const isLocked = (p: Page) => !!p.sealed && !!p.unlockAt && p.unlockAt > Date.now();
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

type Job = 'pdf' | 'share' | 'gallery' | null;

export function ExportScreen() {
  const params = useLocalSearchParams<{ bookId: string; pageIds?: string }>();
  const pageIdsList = useMemo(() => {
    if (!params.pageIds) return undefined;
    return typeof params.pageIds === 'string' ? params.pageIds.split(',') : (params.pageIds as string[]);
  }, [params.pageIds]);
  const { width } = useWindowDimensions();
  const [book, setBook] = useState<Book | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [job, setJob] = useState<Job>(null);
  const [progress, setProgress] = useState('');
  const [stage, setStage] = useState<Page | null>(null);
  const stageRef = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => subscribeBook(params.bookId, setBook), [params.bookId]);
  useEffect(
    () =>
      subscribePages(params.bookId, (p) => {
        setPages(p);
        // Seleção inicial: páginas pedidas ou o livro todo.
        setSelected((cur) => cur ?? new Set(pageIdsList?.length ? pageIdsList : p.map((x) => x.id)));
      }),
    [params.bookId, pageIdsList],
  );

  const chosen = useMemo(() => pages.filter((p) => selected?.has(p.id) && !isLocked(p)), [pages, selected]);
  const skipped = (selected?.size ?? 0) - chosen.length;

  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  /** Renderiza a página no palco, espera estabilizar e captura. */
  const capture = async (page: Page, kind: 'base64' | 'tmpfile') => {
    setStage(page);
    await wait(SETTLE_MS);
    if (!stageRef.current) throw new Error('Não foi possível preparar a página.');
    return captureRef(stageRef, {
      format: 'jpg',
      quality: 0.92,
      width: OUT_W,
      height: Math.round(OUT_W / PAGE_ASPECT),
      result: kind,
    });
  };

  const run = async (kind: Exclude<Job, null>, fn: () => Promise<void>) => {
    if (job) return;
    if (!chosen.length) { toast.info('Toque nas páginas que você quer exportar.'); return; }
    setJob(kind);
    try {
      await fn();
    } catch (e) {
      void dialog.alert({
        title: 'Não foi possível exportar',
        message: e instanceof Error ? e.message : 'Tente de novo em instantes.',
        tone: 'danger',
      });
    } finally {
      setJob(null);
      setStage(null);
      setProgress('');
    }
  };

  const exportPdf = () =>
    run('pdf', async () => {
      const images: string[] = [];
      for (let i = 0; i < chosen.length; i++) {
        setProgress(`Página ${i + 1} de ${chosen.length}`);
        images.push(await capture(chosen[i], 'base64'));
      }
      setProgress('Montando o PDF…');
      const w = 432;
      const h = Math.round(w / PAGE_ASPECT);
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><style>
        @page { margin: 0; }
        html, body { margin: 0; padding: 0; }
        .p { width: ${w}px; height: ${h}px; page-break-after: always; overflow: hidden; }
        .p:last-child { page-break-after: auto; }
        img { width: ${w}px; height: ${h}px; display: block; }
      </style></head><body>${images.map((b) => `<div class="p"><img src="data:image/jpeg;base64,${b}"/></div>`).join('')}</body></html>`;
      const { uri } = await Print.printToFileAsync({ html, width: w, height: h });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: book?.title });
      } else {
        void dialog.alert({ title: 'PDF criado', message: `O arquivo foi salvo em:\n${uri}`, tone: 'success' });
      }
    });

  const shareImage = () =>
    run('share', async () => {
      setProgress('Preparando a imagem…');
      const uri = await capture(chosen[0], 'tmpfile');
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg' });
    });

  const saveToGallery = () =>
    run('gallery', async () => {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) throw new Error('Permissão negada. Ative o acesso à galeria nas configurações.');
      for (let i = 0; i < chosen.length; i++) {
        setProgress(`Salvando ${i + 1} de ${chosen.length}`);
        await MediaLibrary.saveToLibraryAsync(await capture(chosen[i], 'tmpfile'));
      }
      toast.success(chosen.length === 1 ? 'Página salva na galeria' : `${chosen.length} páginas salvas na galeria`);
    });

  const cols = 4;
  const w = (width - 32 - 10 * (cols - 1)) / cols;
  const allOn = !!selected && selected.size === pages.length;

  return (
    <PaperBackground>
      <Screen>
        <ScreenHeader title="Exportar" subtitle={book?.title} closeIcon onBack={job ? () => undefined : undefined} />

        {pages.length > 0 ? (
          <View style={styles.bar}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.darkBrown }}>
                {chosen.length} {chosen.length === 1 ? 'página escolhida' : 'páginas escolhidas'}
              </Text>
              <Text variant="caption">Toque nas páginas para escolher quais exportar.</Text>
            </View>
            <Pressable
              onPress={() => setSelected(new Set(allOn ? [] : pages.map((p) => p.id)))}
              disabled={!!job}
              hitSlop={8}
              accessibilityRole="button"
              style={styles.selectAll}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.link }}>{allOn ? 'Limpar' : 'Escolher todas'}</Text>
            </Pressable>
          </View>
        ) : null}

        {skipped > 0 ? (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            <Banner kind="info" message={`${skipped} ${skipped === 1 ? 'página lacrada fica' : 'páginas lacradas ficam'} de fora, porque o conteúdo só abre na data escolhida.`} />
          </View>
        ) : null}

        <FlatList
          data={pages}
          numColumns={cols}
          keyExtractor={(p) => p.id}
          extraData={selected}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12, gap: 12 }}
          columnWrapperStyle={{ gap: 10 }}
          ListEmptyComponent={
            <EmptyState icon={FileText} title="Nada para exportar" message="Este livro ainda não tem páginas. Crie uma página e volte aqui para exportar." />
          }
          renderItem={({ item, index }) => {
            const on = !!selected?.has(item.id);
            const locked = isLocked(item);
            return (
              <Pressable
                onPress={() => toggle(item.id)}
                disabled={!!job}
                style={{ width: w }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled: !!job }}
                accessibilityLabel={`Página ${index + 1}${locked ? ', lacrada' : ''}`}
              >
                <View style={[styles.thumb, on && { borderColor: colors.primary, borderWidth: 2 }]}>
                  {locked || !book ? (
                    <View style={{ width: w, height: w / PAGE_ASPECT, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.beige }}>
                      <Lock size={18} color={colors.link} />
                    </View>
                  ) : (
                    <PageView theme={book.theme} background={item.background} elements={item.elements} width={w} />
                  )}
                  {on ? <View style={styles.check}><Check size={12} color={colors.onPrimary} /></View> : null}
                </View>
                <Text variant="caption" center>{index + 1}</Text>
              </Pressable>
            );
          }}
        />

        <View style={styles.actions}>
          {progress ? <Text variant="caption" center>{progress}</Text> : null}
          <Button title="Gerar PDF do livro" icon={FileText} onPress={exportPdf} loading={job === 'pdf'} disabled={!!job || !chosen.length} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Salvar na galeria" kind="secondary" icon={ImageIcon} small style={{ flex: 1 }} onPress={saveToGallery} loading={job === 'gallery'} disabled={!!job || !chosen.length} />
            <Button title="Enviar imagem" kind="secondary" icon={Share2} small style={{ flex: 1 }} onPress={shareImage} loading={job === 'share'} disabled={!!job || chosen.length !== 1} />
          </View>
          <Text variant="caption" center>
            {chosen.length > 1
              ? '“Enviar imagem” funciona com uma página por vez. Para várias, use o PDF ou a galeria.'
              : 'O PDF reúne as páginas escolhidas em um só arquivo.'}
          </Text>
        </View>
      </Screen>

      {/* Palco de captura: a página é desenhada com o mesmo PageView usado em todo o app. */}
      {stage && book ? (
        <View pointerEvents="none" style={styles.stageWrap}>
          <View ref={stageRef} collapsable={false} style={{ width: STAGE_W, height: STAGE_W / PAGE_ASPECT, backgroundColor: '#fff' }}>
            <PageView theme={book.theme} background={stage.background} elements={stage.elements} width={STAGE_W} />
          </View>
        </View>
      ) : null}
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, paddingTop: 8 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 10 },
  selectAll: { minHeight: 44, justifyContent: 'center' },
  thumb: {
    borderWidth: 1, borderColor: colors.sand, backgroundColor: '#fff', shadowColor: colors.shadow, shadowOpacity: 0.12,
    shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
  check: { position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  actions: { padding: 16, gap: 10, borderTopWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(248,243,238,0.95)' },
  // Fica atrás da interface (opaca), mas dentro da tela para a captura funcionar no Android e no iOS.
  stageWrap: { position: 'absolute', top: 0, left: 0, zIndex: -1, opacity: 1 },
});
