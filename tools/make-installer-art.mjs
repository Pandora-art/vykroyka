// Фоновая картинка и значок для мастера установки Inno Setup.
//   node tools/make-installer-art.mjs
//
// Берём готовую иконку приложения и рисуем фирменный фон без сторонних библиотек:
// тёплый кремовый цвет, иконка по центру, пунктирная строчка и терракотовая полоса.

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, decodePng, log, isMain } from './pack-common.mjs';

const W = 336;
const H = 643;
const CREAM = [250, 243, 232];
const TERRACOTTA = [194, 85, 47];
const STITCH = [201, 185, 166];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/** Закрашивает прямоугольник в RGB-буфере (строки сверху вниз). */
function fillRect(rgb, x, y, w, h, color) {
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) {
      const p = (yy * W + xx) * 3;
      rgb[p] = color[0];
      rgb[p + 1] = color[1];
      rgb[p + 2] = color[2];
    }
  }
}

/** Бикубическая выборка не нужна: билинейной хватает для иконки 256 → 192. */
function sampleIcon(icon, sx, sy) {
  const x = clamp(sx, 0, icon.width - 1);
  const y = clamp(sy, 0, icon.height - 1);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, icon.width - 1);
  const y1 = Math.min(y0 + 1, icon.height - 1);
  const fx = x - x0;
  const fy = y - y0;
  const d = icon.rgba;
  const px = (ix, iy) => {
    const i = (iy * icon.width + ix) * 4;
    const a = d[i + 3] / 255;
    return [d[i] * a, d[i + 1] * a, d[i + 2] * a, a];
  };
  const p00 = px(x0, y0);
  const p10 = px(x1, y0);
  const p01 = px(x0, y1);
  const p11 = px(x1, y1);
  return p00.map((v, i) => {
    const top = v + (p10[i] - v) * fx;
    const bottom = p01[i] + (p11[i] - p01[i]) * fx;
    return top + (bottom - top) * fy;
  });
}

/** Рисует PNG-иконку с альфа-каналом поверх RGB-фона. Координаты в пикселях этого фона. */
function drawIcon(rgb, icon, dx, dy, dw, dh) {
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const sx = ((x + 0.5) * icon.width) / dw - 0.5;
      const sy = ((y + 0.5) * icon.height) / dh - 0.5;
      const [r, g, b, a] = sampleIcon(icon, sx, sy);
      const p = ((dy + y) * W + dx + x) * 3;
      rgb[p] = Math.round(r + rgb[p] * (1 - a));
      rgb[p + 1] = Math.round(g + rgb[p + 1] * (1 - a));
      rgb[p + 2] = Math.round(b + rgb[p + 2] * (1 - a));
    }
  }
}

/** Сохраняет 24-битный BMP (Inno Setup понимает его без дополнительных кодеков). */
function writeBmp24(file, rgb) {
  const rowSize = Math.ceil((W * 3) / 4) * 4;
  const pixelSize = rowSize * H;
  const out = Buffer.alloc(54 + pixelSize);
  out.write('BM', 0, 2, 'ascii');
  out.writeUInt32LE(out.length, 2);
  out.writeUInt32LE(54, 10);
  out.writeUInt32LE(40, 14);
  out.writeInt32LE(W, 18);
  out.writeInt32LE(H, 22); // положительная высота — строки снизу вверх
  out.writeUInt16LE(1, 26);
  out.writeUInt16LE(24, 28);
  out.writeUInt32LE(pixelSize, 34);
  out.writeInt32LE(2835, 38); // 72 dpi
  out.writeInt32LE(2835, 42);
  for (let y = 0; y < H; y++) {
    const srcRow = (H - 1 - y) * W * 3;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < W; x++) {
      const s = srcRow + x * 3;
      const d = dstRow + x * 3;
      out[d] = rgb[s + 2];
      out[d + 1] = rgb[s + 1];
      out[d + 2] = rgb[s];
    }
  }
  fs.writeFileSync(file, out);
}

export function makeInstallerArt(outDir) {
  fs.mkdirSync(outDir, { recursive: true });
  const src = path.join(ROOT, 'assets', 'icons', 'icon-256.png');
  const icon = decodePng(fs.readFileSync(src));
  const rgb = Buffer.alloc(W * H * 3);
  for (let i = 0; i < W * H; i++) rgb.set(CREAM, i * 3);

  // Низ картинки — терракотовая полоса, над ней — пунктир «намётки».
  fillRect(rgb, 0, H - 74, W, 74, TERRACOTTA);
  for (let x = 54; x < W - 54; x += 26) fillRect(rgb, x, H - 108, 16, 4, STITCH);
  for (let x = 54; x < W - 54; x += 26) fillRect(rgb, x, H - 132, 16, 4, STITCH);

  const size = 192;
  drawIcon(rgb, icon, Math.round((W - size) / 2), 104, size, size);
  const image = path.join(outDir, 'wizard.bmp');
  writeBmp24(image, rgb);

  // Маленькая картинка в правом верхнем углу — та же иконка с прозрачностью (PNG).
  const small = path.join(outDir, 'wizard-small.png');
  fs.copyFileSync(src, small);
  return { image, small };
}

if (isMain(import.meta.url)) {
  const outDir = path.resolve(process.argv[2] || path.join(ROOT, '.cache', 'build', 'installer'));
  const art = makeInstallerArt(outDir);
  log.ok(`картинки мастера: ${path.relative(ROOT, art.image)}, ${path.relative(ROOT, art.small)}`);
}
