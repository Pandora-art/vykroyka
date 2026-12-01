// Текст КОНТУРАМИ букв (шрифт Roboto, данные — в font-data.js, см. tools/make-font.mjs).
// Благодаря этому SVG и PDF не зависят от шрифтов системы, а в PDF не нужно встраивать шрифт.
//
// Единицы — сантиметры, ось Y вниз (как во всём проекте): базовая линия текста — y = 0, буквы уходят в отрицательные y.
// «Контур» — плоский массив команд пути: ['M', x, y, 'L', x, y, 'Q', cx, cy, x, y, 'Z', …] (Q — квадратичная кривая).
//
//   textPaths(str, { size, bold, anchor: 'start'|'middle'|'end', angle, x, y }) → Контур[]
//   measureText(str, size, bold) → ширина строки в см
//   wrapText(str, size, bold, maxWidth) → строки
//   pathsToD(paths) → строка для атрибута d в SVG;   pathsBBox(paths) → { minX, minY, maxX, maxY }

import FONT from './font-data.js';

const GRID = FONT.grid;
const INDEX = new Map([...FONT.chars].map((c, i) => [c, i]));
const RAW = { regular: FONT.regular.split(','), bold: FONT.bold.split(',') };
const CACHE = { regular: new Map(), bold: new Map() };

/** Размеры шрифта в долях em (высота заглавных, строчных, верхний и нижний выносные элементы). */
export const FONT_METRICS = {
  ascent: FONT.ascent / GRID,
  descent: -FONT.descent / GRID,
  cap: FONT.cap / GRID,
  xHeight: FONT.xh / GRID,
};

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) B64_INDEX[B64.charCodeAt(i)] = i;

// Подмена нестандартных символов на имеющиеся в шрифте.
const ALIAS = { '\t': ' ', '\u2009': ' ', '\u200A': ' ', '\u2002': ' ', '\u2003': ' ', '\u202F': ' ', '\u2010': '-', '\u2011': '-', '\u2012': '\u2013', '\u2015': '\u2014', '\u00AD': '-', '\u00D7': '\u00D7', '*': '*' };

function glyphIndex(ch) {
  let i = INDEX.get(ch);
  if (i !== undefined) return i;
  const a = ALIAS[ch];
  if (a !== undefined) {
    i = INDEX.get(a);
    if (i !== undefined) return i;
  }
  return INDEX.get('?');
}

function readVlq(s, st) {
  let v = 0, shift = 0;
  for (;;) {
    const d = B64_INDEX[s.charCodeAt(st.p++)];
    v += (d & 31) * 2 ** shift;
    if (!(d & 32)) break;
    shift += 5;
  }
  return v;
}

// Разбор записи глифа → { adv (в em), contours: [Контур в em, ось Y вверх] }
function decode(weight, idx) {
  const cache = CACHE[weight];
  let g = cache.get(idx);
  if (g) return g;
  const s = RAW[weight][idx] || '';
  const st = { p: 0 };
  if (!s.length) {
    g = { adv: 0.5, contours: [] };
    cache.set(idx, g);
    return g;
  }
  const adv = readVlq(s, st) / GRID;
  const nc = readVlq(s, st);
  const contours = [];
  let px = 0, py = 0;
  for (let c = 0; c < nc; c++) {
    const n = readVlq(s, st);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = readVlq(s, st);
      const b = readVlq(s, st);
      const on = a & 1;
      const za = Math.floor(a / 2);
      px += za & 1 ? -(za + 1) / 2 : za / 2;
      py += b & 1 ? -(b + 1) / 2 : b / 2;
      pts.push({ x: px / GRID, y: py / GRID, on });
    }
    contours.push(contourToCmds(pts));
  }
  g = { adv, contours };
  cache.set(idx, g);
  return g;
}

// Контур TrueType (точки на кривой / вне кривой) → команды M L Q Z
function contourToCmds(pts) {
  const n = pts.length;
  const out = [];
  if (n < 2) return out;
  let startIdx = pts.findIndex((p) => p.on);
  let seq;
  if (startIdx >= 0) seq = pts.slice(startIdx).concat(pts.slice(0, startIdx));
  else {
    const a = pts[n - 1], b = pts[0];
    seq = [{ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: 1 }, ...pts];
  }
  const start = seq[0];
  out.push('M', start.x, start.y);
  let ctrl = null;
  for (let k = 1; k <= seq.length; k++) {
    const closing = k === seq.length;
    const p = closing ? start : seq[k];
    if (p.on) {
      if (ctrl) { out.push('Q', ctrl.x, ctrl.y, p.x, p.y); ctrl = null; } else if (!closing) out.push('L', p.x, p.y);
    } else {
      if (ctrl) out.push('Q', ctrl.x, ctrl.y, (ctrl.x + p.x) / 2, (ctrl.y + p.y) / 2);
      ctrl = p;
    }
  }
  out.push('Z');
  return out;
}

