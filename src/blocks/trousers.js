// Основа брюк: перед и спинка одной штанины (правая; левая — зеркально), без пояса.
//
// Система координат детали: линия сгиба штанины («стрелка», нить) — вертикаль x = 0; боковой шов слева (x<0),
// шаговый шов справа (x>0); линия талии — сверху (y≈0), линия бёдер y = hipY, уровень шага y = D, колено y = yKnee, низ y = L.
//
// Построение (всё от мерок и прибавок):
//  • Четверть бёдер H4 = (ОБ + прибавка)/4. Перед уже спинки на δ (1 см): ширина по линии бёдер F = H4 − δ, B = H4 + δ.
//  • Глубина шага D = посадка (rise) + прибавка на комфорт − (опускание пояса); уровень колена — посередине между шагом и низом (немного выше).
//  • Суммарный «выступ шага» (спереди fe + сзади be) выбирается из обхвата бедра: обхват штанины на уровне шага = бедро + прибавка = 2·H4 + fe + be.
//    Перед: fe ≈ 1/3, спинка: be ≈ 2/3. Шаговая кривая переда — короткая «крючком», спинки — глубокая, начинается у линии бёдер.
//  • Линия талии: у переда горизонтальна, у спинки поднимается к среднему шву на 2 см; средний шов спинки наклонён наружу на slopeOut (≈2,5 см) — «посадка» ягодиц.
//  • Талия: четверть обхвата Cw/4 (перед −δ, спинка +δ). Сужение «бёдра−талия» распределяется между боковым швом (≤ 2,5 см), вытачками и наклоном среднего шва спинки.
//  • Боковой шов — плавная кривая через талию, бёдра, колено и низ; шаговый шов — через шаг, колено и низ. Низ перпендикулярен нитке.
//  • Длины боковых и шаговых швов переда и спинки равны (шаговая точка спинки подгоняется по высоте).
//
// Главные функции:
//   trouserDims(ctx, o)    → числа (четверти, шаг, вытачки …)
//   trouserLegs(ctx, o)    → { front, back, dims, matches, checks } — детали (по одной на штанину)
//   trouserBand(ctx, o)    → пояс (через waistband из skirt.js)

import { P, angleOf, clamp, dist } from '../core/geom.js';
import { tangentCurve, spline } from '../core/curves.js';
import { widthAtY, bbox, polyLength } from '../core/poly.js';
import { distributeDarts, dartFractions } from './skirt.js';

const EASE_D = { fitted: 0.5, semi: 1.2, loose: 2.5 };

function yAtXpoly(pts, x) {
  // y кривой/линии при заданном x (первое пересечение вертикали)
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if ((a.x <= x && b.x >= x) || (b.x <= x && a.x >= x)) {
      const t = Math.abs(b.x - a.x) < 1e-9 ? 0 : (x - a.x) / (b.x - a.x);
      return a.y + (b.y - a.y) * t;
    }
  }
  return pts[0].y;
}

/**
 * Числа для основы брюк.
 * o: { length (по боковому шву от линии талии до низа), hipEase, thighEase, depthEase | fit ('fitted'|'semi'|'loose'), waistEase, waistDrop,
 *      kneeC, hemC (полные обхваты штанины по колену и по низу), elasticWaist (без вытачек, верх по бёдрам), slopeOut, backRise }
 */
