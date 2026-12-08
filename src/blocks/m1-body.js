// Мужская основа верха для группы M1: рубашки, куртки, пальто, жилеты, трикотаж.
//
// Отличия от src/blocks/mens.js (свои детали и формы):
//   • горловина на выбор: круглая, глубокая ( scoop), V-образная под застёжку;
//   • пройма на выбор: втачная (set-in), глубокая «маечная» (tank), свободная под спущенное плечо (drop);
//   • лацкан полочки (пиджак, пальто) — выкраивается цельнокроено с полочкой, как в настоящем крое:
//     линия перегиба идёт от точки перегиба у талии к точке горловины у плеча, срез лацкана отходит
//     наружу параллельно линии перегиба;
//   • рельеф полочки (полочка + бочок) — разрез по кривой от проймы к низу;
//   • кокетка спинки любой высоты, центральный шов спинки (шлица у пальто);
//   • расширение по низу (flare) и приталивание задаются моделью.
//
// Ось Y вниз, x = 0 — середина переда/спинки. Все размеры — по линии готового шва (без припусков).

import { P, clamp, dist, lerp } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { polyLength, pointAtLen } from '../core/poly.js';

/** Глубина проймы у мужской основы. */
export const m1ArmholeDepth = (bust, extra = 0) => 0.2 * bust + 3.5 + extra;

/** Точка на полилинии по доле её длины. */
const pointAt = (pts, f) => pointAtLen(pts, polyLength(pts) * clamp(f, 0, 1)).p;

/** Направление и внешняя нормаль линии перегиба лацкана (от точки перегиба к точке горловины). */
function rollLine(B, N) {
  const dx = N.x - B.x;
  const dy = N.y - B.y;
  const L = Math.hypot(dx, dy) || 1;
  const u = P(dx / L, dy / L); // вверх по линии перегиба
  const n = P(-u.y, u.x); // наружу (в сторону полочки)
  return { u, n, L };
}

/**
 * Основа верха.
 * o: {
 *   chestEase, length, armholeExtra, armholeStyle ('set-in'|'drop'|'tank'),
 *   neckFrontDepth, neckShape ('round'|'v'|'scoop'), neckBackDepth, neckBackRise,
 *   shoulderExt (спущенное плечо, см), waistTaper, hemFlare, sideShift, frontSlopeExtra,
 *   yoke (bool), yokeRatio (0.3–0.75), frontOpen (полочка с бортом, кроить 2), backSeam (средний шов спинки),
 *   lapel ({ width, height, notchY }) | null, relief ({ from (доля проймы от подмышки), hemX }) | null,
 *   backMaterial, frontNote
 * }
 * → { front, frontSide, back, yoke, lower, m, matches, checks, notes }
 */
