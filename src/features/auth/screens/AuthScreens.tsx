import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Check, Lock, Mail, User } from 'lucide-react-native';
import { Banner, BookLogo, Button, Field, Text } from '@/components/ui';
import { colors, fonts, textures } from '@/theme';
import { authErrorMessage, resetPassword, signIn, signUp } from '../authService';
import { AuthPattern } from '../components/AuthPattern';
import { SocialButtons } from '../components/SocialButtons';

interface ShellProps {
  title: string;
  /** Texto de apoio curto, mostrado dentro da folha (ex.: recuperar senha). */
  subtitle?: string;
  children: React.ReactNode;
  /** Link de trocar de tela, no fim da folha. */
  footer?: React.ReactNode;
  /** Mostra "ou continue com Google/Apple" abaixo do formulário. Recebe o setter de erro da tela. */
  onSocialError?: (message: string) => void;
}

function Shell({ title, subtitle, children, footer, onSocialError }: ShellProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: insets.top + 22 }]}>
          <Image source={textures.cloth} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.3 }]} pointerEvents="none" />
          <AuthPattern />

          <View style={styles.hero}>
            <View style={styles.tile}><BookLogo width={34} /></View>
            <Text variant="handLarge" style={styles.wordmark}>{'Memora\u00A0'}</Text>
          </View>

          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            style={[styles.back, { top: insets.top + 6 }]}
          >
            <ArrowLeft size={22} color={colors.onPrimary} strokeWidth={1.7} />
          </Pressable>
        </View>

        <View style={styles.sheet}>
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text variant="title" center style={styles.sheetTitle}>{title}</Text>
            {subtitle ? <Text variant="caption" center style={styles.sheetSub}>{subtitle}</Text> : null}

            <View>{children}</View>
            {onSocialError ? <View style={styles.social}><SocialButtons onError={onSocialError} /></View> : null}
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** "Ainda não tem conta? Criar conta": frase curta com a ação destacada. */
function SwitchLink({ text, action, onPress }: { text: string; action: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.switchLink} hitSlop={8} accessibilityRole="link">
      <Text variant="caption" center>
        {text} <Text variant="caption" style={styles.switchStrong}>{action}</Text>
      </Text>
    </Pressable>
  );
}

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Informe seu e-mail').email('Esse e-mail parece incompleto. Ex.: nome@email.com'),
  password: z.string().min(1, 'Informe sua senha'),
});
type LoginForm = z.infer<typeof loginSchema>;

export function LoginScreen() {
  const { created, email: createdEmail } = useLocalSearchParams<{ created?: string; email?: string }>();
  const [error, setError] = useState('');
  const [remember, setRemember] = useState(true);
  const { control, handleSubmit, formState, setFocus } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: createdEmail ?? '', password: '' },
  });
  const submit = handleSubmit(async (v) => {
    setError('');
    try { await signIn(v.email, v.password, remember); } catch (e) { setError(authErrorMessage(e)); }
  });
  return (
    <Shell
      title="Entrar"
      onSocialError={setError}
      footer={<SwitchLink text="Ainda não tem conta?" action="Criar conta" onPress={() => router.replace('/(auth)/register')} />}
    >
      {created && !error ? <Banner kind="success" message="Conta criada! Entre com seu e-mail e senha." style={{ marginBottom: 16 }} /> : null}
      {error ? <Banner kind="error" message={error} style={{ marginBottom: 16 }} /> : null}
      <Field
        boxed control={control} name="email" label="E-mail" placeholder="nome@email.com" icon={Mail}
        autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress"
        returnKeyType="next" onSubmitEditing={() => setFocus('password')}
      />
      <Field
        boxed control={control} name="password" label="Senha" placeholder="Sua senha" icon={Lock}
        secureTextEntry autoComplete="password" textContentType="password"
        returnKeyType="go" onSubmitEditing={() => { void submit(); }}
      />
      <View style={styles.options}>
        <Pressable
          onPress={() => setRemember((r) => !r)}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: remember }}
          accessibilityLabel="Lembrar de mim"
          style={styles.remember}
        >
          <View style={[styles.box, remember && styles.boxOn]}>
            {remember ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
          </View>
          <Text variant="caption">Lembrar de mim</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/(auth)/forgot')} hitSlop={8} accessibilityRole="link">
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.link }}>Esqueci minha senha</Text>
        </Pressable>
      </View>
      <Button title="Entrar" style={styles.cta} onPress={() => { void submit(); }} loading={formState.isSubmitting} />
    </Shell>
  );
}

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Informe seu nome (mínimo 2 letras)'),
    email: z.string().trim().min(1, 'Informe seu e-mail').email('Esse e-mail parece incompleto. Ex.: nome@email.com'),
    password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres'),
    confirm: z.string().min(1, 'Repita a senha'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'As senhas não são iguais' });
