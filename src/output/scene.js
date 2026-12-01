// Сцена выкройки: раскладка деталей + все примитивы рисования (в сантиметрах, ось Y вниз).
// Сцену рисуют svg.js (экран / файл .svg) и pdf.js (печать). Текст — уже контурами (заливка) из font.js.
//
//   buildScene(result, { withSA = true, layout = { mode:'roll', width:90 }, header = true, schematic = true })
//     → { width, height, mode, cols, pieces: [{ id, name, x, y, w, h, rot, schematic, outline }], prims: [Prim], warnings }
//
//   Prim = { d: [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y], ['Z']], stroke, fill, w, dash, cap, join,
//            role, pid }     // role — вид линии (для раскраски на экране), pid — id детали (для подсветки)
//   role: cut | stitch | fold | grain | dart | guide | notch | dot | dim | label | hdr
//
//   pieces[i]: прямоугольник детали по линии кроя (x, y, w, h — в раскладке, после поворота), rot — повёрнута на 90°
//   по часовой, outline — контур кроя [[x,y],…] в координатах раскладки, schematic — деталь нарисована схемой
//   (прямоугольник с размерами в уменьшенном виде; см. SCHEMATIC_MAX).

import { cutOutline } from './allowance.js';
import { textPaths, measureText, wrapText, FONT_METRICS } from './font.js';
import { layoutBoxes, normalizeLayout } from './layout.js';
import { makeField, newObstacles, addSeg, addPoly, addBox, findSpot, findGrain } from './place.js';
import { MEASURES, AUDIENCES } from '../measures/catalog.js';

export const W_CUT = 0.02; // линия кроя, см
export const W_STITCH = 0.012; // линия шва
export const W_THIN = 0.012;
export const SCHEMATIC_MAX = 14; // длинная сторона схемы прямоугольной детали, см
export const NOTCH_LEN = 0.4;
export const ROLE_COLORS = {
  cut: '#1f1f1f', stitch: '#666666', fold: '#1f1f1f', grain: '#2a7a4b', dart: '#b3261e', guide: '#555555',
  notch: '#1f1f1f', dot: '#1f1f1f', dim: '#555555', label: '#333333', hdr: '#333333',
};

const CAP = FONT_METRICS.cap;
const KAPPA = 0.5523;
const BLACK = '#000';
const r3 = (v) => Math.round(v * 1000) / 1000;
const rad = (a) => (a * Math.PI) / 180;
const hyp = Math.hypot;

/** Число по-русски: fmt(52.34) → «52,3»; trim — без лишних нулей (92 → «92»). */
export function fmt(n, dec = 1, trim = false) {
  let s = (Math.round(n * 10 ** dec) / 10 ** dec).toFixed(dec);
  if (trim && s.includes('.')) s = s.replace(/\.?0+$/, '');
  return s.replace('.', ',');
}
const fmtTrim = (n) => fmt(n, 1, true);

// ───────────── примитивы ─────────────

function prim(role, d, o = {}) {
  return { role, d, stroke: o.stroke ?? null, fill: o.fill ?? null, w: o.w ?? 0, dash: o.dash ?? null, cap: o.cap || 'butt', join: o.join || 'round' };
}

function pathOf(pts, closed) {
  const d = [];
  for (let i = 0; i < pts.length; i++) d.push([i ? 'L' : 'M', r3(pts[i].x), r3(pts[i].y)]);
  if (closed) d.push(['Z']);
  return d;
}

const strokePrim = (role, pts, w, o = {}) => prim(role, pathOf(pts, !!o.closed), { stroke: BLACK, w, ...o });

function circleD(cx, cy, r) {
  const k = r * KAPPA;
  return [
    ['M', r3(cx + r), r3(cy)],
    ['C', r3(cx + r), r3(cy + k), r3(cx + k), r3(cy + r), r3(cx), r3(cy + r)],
    ['C', r3(cx - k), r3(cy + r), r3(cx - r), r3(cy + k), r3(cx - r), r3(cy)],
    ['C', r3(cx - r), r3(cy - k), r3(cx - k), r3(cy - r), r3(cx), r3(cy - r)],
    ['C', r3(cx + k), r3(cy - r), r3(cx + r), r3(cy - k), r3(cx + r), r3(cy)],
    ['Z'],
  ];
}

/** Контуры шрифта (M L Q Z плоским массивом) → команды Scene (Q → C). */
function glyphsToD(paths) {
  const d = [];
  for (const c of paths) {
    let cx = 0, cy = 0;
    for (let k = 0; k < c.length;) {
      const op = c[k++];
      if (op === 'M' || op === 'L') { cx = c[k++]; cy = c[k++]; d.push([op, cx, cy]); }
      else if (op === 'Q') {
        const qx = c[k++], qy = c[k++], x = c[k++], y = c[k++];
        d.push(['C', r3(cx + (2 / 3) * (qx - cx)), r3(cy + (2 / 3) * (qy - cy)), r3(x + (2 / 3) * (qx - x)), r3(y + (2 / 3) * (qy - y)), x, y]);
        cx = x; cy = y;
      } else if (op === 'C') {
        d.push(['C', c[k], c[k + 1], c[k + 2], c[k + 3], c[k + 4], c[k + 5]]);
        cx = c[k + 4]; cy = c[k + 5]; k += 6;
      } else if (op === 'Z') d.push(['Z']);
    }
  }
  return d;
}

