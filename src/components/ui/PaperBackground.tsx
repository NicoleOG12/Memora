import { Image, StyleSheet, View, type ViewProps } from 'react-native';
import { colors, textures } from '@/theme';

/** Fundo de tela: creme liso com um grão de papel quase imperceptível (legibilidade primeiro). */
export function PaperBackground({ children, style, ...rest }: ViewProps) {
  return (
    <View style={[styles.root, style]} {...rest}>
      <Image source={textures.paper} resizeMode="cover" style={[StyleSheet.absoluteFill, { opacity: 0.05 }]} pointerEvents="none" />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
});