export function m1Body(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? 12;
  const GB = (m.bust + eChest) / 2;

  const yChest = m1ArmholeDepth(m.bust, o.armholeExtra ?? 0);
  const yWaist = Math.max(32, m.backLength);
  const yBottom = Math.max(yWaist + 3, o.length ?? m.backLength + 18);
  const taper = clamp(o.waistTaper ?? 1.6, 0, 6);
  const flare = Math.max(0, o.hemFlare ?? 0);

  const backW = m.backWidth / 2 + 0.8;
  const armW = clamp(m.bust / 8 + 0.3, 8, 18);
  const xSide = clamp(backW + armW * 0.45 + (o.sideShift ?? 0), GB * 0.42, GB * 0.6);
  const frontW = Math.max(6, GB - xSide);

  const neckHalf = m.neck / 6 + 1;
  const neckRise = o.neckBackRise ?? 2.5;
  const neckBackDepth = o.neckBackDepth ?? 0;
  const drop = Math.max(0, o.shoulderExt ?? 0);
  const shDx = Math.max(2, m.shoulder * 0.93 + drop);
  const backSlope = 4.8 + 0.02 * (m.bust - 100) + drop * 0.34;
  const frontSlope = backSlope + (o.frontSlopeExtra ?? 1.0);
  const armStyle = o.armholeStyle || 'set-in';
  const neckShape = o.neckShape || 'round';
  const neckFrontDepth = o.neckFrontDepth ?? (neckShape === 'v' ? neckHalf + 12 : neckHalf + 1);

  // ── точки плеча ──
  const backNeckAdj = o.backNeckAdjust ?? 0;
  const shBack = P(neckHalf + shDx + backNeckAdj, -neckRise + backSlope);
  const shFront = P(neckHalf + shDx, -0.4 + frontSlope);

  // ── пройма ──
  const armholePts = (shPt, isFront) => {
    const bx = isFront ? frontW : xSide;
    if (armStyle === 'tank') {
      // глубокая «маечная» пройма: почти вертикально вниз от плеча, затем плавно к подмышке
      return spline(
        [shPt, P(Math.max(bx * 0.55, shPt.x - 1.2), yChest * 0.42), P(bx * 0.9, yChest * 0.76), P(bx, yChest)],
        { a0: 100, a1: 26 },
      );
    }
    if (armStyle === 'drop') {
      // спущенное плечо: пройма плавной наклонной дугой, без подрезки у подмышки
      const dx = bx - shPt.x;
      return spline(
        [shPt, P(shPt.x + dx * 0.12, yChest * 0.4), P(shPt.x + dx * 0.55, yChest * 0.8), P(bx, yChest)],
        { a0: 88, a1: 90 - clamp(dx * 4, 10, 52) },
      );
    }
    const dx = bx - shPt.x;
    return isFront
      ? spline([shPt, P(shPt.x + 0.9, yChest * 0.52), P(bx - clamp(dx * 0.12, 1.2, 2.5), yChest * 0.85), P(bx, yChest)], { a0: 82, a1: 90 - clamp(dx * 3, 25, 50) })
      : spline([shPt, P(shPt.x + Math.min(0.8, dx * 0.2), yChest * 0.5), P(bx - clamp(dx * 0.35, 1.0, 2.6), yChest * 0.84), P(bx, yChest)], { a0: 80, a1: 90 - clamp(dx * 5, 25, 50) });
  };
  const armBack = armholePts(shBack, false);
  const armFront = armholePts(shFront, true);

  // ── боковой шов и низ ──
  const backWaistX = Math.max(2.5, xSide - taper);
  const frontWaistX = Math.max(2.5, frontW - taper);
  const backHemX = Math.max(2.5, xSide - taper * 0.4 + flare);
  const frontHemX = Math.max(2.5, frontW - taper * 0.4 + flare);

  // ── кокетка спинки ──
  const hemO = o.hemSeam ? { edge: 'hem' } : { edge: 'hem', hem: true };
  // низ: прямой или скруглённый («хвост» рубашки): у бокового шва высота та же, к середине опускается на hemCurve
  const hemCurve = Math.max(0, o.hemCurve ?? 0);
  const hemTo = (xFrom, k, xTo = 0) => (hemCurve > 0.05
    ? spline([P(xFrom, yBottom), P(xFrom * 0.5 + xTo * 0.5, yBottom + hemCurve * k * 0.78), P(xTo, yBottom + hemCurve * k)], { a0: 175, a1: 180 })
    : [P(xFrom, yBottom), P(xTo, yBottom)]);
  const yokeY = o.yoke ? clamp(yChest * (o.yokeRatio ?? 0.5), 6, yChest * 0.8) : null;

  const crossIdx = (() => {
    for (let i = 1; i < armBack.length; i++) {
      const a = armBack[i - 1];
      const b = armBack[i];
      if (a.y <= yokeY && b.y >= yokeY) {
        const t = (yokeY - a.y) / (b.y - a.y || 1);
        return { i, p: P(a.x + (b.x - a.x) * t, yokeY) };
      }
    }
    return { i: Math.floor(armBack.length / 2), p: P(backW, yokeY) };
  })();
  const armUpper = armBack.slice(0, crossIdx.i).concat([crossIdx.p]);
  const armLower = [crossIdx.p].concat(armBack.slice(crossIdx.i));

  // ── спинка ──
  const buildBack = (fromYoke) => {
    const pc = ctx.piece({
      id: fromYoke ? 'back-lower' : 'back',
      name: fromYoke ? 'Спинка (нижняя часть)' : 'Спинка',
      qty: o.backSeam ? 2 : 1,
      fold: !o.backSeam,
      mirror: !!o.backSeam,
      material: o.backMaterial || 'main',
      note: o.backSeam ? 'Средний шов спинки; у пальто — шлица' : '',
    });
    if (fromYoke) {
      pc.start(P(0, yokeY));
      pc.line(P(crossIdx.p.x, yokeY), { edge: 'yoke' });
      pc.path(armLower.slice(1), { edge: 'armhole' });
      pc.line(P(backWaistX, yWaist), { edge: 'side' });
      pc.line(P(backHemX, yBottom), { edge: 'side' });
      pc.path(hemTo(backHemX, 1), hemO);
      pc.close({ edge: 'cb', fold: !o.backSeam });
      pc.notch(P(backW * 0.75, yokeY));
      pc.grain(P(xSide * 0.45, yokeY + 5), P(xSide * 0.45, yBottom - 4));
      return pc;
    }
    pc.start(P(0, neckBackDepth));
    pc.spline([P(neckHalf * 0.45, neckBackDepth - neckRise * 0.55), P(neckHalf, neckBackDepth - neckRise)], { edge: 'neck', a0: 0 });
    pc.line(shBack, { edge: 'shoulder' });
    pc.path(armBack.slice(1), { edge: 'armhole' });
    pc.line(P(backWaistX, yWaist), { edge: 'side' });
    pc.line(P(backHemX, yBottom), { edge: 'side' });
    pc.path(hemTo(backHemX, 1), hemO);
    pc.close({ edge: 'cb', fold: !o.backSeam });
    pc.notch(P(xSide, yChest), 2);
    pc.notch(P(backWaistX, yWaist));
    pc.guide([P(0, yChest), P(xSide, yChest)], { style: 'dot', label: 'линия груди' });
    pc.guide([P(0, yWaist), P(backWaistX, yWaist)], { style: 'dot' });
    pc.grain(P(xSide * 0.45, yChest + 5), P(xSide * 0.45, yBottom - 4));
    return pc;
  };

  const back = buildBack(false);

  const yoke = o.yoke
    ? (() => {
      const pc = ctx.piece({ id: 'yoke', name: 'Кокетка спинки', qty: o.yokeQty ?? (o.backSeam ? 2 : 1), fold: !o.backSeam, mirror: !!o.backSeam });
      pc.start(P(0, neckBackDepth));
      pc.spline([P(neckHalf * 0.45, neckBackDepth - neckRise * 0.55), P(neckHalf, neckBackDepth - neckRise)], { edge: 'neck', a0: 0 });
      pc.line(shBack, { edge: 'shoulder' });
      pc.path(armUpper.slice(1), { edge: 'armhole' });
      pc.line(P(0, yokeY), { edge: 'yoke' });
      pc.close({ edge: 'cb', fold: !o.backSeam });
      pc.notch(P((crossIdx.p.x) * 0.5, yokeY));
      pc.grain(P(xSide * 0.4, 3), P(xSide * 0.4, Math.max(6, yokeY - 3)));
      return pc;
    })()
    : null;
  const lower = o.yoke ? buildBack(true) : null;

  // ── полочка ──
  const ov = o.frontOpen ? (o.overlap ?? 0) : 0; // выступ борта за линию середины (для застёжки на пуговицах)
  const xcf = -ov;
  const cfO = o.cfEdge || { edge: 'cf', fold: !o.frontOpen };
  const Npt = P(neckHalf, -0.4);

  const neckFrontPts = neckShape === 'v'
    ? [Npt]
    : spline(
      [P(xcf, neckFrontDepth), P(xcf + (neckHalf - xcf) * (neckShape === 'scoop' ? 0.8 : 0.6), neckFrontDepth * (neckShape === 'scoop' ? 0.42 : 0.4)), Npt],
      { a0: 0, a1: 275 },
    ).slice(1);

  // лацкан: B — точка перелома на борту, N — точка у плеча, T — самая широкая точка, M — угол выреза, G — конец воротника
  const lapel = o.lapel
    ? (() => {
      const B = P(xcf, o.lapel.breakY ?? Math.max(yWaist - 1, yChest + 4));
      const W = o.lapel.width ?? 8.5;
      const dx = Npt.x - B.x;
      const dy = Npt.y - B.y;
      const L = Math.hypot(dx, dy) || 1;
      const u = P(dx / L, dy / L); // вдоль линии перегиба вверх
      const nL = P(u.y, -u.x); // от линии перегиба наружу (к борту)
      const at = (s, k) => P(B.x + u.x * s + nL.x * k, B.y + u.y * s + nL.y * k);
      const gorge = o.lapel.gorge ?? 6.5;
      const G = at(L - gorge, 3.6);
      const M = at(L - gorge - 1.0, 3.6 + W * 0.36);
      const T = at(L * 0.52, W);
      return { B, N: Npt, G, M, T, W, u, nL, L };
    })()
    : null;

  // рельеф: разрез полочки от проймы до низа
  const relief = o.relief
    ? (() => {
      const f = clamp(o.relief.from ?? 0.4, 0.15, 0.85);
      const top = pointAt(armFront.slice().reverse(), f);
      const hemX = clamp(o.relief.hemX ?? (xcf + frontW) * 0.7, 3, frontW * 0.9);
      const waistX = clamp(o.relief.waistX ?? (top.x + hemX) / 2 - 0.5, 3, frontW);
      const cut = spline([top, P(waistX, yWaist), P(hemX, yBottom)], { a0: 98, a1: 92, k: 0.3 });
      return { top, hemX, cut };
    })()
    : null;

  const buildFront = () => {
    const pc = ctx.piece({
      id: 'front',
      name: o.frontOpen ? 'Полочка' : 'Перед',
      qty: o.frontOpen ? 2 : 1,
      fold: !o.frontOpen,
      mirror: !!o.frontOpen,
      note: o.frontNote || '',
    });
    if (lapel) {
      pc.start(lapel.B);
      pc.lines([lapel.T, lapel.M, lapel.G], { edge: 'lapel' });
      pc.line(lapel.N, { edge: 'gorge' });
    } else {
      pc.start(P(xcf, neckFrontDepth));
      pc.path(neckFrontPts, { edge: 'neck' });
    }
    pc.line(shFront, { edge: 'shoulder' });
    if (relief) {
      pc.path(armFront.filter((p) => p.y < relief.top.y - 0.01).concat([relief.top]), { edge: 'armhole' });
      pc.path(relief.cut.slice(1), { edge: 'relief' });
    } else {
      pc.path(armFront.slice(1), { edge: 'armhole' });
      pc.line(P(frontWaistX, yWaist), { edge: 'side' });
      pc.line(P(frontHemX, yBottom), { edge: 'side' });
    }
    const hemFrom = relief ? relief.hemX : frontHemX;
    const hemF = o.hemSeamFront ? { edge: 'hem' } : hemO;
    if (o.hemPoint > 0) pc.path([P(hemFrom, yBottom), P(xcf, yBottom + o.hemPoint)], hemF);
    else pc.path(hemTo(hemFrom, 0.55, xcf), hemF);
    pc.close(cfO);
    pc.notch(P(frontW, yChest), 1);
    if (relief) pc.notch(relief.top, 2);
    else pc.notch(P(frontWaistX, yWaist));
    pc.guide([P(xcf, yChest), P(frontW, yChest)], { style: 'dot', label: 'линия груди' });
    if (o.frontOpen) pc.guide([P(0, 0), P(0, yBottom)], { style: 'dashdot', label: 'середина переда' });
    if (lapel) {
      pc.guide([lapel.B, lapel.N], { style: 'dashdot', label: 'линия перегиба лацкана' });
      pc.notch(lapel.G, 2);
    }
    pc.grain(P(frontW * 0.45, yChest + 5), P(frontW * 0.45, yBottom - 4));
    return pc;
  };

  const front = buildFront();
  const armFrontLen = armFront ? polyLength(armFront) : 0;

  let frontBok = null;
  if (relief) {
    const bp = ctx.piece({ id: 'front-side', name: 'Бочок полочки', qty: 2, mirror: true });
    bp.start(relief.top);
    bp.path(armFront.filter((p) => p.y > relief.top.y + 0.01), { edge: 'armhole' });
    bp.line(P(frontWaistX, yWaist), { edge: 'side' });
    bp.line(P(frontHemX, yBottom), { edge: 'side' });
    bp.line(P(relief.hemX, yBottom), hemO);
    bp.path(relief.cut.slice().reverse().slice(1), { edge: 'relief' });
    bp.close();
    bp.notch(relief.top, 2);
    bp.notch(P(frontWaistX, yWaist));
    bp.grain(P((relief.hemX + frontHemX) * 0.5, yWaist + 4), P((relief.hemX + frontHemX) * 0.5, yBottom - 3));
    frontBok = bp;
  }


  const matches = [
    { a: 'front.shoulder', b: `${o.yoke ? 'yoke' : 'back'}.shoulder`, tol: 1.2, label: 'Плечевые швы' },
    { a: `${frontBok ? 'front-side' : 'front'}.side`, b: `${o.yoke ? 'back-lower' : 'back'}.side`, tol: 0.9, label: 'Боковые швы' },
  ];
  if (o.yoke) matches.push({ a: 'yoke.yoke', b: 'back-lower.yoke', tol: 0.4, label: 'Кокетка ↔ спинка' });
  if (frontBok) {
    matches.push({ a: 'front.relief', b: 'front-side.relief', tol: 0.3, label: 'Рельеф полочки' });
    matches.push({ a: 'front-side.side', b: `${o.yoke ? 'back-lower' : 'back'}.side`, tol: 0.9, label: 'Боковые швы (бочок)' });
  }

  const checks = [
    { name: 'Обхват по линии груди', got: 2 * (xSide + frontW), want: m.bust + eChest, tol: 0.5 },
    { name: 'Длина проймы (спинка + перед)', got: back.edgeLen('armhole') + armFrontLen, want: m.bust * 0.44 + 3, tol: 10 },
    { name: 'Длина изделия от плеча', got: yBottom, want: o.length ?? yBottom, tol: 0.5 },
  ];

  return {
    front,
    frontSide: frontBok,
    back,
    yoke,
    lower,
    lapel,
    relief,
    m: {
      GB, yChest, yWaist, yBottom, yokeY, backW, armW, frontW, xSide, neckHalf, neckRise,
      neckFrontDepth, neckBackDepth, backWaistX, frontWaistX, backHemX, frontHemX,
      armBack: back.edgeLen('armhole'), armFront: armFrontLen,
      eChest, shBack, shFront, lapel, xcf,
    },
    matches,
    checks,
    notes: [],
  };
}

