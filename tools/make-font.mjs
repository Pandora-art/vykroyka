// Генератор встроенного шрифта: node tools/make-font.mjs
//
// Берёт свободный шрифт Roboto (SIL Open Font License 1.1, см. assets/fonts/LICENSE-Roboto-OFL.txt)
// из файлов WOFF/TTF в assets/fonts/src/, вынимает нужные символы (латиница, кириллица, цифры, знаки)
// и записывает компактный src/output/font-data.js: контуры букв (квадратичные кривые TrueType) +
// ширины. Дальше текст в SVG/PDF рисуется КОНТУРАМИ — шрифты операционной системы не нужны.
//
// Свой разборщик (без зависимостей): WOFF1 (zlib) и обычный TTF; таблицы head, hhea, hmtx, maxp, loca, glyf, cmap, OS/2.
// Запуск без аргументов: используются файлы roboto-{latin,cyrillic,math,symbols}-{400,700}-normal.woff.
//   node tools/make-font.mjs [--grid=1024] [--src=папка] [--out=файл]

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => {
  const [k, v] = a.slice(2).split('=');
  return [k, v ?? true];
}));
const SRC = args.src ? path.resolve(args.src) : path.join(root, 'assets/fonts/src');
const OUT = args.out ? path.resolve(args.out) : path.join(root, 'src/output/font-data.js');
const GRID = Number(args.grid || 1024); // единиц на em в итоговых данных

// ───────────── какие символы нужны ─────────────
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)).join('');
const EXTRA = ' \u00D7\u00B0\u2116\u00B2\u00B3\u00BD\u00BC\u00BE\u2192\u2190\u2191\u2193\u2248\u00B1\u2014\u2013\u2212\u00AB\u00BB\u2026\u2018\u2019\u201C\u201D\u2022\u00B7\u2264\u2265\u00F7\u2032\u2033\u00A0\u25CF\u25CB';
const WANT = [...new Set([...range(0x20, 0x7e), ...range(0x410, 0x44f), '\u0401', '\u0451', '\u0406', '\u0456', '\u0407', '\u0457', '\u0404', '\u0454', '\u0490', '\u0491', ...EXTRA])].join('');

// ───────────── разбор шрифта ─────────────
function readTables(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const sig = dv.getUint32(0);
  const tables = {};
  if (sig === 0x774f4646) { // wOFF
    const n = dv.getUint16(12);
    for (let i = 0; i < n; i++) {
      const o = 44 + i * 20;
      const tag = String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
      const off = dv.getUint32(o + 4), comp = dv.getUint32(o + 8), orig = dv.getUint32(o + 12);
      let data = buf.subarray(off, off + comp);
      if (comp < orig) data = zlib.inflateSync(data);
      tables[tag] = new Uint8Array(data);
    }
  } else if (sig === 0x00010000 || sig === 0x74727565 || sig === 0x4f54544f) { // TTF / OTF
    if (sig === 0x4f54544f) throw new Error('OTF с CFF-контурами не поддержан — нужен TrueType (glyf)');
    const n = dv.getUint16(4);
    for (let i = 0; i < n; i++) {
      const o = 12 + i * 16;
      const tag = String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
      const off = dv.getUint32(o + 8), len = dv.getUint32(o + 12);
      tables[tag] = new Uint8Array(buf.subarray(off, off + len));
    }
  } else throw new Error('неизвестный формат шрифта');
  return tables;
}

