import { create } from 'zustand';

/**
 * `revealed` vira `true` quando a splash animada começa a dissolver.
 * Telas com animação de entrada (ex.: boas-vindas) esperam esse sinal para não animar escondidas atrás dela.
 */
export const useSplashStore = create<{ revealed: boolean; reveal: () => void }>((set) => ({
  revealed: false,
  reveal: () => set({ revealed: true }),
}));
