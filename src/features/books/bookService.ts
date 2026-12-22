import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  getDocs,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { auth, db, functions } from '@/lib/firebase';
import { now } from '@/lib/utils';
import { createBlankPage } from '@/features/pages/pagesService';
import type { Book, BookTheme, CloudImage, Role, Visibility, ChangeLogEntry, Member } from '@/types/domain';

const booksCol = () => collection(db, 'books');

function requireUser() {
  const u = auth.currentUser;
  if (!u) throw new Error('Você precisa estar conectado.');
  return u;
}

export interface NewBookInput {
  title: string;
  description: string;
  theme: BookTheme;
  coverImage?: CloudImage | null;
  visibility: Visibility;
}

/** Escuta, em tempo real, todos os livros dos quais o usuário participa. */
export function subscribeBooks(uid: string, cb: (books: Book[]) => void, onError?: (e: Error) => void): () => void {
  const q = query(booksCol(), where('memberIds', 'array-contains', uid), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ ...(d.data() as Book), id: d.id }))),
    (e) => onError?.(e),
  );
}

export function subscribeBook(bookId: string, cb: (book: Book | null) => void): () => void {
  return onSnapshot(
    doc(db, 'books', bookId),
    (s) => cb(s.exists() ? ({ ...(s.data() as Book), id: s.id }) : null),
    () => cb(null),
  );
}

export async function createBook(input: NewBookInput): Promise<string> {
  const user = requireUser();
  const ref = doc(booksCol());
  const ts = now();
  const book: Omit<Book, 'id'> = {
    ownerId: user.uid,
    title: input.title.trim(),
    description: input.description.trim(),
    theme: input.theme,
    coverImage: input.coverImage ?? null,
    pageCount: 1,
    visibility: input.visibility,
    members: { [user.uid]: 'owner' },
    memberIds: [user.uid],
    isShared: false,
    favoriteBy: [],
    archived: false,
    shareToken: null,
    createdAt: ts,
    updatedAt: ts,
  };
  // 1) livro; 2) primeira página (as regras exigem que o livro já exista).
  await setDoc(ref, book);
  await createBlankPage(ref.id, 1000);
  await setDoc(doc(ref, 'members', user.uid), {
    uid: user.uid,
    role: 'owner',
    displayName: user.displayName ?? 'Você',
    photoURL: user.photoURL ?? null,
    email: user.email ?? '',
    joinedAt: ts,
  });
  return ref.id;
}

export async function updateBook(
  bookId: string,
  patch: Partial<Pick<Book, 'title' | 'description' | 'theme' | 'coverImage' | 'visibility' | 'archived'>>,
): Promise<void> {
  await updateDoc(doc(db, 'books', bookId), { ...patch, updatedAt: now() });
}

export async function toggleFavorite(book: Book): Promise<void> {
  const user = requireUser();
  const isFav = book.favoriteBy?.includes(user.uid);
  await updateDoc(doc(db, 'books', book.id), {
    favoriteBy: isFav ? arrayRemove(user.uid) : arrayUnion(user.uid),
  });
}

export async function setArchived(bookId: string, archived: boolean): Promise<void> {
  await updateBook(bookId, { archived });
}

/** Duplica livro e todas as páginas (a cópia pertence a quem duplicou). */
export async function duplicateBook(book: Book): Promise<string> {
  const user = requireUser();
  const newRef = doc(booksCol());
  const ts = now();
  const pagesSnap = await getDocs(query(collection(db, 'books', book.id, 'pages'), orderBy('index')));
  const copy: Omit<Book, 'id'> = {
    ...book,
    ownerId: user.uid,
    title: `${book.title} (cópia)`,
    members: { [user.uid]: 'owner' },
    memberIds: [user.uid],
    isShared: false,
    favoriteBy: [],
    archived: false,
    shareToken: null,
    visibility: 'private',
    createdAt: ts,
    updatedAt: ts,
    pageCount: pagesSnap.size,
  };
  delete (copy as Partial<Book>).id;
  await setDoc(newRef, copy);
  // Páginas em lotes de 400.
  for (let i = 0; i < pagesSnap.docs.length; i += 400) {
    const batch = writeBatch(db);
    pagesSnap.docs.slice(i, i + 400).forEach((p) => {
      const data = p.data();
      batch.set(doc(db, 'books', newRef.id, 'pages', p.id), {
        ...data,
        version: 1,
        updatedAt: ts,
        updatedBy: user.uid,
        createdBy: user.uid,
        unlockNotified: false,
      });
    });
    await batch.commit();
  }
  return newRef.id;
}

/** Exclui o livro e suas páginas (somente proprietário — validado pelas regras). */
export async function deleteBook(bookId: string): Promise<void> {
  const pages = await getDocs(collection(db, 'books', bookId, 'pages'));
  for (let i = 0; i < pages.docs.length; i += 400) {
    const batch = writeBatch(db);
    pages.docs.slice(i, i + 400).forEach((p) => batch.delete(p.ref));
    await batch.commit();
  }
  await deleteDoc(doc(db, 'books', bookId));
}

export async function bumpPageCount(bookId: string, delta: number): Promise<void> {
  await updateDoc(doc(db, 'books', bookId), { pageCount: increment(delta), updatedAt: now() });
}

// ---------- Colaboração ----------
export function subscribeMembers(bookId: string, cb: (m: Member[]) => void): () => void {
  return onSnapshot(
    collection(db, 'books', bookId, 'members'),
    (s) => cb(s.docs.map((d) => d.data() as Member)),
    () => cb([]),
  );
}

export function subscribeChanges(bookId: string, cb: (c: ChangeLogEntry[]) => void): () => void {
  const q = query(collection(db, 'books', bookId, 'changes'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (s) => cb(s.docs.slice(0, 50).map((d) => ({ ...(d.data() as ChangeLogEntry), id: d.id }))),
    () => cb([]),
  );
}

export async function inviteMember(bookId: string, email: string, role: Exclude<Role, 'owner'>) {
  await httpsCallable(functions, 'inviteMember')({ bookId, email, role });
}

export async function removeMember(bookId: string, targetUid: string) {
  await httpsCallable(functions, 'removeMember')({ bookId, targetUid });
}

export async function setShareLink(bookId: string, enabled: boolean): Promise<string | null> {
  const res = await httpsCallable<{ bookId: string; enabled: boolean }, { token: string | null }>(
    functions,
    'setShareLink',
  )({ bookId, enabled });
  return res.data.token;
}

export async function joinByLink(token: string): Promise<string> {
  const res = await httpsCallable<{ token: string }, { bookId: string }>(functions, 'joinByLink')({ token });
  return res.data.bookId;
}

export async function logChange(bookId: string, entry: Omit<ChangeLogEntry, 'id' | 'authorId' | 'authorName' | 'createdAt'>) {
  const user = requireUser();
  await setDoc(doc(collection(db, 'books', bookId, 'changes')), {
    ...entry,
    authorId: user.uid,
    authorName: user.displayName ?? 'Alguém',
    createdAt: now(),
  });
}

/** Papel do usuário em um livro. */
export function roleOf(book: Book | null | undefined, uid: string | undefined): Role | null {
  if (!book || !uid) return null;
  return book.members?.[uid] ?? null;
}
