import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { PAGE_HEIGHT, PAGE_WIDTH, type BookTheme, type PageBackground, type PageElement } from '@/types/domain';
import { ElementBody } from './ElementBody';
import { PaperSurface } from './PaperSurface';

interface Props {
  theme: BookTheme;
  background: PageBackground;
  elements: PageElement[];
  /** Largura em pontos de tela; a altura segue a proporção da página. */
  width: number;
  gutter?: 'left' | 'right' | 'none';
  interactive?: boolean;
}

/**
 * Desenha uma página em coordenadas lógicas (PAGE_WIDTH x PAGE_HEIGHT) e aplica uma escala
 * uniforme. É a ÚNICA fonte de renderização: editor, leitor, miniaturas e exportação.
 */
function PageViewImpl({ theme, background, elements, width, gutter = 'none', interactive = false }: Props) {
  const scale = width / PAGE_WIDTH;
  const height = PAGE_HEIGHT * scale;
  const sorted = [...elements].sort((a, b) => a.z - b.z);
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <View
        style={{
          width: PAGE_WIDTH,
          height: PAGE_HEIGHT,
          transform: [{ translateX: -(PAGE_WIDTH - width) / 2 }, { translateY: -(PAGE_HEIGHT - height) / 2 }, { scale }],
        }}
      >
        <PaperSurface theme={theme} background={background} gutter={gutter} />
        {sorted.map((el) => (
          <View
            key={el.id}
            pointerEvents={interactive && (el.type === 'audio' || el.type === 'video') ? 'box-none' : 'none'}
            style={[
              styles.abs,
              {
                left: el.x,
                top: el.y,
                width: el.width,
                height: el.height,
                opacity: el.opacity ?? 1,
                transform: [{ rotate: `${el.rotation}deg` }],
              },
            ]}
          >
            <ElementBody el={el} interactive={interactive} />
          </View>
        ))}
      </View>
    </View>
  );
}

export const PageView = memo(PageViewImpl);

const styles = StyleSheet.create({ abs: { position: 'absolute' } });
