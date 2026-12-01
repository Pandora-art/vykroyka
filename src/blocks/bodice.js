// Женская основа лифа (спинка + перед) — база для блузок, футболок, платьев, жакетов.
//
// Система координат детали: x = 0 — линия середины (сгиб переда / середина спинки), y = 0 — уровень точки
// основания шеи на спинке; ось Y вниз. Прибавки — к ПОЛНЫМ обхватам (см. blocks/ease.js).
//
// Построение:
//  1. Полуобхват с прибавкой GB = (ОГ + прибавка)/2. Ширина спинки до бокового шва — по мерке «ширина спины»/2,
//     ширина проймы ≈ ОГ/8 − 0,5, остальное — перед. Боковой шов чуть смещён к спинке.
//  2. Линия груди (глубина проймы) — 0,2·ОГ + 2,5 (для 46-го размера ≈ 21 см).
//  3. Горловина спинки: половина ширины ОШ/6 + 0,5, подъём 2,2 см; у переда та же ширина, глубина больше.
//  4. Плечо: падение 4,2 см на спинке, на переде на 1 см больше; длина — по мерке.
//  5. Пройма — J-образные кривые: от плеча почти вертикально вниз, к подмышке почти горизонтально.
//     Перед глубже. Длина оката рукава (blocks/sleeve.js) подбирается под эти проймы, поэтому они согласованы.
//  6. Талия: требуемое сужение делится на боковой шов и вытачки; ширина вытачек вычисляется так, чтобы
//     обхват по талии точно совпал с меркой (проверяется автотестом). Длина вытачек — по анатомии.
//  7. Боковые швы переда и спинки выравниваются по длине: подбирается величина сужения по талии на переде.
//  8. Ниже талии деталь может продолжаться до бёдер (платья, жакеты); есть расширение книзу (трапеция).
//
//   bodiceBlock(ctx, o) → { back, front, m:{…}, matches, checks }
//     o: { chestEase, waistEase, hipEase, length, darts, flare, hip, neckFront }

import { P, angleOf, clamp, dist } from '../core/geom.js';
import { spline } from '../core/curves.js';
import { bbox } from '../core/poly.js';
import { chestEase, waistEase, hipEase } from './ease.js';

/** Глубина проймы (линия груди) от линии основания шеи, см. */
export const armholeDepth = (bust) => 0.2 * bust + 2.5;

/** Ширина проймы в чертеже (см). */
export const armholeWidth = (bust) => clamp(bust / 8 - 0.5, 7.5, 17);

const sideLen = (under, waistX, yChest, yWaist, hipX, yBottom) =>
  dist(under, P(waistX, yWaist)) + dist(P(waistX, yWaist), P(hipX, yBottom));

/** Раскладка сужения по талии: сколько забрать боковым швом, сколько — вытачками. */
function splitWaist(free) {
  const n = free <= 4.2 ? 1 : free <= 8.4 ? 2 : 3;
  return { n, w: free / n };
}