type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterScreen() {
  const [error, setError] = useState('');
  const { control, handleSubmit, formState, setFocus } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirm: '' },
  });
  const submit = handleSubmit(async (v) => {
    setError('');
    try {
      await signUp(v.name, v.email, v.password);
      router.replace({ pathname: '/(auth)/login', params: { created: '1', email: v.email.trim() } });
    } catch (e) { setError(authErrorMessage(e)); }
  });
  return (
    <Shell
      title="Criar conta"
      onSocialError={setError}
      footer={<SwitchLink text="Já tem conta?" action="Entrar" onPress={() => router.replace('/(auth)/login')} />}
    >
      {error ? <Banner kind="error" message={error} style={{ marginBottom: 16 }} /> : null}
      <Field
        boxed control={control} name="name" label="Como podemos te chamar?" placeholder="Seu nome" icon={User}
        autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={() => setFocus('email')}
      />
      <Field
        boxed control={control} name="email" label="E-mail" placeholder="nome@email.com" icon={Mail}
        autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress"
        returnKeyType="next" onSubmitEditing={() => setFocus('password')}
      />
      <Field
        boxed control={control} name="password" label="Senha" placeholder="Crie uma senha" hint="Mínimo de 6 caracteres." icon={Lock}
        secureTextEntry textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => setFocus('confirm')}
      />
      <Field
        boxed control={control} name="confirm" label="Repita a senha" placeholder="Digite a senha novamente" icon={Lock}
        secureTextEntry textContentType="newPassword" returnKeyType="go" onSubmitEditing={() => { void submit(); }}
      />
      <Button title="Criar conta" style={styles.cta} onPress={() => { void submit(); }} loading={formState.isSubmitting} />
    </Shell>
  );
}

const forgotSchema = z.object({ email: z.string().trim().min(1, 'Informe seu e-mail').email('Esse e-mail parece incompleto. Ex.: nome@email.com') });
type ForgotForm = z.infer<typeof forgotSchema>;

export function ForgotScreen() {
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const { control, handleSubmit, formState } = useForm<ForgotForm>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });
  const submit = handleSubmit(async (v) => {
    setError(''); setSentTo('');
    try {
      await resetPassword(v.email);
      setSentTo(v.email.trim());
    } catch (e) { setError(authErrorMessage(e)); }
  });
  return (
    <Shell
      title="Recuperar senha"
      subtitle="Digite o e-mail da sua conta e enviaremos um link para criar uma nova senha."
    >
      {sentTo ? (
        <Banner
          kind="success"
          message={`Enviamos o link para ${sentTo}. Se não aparecer em alguns minutos, olhe também a caixa de spam.`}
          style={{ marginBottom: 16 }}
        />
      ) : null}
      {error ? <Banner kind="error" message={error} style={{ marginBottom: 16 }} /> : null}
      <Field
        boxed control={control} name="email" label="E-mail" placeholder="nome@email.com" icon={Mail}
        autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email"
        returnKeyType="send" onSubmitEditing={() => { void submit(); }}
      />
      <Button title={sentTo ? 'Enviar de novo' : 'Enviar link'} style={styles.cta} onPress={() => { void submit(); }} loading={formState.isSubmitting} />
    </Shell>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.primary },
  header: { backgroundColor: colors.primary, paddingBottom: 40, overflow: 'hidden' },
  back: {
    position: 'absolute', left: 14, width: 40, height: 40, borderRadius: 20,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)',
  },
  hero: { alignItems: 'center', gap: 6 },
  tile: {
    width: 76, height: 76, borderRadius: 22, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(201,162,77,0.55)',
    shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  wordmark: { fontSize: 34, lineHeight: 40, color: colors.onPrimary },
  sheet: { flex: 1, backgroundColor: colors.cream, borderTopLeftRadius: 44, marginTop: -28, overflow: 'hidden' },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 34 },
  sheetTitle: { fontSize: 30, lineHeight: 38, marginBottom: 24 },
  sheetSub: { marginTop: -12, marginBottom: 24, maxWidth: 300, alignSelf: 'center' },
  options: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32, marginTop: -4, marginBottom: 12 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  box: {
    width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary },
  cta: { marginTop: 6 },
  social: { marginTop: 24 },
  footer: { marginTop: 16 },
  switchLink: { alignSelf: 'center', minHeight: 40, justifyContent: 'center' },
  switchStrong: { fontFamily: fonts.sansMedium, color: colors.link },
});
