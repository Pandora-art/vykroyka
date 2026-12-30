// Общие помощники сборочных скриптов «Выкройки»
// (build.mjs, make-icons.mjs, package-mac.mjs, package-win.mjs, release.mjs).
// Запускать напрямую не нужно.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ELECTRON_VERSION = process.env.VYKROYKA_ELECTRON_VERSION || '45.5.0';
export const APP_NAME = 'КройКрафт';
export const APP_TITLE = 'КройКрафт — выкройки по вашим меркам';
export const APP_ID = 'ru.vykroyka.app';
export const YEAR = 2026;

// ───────────────────────── Вывод в консоль ─────────────────────────
const tty = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : String(s));
export const color = { bold: paint('1'), dim: paint('2'), red: paint('31'), green: paint('32'), yellow: paint('33'), cyan: paint('36') };
export const log = {
  step: (t) => console.log(`\n${color.bold(color.cyan('▶ ' + t))}`),
  info: (t) => console.log(`  ${t}`),
  ok: (t) => console.log(`  ${color.green('✔')} ${t}`),
  warn: (t) => console.log(`  ${color.yellow('⚠')} ${t}`),
  err: (t) => console.error(`${color.red('✖')} ${t}`),
};

/** Понятная ошибка сборки (без трассировки стека). */
export class BuildError extends Error {}

/** Запуск главной функции скрипта: красиво печатает ошибку и выходит с кодом 1. */
export async function runMain(fn) {
  try {
    await fn();
  } catch (e) {
    if (e instanceof BuildError) log.err(e.message);
    else {
      log.err(`Непредвиденная ошибка: ${e?.message || e}`);
      if (process.env.DEBUG || process.argv.includes('--verbose')) console.error(e?.stack || e);
      else console.error(color.dim('  (подробности: добавьте --verbose)'));
    }
    process.exit(1);
  }
}

/** true, если файл запущен напрямую (`node tools/xxx.mjs`), а не импортирован. */
export const isMain = (metaUrl) => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(metaUrl));
  } catch {
    return false;
  }
};

// ───────────────────────── Аргументы ─────────────────────────
/** `--key=value` и `--flag` → { key: 'value', flag: true }. Остальное — в `_`. */
export function parseArgs(argv = process.argv.slice(2)) {
  const out = { _: [] };
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (m) out[m[1]] = m[2] === undefined ? true : m[2];
    else out._.push(a);
  }
  return out;
}

// ───────────────────────── Пути ─────────────────────────
/** Единый источник версии — файл VERSION в корне проекта; package.json подтягивается к нему. */
export const readVersion = () => {
  try { return fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim() || null; } catch { return null; }
};
export const readPkg = () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const v = readVersion();
  if (v) pkg.version = v;
  return pkg;
};

/** Папки вывода. `outBase` — база (по умолчанию корень проекта): dist/, release/, .cache/build/ лежат под ней. */
export function layout(outBase) {
  const base = outBase ? path.resolve(ROOT, outBase) : ROOT;
  return {
    base,
    dist: path.join(base, 'dist'),
    distApp: path.join(base, 'dist', 'app'),
    distHtml: path.join(base, 'dist', 'index.html'),
    distBrowser: path.join(base, 'dist', 'browser.html'),
    distPhotos: path.join(base, 'dist', 'photos'),
    photos: path.join(ROOT, 'assets', 'photos'),
    release: path.join(base, 'release'),
    work: path.join(base === ROOT ? path.join(ROOT, '.cache') : base, 'build'),
    icons: path.join(ROOT, 'assets', 'icons'),
    zips: path.join(ROOT, '.cache', 'electron'),
  };
}

export const rel = (p) => path.relative(ROOT, p) || '.';

/** Безопасное удаление: только внутри проекта и не сам корень. */
export function safeRemove(target) {
  const abs = path.resolve(target);
  if (!abs.startsWith(ROOT + path.sep) || abs === ROOT) throw new BuildError(`Отказ удалять путь вне проекта: ${abs}`);
  fs.rmSync(abs, { recursive: true, force: true });
}

export function emptyDir(dir) {
  safeRemove(dir);
  fs.mkdirSync(dir, { recursive: true });
}

// ───────────────────────── Файлы ─────────────────────────
export function fmtSize(n) {
  if (n >= 1024 ** 3) return (n / 1024 ** 3).toFixed(2).replace('.', ',') + ' ГБ';
  if (n >= 1024 ** 2) return (n / 1024 ** 2).toFixed(1).replace('.', ',') + ' МБ';
  if (n >= 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' КБ';
  return n + ' Б';
}

export function dirSize(dir) {
  let total = 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    total += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return total;
}

export function sha256File(file) {
  const h = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.allocUnsafe(1 << 20);
  try {
    let n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n));
  } finally {
    fs.closeSync(fd);
  }
  return h.digest('hex');
}

