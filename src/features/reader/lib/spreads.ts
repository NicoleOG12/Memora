/**
 * Lógica pura de "espalhamentos" (spreads) do livro aberto.
 *
 * Posições k:
 *   0        → capa fechada (capa na direita)
 *   1..S     → páginas abertas (S = número de espalhamentos de conteúdo)
 *   S+1      → contracapa fechada (contracapa na esquerda)
 *
 * No espalhamento de conteúdo j = k-1: esquerda = página 2j-1, direita = página 2j.
 * O primeiro espalhamento tem à esquerda a guarda (parte interna da capa).
 */
export type Side =
  | { kind: 'none' }
  | { kind: 'cover' }
  | { kind: 'backcover' }
  | { kind: 'inside' }
  | { kind: 'blank' }
  | { kind: 'page'; index: number };

export const NONE: Side = { kind: 'none' };

/** Quantidade de espalhamentos de conteúdo para n páginas. */
export const contentSpreads = (n: number): number => (n <= 0 ? 1 : Math.ceil((n - 1) / 2) + 1);

/** Última posição possível (contracapa fechada). */
export const lastPosition = (n: number): number => contentSpreads(n) + 1;

const pageOrBlank = (i: number, n: number): Side => (i >= 0 && i < n ? { kind: 'page', index: i } : { kind: 'blank' });

export function sidesAt(k: number, n: number): { left: Side; right: Side } {
  const S = contentSpreads(n);
  if (k <= 0) return { left: NONE, right: { kind: 'cover' } };
  if (k >= S + 1) return { left: { kind: 'backcover' }, right: NONE };
  const j = k - 1;
  return {
    left: j === 0 ? { kind: 'inside' } : pageOrBlank(2 * j - 1, n),
    right: pageOrBlank(2 * j, n),
  };
}

/** Posição k que exibe a página `index`. */
export const positionOfPage = (index: number): number => (index % 2 === 0 ? index / 2 + 1 : (index + 1) / 2 + 1);

/** Deslocamento horizontal (em unidades de página) para centralizar o livro fechado. */
export const centerShift = (k: number, n: number): -1 | 0 | 1 => (k <= 0 ? -1 : k >= contentSpreads(n) + 1 ? 1 : 0);
