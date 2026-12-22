export interface Pt { x: number; y: number }

export interface BrushArrowShape {
  /** Contornos preenchidos (haste + duas farpas). */
  fills: string[];
  /** Fiapos de tinta seca por cima do traço. */
  streaks: { d: string; dash: string }[];
}

/** Aleatório determinístico: a mesma seta se desenha igual em cada renderização. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const f = (n: number) => n.toFixed(1);
const poly = (pts: Pt[], close: boolean) => `M${pts.map((p) => `${f(p.x)} ${f(p.y)}`).join(' L')}${close ? ' Z' : ''}`;

function quad(s: Pt, c: Pt, e: Pt, n: number): { pts: Pt[]; normals: Pt[] } {
  const pts: Pt[] = [];
  const normals: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push({ x: u * u * s.x + 2 * u * t * c.x + t * t * e.x, y: u * u * s.y + 2 * u * t * c.y + t * t * e.y });
    const dx = 2 * u * (c.x - s.x) + 2 * t * (e.x - c.x);
    const dy = 2 * u * (c.y - s.y) + 2 * t * (e.y - c.y);
    const len = Math.hypot(dx, dy) || 1;
    normals.push({ x: -dy / len, y: dx / len });
  }
  return { pts, normals };
}

/** Ruído suave: valores aleatórios em poucos pontos, interpolados (bordas onduladas, não serrilhadas). */
function smoothNoise(n: number, step: number, rand: () => number): number[] {
  const knots = Array.from({ length: Math.ceil(n / step) + 2 }, () => rand() - 0.5);
  return Array.from({ length: n }, (_, i) => {
    const k = Math.floor(i / step);
    const t = (i / step) - k;
    const e = t * t * (3 - 2 * t);
    return knots[k] * (1 - e) + knots[k + 1] * e;
  });
}

/** Pincelada: polígono com largura variável e bordas levemente onduladas ao longo de uma curva. */
function brush(pts: Pt[], normals: Pt[], widths: number[], rand: () => number, rough: number): string {
  const nl = smoothNoise(pts.length, 5, rand);
  const nr = smoothNoise(pts.length, 5, rand);
  const edge = (sign: number, noise: number[]) =>
    pts.map((p, i) => {
      const w = (widths[i] / 2) * (1 + noise[i] * rough) + (rand() - 0.5) * 0.25;
      return { x: p.x + sign * normals[i].x * w, y: p.y + sign * normals[i].y * w };
    });
  return poly([...edge(1, nl), ...edge(-1, nr).reverse()], true);
}

/**
 * Seta de pincel desenhada à mão, indo de `from` (cauda) até `to` (ponta).
 * `bend` curva a haste (positivo/negativo escolhe o lado); `seed` varia o "tremido" do traço.
 */
export function brushArrow(from: Pt, to: Pt, bend: number, seed: number): BrushArrowShape {
  const rand = rng(seed);
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  const nx = -(to.y - from.y) / len;
  const ny = (to.x - from.x) / len;
  const ctrl = { x: (from.x + to.x) / 2 + nx * len * bend, y: (from.y + to.y) / 2 + ny * len * bend };

  const N = 40;
  const { pts, normals } = quad(from, ctrl, to, N);
  const maxW = Math.max(4, len * 0.062);
  const widths = pts.map((_, i) => {
    const t = i / N;
    return maxW * (0.16 + 0.84 * Math.pow(Math.min(1, t / 0.55), 0.8)) * (t > 0.88 ? 0.9 : 1);
  });
  const fills = [brush(pts, normals, widths, rand, 0.35)];

  // Farpas da ponta: saem da ponta para trás, abertas para os dois lados.
  const tip = pts[N];
  const prev = pts[N - 2];
  const back = Math.atan2(prev.y - tip.y, prev.x - tip.x);
  const barbLen = len * 0.27;
  for (const side of [-1, 1]) {
    const L = barbLen * (0.9 + rand() * 0.25);
    const ang = back + side * (0.5 + rand() * 0.1);
    const end = { x: tip.x + Math.cos(ang) * L, y: tip.y + Math.sin(ang) * L };
    const mid = { x: (tip.x + end.x) / 2 - Math.sin(ang) * L * 0.07 * side, y: (tip.y + end.y) / 2 + Math.cos(ang) * L * 0.07 * side };
    const b = quad(tip, mid, end, 8);
    fills.push(brush(b.pts, b.normals, b.pts.map((_, i) => maxW * 0.8 * (1 - i / 8) + 0.6), rand, 0.3));
  }

  // Fiapos de tinta seca: linhas finas e quebradas ao longo da haste.
  const streaks = [-0.22, 0.2].map((k, i) => {
    const from_ = Math.floor(N * (0.12 + rand() * 0.1));
    const to_ = Math.floor(N * (0.8 + rand() * 0.12));
    const line = pts.slice(from_, to_).map((p, j) => {
      const idx = from_ + j;
      return { x: p.x + normals[idx].x * widths[idx] * k, y: p.y + normals[idx].y * widths[idx] * k };
    });
    return { d: poly(line, false), dash: i === 0 ? '11 4 6 5 16 3' : '7 5 15 4 5 6' };
  });

  return { fills, streaks };
}
