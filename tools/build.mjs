#!/usr/bin/env node
// Сборка интерфейса «Выкройки».
//
//   node tools/build.mjs [--ui=папка] [--out=папка]
//
//   src/ui/index.html + style.css + main.js (ES-модули)  →  dist/index.html    (ОДИН файл: стили, скрипты, данные, иконки — всё внутри, кроме снимков)
//                                                          →  dist/photos/      (снимки изделий в WebP; читаются при открытии вкладки «Фото»)
//                                                          →  dist/browser.html (тот же интерфейс, но снимки встроены: один файл для любого браузера)
//                                                          →  dist/app/         (папка приложения Electron: main.js, preload.js, package.json, index.html, photos)
//
// Что делает:
//   • esbuild собирает main.js в IIFE (minify, цели chrome110 / safari16), подключённые из CSS и JS картинки/шрифты кладёт внутрь файла;
//   • теги <link rel="stylesheet" href="…"> и <script src="…"> заменяются встроенными <style> / <script>
//     (модульные скрипты переносятся в конец <body> — так они и выполнялись бы: после разбора страницы);
//   • <link rel="icon" href="…"> и <img src="…"> с локальными файлами становятся data:-адресами;
//   • итоговый файл проверяется: внешних ссылок и шрифтов быть не должно, перечисляются адреса и сетевые вызовы в коде.
//
// Подключаемые в JS файлы: .txt .md .svg .html .glsl .csv → строка; .png .jpg .gif .webp .ico .woff .woff2 .ttf .otf → data:-адрес;
// .bin .dat → Uint8Array. В CSS url(...) любых картинок и шрифтов → data:-адрес. В коде доступна константа __APP_VERSION__.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { ROOT, BuildError, color, layout, log, parseArgs, readPkg, rel, runMain, isMain, fmtSize, safeRemove, APP_NAME, APP_TITLE } from './pack-common.mjs';

const TARGET = ['chrome110', 'safari16'];

const JS_LOADERS = {
  '.txt': 'text', '.md': 'text', '.svg': 'text', '.html': 'text', '.glsl': 'text', '.csv': 'text',
  '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.gif': 'dataurl', '.webp': 'dataurl', '.ico': 'dataurl',
  '.woff': 'dataurl', '.woff2': 'dataurl', '.ttf': 'dataurl', '.otf': 'dataurl',
  '.bin': 'binary', '.dat': 'binary',
};
const CSS_LOADERS = {
  '.png': 'dataurl', '.jpg': 'dataurl', '.jpeg': 'dataurl', '.gif': 'dataurl', '.webp': 'dataurl', '.ico': 'dataurl', '.svg': 'dataurl',
  '.woff': 'dataurl', '.woff2': 'dataurl', '.ttf': 'dataurl', '.otf': 'dataurl',
};
const MIME = {
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
};

// ───────────────────────── esbuild ─────────────────────────
async function esbuildError(e, what) {
  const errors = e?.errors || [];
  if (!errors.length) return new BuildError(`Ошибка сборки (${what}): ${e?.message || e}`);
  const text = (await esbuild.formatMessages(errors, { kind: 'error', color: false })).join('\n').trim();
  let hint = '';
  if (/Top-level await/i.test(text)) hint = '\nПодсказка: «await» на верхнем уровне модуля не поддерживается — оберните код в async-функцию.';
  else if (/Could not resolve/i.test(text)) hint = '\nПодсказка: проверьте путь в import (регистр букв, расширение .js, папка).';
  return new BuildError(`Ошибка сборки (${what}):\n${text}${hint}`);
}

async function printWarnings(result) {
  if (!result.warnings?.length) return;
  const text = (await esbuild.formatMessages(result.warnings, { kind: 'warning', color: false })).join('\n').trim();
  log.warn(`предупреждения esbuild:\n    ${text.replace(/\n/g, '\n    ')}`);
}