/** Строка контурами; (x, y) — точка на базовой линии (anchor: start | middle | end), angle — поворот по часовой, градусы. */
function textPrim(role, str, { size, bold = false, anchor = 'start', angle = 0, x = 0, y = 0 }) {
  return prim(role, glyphsToD(textPaths(str, { size, bold, anchor, angle, x, y })), { fill: BLACK });
}

/** Строка, центрированная по (cx, cy) — и вдоль строки, и поперёк (по высоте заглавных). */
function centerText(role, str, cx, cy, size, { bold = false, angle = 0, anchor = 'middle' } = {}) {
  const a = rad(angle), ux = Math.cos(a), uy = Math.sin(a);
  // «вверх» текста — перпендикуляр (uy, −ux); базовая линия ниже центра букв на половину высоты заглавных
  const half = (CAP * size) / 2;
  return textPrim(role, str, { size, bold, anchor, angle, x: cx - uy * half, y: cy + ux * half });
}

/** Ограничивающий прямоугольник строки (с поворотом) — для списка препятствий. */
function textBox(str, size, bold, cx, cy, angle) {
  const w = measureText(str, size, bold), h = CAP * size;
  const a = rad(angle), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const bw = w * c + h * s, bh = w * s + h * c;
  return [cx - bw / 2, cy - bh / 2, cx + bw / 2, cy + bh / 2];
}

/** Наконечник стрелки: остриё tip, направление «вперёд» (ux, uy), длина len, полуширина hw. */
function arrowHead(role, tip, ux, uy, len = 0.55, hw = 0.17) {
  const bx = tip.x - ux * len, by = tip.y - uy * len;
  return prim(role, pathOf([tip, { x: bx - uy * hw, y: by + ux * hw }, { x: bx + uy * hw, y: by - ux * hw }], true), { fill: BLACK });
}

/** Линия с наконечниками (both | end | start); возвращает массив примитивов. */
function arrowLine(role, a, b, { w = W_THIN, both = true, end = true, len = 0.55, hw = 0.17 } = {}) {
  const L = hyp(b.x - a.x, b.y - a.y);
  if (L < 1e-6) return [];
  const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
  const hl = Math.min(len, L * 0.4);
  const s = both ? { x: a.x + ux * hl * 0.8, y: a.y + uy * hl * 0.8 } : a;
  const e = end ? { x: b.x - ux * hl * 0.8, y: b.y - uy * hl * 0.8 } : b;
  const out = [strokePrim(role, [s, e], w)];
  if (both) out.push(arrowHead(role, a, -ux, -uy, hl, hw * (hl / len)));
  if (end) out.push(arrowHead(role, b, ux, uy, hl, hw * (hl / len)));
  return out;
}

/** Разбиение ломаной на «штрихи» по шаблону [штрих, пробел, штрих, пробел…]. */
function dashSplit(pts, pattern) {
  const out = [];
  let cur = null, pi = 0, left = pattern[0];
  const on = () => pi % 2 === 0;
  for (let i = 1; i < pts.length; i++) {
    let ax = pts[i - 1].x, ay = pts[i - 1].y;
    const bx = pts[i].x, by = pts[i].y;
    let L = hyp(bx - ax, by - ay);
    if (L < 1e-9) continue;
    const ux = (bx - ax) / L, uy = (by - ay) / L;
    if (on() && !cur) cur = [{ x: ax, y: ay }];
    while (L > left) {
      ax += ux * left; ay += uy * left; L -= left;
      if (on() && cur) { cur.push({ x: ax, y: ay }); out.push(cur); cur = null; }
      pi++; left = pattern[pi % pattern.length];
      if (on()) cur = [{ x: ax, y: ay }];
    }
    left -= L;
    if (on() && cur) cur.push({ x: bx, y: by });
  }
  if (cur && cur.length > 1) out.push(cur);
  return out;
}

// ───────────── деталь: пометки ─────────────

