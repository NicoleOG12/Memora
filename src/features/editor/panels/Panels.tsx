import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Check, Mic, Square } from 'lucide-react-native';
import Slider from '@react-native-community/slider';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import Svg from 'react-native-svg';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { Button, Text } from '@/components/ui';
import { colors, fonts, radius, swatches, textFontOptions } from '@/theme';
import { getPacks, packCategories, paperChips, searchStickers, washiPalette, backgroundSwatches, type StickerItem, type StickerPack } from '@/features/decorations/packs';
import { paperOptions } from '@/features/books/themes';
import type {
  DrawingPath, FrameKind, ImageElement, PageBackground, PageElement, PaperKind, ShapeElement, TextAlign, TextElement,
} from '@/types/domain';
import { brushes, DrawingPaths, drawPalette, makePath, type BrushKey } from '@/features/pages/render/brushes';
import { PAGE_HEIGHT, PAGE_WIDTH } from '@/types/domain';
import { useEditorStore } from '../store/editorStore';
import { createDrawing, createShape, createSticker, createTape, createText, type TextPreset } from '../model/elements';

// ---------- peças comuns ----------
export function Swatches({ value, onPick, list = swatches }: { value?: string | null; onPick: (c: string) => void; list?: string[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
      {list.map((c) => (
        <Pressable key={c} onPress={() => onPick(c)} accessibilityLabel={`Cor ${c}`}
          style={[ps.swatch, { backgroundColor: c }, value?.toLowerCase() === c.toLowerCase() && ps.swatchOn]} />
      ))}
    </ScrollView>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }} style={[ps.chip, on && ps.chipOn]}>
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: on ? colors.onPrimary : colors.brown }}>{label}</Text>
    </Pressable>
  );
}

export const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View style={{ gap: 4, marginBottom: 10 }}>
    <Text variant="label">{label}</Text>
    {children}
  </View>
);

// ---------- Texto ----------
const presets: { key: TextPreset; label: string; sample: string; font: string; size: number }[] = [
  { key: 'title', label: 'Título', sample: 'Título', font: fonts.display, size: 26 },
  { key: 'subtitle', label: 'Subtítulo', sample: 'Subtítulo', font: fonts.displayItalic, size: 20 },
  { key: 'body', label: 'Texto livre', sample: 'Escreva aqui', font: fonts.serif, size: 16 },
  { key: 'caption', label: 'Legenda', sample: 'legenda', font: fonts.type, size: 14 },
  { key: 'letter', label: 'Carta', sample: 'Querido(a)…', font: fonts.hand, size: 22 },
  { key: 'handwritten', label: 'Recado', sample: 'um recadinho', font: fonts.handBold, size: 24 },
];

