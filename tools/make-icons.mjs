// Иконки приложения: SVG → PNG всех размеров → .icns (macOS) и .ico (Windows) + favicon для интерфейса.
//   node tools/make-icons.mjs
// Рендер SVG делает PyMuPDF (tools/svg2png.py) — он уже используется для проверки PDF.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, log, fmtSize } from './pack-common.mjs';

const SRC = path.join(ROOT, 'assets/icons/icon.svg');
const OUT = path.join(ROOT, 'assets/icons');
const SVG2PNG = path.join(ROOT, 'tools/svg2png.py');
const SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256, 512, 1024];

/** Отрисовать SVG в PNG нужного размера. */
function renderPng(svgPath, pngPath, size) {
  execFileSync('python3', [SVG2PNG, svgPath, pngPath, String(size)], { stdio: 'pipe' });
  return fs.statSync(pngPath).size;
}

/** Собрать .ico из PNG-файлов (формат ICO с PNG-кадрами: понимают все версии Windows начиная с Vista). */
function buildIco(pngs, outPath) {
  const entries = pngs.map(({ size, buf }) => ({ size, buf }));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;
  entries.forEach((e, i) => {
    const p = i * 16;
    dir.writeUInt8(e.size >= 256 ? 0 : e.size, p); // width (0 = 256)
    dir.writeUInt8(e.size >= 256 ? 0 : e.size, p + 1); // height
    dir.writeUInt8(0, p + 2); // colors
    dir.writeUInt8(0, p + 3); // reserved
    dir.writeUInt16LE(1, p + 4); // planes
    dir.writeUInt16LE(32, p + 6); // bit depth
    dir.writeUInt32LE(e.buf.length, p + 8);
    dir.writeUInt32LE(offset, p + 12);
    offset += e.buf.length;
  });
  fs.writeFileSync(outPath, Buffer.concat([header, dir, ...entries.map((e) => e.buf)]));
  return fs.statSync(outPath).size;
}

/** Собрать .icns через iconutil (macOS): нужен набор PNG в .iconset. */
function buildIcns(iconsetDir, outPath) {
  execFileSync('iconutil', ['-c', 'icns', iconsetDir, '-o', outPath], { stdio: 'pipe' });
  return fs.statSync(outPath).size;
}

export function buildIcons({ quiet = false } = {}) {
  if (!fs.existsSync(SRC)) throw new Error(`Нет ${SRC}`);
  if (!fs.existsSync(SVG2PNG)) throw new Error(`Нет ${SVG2PNG}`);
  fs.mkdirSync(OUT, { recursive: true });
  const iconset = path.join(OUT, 'icon.iconset');
  fs.rmSync(iconset, { recursive: true, force: true });
  fs.mkdirSync(iconset, { recursive: true });

  const pngs = [];
  for (const size of SIZES) {
    const file = path.join(OUT, `icon-${size}.png`);
    renderPng(SRC, file, size);
    pngs.push({ size, buf: fs.readFileSync(file) });
  }
  // имена для iconset (по требованиям iconutil)
  const map = [
    [16, 'icon_16x16.png'], [32, 'icon_16x16@2x.png'], [32, 'icon_32x32.png'], [64, 'icon_32x32@2x.png'],
    [128, 'icon_128x128.png'], [256, 'icon_128x128@2x.png'], [256, 'icon_256x256.png'], [512, 'icon_256x256@2x.png'],
    [512, 'icon_512x512.png'], [1024, 'icon_512x512@2x.png'],
  ];
  for (const [size, name] of map) {
    const src = path.join(OUT, `icon-${size}.png`);
    fs.copyFileSync(src, path.join(iconset, name));
  }
  const icnsSize = buildIcns(iconset, path.join(OUT, 'icon.icns'));
  const icoPngs = [16, 24, 32, 48, 64, 128, 256].map((s) => ({ size: s, buf: fs.readFileSync(path.join(OUT, `icon-${s}.png`)) }));
  const icoSize = buildIco(icoPngs, path.join(OUT, 'icon.ico'));
  // иконка для веб-интерфейса (встраивается в один HTML-файл сборкой)
  fs.copyFileSync(path.join(OUT, 'icon-256.png'), path.join(ROOT, 'src/ui/icon-256.png'));

  if (!quiet) {
    log.ok(`иконки: icon.icns ${fmtSize(icnsSize)}, icon.ico ${fmtSize(icoSize)}, PNG ${SIZES.length} шт.`);
  }
  return { icns: path.join(OUT, 'icon.icns'), ico: path.join(OUT, 'icon.ico'), pngDir: OUT };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  buildIcons();
}