function parseFont(buf) {
  const t = readTables(buf);
  const view = (tag) => {
    if (!t[tag]) throw new Error(`нет таблицы ${tag}`);
    return new DataView(t[tag].buffer, t[tag].byteOffset, t[tag].byteLength);
  };
  const head = view('head');
  const upm = head.getUint16(18);
  const locFmt = head.getInt16(50);
  const maxp = view('maxp');
  const numGlyphs = maxp.getUint16(4);
  const hhea = view('hhea');
  const ascent = hhea.getInt16(4), descent = hhea.getInt16(6);
  const numHM = hhea.getUint16(34);
  const hmtx = view('hmtx');
  const advance = (g) => hmtx.getUint16(Math.min(g, numHM - 1) * 4);
  const loca = view('loca');
  const locaAt = (i) => (locFmt === 0 ? loca.getUint16(i * 2) * 2 : loca.getUint32(i * 4));
  const glyf = view('glyf');
  let capHeight = 0, xHeight = 0;
  if (t['OS/2']) {
    const os2 = view('OS/2');
    if (os2.getUint16(0) >= 2 && t['OS/2'].length >= 90) { xHeight = os2.getInt16(86); capHeight = os2.getInt16(88); }
  }

  // cmap
  const cmap = view('cmap');
  const nsub = cmap.getUint16(2);
  const cm = new Map();
  const parseSub = (off) => {
    const fmt = cmap.getUint16(off);
    if (fmt === 4) {
      const segX2 = cmap.getUint16(off + 6);
      const seg = segX2 / 2;
      const endO = off + 14, startO = endO + segX2 + 2, deltaO = startO + segX2, rangeO = deltaO + segX2;
      for (let i = 0; i < seg; i++) {
        const end = cmap.getUint16(endO + i * 2), start = cmap.getUint16(startO + i * 2);
        const delta = cmap.getInt16(deltaO + i * 2), ro = cmap.getUint16(rangeO + i * 2);
        if (start === 0xffff) continue;
        for (let c = start; c <= end; c++) {
          let g;
          if (ro === 0) g = (c + delta) & 0xffff;
          else {
            const gi = cmap.getUint16(rangeO + i * 2 + ro + (c - start) * 2);
            g = gi === 0 ? 0 : (gi + delta) & 0xffff;
          }
          if (g && !cm.has(c)) cm.set(c, g);
        }
      }
    } else if (fmt === 12) {
      const ng = cmap.getUint32(off + 12);
      for (let i = 0; i < ng; i++) {
        const o = off + 16 + i * 12;
        const s = cmap.getUint32(o), e = cmap.getUint32(o + 4), g0 = cmap.getUint32(o + 8);
        for (let c = s; c <= e; c++) if (!cm.has(c)) cm.set(c, g0 + (c - s));
      }
    } else if (fmt === 6) {
      const first = cmap.getUint16(off + 6), cnt = cmap.getUint16(off + 8);
      for (let i = 0; i < cnt; i++) { const g = cmap.getUint16(off + 10 + i * 2); if (g) cm.set(first + i, g); }
    }
  };
  const subs = [];
  for (let i = 0; i < nsub; i++) subs.push({ pid: cmap.getUint16(4 + i * 8), eid: cmap.getUint16(6 + i * 8), off: cmap.getUint32(8 + i * 8) });
  subs.sort((a, b) => (b.pid === 3 && b.eid === 10) - (a.pid === 3 && a.eid === 10) || (b.pid === 3 && b.eid === 1) - (a.pid === 3 && a.eid === 1));
  for (const s of subs) { try { parseSub(s.off); } catch { /* пропустим */ } }

  // glyf
  function glyph(gid, depth = 0) {
    if (gid >= numGlyphs || depth > 6) return [];
    const a = locaAt(gid), b = locaAt(gid + 1);
    if (b <= a) return [];
    let p = a;
    const nc = glyf.getInt16(p);
    p += 10;
    if (nc >= 0) {
      const ends = [];
      for (let i = 0; i < nc; i++) { ends.push(glyf.getUint16(p)); p += 2; }
      const npts = nc ? ends[nc - 1] + 1 : 0;
      const il = glyf.getUint16(p);
      p += 2 + il;
      const flags = [];
      while (flags.length < npts) {
        const f = glyf.getUint8(p++);
        flags.push(f);
        if (f & 8) { let r = glyf.getUint8(p++); while (r--) flags.push(f); }
      }
      const xs = [], ys = [];
      let v = 0;
      for (let i = 0; i < npts; i++) {
        const f = flags[i];
        if (f & 2) { const d = glyf.getUint8(p++); v += f & 16 ? d : -d; } else if (!(f & 16)) { v += glyf.getInt16(p); p += 2; }
        xs.push(v);
      }
      v = 0;
      for (let i = 0; i < npts; i++) {
        const f = flags[i];
        if (f & 4) { const d = glyf.getUint8(p++); v += f & 32 ? d : -d; } else if (!(f & 32)) { v += glyf.getInt16(p); p += 2; }
        ys.push(v);
      }
      const contours = [];
      let s = 0;
      for (const e of ends) {
        const c = [];
        for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
        contours.push(c);
        s = e + 1;
      }
      return contours;
    }
    // составной глиф
    let out = [];
    for (;;) {
      const fl = glyf.getUint16(p), gi = glyf.getUint16(p + 2);
      p += 4;
      let dx, dy;
      if (fl & 1) { dx = glyf.getInt16(p); dy = glyf.getInt16(p + 2); p += 4; } else { dx = glyf.getInt8(p); dy = glyf.getInt8(p + 1); p += 2; }
      if (!(fl & 2)) { dx = 0; dy = 0; } // совмещение по точкам — не используется в Roboto
      let a = 1, b = 0, c = 0, d = 1;
      if (fl & 8) { a = d = glyf.getInt16(p) / 16384; p += 2; } else if (fl & 0x40) { a = glyf.getInt16(p) / 16384; d = glyf.getInt16(p + 2) / 16384; p += 4; } else if (fl & 0x80) {
        a = glyf.getInt16(p) / 16384; b = glyf.getInt16(p + 2) / 16384; c = glyf.getInt16(p + 4) / 16384; d = glyf.getInt16(p + 6) / 16384; p += 8;
      }
      const sub = glyph(gi, depth + 1).map((ct) => ct.map((q) => ({ x: a * q.x + c * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on })));
      out = out.concat(sub);
      if (!(fl & 0x20)) break;
    }
    return out;
  }

  return { upm, ascent, descent, capHeight, xHeight, cmap: cm, advance, glyph };
}

