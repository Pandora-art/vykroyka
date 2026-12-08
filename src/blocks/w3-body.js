// Плечевая основа для группы W3 (женские топы, блузки, трикотаж, верхняя одежда).
//
// Это расширенная копия src/blocks/bodice.js: та же проверенная геометрия проймы и оката
// (поэтому втачной рукав из blocks/sleeve.js садится как надо), но добавлены возможности, которые
// нужны новым моделям:
//   • низ детали задаётся готовой координатой hemY (можно кроить и выше, и ниже талии);
//   • боковой разрез (sideSlit) — ниже разреза срез не стачивается, а подгибается;
//   • перед можно кроить как половинку на сгибе (fold) или как две зеркальные половинки со швом
//     по середине переда (pair) — для застёжек и запаха;
//   • сборка (gather) по низу, расширение книзу (flare), разные глубины горловины.
//
// Система координат: x = 0 — середина детали, y = 0 — уровень основания шеи на спинке, ось Y вниз.
// Прибавки — к ПОЛНЫМ обхватам.

import { P, clamp, dist } from '../core/geom.js';
import { spline } from '../core/curves.js';
import { armholeWidth } from './bodice.js';

/** Глубина проймы (линия груди) от уровня основания шеи, см. */
export const w3ArmDepth = (bust) => 0.2 * bust + 2.5;

/** Ширина проймы в чертеже (см). */
export const w3ArmWidth = (bust) => armholeWidth(bust);

/** Числа, общие для всех деталей одного изделия. */
export function w3Geom(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.eChest ?? 10;
  const eWaist = o.eWaist ?? 6;
  const eHip = o.eHip ?? 6;
  const GB = (m.bust + eChest) / 2;          // половина обхвата изделия по линии груди
  const yChest = w3ArmDepth(m.bust);
  const yWaist = Math.max(30, m.backLength - 1);
  const hemY = Math.max(yChest + 6, o.hemY ?? yWaist + m.waistToHip);
  const backW = m.backWidth / 2 + 0.6;
  const armW = w3ArmWidth(m.bust);
  const xSide = o.sideAt ? GB * o.sideAt : clamp(backW + armW / 2, GB * 0.42, GB * 0.62);
  const frontW = GB - xSide;
  const neckHalf = m.neck / 6 + 0.5 + (o.neckHalfAdd ?? 0);
  const neckRise = 2.2;
  // strapW — ширина плечевой лямки (майка): тогда пройма вырезана глубоко и начинается близко к шее
  const deep = o.strapW !== undefined;
  const shDx = deep ? o.strapW : m.shoulder * 0.94 + (o.dropShoulder ?? 0) - (o.shoulderInset ?? 0);
  const backSlope = 4.2 + 0.02 * (m.bust - 92) + (o.shoulderDrop ?? 0);
  const frontSlope = backSlope + 1.0;
  const waistQ = (m.waist + eWaist) / 4;
  const hipQ = (m.hip + eHip) / 4;
  return {
    deep, eChest, eWaist, eHip, GB, yChest, yWaist, hemY, backW, frontW, armW, xSide,
    neckHalf, neckRise, shDx, backSlope, frontSlope, waistQ, hipQ,
    yWaistBack: yWaist - 0.6, yWaistFront: yWaist + 0.4,
    shPtBack: P(neckHalf + shDx, -neckRise + backSlope),
    shPtFront: P(neckHalf + shDx, -0.5 + frontSlope),
  };
}

// ───────────── рёбра-кривые (общие для всех деталей) ─────────────

/** Горловина спинки: от середины (0, 0) к точке у плеча (neckHalf, −neckRise). */
export function neckCurveBack(pc, g, depth = 0, edge = 'neck') {
  pc.start(P(0, depth));
  pc.spline([P(g.neckHalf * 0.45, -g.neckRise * 0.55), P(g.neckHalf, -g.neckRise)], { edge, a0: 0 });
  return pc;
}

/** Горловина переда: от середины (0, depth) к точке у плеча (neckHalf, −0.5). */
export function neckCurveFront(pc, g, depth, edge = 'neck') {
  pc.start(P(0, Math.max(depth, 1.2)));
  pc.spline([P(g.neckHalf * 0.62, Math.max(depth, 1.2) * 0.42), P(g.neckHalf, -0.5)], { edge, a1: 275 });
  return pc;
}

