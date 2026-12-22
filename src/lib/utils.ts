import * as Crypto from 'expo-crypto';

export const uid = (): string => Crypto.randomUUID();

/** ID curto para elementos do editor (não precisa ser globalmente único). */
export const shortId = (): string => Crypto.randomUUID().slice(0, 8);

export const now = (): number => Date.now();

export const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

export function toRoman(n: number): string {
  const map: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let out = '';
  let rest = n;
  for (const [v, s] of map) {
    while (rest >= v) {
      out += s;
      rest -= v;
    }
  }
  return out;
}

export function formatDate(ts: number | string | undefined | null): string {
  if (ts === undefined || ts === null) return '';
  const d = typeof ts === 'number' ? new Date(ts) : new Date(`${ts}T12:00:00`);
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function isoDate(d: Date = new Date()): string {
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
