// Детали мужской одежды группы M1: воротники (стойка, рубашечный с отрезной стойкой, «гавайка»,
// отложной к лацкану), капюшон, рибана, карманы, клапаны, листочки, подборта, планки, манжеты.
//
// Все детали строятся по линии готового шва; припуски ставит вывод (ctx.piece / ctx.rect).
// Кривые воротников масштабируются по X так, чтобы нижний срез точно совпал с горловиной.

import { P, clamp } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { polyLength } from '../core/poly.js';

/** Растянуть/сжать деталь по X, чтобы ребро edge приняло нужную длину. */
function fitEdgeX(pc, edge, target) {
  const got = pc.edgeLen(edge);
  if (!(got > 0.1) || Math.abs(got - target) < 0.05) return pc;
  const k = target / got;
  const sc = (p) => P(p.x * k, p.y);
  for (const e of pc.edges) e.pts = e.pts.map(sc);
  for (const g of pc.guides) g.pts = g.pts.map(sc);
  for (const n of pc.notches) n.p = sc(n.p);
  for (const d of pc.dots) d.p = sc(d.p);
  for (const t of pc.texts) t.p = sc(t.p);
  if (pc.grainLine) pc.grainLine = { a: sc(pc.grainLine.a), b: sc(pc.grainLine.b) };
  return pc;
}

/**
 * Воротник-стойка. o: { neckLen (полная длина горловины), height, gap (не доходит до середины переда, см),
 * id, name, qty, note }
 */
export function m1StandCollar(ctx, o) {
  const gap = o.frontGap ?? 2;
  const len = Math.max(8, o.neckLen - gap * 2);
  const h = o.height ?? 3.5;
  const half = len / 2;
  const pc = ctx.piece({ id: o.id || 'collar', name: o.name || 'Воротник-стойка', qty: o.qty ?? 2, note: o.note || 'Верхний срез — со сгибом или с подкладкой' });
  const lower = tangentCurve(P(-half, 0), P(half, 0), 8, -8, 0.5, 0.5);
  const upper = tangentCurve(P(half, -h), P(-half, -h), 188, 172, 0.5, 0.5);
  pc.start(lower[0]);
  pc.path(lower.slice(1), { edge: 'neckline' });
  pc.line(upper[0], { edge: 'end' });
  pc.path(upper.slice(1), { edge: 'top' });
  pc.close({ edge: 'end' });
  fitEdgeX(pc, 'neckline', len);
  pc.notch(P(0, 0));
  pc.notch(P(-half, 0), 2);
  pc.notch(P(half, 0), 2);
  pc.grain(P(-half * 0.5, -h * 0.5), P(half * 0.5, -h * 0.5));
  pc.text(P(0, -h * 0.55), 'середина спинки', { size: 0.28 });
  return pc;
}

/**
 * Рубашечный воротник с отрезной стойкой: две детали — стойка и отлёт.
 * o: { neckLen, standHeight, fall, gap, id }
 * → { stand, collar }
 */
export function m1ShirtCollar(ctx, o) {
  const gap = o.gap ?? 1.8;
  const sh = o.standHeight ?? 3.2;
  const fall = o.fall ?? 4.6;
  const neckLen = Math.max(12, o.neckLen - gap * 2);

  // стойка: нижний срез = горловина, верхний — на 1 см короче (воротник садится по шее)
  const stand = ctx.piece({ id: `${o.id || 'collar'}-stand`, name: 'Стойка воротника', qty: 2, note: 'Продублировать флизелином' });
  const hs = neckLen / 2;
  const sLow = tangentCurve(P(-hs, 0), P(hs, 0), 7, -7, 0.5, 0.5);
  const sUp = tangentCurve(P(hs * 0.955, -sh), P(-hs * 0.955, -sh), 186, 174, 0.5, 0.5);
  stand.start(sLow[0]);
  stand.path(sLow.slice(1), { edge: 'neckline' });
  stand.line(sUp[0], { edge: 'end' });
  stand.path(sUp.slice(1), { edge: 'top' });
  stand.close({ edge: 'end' });
  fitEdgeX(stand, 'neckline', neckLen);
  stand.notch(P(0, 0));
  stand.notch(P(-hs, 0), 2);
  stand.notch(P(hs, 0), 2);
  stand.grain(P(-hs * 0.5, -sh * 0.5), P(hs * 0.5, -sh * 0.5));

  // отлёт: нижний срез = верхний срез стойки, к концам чуть уже
  const attach = stand.edgeLen('top');
  const collar = ctx.piece({ id: `${o.id || 'collar'}-fall`, name: 'Воротник (отлёт)', qty: 2, note: 'Верхний воротник — 2 детали, нижний — из основной ткани' });
  const hc = attach / 2;
  const cLow = tangentCurve(P(-hc, 0), P(hc, 0), 6, -6, 0.5, 0.5);
  const cHigh = tangentCurve(P(hc * 0.98, -fall), P(-hc * 0.98, -fall), 190, 170, 0.6, 0.6);
  collar.start(cLow[0]);
  collar.path(cLow.slice(1), { edge: 'attach' });
  collar.line(cHigh[0], { edge: 'end' });
  collar.path(cHigh.slice(1), { edge: 'fall' });
  collar.close({ edge: 'end' });
  fitEdgeX(collar, 'attach', attach);
  collar.notch(P(0, 0));
  collar.grain(P(-hc * 0.5, -fall * 0.5), P(hc * 0.5, -fall * 0.5));
  collar.text(P(0, -fall * 0.62), 'середина спинки', { size: 0.3 });
  return { stand, collar };
}

