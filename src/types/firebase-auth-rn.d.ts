import type { Persistence } from 'firebase/auth';

/**
 * `firebase/auth` aponta seus tipos para a build web; o Metro resolve a build React Native
 * em tempo de execução, que exporta `getReactNativePersistence`. Declaramos aqui para o TS.
 */
declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
