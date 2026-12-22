import { create } from 'zustand';
import { auth } from '@/lib/firebase';
import { now } from '@/lib/utils';
import {
  type Page,
  type PageBackground,
  type PageElement,
} from '@/types/domain';
import { cloneElements, normalizeZ } from '../model/elements';

const HISTORY_LIMIT = 80;

interface Snapshot {
  elements: PageElement[];
  background: PageBackground;
}

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'merged';

interface EditorState {
  bookId: string | null;
  pageId: string | null;
  /** Última versão conhecida do servidor (base do merge). */
  base: Page | null;
  elements: PageElement[];
  background: PageBackground;
  selectedIds: string[];
  clipboard: PageElement[];
  past: Snapshot[];
  future: Snapshot[];
  saveStatus: SaveStatus;
  readOnly: boolean;
  /** Elemento sendo editado inline (texto). */
  editingId: string | null;

  load: (bookId: string, page: Page, readOnly: boolean) => void;
  reset: () => void;
  markSaved: (page: Page, merged: boolean) => void;
  setSaveStatus: (s: SaveStatus) => void;
  /** Incorpora mudanças remotas quando não há edições locais pendentes. */
  receiveRemote: (page: Page) => void;

  select: (ids: string[], additive?: boolean) => void;
  clearSelection: () => void;
  setEditing: (id: string | null) => void;

  /** Salva o estado atual no histórico (chamar UMA vez no início de um gesto). */
  checkpoint: () => void;
  /** Altera elementos sem criar histórico (durante gestos). */
  patchLive: (id: string, patch: Partial<PageElement>) => void;
  /** Altera elementos criando histórico. */
  patch: (id: string, patch: Partial<PageElement>) => void;
  add: (el: PageElement, opts?: { select?: boolean }) => void;
  addMany: (els: PageElement[]) => void;
  remove: (ids: string[]) => void;
  duplicate: (ids: string[]) => void;
  copy: (ids: string[]) => void;
  paste: () => void;
  toggleLock: (id: string) => void;

  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  moveLayer: (id: string, dir: 1 | -1) => void;

  setBackground: (bg: PageBackground) => void;

  undo: () => void;
  redo: () => void;
}

const snap = (s: EditorState): Snapshot => ({ elements: s.elements, background: s.background });

/** Marca a autoria no momento da criação, para o histórico e o merge. */
const stamp = <T extends PageElement>(el: T): T =>
  el.authorId ? el : { ...el, authorId: auth.currentUser?.uid ?? 'local' };