// ───────────── компактное кодирование ─────────────
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function vlq(n) { // n >= 0
  let s = '';
  do {
    let d = n & 31;
    n >>>= 5;
    if (n) d |= 32;
    s += B64[d];
  } while (n);
  return s;
}
const zig = (v) => (v < 0 ? -v * 2 - 1 : v * 2);

function encodeGlyph(adv, contours, k) {
  let s = vlq(Math.round(adv * k));
  s += vlq(contours.length);
  let px = 0, py = 0;
  for (const c of contours) {
    s += vlq(c.length);
    for (const q of c) {
      const x = Math.round(q.x * k), y = Math.round(q.y * k);
      s += vlq((zig(x - px) << 1) | (q.on ? 1 : 0)) + vlq(zig(y - py));
      px = x; py = y;
    }
  }
  return s;
}

// Стрелки ← → ↑ ↓ в Roboto (новая версия) отсутствуют — рисуем сами в стиле шрифта (в единицах grid, ось Y вверх).
function arrowGlyph(ch, stem, axis, cap) {
  const t = stem / 2;
  const poly = (pts) => [pts.map(([x, y]) => ({ x, y, on: true }))];
  if (ch === '\u2192' || ch === '\u2190') {
    const adv = 940, x0 = 90, x1 = 850, hl = 300, hw = 190;
    const right = ch === '\u2192';
    const sh = right
      ? [[x0, axis + t], [x1 - hl + 40, axis + t], [x1 - hl, axis + hw], [x1, axis], [x1 - hl, axis - hw], [x1 - hl + 40, axis - t], [x0, axis - t]]
      : [[x1, axis + t], [x0 + hl - 40, axis + t], [x0 + hl, axis + hw], [x0, axis], [x0 + hl, axis - hw], [x0 + hl - 40, axis - t], [x1, axis - t]];
    return { adv, contours: poly(right ? sh.reverse() : sh) };
  }
  const adv = 640, cx = 320, y0 = -30, y1 = cap + 10, hl = 300, hw = 190;
  const up = ch === '\u2191';
  const sh = up
    ? [[cx - t, y0], [cx - t, y1 - hl + 40], [cx - hw, y1 - hl], [cx, y1], [cx + hw, y1 - hl], [cx + t, y1 - hl + 40], [cx + t, y0]]
    : [[cx - t, y1], [cx - t, y0 + hl - 40], [cx - hw, y0 + hl], [cx, y0], [cx + hw, y0 + hl], [cx + t, y0 + hl - 40], [cx + t, y1]];
  return { adv, contours: poly(sh) };
}

// ───────────── сборка ─────────────
if (args.dump) { // отладка: какие символы есть в исходных файлах
  for (const f of fs.readdirSync(SRC).filter((x) => /\.(woff|ttf)$/.test(x)).sort()) {
    const font = parseFont(new Uint8Array(fs.readFileSync(path.join(SRC, f))));
    const cps = [...font.cmap.keys()].sort((a, b) => a - b);
    const runs = [];
    for (const c of cps) {
      const last = runs[runs.length - 1];
      if (last && c === last[1] + 1) last[1] = c; else runs.push([c, c]);
    }
    console.log(`${f}: upm ${font.upm}, символов ${cps.length}: ${runs.map(([a, b]) => (a === b ? a.toString(16) : `${a.toString(16)}-${b.toString(16)}`)).join(' ')}`);
  }
  process.exit(0);
}