/** Глубокая пройма майки: от внутренней точки плеча плавно вниз и наружу к подмышке. */
function deepArmhole(pc, g, sh, under, edge, front) {
  const dx = under.x - sh.x;
  const dy = under.y - sh.y;
  pc.spline(
    [P(sh.x + dx * 0.1, sh.y + dy * 0.4), P(sh.x + dx * (0.38 + 0.04 * front), sh.y + dy * 0.8), under],
    { edge, a0: 88, a1: 12 },
  );
  return pc;
}

/** Пройма спинки: от точки плеча вниз к подмышке (xSide, yChest). */
export function armholeCurveBack(pc, g, under, edge = 'armhole') {
  if (g.deep) return deepArmhole(pc, g, g.shPtBack, under, edge, 0);
  const sx = g.shPtBack.x, ux = under.x;
  pc.spline([P(sx + 0.55, g.yChest * 0.5), P(Math.max(g.backW + 1.7, sx + (ux - sx) * 0.55), under.y * 0.82), under], { edge, a0: 78, a1: 34 });
  return pc;
}

/** Пройма переда: от точки плеча вниз к подмышке (frontW, yChest). */
export function armholeCurveFront(pc, g, under, edge = 'armhole') {
  if (g.deep) return deepArmhole(pc, g, g.shPtFront, under, edge, 1);
  const sx = g.shPtFront.x, ux = under.x;
  pc.spline([P(sx + 0.7, g.yChest * 0.52), P(Math.max(g.frontW - 1.2, sx + (ux - sx) * 0.6), under.y * 0.85), under], { edge, a0: 82, a1: 36 });
  return pc;
}

/** Раскладка сужения по талии: сколько забрать боковым швом, сколько — вытачками. */
function splitWaist(free) {
  const n = free <= 4.2 ? 1 : free <= 8.4 ? 2 : 3;
  return { n, w: free / n };
}

/**
 * Лиф со спинкой и передом.
 *
 * o: {
 *   eChest, eWaist, eHip,   — прибавки к полным обхватам,
 *   hemY,                   — уровень низа деталей (см от линии основания шеи),
 *   darts,                  — вытачки на талии (по умолчанию да),
 *   flare,                  — дополнительное расширение книзу на сторону, см,
 *   neckFront, neckBack,    — глубины горловин,
 *   frontMode: 'fold' | 'pair',
 *   sideSlit,               — высота разреза по боку от низа, см (0 — без разреза),
 *   gather                   — коэффициент сборки по низу (1 — без сборки)
 * }
 * → { back, fronts, dims, matches, checks, notes }
 */
