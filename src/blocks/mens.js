// Мужская основа верха (спинка + перед) — база для рубашек, футболок, курток.
//
// Отличается от женской основы: нет нагрудной вытачки, пройма глубже, горловина шире, плечо с большим наклоном,
// прибавки крупнее, спинка часто с кокеткой. Ось Y вниз, x = 0 — середина переда/спинки.
//
//   mensBlock(ctx, o) → { back, front, m, matches, checks }
//     o: { chestEase, waistEase, length (от плеча), yoke (bool — разрезать спинку на кокетку и полочку),
//          neckDepth, hemStraight }

import { P, clamp, dist } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { chestEase } from './ease.js';

/** Глубина проймы у мужской основы. */
export const mensArmholeDepth = (bust) => 0.2 * bust + 3.5;

export function mensBlock(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? chestEase('shirt', 'semi', 'woven');
  const GB = (m.bust + eChest) / 2;

  const yChest = mensArmholeDepth(m.bust);
  const yWaist = Math.max(32, m.backLength);
  const lengthTotal = o.length ?? m.backLength + 18;
  const yBottom = Math.max(yWaist + 4, lengthTotal);
  const yokeY = o.yoke ? yChest * 0.45 : null;

  const backW = m.backWidth / 2 + 0.8;
  const armW = clamp(m.bust / 8 + 0.3, 8, 18);
  const xSide = clamp(backW + armW * 0.45, GB * 0.44, GB * 0.6);
  const frontW = GB - xSide;

  const neckHalf = m.neck / 6 + 1;
  const neckRise = 2.5;
  const neckFrontDepth = o.neckDepth ?? neckHalf + 1;
  const shDx = m.shoulder * 0.93;
  const backSlope = 4.8 + 0.02 * (m.bust - 100);
  const frontSlope = backSlope + 1.0;

  // небольшое сужение к талии (для полуприлегающих рубашек), низ — прямо
  const taper = clamp(o.waistTaper ?? 1.6, 0, 3);
  const backWaistX = xSide - taper;
  const frontWaistX = frontW - taper;
  const backHemX = o.hemStraight === false ? backWaistX + 1 : xSide - taper * 0.4;
  const frontHemX = o.hemStraight === false ? frontWaistX + 1 : frontW - taper * 0.4;

  // ── пройма спинки строится один раз: от плеча до подмышки (полилиния) ──
  const yokeLineY = yokeY;
  const armholeBackPts = (() => {
    const shPt = P(neckHalf + shDx, -neckRise + backSlope);
    return spline(
      [shPt, P(shPt.x + 0.8, yChest * 0.5), P(backW + 1.8, yChest * 0.82), P(xSide, yChest)],
      { a0: 78, a1: 34 },
    );
  })();
  const crossIdx = (() => {
    // точка пересечения проймы с линией кокетки
    for (let i = 1; i < armholeBackPts.length; i++) {
      const a = armholeBackPts[i - 1], b = armholeBackPts[i];
      if (a.y <= yokeLineY && b.y >= yokeLineY) {
        const t = (yokeLineY - a.y) / (b.y - a.y || 1);
        return { i, p: P(a.x + (b.x - a.x) * t, yokeLineY) };
      }
    }
    return { i: Math.floor(armholeBackPts.length / 2), p: P(backW, yokeLineY) };
  })();
  const armUpper = armholeBackPts.slice(0, crossIdx.i).concat([crossIdx.p]);
  const armLower = [crossIdx.p].concat(armholeBackPts.slice(crossIdx.i));

  const backShape = (fromYoke) => {
    const pc = ctx.piece({ id: fromYoke ? 'back-lower' : 'back', name: fromYoke ? 'Спинка (нижняя часть)' : 'Спинка', qty: 1, fold: true });
    if (fromYoke) {
      // нижняя часть спинки: от линии кокетки, по пройме вниз к подмышке, затем боковой шов
      pc.start(P(0, yokeLineY));
      pc.line(P(crossIdx.p.x, yokeLineY), { edge: 'yoke' });
      pc.path(armLower.slice(1), { edge: 'armhole' });
      pc.line(P(backWaistX, yWaist), { edge: 'side' });
      pc.line(P(backHemX, yBottom), { edge: 'side' });
      pc.line(P(0, yBottom), { edge: 'hem' });
      pc.close({ edge: 'cb', fold: true });
      pc.notch(P(xSide, yChest), 2);
      pc.guide([P(0, yWaist), P(backWaistX, yWaist)], { style: 'dot' });
      pc.grain(P(xSide * 0.45, yokeLineY + 5), P(xSide * 0.45, yBottom - 4));
      return pc;
    }
    const shPt = P(neckHalf + shDx, -neckRise + backSlope);
    pc.start(P(0, 0));
    pc.spline([P(neckHalf * 0.45, -neckRise * 0.55), P(neckHalf, -neckRise)], { edge: 'neck', a0: 0 });
    pc.line(shPt, { edge: 'shoulder' });
    pc.path(armholeBackPts.slice(1), { edge: 'armhole' });
    pc.line(P(backWaistX, yWaist), { edge: 'side' });
    pc.line(P(backHemX, yBottom), { edge: 'side' });
    pc.line(P(0, yBottom), { edge: 'hem' });
    pc.close({ edge: 'cb', fold: true });
    pc.notch(P(xSide, yChest), 2);
    pc.guide([P(0, yChest), P(xSide, yChest)], { style: 'dot' });
    pc.text(P(xSide * 0.4, yChest - 0.7), 'линия груди', { size: 0.3 });
    pc.guide([P(0, yWaist), P(backWaistX, yWaist)], { style: 'dot' });
    pc.grain(P(xSide * 0.45, yChest + 5), P(xSide * 0.45, yBottom - 4));
    return pc;
  };

  const backYoke = o.yoke
    ? (() => {
      const pc = ctx.piece({ id: 'yoke', name: 'Кокетка спинки', qty: 1, fold: true, note: 'Кроить по долевой' });
      const shPt = P(neckHalf + shDx, -neckRise + backSlope);
      pc.start(P(0, 0));
      pc.spline([P(neckHalf * 0.45, -neckRise * 0.55), P(neckHalf, -neckRise)], { edge: 'neck', a0: 0 });
      pc.line(shPt, { edge: 'shoulder' });
      pc.path(armUpper.slice(1), { edge: 'armhole' });
      pc.line(P(0, yokeLineY), { edge: 'yoke' });
      pc.close({ edge: 'cb', fold: true });
      pc.grain(P(xSide * 0.4, 3), P(xSide * 0.4, yokeLineY - 3));
      return pc;
    })()
    : null;

  const frontShape = () => {
    const pc = ctx.piece({ id: 'front', name: 'Полочка', qty: 2, mirror: true, note: o.placket ? 'Учесть припуск под планку' : '' });
    const shPt = P(neckHalf + shDx, -0.4 + frontSlope);
    pc.start(P(0, neckFrontDepth));
    pc.spline([P(neckHalf * 0.6, neckFrontDepth * 0.4), P(neckHalf, -0.4)], { edge: 'neck', a1: 275 });
    pc.line(shPt, { edge: 'shoulder' });
    pc.spline([P(shPt.x + 0.9, yChest * 0.52), P(frontW - 1.4, yChest * 0.85), P(frontW, yChest)], { edge: 'armhole', a0: 82, a1: 36 });
    pc.line(P(frontWaistX, yWaist), { edge: 'side' });
    pc.line(P(frontHemX, yBottom), { edge: 'side' });
    pc.line(P(0, yBottom), { edge: 'cf' });
    pc.close({ edge: 'cf' });
    pc.notch(P(frontW, yChest), 1);
    pc.guide([P(0, yChest), P(frontW, yChest)], { style: 'dot' });
    pc.guide([P(0, yWaist), P(frontWaistX, yWaist)], { style: 'dot' });
    pc.grain(P(frontW * 0.45, yChest + 5), P(frontW * 0.45, yBottom - 4));
    return pc;
  };

  const back = backShape(false);
  const front = frontShape();
  const armBack = back.edgeLen('armhole');
  const armFront = front.edgeLen('armhole');

  return {
    back,
    front,
    yoke: backYoke,
    lower: o.yoke ? backShape(true) : null,
    m: { GB, yChest, yWaist, yBottom, yokeY, backW, armW, frontW, xSide, neckHalf, neckRise, neckFrontDepth, armBack, armFront, eChest },
    matches: [
      { a: 'front.shoulder', b: `${o.yoke ? 'yoke' : 'back'}.shoulder`, tol: 1.0, label: 'Плечевые швы' },
      { a: 'front.side', b: `${o.yoke ? 'back-lower' : 'back'}.side`, tol: 0.8, label: 'Боковые швы' },
    ],
    checks: [
      { name: 'Обхват по линии груди', got: 2 * (xSide + frontW), want: m.bust + eChest, tol: 0.5 },
      { name: 'Длина проймы (спинка + перед)', got: armBack + armFront, want: m.bust * 0.44 + 3, tol: 8 },
    ],
  };
}