/**
 * Воротник «гавайка» (camp collar): цельнокроеный отложной, концы доходят до борта.
 * o: { neckLen, width, extend (насколько концы заходят на борт), id }
 */
export function m1CampCollar(ctx, o) {
  const len = Math.max(14, o.neckLen);
  const width = o.width ?? 4.6;
  const ext = o.extend ?? 1.2; // концы чуть длиннее горловины — ложатся на борт
  const half = len / 2 + ext;
  const pc = ctx.piece({ id: o.id || 'collar', name: 'Воротник «гавайка»', qty: 2, note: 'Кроить по долевой, середина спинки — сгиб или шов' });
  // нижний срез — по горловине; отлёт шире, концы скошены к переду
  const low = tangentCurve(P(-half, 0), P(half, 0), 5, -5, 0.5, 0.5);
  const up = tangentCurve(P(half + 0.4, -width), P(-half - 0.4, -width), 194, 166, 0.55, 0.55);
  pc.start(low[0]);
  pc.path(low.slice(1), { edge: 'neckline' });
  pc.line(up[0], { edge: 'end' });
  pc.path(up.slice(1), { edge: 'fall' });
  pc.close({ edge: 'end' });
  fitEdgeX(pc, 'neckline', len + ext * 2);
  pc.notch(P(0, 0));
  pc.grain(P(-half * 0.5, -width * 0.5), P(half * 0.5, -width * 0.5));
  pc.text(P(0, -width * 0.62), 'середина спинки', { size: 0.3 });
  pc.guide([P(-half, -width * 0.55), P(half, -width * 0.55)], { style: 'dashdot', label: 'сгиб отлёта' });
  return pc;
}

/**
 * Отложной воротник к лацкану (пиджак, пальто, рабочая куртка): стойка + отлёт одной деталью.
 * Нижний срез = росток спинки + две линии горловины полочки (gorge); концы скошены «уступом»
 * к вырезу горловины, на детали размечены линия перегиба стойки и середина спинки.
 * o: { len (длина горловины под воротник), stand, fall, slant, id }
 */