function inPoly(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function bboxOf(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Подряд идущие рёбра-сгибы → список ломаных (по готовой линии шва). */
function foldRuns(edges) {
  const n = edges.length;
  const b = edges.findIndex((e) => e.kind !== 'fold');
  if (!n || b < 0) return [];
  const runs = [];
  let cur = null;
  for (let t = 1; t <= n; t++) {
    const e = edges[(b + t) % n];
    if (e.kind === 'fold') (cur ||= []).push(...e.pts);
    else if (cur) { runs.push(cur); cur = null; }
  }
  return runs;
}

/** Угол текста вдоль направления (ux, uy), чтобы читался слева направо / снизу вверх. */
function readableAngle(ux, uy) {
  let a = (Math.atan2(uy, ux) * 180) / Math.PI;
  if (a > 90.0001) a -= 180;
  else if (a <= -90.0001) a += 180;
  return a;
}

/**
 * Пометки детали (всё в «пересчитанных» координатах: S — отображение точки). Заполняет ctx: prims, obs.
 * ctx = { pc, S, k, prims, obs, stitch, withSA }
 */
function addMarks(ctx) {
  const { pc, S, prims, obs, stitch } = ctx;
  // — сгиб
  for (const run of foldRuns(pc.edges)) {
    const A = S(run[0]), B = S(run[run.length - 1]);
    const L = hyp(B.x - A.x, B.y - A.y);
    if (L < 2) continue;
    const ux = (B.x - A.x) / L, uy = (B.y - A.y) / L;
    const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    let nx = -uy, ny = ux;
    if (!inPoly({ x: mid.x + nx * 0.8, y: mid.y + ny * 0.8 }, stitch) && inPoly({ x: mid.x - nx * 0.8, y: mid.y - ny * 0.8 }, stitch)) { nx = -nx; ny = -ny; }
    const d = 0.7, e = Math.min(1, L * 0.12);
    const a = { x: A.x + ux * e + nx * d, y: A.y + uy * e + ny * d };
    const b = { x: B.x - ux * e + nx * d, y: B.y - uy * e + ny * d };
    prims.push(...arrowLine('fold', a, b, { w: W_THIN, both: true, end: true, len: 0.5, hw: 0.15 }));
    addSeg(obs, a, b);
    const word = 'СГИБ', sz = 0.4;
    if (L > measureText(word, sz, true) + 2.5) {
      const c = { x: mid.x + nx * (d + 0.42), y: mid.y + ny * (d + 0.42) };
      const ang = readableAngle(ux, uy);
      prims.push(centerText('fold', word, c.x, c.y, sz, { bold: true, angle: ang }));
      addBox(obs, ...textBox(word, sz, true, c.x, c.y, ang));
    }
  }
  // — нить, заданная деталью
  if (pc.grainLine) {
    const a = S(pc.grainLine.a), b = S(pc.grainLine.b);
    addGrain(ctx, a, b);
  }
  // — вспомогательные линии, вытачки
  for (const g of pc.guides || []) {
    const pts = g.pts.map(S);
    if (pts.length < 2) continue;
    if (g.style === 'dart') {
      prims.push(strokePrim('dart', pts, 0.016, { join: 'round' }));
      const apex = pts[1] || pts[0];
      prims.push(prim('dart', circleD(apex.x, apex.y, 0.1), { fill: BLACK }));
      addPoly(obs, pts);
      addBox(obs, apex.x - 0.3, apex.y - 0.3, apex.x + 0.3, apex.y + 0.3);
      continue;
    }
    let line = pts;
    const arrow = g.arrow || 'none';
    const both = arrow === 'both', endA = arrow === 'both' || arrow === 'end';
    if (endA && pts.length >= 2) {
      // линию укорачиваем на длину наконечников (кроме случая, когда ломаная слишком короткая)
      line = pts.slice();
    }
    const st = g.style || 'dash';
    if (st === 'dashdot') {
      for (const seg of dashSplit(line, [0.5, 0.22, 0.04, 0.22])) prims.push(strokePrim('guide', seg, 0.016));
    } else {
      const o = { w: 0.016, stroke: BLACK };
      if (st === 'dash') o.dash = [0.4, 0.22];
      else if (st === 'dot') { o.dash = [0.012, 0.17]; o.cap = 'round'; o.w = 0.035; }
      prims.push(strokePrim('guide', line, o.w, o));
    }
    if (endA) {
      const n = pts.length;
      const q = pts[n - 1], q0 = pts[n - 2];
      const l1 = hyp(q.x - q0.x, q.y - q0.y) || 1;
      prims.push(arrowHead('guide', q, (q.x - q0.x) / l1, (q.y - q0.y) / l1, 0.45, 0.14));
      if (both) {
        const p0 = pts[0], p1 = pts[1];
        const l2 = hyp(p0.x - p1.x, p0.y - p1.y) || 1;
        prims.push(arrowHead('guide', p0, (p0.x - p1.x) / l2, (p0.y - p1.y) / l2, 0.45, 0.14));
      }
    }
    addPoly(obs, pts);
    if (g.label) {
      // подпись — у середины линии, рядом (над ней)
      const L = polyLen(pts);
      const m = pointAtLength(pts, L / 2);
      const sz = 0.35;
      const ang = readableAngle(m.ux, m.uy);
      const a = rad(ang);
      const c = { x: m.x + Math.sin(a) * 0.4, y: m.y - Math.cos(a) * 0.4 };
      prims.push(centerText('label', g.label, c.x, c.y, sz, { angle: ang }));
      addBox(obs, ...textBox(g.label, sz, false, c.x, c.y, ang));
    }
  }
  // — точки, кнопки, отверстия
  for (const dt of pc.dots || []) {
    const p = S(dt.p);
    const r = Math.max(0.06, dt.r ?? 0.15);
    const kind = dt.kind || 'dot';
    if (kind === 'cross') {
      const c = Math.max(0.2, r * 1.6);
      prims.push(strokePrim('dot', [{ x: p.x - c, y: p.y }, { x: p.x + c, y: p.y }], 0.02));
      prims.push(strokePrim('dot', [{ x: p.x, y: p.y - c }, { x: p.x, y: p.y + c }], 0.02));
    } else if (kind === 'button') {
      prims.push(prim('dot', circleD(p.x, p.y, r), { stroke: BLACK, w: 0.02 }));
      const c = r * 0.55;
      prims.push(strokePrim('dot', [{ x: p.x - c, y: p.y }, { x: p.x + c, y: p.y }], 0.016));
      prims.push(strokePrim('dot', [{ x: p.x, y: p.y - c }, { x: p.x, y: p.y + c }], 0.016));
    } else if (kind === 'hole') {
      prims.push(prim('dot', circleD(p.x, p.y, Math.max(r, 0.12)), { stroke: BLACK, w: 0.02 }));
      prims.push(prim('dot', circleD(p.x, p.y, 0.03), { fill: BLACK }));
    } else prims.push(prim('dot', circleD(p.x, p.y, r), { fill: BLACK }));
    const rr = Math.max(r, 0.25);
    addBox(obs, p.x - rr, p.y - rr, p.x + rr, p.y + rr);
    if (dt.label) {
      const sz = 0.32;
      const cx = p.x + rr + 0.15 + measureText(dt.label, sz) / 2;
      prims.push(centerText('label', dt.label, cx, p.y, sz));
      addBox(obs, ...textBox(dt.label, sz, false, cx, p.y, 0));
    }
  }
  // — надписи детали
  for (const t of pc.texts || []) {
    const p = S(t.p);
    const sz = t.size || 0.45;
    prims.push(centerText('label', t.text, p.x, p.y, sz, { angle: t.angle || 0, anchor: t.anchor || 'middle' }));
    const w = measureText(t.text, sz);
    const sh = t.anchor === 'start' ? w / 2 : t.anchor === 'end' ? -w / 2 : 0;
    const a = rad(t.angle || 0);
    addBox(obs, ...textBox(t.text, sz, false, p.x + Math.cos(a) * sh, p.y + Math.sin(a) * sh, t.angle || 0));
  }
}

function polyLen(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += hyp(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return l;
}

/** Точка на расстоянии d от начала ломаной + единичная касательная. */
function pointAtLength(pts, d) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = hyp(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (acc + L >= d || i === pts.length - 1) {
      const t = L > 0 ? Math.max(0, Math.min(1, (d - acc) / L)) : 0;
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t, ux: L > 0 ? (pts[i].x - pts[i - 1].x) / L : 1, uy: L > 0 ? (pts[i].y - pts[i - 1].y) / L : 0 };
    }
    acc += L;
  }
  return { x: pts[0].x, y: pts[0].y, ux: 1, uy: 0 };
}

/** Нить: стрелка с двух сторон + подпись «нить» сбоку. */
function addGrain(ctx, a, b, word = true) {
  const { prims, obs } = ctx;
  const L = hyp(b.x - a.x, b.y - a.y);
  if (L < 1.5) return;
  prims.push(...arrowLine('grain', a, b, { w: 0.016, both: true, end: true, len: 0.6, hw: 0.18 }));
  addSeg(obs, a, b);
  const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L;
  const sz = 0.36, text = 'нить';
  if (word && L >= measureText(text, sz) + 2.2) {
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const ang = readableAngle(ux, uy);
    const aa = rad(ang);
    const c = { x: mid.x + Math.sin(aa) * 0.38, y: mid.y - Math.cos(aa) * 0.38 };
    prims.push(centerText('grain', text, c.x, c.y, sz, { angle: ang }));
    addBox(obs, ...textBox(text, sz, false, c.x, c.y, ang));
  }
}

// ───────────── подпись детали ─────────────

/** Строки подписи при масштабе кегля s; maxW — предельная ширина строки. → { lines, W, H } (H — высота блока). */
function labelBlock(pc, dims, s, maxW) {
  const lines = [];
  const nameSz = 0.7 * s;
  for (const t of wrapText(pc.name || pc.id, nameSz, true, maxW)) lines.push({ t, size: nameSz, bold: true });
  pc.cutLines().forEach((t, i) => lines.push({ t, size: 0.42 * s, gap: i === 0 ? 0.1 * s : 0 }));
  lines.push({ t: dims, size: 0.4 * s });
  if (pc.note) for (const t of wrapText(pc.note, 0.38 * s, false, maxW)) lines.push({ t, size: 0.38 * s });
  let y = 0, W = 0;
  for (const l of lines) {
    y += l.gap || 0;
    const hb = l.size * 1.32;
    l.cy = y + hb / 2;
    y += hb;
    W = Math.max(W, measureText(l.t, l.size, l.bold));
  }
  return { lines, W, H: y };
}

/** Рисует блок подписи с центром C; theta — 0 (горизонтально) или 270 (снизу вверх). */
function drawBlock(prims, blk, C, theta) {
  const a = rad(theta), vx = -Math.sin(a), vy = Math.cos(a);
  for (const l of blk.lines) {
    const off = l.cy - blk.H / 2;
    prims.push(centerText('label', l.t, C.x + vx * off, C.y + vy * off, l.size, { bold: !!l.bold, angle: theta }));
  }
}

/** Подпись внутри детали: подбираем кегль и ориентацию. Возвращает { C, theta, blk } или null. */
function placeInside(ctx, field, dims) {
  const bb = field.bbox;
  const tall = bb.h > 1.8 * bb.w;
  const tries = [[0.3, [1, 0.9, 0.8, 0.7, 0.6, 0.5]], [0.15, [0.5, 0.42, 0.35]]];
  for (const [margin, scales] of tries) {
    for (const s of scales) {
      for (const theta of tall ? [270, 0] : [0, 270]) {
        const maxW = Math.max(6, Math.min(18, (theta ? bb.h : bb.w) * 0.92));
        const blk = labelBlock(ctx.pc, dims, s, maxW);
        const rw = theta ? blk.H : blk.W, rh = theta ? blk.W : blk.H;
        if (rw > bb.w || rh > bb.h) continue;
        const sp = findSpot(field, ctx.obs, rw, rh, margin);
        if (sp) return { C: sp, theta, blk };
      }
    }
  }
  return null;
}

// ───────────── сборка детали ─────────────

function primsBox(prims) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of prims) {
    for (const c of p.d) {
      for (let i = 1; i < c.length; i += 2) {
        const x = c[i], y = c[i + 1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const lw = 0.02;
  return { minX: minX - lw, minY: minY - lw, maxX: maxX + lw, maxY: maxY + lw };
}

/**
 * Все примитивы одной детали в её собственных координатах (умноженных на k для схем).
 * → { prims, ink, cutBox, outline, warnings, schematic }
 */
function buildPiece(pc, { withSA = true, schematic = false } = {}) {
  const warnings = [];
  let co = null;
  try { co = cutOutline(pc, { enabled: withSA }); } catch (e) { warnings.push(`«${pc.name}»: ${e.message}`); }
  if (!co || !co.stitch || co.stitch.length < 3) {
    const out = pc.outline();
    co = { stitch: out, cut: out.map((p) => ({ x: p.x, y: p.y })), notches: [], warnings: [] };
  }
  warnings.push(...(co.warnings || []));
  const cb0 = bboxOf(co.cut), sb0 = bboxOf(co.stitch);
  const real = { cutW: cb0.w, cutH: cb0.h, stW: sb0.w, stH: sb0.h };
  const long = Math.max(cb0.w, cb0.h);
  const k = schematic && long > 0 ? Math.min(1, SCHEMATIC_MAX / long) : 1;
  const S = k === 1 ? (p) => ({ x: p.x, y: p.y }) : (p) => ({ x: p.x * k, y: p.y * k });
  const stitch = co.stitch.map(S), cut = co.cut.map(S);
  const ctx = { pc, S, k, prims: [], obs: newObstacles(), stitch, cut, withSA };
  const { prims, obs } = ctx;
  prims.push(strokePrim('cut', cut, W_CUT, { closed: true }));
  if (withSA) prims.push(strokePrim('stitch', stitch, W_STITCH, { closed: true, dash: [0.3, 0.2] }));
  for (const nt of co.notches || []) {
    const c = S(nt.c || nt.p);
    const a = rad(nt.dir), dx = Math.cos(a), dy = Math.sin(a);
    const tx = nt.tx ?? -dy, ty = nt.ty ?? dx;
    const n = Math.max(1, nt.n || 1);
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 0.3;
      const p0 = { x: c.x + tx * off, y: c.y + ty * off };
      prims.push(strokePrim('notch', [p0, { x: p0.x + dx * NOTCH_LEN, y: p0.y + dy * NOTCH_LEN }], W_CUT));
    }
  }
  addMarks(ctx);
  const cutBox = bboxOf(cut);
  const field = makeField(stitch.length >= 3 ? stitch : cut, bboxCentroid(stitch));
  if (schematic) addSchematic(ctx, real, cutBox, field, k);
  else {
    const dims = `${fmt(cutBox.w)} × ${fmt(cutBox.h)} см`;
    const spot = placeInside(ctx, field, dims);
    if (spot) {
      drawBlock(prims, spot.blk, spot.C, spot.theta);
      const rw = spot.theta ? spot.blk.H : spot.blk.W, rh = spot.theta ? spot.blk.W : spot.blk.H;
      addBox(obs, spot.C.x - rw / 2, spot.C.y - rh / 2, spot.C.x + rw / 2, spot.C.y + rh / 2);
    } else {
      // не влезает — над деталью
      const blk = labelBlock(pc, dims, 0.8, 16);
      drawBlock(prims, blk, { x: (cutBox.minX + cutBox.maxX) / 2, y: cutBox.minY - NOTCH_LEN - 0.5 - blk.H / 2 }, 0);
    }
    if (!pc.grainLine) addAutoGrain(ctx, field, cutBox);
  }
  return { prims, ink: primsBox(prims), cutBox, outline: cut, warnings, schematic, k, real };
}

function bboxCentroid(pts) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    const f = p.x * q.y - q.x * p.y;
    a += f; cx += (p.x + q.x) * f; cy += (p.y + q.y) * f;
  }
  if (Math.abs(a) < 1e-9) return null;
  return { x: cx / (3 * a), y: cy / (3 * a) };
}