export const mkTmp = (prefix) => fs.mkdtempSync(path.join(os.tmpdir(), prefix));

// ───────────────────────── Запуск команд ─────────────────────────
/** Синхронный запуск. При ненулевом коде — BuildError с хвостом вывода (если не allowFail). */
export function run(cmd, args = [], opts = {}) {
  const { cwd, env, input, allowFail = false, label } = opts;
  const r = spawnSync(cmd, args, {
    cwd,
    env: env || process.env,
    input,
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  if (r.error && !allowFail) throw new BuildError(`Не удалось запустить «${cmd}»: ${r.error.message}`);
  if (r.status !== 0 && !allowFail) {
    const tail = `${r.stdout || ''}\n${r.stderr || ''}`.trim().split('\n').slice(-25).join('\n');
    throw new BuildError(`Команда завершилась с ошибкой (код ${r.status ?? r.signal}): ${label || [cmd, ...args].join(' ')}\n${tail}`);
  }
  return { status: r.status, signal: r.signal, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error };
}

export const has = (cmd) => spawnSync('/usr/bin/which', [cmd], { encoding: 'utf8' }).status === 0 || fs.existsSync(cmd);

// ───────────────────────── Сборки Electron ─────────────────────────
export function electronZipPath(target) {
  return path.join(layout().zips, `electron-v${ELECTRON_VERSION}-${target}.zip`);
}

/** Возвращает путь к zip официальной сборки Electron; при отсутствии пытается скачать (GitHub → зеркало npmmirror). */
export function ensureElectronZip(target) {
  const file = electronZipPath(target);
  const name = path.basename(file);
  if (fs.existsSync(file) && fs.statSync(file).size > 10 * 1024 * 1024) return file;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  log.warn(`Нет файла ${rel(file)} — скачиваю…`);
  const urls = [
    `https://github.com/electron/electron/releases/download/v${ELECTRON_VERSION}/${name}`,
    `https://registry.npmmirror.com/-/binary/electron/v${ELECTRON_VERSION}/${name}`,
  ];
  for (const url of urls) {
    log.info(url);
    const r = spawnSync('curl', ['-L', '--fail', '--retry', '3', '--retry-delay', '2', '-C', '-', '-o', file, url], { stdio: 'inherit' });
    if (r.status === 0 && fs.existsSync(file) && fs.statSync(file).size > 10 * 1024 * 1024) return file;
  }
  throw new BuildError(
    `Не удалось получить ${name}.\nСкачайте вручную с https://github.com/electron/electron/releases/tag/v${ELECTRON_VERSION} и положите в ${rel(path.dirname(file))}/`,
  );
}

/** Распаковка zip. На macOS — ditto (сохраняет ссылки и права), в Windows — встроенный tar (bsdtar), иначе unzip. */
export function extractZip(zip, dest) {
  fs.mkdirSync(dest, { recursive: true });
  if (process.platform === 'darwin') run('/usr/bin/ditto', ['-x', '-k', zip, dest], { label: `ditto -x -k ${path.basename(zip)}` });
  else if (process.platform === 'win32') run('tar.exe', ['-xf', zip, '-C', dest], { label: `tar -xf ${path.basename(zip)}` });
  else run('unzip', ['-q', '-o', zip, '-d', dest], { label: `unzip ${path.basename(zip)}` });
}

// ───────────────────────── PNG (для проверок и ICO) ─────────────────────────
/** Мини-декодер PNG: 8 бит, RGB/RGBA/серый(+альфа)/палитра, без чересстрочности. */
export function decodePng(buf) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buf.subarray(0, 8).equals(sig)) throw new Error('Это не PNG');
  let pos = 8;
  let ihdr;
  let plte = null;
  let trns = null;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') ihdr = { w: data.readUInt32BE(0), h: data.readUInt32BE(4), depth: data[8], ctype: data[9], interlace: data[12] };
    else if (type === 'PLTE') plte = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    pos += 12 + len;
  }
  if (!ihdr) throw new Error('PNG без IHDR');
  if (ihdr.depth !== 8 || ihdr.interlace !== 0) throw new Error(`Не поддерживается PNG: глубина ${ihdr.depth}, чересстрочность ${ihdr.interlace}`);
  const chan = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ihdr.ctype];
  if (!chan) throw new Error(`Не поддерживается тип цвета PNG ${ihdr.ctype}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const { w, h } = ihdr;
  const stride = w * chan;
  const px = Buffer.alloc(h * stride);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = px.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= chan ? cur[x - chan] : 0;
      const b = prev[x];
      const c = x >= chan ? prev[x - chan] : 0;
      let v = line[x];
      if (ft === 1) v += a;
      else if (ft === 2) v += b;
      else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = v & 255;
    }
    prev = cur;
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let r;
    let g;
    let b;
    let a = 255;
    if (ihdr.ctype === 6) [r, g, b, a] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2], px[i * 4 + 3]];
    else if (ihdr.ctype === 2) [r, g, b] = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
    else if (ihdr.ctype === 0) r = g = b = px[i];
    else if (ihdr.ctype === 4) {
      r = g = b = px[i * 2];
      a = px[i * 2 + 1];
    } else {
      const idx = px[i];
      [r, g, b] = [plte[idx * 3], plte[idx * 3 + 1], plte[idx * 3 + 2]];
      if (trns && idx < trns.length) a = trns[idx];
    }
    rgba[i * 4] = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = a;
  }
  return { width: w, height: h, rgba };
}

/** Размеры PNG без полного декодирования. */
export function pngSize(buf) {
  if (buf.length < 24 || buf.toString('latin1', 1, 4) !== 'PNG') throw new Error('Это не PNG');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** «Не пустой ли снимок»: доля пикселей, отличных от самого частого цвета, и число различных цветов. */
export function imageStats(png) {
  const { width, height, rgba } = decodePng(png);
  const counts = new Map();
  const total = width * height;
  for (let i = 0; i < total; i++) {
    const key = (rgba[i * 4] << 16) | (rgba[i * 4 + 1] << 8) | rgba[i * 4 + 2];
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  let top = 0;
  for (const v of counts.values()) top = Math.max(top, v);
  return { width, height, colors: counts.size, otherShare: 1 - top / total };
}

// ───────────────────────── Запуск собранного приложения (проверка) ─────────────────────────
function descendants(rootPid) {
  const r = spawnSync('/bin/ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' });
  const kids = new Map();
  for (const line of (r.stdout || '').split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)/.exec(line);
    if (!m) continue;
    const [pid, ppid] = [Number(m[1]), Number(m[2])];
    if (!kids.has(ppid)) kids.set(ppid, []);
    kids.get(ppid).push(pid);
  }
  const out = [rootPid];
  for (let i = 0; i < out.length; i++) out.push(...(kids.get(out[i]) || []));
  return out;
}

/**
 * Запускает приложение в «тестовом режиме» (переменные VYKROYKA_SMOKE_*), ждёт завершения и убирает за собой процессы.
 * Следит за сетью: lsof по всему дереву процессов (macOS).
 * @returns {{code, signal, timedOut, stdout, stderr, net: string[], ms}}
 */
export async function runSmoke({ command, args = [], arch, env = {}, timeoutMs = 90000, watchNetwork = true, cwd }) {
  const base = { ...process.env };
  for (const k of ['ELECTRON_RUN_AS_NODE', '__CFBundleIdentifier', 'NODE_OPTIONS', 'ELECTRON_ENABLE_LOGGING']) delete base[k];
  const userData = env.VYKROYKA_USER_DATA || mkTmp('vykroyka-userdata-');
  const fullEnv = { ...base, VYKROYKA_USER_DATA: userData, ...env };
  const [cmd, cmdArgs] = arch ? ['/usr/bin/arch', [`-${arch}`, command, ...args]] : [command, args];
  const t0 = Date.now();
  const child = spawn(cmd, cmdArgs, { env: fullEnv, cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => (stdout += d));
  child.stderr.on('data', (d) => (stderr += d));
  const net = new Set();
  let timedOut = false;
  const killGroup = (sig = 'SIGKILL') => {
    try {
      process.kill(-child.pid, sig);
    } catch {
      /* уже завершён */
    }
  };
  const poll =
    watchNetwork && process.platform === 'darwin'
      ? setInterval(() => {
          if (!child.pid) return;
          const pids = descendants(child.pid);
          const r = spawnSync('/usr/sbin/lsof', ['-nP', '-i', '-a', '-p', pids.join(',')], { encoding: 'utf8' });
          for (const line of (r.stdout || '').split('\n').slice(1)) if (line.trim()) net.add(line.trim().replace(/\s+/g, ' '));
        }, 250)
      : null;
  const timer = setTimeout(() => {
    timedOut = true;
    killGroup();
  }, timeoutMs);
  const result = await new Promise((resolve) => {
    child.on('close', (code, signal) => resolve({ code, signal }));
    child.on('error', (e) => {
      stderr += String(e);
      resolve({ code: -1, signal: null });
    });
  });
  clearTimeout(timer);
  if (poll) clearInterval(poll);
  // Хелперы Electron должны завершиться сами; на всякий случай добиваем всю группу.
  await new Promise((r) => setTimeout(r, 400));
  killGroup();
  return { ...result, timedOut, stdout, stderr, net: [...net], ms: Date.now() - t0, userData };
}

/** Читает JSON-отчёт тестового режима (лежит рядом со снимком / файлом сохранения). */
export function readReport(file) {
  try {
    return JSON.parse(fs.readFileSync(file + '.json', 'utf8'));
  } catch {
    return null;
  }
}
