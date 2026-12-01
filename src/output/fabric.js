// Ориентировочный расход ткани: прямоугольники деталей (с припусками) укладываются «полками» по ширине ткани.
//
//   estimateFabric(result, { fabricWidth = 140, withSA = true }) → { lengthCm, text, fabricWidth, material, extras, warnings }
//     lengthCm — длина основной ткани (+10 % на раскладку, вверх до 5 см); text — «≈ 1,6 м при ширине ткани 140 см (ориентировочно)».
//     extras — расход по прочим материалам (подкладка, флизелин, …): [{ material, label, lengthCm, text }].
// Деталь «на сгибе» берётся развёрнутой (ширина ×2), количество — по каждому варианту кроя (piece.cuts).

import { cutOutline } from './allowance.js';
import { MATERIALS, pluralRu } from '../core/piece.js';

const GAP = 0.5; // зазор между деталями на ткани, см
const RESERVE = 0.1; // запас на раскладку
const STEP = 5; // округление вверх, см

function bboxOf(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { w: maxX - minX, h: maxY - minY };
}

/** Длина полосы ткани шириной W, нужная для укладки прямоугольников (полки по убыванию высоты). */
function packLength(rects, W) {
  const items = rects.map((r) => {
    let { w, h } = r;
    if (w > W && h <= W) [w, h] = [h, w]; // не помещается поперёк — кладём вдоль
    return { w, h };
  }).sort((a, b) => b.h - a.h || b.w - a.w);
  const shelves = [];
  for (const it of items) {
    let s = shelves.find((x) => x.x + it.w <= W + 1e-9 && it.h <= x.h + 1e-9);
    if (!s) {
      const y = shelves.length ? shelves[shelves.length - 1].y + shelves[shelves.length - 1].h + GAP : 0;
      s = { y, h: it.h, x: 0 };
      shelves.push(s);
    }
    s.x += it.w + GAP;
  }
  const last = shelves[shelves.length - 1];
  return last ? last.y + last.h : 0;
}

const roundUp = (cm) => Math.ceil(cm / STEP - 1e-9) * STEP;

function fmtMeters(cm) {
  const m = Math.round(cm) / 100;
  return (Number.isInteger(m) ? String(m) : m.toFixed(2).replace(/0$/, '')).replace('.', ',');
}

export function estimateFabric(result, { fabricWidth = 140, withSA = true, pieceLength = 0 } = {}) {
  const groups = new Map(); // материал → { rects, area, linear }
  const warnings = [];
  for (const pc of result.pieces || []) {
    let bb;
    try {
      const co = cutOutline(pc, { enabled: withSA });
      bb = bboxOf(co.cut.length >= 3 ? co.cut : pc.outline());
    } catch (e) {
      bb = pc.size();
      warnings.push(`«${pc.name}»: ${e.message}`);
    }
    for (const c of pc.cuts || [{ qty: 1 }]) {
      const mat = c.material || 'main';
      let g = groups.get(mat);
      if (!g) { g = { rects: [], area: 0, linear: 0 }; groups.set(mat, g); }
      const w = c.fold ? bb.w * 2 : bb.w;
      const n = Math.max(1, Math.round(c.qty ?? 1));
      for (let i = 0; i < n; i++) g.rects.push({ w, h: bb.h, name: pc.name });
      g.area += w * bb.h * n;
      g.parts = g.parts || [];
      g.parts.push({ name: pc.name, w, h: bb.h });
      g.linear += Math.max(w, bb.h) * n;
    }
  }
  /** Помещается ли деталь w×h в кусок ткани W (ширина) × L (длина отреза; 0 — метраж без ограничения). */
  const fitsIn = (w, h, W, L) => {
    const eps = 0.05;
    if (L > 0) return (w <= W + eps && h <= L + eps) || (h <= W + eps && w <= L + eps);
    return Math.min(w, h) <= W + eps;
  };

  const fitWarnings = [];
  const checkFit = (mat, g) => {
    const slack = 0.05;
    for (const part of g.parts || []) {
      const w = Math.round(part.w * 10) / 10;
      const h = Math.round(part.h * 10) / 10;
      const where = mat === 'main' ? '' : ` (${label(mat)})`;
      if (!fitsIn(w, h, fabricWidth, pieceLength)) {
        const reason = pieceLength > 0
          ? `не помещается в отрез ${pieceLength} × ${fabricWidth} см`
          : `шире ткани ${fabricWidth} см`;
        fitWarnings.push(`«${part.name}»${where} — ${w} × ${h} см ${reason}. Возьмите ткань шире, больший отрез или сделайте надставку (стачайте деталь из двух частей).`);
      }
    }
  };

  const lengthOf = (mat, g) => {
    if (mat === 'elastic') return roundUp(g.linear * 1.05);
    return roundUp(packLength(g.rects, fabricWidth) * (1 + RESERVE));
  };
  const label = (mat) => MATERIALS[mat] || mat;
  const textOf = (mat, cm) => (mat === 'elastic'
    ? `${label(mat)}: ≈ ${fmtMeters(cm)} м`
    : `≈ ${fmtMeters(cm)} м при ширине ткани ${fabricWidth} см (ориентировочно)`);

  /** Сколько отрезов нужно, если ткань продаётся кусками фиксированной длины. */
  const cutsOf = (cm, piece) => {
    if (!piece || piece <= 0) return 0;
    return Math.ceil(cm / piece - 1e-9);
  };
  const cutWord = (n) => pluralRu(n, 'отрез', 'отреза', 'отрезов');
  // основной материал: main, а если его нет — самый «большой» по площади
  let main = groups.has('main') ? 'main' : null;
  if (!main) {
    let best = -1;
    for (const [mat, g] of groups) if (mat !== 'elastic' && g.area > best) { best = g.area; main = mat; }
  }
  if (!main) return { lengthCm: 0, text: 'Расход ткани не определён', fabricWidth, material: null, extras: [], warnings };

  for (const [mat, g] of groups) checkFit(mat, g);
  const lengthCm = lengthOf(main, groups.get(main));
  const extras = [];
  for (const [mat, g] of groups) {
    if (mat === main) continue;
    const cm = lengthOf(mat, g);
    extras.push({
      material: mat, label: label(mat), lengthCm: cm,
      cuts: cutsOf(cm, pieceLength),
      text: `${label(mat)}: ${textOf(mat, cm).replace(/^.*?: /, '')}`,
    });
  }
  const mainCuts = cutsOf(lengthCm, pieceLength);
  const cutsText = pieceLength > 0 && mainCuts > 0
    ? ` Нужно ${mainCuts} ${cutWord(mainCuts)} по ${pieceLength} см.`
    : '';
  return {
    lengthCm,
    text: textOf(main, lengthCm) + cutsText,
    fitWarnings,
    fabricWidth,
    pieceLength: pieceLength > 0 ? pieceLength : 0,
    cuts: mainCuts,
    material: main,
    extras,
    warnings,
  };
}
