/**
 * Cloud Functions do Memora.
 *
 * Segredos (configurar uma vez):
 *   firebase functions:secrets:set CLOUDINARY_API_SECRET
 * Parâmetros não secretos vêm de functions/.env (ver .env.example na raiz do projeto functions):
 *   CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { defineSecret, defineString } from 'firebase-functions/params';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { v2 as cloudinary } from 'cloudinary';

initializeApp();
const db = getFirestore();
const REGION = 'southamerica-east1';

const cloudName = defineString('CLOUDINARY_CLOUD_NAME');
const apiKey = defineString('CLOUDINARY_API_KEY');
const apiSecret = defineSecret('CLOUDINARY_API_SECRET');

type Role = 'owner' | 'editor' | 'viewer';

function requireAuth(uid: string | undefined): string {
  if (!uid) throw new HttpsError('unauthenticated', 'Faça login para continuar.');
  return uid;
}

async function requireRole(bookId: string, uid: string, allowed: Role[]): Promise<FirebaseFirestore.DocumentData> {
  const snap = await db.doc(`books/${bookId}`).get();
  if (!snap.exists) throw new HttpsError('not-found', 'Livro não encontrado.');
  const data = snap.data()!;
  const role = data.members?.[uid] as Role | undefined;
  if (!role || !allowed.includes(role)) throw new HttpsError('permission-denied', 'Sem permissão neste livro.');
  return data;
}

/**
 * Assina um upload do Cloudinary. O app envia o arquivo direto ao Cloudinary
 * com esta assinatura; o API secret nunca sai do servidor.
 */
export const cloudinarySignature = onCall(
  { region: REGION, secrets: [apiSecret] },
  (request) => {
    const uid = requireAuth(request.auth?.uid);
    const resourceType = request.data?.resourceType === 'video' ? 'video' : 'image';
    const bookId = typeof request.data?.bookId === 'string' ? request.data.bookId.replace(/[^\w-]/g, '') : 'misc';
    const folder = `memora/${uid}/${bookId}`;
    const timestamp = Math.round(Date.now() / 1000);
    const signature = cloudinary.utils.api_sign_request({ timestamp, folder }, apiSecret.value());
    return {
      signature,
      timestamp,
      folder,
      resourceType,
      apiKey: apiKey.value(),
      cloudName: cloudName.value(),
    };
  },
);

/** Convida alguém (por e-mail) para um livro. Só o proprietário pode convidar. */
export const inviteMember = onCall({ region: REGION }, async (request) => {
  const uid = requireAuth(request.auth?.uid);
  const { bookId, email, role } = request.data as { bookId: string; email: string; role: Role };
  if (!bookId || !email || (role !== 'editor' && role !== 'viewer')) {
    throw new HttpsError('invalid-argument', 'Dados de convite inválidos.');
  }
  const book = await requireRole(bookId, uid, ['owner']);
  const found = await db.collection('users').where('searchEmail', '==', email.trim().toLowerCase()).limit(1).get();
  if (found.empty) throw new HttpsError('not-found', 'Nenhum usuário do Memora com esse e-mail.');
  const target = found.docs[0];
  const t = target.data();
  if (t.settings?.discoverableByEmail === false) {
    throw new HttpsError('not-found', 'Nenhum usuário do Memora com esse e-mail.');
  }
  const bookRef = db.doc(`books/${bookId}`);
  await db.runTransaction(async (tx) => {
    tx.update(bookRef, {
      [`members.${target.id}`]: role,
      memberIds: FieldValue.arrayUnion(target.id),
      isShared: true,
      updatedAt: Date.now(),
    });
    tx.set(bookRef.collection('members').doc(target.id), {
      uid: target.id,
      role,
      displayName: t.displayName ?? 'Convidado',
      photoURL: t.photoURL ?? null,
      email: t.email ?? '',
      joinedAt: Date.now(),
    });
    tx.set(bookRef.collection('changes').doc(), {
      authorId: uid,
      authorName: request.auth?.token?.name ?? 'Proprietário',
      action: 'member_added',
      summary: `${t.displayName ?? 'Alguém'} foi adicionado(a) como ${role === 'editor' ? 'colaborador(a)' : 'leitor(a)'}`,
      createdAt: Date.now(),
    });
  });
  await db.collection('users').doc(target.id).collection('notifications').add({
    type: 'invite',
    bookId,
    bookTitle: book.title,
    createdAt: Date.now(),
  });
  return { uid: target.id };
});

/** Remove um membro (ou o próprio usuário sai do livro). */
export const removeMember = onCall({ region: REGION }, async (request) => {
  const uid = requireAuth(request.auth?.uid);
  const { bookId, targetUid } = request.data as { bookId: string; targetUid: string };
  const book = await requireRole(bookId, uid, ['owner', 'editor', 'viewer']);
  if (targetUid !== uid && book.members[uid] !== 'owner') {
    throw new HttpsError('permission-denied', 'Apenas o proprietário remove outros membros.');
  }
  if (book.members[targetUid] === 'owner') {
    throw new HttpsError('failed-precondition', 'O proprietário não pode ser removido.');
  }
  const ref = db.doc(`books/${bookId}`);
  await ref.update({
    [`members.${targetUid}`]: FieldValue.delete(),
    memberIds: FieldValue.arrayRemove(targetUid),
    updatedAt: Date.now(),
  });
  await ref.collection('members').doc(targetUid).delete();
  return { ok: true };
});

