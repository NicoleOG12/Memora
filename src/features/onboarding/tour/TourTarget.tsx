import { useEffect, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export type TourNode = ComponentRef<typeof View>;

const targets = new Map<string, RefObject<TourNode | null>>();

export const getTourTarget = (id: string) => targets.get(id)?.current ?? null;

/** Registra uma View como alvo do tour. Use o `ref` devolvido em qualquer View/Pressable. */
export function useTourRef(id: string) {
  const ref = useRef<TourNode>(null);
  useEffect(() => {
    targets.set(id, ref);
    return () => {
      if (targets.get(id) === ref) targets.delete(id);
    };
  }, [id]);
  return ref;
}

/** Envolve um elemento que o tour pode destacar. */
export function TourTarget({ id, style, children }: { id: string; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const ref = useTourRef(id);
  return <View ref={ref} collapsable={false} style={style}>{children}</View>;
}
