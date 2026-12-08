#!/usr/bin/env node
// Одноразовый переход версии 1.5.0 → 1.5.1: снимки выносим из JS в отдельные файлы WebP.
//
//   node tools/photos-migrate.mjs
//
// Что делает:
//   1. читает встроенные (base64 JPEG) снимки из src/ui/photos.js и src/ui/photos-new.js;
//   2. пережимает их в WebP (tools/photos-webp.py, качество 80) и кладёт в assets/photos/<ключ>.webp;
//   3. переписывает оба модуля без картинок — остаются только описания (модель → ключ), подписи и атрибуция.
//
// После перехода повторный запуск ничего не меняет: встроенных снимков в модулях уже нет.
// Дальше снимки добавляются через tools/import-new-photos.py (тоже WebP, без base64).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, rel } from './pack-common.mjs';

const OUT = path.join(ROOT, 'assets', 'photos');
const HELPER = path.join(ROOT, 'tools', 'photos-webp.py');
const PHOTO_SRC = path.join(ROOT, 'assets', 'photos-1.5');
const MAX_BYTES = 80 * 1024; // предел на один снимок (проверяется тестом photos-meta)

/** Исходники новых снимков (assets/photos-1.5 + meta.json) → ключ: путь к файлу-оригиналу. */
function originals() {
  const map = new Map();
  if (!fs.existsSync(path.join(PHOTO_SRC, 'meta.json'))) return map;
  const meta = JSON.parse(fs.readFileSync(path.join(PHOTO_SRC, 'meta.json'), 'utf8'));
  const count = {};
  for (const r of meta) {
    count[r.id] = (count[r.id] || 0) + 1;
    map.set(`g_${r.id.replace(/-/g, '_')}_${count[r.id]}`, path.join(PHOTO_SRC, r.file));
  }
  return map;
}

/** Заменяет блок `export const <name> = { … };` на готовый текст. */
function replaceBlock(text, name, block) {
  const start = text.indexOf(`export const ${name} = {`);
  if (start < 0) return { text, removed: false };
  const end = text.indexOf('\n};\n', start);
  if (end < 0) throw new Error(`не найден конец блока ${name}`);
  return { text: text.slice(0, start) + block + text.slice(end + 4).replace(/^\n+/, ''), removed: true };
}

/** Вырезает из текста модуля блок с встроенными картинками: `export const <name> = { … };`. */
function stripImagesBlock(text, name) {
  const start = text.indexOf(`export const ${name} = {`);
  if (start < 0) return { text, removed: false };
  const end = text.indexOf('\n};\n', start);
  if (end < 0) throw new Error(`не найден конец блока ${name}`);
  const tail = text.slice(end + 4).replace(/^\n+/, '');
  const headEnd = text.lastIndexOf('\n\n', start);
  const head = text.slice(0, headEnd < 0 ? start : headEnd);
  return { text: `${head}\n\n${tail}`, removed: true };
}