/**
 * Воротник-стойка: нижний срез равен длине горловины (горловина спинки + перед), высота на выбор.
 * o: { neckLen, height, frontGap (насколько не доходит до середины переда, см) }
 */
export function standCollar(ctx, o) {
  const len = o.neckLen - (o.frontGap ?? 2) * 2;
  const h = o.height ?? 3.5;
  const up = o.heightUp ?? h * 0.35; // подъём стойки к переду
  const pc = ctx.piece({ id: o.id || 'collar', name: o.name || 'Воротник-стойка', qty: 2, note: 'Верхний срез — со сгибом или с подкладкой' });
  const half = len / 2;
  const sag = Math.min(2.2, len * 0.06); // провисание нижнего среза (по форме шеи)
  const lower = tangentCurve(P(-half, 0), P(half, 0), 8, -8, 0.5, 0.5);
  const upper = tangentCurve(P(half, -h), P(-half, -h), 188, 172, 0.5, 0.5);
  pc.start(lower[0]);
  pc.path(lower.slice(1), { edge: 'neckline' });
  pc.line(upper[0], { edge: 'end' });
  pc.path(upper.slice(1), { edge: 'top' });
  pc.close({ edge: 'end' });
  // подгоняем длину нижнего среза ровно под горловину (масштаб по X)
  const got = pc.edgeLen('neckline');
  if (got > 0.1 && Math.abs(got - len) > 0.05) {
    const k = len / got;
    const sc = (p) => P(p.x * k, p.y);
    for (const e of pc.edges) e.pts = e.pts.map(sc);
    for (const g of pc.guides) g.pts = g.pts.map(sc);
    for (const n of pc.notches) n.p = sc(n.p);
    for (const d of pc.dots) d.p = sc(d.p);
    for (const t of pc.texts) t.p = sc(t.p);
    if (pc.grainLine) pc.grainLine = { a: sc(pc.grainLine.a), b: sc(pc.grainLine.b) };
  }
  pc.notch(P(0, 0));
  pc.grain(P(-half * 0.5, -h * 0.5), P(half * 0.5, -h * 0.5));
  return pc;
}

