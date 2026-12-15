// Refaz os PNG e o .ico a partir do favicon.svg. Usa o sharp (npm i --no-save sharp).
import fs from 'node:fs';
import sharp from 'sharp';
const svg = fs.readFileSync('favicon/favicon.svg');
const png = (n) => sharp(svg, { density: 72 * Math.max(1, n / 64) }).resize(n, n).png().toBuffer();
for (const [n, f] of [[16, 'favicon-16x16'], [32, 'favicon-32x32'], [180, 'apple-touch-icon'], [192, 'android-chrome-192x192'], [512, 'android-chrome-512x512']])
  fs.writeFileSync(`favicon/${f}.png`, await png(n));
// .ico com três tamanhos, cada um em PNG
const lados = [16, 32, 48], imgs = await Promise.all(lados.map(png));
const cab = Buffer.alloc(6 + 16 * lados.length); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(lados.length, 4);
let pos = cab.length;
lados.forEach((n, i) => { const o = 6 + 16 * i; cab[o] = n; cab[o + 1] = n; cab.writeUInt16LE(1, o + 4); cab.writeUInt16LE(32, o + 6); cab.writeUInt32LE(imgs[i].length, o + 8); cab.writeUInt32LE(pos, o + 12); pos += imgs[i].length; });
fs.writeFileSync('favicon/favicon.ico', Buffer.concat([cab, ...imgs]));
