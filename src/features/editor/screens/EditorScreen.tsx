import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import {
  ArrowDown, ArrowLeft, ArrowUp, Camera, Check, ClipboardPaste, Copy, CopyPlus, Film, ImagePlus, Images, Lock, LockOpen, Mic,
  Palette, PenLine, Redo2, Scissors, SlidersHorizontal, Sticker, Trash2, Type, Undo2, X, type LucideIcon,
} from 'lucide-react-native';
import { Banner, Button, IconButton, Text, Tip, toast } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';
import { roleOf, subscribeBook } from '@/features/books/bookService';
import {
  importRemoteImage, pickAndUploadAudioFile, pickAndUploadImage, pickAndUploadVideo, uploadRecordedAudio, type PickSource,
} from '@/features/media/pickers';
import { videoPoster } from '@/features/media/cloudinary';
import { useAuthStore } from '@/features/auth/authService';
import { TourOverlay, TourTarget, tourEvent, tourSteps, useTour, useTourRef } from '@/features/onboarding/tour';
import { PAGE_ASPECT, PAGE_WIDTH, type Book, type CloudImage } from '@/types/domain';
import { createAudio, createImage, createVideo } from '../model/elements';
import { selectSelected, useEditorStore, type SaveStatus } from '../store/editorStore';
import { flushEditorSave, useEditorSession } from '../store/useEditorSession';
import { EditorCanvas } from '../components/EditorCanvas';
import {
  AudioRecorderPanel, BackgroundPanel, CollagePanel, DrawingOverlay, DrawingToolbar, PropertiesPanel, StickerPanel, TextPanel, Chip,
  useDrawingState,
} from '../panels/Panels';
import { PexelsPanel, type PexelsPhoto } from '../panels/PexelsPanel';

type Tool = 'text' | 'sticker' | 'collage' | 'bg' | 'audio' | 'pexels' | 'props';

const toolTitle: Record<Tool, string> = {
  text: 'Adicionar texto',
  sticker: 'Adesivos',
  collage: 'Fitas, papéis e carimbos',
  bg: 'Fundo da página',
  audio: 'Gravar ou enviar áudio',
  pexels: 'Banco de fotos gratuitas',
  props: 'Ajustes do item selecionado',
};

const toolHelp: Partial<Record<Tool, string>> = {
  text: 'Toque num estilo para colocá-lo na página. Depois, toque duas vezes no texto para escrever.',
  sticker: 'Toque num adesivo para colocá-lo na página. Depois é só arrastar para o lugar certo.',
  collage: 'Toque numa opção para colocá-la na página.',
  bg: 'Escolha a cor e o padrão do papel desta página.',
  audio: 'O áudio aparece na página como um botão de play para quem ler.',
  pexels: 'Escolha se a foto entra como imagem ou como fundo da página.',
};

const statusLabel: Record<SaveStatus, string> = {
  idle: '',
  dirty: 'Alterações ainda não salvas…',
  saving: 'Salvando…',
  saved: 'Tudo salvo',
  merged: 'Salvo (juntamos com a edição de outra pessoa)',
  error: 'Sem conexão. Vamos tentar de novo',
};

function ToolButton({ icon: Icon, label, on, onPress, disabled, danger }: { icon: LucideIcon; label: string; on?: boolean; onPress: () => void; disabled?: boolean; danger?: boolean }) {
  const fg = on ? colors.primary : danger ? colors.danger : colors.brown;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: !!on }}
      style={[styles.tool, on && styles.toolOn, disabled && { opacity: 0.4 }]}
    >
      <Icon size={21} color={fg} strokeWidth={1.4} />
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12, color: fg }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const ToolDivider = () => <View style={styles.divider} />;