export function w3Bodice(ctx, o = {}) {
  const { m } = ctx;
  const g = w3Geom(ctx, o);
  const yBottom = g.hemY;
  // короткое изделие (низ выше линии талии): без талии и вытачек, боковой срез идёт прямо
  const cropped = yBottom < g.yWaist + 3;
  const darts = o.darts !== false && !cropped;
  const flare = o.flare ?? 0;
  const slit = cropped ? 0 : Math.max(0, o.sideSlit ?? 0);
  const ySlit = Math.max(g.yWaist + 2, yBottom - slit);
  const gather = clamp(o.gather ?? 1, 1, 2);

  const underY = g.yChest + Math.max(0, o.underDrop ?? 0);

  // ── спинка ──
  const backUnder = P(g.xSide, underY);
  const freeB = Math.max(0, g.xSide - g.waistQ);
  const takeB = freeB > 0.9 ? clamp(freeB * 0.4, 0.6, 2.6) : 0;
  const backWaistX = g.xSide - takeB;
  const backHipX = (Math.max(backWaistX, g.hipQ + 0.5) + flare) * gather;
  const sideLen = (under, waistX, yW, hipX, yB) =>
    dist(under, P(waistX, yW)) + dist(P(waistX, yW), P(hipX, yB));
  const tCrop = clamp((yBottom - g.yChest) / Math.max(1, g.yWaist - g.yChest), 0, 1);
  const backBottomX = cropped ? g.xSide - takeB * tCrop : backHipX;
  const backSideBase = cropped ? dist(backUnder, P(backBottomX, yBottom)) : sideLen(backUnder, backWaistX, g.yWaistBack, backHipX, yBottom);

  // ── перед ──
  const frontUnder = P(g.frontW, underY);
  const freeF = Math.max(0, g.frontW - g.waistQ);
  const takeF = freeF > 0.9 ? clamp(freeF * 0.4, 0.6, 2.6) : 0;
  const frontWaistX = g.frontW - takeF;
  let frontHipX = (Math.max(frontWaistX, g.hipQ - 0.5 + flare)) * gather;
  {
    // низ переда подбираем так, чтобы боковые швы переда и спинки были равны
    let best = frontHipX, bestErr = Infinity;
    const lo = Math.max(frontWaistX, 4);
    const hi = Math.max(frontWaistX, g.hipQ - 0.5 + flare) + 16;
    for (let i = 0; i <= 240; i++) {
      const hx = (lo + ((hi - lo) * i) / 240) * gather;
      const err = Math.abs(sideLen(frontUnder, frontWaistX, g.yWaistFront, hx, yBottom) - backSideBase);
      if (err < bestErr) { bestErr = err; best = hx; }
    }
    frontHipX = Math.max(frontWaistX * gather, best);
  }

  if (cropped) frontHipX = g.frontW - (g.xSide - backBottomX);
  const makeDarts = (waistX, yW, front) => {
    const w = Math.max(0, waistX - g.waistQ);
    if (!darts || w <= 0.7) return [];
    const { n, w: wd } = splitWaist(w);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.6 : i === 0 ? 0.42 : i === 1 ? 0.72 : 0.9;
      const x = Math.max(3.5, waistX * t);
      const len = front
        ? Math.min(yW - 4, Math.max(8, yW - (g.yChest + 2)))
        : Math.min(14, (yW - g.yChest) * 0.8);
      out.push({ x, w: wd, top: len, bottom: front ? Math.min(6, len * 0.5) : 3, yW });
    }
    return out;
  };

  const sideEdges = (pc, waistX, yW, hipX) => {
    if (!cropped) pc.line(P(waistX, yW), { edge: 'side' });
    if (slit > 0.5) {
      pc.line(P(hipX, ySlit), { edge: 'side' });
      pc.line(P(hipX, yBottom), { edge: 'slit', hem: true });
    } else {
      pc.line(P(hipX, yBottom), { edge: 'side' });
    }
    return pc;
  };

  const back = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true });
  neckCurveBack(back, g, 0);
  back.line(g.shPtBack, { edge: 'shoulder' });
  armholeCurveBack(back, g, backUnder);
  sideEdges(back, backWaistX, g.yWaistBack, cropped ? backBottomX : backHipX);
  back.line(P(0, yBottom), { edge: 'hem', hem: true });
  back.close({ edge: 'cb', fold: true });
  for (const d of makeDarts(backWaistX, g.yWaistBack, false)) {
    back.dart(P(d.x - d.w / 2, d.yW), P(d.x, d.yW - d.top), P(d.x + d.w / 2, d.yW));
  }
  back.notch(backUnder, 2);
  if (!cropped) back.notch(P(backWaistX, g.yWaistBack));
  if (slit > 0.5) back.notch(P(backHipX, ySlit));
  back.guide([P(0, g.yChest), P(g.xSide, g.yChest)], { style: 'dot', label: 'линия груди' });
  if (!cropped) back.guide([P(0, g.yWaist), P(backWaistX, g.yWaist)], { style: 'dot', label: 'линия талии' });
  back.grain(P(g.xSide * 0.5, g.yChest + 4), P(g.xSide * 0.5, Math.min(yBottom, g.yWaist) - 3));

  const neckFrontDepth = Math.max(g.neckHalf + 1.5, o.neckFront ?? g.neckHalf + 4);
  const neckV = o.neckV === true;
  const half = o.frontMode === 'pair';
  const lap = half ? Math.max(0, o.lap ?? 0) : 0;
  const buildFront = () => {
    const pc = ctx.piece({
      id: 'front',
      name: half ? 'Полочка' : 'Перед',
      qty: half ? 2 : 1,
      fold: !half,
      mirror: half,
      note: half ? (lap > 0 ? `Борт ${lap} см за линией середины — под пуговицы/кнопки` : 'Две зеркальные полочки, шов по середине переда') : undefined,
    });
    if (lap > 0) {
      pc.start(P(-lap, neckV ? neckFrontDepth : Math.max(neckFrontDepth, 1.2)));
      pc.line(P(0, neckV ? neckFrontDepth : Math.max(neckFrontDepth, 1.2)), { edge: 'neck' });
    }
    if (neckV) {
      if (!lap) pc.start(P(0, neckFrontDepth));
      pc.line(P(g.neckHalf, -0.5), { edge: 'neck' });
    } else if (lap > 0) {
      pc.spline([P(g.neckHalf * 0.62, Math.max(neckFrontDepth, 1.2) * 0.42), P(g.neckHalf, -0.5)], { edge: 'neck', a1: 275 });
    } else {
      neckCurveFront(pc, g, neckFrontDepth);
    }
    pc.line(g.shPtFront, { edge: 'shoulder' });
    armholeCurveFront(pc, g, frontUnder);
    sideEdges(pc, frontWaistX, g.yWaistFront, frontHipX);
    pc.line(P(-lap, yBottom), { edge: 'hem', hem: true });
    if (half) pc.close({ edge: 'cf', kind: 'seam', sa: o.cfSA ?? 1.5 });
    else pc.close({ edge: 'cf', fold: true });
    for (const d of makeDarts(frontWaistX, g.yWaistFront, true)) {
      const apexY = Math.min(d.yW - 6, g.yChest + 2);
      pc.dart(P(d.x - d.w / 2, d.yW), P(d.x, apexY), P(d.x + d.w / 2, d.yW));
    }
    pc.notch(frontUnder, 1);
    if (!cropped) pc.notch(P(frontWaistX, g.yWaistFront));
    if (slit > 0.5) pc.notch(P(frontHipX, ySlit));
    pc.guide([P(-lap, g.yChest), P(g.frontW, g.yChest)], { style: 'dot', label: 'линия груди' });
    if (lap > 0) pc.guide([P(0, 0), P(0, yBottom)], { style: 'dashdot', label: 'середина переда' });
    pc.grain(P(g.frontW * 0.5, g.yChest + 4), P(g.frontW * 0.5, Math.min(yBottom, g.yWaistFront) - 3));
    return pc;
  };
  const frontR = buildFront();
  const fronts = [frontR];

  const armBack = back.edgeLen('armhole');
  const armFront = frontR.edgeLen('armhole');

  const matches = [
    { a: 'front.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевые швы' },
    { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' },
  ];
  if (half) matches.push({ a: 'front.cf', b: 'front.cf', tol: 0.01, label: 'Шов середины переда (две полочки)' });

  const dartSum = (pc) => pc.guides.filter((x) => x.style === 'dart').reduce((a, x) => a + dist(x.pts[0], x.pts[2]), 0);
  const checks = [
    { name: 'Обхват по линии груди', got: 2 * (backUnder.x + frontUnder.x), want: m.bust + g.eChest, tol: 0.5 },
  ];
  if (darts) {
    checks.push({
      name: 'Обхват по талии (с вытачками)',
      got: 2 * (backWaistX - dartSum(back)) + 2 * (frontWaistX - dartSum(frontR)),
      want: m.waist + g.eWaist, tol: Math.max(2, 0.1 * (m.waist + g.eWaist)),
    });
  }
  checks.push({ name: 'Длина проймы (спинка + перед)', got: armBack + armFront, want: m.bust * 0.44 + 2, tol: 14 });

  const notes = [];
  if (slit > 0.5) notes.push(`Боковой разрез ${slit.toFixed(0)} см от низа; ниже разреза срез подгибается, не стачивается.`);

  return { back, fronts, dims: { ...g, cropped, yBottom, ySlit, backWaistX, frontWaistX, backHipX, frontHipX, armBack, armFront, neckFrontDepth, gather }, matches, checks, notes };
}