export function trouserDims(ctx, o) {
  const { m } = ctx;
  const drop = o.waistDrop ?? 0;
  const hh = m.waistToHip;
  const hipY = Math.max(9, hh - drop);
  const eH = o.hipEase ?? 7;
  const eT = o.thighEase ?? eH + 1;
  const eD = o.depthEase ?? EASE_D[o.fit || 'semi'];
  const waistBase = drop >= 0 ? m.waist + (m.hip - m.waist) * Math.min(1, drop / hh) : m.waist - 0.8 * drop;
  let Cw = waistBase + (o.waistEase ?? 1.5);
  let Ch = m.hip + eH;
  Ch = Math.max(Ch, Cw + 2);
  Cw = Math.min(Cw, Ch);
  const H4 = Ch / 4;
  const delta = 1.0;
  const F = H4 - delta;
  const B = H4 + delta;
  const D = Math.max(hipY + 5, m.rise + eD - drop);
  const L = Math.max(o.length, D + 8);
  const Tc = m.thigh + eT;
  const sumFork = clamp(Tc - 2 * H4, Math.max(4, 0.06 * m.hip), 0.2 * m.hip);
  const fe = 0.33 * sumFork;
  const be = sumFork - fe;
  const yKnee = D + (L - D) / 2 - 3;
  const elastic = !!o.elasticWaist;
  const R = (Ch - Cw) / 4;
  const slopeOut = elastic ? 0 : o.slopeOut ?? 2.5;
  const backRise = o.backRise ?? (elastic ? 3 : 2);
  // распределение: боковое сужение s, вытачки спереди/сзади
  let s = elastic ? 0 : clamp(0.28 * R, 0.5, 2.5);
  const dF = elastic ? 0 : Math.max(0, R - s);
  const dB = elastic ? 0 : Math.max(0, R + slopeOut - s);
  const nF = dF < 0.8 ? 0 : dF <= 3.8 ? 1 : 2;
  const nB = dB < 0.8 ? 0 : dB <= 3.8 ? 1 : 2;
  const kneeC = o.kneeC ?? m.knee + 8;
  const hemC = o.hemC ?? kneeC - 3;
  return {
    Cw, Ch, H4, delta, F, B, fe, be, sumFork, Fc: F + fe, Bc: B + be, D, hipY, L, yKnee, R, s, slopeOut, backRise, elastic,
    dF, dB, nF, nB, dFw: nF ? dF / nF : 0, dBw: nB ? dB / nB : 0,
    kneeF: kneeC / 2 - delta, kneeB: kneeC / 2 + delta, hemF: hemC / 2 - delta, hemB: hemC / 2 + delta,
    waistDrop: drop,
  };
}

/**
 * Одна деталь штанины (перед или спинка).
 * kind: 'front' | 'back'; extra: { forkDy (смещение шаговой точки по высоте), sideDy (смещение боковой точки талии) }
 */