/** Нить по умолчанию: стрелка вдоль высоты (≈ 60 %), у узких длинных полос — вдоль длинной стороны. */
function addAutoGrain(ctx, field, cutBox) {
  const bb = field.bbox;
  const horiz = bb.w >= 3 * bb.h;
  const target = 0.6 * (horiz ? bb.w : bb.h);
  let g = findGrain(field, ctx.obs, target, 2.5, null, horiz);
  if (!g) g = findGrain(field, ctx.obs, target, 1.4, null, horiz);
  if (!g) return;
  if (horiz) addGrain(ctx, { x: g.x1, y: g.y }, { x: g.x2, y: g.y });
  else addGrain(ctx, { x: g.x, y: g.y1 }, { x: g.x, y: g.y2 });
}

// ───────────── прямоугольная деталь схемой ─────────────

/** Размерные линии + подпись «прямоугольник W × H см (с припусками …)» для piece.schematic. */
function addSchematic(ctx, real, b, field, k) {
  const { pc, prims, withSA } = ctx;
  const thin = Math.min(b.w, b.h) < 1.3;
  // нить — вдоль длинной стороны, если деталь её не задаёт
  if (!pc.grainLine) {
    const horiz = b.w >= b.h;
    const L = 0.6 * (horiz ? b.w : b.h);
    if (L >= 2.2) {
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
      if (horiz) addGrain(ctx, { x: cx - L / 2, y: cy }, { x: cx + L / 2, y: cy }, !thin);
      else addGrain(ctx, { x: cx, y: cy - L / 2 }, { x: cx, y: cy + L / 2 }, !thin);
    }
  }
  const lab = (v) => `${fmt(v)} см`;
  const asz = { w: W_THIN, both: true, end: true, len: 0.45, hw: 0.13 };
  // ширина — над рисунком
  const yd = b.minY - NOTCH_LEN - 0.9;
  prims.push(strokePrim('dim', [{ x: b.minX, y: b.minY - 0.15 }, { x: b.minX, y: yd - 0.3 }], W_THIN));
  prims.push(strokePrim('dim', [{ x: b.maxX, y: b.minY - 0.15 }, { x: b.maxX, y: yd - 0.3 }], W_THIN));
  prims.push(...arrowLine('dim', { x: b.minX, y: yd }, { x: b.maxX, y: yd }, asz));
  prims.push(centerText('dim', lab(real.cutW), (b.minX + b.maxX) / 2, yd - 0.55, 0.45));
  // высота — справа
  const xd = b.maxX + NOTCH_LEN + 0.9;
  prims.push(strokePrim('dim', [{ x: b.maxX + 0.15, y: b.minY }, { x: xd + 0.3, y: b.minY }], W_THIN));
  prims.push(strokePrim('dim', [{ x: b.maxX + 0.15, y: b.maxY }, { x: xd + 0.3, y: b.maxY }], W_THIN));
  prims.push(...arrowLine('dim', { x: xd, y: b.minY }, { x: xd, y: b.maxY }, asz));
  const hl = lab(real.cutH);
  prims.push(centerText('dim', hl, xd + 0.5 + measureText(hl, 0.45) / 2, (b.minY + b.maxY) / 2, 0.45));
  // подпись под рисунком
  const lines = [{ t: pc.name || pc.id, size: 0.65, bold: true }];
  const fin = `${fmt(real.stW)} × ${fmt(real.stH)} см`;
  const sameSize = Math.abs(real.cutW - real.stW) < 0.05 && Math.abs(real.cutH - real.stH) < 0.05;
  const desc = !withSA ? `прямоугольник ${fin} (готовый размер)` : sameSize ? `прямоугольник ${fin}` : `прямоугольник ${fin} (с припусками ${fmt(real.cutW)} × ${fmt(real.cutH)})`;
  const maxW = 17;
  for (const t of wrapText(desc, 0.42, false, maxW)) lines.push({ t, size: 0.42 });
  for (const t of wrapText(`крой: ${pc.cutLines().join('; ')}`, 0.42, false, maxW)) lines.push({ t, size: 0.42 });
  if (pc.note) for (const t of wrapText(pc.note, 0.4, false, maxW)) lines.push({ t, size: 0.4 });
  lines.push({ t: k < 0.999 ? 'в масштабе не печатается — вырежьте по размерам' : 'нарисована в натуральную величину', size: 0.4, bold: true, gap: 0.12 });
  let y = b.maxY + NOTCH_LEN + 0.8;
  for (const l of lines) {
    y += l.gap || 0;
    prims.push(textPrim('label', l.t, { size: l.size, bold: !!l.bold, x: b.minX, y: y + CAP * l.size }));
    y += l.size * 1.5;
  }
}

