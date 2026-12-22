import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react-native';
import { colors, fonts, radius } from '@/theme';
import { Text } from './Text';

interface FieldProps<T extends FieldValues> extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  /** Instrução curta exibida abaixo do campo (some quando há erro). */
  hint?: string;
  /** Ícone opcional à esquerda, para deixar claro o que o campo pede. */
  icon?: LucideIcon;
  /** Estilo "cartão": o rótulo fica dentro da caixa, acima do texto digitado. */
  boxed?: boolean;
}

/** Campo de texto controlado por React Hook Form: rótulo, dica, foco visível, erro e mostrar/ocultar senha. */
export function Field<T extends FieldValues>({ control, name, label, hint, icon: Icon, boxed, style, secureTextEntry, ...rest }: FieldProps<T>) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const input = (inputStyle: TextInputProps['style']) => (
          <TextInput
            {...rest}
            ref={field.ref}
            accessibilityLabel={label}
            secureTextEntry={secureTextEntry && hidden}
            value={(field.value as string | undefined) ?? ''}
            onChangeText={field.onChange}
            onFocus={() => setFocused(true)}
            onBlur={() => { setFocused(false); field.onBlur(); }}
            placeholderTextColor={colors.tan}
            style={inputStyle}
          />
        );
        const eye = secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar senha' : 'Ocultar senha'}
            style={boxed ? styles.eyeBoxed : styles.eye}
          >
            {hidden ? <Eye size={19} color={colors.muted} strokeWidth={1.6} /> : <EyeOff size={19} color={colors.muted} strokeWidth={1.6} />}
          </Pressable>
        ) : null;
        const message = fieldState.error ? (
          <Text variant="caption" color={colors.danger}>{fieldState.error.message}</Text>
        ) : hint ? (
          <Text variant="caption">{hint}</Text>
        ) : null;

        if (boxed) {
          return (
            <View style={styles.wrapBoxed}>
              <View style={[styles.box, focused && styles.boxFocus, fieldState.error && styles.inputError]}>
                {Icon ? <Icon size={20} color={focused ? colors.primary : colors.muted} strokeWidth={1.6} /> : null}
                <View style={styles.boxBody}>
                  <Text style={styles.boxLabel}>{label}</Text>
                  {input([styles.boxInput, style])}
                </View>
                {eye}
              </View>
              {message}
            </View>
          );
        }

        return (
          <View style={styles.wrap}>
            <Text variant="label">{label}</Text>
            <View>
              {Icon ? (
                <View pointerEvents="none" style={styles.lead}>
                  <Icon size={19} color={focused ? colors.primary : colors.muted} strokeWidth={1.6} />
                </View>
              ) : null}
              {input([
                styles.input,
                focused && styles.inputFocus,
                fieldState.error && styles.inputError,
                Icon && { paddingLeft: 46 },
                secureTextEntry && { paddingRight: 48 },
                style,
              ])}
              {eye}
            </View>
            {message}
          </View>
        );
      }}
    />
  );
}

export function PlainInput({ style, ...rest }: TextInputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.tan}
      {...rest}
      onFocus={(e) => { setFocused(true); rest.onFocus?.(e); }}
      onBlur={(e) => { setFocused(false); rest.onBlur?.(e); }}
      style={[styles.input, focused && styles.inputFocus, style]}
    />
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6, marginBottom: 16 },
  wrapBoxed: { gap: 6, marginBottom: 18 },
  input: {
    fontFamily: fonts.serif,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.sand,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 50,
  },
  inputFocus: { borderColor: colors.primary, backgroundColor: '#fff' },
  inputError: { borderColor: colors.danger },
  eye: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 48, alignItems: 'center', justifyContent: 'center' },
  lead: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 46, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  box: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper,
    shadowColor: colors.shadow, shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 1,
  },
  boxFocus: { borderColor: colors.primary },
  boxBody: { flex: 1 },
  boxLabel: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16, color: colors.muted, letterSpacing: 0.3 },
  boxInput: { fontFamily: fonts.serif, fontSize: 16, color: colors.ink, paddingVertical: 2, paddingHorizontal: 0, minHeight: 26 },
  eyeBoxed: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
});