function buildLeg(ctx, kind, d, o, extra = {}) {
  const front = kind === 'front';
  const wHip = front ? d.F : d.B;
  const fork = front ? d.fe : d.be;
  const Wc = wHip + fork;
  const xSide = -Wc / 2;
  const xFork = Wc / 2;
  const kneeW = front ? d.kneeF : d.kneeB;
  const hemW = front ? d.hemF : d.hemB;
  const yFork = d.D + (extra.forkDy || 0);
  const xCB = xSide + wHip;
  const nD = front ? d.nF : d.nB;
  const dartW = front ? d.dFw : d.dBw;
  const xWS = xSide + d.s;
  const xCW = front ? xCB : xCB + d.slopeOut;
  const yCW = front ? 0 : -d.backRise;
  const ySW = extra.sideDy || 0;
  const pc = ctx.piece({
    id: kind, name: front ? 'Перед брюк' : 'Спинка брюк', qty: 2, mirror: true,
  });
  const topSA = o.topSA;
  // боковой шов: талия → бёдра → колено → низ
  const side = spline([P(xSide, d.hipY), P(-kneeW / 2, d.yKnee), P(-hemW / 2, d.L)], { }) ;
  const sideFull = [P(xWS, ySW)].concat(spline([P(xWS, ySW), P(xSide, d.hipY), P(-kneeW / 2, d.yKnee), P(-hemW / 2, d.L)], {}).slice(1));
  // шаговая кривая и средний шов
  // начало шаговой кривой не должно выходить за низ штанины (важно для коротких шорт)
  const yS = Math.min(d.L - 3.5, Math.max(d.hipY, d.D - (front ? clamp(2 * d.fe + 1, 7, 11) : clamp(d.be + 0.5, 8, 12))));
  const P1 = P(xCB, yS);
  const Fk = P(xFork, yFork);
  const slantAng = angleOf(P(xCW, yCW), P1);
  const crotch = front
    ? tangentCurve(P1, Fk, 90, 8, 0.5, 0.35)
    : tangentCurve(P1, Fk, slantAng, 8, 0.36, 0.5);
  const inseam = spline([P(kneeW / 2, d.yKnee), P(hemW / 2, d.L)], { a0: angleOf(Fk, P(kneeW / 2, d.yKnee)) });
  pc.start(P(xWS, ySW));
  pc.line(P(xCW, yCW), { edge: 'waist', ...(topSA !== undefined ? { sa: topSA } : {}) });
  pc.line(P1, { edge: 'rise' });
  pc.path(crotch, { edge: 'rise' });
  pc.path([Fk, ...inseam], { edge: 'inseam' });
  pc.line(P(-hemW / 2, d.L), { edge: 'hem', hem: true });
  pc.path(sideFull.slice().reverse(), { edge: 'side' });
  pc.close({ edge: 'side' });

  // вытачки на линии талии (между боковой точкой и серединой)
  const wy = (x) => ySW + (yCW - ySW) * ((x - xWS) / (xCW - xWS));
  const fr = nD === 1 ? [0.42] : [0.3, 0.64];
  const lens = front ? [9, 8] : [12, 10.5];
  for (let i = 0; i < nD; i++) {
    const xi = xCW - fr[i] * (xCW - xWS);
    const len = Math.min(lens[i], d.hipY - (front ? 8 : 5));
    pc.dart(P(xi - dartW / 2, wy(xi - dartW / 2)), P(xi, wy(xi) + len), P(xi + dartW / 2, wy(xi + dartW / 2)));
  }
  // пометки
  pc.notch(P(xSide, d.hipY), front ? 1 : 2);
  pc.notch(P(-kneeW / 2, d.yKnee));
  pc.notch(P(kneeW / 2, d.yKnee));
  pc.guide([P(xSide, d.hipY), P(xCB, d.hipY)], { style: 'dot' });
  pc.text(P((xSide + xCB) / 2, d.hipY - 0.6), 'линия бёдер', { size: 0.3 });
  pc.guide([P(xSide, d.D), P(xFork, d.D)], { style: 'dot' });
  pc.text(P(xSide + 4, d.D - 0.6), 'линия шага', { size: 0.3 });
  pc.guide([P(-kneeW / 2, d.yKnee), P(kneeW / 2, d.yKnee)], { style: 'dot' });
  pc.text(P(-kneeW / 2 + 2.2, d.yKnee - 0.6), 'колено', { size: 0.3 });
  pc.grain(P(0, d.hipY + 4), P(0, d.L - 8));
  return { pc, sideLen: polyLength(sideFull), inseamLen: polyLength([Fk, ...inseam]), wy };
}

/**
 * Перед и спинка одной штанины.
 * Возвращает { front, back, dims, matches, checks }.
 */
export function trouserLegs(ctx, o) {
  const d = trouserDims(ctx, o);
  const f = buildLeg(ctx, 'front', d, o);
  // подгоняем спинку: шаговая точка по высоте (длина шагового шва) и боковая точка талии (длина бокового шва)
  let extra = { forkDy: 0, sideDy: 0 };
  let b = buildLeg(ctx, 'back', d, o, extra);
  for (let i = 0; i < 8; i++) {
    extra = { forkDy: extra.forkDy + (b.inseamLen - f.inseamLen), sideDy: extra.sideDy + (b.sideLen - f.sideLen) };
    b = buildLeg(ctx, 'back', d, o, extra);
  }
  const front = f.pc;
  const back = b.pc;
  const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
  const waistExt = (pc) => bbox(pc.edgePts('waist')).w;
  const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
  const checks = [
    { name: 'Обхват по линии бёдер готовых брюк', got: 2 * (hipW(front) + hipW(back)), want: d.Ch, tol: 0.5 },
    { name: 'Обхват по линии талии (с вытачками)', got: 2 * (waistExt(front) - dartSum(front)) + 2 * (waistExt(back) - dartSum(back)), want: d.Cw, tol: Math.max(1.5, d.Cw * 0.04) },
    { name: 'Длина шаговой линии (перед+спинка) разумна', got: front.edgeLen('rise') + back.edgeLen('rise'), want: 2 * d.D + 12, tol: 10 },
  ];
  const matches = [
    { a: 'front.side', b: 'back.side', tol: 0.4, label: 'Боковые срезы' },
    { a: 'front.inseam', b: 'back.inseam', tol: 0.6, label: 'Шаговые срезы' },
  ];
  return { front, back, dims: d, matches, checks };
}