// ───────────── заголовок раскладки ─────────────

const lowerFirst = (s) => (s && s.length > 1 && s[1] === s[1].toLowerCase() ? s[0].toLowerCase() + s.slice(1) : s || '');

function headerData(result, withSA) {
  const model = result.model || {};
  const title = model.name || result.title || 'Выкройка';
  const aud = AUDIENCES[result.aud]?.name;
  const measures = [];
  for (const id of model.measures || []) {
    const mi = MEASURES[id];
    const v = result.m ? result.m[id] : undefined;
    if (!mi || !Number.isFinite(v)) continue;
    measures.push(`${mi.code || id} — ${lowerFirst(mi.label || id)}: ${fmtTrim(v)} см${result.auto && result.auto[id] ? ' (авто)' : ''}`);
  }
  const params = [];
  for (const d of model.params || []) {
    const v = result.p ? result.p[d.id] : undefined;
    if (v === undefined) continue;
    let vs;
    if (d.type === 'select') vs = (d.options || []).find((o) => String(o.value) === String(v))?.label ?? String(v);
    else if (d.type === 'bool') vs = v ? 'да' : 'нет';
    else vs = `${fmtTrim(Number(v))}${d.unit ? (d.unit === '°' ? '' : ' ') + d.unit : ''}`;
    params.push(`${d.label}: ${vs}`);
  }
  // если у всех деталей нулевые припуски (например, игрушки из фетра) — так и пишем
  const anySA = (result.pieces || []).some((pc) => (pc.edges || []).some((e) => (e.sa || 0) > 0.001));
  const allowance = !withSA
    ? 'Без припусков (готовые размеры)'
    : anySA
      ? `Припуски: швы ${fmtTrim(result.sa ?? 1)} см${(result.hem ?? 3) > 0.001 ? `, подгиб ${fmtTrim(result.hem)} см` : ''}`
      : 'Без припусков — вырезайте точно по линии кроя';
  // для универсальных моделей (например, для животных) не пишем «женская/мужская выкройка»
  const audWord = model.audience === 'all' || Array.isArray(model.audience) && model.audience.length >= 4 ? '' : aud;
  return { title, subtitle: `${audWord ? `${audWord} выкройка` : 'Выкройка'} · масштаб 1:1`, measures, params, allowance };
}