/**
 * Воротник поло: стойка и отлёт одной деталью с линией перегиба.
 * Нижний срез равен горловине (минус frontGap у планки), верхний — на 1–2 см длиннее
 * за счёт скоса концов: при отвороте отлёт ложится на плечи и не тянет.
 * o: { neckLen, stand, fall, frontGap, id, name }
 */
export function poloCollar(ctx, o) {
  const gap = o.frontGap ?? 0;
  const len = Math.max(14, o.neckLen - gap * 2);
  const stand = clamp(o.stand ?? 3, 2, 6);
  const fall = clamp(o.fall ?? 4.2, 2, 9);
  const H = stand + fall;
  const half = len / 2;
  const point = o.point ?? clamp(fall * 0.3, 0.6, 2.4); // скос передних концов
  const pc = ctx.piece({
    id: o.id || 'collar', name: o.name || 'Воротник поло', qty: 2,
    note: 'Верхний и нижний воротник; верхний продублировать флизелином. Линия перегиба — на детали',
  });
  const A = P(-half, 0);
  const B = P(half, 0);
  const topR = P(half + point, -H);
  const topL = P(-half - point, -H);
  const low = tangentCurve(A, B, 4, -4, 0.5, 0.5);
  const top = tangentCurve(topR, topL, 187, 173, 0.5, 0.5);
  pc.start(A);
  pc.path(low.slice(1), { edge: 'neckline' });
  pc.line(topR, { edge: 'end' });
  pc.path(top.slice(1), { edge: 'fall' });
  pc.line(A, { edge: 'end' });
  pc.close();
  const got = pc.edgeLen('neckline');
  if (got > 0.1 && Math.abs(got - len) > 0.05) {
    const k = len / got;
    const sc = (p) => P(p.x * k, p.y);
    for (const e of pc.edges) e.pts = e.pts.map(sc);
    for (const g of pc.guides) g.pts = g.pts.map(sc);
    for (const n of pc.notches) n.p = sc(n.p);
    for (const d of pc.dots) d.p = sc(d.p);
    for (const t of pc.texts) t.p = sc(t.p);
    if (pc.grainLine) pc.grainLine = { a: sc(pc.grainLine.a), b: sc(pc.grainLine.b) };
  }
  // линия перегиба стойки — между точками на концах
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
  pc.grain(P(-half * 0.55, -stand * 0.5), P(half * 0.55, -stand * 0.5));
  pc.text(P(0, -stand * 0.55), 'середина спинки', { size: 0.28 });
  return pc;
}

/** Манжета: прямоугольник, длина = обхват запястья + прибавка, высота — по выбору. */
export function cuff(ctx, o) {
  const len = o.length;
  const h = o.height ?? 6;
  const pc = ctx.rect({ id: o.id || 'cuff', name: o.name || 'Манжета', qty: 2 }, len, h * 2);
  pc.guide([P(0, h), P(len, h)], { style: 'dashdot', label: 'сгиб' });
  pc.notch(P(len / 2, 0));
  pc.grain(P(len * 0.2, 1.5), P(len * 0.8, 1.5));
  return pc;
}

/** Планка застёжки: полоса, сложенная вдвое. */
export function placket(ctx, o) {
  const pc = ctx.rect({ id: o.id || 'placket', name: o.name || 'Планка застёжки', qty: 1 }, o.length, o.width ?? 7);
  pc.guide([P(0, (o.width ?? 7) / 2), P(o.length, (o.width ?? 7) / 2)], { style: 'dashdot', label: 'сгиб' });
  pc.grain(P(o.length * 0.2, 1.5), P(o.length * 0.8, 1.5));
  return pc;
}