/** Gera/revoga o link público de visualização (somente leitura) de um livro. */
export const setShareLink = onCall({ region: REGION }, async (request) => {
  const uid = requireAuth(request.auth?.uid);
  const { bookId, enabled } = request.data as { bookId: string; enabled: boolean };
  await requireRole(bookId, uid, ['owner']);
  const ref = db.doc(`books/${bookId}`);
  if (!enabled) {
    await ref.update({ shareToken: null, visibility: 'shared', updatedAt: Date.now() });
    return { token: null };
  }
  const token = db.collection('_').doc().id + db.collection('_').doc().id;
  await ref.update({ shareToken: token, visibility: 'link', updatedAt: Date.now() });
  return { token };
});

/** Entra em um livro como leitor usando o token do link de compartilhamento. */
export const joinByLink = onCall({ region: REGION }, async (request) => {
  const uid = requireAuth(request.auth?.uid);
  const { token } = request.data as { token: string };
  if (!token) throw new HttpsError('invalid-argument', 'Link inválido.');
  const found = await db.collection('books').where('shareToken', '==', token).limit(1).get();
  if (found.empty) throw new HttpsError('not-found', 'Link inválido ou expirado.');
  const book = found.docs[0];
  if (!book.data().members?.[uid]) {
    const profile = (await db.doc(`users/${uid}`).get()).data();
    await book.ref.update({
      [`members.${uid}`]: 'viewer',
      memberIds: FieldValue.arrayUnion(uid),
      isShared: true,
    });
    await book.ref.collection('members').doc(uid).set({
      uid,
      role: 'viewer',
      displayName: profile?.displayName ?? 'Leitor',
      photoURL: profile?.photoURL ?? null,
      email: profile?.email ?? '',
      joinedAt: Date.now(),
    });
  }
  return { bookId: book.id };
});

/** Excluir conta: apaga o perfil e os livros em que a pessoa é a única proprietária. */
export const deleteAccountData = onCall({ region: REGION }, async (request) => {
  const uid = requireAuth(request.auth?.uid);
  const owned = await db.collection('books').where(`members.${uid}`, '==', 'owner').get();
  for (const b of owned.docs) await db.recursiveDelete(b.ref);
  const joined = await db.collection('books').where('memberIds', 'array-contains', uid).get();
  for (const b of joined.docs) {
    await b.ref.update({ [`members.${uid}`]: FieldValue.delete(), memberIds: FieldValue.arrayRemove(uid) });
  }
  await db.recursiveDelete(db.doc(`users/${uid}`));
  return { ok: true };
});

/** Notifica participantes (push via FCM) quando alguém altera o livro. */
export const notifyOnChange = onDocumentCreated(
  { region: REGION, document: 'books/{bookId}/changes/{changeId}' },
  async (event) => {
    const change = event.data?.data();
    if (!change || change.action === 'page_updated') return;
    const bookId = event.params.bookId;
    const book = (await db.doc(`books/${bookId}`).get()).data();
    if (!book) return;
    const targets = (book.memberIds as string[]).filter((id) => id !== change.authorId);
    const tokens: string[] = [];
    for (const id of targets) {
      const u = (await db.doc(`users/${id}`).get()).data();
      if (u?.settings?.notifications !== false && u?.pushToken) tokens.push(u.pushToken);
    }
    if (!tokens.length) return;
    await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title: book.title, body: change.summary },
      data: { bookId },
    });
  },
);

/** Avisa quando uma cápsula do tempo é liberada. Roda de hora em hora. */
export const capsuleUnlockNotifier = onSchedule(
  { region: REGION, schedule: 'every 60 minutes' },
  async () => {
    const nowMs = Date.now();
    const snap = await db
      .collectionGroup('pages')
      .where('unlockAt', '<=', nowMs)
      .where('unlockNotified', '==', false)
      .get();
    for (const doc of snap.docs) {
      const bookRef = doc.ref.parent.parent!;
      const book = (await bookRef.get()).data();
      if (!book) continue;
      const tokens: string[] = [];
      for (const id of book.memberIds as string[]) {
        const u = (await db.doc(`users/${id}`).get()).data();
        if (u?.settings?.notifications !== false && u?.pushToken) tokens.push(u.pushToken);
      }
      if (tokens.length) {
        await getMessaging().sendEachForMulticast({
          tokens,
          notification: { title: 'Cápsula do tempo aberta', body: `Uma página de “${book.title}” foi liberada.` },
          data: { bookId: bookRef.id },
        });
      }
      await doc.ref.update({ unlockNotified: true });
    }
  },
);
