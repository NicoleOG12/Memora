import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  deleteDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { now } from '@/lib/utils';
import type { Page, PageElement, PageMeta } from '@/types/domain';
import { defaultPageBackground } from '@/features/books/themes';

const pagesCol = (bookId: string) => collection(db, 'books', bookId, 'pages');

function me() {
  const u = auth.currentUser;
  if (!u) throw new Error('Você precisa estar conectado.');
  return u;
}

/** Texto agregado (para busca) e tipos de conteúdo presentes na página. */
export function deriveSearchFields(elements: PageElement[], title?: string) {
  const text = elements
    .map((e) => (e.type === 'text' ? e.text : e.type === 'image' ? e.caption ?? '' : e.type === 'audio' ? e.label ?? '' : ''))
    .filter(Boolean)
    .join(' ');
  return {
    searchText: `${title ?? ''} ${text}`.trim().toLowerCase().slice(0, 4000),
    contentTypes: Array.from(new Set(elements.map((e) => e.type))),
  };
}

export async function createBlankPage(bookId: string, index: number, extra: Partial<PageMeta> = {}): Promise<string> {
  const user = me();
  const ref = doc(pagesCol(bookId));
  const page: Omit<Page, 'id'> & { createdBy: string; unlockNotified: boolean } = {
    index,
    background: defaultPageBackground(),
    elements: [],
    version: 1,
    updatedAt: now(),
    updatedBy: user.uid,
    createdBy: user.uid,
    unlockNotified: false,
    ...deriveSearchFields([]),
    ...extra,
  };
  await setDoc(ref, page);
  return ref.id;
}

/** Escuta todas as páginas (ordenadas). */
export function subscribePages(bookId: string, cb: (pages: Page[]) => void): () => void {
  const q = query(pagesCol(bookId), orderBy('index'));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Page), id: d.id }))),
    () => cb([]),
  );
}

/** Escuta uma única página (usado pelo editor para receber alterações de colaboradores). */
export function subscribePage(bookId: string, pageId: string, cb: (page: Page | null) => void): () => void {
  return onSnapshot(
    doc(pagesCol(bookId), pageId),
    (s) => cb(s.exists() ? ({ ...(s.data() as Page), id: s.id }) : null),
    () => cb(null),
  );
}

export async function getPage(bookId: string, pageId: string): Promise<Page | null> {
  const s = await getDoc(doc(pagesCol(bookId), pageId));
  return s.exists() ? ({ ...(s.data() as Page), id: s.id }) : null;
}

/** Insere uma página após `afterIndex`, usando a média dos vizinhos como chave. */
export async function insertPageAfter(bookId: string, pages: Page[], afterPosition: number): Promise<string> {
  const prev = pages[afterPosition];
  const next = pages[afterPosition + 1];
  const index = prev ? (next ? (prev.index + next.index) / 2 : prev.index + 1000) : 1000;
  const id = await createBlankPage(bookId, index);
  await updateDoc(doc(db, 'books', bookId), { pageCount: increment(1), updatedAt: now() });
  return id;
}

export async function deletePage(bookId: string, pageId: string): Promise<void> {
  await deleteDoc(doc(pagesCol(bookId), pageId));
  await updateDoc(doc(db, 'books', bookId), { pageCount: increment(-1), updatedAt: now() });
}

/** Reordena movendo `from` para `to` (posições na lista atual). */
export async function movePage(bookId: string, pages: Page[], from: number, to: number): Promise<void> {
  if (from === to) return;
  const rest = pages.filter((_, i) => i !== from);
  const before = rest[to - 1];
  const after = rest[to];
  const index = before ? (after ? (before.index + after.index) / 2 : before.index + 1000) : after ? after.index - 1000 : 1000;
  await updateDoc(doc(pagesCol(bookId), pages[from].id), {
    index,
    version: pages[from].version + 1,
    updatedAt: now(),
    updatedBy: me().uid,
  });
}

/** Atualiza somente metadados (marcador, data, capítulo, etc.). */
export async function updatePageMeta(bookId: string, page: Page, patch: Partial<PageMeta>): Promise<void> {
  await updateDoc(doc(pagesCol(bookId), page.id), {
    ...patch,
    version: page.version + 1,
    updatedAt: now(),
    updatedBy: me().uid,
  });
}

// ---------------------------------------------------------------------------
// Salvamento com controle de concorrência
// ---------------------------------------------------------------------------

export interface SaveResult {
  page: Page;
  /** true se havia alterações remotas que foram mescladas. */
  merged: boolean;
}

/**
 * Mescla três versões por elemento (id):
 *  - base:   o que o cliente carregou/salvou por último
 *  - mine:   o estado atual local
 *  - theirs: o estado atual no servidor
 * Regras: alterações locais prevalecem sobre o mesmo elemento; elementos novos ou
 * alterados apenas remotamente são preservados; exclusões remotas respeitadas se o
 * elemento não foi editado localmente.
 */