const common = (version) => ({
  absWorkingDir: ROOT,
  bundle: true,
  write: false,
  minify: true,
  target: TARGET,
  charset: 'utf8',
  legalComments: 'eof',
  logLevel: 'silent',
  define: { __APP_VERSION__: JSON.stringify(version), 'process.env.NODE_ENV': '"production"' },
});

async function bundleJs(opts, version, what) {
  try {
    const result = await esbuild.build({ ...common(version), ...opts, format: 'iife', platform: 'browser', loader: JS_LOADERS, metafile: true, outfile: 'bundle.js' });
    await printWarnings(result);
    return { code: result.outputFiles[0].text, metafile: result.metafile };
  } catch (e) {
    throw await esbuildError(e, what);
  }
}

async function bundleCss(file, version) {
  try {
    const result = await esbuild.build({ ...common(version), entryPoints: [file], loader: CSS_LOADERS, outfile: 'bundle.css' });
    await printWarnings(result);
    return result.outputFiles[0].text;
  } catch (e) {
    throw await esbuildError(e, `стили ${rel(file)}`);
  }
}

// ───────────────────────── Разбор HTML ─────────────────────────
function findTagEnd(html, start) {
  let q = null;
  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (q) {
      if (ch === q) q = null;
    } else if (ch === '"' || ch === "'") q = ch;
    else if (ch === '>') return i;
  }
  return html.length - 1;
}

function parseAttrs(openTag) {
  const attrs = {};
  const inner = openTag.replace(/^<\s*[A-Za-z0-9-]+/, '').replace(/\/?>$/, '');
  for (const m of inner.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? '';
  }
  return attrs;
}