export function TextPanel({ onDone }: { onDone: () => void }) {
  const add = useEditorStore((s) => s.add);
  return (
    <View style={{ gap: 8 }}>
      <View style={ps.grid}>
        {presets.map((p) => (
          <Pressable key={p.key} style={ps.presetCell} onPress={() => { add(createText(p.key, useEditorStore.getState().elements)); onDone(); }}>
            <Text style={{ fontFamily: p.font, fontSize: p.size, color: colors.darkBrown }} numberOfLines={1}>{p.sample}</Text>
            <Text variant="caption">{p.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// ---------- Adesivos / decorações ----------
export function StickerPanel({ onDone }: { onDone: () => void }) {
  const add = useEditorStore((s) => s.add);
  const [cat, setCat] = useState<string>('todas');
  const [q, setQ] = useState('');
  const cats = ['todas', ...packCategories()];
  const packs = getPacks().filter((p) => cat === 'todas' || p.category === cat);
  const found = searchStickers(q);

  const put = (pack: StickerPack, item: StickerItem) => {
    const els = useEditorStore.getState().elements;
    add(
      createSticker(
        { stickerId: `${pack.id}/${item.id}`, source: pack.kind === 'remote' ? 'remote' : 'local', uri: item.uri, glyph: item.glyph },
        els,
      ),
    );
    onDone();
  };

  const renderItem = (pack: StickerPack, item: StickerItem) => (
    <Pressable key={`${pack.id}-${item.id}`} onPress={() => put(pack, item)} style={ps.stickerCell} accessibilityLabel={item.label}>
      {item.uri ? <Image source={{ uri: item.uri }} style={{ width: 44, height: 44 }} contentFit="contain" /> : <Text style={{ fontSize: 34 }}>{item.glyph}</Text>}
    </Pressable>
  );

  return (
    <View style={{ gap: 8 }}>
      <TextInput value={q} onChangeText={setQ} placeholder="Buscar adesivo (ex.: coração, flor)" placeholderTextColor={colors.tan} style={ps.search} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {cats.map((c) => <Chip key={c} label={c} on={cat === c} onPress={() => setCat(c)} />)}
      </ScrollView>
      <ScrollView style={{ maxHeight: 230 }} contentContainerStyle={{ gap: 10 }}>
        {q ? (
          <View style={ps.stickerGrid}>{found.map(({ pack, item }) => renderItem(pack, item))}</View>
        ) : (
          packs.map((pack) => (
            <View key={pack.id} style={{ gap: 4 }}>
              <Text variant="label">{pack.name}</Text>
              <View style={ps.stickerGrid}>{pack.items.map((it) => renderItem(pack, it))}</View>
              {pack.license ? <Text variant="caption">{pack.license}</Text> : null}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

// ---------- Fitas, papéis rasgados, carimbos ----------
export function CollagePanel({ onDone }: { onDone: () => void }) {
  const add = useEditorStore((s) => s.add);
  const els = () => useEditorStore.getState().elements;
  return (
    <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 10 }}>
      <Text variant="label">Fitas washi</Text>
      <View style={ps.grid}>
        {washiPalette.map((w) => (
          <Pressable key={w.label} style={[ps.washiCell, { backgroundColor: w.color }]} onPress={() => { add(createTape(els(), w.color, w.pattern)); onDone(); }} accessibilityLabel={w.label}>
            <View style={{ flex: 1, opacity: w.pattern === 'solid' ? 0 : 0.5, backgroundColor: w.pattern === 'stripes' ? 'rgba(255,255,255,0.4)' : 'transparent' }} />
          </Pressable>
        ))}
      </View>
      <Text variant="label">Papéis e etiquetas</Text>
      <View style={ps.grid}>
        {paperChips.map((p) => (
          <Pressable key={p.label} style={[ps.paperCell, { backgroundColor: p.fill, borderRadius: p.shape === 'ellipse' ? 20 : 2 }]}
            onPress={() => { add(createShape(p.shape, els(), p.fill)); onDone(); }}>
            <Text variant="caption">{p.label}</Text>
          </Pressable>
        ))}
      </View>
      <Text variant="label">Carimbos</Text>
      <View style={ps.grid}>
        {['MEMORA', 'VIAGEM', 'AMOR', 'LEMBRANÇA'].map((label) => (
          <Pressable key={label} style={ps.paperCell} onPress={() => {
            const s = createShape('stamp', els(), 'transparent');
            add({ ...s, label });
            onDone();
          }}>
            <Text style={{ fontFamily: fonts.type, color: colors.primary, fontSize: 12 }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

// ---------- Fundo da página ----------
export function BackgroundPanel() {
  const bg = useEditorStore((s) => s.background);
  const setBackground = useEditorStore((s) => s.setBackground);
  const set = (patch: Partial<PageBackground>) => setBackground({ ...bg, ...patch });
  return (
    <View style={{ gap: 6 }}>
      <Row label="Cor do papel">
        <Swatches value={bg.kind === 'color' ? bg.color : null} list={backgroundSwatches} onPick={(c) => set({ kind: 'color', color: c })} />
      </Row>
      <Row label="Padrão">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="Do tema" on={bg.kind === 'theme' && !bg.paper} onPress={() => setBackground({ kind: 'theme' })} />
          {paperOptions.map((o) => (
            <Chip key={o.key} label={o.label} on={bg.kind === 'texture' && bg.paper === o.key}
              onPress={() => setBackground({ kind: 'texture', paper: o.key as PaperKind, color: bg.color })} />
          ))}
        </ScrollView>
      </Row>
    </View>
  );
}

// ---------- Desenho / rabisco ----------
/** Estado compartilhado entre a área de desenho (sobre a página) e a barra de ferramentas (fora da página). */
export function useDrawingState() {
  const [paths, setPaths] = useState<DrawingPath[]>([]);
  const [color, setColor] = useState<string>(colors.primary);
  const [size, setSize] = useState(4);
  const [brush, setBrush] = useState<BrushKey>('pen');
  const reset = useCallback(() => setPaths([]), []);
  return { paths, setPaths, color, setColor, size, setSize, brush, setBrush, reset };
}
export type DrawingState = ReturnType<typeof useDrawingState>;

const pointsOf = (d: string) => {
  const n = d.match(/-?\d+(?:\.\d+)?/g) ?? [];
  const pts: [number, number][] = [];
  for (let i = 0; i + 1 < n.length; i += 2) pts.push([Number(n[i]), Number(n[i + 1])]);
  return pts;
};

export function DrawingOverlay({ scale, state }: { scale: number; state: DrawingState }) {
  const { paths, setPaths, color, size, brush } = state;
  const current = useRef('');
  const [live, setLive] = useState('');

  /** Borracha: apaga os traços que passam perto do ponto tocado. */
  const erase = (x: number, y: number) => {
    const r = Math.max(10, size * 2);
    setPaths((list) => {
      const next = list.filter((p) => !pointsOf(p.d).some(([px, py]) => Math.hypot(px - x, py - y) <= r + p.width / 2));
      return next.length === list.length ? list : next;
    });
  };

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    onBegin: (e) => {
      const x = e.x / scale;
      const y = e.y / scale;
      if (brush === 'eraser') { erase(x, y); return; }
      current.current = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      setLive(current.current);
    },
    onUpdate: (e) => {
      const x = e.x / scale;
      const y = e.y / scale;
      if (brush === 'eraser') { erase(x, y); return; }
      current.current += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      setLive(current.current);
    },
    onFinalize: () => {
      // Copia o traço ANTES de zerar o ref: o updater do setState roda depois, quando o ref já estaria vazio.
      const d = current.current;
      if (d.includes('L')) {
        const path = makePath(d, brush, color, size);
        setPaths((p) => [...p, path]);
      }
      current.current = '';
      setLive('');
    },
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`}>
          <DrawingPaths paths={paths} />
          {live ? <DrawingPaths paths={[makePath(live, brush, color, size)]} /> : null}
        </Svg>
      </View>
    </GestureDetector>
  );
}

export function DrawingToolbar({ state, onClose }: { state: DrawingState; onClose: () => void }) {
  const { paths, setPaths, color, setColor, size, setSize, brush, setBrush } = state;
  const add = useEditorStore((s) => s.add);

  const finish = () => {
    if (paths.length) {
      // Um único elemento cobrindo a página inteira mantém as coordenadas exatas do traço.
      add(createDrawing(paths, { x: 0, y: 0, width: PAGE_WIDTH, height: PAGE_HEIGHT }, useEditorStore.getState().elements));
    }
    onClose();
  };

  const preview = makePath('M6 22 C 22 2, 38 40, 54 14 S 72 18, 84 12', brush, color, size);

  return (
    <View style={ps.drawBarInner}>
      <Text variant="caption">Desenhe com o dedo sobre a página. Toque em “Pronto” para guardar o desenho.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {brushes.map((b) => <Chip key={b.key} label={b.label} on={brush === b.key} onPress={() => setBrush(b.key)} />)}
      </ScrollView>
      {brush !== 'eraser' ? <Swatches value={color} onPick={setColor} list={drawPalette} /> : null}
      <View style={ps.drawRow}>
        {brush !== 'eraser' ? (
          <Svg width={88} height={40} viewBox="0 0 90 44">
            <DrawingPaths paths={[{ ...preview, width: Math.min(preview.width, 26) }]} />
          </Svg>
        ) : null}
        <Slider style={{ flex: 1 }} minimumValue={1} maximumValue={24} step={1} value={size} onValueChange={setSize}
          minimumTrackTintColor={colors.primary} thumbTintColor={colors.primary} />
        <Text variant="caption">{`${size}`}</Text>
      </View>
      <View style={ps.drawRow}>
        <Button title="Desfazer traço" kind="secondary" small disabled={!paths.length} onPress={() => setPaths((p) => p.slice(0, -1))} />
        <Button title="Limpar tudo" kind="secondary" small disabled={!paths.length} onPress={() => setPaths([])} />
        <View style={{ flex: 1 }} />
        <Button title="Cancelar" kind="ghost" small onPress={onClose} />
        <Button title="Pronto" small onPress={finish} />
      </View>
    </View>
  );
}

// ---------- Áudio ----------
export function AudioRecorderPanel({ onRecorded }: { onRecorded: (uri: string, durationMs: number) => void }) {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const state = useAudioRecorderState(recorder);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    setError(null);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) { setError('Sem permissão para usar o microfone. Libere o acesso nos Ajustes do aparelho e tente de novo.'); return; }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
  }, [recorder]);

  const stop = useCallback(async () => {
    const ms = state.durationMillis;
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    if (recorder.uri) onRecorded(recorder.uri, ms);
  }, [recorder, state.durationMillis, onRecorded]);

  useEffect(() => () => { setAudioModeAsync({ allowsRecording: false }).catch(() => undefined); }, []);

  const secs = Math.floor((state.durationMillis ?? 0) / 1000);
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <Text variant="handLarge">{`${Math.floor(secs / 60)}:${`${secs % 60}`.padStart(2, '0')}`}</Text>
      <Pressable onPress={state.isRecording ? stop : start} style={[ps.rec, state.isRecording && { backgroundColor: colors.danger }]} accessibilityLabel={state.isRecording ? 'Parar gravação' : 'Gravar'}>
        {state.isRecording ? <Square size={24} color={colors.onPrimary} fill={colors.onPrimary} /> : <Mic size={26} color={colors.onPrimary} />}
      </Pressable>
      <Text variant="caption">{state.isRecording ? 'Gravando… toque para parar' : 'Toque no botão para começar a gravar'}</Text>
      {error ? <Text variant="caption" color={colors.danger}>{error}</Text> : null}
    </View>
  );
}

// ---------- Propriedades do elemento selecionado ----------
const frames: { key: FrameKind; label: string }[] = [
  { key: 'none', label: 'Sem moldura' }, { key: 'white', label: 'Branca' }, { key: 'polaroid', label: 'Polaroid' },
  { key: 'tape', label: 'Com fita' }, { key: 'round', label: 'Redonda' }, { key: 'film', label: 'Filme' },
];

export function PropertiesPanel({ el }: { el: PageElement }) {
  const patch = useEditorStore((s) => s.patch);
  const set = (p: Partial<PageElement>) => patch(el.id, p);
  return (
    <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ gap: 4 }}>
      {el.type === 'text' ? <TextProps el={el} /> : null}
      {el.type === 'image' ? <ImageProps el={el} /> : null}
      {el.type === 'shape' ? <ShapeProps el={el} /> : null}
      {el.type === 'tape' ? (
        <Row label="Cor da fita"><Swatches value={el.color} onPick={(c) => set({ color: c } as Partial<PageElement>)} /></Row>
      ) : null}
      {el.type === 'sticker' && el.source === 'remote' ? (
        <Row label="Colorir (tinta)"><Swatches value={el.tint} onPick={(c) => set({ tint: c } as Partial<PageElement>)} /></Row>
      ) : null}
      {el.type === 'audio' ? <AudioProps el={el} /> : null}
      <Row label={`Opacidade ${Math.round((el.opacity ?? 1) * 100)}%`}>
        <Slider minimumValue={0.2} maximumValue={1} value={el.opacity ?? 1} onSlidingComplete={(v) => set({ opacity: v })}
          minimumTrackTintColor={colors.primary} thumbTintColor={colors.primary} />
      </Row>
    </ScrollView>
  );
}

function TextProps({ el }: { el: TextElement }) {
  const patch = useEditorStore((s) => s.patch);
  const set = (p: Partial<TextElement>) => patch(el.id, p as Partial<PageElement>);
  const aligns: TextAlign[] = ['left', 'center', 'right'];
  return (
    <>
      <Row label="Fonte">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {textFontOptions.map((f) => (
            <Pressable key={f.key} onPress={() => set({ fontKey: f.key })} style={[ps.chip, el.fontKey === f.key && ps.chipOn]}>
              <Text style={{ fontFamily: (fonts as Record<string, string>)[f.key], fontSize: 16, color: el.fontKey === f.key ? colors.onPrimary : colors.brown }}>{f.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </Row>
      <Row label={`Tamanho ${Math.round(el.fontSize)}`}>
        <Slider minimumValue={8} maximumValue={72} step={1} value={el.fontSize} onSlidingComplete={(v) => set({ fontSize: v })}
          minimumTrackTintColor={colors.primary} thumbTintColor={colors.primary} />
      </Row>
      <Row label="Cor"><Swatches value={el.color} onPick={(c) => set({ color: c })} /></Row>
      <Row label="Alinhamento">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {aligns.map((a) => <Chip key={a} label={a === 'left' ? 'Esquerda' : a === 'center' ? 'Centro' : 'Direita'} on={el.align === a} onPress={() => set({ align: a })} />)}
        </View>
      </Row>
      <Row label="Fundo do texto">
        <Swatches value={el.background} list={['#00000000', ...backgroundSwatches]} onPick={(c) => set({ background: c === '#00000000' ? null : c })} />
      </Row>
    </>
  );
}

function ImageProps({ el }: { el: ImageElement }) {
  const patch = useEditorStore((s) => s.patch);
  const set = (p: Partial<ImageElement>) => patch(el.id, p as Partial<PageElement>);
  const crop = el.crop ?? { x: 0, y: 0, w: 1, h: 1 };
  const zoom = 1 / crop.w;
  const setZoom = (z: number) => {
    const w = 1 / z;
    const cx = crop.x + crop.w / 2;
    const cy = crop.y + crop.h / 2;
    const nx = Math.min(1 - w, Math.max(0, cx - w / 2));
    const ny = Math.min(1 - w, Math.max(0, cy - w / 2));
    set({ crop: z <= 1.001 ? null : { x: nx, y: ny, w, h: w } });
  };
  return (
    <>
      <Row label="Moldura">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {frames.map((f) => <Chip key={f.key} label={f.label} on={el.frame === f.key} onPress={() => set({ frame: f.key })} />)}
        </ScrollView>
      </Row>
      <Row label="Legenda">
        <TextInput defaultValue={el.caption} onEndEditing={(e) => set({ caption: e.nativeEvent.text })} placeholder="Escreva uma legenda" placeholderTextColor={colors.tan} style={ps.search} />
      </Row>
      <Row label={`Recorte (zoom ${zoom.toFixed(1)}×)`}>
        <Slider minimumValue={1} maximumValue={4} value={zoom} onSlidingComplete={setZoom} minimumTrackTintColor={colors.primary} thumbTintColor={colors.primary} />
      </Row>
      {crop.w < 1 ? (
        <>
          <Row label="Posição horizontal">
            <Slider minimumValue={0} maximumValue={1 - crop.w} value={crop.x} onSlidingComplete={(v) => set({ crop: { ...crop, x: v } })} minimumTrackTintColor={colors.primary} thumbTintColor={colors.primary} />
          </Row>
          <Row label="Posição vertical">
            <Slider minimumValue={0} maximumValue={1 - crop.h} value={crop.y} onSlidingComplete={(v) => set({ crop: { ...crop, y: v } })} minimumTrackTintColor={colors.primary} thumbTintColor={colors.primary} />
          </Row>
        </>
      ) : null}
      <Row label="Cor da borda"><Swatches value={el.borderColor} onPick={(c) => set({ borderColor: c })} /></Row>
    </>
  );
}

function ShapeProps({ el }: { el: ShapeElement }) {
  const patch = useEditorStore((s) => s.patch);
  const set = (p: Partial<ShapeElement>) => patch(el.id, p as Partial<PageElement>);
  return (
    <>
      <Row label="Preenchimento"><Swatches value={el.fill} list={['transparent', ...backgroundSwatches]} onPick={(c) => set({ fill: c })} /></Row>
      <Row label="Contorno"><Swatches value={el.stroke} onPick={(c) => set({ stroke: c, strokeWidth: el.strokeWidth || 2 })} /></Row>
      {el.shape === 'stamp' ? (
        <Row label="Texto do carimbo">
          <TextInput defaultValue={el.label} onEndEditing={(e) => set({ label: e.nativeEvent.text.toUpperCase() })} style={ps.search} />
        </Row>
      ) : null}
    </>
  );
}

function AudioProps({ el }: { el: Extract<PageElement, { type: 'audio' }> }) {
  const patch = useEditorStore((s) => s.patch);
  const set = (p: Partial<PageElement>) => patch(el.id, p);
  const player = useAudioPlayer({ uri: el.url });
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    if (status.didJustFinish) player.seekTo(0).catch(() => undefined);
  }, [status.didJustFinish, player]);

  const toggle = () => {
    if (status.playing) {
      player.pause();
    } else {
      player.play();
    }
  };

  return (
    <>
      <Row label="Nome do áudio">
        <TextInput defaultValue={el.label} onEndEditing={(e) => set({ label: e.nativeEvent.text })} style={ps.search} />
      </Row>
      <Row label="Ouvir gravação">
        <Button
          title={status.playing ? 'Pausar gravação' : 'Reproduzir gravação'}
          kind="secondary"
          small
          onPress={toggle}
        />
      </Row>
    </>
  );
}

export const Done = Check;

const ps = StyleSheet.create({
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  swatchOn: { borderWidth: 3, borderColor: colors.primary },
  chip: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.offWhite, borderWidth: 1, borderColor: colors.sand },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetCell: { width: '48%', paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.offWhite, borderWidth: 1, borderColor: colors.line, gap: 2 },
  stickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stickerCell: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.offWhite },
  washiCell: { width: 74, height: 26, borderRadius: 2, overflow: 'hidden' },
  paperCell: { minWidth: 88, height: 40, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.offWhite },
  search: { fontFamily: fonts.serif, fontSize: 15, color: colors.ink, backgroundColor: colors.offWhite, borderWidth: 1, borderColor: colors.sand, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 9 },
  rec: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  drawBarInner: { gap: 6, backgroundColor: colors.offWhite, paddingHorizontal: 12, paddingVertical: 8 },
  drawRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
