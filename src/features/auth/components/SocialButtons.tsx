import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import Svg, { Path } from 'react-native-svg';
import { Text } from '@/components/ui';
import { colors, fonts, radius } from '@/theme';
import { authErrorMessage, signInWithApple, signInWithGoogle } from '../authService';

function GoogleG({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84c-.51 2.75-2.06 5.08-4.39 6.64v5.52h7.11c4.16-3.83 6.56-9.47 6.56-16.17z" />
      <Path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.11-5.52c-1.97 1.32-4.49 2.1-7.45 2.1-5.73 0-10.58-3.87-12.31-9.07H4.34v5.7C7.96 41.07 15.4 46 24 46z" />
      <Path fill="#FBBC05" d="M11.69 28.18C11.25 26.86 11 25.45 11 24s.25-2.86.69-4.18v-5.7H4.34A21.99 21.99 0 0 0 2 24c0 3.55.85 6.91 2.34 9.88l7.35-5.7z" />
      <Path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2 15.4 2 7.96 6.93 4.34 14.12l7.35 5.7c1.73-5.2 6.58-9.07 12.31-9.07z" />
    </Svg>
  );
}

interface Props {
  /** Chamado com a mensagem de erro (ou vazio ao começar uma nova tentativa). */
  onError: (message: string) => void;
}

/** "ou" + entrar com Google (e Apple no iPhone). Compacto: os botões dividem a mesma linha. */
export function SocialButtons({ onError }: Props) {
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);
  const [appleOk, setAppleOk] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync().then(setAppleOk).catch(() => setAppleOk(false));
  }, []);

  const run = async (kind: 'google' | 'apple', action: () => Promise<boolean>) => {
    onError('');
    setBusy(kind);
    try {
      await action();
    } catch (e) {
      onError(authErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text variant="caption">ou continue com</Text>
        <View style={styles.line} />
      </View>

      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continuar com o Google"
          disabled={busy !== null}
          onPress={() => { void run('google', signInWithGoogle); }}
          style={({ pressed }) => [styles.google, pressed && { backgroundColor: colors.primarySoft }, busy !== null && { opacity: 0.6 }]}
        >
          {busy === 'google' ? <ActivityIndicator color={colors.primary} /> : (
            <>
              <GoogleG />
              <Text style={styles.googleText}>Google</Text>
            </>
          )}
        </Pressable>

        {appleOk ? (
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={24}
            style={[styles.apple, busy !== null && { opacity: 0.6 }]}
            onPress={() => { if (busy === null) void run('apple', signInWithApple); }}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  row: { flexDirection: 'row', gap: 10 },
  google: {
    flex: 1, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  googleText: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.darkBrown },
  apple: { flex: 1, height: 48 },
});
