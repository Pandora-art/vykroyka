// Метаданные снимков вкладки «Фото» (этап V3).
// Запуск: node tests/photos-meta.mjs
//
// Каталог снимков — assets/photos-1.5/meta.json (из него tools/import-new-photos.py
// собирает src/ui/photos-new.js и файлы WebP в assets/photos/). Проверяем:
//  • у каждого снимка есть название, автор и ссылка-источник;
//  • лицензия — только CC0, PD (Public domain), CC BY или CC BY-SA;
//  • файл снимка существует и весит не больше 80 КБ;
//  • внутри одной модели нет двух одинаковых файлов (сравнение по SHA-256);
//  • каждая галерея NEW_GALLERY ссылается на снимок из каталога и наоборот.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, '..');
const META = path.join(ROOT, 'assets', 'photos-1.5', 'meta.json');
const PHOTOS = path.join(ROOT, 'assets', 'photos');
const MAX_BYTES = 80 * 1024;

const fails = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) fails.push(msg); };

/** Лицензия из разрешённого списка или null. */
function licenseKind(value) {
  const t = String(value || '').trim();
  if (/^CC0\b/i.test(t) || /^CC0\s/i.test(t)) return 'CC0';
  if (/^PD\b/i.test(t) || /^Public\s+domain/i.test(t)) return 'PD';
  if (/^CC\s+BY-SA/i.test(t)) return 'CC BY-SA';
  if (/^CC\s+BY/i.test(t) && !/-NC|-ND/i.test(t)) return 'CC BY';
  return null;
}

const meta = JSON.parse(fs.readFileSync(META, 'utf8'));
const gallery = (await import('../src/ui/photos-new.js')).NEW_GALLERY;

ok(Array.isArray(meta) && meta.length > 0, 'каталог снимков пуст');

// Ожидаемые ключи снимков: g_<id с _ вместо ->_<номер внутри модели>.
const expected = new Map();
const byModel = new Map();
const hashes = new Map();
const counts = new Map();
const files = new Set();

for (const r of meta) {
  const where = `${r.id || '?'} / ${r.file || '?'}`;
  ok(!!r.id, `${where}: нет id модели`);
  ok(!!r.file, `${where}: нет имени файла`);
  if (!r.id || !r.file) continue;

  const n = (counts.get(r.id) || 0) + 1;
  counts.set(r.id, n);
  const key = `g_${r.id.replace(/-/g, '_')}_${n}`;
  if (!expected.has(r.id)) expected.set(r.id, []);
  expected.get(r.id).push(key);

  ok(String(r.title || '').trim().length > 3, `${where}: нет названия снимка`);
  ok(String(r.author || '').trim().length > 0, `${where}: не указан автор`);
  const kind = licenseKind(r.license);
  ok(!!kind, `${where}: лицензия «${r.license || '—'}» не из списка (CC0, PD, CC BY, CC BY-SA)`);
  ok(/^https?:\/\/\S+$/i.test(String(r.source || '')), `${where}: нет ссылки-источника`);
  ok(r.match === 'exact' || r.match === 'similar', `${where}: match должен быть exact или similar`);

  const file = path.join(PHOTOS, `${key}.webp`);
  ok(fs.existsSync(file), `${where}: нет файла WebP «${key}.webp»`);
  if (!fs.existsSync(file)) continue;

  const size = fs.statSync(file).size;
  ok(size <= MAX_BYTES, `${where}: файл ${(size / 1024).toFixed(0)} КБ — больше 80 КБ`);
  ok(!files.has(key), `${where}: ключ снимка «${key}» повторяется`);
  files.add(key);

  if (!byModel.has(r.id)) byModel.set(r.id, []);
  byModel.get(r.id).push({ key, file });

  const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (!hashes.has(r.id)) hashes.set(r.id, new Map());
  const seen = hashes.get(r.id);
  ok(!seen.has(hash), `${where}: такой же файл уже есть у модели («${seen.get(hash)}»)`);
  if (!seen.has(hash)) seen.set(hash, key);
}

// Каталог и галерея должны ссылаться друг на друга без «сирот».
for (const [id, keys] of expected) {
  const gal = gallery[id];
  ok(!!gal && gal.length > 0, `модель ${id}: есть снимки в каталоге, но нет галереи`);
  if (!gal) continue;
  const used = gal.map((g) => g.image || g.useImage).filter(Boolean);
  ok(used.length === keys.length, `модель ${id}: в галерее ${used.length} снимков, в каталоге ${keys.length}`);
  for (const k of used) ok(keys.includes(k), `модель ${id}: галерея ссылается на незарегистрированный снимок «${k}»`);
  for (const k of keys) ok(used.includes(k), `модель ${id}: снимок «${k}» не показан в галерее`);
}
for (const id of Object.keys(gallery)) {
  ok(!!expected.has(id), `галерея модели ${id} не описана в каталоге снимков`);
  for (const g of gallery[id]) {
    const k = g.image || g.useImage;
    if (!k) { ok(false, `модель ${id}: запись галереи без снимка`); continue; }
    ok(!/^g_/.test(k) || files.has(k), `модель ${id}: снимок «${k}» не из каталога`);
    ok(String(g.credit || '').trim().length > 0, `модель ${id}: у снимка «${k}» нет подписи-атрибуции`);
  }
}

const kinds = new Map();
for (const r of meta) { const k = licenseKind(r.license) || '—'; kinds.set(k, (kinds.get(k) || 0) + 1); }
const licLine = [...kinds.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} — ${n}`).join(', ');

if (fails.length) {
  console.log(`✗ фото: ${fails.length} замечаний из ${checks} проверок`);
  for (const f of fails.slice(0, 40)) console.log('  • ' + f);
  if (fails.length > 40) console.log(`  … ещё ${fails.length - 40}`);
  process.exit(1);
}
console.log(`✓ фото в порядке: ${meta.length} снимков у ${byModel.size} моделей; лицензии: ${licLine}`);