const isLocalRef = (u) => !!u && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(u.trim());
const attrString = (attrs, skip) =>
  Object.entries(attrs)
    .filter(([k]) => !skip.includes(k))
    .map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${v.replace(/"/g, '&quot;')}"`))
    .join('');

function dataUri(file) {
  const ext = path.extname(file).toLowerCase();
  const mime = MIME[ext];
  if (!mime) throw new BuildError(`Неизвестный тип файла для встраивания: ${rel(file)}`);
  return `data:${mime};base64,${fs.readFileSync(file).toString('base64')}`;
}

function resolveLocal(uiDir, ref, what) {
  const clean = decodeURIComponent(ref.split(/[?#]/)[0]);
  const file = path.resolve(uiDir, clean);
  if (!fs.existsSync(file)) throw new BuildError(`${what}: не найден файл «${ref}» (искали ${rel(file)})`);
  return file;
}

/** Проходит по HTML и вызывает handler для <script>, <style>, <link>, <img>; комментарии выбрасывает. */
async function transformHtml(html, handler) {
  let out = '';
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) {
      out += html.slice(i);
      break;
    }
    out += html.slice(i, lt);
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    const m = /^<(script|style|link|img)(?=[\s/>])/i.exec(html.slice(lt, lt + 10));
    if (!m) {
      out += '<';
      i = lt + 1;
      continue;
    }
    const name = m[1].toLowerCase();
    const tagEnd = findTagEnd(html, lt);
    const open = html.slice(lt, tagEnd + 1);
    let end = tagEnd + 1;
    let body = '';
    if (name === 'script' || name === 'style') {
      const rest = html.slice(end);
      const cm = new RegExp(`</${name}\\s*>`, 'i').exec(rest);
      body = cm ? rest.slice(0, cm.index) : rest;
      end += cm ? cm.index + cm[0].length : rest.length;
    }
    const replacement = await handler(name, open, parseAttrs(open), body);
    out += replacement === undefined ? html.slice(lt, end) : replacement;
    i = end;
  }
  return out;
}

const escapeScript = (code) => code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const escapeStyle = (css) => css.replace(/<\/(style)/gi, '<\\/$1');

// ───────────────────────── Снимки (WebP) ─────────────────────────
/** Проверяет, что каждый ключ снимка из описаний есть файлом в assets/photos. */
async function checkPhotoRefs(photosDir, say) {
  const load = (relPath) => import(pathToFileURL(path.join(ROOT, relPath)).href);
  const [photos, fresh, feet] = await Promise.all([load('src/ui/photos.js'), load('src/ui/photos-new.js'), load('src/kb/feet-photos.js')]);
  const refs = new Set();
  const add = (p) => {
    for (const q of Array.isArray(p) ? p : [p]) {
      const key = typeof q === 'string' ? q : q && (q.image || q.useImage);
      if (key) refs.add(key);
    }
  };
  for (const obj of [photos.PHOTO_SAMPLES, photos.CATEGORY_PHOTOS, photos.PHOTO_GALLERY, fresh.NEW_GALLERY, feet.FEET_PHOTOS]) {
    Object.values(obj || {}).forEach(add);
  }
  for (const o of Object.values(photos.PHOTO_OPTIONS || {})) add(o.photo);
  const missing = [...refs].filter((k) => !fs.existsSync(path.join(photosDir, `${k}.webp`)));
  if (missing.length) throw new BuildError(`Нет файлов снимков для моделей: ${missing.join(', ')}\n  Положите файлы WebP в ${rel(photosDir)} (ключ = имя файла без .webp).`);
  say.info(`снимков в описаниях: ${refs.size}`);
  return refs;
}

/** Копирует assets/photos → dist/photos (и dist/app/photos) и проверяет, что это настоящие WebP. */
async function copyPhotos(L, say) {
  const src = L.photos;
  if (!fs.existsSync(src)) throw new BuildError(`Нет папки снимков ${rel(src)} — выполните node tools/photos-migrate.mjs (переход 1.5.0 → 1.5.1)`);
  const files = fs.readdirSync(src).filter((f) => f.endsWith('.webp')).sort();
  if (!files.length) throw new BuildError(`В ${rel(src)} нет файлов .webp`);
  await checkPhotoRefs(src, say);
  fs.rmSync(L.distPhotos, { recursive: true, force: true });
  fs.mkdirSync(L.distPhotos, { recursive: true });
  let bytes = 0;
  for (const f of files) {
    const buf = fs.readFileSync(path.join(src, f));
    if (buf.subarray(0, 4).toString('latin1') !== 'RIFF' || buf.subarray(8, 12).toString('latin1') !== 'WEBP') {
      throw new BuildError(`Не WebP: ${rel(path.join(src, f))}`);
    }
    fs.writeFileSync(path.join(L.distPhotos, f), buf);
    bytes += buf.length;
  }
  say.ok(`${rel(L.distPhotos)}/ — ${files.length} снимков WebP (${fmtSize(bytes)})`);
  return { files, bytes };
}

/** Снимки внутрь приложения Electron (dist/app/photos → в архив app.asar). */
function copyPhotosToApp(L, photos, say) {
  const dest = path.join(L.distApp, 'photos');
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  for (const f of photos.files) fs.copyFileSync(path.join(L.distPhotos, f), path.join(dest, f));
  say.ok(`${rel(dest)}/ — ${photos.files.length} снимков (входят в архив приложения)`);
}

/** dist/browser.html: тот же интерфейс, но снимки встроены (один файл, работает из любой папки без photos/). */
function buildBrowserFile(html, L, photos, say) {
  const data = {};
  for (const f of photos.files) {
    data[f.slice(0, -5)] = `data:image/webp;base64,${fs.readFileSync(path.join(L.photos, f)).toString('base64')}`;
  }
  const script = `<script>window.__PHOTO_DATA__=${JSON.stringify(data)};</script>`;
  if (!/<body[^>]*>/i.test(html)) throw new BuildError('В собранном index.html нет <body> — некуда вставить снимки');
  const out = html.replace(/<body[^>]*>/i, (m) => `${m}\n${script}`);
  fs.writeFileSync(L.distBrowser, out);
  const size = Buffer.byteLength(out);
  say.ok(`${rel(L.distBrowser)} — ${fmtSize(size)} (снимки встроены: один файл для любого браузера)`);
  return size;
}

// ───────────────────────── Проверка результата ─────────────────────────
function audit(html) {
  const problems = [];
  const notes = [];
  // 1. Теги, загружающие ресурсы
  for (const m of html.matchAll(/<(link|script|img|source|video|audio|iframe|embed|object|track|input|frame)\b/gi)) {
    const end = findTagEnd(html, m.index);
    const tag = html.slice(m.index, end + 1);
    const a = parseAttrs(tag);
    const name = m[1].toLowerCase();
    for (const key of ['src', 'poster', 'data', 'srcset', ...(name === 'link' ? ['href'] : [])]) {
      const v = a[key];
      if (v && !/^(data:|blob:|#)/i.test(v.trim())) problems.push(`<${name} ${key}="${v.slice(0, 80)}"> — внешний ресурс`);
    }
  }
  // 2. Ссылки <a> и формы: только предупреждения
  for (const m of html.matchAll(/<a\b[^>]*>/gi)) {
    const a = parseAttrs(m[0]);
    if (a.href && isLocalRef(a.href) && !a.href.startsWith('#')) notes.push(`ссылка на локальный файл <a href="${a.href}"> не будет работать`);
  }
  // 3. CSS: url()/@import на внешние адреса
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  for (const css of [...styles, ...[...html.matchAll(/\sstyle="([^"]*)"/gi)].map((m) => m[1])]) {
    for (const m of css.matchAll(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi)) {
      if (!/^(data:|#|blob:)/i.test(m[2].trim())) problems.push(`CSS url(${m[2].slice(0, 80)}) — внешний ресурс`);
    }
    if (/@import\s/i.test(css)) problems.push('CSS @import — внешний ресурс');
  }
  // 4. Адреса и сетевые вызовы в скриптах (только информация)
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
  const urls = new Set();
  for (const m of scripts.matchAll(/https?:\/\/[^\s"'`\\)<>]+/gi)) {
    if (!/^https?:\/\/(www\.)?w3\.org\//i.test(m[0])) urls.add(m[0].slice(0, 90));
  }
  const apis = {};
  for (const [name, re] of Object.entries({
    'fetch(': /\bfetch\s*\(/g,
    XMLHttpRequest: /\bXMLHttpRequest\b/g,
    WebSocket: /\bWebSocket\b/g,
    EventSource: /\bEventSource\b/g,
    sendBeacon: /\bsendBeacon\b/g,
    importScripts: /\bimportScripts\b/g,
    serviceWorker: /\bserviceWorker\b/g,
  })) {
    const n = (scripts.match(re) || []).length;
    if (n) apis[name] = n;
  }
  return { problems, notes, urls: [...urls], apis };
}

// ───────────────────────── Основная сборка ─────────────────────────
export async function build({ uiDir, outBase, quiet = false } = {}) {
  const t0 = Date.now();
  const pkg = readPkg();
  const L = layout(outBase);
  const ui = path.resolve(ROOT, uiDir || 'src/ui');
  const say = quiet ? { step() {}, info() {}, ok() {}, warn: log.warn } : log;

  say.step(`Сборка интерфейса из ${rel(ui)}`);
  const indexFile = path.join(ui, 'index.html');
  if (!fs.existsSync(indexFile)) throw new BuildError(`Не найден ${rel(indexFile)} — интерфейс ещё не написан? (для проверки упаковки: --ui=.cache/stub-ui)`);
  let html = fs.readFileSync(indexFile, 'utf8');

  const stats = { js: 0, css: 0, modules: [] };
  const lateScripts = [];
  let metafile = null;
  let prob = [];

  html = await transformHtml(html, async (name, open, a, body) => {
    // ── <link>
    if (name === 'link') {
      const relv = (a.rel || '').toLowerCase().split(/\s+/);
      if (relv.includes('stylesheet')) {
        if (!isLocalRef(a.href)) {
          prob.push(`<link rel="stylesheet" href="${a.href}"> — внешний стиль`);
          return undefined;
        }
        const css = await bundleCss(resolveLocal(ui, a.href, 'Стили'), pkg.version);
        stats.css += css.length;
        const media = a.media ? ` media="${a.media}"` : '';
        return `<style${media}>${escapeStyle(css.trim())}</style>`;
      }
      if (relv.some((r) => /icon/.test(r))) {
        if (!isLocalRef(a.href)) return undefined;
        const file = resolveLocal(ui, a.href, 'Значок');
        return `<link${attrString(a, ['href'])} href="${dataUri(file)}">`;
      }
      if (relv.some((r) => ['preload', 'prefetch', 'modulepreload', 'manifest', 'dns-prefetch', 'preconnect'].includes(r))) return ''; // не нужны в одном файле
      return undefined;
    }
    // ── <img>
    if (name === 'img') {
      if (a.src && isLocalRef(a.src)) return `<img${attrString(a, ['src'])} src="${dataUri(resolveLocal(ui, a.src, 'Картинка'))}">`;
      return undefined;
    }
    // ── <style> — оставляем как есть (url() проверит аудит)
    if (name === 'style') return undefined;
    // ── <script>
    const type = (a.type || '').toLowerCase();
    const isModule = type === 'module';
    if (type && !isModule && !/javascript|ecmascript/.test(type)) return undefined; // json, importmap, шаблоны
    if (a.src !== undefined && a.src !== '') {
      if (!isLocalRef(a.src)) {
        prob.push(`<script src="${a.src}"> — внешний скрипт`);
        return undefined;
      }
      const file = resolveLocal(ui, a.src, 'Скрипт');
      const { code, metafile: mf } = await bundleJs({ entryPoints: [file] }, pkg.version, `скрипт ${rel(file)}`);
      metafile = mf;
      stats.js += code.length;
      const tag = `<script${attrString(a, ['src', 'type', 'defer', 'crossorigin', 'integrity', 'nomodule'])}>${escapeScript(code.trim())}</script>`;
      if (isModule || a.defer !== undefined) {
        lateScripts.push(tag);
        return '';
      }
      return tag;
    }
    // inline-скрипт
    if (!body.trim()) return undefined;
    if (isModule) {
      const { code } = await bundleJs({ stdin: { contents: body, resolveDir: ui, sourcefile: 'inline-module.js', loader: 'js' } }, pkg.version, 'встроенный модуль');
      stats.js += code.length;
      lateScripts.push(`<script${attrString(a, ['type', 'defer', 'crossorigin', 'nomodule'])}>${escapeScript(code.trim())}</script>`);
      return '';
    }
    return undefined;
  });

  if (!stats.js) throw new BuildError(`В ${rel(indexFile)} нет подключённого скрипта (<script type="module" src="main.js">)`);

  // Модульные скрипты — в конец <body>
  if (lateScripts.length) {
    const at = html.search(/<\/body\s*>/i);
    html = at >= 0 ? html.slice(0, at) + lateScripts.join('\n') + '\n' + html.slice(at) : html + '\n' + lateScripts.join('\n') + '\n';
  }
  // Кодировка
  if (!/<meta[^>]+charset/i.test(html)) {
    html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => `${m}\n<meta charset="utf-8">`) : `<meta charset="utf-8">\n${html}`;
  }
  // Заголовок окна — запасной
  if (!/<title[\s>]/i.test(html)) html = html.replace(/<\/head>/i, `<title>${APP_TITLE}</title>\n</head>`);
  html = html.replace(/\n{3,}/g, '\n\n');

  // Проверка
  const res = audit(html);
  prob = prob.concat(res.problems);
  if (prob.length) {
    throw new BuildError(`В dist/index.html остались внешние ссылки — файл должен работать без интернета:\n  • ${[...new Set(prob)].join('\n  • ')}`);
  }

  // Запись
  fs.mkdirSync(L.dist, { recursive: true });
  fs.writeFileSync(L.distHtml, html);
  const htmlSize = Buffer.byteLength(html);
  say.ok(`${rel(L.distHtml)} — ${fmtSize(htmlSize)} (скрипты ${fmtSize(stats.js)}, стили ${fmtSize(stats.css)})`);

  if (metafile && !quiet) {
    const top = Object.values(metafile.outputs)[0]?.inputs || {};
    const list = Object.entries(top).sort((x, y) => y[1].bytesInOutput - x[1].bytesInOutput).slice(0, 4);
    say.info(color.dim('самые «тяжёлые» модули: ' + list.map(([f, v]) => `${f} ${fmtSize(v.bytesInOutput)}`).join(' · ')));
  }
  if (res.urls.length) say.info(color.dim(`адреса в коде (не запросы, но проверьте): ${res.urls.slice(0, 6).join(' · ')}${res.urls.length > 6 ? ' …' : ''}`));
  if (Object.keys(res.apis).length) {
    say.warn(`в коде есть сетевые API: ${Object.entries(res.apis).map(([k, v]) => `${k}×${v}`).join(', ')} — убедитесь, что они не ходят в интернет (в приложении Electron все http(s)-запросы всё равно блокируются)`);
  } else say.ok('сетевых вызовов (fetch/XMLHttpRequest/WebSocket…) в коде нет');
  for (const n of res.notes) say.warn(n);

  const photos = await copyPhotos(L, say);
  buildBrowserFile(html, L, photos, say);
  buildElectronApp({ L, pkg, say });
  copyPhotosToApp(L, photos, say);
  say.ok(`готово за ${((Date.now() - t0) / 1000).toFixed(1).replace('.', ',')} с`);
  return { html: L.distHtml, app: L.distApp, size: htmlSize };
}


