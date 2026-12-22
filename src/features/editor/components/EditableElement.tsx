import { memo, useCallback, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import { colors } from '@/theme';
import type { PageElement } from '@/types/domain';
import { ElementBody } from '@/features/pages/render/ElementBody';
import { useEditorStore } from '../store/editorStore';
import {
  resizeFromCorner,
  isUniformResize,
  rotateFromHandle,
  transformGeometry,
  type Geometry,
} from '../model/elements';

const HANDLE = 26;
const PAD = 56;

interface Props {
  el: PageElement;
  /** pontos de tela por unidade lógica */
  scale: number;
  selected: boolean;
  multi: boolean;
}

const geomOf = (e: PageElement): Geometry => ({
  x: e.x, y: e.y, width: e.width, height: e.height, rotation: e.rotation,
});

/**
 * Elemento interativo. Toda manipulação é feita em estado JS (Zustand): os gestos rodam em
 * `runOnJS` para atualizar o store a cada frame. Para o volume de elementos de uma página
 * (dezenas) isso é suficiente e mantém o modelo único de verdade — o que simplifica
 * undo/redo, salvamento e renderização compartilhada.
 */
function EditableElementImpl({ el, scale, selected, multi }: Props) {
  const id = el.id;
  const store = useEditorStore;
  const locked = !!el.locked;
  const readOnly = useEditorStore((s) => s.readOnly);

  // Geometria no início da manipulação e transformação acumulada (pan + pinça + rotação juntos).
  const start = useRef<Geometry>(geomOf(el));
  const acc = useRef({ dx: 0, dy: 0, scale: 1, dRot: 0 });
  const running = useRef({ pan: false, pinch: false, rotate: false });
  const handleVec = useRef({ x: 0, y: -50 });

  const anyRunning = () => running.current.pan || running.current.pinch || running.current.rotate;

  /** Inicia uma sessão de manipulação (apenas quando nenhum dos três gestos estava ativo). */
  const beginSession = useCallback(
    (kind: 'pan' | 'pinch' | 'rotate') => {
      if (!anyRunning()) {
        const cur = store.getState().elements.find((e) => e.id === id);
        if (cur) start.current = geomOf(cur);
        acc.current = { dx: 0, dy: 0, scale: 1, dRot: 0 };
        store.getState().checkpoint();
      }
      running.current[kind] = true;
    },
    [id, store],
  );
  const endSession = useCallback((kind: 'pan' | 'pinch' | 'rotate') => {
    running.current[kind] = false;
  }, []);
  const applyAcc = useCallback(() => {
    store.getState().patchLive(id, transformGeometry(start.current, acc.current));
  }, [id, store]);

  const beginHandle = useCallback(() => {
    const cur = store.getState().elements.find((e) => e.id === id);
    if (cur) start.current = geomOf(cur);
    store.getState().checkpoint();
  }, [id, store]);

  const onSelect = useCallback(() => {
    const st = store.getState();
    if (st.editingId === id) return;
    st.select([id], multi);
  }, [id, multi, store]);

  const onDoubleTap = useCallback(() => {
    const st = store.getState();
    if (st.readOnly) return;
    if (el.type === 'text') {
      st.select([id]);
      st.setEditing(id);
    }
  }, [el.type, id, store]);

  // --- Toque / duplo toque ---
  const doubleTap = useTapGesture({ numberOfTaps: 2, runOnJS: true, onDeactivate: () => onDoubleTap() });
  const singleTap = useTapGesture({ runOnJS: true, requireToFail: doubleTap, onDeactivate: () => onSelect() });

  // --- Mover ---
  const pan = usePanGesture({
    runOnJS: true,
    enabled: !locked && !readOnly,
    minDistance: 3,
    onActivate: () => {
      beginSession('pan');
      if (!store.getState().selectedIds.includes(id)) store.getState().select([id]);
    },
    onUpdate: (e) => {
      acc.current.dx = e.translationX / scale;
      acc.current.dy = e.translationY / scale;
      applyAcc();
    },
    onFinalize: () => endSession('pan'),
  });

  // --- Pinça (escala) e rotação com dois dedos ---
  const pinch = usePinchGesture({
    runOnJS: true,
    enabled: !locked && !readOnly,
    onActivate: () => beginSession('pinch'),
    onUpdate: (e) => {
      acc.current.scale = e.scale;
      applyAcc();
    },
    onFinalize: () => endSession('pinch'),
  });
  const rotate = useRotationGesture({
    runOnJS: true,
    enabled: !locked && !readOnly,
    onActivate: () => beginSession('rotate'),
    onUpdate: (e) => {
      acc.current.dRot = (e.rotation * 180) / Math.PI;
      applyAcc();
    },
    onFinalize: () => endSession('rotate'),
  });

  const taps = useExclusiveGestures(doubleTap, singleTap);
  const manip = useSimultaneousGestures(pan, pinch, rotate);
  const all = useSimultaneousGestures(taps, manip);

  // --- Alça de redimensionar (canto inferior direito) ---
  const resize = usePanGesture({
    runOnJS: true,
    enabled: !locked && !readOnly,
    minDistance: 0,
    onActivate: () => beginHandle(),
    onUpdate: (e) =>
      store
        .getState()
        .patchLive(id, resizeFromCorner(start.current, e.translationX / scale, e.translationY / scale, isUniformResize(el.type))),
  });

  // --- Alça de girar (acima do elemento) ---
  const rot = usePanGesture({
    runOnJS: true,
    enabled: !locked && !readOnly,
    minDistance: 0,
    onActivate: () => {
      beginHandle();
      // Vetor centro→alça em pontos de tela. Com rotação θ (horário), "para cima" vira (sinθ, -cosθ).
      const g = start.current;
      const t = (g.rotation * Math.PI) / 180;
      const dist = (g.height * scale) / 2 + 26 + HANDLE / 2;
      handleVec.current = { x: Math.sin(t) * dist, y: -Math.cos(t) * dist };
    },
    onUpdate: (e) =>
      store
        .getState()
        .patchLive(id, rotateFromHandle(start.current, handleVec.current, { x: e.translationX, y: e.translationY })),
  });

  const W = el.width * scale;
  const H = el.height * scale;

  // O contêiner externo é maior que o elemento (margem PAD) para que as alças, que ficam fora
  // do retângulo do elemento, continuem dentro dos limites do pai — no Android, toques fora
  // dos limites do pai não chegam aos filhos.
  const outer = useMemo(
    () => ({
      left: el.x * scale - PAD,
      top: el.y * scale - PAD,
      width: W + PAD * 2,
      height: H + PAD * 2,
      transform: [{ rotate: `${el.rotation}deg` }],
    }),
    [el.x, el.y, el.rotation, scale, W, H],
  );

  return (
    <View style={[styles.abs, outer]} pointerEvents="box-none">
      <View style={{ position: 'absolute', left: PAD, top: PAD, width: W, height: H, opacity: el.opacity ?? 1 }}>
        <GestureDetector gesture={all}>
          <View style={styles.fill}>
            <View
              style={{
                width: el.width,
                height: el.height,
                transform: [{ translateX: -(el.width - W) / 2 }, { translateY: -(el.height - H) / 2 }, { scale }],
              }}
              pointerEvents={el.type === 'audio' ? 'box-none' : 'none'}
            >
              <ElementBody el={el} interactive />
            </View>
          </View>
        </GestureDetector>
      </View>

      {selected ? (
        <View
          pointerEvents="none"
          style={[styles.outline, { left: PAD - 3, top: PAD - 3, width: W + 6, height: H + 6 }, locked && { borderColor: colors.tan }]}
        />
      ) : null}

      {selected && !locked && !readOnly && !multi ? (
        <>
          <View pointerEvents="none" style={[styles.rotStem, { left: PAD + W / 2 - 0.75, top: PAD - 26 }]} />
          <GestureDetector gesture={rot}>
            <View style={[styles.handle, { left: PAD + W / 2 - HANDLE / 2, top: PAD - 26 - HANDLE }]} />
          </GestureDetector>
          <GestureDetector gesture={resize}>
            <View style={[styles.handle, { left: PAD + W - HANDLE / 2, top: PAD + H - HANDLE / 2 }]} />
          </GestureDetector>
        </>
      ) : null}
    </View>
  );
}

export const EditableElement = memo(EditableElementImpl);

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  fill: { width: '100%', height: '100%' },
  outline: { position: 'absolute', borderWidth: 1.5, borderColor: colors.primary, borderStyle: 'dashed', borderRadius: 2 },
  handle: {
    position: 'absolute', width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2,
    backgroundColor: '#FFFDF7', borderWidth: 2, borderColor: colors.primary,
    shadowColor: '#2A1708', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 4,
  },
  rotStem: { position: 'absolute', width: 1.5, height: 26, backgroundColor: colors.primary },
});
