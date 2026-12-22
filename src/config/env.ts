/**
 * Variáveis públicas do app (EXPO_PUBLIC_*). Nenhum segredo administrativo
 * deve existir aqui: a API secret do Cloudinary vive somente nas Cloud Functions.
 */
export const env = {
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
  },
  functionsRegion: process.env.EXPO_PUBLIC_FUNCTIONS_REGION ?? 'southamerica-east1',
  googleWebClientId: (process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '').trim(),
  cloudinary: {
    cloudName: (process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? '').trim(),
    unsignedPreset: (process.env.EXPO_PUBLIC_CLOUDINARY_UNSIGNED_PRESET ?? '').trim(),
  },
  pixabayKey: (process.env.EXPO_PUBLIC_PIXABAY_API_KEY ?? '').trim(),
};

export const isFirebaseConfigured = Boolean(env.firebase.apiKey && env.firebase.projectId);