/** dist/app: main.js, preload.js, lib.js, package.json, index.html, icon.png */
function buildElectronApp({ L, pkg, say }) {
  const src = path.join(ROOT, 'electron');
  if (!fs.existsSync(path.join(src, 'main.js'))) throw new BuildError('Не найден electron/main.js');
  safeRemove(L.distApp);
  fs.mkdirSync(L.distApp, { recursive: true });
  for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.js'))) {
    const code = fs.readFileSync(path.join(src, f), 'utf8');
    try {
      new vm.Script(`(function (exports, require, module, __filename, __dirname) {${code}\n})`, { filename: `electron/${f}` });
    } catch (e) {
      throw new BuildError(`Синтаксическая ошибка в electron/${f}: ${e.message}`);
    }
    fs.writeFileSync(path.join(L.distApp, f), code);
  }
  fs.copyFileSync(L.distHtml, path.join(L.distApp, 'index.html'));
  const icon = path.join(L.icons, 'icon-512.png');
  if (fs.existsSync(icon)) fs.copyFileSync(icon, path.join(L.distApp, 'icon.png'));
  const appPkg = {
    name: 'vykroyka',
    productName: APP_NAME,
    version: pkg.version,
    description: pkg.description,
    main: 'main.js',
    author: APP_NAME,
    license: pkg.license || 'UNLICENSED',
    private: true,
  };
  fs.writeFileSync(path.join(L.distApp, 'package.json'), JSON.stringify(appPkg, null, 2) + '\n');
  say.ok(`${rel(L.distApp)}/ — приложение Electron (${fs.readdirSync(L.distApp).join(', ')})`);
}

if (isMain(import.meta.url)) {
  await runMain(async () => {
    const args = parseArgs();
    await build({ uiDir: args.ui, outBase: args.out, quiet: !!args.quiet });
  });
}
