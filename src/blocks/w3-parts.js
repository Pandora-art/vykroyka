// Детали группы W3: резинки-рибана, капюшон, карманы, линии стёжки, слои «верх / подкладка / утеплитель».

import { P, clamp, dist } from '../core/geom.js';
import { spline } from '../core/curves.js';
import { polyLength, pointInPoly, intersectLine } from '../core/poly.js';

/** Манжета / пояс-рибана: полоса, сложенная вдоль пополам. Длину считают заранее (с учётом растяжения). */
export function ribBand(ctx, { id, name, len, h, qty = 1, note, material = 'rib' }) {
  const L = Math.round(len * 10) / 10;
  const pc = ctx.rect(
    { id, name, qty, material, schematic: true, note: note || `Длина ${L} см, высота ${h} см в готовом виде — сложить вдоль пополам` },
    L, h * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  pc.guide([P(0, h), P(L, h)], { style: 'dashdot', label: 'сгиб' });
  pc.grain(P(Math.min(8, L * 0.2), h * 0.5), P(L - Math.min(8, L * 0.2), h * 0.5));
  return pc;
}

/** Прямоугольная полоса (бейка, пояс, завязка): схема с размерами. */
export function strip(ctx, { id, name, len, h, qty = 1, material = 'main', note, bias = false, edges }) {
  const L = Math.round(len * 10) / 10;
  const pc = ctx.rect(
    { id, name, qty, material, schematic: true, note: note || `${L} × ${h} см` },
    L, h,
    edges || { top: { edge: 'top' }, bottom: { edge: 'bottom', kind: 'hem', sa: 1 }, left: { edge: 'end', kind: 'hem', sa: 1 }, right: { edge: 'end', kind: 'hem', sa: 1 } },
  );
  if (bias) pc.grain(P(Math.min(6, L * 0.2), 0.4), P(Math.min(6, L * 0.2) + Math.min(4, h - 0.8), Math.min(4, h - 0.8) + 0.4));
  else pc.grain(P(Math.min(8, L * 0.2), h / 2), P(L - Math.min(8, L * 0.2), h / 2));
  return pc;
}

/**
 * Капюшон из двух половинок (центральный шов по голове). Нижний срез равен горловине полочки + спинки.
 * o: { neckLen — длина горловины (одна сторона: перед + спинка), height, depth, casing (ширина кулиски по краю лица, см), lined }
 *
 * Система координат: x — от лица (0) к затылку, y вниз; низ капюшона — линия горловины (y = height).
 */
export function hood(ctx, o) {
  const H = clamp(o.height ?? 34, 26, 46);
  const D = clamp(o.depth ?? 27, 22, 36);
  const L = o.neckLen;
  const casing = o.casing ?? 0;

  // нижний срез: дуга чуть провисает; подбираем ширину, чтобы длина была ровно L
  const neckCurve = (w) => spline([P(0, H), P(w * 0.5, H + Math.min(2.4, w * 0.1)), P(w, H - 0.8)], { a0: 5, a1: -8 });
  let w = L * 0.95;
  for (let i = 0; i < 30; i++) {
    const len = polyLength(neckCurve(w));
    w *= L / len;
  }
  const nb = neckCurve(w);
  const B = nb[nb.length - 1];

  // затылок и макушка: от точки B вверх и вперёд к ко лбу F
  const F = P(0.6, H * 0.13);
  const back = spline(
    [B, P(D * 0.98, H * 0.62), P(D * 0.9, H * 0.26), P(D * 0.52, 0), P(D * 0.16, H * 0.02), F],
    { a0: -35, a1: 150 },
  );

  const pc = ctx.piece({
    id: o.id || 'hood',
    name: 'Капюшон (половинка)',
    qty: 2,
    mirror: true,
    note: 'Две зеркальные половинки; шов по голове, край лица подогнуть',
  });
  pc.start(P(0, H));
  pc.path(nb.slice(1), { edge: 'neck' });
  pc.path(back.slice(1), { edge: 'crown' });
  pc.line(P(0, H), { edge: 'face', hem: true, sa: casing > 0 ? casing + 1 : 1.5 });
  pc.close({ edge: 'face', hem: true, sa: casing > 0 ? casing + 1 : 1.5 });
  pc.notch(P(w * 0.5, H + 1), 1);
  pc.notch(P(D * 0.52, 0), 1);
  pc.guide([P(0, H * 0.13), P(0, H)], { style: 'dashdot', label: casing > 0 ? 'край лица (кулиска под шнур)' : 'край лица' });
  pc.grain(P(D * 0.4, H * 0.3), P(D * 0.4, H * 0.8));
  if (o.lined) {
    pc.cuts = [
      { qty: 2, fold: false, mirror: true, material: 'main', label: 'основная ткань' },
      { qty: 2, fold: false, mirror: true, material: 'lining', label: 'подкладка капюшона' },
    ];
  }
  return { pc, width: w, H, D };
}

/** Карман «кенгуру»: боковые края скошены под руку, верх и низ притачиваются к изделию. */
export function kangarooPocket(ctx, { id = 'pocket', w, h }) {
  const top = w - 12;
  const pc = ctx.piece({ id, name: 'Карман-кенгуру', qty: 1, note: 'Скошенные боковые края (вход для рук) обработать резинкой или подогнуть; верх и низ притачать к переду' });
  pc.start(P(6, 0));
  pc.line(P(6 + top, 0), { edge: 'top' });
  pc.line(P(w, h), { edge: 'openR', hem: true, sa: 2 });
  pc.line(P(0, h), { edge: 'bottom' });
  pc.close({ edge: 'openL', hem: true, sa: 2 });
  pc.notch(P(w / 2, 0));
  pc.notch(P(w / 2, h));
  pc.grain(P(w / 2, 4), P(w / 2, h - 4));
  return pc;
}

/** Мешковина прорезного кармана (в боковом шве или наклонный): дублёр и подзор. */
export function slashPocketBag(ctx, { id = 'pocketbag', name = 'Мешковина кармана', w, h, qty = 4 }) {
  const pc = ctx.piece({ id, name, qty, note: 'Верхний край притачать к срезу входа, остальные срезы стачать вместе' });
  pc.start(P(0, 0));
  pc.line(P(w, 0), { edge: 'top' });
  pc.line(P(w, h * 0.78), { edge: 'side' });
  pc.curveTan(P(w * 0.45, h), 90, 180, { edge: 'bottom' });
  pc.line(P(0, h * 0.7), { edge: 'bottom' });
  pc.close({ edge: 'entry' });
  pc.notch(P(w * 0.5, 0));
  pc.grain(P(w * 0.5, 3), P(w * 0.5, h - 4));
  return pc;
}

/** Линия, ограниченная контуром: возвращает отрезки внутри многоугольника. */
function clipLine(outline, a, b) {
  const xs = intersectLine([...outline, outline[0]], a, b).map((x) => x.p);
  if (xs.length < 2) return [];
  const dir = { x: b.x - a.x, y: b.y - a.y };
  const l2 = dir.x * dir.x + dir.y * dir.y;
  const t = (p) => ((p.x - a.x) * dir.x + (p.y - a.y) * dir.y) / l2;
  xs.sort((p, q) => t(p) - t(q));
  const out = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const mid = P((xs[i].x + xs[i + 1].x) / 2, (xs[i].y + xs[i + 1].y) / 2);
    if (pointInPoly(mid, outline) && dist(xs[i], xs[i + 1]) > 0.5) out.push([xs[i], xs[i + 1]]);
  }
  return out;
}