export function m1LapelCollar(ctx, o) {
  const len = Math.max(20, o.len);
  const stand = o.stand ?? 2.4;
  const fall = o.fall ?? 5.4;
  const half = len / 2;
  const H = stand + fall;
  // уступ: концы отлёта шире горловины, чтобы воротник лёг на лацкан и не тянул
  const slant = o.slant ?? clamp(fall * 0.42, 1.2, 3.4);
  const pc = ctx.piece({
    id: o.id || 'collar', name: o.name || 'Воротник',
    cuts: [
      { qty: 1, label: 'верхний воротник — основная ткань' },
      { qty: 1, label: 'нижний воротник — сукно или основная ткань по косой' },
    ],
    note: 'Верхний воротник по долевой, нижний кроить по косой; продублировать флизелином. Линия перегиба стойки — на детали',
  });
  const A = P(-half, 0);
  const B = P(half, 0);
  const upR = P(half + slant, -H);
  const upL = P(-half - slant, -H);
  const low = tangentCurve(A, B, 5, -5, 0.5, 0.5);
  const up = tangentCurve(upR, upL, 187, 173, 0.5, 0.5);
  pc.start(A);
  pc.path(low.slice(1), { edge: 'neckline' });
  pc.line(upR, { edge: 'end' });
  pc.path(up.slice(1), { edge: 'fall' });
  pc.line(A, { edge: 'end' });
  pc.close();
  fitEdgeX(pc, 'neckline', len);
  // линия перегиба стойки — по точкам на скошенных концах после подгонки длины
  const endRight = pc.edges.filter((e) => e.id === 'end').find((e) => e.pts[0].x > 0);
  let xFold = half * 0.99;
  if (endRight && endRight.pts.length > 1) {
    const p0 = endRight.pts[0];
    const p1 = endRight.pts[endRight.pts.length - 1];
    const t = Math.abs(p1.y - p0.y) < 1e-6 ? 0 : (-stand - p0.y) / (p1.y - p0.y);
    xFold = p0.x + (p1.x - p0.x) * clamp(t, 0, 1);
  }
  pc.guide([P(-xFold, -stand), P(xFold, -stand)], { style: 'dashdot', label: 'линия перегиба стойки' });
  pc.notch(P(0, 0), 2);
  pc.notch(P(0, -stand));
  pc.notch(P(xFold, 0));
  pc.notch(P(-xFold, 0));
  pc.grain(P(-half * 0.5, -stand - fall * 0.4), P(half * 0.5, -stand - fall * 0.4));
  pc.text(P(0, -stand - fall * 0.7), 'середина спинки', { size: 0.3 });
  return pc;
}

/**
 * Капюшон: половина (кроить 2 зеркально). Нижний срез равен половине горловины изделия.
 * o: { neckLen (полная длина горловины, к которой притачивается), height, id }
 */
export function m1Hood(ctx, o) {
  const H = o.height ?? 36;
  const d = Math.max(10, o.neckLen / 2); // нижний срез = половина горловины
  const pc = ctx.piece({ id: o.id || 'hood', name: 'Капюшон', qty: 2, mirror: true, note: 'Две половинки капюшона; средний шов идёт по темени и затылку' });
  const A = P(0, 0); // середина спинки на горловине
  const B = P(d, 0); // середина переда
  const Q = P(d * 0.9, -H * 0.97); // верхний передний угол (над лбом)
  const C = P(d * 0.12, -H * 0.98); // макушка
  pc.start(A);
  pc.line(B, { edge: 'neckline' });
  pc.spline([P(d + 1.0, -H * 0.3), P(d + 0.2, -H * 0.64), Q], { edge: 'face', hem: true, sa: 2.5, a0: 272, a1: 245 });
  pc.spline([P(d * 0.55, -H * 1.01), C], { edge: 'cs', a0: 235, a1: 175 });
  pc.spline([P(-2.4, -H * 0.68), P(-2.2, -H * 0.3), A], { edge: 'cs', a0: 165, a1: 85 });
  pc.close();
  pc.notch(P(d * 0.5, 0));
  pc.notch(P(0, 0), 2);
  pc.notch(P(d, 0));
  pc.grain(P(d * 0.42, -H * 0.22), P(d * 0.42, -H * 0.82));
  return pc;
}

/**
 * Рибана (пояс, манжеты, бейка горловины): полоса, сложенная вдоль; начерчена половинкой — кроить на сгибе.
 * len — полная длина по линии притачивания, height — высота в готовом виде. Боковые срезы стачиваются в кольцо.
 */