const norm = (str) => String(str ?? '').replace(/\r?\n/g, ' ');

/** Ширина строки в см при кегле size (см) — сумма ширин букв без кернинга. */
export function measureText(str, size = 1, bold = false) {
  const w = bold ? 'bold' : 'regular';
  let sum = 0;
  for (const ch of norm(str)) sum += decode(w, glyphIndex(ch)).adv;
  return sum * size;
}

const r3 = (v) => Math.round(v * 1000) / 1000;

/**
 * Контуры букв строки. Базовая линия — y; точка привязки (x, y) соответствует anchor:
 * 'start' — начало строки, 'middle' — середина, 'end' — конец. angle — поворот вокруг (x, y) в градусах (по часовой, Y вниз).
 */
export function textPaths(str, { size = 1, bold = false, anchor = 'start', angle = 0, x = 0, y = 0 } = {}) {
  const w = bold ? 'bold' : 'regular';
  const chars = [...norm(str)];
  const idxs = chars.map(glyphIndex);
  let total = 0;
  for (const i of idxs) total += decode(w, i).adv;
  let pen = anchor === 'middle' ? -total / 2 : anchor === 'end' ? -total : 0;
  const ca = Math.cos((angle * Math.PI) / 180), sa = Math.sin((angle * Math.PI) / 180);
  const out = [];
  for (const i of idxs) {
    const g = decode(w, i);
    for (const c of g.contours) {
      const cmds = new Array(c.length);
      for (let k = 0; k < c.length; ) {
        const op = c[k];
        cmds[k++] = op;
        const np = op === 'M' || op === 'L' ? 1 : op === 'Q' ? 2 : 0;
        for (let j = 0; j < np; j++) {
          const gx = (c[k] + pen) * size;
          const gy = -c[k + 1] * size;
          cmds[k++] = r3(x + gx * ca - gy * sa);
          cmds[k++] = r3(y + gx * sa + gy * ca);
        }
      }
      out.push(cmds);
    }
    pen += g.adv;
  }
  return out;
}

/** Разбиение текста на строки по словам так, чтобы каждая строка была не шире maxWidth (см). Длинные слова режутся. */
export function wrapText(str, size, bold, maxWidth) {
  const lines = [];
  for (const para of String(str ?? '').split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); continue; }
    let cur = '';
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word;
      if (!cur || measureText(test, size, bold) <= maxWidth) { cur = test; continue; }
      lines.push(cur);
      cur = word;
    }
    // слишком длинное слово — режем по буквам
    const pushLong = (s) => {
      while (measureText(s, size, bold) > maxWidth && s.length > 1) {
        let k = s.length - 1;
        while (k > 1 && measureText(s.slice(0, k), size, bold) > maxWidth) k--;
        lines.push(s.slice(0, k));
        s = s.slice(k);
      }
      return s;
    };
    if (measureText(cur, size, bold) > maxWidth) cur = pushLong(cur);
    lines.push(cur);
  }
  // длинные слова внутри уже собранных строк
  const res = [];
  for (const l of lines) {
    if (measureText(l, size, bold) <= maxWidth * 1.001 || !l.includes(' ')) res.push(l);
    else res.push(l);
  }
  return res;
}

/** Команды пути → строка для SVG (атрибут d). prec — знаков после запятой. */
export function pathsToD(paths, prec = 3) {
  const f = (v) => {
    const s = v.toFixed(prec);
    // убрать лишние нули: 1.500 → 1.5, 2.000 → 2
    return prec ? s.replace(/\.?0+$/, '') || '0' : s;
  };
  let d = '';
  for (const c of paths) {
    for (let k = 0; k < c.length; ) {
      const op = c[k++];
      if (op === 'Z') { d += 'Z'; continue; }
      const np = op === 'M' || op === 'L' ? 1 : op === 'Q' ? 2 : 3;
      d += op;
      for (let j = 0; j < np * 2; j++) d += (j ? ' ' : '') + f(c[k++]);
    }
  }
  return d;
}

/** Ограничивающий прямоугольник контуров (по опорным точкам, с запасом на кривые — для раскладки достаточно). */
export function pathsBBox(paths) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of paths) {
    for (let k = 0; k < c.length; ) {
      const op = c[k++];
      if (op === 'Z') continue;
      const n = (op === 'M' || op === 'L' ? 1 : op === 'Q' ? 2 : 3) * 2;
      for (let j = 0; j < n; j += 2) {
        const x = c[k + j], y = c[k + j + 1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      k += n;
    }
  }
  return { minX, minY, maxX, maxY };
}

/** Высота строки для кегля size (межстрочный интервал ≈ 1,25). */
export const lineHeight = (size, k = 1.25) => size * k;
