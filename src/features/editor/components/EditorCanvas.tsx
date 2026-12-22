import { StyleSheet, TextInput, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import { PaperSurface } from '@/features/pages/render/PaperSurface';
import { fontFamilyFor } from '@/features/pages/render/ElementBody';
import { PAGE_ASPECT, PAGE_WIDTH, type BookTheme, type TextElement } from '@/types/domain';
import { colors } from '@/theme';
import { useEditorStore } from '../store/editorStore';
import { EditableElement } from './EditableElement';
import { estimateTextHeight } from '../model/elements';

interface Props {
  theme: BookTheme;
  /** Largura disponível em pontos de tela. */
  width: number;
}

/** Editor inline do texto selecionado, posicionado exatamente sobre o elemento. */
function InlineTextEditor({ el, scale }: { el: TextElement; scale: number }) {
  const patchLive = useEditorStore((s) => s.patchLive);
  const setEditing = useEditorStore((s) => s.setEditing);
  const patch = useEditorStore((s) => s.patch);

  return (
    <View
      style={{
        position: 'absolute', left: el.x * scale, top: el.y * scale, width: el.width * scale, minHeight: el.height * scale,
        transform: [{ rotate: `${el.rotation}deg` }],
        backgroundColor: 'rgba(255,253,247,0.92)', borderWidth: 1.5, borderColor: colors.primary, borderRadius: 2,
      }}
    >
      <TextInput
        autoFocus
        multiline
        scrollEnabled={false}
        value={el.text}
        onChangeText={(text) => patchLive(el.id, { text } as Partial<TextElement>)}
        onBlur={() => {
          const cur = useEditorStore.getState().elements.find((e) => e.id === el.id) as TextElement | undefined;
          if (cur) {
            const h = estimateTextHeight(cur);
            patch(el.id, { height: Math.max(cur.height, h) } as Partial<TextElement>);
          }
          setEditing(null);
        }}
        style={{
          fontFamily: fontFamilyFor(el.fontKey),
          fontSize: el.fontSize * scale,
          color: el.color,
          textAlign: el.align,
          lineHeight: el.fontSize * (el.lineHeight ?? 1.3) * scale,
          padding: 0,
        }}
      />
    </View>
  );
}

export function EditorCanvas({ theme, width }: Props) {
  const scale = width / PAGE_WIDTH;
  const height = width / PAGE_ASPECT;
  const elements = useEditorStore((s) => s.elements);
  const background = useEditorStore((s) => s.background);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const editingId = useEditorStore((s) => s.editingId);
  const clearSelection = useEditorStore((s) => s.clearSelection);

  const bgTap = useTapGesture({ runOnJS: true, onDeactivate: () => clearSelection() });
  const sorted = [...elements].sort((a, b) => a.z - b.z);
  const editing = editingId ? (elements.find((e) => e.id === editingId) as TextElement | undefined) : undefined;

  return (
    <View style={[styles.sheet, { width, height }]}>
      <PaperSurface theme={theme} background={background} />
      <GestureDetector gesture={bgTap}>
        <View style={StyleSheet.absoluteFill} />
      </GestureDetector>
      {sorted.map((el) =>
        el.id === editingId ? null : (
          <EditableElement
            key={el.id}
            el={el}
            scale={scale}
            selected={selectedIds.includes(el.id)}
            multi={selectedIds.length > 1}
          />
        ),
      )}
      {editing && editing.type === 'text' ? <InlineTextEditor el={editing} scale={scale} /> : null}
      <View pointerEvents="none" style={styles.safeMargin(scale)} />
    </View>
  );
}

const styles = {
  sheet: {
    backgroundColor: '#fff',
    shadowColor: '#2A1708',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  /** Guia sutil de margem de segurança. */
  safeMargin: (scale: number) => ({
    position: 'absolute' as const,
    left: 14 * scale,
    top: 14 * scale,
    right: 14 * scale,
    bottom: 14 * scale,
    borderWidth: 0.5,
    borderColor: 'rgba(107,68,41,0.18)',
    borderStyle: 'dashed' as const,
  }),
};
