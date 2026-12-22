import { StyleSheet } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

const CELL = 44;
const COLS = 10;
const ROWS = 7;
const SOFT = 'rgba(255,255,255,0.05)';
const GOLD = 'rgba(201,162,77,0.13)';

/** Padrão geométrico discreto (círculos, quartos e meias-luas) para o topo das telas de acesso. */
export function AuthPattern() {
  const shapes: React.ReactNode[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const kind = (c * 3 + r * 5 + ((c * r) % 3)) % 5;
      const x = c * CELL;
      const y = r * CELL;
      const fill = (c + r) % 3 === 0 ? GOLD : SOFT;
      const key = `${r}-${c}`;
      if (kind === 0) shapes.push(<Circle key={key} cx={x + 22} cy={y + 22} r={16} fill={fill} />);
      else if (kind === 1) shapes.push(<Path key={key} d={`M${x} ${y + CELL} A${CELL} ${CELL} 0 0 1 ${x + CELL} ${y} V${y + CELL} Z`} fill={fill} />);
      else if (kind === 2) shapes.push(<Rect key={key} x={x + 6} y={y + 6} width={32} height={32} rx={9} fill={fill} />);
      else if (kind === 3) shapes.push(<Path key={key} d={`M${x + 4} ${y + 34} A18 18 0 0 1 ${x + 40} ${y + 34} Z`} fill={fill} />);
    }
  }
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${COLS * CELL} ${ROWS * CELL}`}
      preserveAspectRatio="xMidYMid slice"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      {shapes}
    </Svg>
  );
}
