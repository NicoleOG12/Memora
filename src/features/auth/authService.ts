import { Platform, TurboModuleRegistry } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { create } from 'zustand';
import { env } from '@/config/env';
import { auth, db, functions } from '@/lib/firebase';
import type { UserProfile, UserSettings } from '@/types/domain';

export const defaultSettings: UserSettings = {
  notifications: true,
  discoverableByEmail: true,
  defaultVisibility: 'private',
};

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  initializing: boolean;
}

export const useAuthStore = create<AuthState>(() => ({ user: null, profile: null, initializing: true }));

let unsubProfile: (() => void) | null = null;
/** Enquanto o cadastro roda, o listener ignora a sessão temporária (a pessoa segue para o login). */
let signingUp = false;

const REMEMBER_KEY = 'memora.rememberMe';

/** Liga o estado de auth do Firebase ao store. Chamar uma vez no boot. */
export function startAuthListener(): () => void {
  let first = true;
  const unsub = onAuthStateChanged(auth, async (user) => {
    if (signingUp) return;
    if (first) {
      first = false;
      // "Lembrar de mim" desmarcado: não mantém a sessão entre aberturas do app.
      if (user && (await AsyncStorage.getItem(REMEMBER_KEY)) === '0') {
        await fbSignOut(auth);
        return;
      }
    }
    unsubProfile?.();
    unsubProfile = null;
    useAuthStore.setState({ user, initializing: false, profile: user ? useAuthStore.getState().profile : null });
    if (user) {
      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          useAuthStore.setState({ profile: snap.exists() ? (snap.data() as UserProfile) : null });
        },
        (error) => {
          console.warn('Erro ao carregar perfil do Firestore:', error.message);
        },
      );
    }
  });
  return () => {
    unsub();
    unsubProfile?.();
  };
}

/** Cria a conta e encerra a sessão: depois do cadastro a pessoa entra pelo login. */
export async function signUp(name: string, email: string, password: string): Promise<void> {
  signingUp = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    const profile: UserProfile = {
      uid: cred.user.uid,
      displayName: name.trim(),
      email: email.trim(),
      searchEmail: email.trim().toLowerCase(),
      photoURL: null,
      bio: '',
      onboarded: false,
      settings: defaultSettings,
      createdAt: Date.now(),
    };
    await setDoc(doc(db, 'users', cred.user.uid), profile);
    await fbSignOut(auth);
  } finally {
    signingUp = false;
  }
}

export async function signIn(email: string, password: string, remember = true): Promise<void> {
  await signInWithEmailAndPassword(auth, email.trim(), password);
  await AsyncStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
}

/** Cria o documento do usuário no primeiro acesso por conta social (e-mail/senha já cria em `signUp`). */
async function ensureProfile(user: User, fallbackName?: string): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  if ((await getDoc(ref)).exists()) return;
  const email = user.email ?? '';
  const displayName = (user.displayName || fallbackName || email.split('@')[0] || 'Você').trim();
  const profile: UserProfile = {
    uid: user.uid,
    displayName,
    email,
    searchEmail: email.toLowerCase(),
    photoURL: user.photoURL ?? null,
    bio: '',
    onboarded: false,
    settings: defaultSettings,
    createdAt: Date.now(),
  };
  await setDoc(ref, profile);
}

/** Entra com a conta Google. Retorna `false` se a pessoa cancelou. Exige development build. */
export async function signInWithGoogle(): Promise<boolean> {
  if (!env.googleWebClientId) {
    throw new Error('O login com Google ainda não foi configurado neste app.');
  }
  // Importar o pacote sem o módulo nativo gera um erro fatal no Metro (que um try/catch não segura),
  // então checamos antes se o app instalado já inclui o código nativo do Google.
  if (!TurboModuleRegistry.get('RNGoogleSignin')) {
    throw new Error('Este app ainda não tem o login com Google. Instale o novo build (npx expo run:android ou run:ios); ele não funciona no Expo Go.');
  }
  const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
  GoogleSignin.configure({ webClientId: env.googleWebClientId });
  if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
  const res = await GoogleSignin.signIn();
  if (res.type !== 'success') return false;
  const idToken = res.data.idToken;
  if (!idToken) throw new Error('Não foi possível entrar com o Google. Tente novamente.');
  const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  await AsyncStorage.setItem(REMEMBER_KEY, '1');
  await ensureProfile(cred.user);
  return true;
}

