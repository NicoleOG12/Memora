import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getReactNativePersistence, initializeAuth, getAuth, type Auth } from 'firebase/auth';
import { initializeFirestore, getFirestore, type Firestore } from 'firebase/firestore';
import { getFunctions, type Functions } from 'firebase/functions';
import { env, isFirebaseConfigured } from '@/config/env';

const app = isFirebaseConfigured
  ? (getApps().length ? getApp() : initializeApp(env.firebase))
  : ({} as any);

function createAuth(): Auth {
  if (!isFirebaseConfigured) {
    return {} as Auth;
  }
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch (error: any) {
    // Fast Refresh: já inicializado. Só recuperamos a instância se o erro for de re-inicialização.
    if (error?.code === 'auth/already-initialized' || error?.message?.includes('already has an instance')) {
      return getAuth(app);
    }
    // Para outros erros (ex: chave de API inválida), propagamos para que seja visível a causa real
    throw error;
  }
}

function createDb(): Firestore {
  if (!isFirebaseConfigured) {
    return {} as Firestore;
  }
  try {
    return initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    return getFirestore(app);
  }
}

export const auth = createAuth();
export const db = createDb();
export const functions: Functions = isFirebaseConfigured
  ? getFunctions(app, env.functionsRegion)
  : ({} as any);
