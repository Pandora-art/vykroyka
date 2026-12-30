// Бюджет размера: интерфейс приложения не должен «распухать», а браузерная сборка — оставаться одним файлом.
//
//   node tests/size-budget.mjs
//
// Проверки:
//   1. dist/index.html ≤ 5 МБ — снимки вынесены отдельными файлами WebP;
//   2. в dist/index.html нет снимков внутри (data:image/…;base64), а интерфейс обращается к папке photos/;
//   3. папка dist/photos/ есть: снимки — настоящие WebP, каждый ≤ 80 КБ, всего не меньше 250;
//   4. dist/app/photos есть (снимки входят в приложение Electron);
//   5. dist/browser.html ≤ 12 МБ, снимки внутри, ссылок на папку photos/ нет — файл самодостаточный;
//   6. release/KroyKraft-Browser.html (если уже собран) не старее dist/browser.html и тоже ≤ 12 МБ.
//
// Код 1 — если какой-то бюджет превышен. Сначала: node tools/build.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MB = 1024 * 1024;
const LIMIT_APP = 5 * MB;
const LIMIT_BROWSER = 12 * MB;
const LIMIT_PHOTO = 80 * 1024;

const fails = [];
const ok = [];
const size = (f) => fs.statSync(f).size;
const fmt = (n) => (n >= MB ? `${(n / MB).toFixed(2).replace('.', ',')} МБ` : `${(n / 1024).toFixed(0)} КБ`);

function budget(name, file, limit) {
  if (!fs.existsSync(file)) {
    fails.push(`нет файла ${name} (${path.relative(root, file)}) — сначала node tools/build.mjs`);
    return null;
  }
  const n = size(file);
  if (n > limit) fails.push(`${name}: ${fmt(n)} — больше бюджета ${fmt(limit)}`);
  else ok.push(`${name}: ${fmt(n)} (бюджет ${fmt(limit)})`);
  return n;
}

// 1–2. Сборка для приложения: интерфейс без снимков
const distHtml = path.join(root, 'dist', 'index.html');
if (budget('dist/index.html', distHtml, LIMIT_APP) !== null) {
  const html = fs.readFileSync(distHtml, 'utf8');
  const embedded = (html.match(/data:image\/[a-z+]+;base64,/g) || []).length;
  if (embedded) fails.push(`в dist/index.html встроено снимков: ${embedded} — они должны лежать файлами в dist/photos`);
  else ok.push('в dist/index.html снимков нет — читаются из photos/');
  if (!/photos\//.test(html)) fails.push('в dist/index.html нет обращений к папке photos/ — вкладка «Фото» не найдёт снимки');
}

// 3. Снимки отдельными файлами
const photosDir = path.join(root, 'dist', 'photos');
if (!fs.existsSync(photosDir)) {
  fails.push('нет папки dist/photos — снимки не скопированы при сборке');
} else {
  const files = fs.readdirSync(photosDir).filter((f) => f.endsWith('.webp'));
  if (files.length < 250) fails.push(`в dist/photos всего ${files.length} снимков — ожидалось не меньше 250`);
  let oversize = 0;
  let biggest = { name: '', size: 0 };
  let total = 0;
  for (const f of files) {
    const p = path.join(photosDir, f);
    const n = size(p);
    total += n;
    if (n > biggest.size) biggest = { name: f, size: n };
    if (n > LIMIT_PHOTO) oversize++;
    const head = Buffer.alloc(12);
    const fd = fs.openSync(p, 'r');
    fs.readSync(fd, head, 0, 12, 0);
    fs.closeSync(fd);
    if (head.subarray(0, 4).toString('latin1') !== 'RIFF' || head.subarray(8, 12).toString('latin1') !== 'WEBP') {
      fails.push(`${f} — не WebP`);
      break;
    }
  }
  if (oversize) fails.push(`снимков больше ${fmt(LIMIT_PHOTO)}: ${oversize} (самый большой — ${biggest.name}, ${fmt(biggest.size)})`);
  else ok.push(`снимки WebP: ${files.length} шт, ${fmt(total)}; самый большой — ${biggest.name} (${fmt(biggest.size)})`);
}

// 4. Снимки для приложения
if (!fs.existsSync(path.join(root, 'dist', 'app', 'photos'))) fails.push('нет dist/app/photos — снимки не попадут в приложение');

// 5. Браузерная сборка — один самодостаточный файл
const browser = path.join(root, 'dist', 'browser.html');
if (budget('dist/browser.html', browser, LIMIT_BROWSER) !== null) {
  const html = fs.readFileSync(browser, 'utf8');
  const embedded = (html.match(/data:image\/[a-z+]+;base64,/g) || []).length;
  if (!/window\.__PHOTO_DATA__\s*=/.test(html)) fails.push('dist/browser.html: снимки не встроены (нет window.__PHOTO_DATA__)');
  if (/src=["']photos\//.test(html)) fails.push('dist/browser.html: ссылается на папку photos/ — файл не самодостаточный');
  if (embedded < 250) fails.push(`dist/browser.html: встроено снимков ${embedded} — ожидалось не меньше 250`);
  else ok.push(`в dist/browser.html встроено снимков: ${embedded}`);
}

// 6. Готовый файл для браузера из release/ не должен отставать от свежей сборки
const released = path.join(root, 'release', 'KroyKraft-Browser.html');
if (fs.existsSync(released)) {
  if (budget('release/KroyKraft-Browser.html', released, LIMIT_BROWSER) !== null) {
    const html = fs.readFileSync(released, 'utf8');
    if (!/window\.__PHOTO_DATA__\s*=/.test(html)) fails.push('release/KroyKraft-Browser.html собран по старой схеме (снимков нет) — пересоберите: node tools/release.mjs');
    if (fs.existsSync(browser) && size(released) !== size(browser)) {
      fails.push('release/KroyKraft-Browser.html не совпадает с dist/browser.html — пересоберите: node tools/release.mjs');
    }
  }
}

if (fails.length) {
  console.log('✗ бюджет размера не соблюдён:\n  - ' + fails.join('\n  - '));
  process.exit(1);
}
console.log('✓ бюджет размера соблюдён:\n  - ' + ok.join('\n  - '));