/**
 * Линии стёжки на детали: 'diamond' (ромбы), 'channel' (горизонтальные каналы), 'vertical' (вертикальные), 'square'.
 * step — расстояние между линиями, см. Линии рисуются тонкой пунктирной направляющей.
 */
export function quiltLines(pc, { style = 'diamond', step = 6, origin }) {
  if (style === 'none') return 0;
  const out = pc.outline();
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const q of out) {
    minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
    minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
  }
  const ox = origin?.x ?? 0;
  const oy = origin?.y ?? minY;
  let count = 0;
  const add = (a, b) => {
    for (const [p, q] of clipLine(out, a, b)) {
      pc.guide([p, q], { style: 'dash' });
      count++;
    }
  };
  const W = maxX - minX, Hh = maxY - minY;
  if (style === 'channel') {
    for (let y = oy + step; y < maxY; y += step) add(P(minX - 1, y), P(maxX + 1, y));
    for (let y = oy - step; y > minY; y -= step) add(P(minX - 1, y), P(maxX + 1, y));
  } else if (style === 'vertical') {
    for (let x = ox + step; x < maxX; x += step) add(P(x, minY - 1), P(x, maxY + 1));
    for (let x = ox - step; x > minX; x -= step) add(P(x, minY - 1), P(x, maxY + 1));
  } else if (style === 'square') {
    for (let y = oy + step; y < maxY; y += step) add(P(minX - 1, y), P(maxX + 1, y));
    for (let y = oy - step; y > minY; y -= step) add(P(minX - 1, y), P(maxX + 1, y));
    for (let x = ox + step; x < maxX; x += step) add(P(x, minY - 1), P(x, maxY + 1));
    for (let x = ox - step; x > minX; x -= step) add(P(x, minY - 1), P(x, maxY + 1));
  } else {
    // ромбы: две семьи диагоналей под 45°; расстояние между соседними линиями по перпендикуляру = step
    const sd = step * Math.SQRT2;
    const nn = Math.ceil((W + Hh) / sd) + 2;
    const y0 = minY - 5, y1 = maxY + 5;
    for (let k = -nn; k <= nn; k++) {
      const c1 = ox - oy + k * sd; // «\»: x − y = c1
      add(P(c1 + y0, y0), P(c1 + y1, y1));
      const c2 = ox + oy + k * sd; // «/»: x + y = c2
      add(P(c2 - y0, y0), P(c2 - y1, y1));
    }
  }
  return count;
}

/** Слои стёганого изделия: верх + подкладка + утеплитель — на одну деталь. */
export function layered(pc, { lining = true, batting = true } = {}) {
  const base = pc.cuts[0];
  const cuts = [{ ...base, material: 'main', label: 'верхняя ткань' }];
  if (batting) cuts.push({ ...base, material: 'interfacing', label: 'утеплитель (синтепон 100–150 г/м²)' });
  if (lining) cuts.push({ ...base, material: 'lining', label: 'подкладка' });
  pc.cuts = cuts;
  return pc;
}

/**
 * Косая обтачка горловины: полоса по косой, длина = горловина целиком (с учётом половинок на сгибе).
 * refs — рёбра горловины (половинки): например ['front.neck', 'back.neck'].
 */
export function neckFacing(ctx, { refs, len, w = 4, id = 'neckfacing', name = 'Косая обтачка горловины' }) {
  const pc = strip(ctx, { id, name, len, h: w, qty: 1, bias: true, note: `Бейка по косой, ширина ${w} см, длина ${Math.round(len)} см; притачать к горловине, вывернуть и отстрочить` });
  return { piece: pc, match: { a: refs, mulA: 2, b: `${id}.top`, tol: 1.2, label: 'Обтачка горловины ↔ горловина' } };
}