/**
 * Майка: полочка и спинка с бретелями и глубокой проймой.
 * o: { chestEase, length, neckFrontDepth, neckBackDepth, strapWidth, armholeExtra, racerBack }
 */
export function m1TankBody(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? 0;
  const GB = (m.bust + eChest) / 2;
  const yChest = m1ArmholeDepth(m.bust, (o.armholeExtra ?? 4) + 2);
  const yWaist = Math.max(30, m.backLength);
  const yBottom = Math.max(yWaist + 2, o.length ?? m.backLength + 14);
  const backW = m.backWidth / 2 + 0.3;
  const xSide = clamp(backW + 2.6, GB * 0.42, GB * 0.57);
  const frontW = Math.max(6, GB - xSide);
  const neckHalf = m.neck / 6 + 0.4;
  const strapW = o.strapWidth ?? 6;
  const shY = -1.6;
  const shOut = P(neckHalf + strapW, shY); // наружная точка бретели
  const taper = clamp(o.waistTaper ?? 1.2, 0, 4);

  const armhole = (bx) => {
    const dx = bx - shOut.x;
    return spline(
      [shOut, P(shOut.x + dx * 0.1, yChest * 0.4), P(shOut.x + dx * 0.6, yChest * 0.8), P(bx, yChest)],
      { a0: 98, a1: 90 - clamp(dx * 4, 14, 55) },
    );
  };

  const backArm = armhole(xSide);
  const frontArm = armhole(frontW);
  const backWaistX = Math.max(2, xSide - taper);
  const frontWaistX = Math.max(2, frontW - taper);

  const back = (() => {
    const pc = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true });
    const neckBack = o.neckBackDepth ?? (neckHalf * 0.5);
    pc.start(P(0, neckBack));
    pc.spline([P(neckHalf * 0.5, neckBack - 0.9), P(neckHalf, -1.2)], { edge: 'neck', a0: 0 });
    pc.line(P(neckHalf + strapW, shY), { edge: 'strap' });
    pc.path(backArm.slice(1), { edge: 'armhole' });
    pc.line(P(backWaistX, yWaist), { edge: 'side' });
    pc.line(P(backWaistX, yBottom), { edge: 'side' });
    pc.line(P(0, yBottom), { edge: 'hem', hem: true });
    pc.close({ edge: 'cb', fold: true });
    pc.notch(P(xSide, yChest), 2);
    pc.notch(P(neckHalf + strapW * 0.5, shY));
    pc.grain(P(xSide * 0.45, yChest + 5), P(xSide * 0.45, yBottom - 4));
    return pc;
  })();

  const front = (() => {
    const pc = ctx.piece({ id: 'front', name: 'Перед', qty: 1, fold: true });
    const nfd = o.neckFrontDepth ?? (neckHalf + 5);
    pc.start(P(0, nfd));
    if (o.neckStyle === 'v') pc.line(P(neckHalf, -1.2), { edge: 'neck' });
    else pc.spline([P(neckHalf * 0.62, nfd * 0.38), P(neckHalf, -1.2)], { edge: 'neck', a0: 0, a1: 272 });
    pc.line(P(neckHalf + strapW, shY), { edge: 'strap' });
    pc.path(frontArm.slice(1), { edge: 'armhole' });
    pc.line(P(frontWaistX, yWaist), { edge: 'side' });
    pc.line(P(frontWaistX, yBottom), { edge: 'side' });
    pc.line(P(0, yBottom), { edge: 'hem', hem: true });
    pc.close({ edge: 'cf', fold: true });
    pc.notch(P(frontW, yChest), 1);
    pc.notch(P(neckHalf + strapW * 0.5, shY));
    pc.grain(P(frontW * 0.45, yChest + 5), P(frontW * 0.45, yBottom - 4));
    return pc;
  })();

  return {
    front,
    back,
    m: {
      GB, yChest, yWaist, yBottom, frontW, xSide, neckHalf, strapW,
      armFront: front.edgeLen('armhole'), armBack: back.edgeLen('armhole'),
      eChest,
    },
    matches: [{ a: 'front.side', b: 'back.side', tol: 0.8, label: 'Боковые швы' }],
    checks: [
      { name: 'Обхват по линии груди', got: 2 * (xSide + frontW), want: m.bust + eChest, tol: 0.5 },
      { name: 'Длина изделия от плеча', got: yBottom, want: o.length ?? yBottom, tol: 0.5 },
    ],
    notes: [],
  };
}
