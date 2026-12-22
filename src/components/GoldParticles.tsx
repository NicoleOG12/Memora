import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { BRAND } from '@/components/ui/BookLogo';

/** Partículas douradas: posição (% da tela), tamanho, atraso e duração do ciclo. */
const PARTICLES = [
  { x: 0.14, y: 0.62, size: 4, delay: 600, duration: 4200 },
  { x: 0.82, y: 0.58, size: 5, delay: 1100, duration: 4800 },
  { x: 0.28, y: 0.78, size: 3, delay: 1500, duration: 4000 },
  { x: 0.7, y: 0.74, size: 4, delay: 400, duration: 5000 },
  { x: 0.9, y: 0.4, size: 3, delay: 1800, duration: 4400 },
  { x: 0.08, y: 0.36, size: 5, delay: 900, duration: 5200 },
  { x: 0.5, y: 0.86, size: 3, delay: 1300, duration: 4600 },
  { x: 0.62, y: 0.24, size: 4, delay: 2000, duration: 4800 },
  { x: 0.33, y: 0.2, size: 3, delay: 700, duration: 4300 },
];

function Particle({ x, y, size, delay, duration, reduce }: (typeof PARTICLES)[number] & { reduce: boolean }) {
  const p = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false));
  }, [p, delay, duration, reduce]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.2, 0.75, 1], [0, 0.75, 0.4, 0]),
    transform: [
      { translateY: interpolate(p.value, [0, 1], [0, -90]) },
      { translateX: Math.sin(p.value * Math.PI * 2) * 8 },
      { scale: interpolate(p.value, [0, 0.3, 1], [0.4, 1, 0.6]) },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particle,
        { left: `${x * 100}%`, top: `${y * 100}%`, width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    />
  );
}

/** Poeira dourada que sobe devagar. Ocupa a área do pai e não captura toques. */
export function GoldParticles({ reduce }: { reduce: boolean }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {PARTICLES.map((p, i) => (
        <Particle key={i} {...p} reduce={reduce} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: { position: 'absolute', backgroundColor: BRAND.gold },
});