/** Entra com a Apple (somente iOS). Retorna `false` se a pessoa cancelou. */
export async function signInWithApple(): Promise<boolean> {
  const AppleAuthentication = await import('expo-apple-authentication');
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let apple;
  try {
    apple = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashedNonce,
    });
  } catch (e) {
    if ((e as { code?: string })?.code === 'ERR_REQUEST_CANCELED') return false;
    throw e;
  }
  if (!apple.identityToken) throw new Error('Não foi possível entrar com a Apple. Tente novamente.');
  const credential = new OAuthProvider('apple.com').credential({ idToken: apple.identityToken, rawNonce });
  const cred = await signInWithCredential(auth, credential);
  await AsyncStorage.setItem(REMEMBER_KEY, '1');

  // A Apple só envia o nome na primeira vez, então guardamos agora.
  const given = apple.fullName?.givenName ?? '';
  const family = apple.fullName?.familyName ?? '';
  const fullName = `${given} ${family}`.trim();
  if (fullName && !cred.user.displayName) await updateProfile(cred.user, { displayName: fullName });
  await ensureProfile(cred.user, fullName);
  return true;
}

export const signOut = (): Promise<void> => fbSignOut(auth);

export const resetPassword = (email: string): Promise<void> => sendPasswordResetEmail(auth, email.trim());

export async function updateMyProfile(patch: { displayName?: string; bio?: string; photoURL?: string | null; onboarded?: boolean }) {
  const user = auth.currentUser;
  if (!user) return;
  if (patch.displayName !== undefined || patch.photoURL !== undefined) {
    await updateProfile(user, {
      ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
      ...(patch.photoURL !== undefined ? { photoURL: patch.photoURL } : {}),
    });
  }
  await updateDoc(doc(db, 'users', user.uid), patch);
}

export async function updateMySettings(patch: Partial<UserSettings>) {
  const user = auth.currentUser;
  if (!user) return;
  const snap = await getDoc(doc(db, 'users', user.uid));
  const current = (snap.data() as UserProfile | undefined)?.settings ?? defaultSettings;
  await updateDoc(doc(db, 'users', user.uid), { settings: { ...current, ...patch } });
}

export async function savePushToken(token: string) {
  const user = auth.currentUser;
  if (!user) return;
  await updateDoc(doc(db, 'users', user.uid), { pushToken: token });
}

/** Exclui dados (via Cloud Function) e depois a conta. Exige a senha atual. */
export async function deleteMyAccount(password: string): Promise<void> {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Sessão inválida.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  await httpsCallable(functions, 'deleteAccountData')();
  await deleteUser(user);
}

/** Traduz códigos de erro do Firebase Auth. */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const map: Record<string, string> = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.',
    'auth/wrong-password': 'E-mail ou senha incorretos.',
    'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
    'auth/account-exists-with-different-credential': 'Já existe uma conta com esse e-mail. Entre com e-mail e senha.',
    'auth/weak-password': 'Escolha uma senha com pelo menos 6 caracteres.',
    'auth/invalid-email': 'E-mail inválido.',
    'auth/too-many-requests': 'Muitas tentativas. Aguarde um momento.',
    'auth/network-request-failed': 'Sem conexão com a internet.',
    'auth/requires-recent-login': 'Entre novamente para concluir esta ação.',
  };
  return map[code] ?? (e instanceof Error ? e.message : 'Algo deu errado. Tente novamente.');
}
