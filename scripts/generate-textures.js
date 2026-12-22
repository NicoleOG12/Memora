// Gera texturas de papel/couro/tecido sem depender de assets externos.
// Uso: node scripts/generate-textures.js
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x, y);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// PRNG determinístico para builds reproduzíveis
let seed = 1337;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const S = 256;
// Valor de ruído "tileável" por grade com interpolação toroidal
function tileNoise(cells) {
  const g = Array.from({ length: cells * cells }, rnd);
  const at = (x, y) => g[((y + cells) % cells) * cells + ((x + cells) % cells)];
  return (px, py) => {
    const fx = (px / S) * cells, fy = (py / S) * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx;
    const b = at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx;
    return a * (1 - sy) + b * sy;
  };
}

const out = path.join(__dirname, '..', 'assets', 'textures');
fs.mkdirSync(out, { recursive: true });

// Papel: grão fino marrom com baixa opacidade + manchas suaves
const n1 = tileNoise(32), n2 = tileNoise(6);
fs.writeFileSync(path.join(out, 'paper.png'), png(S, (x, y) => {
  const grain = rnd() * 0.7 + n1(x, y) * 0.3;
  const blot = n2(x, y);
  const a = Math.round(10 + grain * 26 + blot * 10);
  return [96, 70, 40, a];
}));

// Couro: ruído celular em tons escuros
const n3 = tileNoise(48), n4 = tileNoise(12);
fs.writeFileSync(path.join(out, 'leather.png'), png(S, (x, y) => {
  const v = n3(x, y) * 0.6 + n4(x, y) * 0.4;
  const dark = v > 0.5;
  return dark ? [0, 0, 0, Math.round((v - 0.5) * 120)] : [255, 235, 200, Math.round((0.5 - v) * 50)];
}));

// Tecido: trama cruzada
fs.writeFileSync(path.join(out, 'cloth.png'), png(S, (x, y) => {
  const wx = (x % 4) < 2, wy = (y % 4) < 2;
  const alt = wx !== wy;
  const j = rnd() * 12;
  return alt ? [0, 0, 0, Math.round(26 + j)] : [255, 255, 255, Math.round(20 + j)];
}));
console.log('Texturas geradas em', out);