export function m1Rib(ctx, o) {
  const len = o.len;
  const h = o.height;
  const sa = Math.min(1, h / 4);
  const pc = ctx.rect(
    { id: o.id || 'rib', name: o.name || 'Рибана', qty: o.qty ?? 1, fold: true, schematic: true, material: o.material || 'rib' },
    len, h,
    { top: { edge: 'top', sa: sa }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side', sa: sa }, right: { edge: 'side', sa: sa } },
  );
  pc.notch(P(len / 2, 0));
  pc.grain(P(len * 0.2, h * 0.5), P(len * 0.8, h * 0.5));
  return pc;
}

/**
 * Окантовка (бейка): полоска, ширина которой уже включает подгибы — припусков на срезах нет.
 * o: { len, finished (готовая ширина), id, name, qty }
 */
export function m1Binding(ctx, o) {
  const w = o.finished * 4;
  const pc = ctx.rect(
    { id: o.id || 'binding', name: o.name || 'Окантовка', qty: o.qty ?? 1, schematic: true, material: 'knit', note: 'Кроить по долевой в трикотаже; ширина полоски уже включает подгибы' },
    o.len, w,
    { top: { edge: 'top', kind: 'free' }, bottom: { edge: 'bottom', kind: 'free' }, left: { edge: 'left', kind: 'free' }, right: { edge: 'right', kind: 'free' } },
  );
  pc.guide([P(0, w / 2), P(o.len, w / 2)], { style: 'dashdot', label: 'середина полоски' });
  pc.notch(P(o.len / 2, 0));
  pc.grain(P(o.len * 0.2, w / 2), P(o.len * 0.8, w / 2));
  return pc;
}

/** Накладной карман (края подгибаются). o: { w, h, id, name, qty } */
export function m1PatchPocket(ctx, o) {
  const w = o.w ?? 14;
  const h = o.h ?? 16;
  const pc = ctx.rect(
    { id: o.id || 'pocket', name: o.name || 'Карман накладной', qty: o.qty ?? 2 },
    w, h,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true, sa: 1.5 }, left: { edge: 'left', hem: true, sa: 1.5 }, right: { edge: 'right', hem: true, sa: 1.5 } },
  );
  pc.notch(P(w / 2, 0));
  pc.grain(P(w * 0.5, 4), P(w * 0.5, h - 2));
  pc.text(P(w / 2, h - 3), 'по долевой', { size: 0.3 });
  return pc;
}

/** Клапан кармана. o: { w, h, id, name } */
export function m1Flap(ctx, o) {
  const w = o.w ?? 15;
  const h = o.h ?? 5;
  const pc = ctx.piece({ id: o.id || 'flap', name: o.name || 'Клапан кармана', qty: o.qty ?? 4, note: 'Верх клапана — 2 детали, подклапан — 2 детали; края стачать вывернуть' });
  pc.start(P(0, 0));
  pc.line(P(w, 0), { edge: 'top', hem: true, sa: 1 });
  pc.line(P(w, h * 0.72), { edge: 'right', hem: true, sa: 1 });
  pc.spline([P(w * 0.5, h), P(0, h * 0.72)], { edge: 'bottom', hem: true, sa: 1 });
  pc.close({ edge: 'left', hem: true, sa: 1 });
  pc.notch(P(w / 2, 0));
  pc.grain(P(w * 0.15, h * 0.5), P(w * 0.85, h * 0.5));
  return pc;
}

/** Карман-кенгуру (худи): входы по бокам обрабатываются подгибкой, остальные края подгибаются на 1,5 см. */
export function m1PouchPocket(ctx, o) {
  const w = o.w ?? 33;
  const h = o.h ?? 20;
  const s = o.slope ?? w * 0.13;
  const pc = ctx.piece({ id: 'pocket-pouch', name: 'Карман-кенгуру', qty: 1, note: 'Входы подогнуть и отстрочить; остальные края подогнуть 1,5 см и настрочить на перед' });
  pc.start(P(0, h));
  pc.line(P(0, h * 0.2), { edge: 'left', hem: true, sa: 1.5 });
  pc.line(P(s, 0), { edge: 'entry', hem: true, sa: 2.5 });
  pc.line(P(w - s, 0), { edge: 'entry', hem: true, sa: 2.5 });
  pc.line(P(w, h * 0.2), { edge: 'entry', hem: true, sa: 2.5 });
  pc.line(P(w, h), { edge: 'right', hem: true, sa: 1.5 });
  pc.close({ edge: 'bottom', hem: true, sa: 1.5 });
  pc.notch(P(0, h * 0.2));
  pc.notch(P(w, h * 0.2));
  pc.notch(P(w / 2, 0), 2);
  pc.grain(P(w * 0.5, 3), P(w * 0.5, h - 3));
  return pc;
}

