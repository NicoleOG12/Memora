import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { fontAssets, colors } from '@/theme';
import { DialogHost, Text, ToastHost } from '@/components/ui';
import { AnimatedSplash } from '@/components/AnimatedSplash';
import { isFirebaseConfigured } from '@/config/env';
import { startAuthListener, useAuthStore } from '@/features/auth/authService';

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function MissingConfig() {
  return (
    <View style={styles.center}>
      <Text variant="title" center>Memora</Text>
      <Text variant="body" center style={{ marginTop: 16 }}>
        Falta configurar o Firebase. Copie o arquivo .env.example para .env, preencha as chaves do seu projeto e reinicie o app.
      </Text>
    </View>
  );
}

/** Rotas protegidas pelo estado de autenticação: quem não está logado só enxerga `(auth)`. */
function Routes() {
  const user = useAuthStore((s) => s.user);
  const initializing = useAuthStore((s) => s.initializing);

  if (initializing) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream }, animation: 'fade' }}>
      <Stack.Protected guard={!!user} redirectTo="/(auth)">
        <Stack.Screen name="(app)" />
        <Stack.Screen name="join/[token]" />
      </Stack.Protected>
      <Stack.Protected guard={!user} redirectTo="/(app)">
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const ready = fontsLoaded || !!fontError;
  const initializing = useAuthStore((s) => s.initializing);
  const [splashVisible, setSplashVisible] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;
    return startAuthListener();
  }, []);

  // A splash nativa (só o fundo creme) some quando a animada já está desenhada por cima.
  const hideNativeSplash = useCallback(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  const removeSplash = useCallback(() => setSplashVisible(false), []);

  if (!ready) return null;

  const appReady = !isFirebaseConfigured || !initializing;

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {isFirebaseConfigured ? <Routes /> : <MissingConfig />}
        <ToastHost />
        <DialogHost />

        {splashVisible ? <AnimatedSplash ready={appReady} onShown={hideNativeSplash} onDone={removeSplash} /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: colors.cream },
});