function convert(items, quality, opts = {}) {
  if (!items.length) return { written: 0, bytes: 0 };
  const req = { out: OUT, quality, items, maxBytes: MAX_BYTES };
  if (opts.maxWidth) req.maxWidth = opts.maxWidth;
  if (opts.maxHeight) req.maxHeight = opts.maxHeight;
  const r = spawnSync('python3', [HELPER], { input: JSON.stringify(req), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`пережатие в WebP не удалось:\n${(r.stderr || r.stdout || '').trim()}`);
  return JSON.parse(r.stdout);
}

async function migrateModule(file, imagesName, opts = {}) {
  const abs = path.join(ROOT, file);
  const text = fs.readFileSync(abs, 'utf8');
  const mod = await import(`file://${abs}?t=${Date.now()}`);
  const images = mod[imagesName] || {};
  const keys = Object.keys(images);
  if (!keys.length) {
    console.log(`  ${file}: встроенных снимков нет — уже переведён`);
    return { written: 0, bytes: 0 };
  }
  const src = opts.originals || new Map();
  const fromFiles = keys.filter((id) => src.has(id));
  const items = keys.map((id) => (src.has(id) ? { id, path: src.get(id) } : { id, b64: images[id] }));
  const res = convert(items, opts.quality || 80, opts);
  if (res.written !== keys.length) throw new Error(`${file}: получилось ${res.written} файлов вместо ${keys.length}`);
  if (fromFiles.length) console.log(`  ${file}: ${fromFiles.length} снимков пережаты из оригиналов assets/photos-1.5`);
  const { text: next, removed } = stripImagesBlock(text, imagesName);
  if (!removed) throw new Error(`${file}: не нашли ${imagesName}`);
  fs.writeFileSync(abs, next);
  console.log(`  ${file}: ${res.written} снимков → assets/photos (${(res.bytes / 1e6).toFixed(2)} МБ WebP)`);
  return res;
}

/** Фото лапок швейной машины: было base64 → файлы assets/photos/foot_<ключ>.webp, а в модуле — карта ключей. */
async function migrateFeet() {
  const abs = path.join(ROOT, 'src/kb/feet-photos.js');
  const text = fs.readFileSync(abs, 'utf8');
  const mod = await import(`file://${abs}?t=${Date.now()}`);
  const all = mod.FEET_PHOTOS || {};
  const keys = Object.keys(all).filter((k) => String(all[k]).startsWith('data:'));
  if (!keys.length) {
    console.log('  src/kb/feet-photos.js: встроенных снимков нет — уже переведён');
    return;
  }
  const res = convert(keys.map((id) => ({ id: `foot_${id}`, b64: mod.FEET_PHOTOS[id] })), 80);
  const map = keys.map((k) => `  ${k}: 'foot_${k}',`).join('\n');
  const block = `export const FEET_PHOTOS = {\n${map}\n};\n`;
  const { text: next, removed } = replaceBlock(text, 'FEET_PHOTOS', block);
  if (!removed) throw new Error('src/kb/feet-photos.js: не нашли FEET_PHOTOS');
  fs.writeFileSync(abs, next);
  console.log(`  src/kb/feet-photos.js: ${res.written} снимков → assets/photos/foot_*.webp (${(res.bytes / 1024).toFixed(0)} КБ)`);
}

/** Ключи снимков, на которые ссылаются описания. */
function usedKeys(...modules) {
  const set = new Set();
  for (const mod of modules) {
    for (const obj of [mod.PHOTO_SAMPLES, mod.CATEGORY_PHOTOS, mod.PHOTO_GALLERY, mod.NEW_GALLERY, mod.FEET_PHOTOS]) {
      for (const p of Object.values(obj || {})) {
        for (const q of Array.isArray(p) ? p : [p]) {
          const key = typeof q === 'string' ? q : q && (q.image || q.useImage);
          if (key) set.add(key);
        }
      }
    }
  }
  return set;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  console.log(`▶ Фото → WebP, папка ${rel(OUT)}`);
  // старые снимки есть только во встроенном виде (уже 500 px, JPEG q64) — q78, без повторного уменьшения
  const old = await migrateModule('src/ui/photos.js', 'PHOTO_IMAGES', { quality: 78 });
  // новые — пережимаем с оригиналов (assets/photos-1.5), вписывая в 500×620
  const neu = await migrateModule('src/ui/photos-new.js', 'NEW_IMAGES', { quality: 80, maxWidth: 500, maxHeight: 620, originals: originals() });
  await migrateFeet();

  // Модули уже без картинок — читаем описания заново и сверяем с файлами
  const photos = await import(`file://${path.join(ROOT, 'src/ui/photos.js')}?t=${Date.now()}`);
  const fresh = await import(`file://${path.join(ROOT, 'src/ui/photos-new.js')}?t=${Date.now()}`);
  const feet = await import(`file://${path.join(ROOT, 'src/kb/feet-photos.js')}?t=${Date.now()}`);
  const used = usedKeys(photos, fresh, feet);
  const files = new Set(fs.readdirSync(OUT).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)));
  const missing = [...used].filter((k) => !files.has(k));
  const total = [...files].reduce((s, f) => s + fs.statSync(path.join(OUT, f + '.webp')).size, 0);
  console.log(`  файлов: ${files.size} (${(total / 1e6).toFixed(2)} МБ); новых снимков за этот запуск: ${old.written + neu.written}`);
  if (missing.length) {
    console.error(`✖ нет файлов для ключей: ${missing.join(', ')}`);
    process.exit(1);
  }
  const unused = [...files].filter((k) => !used.has(k));
  if (unused.length) console.log(`  ⚠ файлы без ссылок в описаниях: ${unused.join(', ')}`);
  console.log('✔ готово');
}

await main();