function EditorBody({ book, bookId, pageId, readOnly }: { book: Book; bookId: string; pageId: string; readOnly: boolean }) {
  const loaded = useEditorSession(bookId, pageId, readOnly);
  const [area, setArea] = useState({ w: 0, h: 0 });
  const [tool, setTool] = useState<Tool | null>(null);
  const [drawing, setDrawing] = useState(false);
  const drawState = useDrawingState();
  const [busy, setBusy] = useState(false);
  const [pexelsAs, setPexelsAs] = useState<'photo' | 'background'>('photo');

  const store = useEditorStore;
  const selected = useEditorStore(useShallow(selectSelected));
  const saveStatus = useEditorStore((s) => s.saveStatus);
  const canUndo = useEditorStore((s) => s.past.length > 0);
  const canRedo = useEditorStore((s) => s.future.length > 0);
  const hasClipboard = useEditorStore((s) => s.clipboard.length > 0);
  const isEmpty = useEditorStore((s) => s.elements.length === 0);
  const count = useEditorStore((s) => s.elements.length);
  const sealed = useEditorStore((s) => !!s.base?.sealed);

  const one = selected.length === 1 ? selected[0] : null;
  const ids = selected.map((e) => e.id);

  // Tour guiado: refs dos destaques, rolagem da barra de ferramentas e aviso de "item adicionado".
  const headerRef = useTourRef('editor.header');
  const canvasRef = useTourRef('editor.canvas');
  const panelRef = useTourRef('editor.panel');
  const toolsScroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const tourStep = useTour((s) => (s.active ? s.index : -1));
  const lastCount = useRef(count);
  useEffect(() => {
    if (count > lastCount.current) tourEvent('added');
    lastCount.current = count;
  }, [count]);
  useEffect(() => {
    if (tourStep < 0) return;
    const id = tourSteps[tourStep]?.id;
    if (id === 'editor-text') toolsScroll.current?.scrollTo({ x: 0, animated: true });
    if (id === 'editor-sticker') toolsScroll.current?.scrollTo({ x: 300, animated: true });
  }, [tourStep]);

  const onLayout = (e: LayoutChangeEvent) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const canvasW = Math.max(120, Math.min(area.w - 28, (area.h - 16) * PAGE_ASPECT));

  const close = useCallback(async () => {
    await flushEditorSave();
    router.back();
    tourEvent('closed-editor');
  }, []);

  const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : 'Não foi possível concluir. Tente de novo.');

  /** Executa uma operação demorada (upload) sem permitir toques duplicados. */
  const work = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const addPhoto = (source: PickSource) =>
    work(async () => {
      const res = await pickAndUploadImage(source, bookId);
      if (!res) return;
      store.getState().add(createImage(res, store.getState().elements));
    });

  const addVideo = () =>
    work(async () => {
      const res = await pickAndUploadVideo(bookId);
      if (!res) return;
      store.getState().add(
        createVideo(res.url, store.getState().elements, videoPoster(res.url), res.publicId, res.duration ? Math.round(res.duration * 1000) : undefined),
      );
    });

  const addAudioFile = () =>
    work(async () => {
      const res = await pickAndUploadAudioFile(bookId);
      if (!res) return;
      store.getState().add(createAudio(res.url, res.duration ? Math.round(res.duration * 1000) : undefined, store.getState().elements, res.publicId));
      setTool(null);
    });

  const addRecorded = (uri: string, durationMs: number) =>
    work(async () => {
      const res = await uploadRecordedAudio(uri, bookId);
      store.getState().add(createAudio(res.url, durationMs, store.getState().elements, res.publicId));
      setTool(null);
    });

  const pickPexels = (p: PexelsPhoto) =>
    work(async () => {
      // Copia para o Cloudinary: a imagem fica sob controle do app e otimizada.
      const res: CloudImage = await importRemoteImage(p.full, bookId);
      if (pexelsAs === 'background') {
        store.getState().setBackground({ kind: 'image', image: res, opacity: 1 });
      } else {
        store.getState().add(createImage(res, store.getState().elements));
      }
      setTool(null);
    });

  const toggleTool = (t: Tool) => {
    setTool((cur) => (cur === t ? null : t));
    if (t === 'text') tourEvent('tool-text');
    if (t === 'sticker') tourEvent('tool-sticker');
  };

  if (!loaded) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
        <ActivityIndicator color={colors.primary} />
        <Text variant="caption">Abrindo a página…</Text>
      </View>
    );
  }

  if (sealed) {
    return (
      <SafeAreaView style={[styles.root, { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }]}>
        <Lock size={36} color={colors.link} strokeWidth={1.5} />
        <Text variant="heading" center>Página lacrada</Text>
        <Text center color={colors.muted} style={{ maxWidth: 300 }}>
          Esta página é uma cápsula do tempo. Quando a data de abertura chegar, abra a cápsula no livro para voltar a editá-la.
        </Text>
        <Button title="Voltar ao livro" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  const locked = !!one?.locked;

  return (
    <>
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Cabeçalho */}
        <View ref={headerRef} collapsable={false} style={styles.header}>
          <TourTarget id="editor.back">
            <IconButton icon={ArrowLeft} label="Salvar e voltar ao livro" onPress={close} />
          </TourTarget>
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 16, color: colors.darkBrown }} numberOfLines={1}>{book.title}</Text>
            <Text variant="caption" style={{ color: saveStatus === 'error' ? colors.danger : colors.muted }} accessibilityLiveRegion="polite">
              {readOnly ? 'Somente leitura' : statusLabel[saveStatus]}
            </Text>
          </View>
          <IconButton icon={Undo2} label="Desfazer" disabled={!canUndo || readOnly} onPress={() => store.getState().undo()} />
          <IconButton icon={Redo2} label="Refazer" disabled={!canRedo || readOnly} onPress={() => store.getState().redo()} />
        </View>

        {!readOnly && !drawing ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
            <Tip
              storageKey="editor-gestures"
              title="Como mexer nos itens"
              message="Toque para selecionar. Arraste para mover. Com dois dedos, aumente ou gire. Toque duas vezes num texto para escrever."
            />
          </View>
        ) : null}

        {readOnly ? (
          <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
            <Banner kind="info" message="Você tem acesso só para ler este livro. Peça ao dono para te tornar editor se quiser alterar." />
          </View>
        ) : null}

        {/* Mesa de trabalho */}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onLayout={onLayout}>
          {area.w > 0 ? (
            <View ref={canvasRef} collapsable={false} style={{ width: canvasW, height: canvasW / PAGE_ASPECT }}>
              <EditorCanvas theme={book.theme} width={canvasW} />
              {drawing ? <DrawingOverlay scale={canvasW / PAGE_WIDTH} state={drawState} /> : null}
              {isEmpty && !drawing && !readOnly ? (
                <View style={styles.emptyPage} pointerEvents="none">
                  <Text variant="heading" center>Página em branco</Text>
                  <Text variant="caption" center>Use a barra de baixo: toque em “Texto” ou “Galeria” para começar.</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {busy ? (
            <View style={styles.busy} pointerEvents="auto">
              <ActivityIndicator color={colors.primary} />
              <Text variant="caption">Enviando… isso pode levar alguns segundos</Text>
            </View>
          ) : null}
        </View>

        {drawing ? (
          <View style={styles.dock}>
            <DrawingToolbar state={drawState} onClose={() => { drawState.reset(); setDrawing(false); }} />
          </View>
        ) : null}

        {!drawing && !readOnly ? (
          <View style={styles.dock}>
            {/* Ações do item selecionado */}
            {selected.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actions}>
                <ToolButton icon={SlidersHorizontal} label="Ajustes" on={tool === 'props'} disabled={!one} onPress={() => toggleTool('props')} />
                <ToolButton icon={Copy} label="Copiar" onPress={() => { store.getState().copy(ids); toast.info('Copiado. Toque em “Colar” para usar.'); }} />
                <ToolButton icon={CopyPlus} label="Duplicar" onPress={() => store.getState().duplicate(ids)} />
                <ToolButton icon={ArrowUp} label="Para frente" disabled={!one} onPress={() => one && store.getState().moveLayer(one.id, 1)} />
                <ToolButton icon={ArrowDown} label="Para trás" disabled={!one} onPress={() => one && store.getState().moveLayer(one.id, -1)} />
                <ToolButton icon={locked ? Lock : LockOpen} label={locked ? 'Destravar' : 'Travar'} on={locked} disabled={!one} onPress={() => one && store.getState().toggleLock(one.id)} />
                <ToolButton icon={Trash2} label="Excluir" danger disabled={locked && selected.length === 1} onPress={() => store.getState().remove(ids)} />
                <ToolButton icon={X} label="Soltar" onPress={() => store.getState().clearSelection()} />
              </ScrollView>
            ) : hasClipboard ? (
              <View style={styles.actions}>
                <ToolButton icon={ClipboardPaste} label="Colar" onPress={() => store.getState().paste()} />
              </View>
            ) : null}

            {/* Painéis */}
            {tool && (tool !== 'props' || one) ? (
              <View ref={panelRef} collapsable={false} style={styles.panel}>
                <View style={styles.panelHead}>
                  <Text variant="label" style={{ flex: 1 }}>{toolTitle[tool]}</Text>
                  <Button title="Pronto" kind="ghost" small icon={Check} onPress={() => setTool(null)} />
                </View>
                {toolHelp[tool] ? <Text variant="caption" style={{ marginBottom: 8 }}>{toolHelp[tool]}</Text> : null}
                {tool === 'text' ? <TextPanel onDone={() => setTool(null)} /> : null}
                {tool === 'sticker' ? <StickerPanel onDone={() => setTool(null)} /> : null}
                {tool === 'collage' ? <CollagePanel onDone={() => setTool(null)} /> : null}
                {tool === 'bg' ? <BackgroundPanel /> : null}
                {tool === 'audio' ? (
                  <View style={{ gap: 12 }}>
                    <AudioRecorderPanel onRecorded={addRecorded} />
                    <Button title="Ou enviar um áudio do aparelho" kind="secondary" small onPress={addAudioFile} loading={busy} />
                  </View>
                ) : null}
                {tool === 'pexels' ? (
                  <View style={{ gap: 8 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Chip label="Usar como foto" on={pexelsAs === 'photo'} onPress={() => setPexelsAs('photo')} />
                      <Chip label="Usar como fundo" on={pexelsAs === 'background'} onPress={() => setPexelsAs('background')} />
                    </View>
                    <PexelsPanel onPick={pickPexels} busy={busy} />
                  </View>
                ) : null}
                {tool === 'props' && one ? <PropertiesPanel el={one} /> : null}
              </View>
            ) : null}

            {/* Barra de ferramentas */}
            <ScrollView ref={toolsScroll} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tools}>
              <TourTarget id="editor.text"><ToolButton icon={Type} label="Texto" on={tool === 'text'} onPress={() => toggleTool('text')} /></TourTarget>
              <ToolButton icon={ImagePlus} label="Galeria" disabled={busy} onPress={() => addPhoto('library')} />
              <ToolButton icon={Camera} label="Câmera" disabled={busy} onPress={() => addPhoto('camera')} />
              <ToolButton icon={Film} label="Vídeo" disabled={busy} onPress={addVideo} />
              <ToolButton icon={Mic} label="Áudio" on={tool === 'audio'} onPress={() => toggleTool('audio')} />
              <ToolDivider />
              <TourTarget id="editor.sticker"><ToolButton icon={Sticker} label="Adesivos" on={tool === 'sticker'} onPress={() => toggleTool('sticker')} /></TourTarget>
              <ToolButton icon={Scissors} label="Colagem" on={tool === 'collage'} onPress={() => toggleTool('collage')} />
              <ToolButton icon={PenLine} label="Desenhar" onPress={() => { setTool(null); store.getState().clearSelection(); setDrawing(true); }} />
              <ToolDivider />
              <ToolButton icon={Palette} label="Fundo" on={tool === 'bg'} onPress={() => toggleTool('bg')} />
              <ToolButton icon={Images} label="Banco de fotos" on={tool === 'pexels'} onPress={() => toggleTool('pexels')} />
            </ScrollView>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
    <TourOverlay screen="editor" />
    </>
  );
}

export function EditorScreen() {
  const { bookId, pageId } = useLocalSearchParams<{ bookId: string; pageId: string }>();
  const user = useAuthStore((s) => s.user)!;
  const [book, setBook] = useState<Book | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => subscribeBook(bookId, (b) => { setBook(b); setLoaded(true); }), [bookId]);

  if (!loaded) {
    return (
      <View style={[styles.root, { alignItems: 'center', justifyContent: 'center', gap: 12 }]}>
        <ActivityIndicator color={colors.primary} />
        <Text variant="caption">Abrindo o editor…</Text>
      </View>
    );
  }
  const role = roleOf(book, user.uid);
  if (!book || !role) {
    return (
      <SafeAreaView style={[styles.root, { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }]}>
        <Text variant="heading" center>Sem acesso</Text>
        <Text center color={colors.muted} style={{ maxWidth: 300 }}>Este livro foi excluído ou você não tem mais permissão para abri-lo.</Text>
        <Button title="Voltar" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }
  return <EditorBody book={book} bookId={bookId} pageId={pageId} readOnly={role === 'viewer'} />;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.beige },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 2 },
  dock: { backgroundColor: colors.cream, borderTopWidth: 1, borderColor: colors.line },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 2, minHeight: 56, borderBottomWidth: 1, borderColor: colors.line },
  panel: { paddingHorizontal: 16, paddingBottom: 8, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.offWhite },
  panelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  tools: { paddingHorizontal: 8, paddingVertical: 6, gap: 4, alignItems: 'center' },
  tool: { minWidth: 68, paddingHorizontal: 6, paddingVertical: 6, borderRadius: radius.md, alignItems: 'center', gap: 2 },
  toolOn: { backgroundColor: colors.primarySoft },
  divider: { width: 1, height: 36, backgroundColor: colors.line, marginHorizontal: 4 },
  emptyPage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 24 },
  busy: {
    position: 'absolute', alignSelf: 'center', top: '40%', paddingHorizontal: 20, paddingVertical: 14, gap: 6, alignItems: 'center',
    backgroundColor: 'rgba(253,250,247,0.96)', borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line,
  },
});