export function bodiceBlock(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? chestEase('top', 'semi', 'woven');
  const eWaist = o.waistEase ?? waistEase('semi', 'woven');
  const eHip = o.hipEase ?? hipEase('dress', 'semi', 'woven');
  const darts = o.darts !== false;
  const GB = (m.bust + eChest) / 2;

  const yChest = armholeDepth(m.bust);
  const yWaist = Math.max(30, m.backLength - 1);
  const hipDrop = o.hip === false ? 0 : o.length ?? m.waistToHip;
  const yBottom = yWaist + hipDrop;
  const flare = o.flare ?? 0;

  const backW = m.backWidth / 2 + 0.6;
  const armW = armholeWidth(m.bust);
  const xSide = clamp(backW + armW / 2, GB * 0.42, GB * 0.62);
  const frontW = GB - xSide;

  const neckHalf = m.neck / 6 + 0.5;
  const neckRise = 2.2;
  const neckFrontDepth = Math.max(neckHalf + 1.5, o.neckFront ?? 0);
  const shDx = m.shoulder * 0.94;
  const backSlope = 4.2 + 0.02 * (m.bust - 92);
  const frontSlope = backSlope + 1.0;

  const waistQ = (m.waist + eWaist) / 4;
  const hipQ = (m.hip + eHip) / 4;

  const yWaistBack = yWaist - 0.6; // спинка чуть выше (посадка по фигуре)
  const yWaistFront = yWaist + 0.4;

  // ── спинка: сужение по талии = часть уходит в боковой шов, остальное в вытачки ──
  const backUnder = P(xSide, yChest);
  const freeB = Math.max(0, xSide - waistQ);
  const takeB = freeB > 0.9 ? clamp(freeB * 0.4, 0.6, 2.6) : 0;
  const backWaistX = xSide - takeB;
  const backHipX = Math.max(backWaistX, hipQ + 0.5) + flare;
  const backSideBase = sideLen(backUnder, backWaistX, yChest, yWaistBack, backHipX, yBottom);

  // ── перед: сужение по талии по той же логике ──
  const frontUnder = P(frontW, yChest);
  const freeF = Math.max(0, frontW - waistQ);
  const takeF = freeF > 0.9 ? clamp(freeF * 0.4, 0.6, 2.6) : 0;
  const frontWaistX = frontW - takeF;
  // положение низа переда подбираем так, чтобы боковые швы переда и спинки были равны
  let frontHipX = Math.max(frontWaistX, hipQ - 0.5 + flare);
  {
    let best = frontHipX, bestErr = Infinity;
    const lo = Math.max(frontWaistX, 4), hi = Math.max(frontWaistX, hipQ - 0.5 + flare) + 14;
    for (let i = 0; i <= 220; i++) {
      const hx = lo + ((hi - lo) * i) / 220;
      const err = Math.abs(sideLen(frontUnder, frontWaistX, yChest, yWaistFront, hx, yBottom) - backSideBase);
      if (err < bestErr) { bestErr = err; best = hx; }
    }
    frontHipX = Math.max(frontWaistX, best);
  }

  const makeDarts = (waistX, waistTarget, yW, front) => {
    const w = Math.max(0, waistX - waistTarget);
    if (!darts || w <= 0.7) return [];
    const { n, w: wd } = splitWaist(w);
    const out = [];
    for (let i = 0; i < n; i++) {
      // вытачки распределяем между серединой и боковым швом
      const t = n === 1 ? 0.6 : i === 0 ? 0.42 : i === 1 ? 0.72 : 0.9;
      const x = Math.max(3.5, waistX * t);
      const len = front ? Math.min(yW - 4, Math.max(8, yW - (yChest + 2))) : Math.min(14, (yW - yChest) * 0.8);
      out.push({ x, w: wd, top: len, bottom: front ? Math.min(6, len * 0.5) : 3 });
    }
    return out;
  };

  const buildBack = () => {
    const pc = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true });
    const shPt = P(neckHalf + shDx, -neckRise + backSlope);
    pc.start(P(0, 0));
    pc.spline([P(neckHalf * 0.45, -neckRise * 0.55), P(neckHalf, -neckRise)], { edge: 'neck', a0: 0 });
    pc.line(shPt, { edge: 'shoulder' });
    pc.spline([P(shPt.x + 0.55, yChest * 0.5), P(backW + 1.7, yChest * 0.82), backUnder], { edge: 'armhole', a0: 78, a1: 34 });
    pc.line(P(backWaistX, yWaistBack), { edge: 'side' });
    pc.line(P(backHipX, yBottom), { edge: 'side' });
    pc.line(P(0, yBottom), { edge: 'hem' });
    pc.close({ edge: 'cf', fold: true });
    for (const d of makeDarts(backWaistX, waistQ, yWaistBack, false)) {
      pc.dart(P(d.x - d.w / 2, yWaistBack), P(d.x, yWaistBack - d.top), P(d.x + d.w / 2, yWaistBack));
    }
    pc.notch(backUnder, 2);
    pc.guide([P(0, yChest), P(xSide, yChest)], { style: 'dot' });
    pc.text(P(xSide * 0.45, yChest - 0.7), 'линия груди', { size: 0.3 });
    pc.guide([P(0, yWaistBack), P(backWaistX, yWaistBack)], { style: 'dot' });
    pc.grain(P(xSide * 0.5, yChest + 4), P(xSide * 0.5, Math.min(yBottom, yWaistBack) - 3));
    return pc;
  };

  const buildFront = () => {
    const pc = ctx.piece({ id: 'front', name: 'Перед', qty: 1, fold: true });
    const shPt = P(neckHalf + shDx, -0.5 + frontSlope);
    pc.start(P(0, neckFrontDepth));
    pc.spline([P(neckHalf * 0.62, neckFrontDepth * 0.42), P(neckHalf, -0.5)], { edge: 'neck', a1: 275 });
    pc.line(shPt, { edge: 'shoulder' });
    pc.spline([P(shPt.x + 0.7, yChest * 0.52), P(frontW - 1.2, yChest * 0.85), frontUnder], { edge: 'armhole', a0: 82, a1: 36 });
    pc.line(P(frontWaistX, yWaistFront), { edge: 'side' });
    pc.line(P(frontHipX, yBottom), { edge: 'side' });
    pc.line(P(0, yBottom), { edge: 'hem' });
    pc.close({ edge: 'cf', fold: true });
    for (const d of makeDarts(frontWaistX, waistQ, yWaistFront, true)) {
      const apexY = Math.min(yWaistFront - 6, yChest + 2);
      pc.dart(P(d.x - d.w / 2, yWaistFront), P(d.x, apexY), P(d.x + d.w / 2, yWaistFront));
    }
    pc.notch(frontUnder, 1);
    pc.guide([P(0, yChest), P(frontW, yChest)], { style: 'dot' });
    pc.grain(P(frontW * 0.5, yChest + 4), P(frontW * 0.5, Math.min(yBottom, yWaistFront) - 3));
    return pc;
  };

  const back = buildBack();
  const front = buildFront();
  const shPtBack = P(neckHalf + shDx, -neckRise + backSlope);
  const shPtFront = P(neckHalf + shDx, -0.5 + frontSlope);
  const armBack = back.edgeLen('armhole');
  const armFront = front.edgeLen('armhole');
  const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);

  const checks = [{ name: 'Обхват по линии груди', got: 2 * (backUnder.x + frontUnder.x), want: m.bust + eChest, tol: 0.5 }];
  if (darts) {
    checks.push({
      name: 'Обхват по талии (с вытачками)',
      got: 2 * (backWaistX - dartSum(back)) + 2 * (frontWaistX - dartSum(front)),
      want: m.waist + eWaist, tol: Math.max(2, 0.1 * (m.waist + eWaist)),
    });
  }
  checks.push({ name: 'Длина проймы (спинка + перед)', got: armBack + armFront, want: m.bust * 0.44 + 2, tol: 14 });

  return {
    back,
    front,
    m: {
      GB, yChest, yWaist, yWaistBack, yWaistFront, yBottom, backW, armW, frontW, xSide, neckHalf, neckRise, neckFrontDepth,
      underBack: backUnder, underFront: frontUnder, armBack, armFront, eChest, eWaist, eHip, shPtBack, shPtFront, backSlope, frontSlope, shDx,
    },
    matches: [
      { a: 'front.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевые швы' },
      { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' },
    ],
    checks,
  };
}
