import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { logChange } from '@/features/books/bookService';
import { savePageContent, subscribePage } from '@/features/pages/pagesService';
import { useEditorStore } from '../store/editorStore';

const DEBOUNCE_MS = 1500;
const LOG_EVERY_MS = 5 * 60 * 1000;
const lastLogged = new Map<string, number>();

/** Persiste imediatamente o que estiver pendente. Seguro para chamar a qualquer momento. */
export async function flushEditorSave(): Promise<void> {
  const s = useEditorStore.getState();
  if (!s.bookId || !s.pageId || !s.base || s.readOnly) return;
  if (s.saveStatus !== 'dirty') return;
  const { bookId, pageId, base } = s;
  s.setSaveStatus('saving');
  const snapshotElements = s.elements;
  try {
    const { page, merged } = await savePageContent(
      bookId,
      { id: pageId, elements: snapshotElements, background: s.background },
      base,
    );
    useEditorStore.getState().markSaved(page, merged);
    const last = lastLogged.get(pageId) ?? 0;
    if (Date.now() - last > LOG_EVERY_MS) {
      lastLogged.set(pageId, Date.now());
      logChange(bookId, { pageId, action: 'page_updated', summary: 'Página editada' }).catch(() => undefined);
    }
  } catch {
    useEditorStore.getState().setSaveStatus('error');
  }
}

/**
 * Carrega a página no store e mantém: (1) salvamento automático com debounce,
 * (2) salvamento ao ir para segundo plano / sair, (3) sincronização com colaboradores.
 */
export function useEditorSession(bookId: string, pageId: string, readOnly: boolean) {
  const load = useEditorStore((s) => s.load);
  const reset = useEditorStore((s) => s.reset);
  const loaded = useEditorStore((s) => s.pageId === pageId && s.base !== null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Assina a página: primeiro snapshot carrega; os seguintes são colaboração.
  useEffect(() => {
    let first = true;
    const unsub = subscribePage(bookId, pageId, (page) => {
      if (!page) return;
      if (first) {
        first = false;
        load(bookId, page, readOnly);
      } else {
        useEditorStore.getState().receiveRemote(page);
      }
    });
    return () => {
      unsub();
      if (timer.current) clearTimeout(timer.current);
      // Tenta persistir o que faltou e só então limpa o store.
      flushEditorSave().finally(() => {
        if (useEditorStore.getState().pageId === pageId) reset();
      });
    };
  }, [bookId, pageId, readOnly, load, reset]);

  // Debounce: cada mudança para 'dirty' agenda um salvamento.
  useEffect(() => {
    const unsub = useEditorStore.subscribe((state, prev) => {
      if (state.saveStatus === 'dirty' && (prev.elements !== state.elements || prev.background !== state.background || prev.saveStatus !== 'dirty')) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          flushEditorSave().then(() => {
            // Se o usuário continuou editando durante o salvamento, agenda novamente.
            if (useEditorStore.getState().saveStatus === 'dirty') {
              timer.current = setTimeout(() => void flushEditorSave(), DEBOUNCE_MS);
            }
          });
        }, DEBOUNCE_MS);
      }
    });
    return unsub;
  }, []);

  // Salva ao ir para segundo plano.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') void flushEditorSave();
    });
    return () => sub.remove();
  }, []);

  return loaded;
}