const rectPts = (x, y, w, h) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/** Заголовок: рисуется от (0,0), ширина W. → { prims, height } */
function buildHeader(result, { withSA, W }) {
  const data = headerData(result, withSA);
  const prims = [];
  const SC = 17.4; // ширина блока проверки масштаба (квадрат 5×5 + линейка 10 см)
  const stacked = W < 55;
  const leftW = stacked ? W : W - SC - 1.5;
  const T = (str, o) => prims.push(textPrim('hdr', str, o));
  let y = 0;
  const tsz = 1.15;
  for (const t of wrapText(data.title, tsz, true, leftW)) { T(t, { size: tsz, bold: true, x: 0, y: y + CAP * tsz }); y += tsz * 1.2; }
  T(data.subtitle, { size: 0.5, x: 0, y: y + 0.1 + CAP * 0.5 });
  y += 0.1 + 0.5 * 1.5;
  const section = (cap, items) => {
    if (!items.length) return;
    y += 0.55;
    T(cap, { size: 0.55, bold: true, x: 0, y: y + CAP * 0.55 });
    y += 0.55 * 1.55;
    const sz = 0.5, gapC = 1.2;
    const list = items.flatMap((t) => wrapText(t, sz, false, leftW));
    const wmax = Math.max(...list.map((t) => measureText(t, sz)));
    const cols = Math.max(1, Math.min(3, Math.floor((leftW + gapC) / (wmax + gapC))));
    const rows = Math.ceil(list.length / cols);
    list.forEach((t, i) => {
      const c = Math.floor(i / rows), r = i % rows;
      T(t, { size: sz, x: c * (wmax + gapC), y: y + r * sz * 1.5 + CAP * sz });
    });
    y += rows * sz * 1.5;
  };
  section('Мерки', data.measures);
  section('Параметры модели', data.params);
  y += 0.55;
  T(data.allowance, { size: 0.55, bold: true, x: 0, y: y + CAP * 0.55 });
  y += 0.55 * 1.5;
  // проверка масштаба: квадрат 5×5 и линейка 10 см
  const rx = stacked ? 0 : W - SC;
  const ry = stacked ? y + 0.8 : 0.2;
  prims.push(strokePrim('hdr', rectPts(rx, ry, 5, 5), 0.03, { closed: true, join: 'miter' }));
  const lx = rx + 6.8, ly = ry + 3.4;
  prims.push(strokePrim('hdr', [{ x: lx, y: ly }, { x: lx + 10, y: ly }], 0.03, { cap: 'butt' }));
  for (let i = 0; i <= 10; i++) {
    const tl = i % 5 === 0 ? 1 : 0.55;
    prims.push(strokePrim('hdr', [{ x: lx + i, y: ly }, { x: lx + i, y: ly - tl }], i % 5 === 0 ? 0.03 : 0.02, { cap: 'butt' }));
  }
  for (const [i, s] of [[0, '0'], [5, '5'], [10, '10 см']]) {
    prims.push(centerText('hdr', s, lx + i + (i === 10 ? 0.5 : 0), ly + 0.7, 0.4));
  }
  T('проверьте масштаб: квадрат 5 × 5 см', { size: 0.45, x: rx, y: ry + 5 + 0.5 + CAP * 0.45 });
  T('и линейка 10 см', { size: 0.45, x: rx, y: ry + 5 + 0.5 + 0.45 * 1.5 + CAP * 0.45 });
  const blockBottom = ry + 5 + 0.5 + 0.45 * 3;
  const height = Math.max(y, stacked ? blockBottom : blockBottom) + 0.4;
  // линия-разделитель
  prims.push(strokePrim('hdr', [{ x: 0, y: height }, { x: W, y: height }], 0.02));
  return { prims, height: height + 0.1 };
}

