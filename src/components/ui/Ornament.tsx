import { Pressable, StyleSheet, View } from 'react-native';
import { Svg, Path, Circle } from 'react-native-svg';
import type { LucideIcon } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { colors } from '@/theme';

/** Divisor ornamental (linha com florão central). Use com moderação: só em telas de identidade. */
export function Ornament({ color = colors.tan, width = 180 }: { color?: string; width?: number }) {
  return (
    <View style={{ alignItems: 'center', marginVertical: 10 }}>
      <Svg width={width} height={16} viewBox="0 0 180 16">
        <Path d="M4 8 H70" stroke={color} strokeWidth={0.8} opacity={0.7} />
        <Path d="M110 8 H176" stroke={color} strokeWidth={0.8} opacity={0.7} />
        <Path d="M90 2 C84 6 84 10 90 14 C96 10 96 6 90 2 Z" fill={color} />
        <Circle cx={76} cy={8} r={1.6} fill={color} />
        <Circle cx={104} cy={8} r={1.6} fill={color} />
      </Svg>
    </View>
  );
}

interface IconButtonProps {
  icon: LucideIcon;
  onPress?: () => void;
  size?: number;
  color?: string;
  active?: boolean;
  label: string;
  disabled?: boolean;
}

/** Botão de ícone com área de toque de 44pt e rótulo de acessibilidade obrigatório. */
export function IconButton({ icon: Icon, onPress, size = 22, color = colors.darkBrown, active, label, disabled }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: !!active }}
      disabled={disabled}
      hitSlop={4}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.icon,
        active && { backgroundColor: colors.primarySoft },
        { opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      <Icon size={size} color={active ? colors.primary : color} strokeWidth={1.5} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