export function mergeElements(base: PageElement[], mine: PageElement[], theirs: PageElement[]): PageElement[] {
  const byId = <T extends { id: string }>(arr: T[]) => new Map(arr.map((e) => [e.id, e]));
  const b = byId(base);
  const m = byId(mine);
  const t = byId(theirs);
  const same = (x?: PageElement, y?: PageElement) => JSON.stringify(x) === JSON.stringify(y);
  const ids = new Set([...b.keys(), ...m.keys(), ...t.keys()]);
  const out: PageElement[] = [];
  for (const id of ids) {
    const be = b.get(id);
    const me_ = m.get(id);
    const te = t.get(id);
    const mineChanged = !same(be, me_);
    const theirsChanged = !same(be, te);
    let pick: PageElement | undefined;
    if (mineChanged && !theirsChanged) pick = me_;
    else if (!mineChanged && theirsChanged) pick = te;
    else if (mineChanged && theirsChanged) {
      // Ambos alteraram: vence a edição mais recente.
      pick = (me_?.updatedAt ?? 0) >= (te?.updatedAt ?? 0) ? me_ : te;
    } else pick = me_ ?? te;
    if (pick) out.push(pick);
  }
  return out.sort((a, c) => a.z - c.z).map((e, i) => ({ ...e, z: i }));
}

/**
 * Salva a página em transação. Se outra pessoa salvou depois da base conhecida
 * (version diferente), faz o merge por elemento e grava com version+1.
 */
export async function savePageContent(
  bookId: string,
  local: { id: string; elements: PageElement[]; background: Page['background'] },
  base: Page,
): Promise<SaveResult> {
  const user = me();
  const ref = doc(pagesCol(bookId), local.id);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('A página foi excluída por outra pessoa.');
    const remote = { ...(snap.data() as Page), id: snap.id };
    let elements = local.elements;
    let merged = false;
    if (remote.version !== base.version) {
      elements = mergeElements(base.elements, local.elements, remote.elements);
      merged = true;
    }
    const stamped = elements.map((e) =>
      e.authorId ? e : { ...e, authorId: user.uid, createdAt: e.createdAt ?? now() },
    );
    const next = {
      elements: stamped,
      background: local.background,
      version: remote.version + 1,
      updatedAt: now(),
      updatedBy: user.uid,
      ...deriveSearchFields(stamped, remote.title),
    };
    tx.update(ref, next);
    return { page: { ...remote, ...next }, merged };
  });
}

export async function listPagesOnce(bookId: string): Promise<Page[]> {
  const s = await getDocs(query(pagesCol(bookId), orderBy('index')));
  return s.docs.map((d) => ({ ...(d.data() as Page), id: d.id }));
}

// ---------------------------------------------------------------------------
// Cápsula do tempo
// ---------------------------------------------------------------------------

export interface SealedContent {
  elements: PageElement[];
  background: Page['background'];
  unlockAt: number;
  createdBy: string;
  version: number;
}

const sealedRef = (bookId: string, pageId: string) => doc(db, 'books', bookId, 'sealed', pageId);

/** Move o conteúdo da página para o documento selado, que só é legível após `unlockAt`. */
export async function sealPage(bookId: string, page: Page, unlockAt: number): Promise<void> {
  const user = me();
  const content: SealedContent = {
    elements: page.elements,
    background: page.background,
    unlockAt,
    createdBy: user.uid,
    version: 1,
  };
  await setDoc(sealedRef(bookId, page.id), content);
  await updateDoc(doc(pagesCol(bookId), page.id), {
    elements: [],
    sealed: true,
    unlockAt,
    createdBy: user.uid,
    unlockNotified: false,
    version: page.version + 1,
    updatedAt: now(),
    updatedBy: user.uid,
  });
}

/** Lê o conteúdo selado. Falha (permission-denied) se ainda não chegou a data e você não é o autor. */
export async function getSealed(bookId: string, pageId: string): Promise<SealedContent | null> {
  const s = await getDoc(sealedRef(bookId, pageId));
  return s.exists() ? (s.data() as SealedContent) : null;
}

/** Após a data de liberação, devolve o conteúdo à página comum (permite editar de novo). */
export async function unsealPage(bookId: string, page: Page): Promise<void> {
  const sealed = await getSealed(bookId, page.id);
  if (!sealed) return;
  await updateDoc(doc(pagesCol(bookId), page.id), {
    elements: sealed.elements,
    background: sealed.background,
    sealed: false,
    unlockAt: null,
    version: page.version + 1,
    updatedAt: now(),
    updatedBy: me().uid,
    ...deriveSearchFields(sealed.elements, page.title),
  });
  await deleteDoc(sealedRef(bookId, page.id));
}