export const useEditorStore = create<EditorState>((set, get) => {
  /** Aplica uma mutação criando entrada de histórico e marcando como alterado. */
  const commit = (mut: (s: EditorState) => Partial<EditorState>) => {
    const s = get();
    if (s.readOnly) return;
    const before = snap(s);
    set({
      ...mut(s),
      past: [...s.past, before].slice(-HISTORY_LIMIT),
      future: [],
      saveStatus: 'dirty',
    });
  };

  return {
    bookId: null,
    pageId: null,
    base: null,
    elements: [],
    background: { kind: 'theme' },
    selectedIds: [],
    clipboard: [],
    past: [],
    future: [],
    saveStatus: 'idle',
    readOnly: false,
    editingId: null,

    load: (bookId, page, readOnly) =>
      set({
        bookId,
        pageId: page.id,
        base: page,
        elements: normalizeZ(page.elements ?? []),
        background: page.background,
        selectedIds: [],
        past: [],
        future: [],
        saveStatus: 'idle',
        readOnly,
        editingId: null,
      }),

    reset: () =>
      set({
        bookId: null, pageId: null, base: null, elements: [], selectedIds: [], past: [], future: [],
        saveStatus: 'idle', editingId: null,
      }),

    markSaved: (page, merged) => {
      const s = get();
      // Se houve merge, adotamos o resultado do servidor; senão mantemos o estado local
      // (o usuário pode ter continuado editando durante o salvamento).
      if (merged) {
        set({
          base: page,
          elements: normalizeZ(page.elements),
          selectedIds: s.selectedIds.filter((id) => page.elements.some((e) => e.id === id)),
          saveStatus: 'merged',
        });
      } else {
        set({ base: page, saveStatus: s.saveStatus === 'dirty' ? 'dirty' : 'saved' });
      }
    },

    setSaveStatus: (saveStatus) => set({ saveStatus }),

    receiveRemote: (page) => {
      const s = get();
      if (!s.base || page.id !== s.pageId) return;
      if (page.version <= s.base.version) return;
      // Sem alterações locais pendentes e fora de edição: acompanha o servidor.
      if (s.saveStatus !== 'dirty' && s.saveStatus !== 'saving' && !s.editingId) {
        set({
          base: page,
          elements: normalizeZ(page.elements ?? []),
          background: page.background,
          selectedIds: s.selectedIds.filter((id) => page.elements.some((e) => e.id === id)),
        });
      }
    },

    select: (ids, additive) =>
      set((s) => ({
        selectedIds: additive ? Array.from(new Set([...s.selectedIds, ...ids])) : ids,
        editingId: null,
      })),
    clearSelection: () => set({ selectedIds: [], editingId: null }),
    setEditing: (editingId) => set({ editingId }),

    checkpoint: () => {
      const s = get();
      if (s.readOnly) return;
      set({ past: [...s.past, snap(s)].slice(-HISTORY_LIMIT), future: [], saveStatus: 'dirty' });
    },

    patchLive: (id, p) =>
      set((s) => ({
        elements: s.elements.map((e) => (e.id === id ? ({ ...e, ...p, updatedAt: now() } as PageElement) : e)),
        saveStatus: s.readOnly ? s.saveStatus : 'dirty',
      })),

    patch: (id, p) =>
      commit((s) => ({
        elements: s.elements.map((e) => (e.id === id ? ({ ...e, ...p, updatedAt: now() } as PageElement) : e)),
      })),

    add: (el, opts) =>
      commit((s) => ({
        elements: [...s.elements, stamp(el)],
        selectedIds: opts?.select === false ? s.selectedIds : [el.id],
      })),

    addMany: (els) =>
      commit((s) => ({ elements: [...s.elements, ...els.map(stamp)], selectedIds: els.map((e) => e.id) })),

    remove: (ids) =>
      commit((s) => ({
        elements: normalizeZ(s.elements.filter((e) => !ids.includes(e.id) || e.locked)),
        selectedIds: s.selectedIds.filter((id) => !ids.includes(id)),
        editingId: null,
      })),

    duplicate: (ids) =>
      commit((s) => {
        const copies = cloneElements(s.elements.filter((e) => ids.includes(e.id)), s.elements).map(stamp);
        return { elements: [...s.elements, ...copies], selectedIds: copies.map((c) => c.id) };
      }),

    copy: (ids) => set((s) => ({ clipboard: s.elements.filter((e) => ids.includes(e.id)) })),

    paste: () => {
      const s = get();
      if (!s.clipboard.length) return;
      commit((st) => {
        const copies = cloneElements(st.clipboard, st.elements).map(stamp);
        return { elements: [...st.elements, ...copies], selectedIds: copies.map((c) => c.id) };
      });
    },

    toggleLock: (id) =>
      commit((s) => ({
        elements: s.elements.map((e) => (e.id === id ? { ...e, locked: !e.locked } : e)),
      })),

    bringToFront: (id) =>
      commit((s) => {
        const top = s.elements.reduce((m, e) => Math.max(m, e.z), 0);
        return { elements: normalizeZ(s.elements.map((e) => (e.id === id ? { ...e, z: top + 1 } : e))) };
      }),

    sendToBack: (id) =>
      commit((s) => ({
        elements: normalizeZ(s.elements.map((e) => (e.id === id ? { ...e, z: -1 } : e))),
      })),

    moveLayer: (id, dir) =>
      commit((s) => {
        const sorted = [...s.elements].sort((a, b) => a.z - b.z);
        const i = sorted.findIndex((e) => e.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= sorted.length) return {};
        [sorted[i], sorted[j]] = [sorted[j], sorted[i]];
        return { elements: sorted.map((e, k) => ({ ...e, z: k })) };
      }),

    setBackground: (background) => commit(() => ({ background })),

    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev || s.readOnly) return;
      set({
        elements: prev.elements,
        background: prev.background,
        past: s.past.slice(0, -1),
        future: [snap(s), ...s.future].slice(0, HISTORY_LIMIT),
        selectedIds: s.selectedIds.filter((id) => prev.elements.some((e) => e.id === id)),
        editingId: null,
        saveStatus: 'dirty',
      });
    },

    redo: () => {
      const s = get();
      const next = s.future[0];
      if (!next || s.readOnly) return;
      set({
        elements: next.elements,
        background: next.background,
        past: [...s.past, snap(s)].slice(-HISTORY_LIMIT),
        future: s.future.slice(1),
        selectedIds: s.selectedIds.filter((id) => next.elements.some((e) => e.id === id)),
        editingId: null,
        saveStatus: 'dirty',
      });
    },
  };
});

export const selectSelected = (s: EditorState): PageElement[] =>
  s.elements.filter((e) => s.selectedIds.includes(e.id));
