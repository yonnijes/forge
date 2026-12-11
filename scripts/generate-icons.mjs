import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = path.join(root, 'public', 'icons');

const BG = '#0b0b0f';
const ACCENT = '#f59e0b';

/** Marca "F" geométrica, sin depender de fuentes del sistema. */
function markSvg(size, scale = 0.52) {
  const unit = size * scale;
  const thickness = unit * 0.24;
  const x = (size - unit) / 2;
  const y = (size - unit) / 2;
  const arm = unit * 0.62;
  return `
    <rect x="${x}" y="${y}" width="${thickness}" height="${unit}" rx="${thickness * 0.18}" fill="${ACCENT}" />
    <rect x="${x}" y="${y}" width="${arm}" height="${thickness}" rx="${thickness * 0.18}" fill="${ACCENT}" />
    <rect x="${x}" y="${y + unit * 0.38}" width="${arm * 0.78}" height="${thickness}" rx="${thickness * 0.18}" fill="${ACCENT}" />
  `;
}

function svg(size, scale = 0.52) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" fill="${BG}" />
    ${markSvg(size, scale)}
  </svg>`;
}

await mkdir(iconsDir, { recursive: true });

const targets = [
  ['icon-192.png', 192, 0.54],
  ['icon-512.png', 512, 0.54],
  ['icon-512-maskable.png', 512, 0.42],
  ['apple-touch-icon-180.png', 180, 0.54],
];

for (const [name, size, scale] of targets) {
  await sharp(Buffer.from(svg(size, scale)))
    .png({ compressionLevel: 9 })
    .toFile(path.join(iconsDir, name));
}

await writeFile(
  path.join(root, 'public', 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="14" fill="${BG}" />
    <g transform="translate(32 32) scale(0.62) translate(-32 -32)">
      ${markSvg(64, 0.72)}
    </g>
  </svg>
`,
  'utf8',
);

console.log('Iconos generados en public/icons');