const WEIGHTS = { regular: '400', bold: '700' };
const SUBSETS = ['latin', 'cyrillic', 'math', 'symbols'];

const chars = [...WANT];
const result = { grid: GRID, chars: WANT };
let meta = null;
for (const [name, w] of Object.entries(WEIGHTS)) {
  const fonts = SUBSETS.map((s) => {
    const f = path.join(SRC, `roboto-${s}-${w}-normal.woff`);
    return fs.existsSync(f) ? { s, font: parseFont(new Uint8Array(fs.readFileSync(f))) } : null;
  }).filter(Boolean);
  if (!fonts.length) throw new Error(`нет исходных файлов шрифта для веса ${w} в ${SRC}`);
  const upm = fonts[0].font.upm;
  const k = GRID / upm;
  const rec = [];
  const missing = [];
  for (const ch of chars) {
    const cp = ch.codePointAt(0);
    let found = null;
    // пробел и неразрывный пробел
    for (const { font } of fonts) {
      const g = font.cmap.get(cp === 0xa0 ? 0x20 : cp);
      if (g) { found = { font, g }; break; }
    }
    if (!found && '\u2190\u2191\u2192\u2193'.includes(ch)) {
      const f0 = fonts[0].font;
      const I = f0.glyph(f0.cmap.get(0x49)).flat(); // стойка буквы I → толщина штриха
      const stem = (Math.max(...I.map((q) => q.x)) - Math.min(...I.map((q) => q.x))) * k;
      const minus = f0.glyph(f0.cmap.get(0x2212) || f0.cmap.get(0x2d)).flat();
      const axis = ((Math.max(...minus.map((q) => q.y)) + Math.min(...minus.map((q) => q.y))) / 2) * k;
      const Hh = f0.glyph(f0.cmap.get(0x48)).flat();
      const g = arrowGlyph(ch, Math.min(stem, 0.17 * GRID) * 0.62, axis, Math.max(...Hh.map((q) => q.y)) * k);
      rec.push(encodeGlyph(g.adv, g.contours, 1));
      continue;
    }
    if (!found) { missing.push(ch); rec.push(''); continue; }
    const { font, g } = found;
    rec.push(encodeGlyph(font.advance(g) * (upm / font.upm), font.glyph(g).map((c) => c.map((q) => ({ ...q, x: q.x * upm / font.upm, y: q.y * upm / font.upm }))), k));
  }
  result[name] = rec.join(',');
  if (name === 'regular') {
    const f0 = fonts[0].font;
    const H = f0.glyph(f0.cmap.get(0x48)).flat();
    const x = f0.glyph(f0.cmap.get(0x78)).flat();
    meta = {
      ascent: Math.round(f0.ascent * k), descent: Math.round(f0.descent * k),
      cap: Math.round((f0.capHeight || Math.max(...H.map((q) => q.y))) * k),
      xh: Math.round((f0.xHeight || Math.max(...x.map((q) => q.y))) * k),
    };
  }
  if (missing.length) console.log(`⚠ вес ${w}: нет символов: ${missing.map((c) => `${c} U+${c.codePointAt(0).toString(16).toUpperCase()}`).join(', ')}`);
}
Object.assign(result, meta);

const header = `// АВТОГЕНЕРАЦИЯ: node tools/make-font.mjs — не редактируйте вручную.
// Шрифт Roboto (c) The Roboto Project Authors, лицензия SIL Open Font License 1.1 (assets/fonts/LICENSE-Roboto-OFL.txt).
// Формат: grid — единиц на em; chars — список символов; regular/bold — записи глифов через запятую в порядке chars.
// Запись глифа: числа в 5-битном VLQ (base64): ширина, число контуров, затем для каждого контура число точек и точки
// (dx<<1|на_кривой, dy в zigzag-коде, относительно предыдущей точки). Контуры — квадратичные кривые TrueType (ось Y вверх).
`;
const body = `export default ${JSON.stringify(result)};\n`;
fs.writeFileSync(OUT, header + body);
const kb = (fs.statSync(OUT).size / 1024).toFixed(1);
console.log(`font-data.js: ${kb} КБ, символов: ${chars.length}, grid ${GRID}, ascent ${result.ascent}, descent ${result.descent}, cap ${result.cap}, xh ${result.xh}`);
