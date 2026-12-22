import { useEffect, useRef } from 'react';
import { Stack } from 'expo-router';
import { colors } from '@/theme';
import { useAuthStore } from '@/features/auth/authService';
import { useTour } from '@/features/onboarding/tour';

export default function AppLayout() {
  const needsTutorial = useAuthStore((s) => s.profile?.onboarded === false);
  const sent = useRef(false);

  // Conta recém-criada: inicia o tour guiado uma única vez por sessão.
  useEffect(() => {
    if (needsTutorial && !sent.current) {
      sent.current = true;
      useTour.getState().start();
    }
  }, [needsTutorial]);

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream }, animation: 'fade' }}>
      <Stack.Screen name="book/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="reader/[bookId]" options={{ animation: 'fade_from_bottom' }} />
      <Stack.Screen name="editor/[bookId]" options={{ gestureEnabled: false }} />
      <Stack.Screen name="book/[bookId]/organize" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="book/[bookId]/share" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="book/[bookId]/export" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="profile" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