// ───────────── сцена ─────────────

function mapPrim(p, f, pid) {
  const d = p.d.map((c) => {
    if (c[0] === 'Z') return c;
    const out = [c[0]];
    for (let i = 1; i < c.length; i += 2) {
      const q = f(c[i], c[i + 1]);
      out.push(r3(q[0]), r3(q[1]));
    }
    return out;
  });
  const o = { ...p, d };
  if (pid !== undefined) o.pid = pid;
  return o;
}

/**
 * Сцена выкройки (формат — в начале файла).
 * @param result  результат buildPattern(...)
 * @param opts    { withSA = true, layout = { mode:'roll', width:90 } | { mode:'a4', cols }, header = true, schematic = true }
 */
export function buildScene(result, opts = {}) {
  const withSA = opts.withSA !== false;
  const lay = normalizeLayout(opts.layout || (opts.rollWidth ? { mode: 'roll', width: opts.rollWidth } : {}));
  const schem = opts.schematic !== false;
  const warnings = [];
  const built = [];
  for (const pc of result.pieces || []) {
    try {
      const b = buildPiece(pc, { withSA, schematic: schem && !!pc.schematic });
      built.push({ pc, ...b });
      warnings.push(...b.warnings);
    } catch (e) {
      warnings.push(`«${pc && pc.name}»: деталь не построена (${e.message})`);
    }
  }
  const items = built.map((b) => ({ id: b.pc.id, w: b.ink.maxX - b.ink.minX, h: b.ink.maxY - b.ink.minY }));
  // проход 1 — узнать итоговую ширину (рулон может расшириться), затем заголовок нужной ширины
  const first = layoutBoxes(items, { ...lay, top: 0 });
  const margin = first.margin;
  const wantHeader = opts.header !== false && lay.mode === 'roll';
  let hdr = null;
  if (wantHeader) hdr = buildHeader(result, { withSA, W: first.width - 2 * margin });
  const top = wantHeader ? margin + hdr.height + lay.gap : margin;
  const L = layoutBoxes(items, { ...lay, top });
  const prims = [];
  if (hdr) {
    for (const p of hdr.prims) prims.push(mapPrim(p, (x, y) => [x + margin, y + margin]));
  }
  const pieces = [];
  built.forEach((b, i) => {
    const pl = L.placements[i];
    const ink = b.ink;
    const f = pl.rot
      ? (x, y) => [pl.x + ink.maxY - y, pl.y + x - ink.minX]
      : (x, y) => [pl.x + x - ink.minX, pl.y + y - ink.minY];
    for (const p of b.prims) prims.push(mapPrim(p, f, b.pc.id));
    const cb = b.cutBox;
    const c1 = f(cb.minX, cb.minY), c2 = f(cb.maxX, cb.maxY);
    pieces.push({
      id: b.pc.id,
      name: b.pc.name,
      x: r3(Math.min(c1[0], c2[0])),
      y: r3(Math.min(c1[1], c2[1])),
      w: r3(Math.abs(c2[0] - c1[0])),
      h: r3(Math.abs(c2[1] - c1[1])),
      rot: !!pl.rot,
      schematic: !!b.schematic,
      outline: b.outline.map((q) => { const t = f(q.x, q.y); return [r3(t[0]), r3(t[1])]; }),
    });
  });
  return { width: L.width, height: L.height, mode: lay.mode, cols: L.cols, header: !!hdr, pieces, prims, warnings };
}