/** Листочка (карман в рамку): прямоугольник со сгибом. o: { len, height, id, name, qty } */
export function m1Welt(ctx, o) {
  const len = o.len ?? 14;
  const h = o.height ?? 2.2;
  const pc = ctx.rect(
    { id: o.id || 'welt', name: o.name || 'Листочка', qty: o.qty ?? 4, schematic: true },
    len, h * 2,
    { top: { edge: 'top', hem: true, sa: 1 }, bottom: { edge: 'bottom', hem: true, sa: 1 }, left: { edge: 'left', hem: true, sa: 1 }, right: { edge: 'right', hem: true, sa: 1 } },
  );
  pc.guide([P(0, h), P(len, h)], { style: 'dashdot', label: 'сгиб' });
  pc.notch(P(len / 2, 0));
  pc.grain(P(len * 0.2, h), P(len * 0.8, h));
  return pc;
}

/** Подборт (планка по борту). o: { len, width, id, name, qty, note } */
export function m1Facing(ctx, o) {
  const len = o.len;
  const w = o.width ?? 8;
  const pc = ctx.rect(
    { id: o.id || 'facing', name: o.name || 'Подборт', qty: o.qty ?? 2, schematic: len > 45, note: o.note || 'Продублировать клеевым флизелином' },
    w, len,
    { top: { edge: 'top', hem: true, sa: 1 }, bottom: { edge: 'bottom', hem: true, sa: 1 }, left: { edge: 'inner' }, right: { edge: 'outer', kind: 'free' } },
  );
  pc.guide([P(w * 0.55, 2), P(w * 0.55, len - 2)], { style: 'dash', label: 'перегиб' });
  pc.grain(P(w * 0.5, 4), P(w * 0.5, len - 4));
  return pc;
}

/** Планка застёжки (полоса, сложенная вдвое). o: { len, width, id, name, qty } */
export function m1Placket(ctx, o) {
  const len = o.len;
  const w = o.width ?? 6.4;
  const pc = ctx.rect(
    { id: o.id || 'placket', name: o.name || 'Планка застёжки', qty: o.qty ?? 1, schematic: len > 45, note: 'Продублировать флизелином; сложить вдоль' },
    w, len,
    { top: { edge: 'top', hem: true, sa: 1 }, bottom: { edge: 'bottom', hem: true, sa: 1 }, left: { edge: 'inner' }, right: { edge: 'outer', hem: true, sa: 1 } },
  );
  pc.guide([P(w / 2, 1), P(w / 2, len - 1)], { style: 'dashdot', label: 'сгиб' });
  pc.grain(P(w * 0.5, 4), P(w * 0.5, len - 4));
  return pc;
}

/** Манжета рукава. o: { len, height, id, name, qty } */
export function m1Cuff(ctx, o) {
  const len = o.len;
  const h = o.height ?? 6;
  const pc = ctx.rect(
    { id: o.id || 'cuff', name: o.name || 'Манжета', qty: o.qty ?? 2, schematic: len > 40, note: 'Продублировать флизелином; сложить вдоль' },
    len, h * 2,
    { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true, sa: 1 }, left: { edge: 'left', hem: true, sa: 1 }, right: { edge: 'right', hem: true, sa: 1 } },
  );
  pc.guide([P(0, h), P(len, h)], { style: 'dashdot', label: 'сгиб' });
  pc.notch(P(len / 2, 0));
  pc.grain(P(len * 0.2, h), P(len * 0.8, h));
  return pc;
}

/** Обтачка (горловины, проймы, низа). o: { len, width, id, name, qty, curved } */
export function m1FacingStrip(ctx, o) {
  return m1Facing(ctx, { len: o.len, width: o.width ?? 4.5, id: o.id, name: o.name, qty: o.qty ?? 2, note: o.note || 'Продублировать флизелином' });
}

/** Хлястик (поясок со пряжкой/пуговицами). o: { len, width, id, name } */
export function m1Strap(ctx, o) {
  const len = o.len;
  const w = o.width ?? 5;
  const pc = ctx.rect(
    { id: o.id || 'strap', name: o.name || 'Хлястик', qty: o.qty ?? 2, schematic: true, note: 'Две детали стачать, вывернуть' },
    len, w,
    { top: { edge: 'top', hem: true, sa: 1 }, bottom: { edge: 'bottom', hem: true, sa: 1 }, left: { edge: 'left', hem: true, sa: 1 }, right: { edge: 'right', hem: true, sa: 1 } },
  );
  pc.notch(P(len / 2, 0));
  pc.grain(P(len * 0.2, w * 0.5), P(len * 0.8, w * 0.5));
  return pc;
}
