// Брючная основа группы M2 (мужские брюки, чиносы, джинсы, карго, шорты).
//
// Отличается от базовой основы src/blocks/trousers.js тем, что умеет:
//  • складки спереди вместо вытачек (защипы/мягкие складки, заложенные в вытачку);
//  • произвольное число вытачек спереди и сзади (у джинсов спереди вытачек нет);
//  • «стрелку» — заутюженную линию по центру штанины;
//  • надсечку на гульфике (к точке начала шаговой кривой) и на середине низа — для симметричной втачки пояса;
//  • отдельный вид верха: резинка (верх под резинку) или притачной пояс;
//  • пометки для входа в карман (косой карман по переду) и для накладного кармана.
//
// Система координат детали: нить (стрелка) — вертикаль x = 0; боковой шов слева (x<0), шаговый справа (x>0);
// линия талии сверху, низ y = L. Всё в сантиметрах, ось Y вниз.

import { P, angleOf, clamp, dist, rotate, lerp, intersectLines, norm, sub } from '../core/geom.js';
import { tangentCurve, spline } from '../core/curves.js';
import { widthAtY, polyLength, splitAtLen, concat } from '../core/poly.js';

const EASE_D = { fitted: 0.5, semi: 1.2, loose: 2.5 };

/**
 * Числа основы.
 * o: { length, hipEase, thighEase, depthEase | fit, waistEase, waistDrop, kneeC, hemC, elasticWaist,
 *      slopeOut, backRise, dartsF (сколько вытачек спереди), dartsB, pleats (сколько складок спереди) }
 */
export function m2Dims(ctx, o) {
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
  // сужение к талии распределяем между боковым швом и вытачками
  const s = elastic ? 0 : o.sideTaper ?? clamp(0.28 * R, 0.5, 2.5);
  const pleats = Math.max(0, Math.round(o.pleats ?? 0));
  const dF = elastic ? 0 : Math.max(0, R - s);
  const dB = elastic ? 0 : Math.max(0, R + slopeOut - s);
  // при складках спереди вытачки не вытачиваются, а закладываются — количество задаёт модель
  const nF = elastic || pleats ? (pleats ? clamp(Math.round(o.dartsF ?? pleats), 1, 3) : 0) : dF < 0.8 ? 0 : dF <= 3.8 ? 1 : 2;
  const nB = elastic ? 0 : o.dartsB !== undefined ? clamp(Math.round(o.dartsB), 0, 3) : dB < 0.8 ? 0 : dB <= 3.8 ? 1 : 2;
  const kneeC = o.kneeC ?? m.knee + 8;
  const hemC = o.hemC ?? kneeC - 3;
  const dFw = nF ? dF / nF : 0;
  const dBw = nB ? dB / nB : 0;
  return {
    Cw, Ch, H4, delta, F, B, fe, be, sumFork, Fc: F + fe, Bc: B + be, D, hipY, L, yKnee, R, s, slopeOut, backRise, elastic,
    dF, dB, nF, nB, dFw, dBw, pleats, kneeF: kneeC / 2 - delta, kneeB: kneeC / 2 + delta,
    hemF: hemC / 2 - delta, hemB: hemC / 2 + delta, kneeC, hemC, waistDrop: drop,
  };
}

/** x ломаной на заданной высоте y (первое пересечение). */
function xAtY(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if ((a.y <= y && b.y >= y) || (b.y <= y && a.y >= y)) {
      const t = Math.abs(b.y - a.y) < 1e-9 ? 0 : (y - a.y) / (b.y - a.y);
      return a.x + (b.x - a.x) * t;
    }
  }
  return pts[pts.length - 1].x;
}

/** Часть ломаной от высоты y до конца (с точкой на высоте y). */
function tailFromY(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a.y <= y && b.y >= y) {
      const t = Math.abs(b.y - a.y) < 1e-9 ? 0 : (y - a.y) / (b.y - a.y);
      return [P(a.x + (b.x - a.x) * t, y), ...pts.slice(i).map((q) => P(q.x, q.y))];
    }
  }
  return pts.map((q) => P(q.x, q.y));
}

/**
 * Вырез входа в косой карман на передней детали: от точки на талии (w см от бокового шва)
 * вниз по боковому шву на h см. Возвращает точки контура и остаток бокового шва.
 */
function pocketCut(spec, start, sideFull) {
  const w = spec.w;
  const h = spec.h;
  const waistPt = P(start.x + w, start.y);
  const yEnd = start.y + h;
  const endPt = P(xAtY(sideFull, yEnd), yEnd);
  const sideRest = tailFromY(sideFull, yEnd);
  const curve = spec.type === 'scoop' ? tangentCurve(endPt, waistPt, 28, -78, 0.45, 0.45) : [endPt, waistPt];
  return { waistPt, endPt, sideRest, curve, w, h };
}

/** Одна деталь штанины. kind: 'front' | 'back'. extra: { forkDy, sideDy }. */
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
    id: front ? o.idFront || 'front' : o.idBack || 'back',
    name: front ? o.nameFront || 'Перед брюк' : o.nameBack || 'Спинка брюк',
    qty: 2, mirror: true, material: o.material,
    note: o.note ? o.note(kind) : '',
  });
  const topSA = o.topSA;
  // боковой шов: талия → бёдра → колено → низ
  const sideFull = [P(xWS, ySW)].concat(spline([P(xWS, ySW), P(xSide, d.hipY), P(-kneeW / 2, d.yKnee), P(-hemW / 2, d.L)], {}).slice(1));
  // шаговая кривая и средний шов
  const yS = Math.min(d.L - 3.5, Math.max(d.hipY, d.D - (front ? clamp(2 * d.fe + 1, 7, 11) : clamp(d.be + 0.5, 8, 12))));
  const P1 = P(xCB, yS);
  const Fk = P(xFork, yFork);
  const slantAng = angleOf(P(xCW, yCW), P1);
  const crotch = front
    ? tangentCurve(P1, Fk, 90, 8, 0.5, 0.35)
    : tangentCurve(P1, Fk, slantAng, 8, 0.36, 0.5);
  const inseam = spline([P(kneeW / 2, d.yKnee), P(hemW / 2, d.L)], { a0: angleOf(Fk, P(kneeW / 2, d.yKnee)) });
  let yoke = null;
  let pocket = null;
  const wy = (x) => ySW + (yCW - ySW) * ((x - xWS) / (xCW - xWS));
  const useYoke = !front && o.yoke;
  if (!useYoke) {
    if (front && o.pocket) pocket = pocketCut(o.pocket, P(xWS, ySW), sideFull);
    pc.start(pocket ? pocket.waistPt : P(xWS, ySW));
    pc.line(P(xCW, yCW), { edge: 'waist', ...(topSA !== undefined ? { sa: topSA } : {}) });
    pc.line(P1, { edge: front ? 'cf' : 'cb' });
    pc.path(crotch, { edge: 'rise' });
    pc.path([Fk, ...inseam], { edge: 'inseam' });
    pc.line(P(-hemW / 2, d.L), { edge: 'hem', hem: true });
    if (pocket) {
      pc.path(pocket.sideRest.slice().reverse(), { edge: 'side' });
      pc.path(pocket.curve, { edge: 'pocket', sa: 1 });
      pc.close({ edge: 'pocket' });
    } else {
      pc.path(sideFull.slice().reverse(), { edge: 'side' });
      pc.close({ edge: 'side' });
    }
  } else {
    // кокетка: разрез от бокового шва к среднему; вытачка закрывается поворотом боковой части кокетки вокруг её вершины
    const Wside = P(xWS, ySW);
    const Wcb = P(xCW, yCW);
    const [sideUp, sideLow] = splitAtLen(sideFull, o.yoke.side ?? 5.5);
    const S = sideUp[sideUp.length - 1];
    const cbLen = dist(Wcb, P1);
    const C = lerp(Wcb, P1, Math.min(0.5, (o.yoke.cb ?? 8.5) / cbLen));
    const u = norm(sub(Wcb, Wside));
    const nrm = P(-u.y, u.x);
    const xm = xCW - 0.45 * (xCW - xWS);
    const Wmid = P(xm, wy(xm));
    const A = intersectLines(Wmid, P(Wmid.x + nrm.x, Wmid.y + nrm.y), S, C) || lerp(S, C, 0.5);
    const dw = d.dB; // вся вытачка сзади закрывается в кокетке
    const Wa = P(Wmid.x - u.x * dw / 2, Wmid.y - u.y * dw / 2);
    const Wb = P(Wmid.x + u.x * dw / 2, Wmid.y + u.y * dw / 2);
    const th = angleOf(A, Wb) - angleOf(A, Wa);
    const rot = (q) => rotate(q, A, th);
    yoke = ctx.piece({
      id: 'back-yoke', name: 'Кокетка спинки', qty: 2, mirror: true, material: o.material,
      note: 'Вытачка закрыта поворотом: кроить по этому контуру',
    });
    yoke.start(rot(Wside));
    yoke.line(Wb, { edge: 'waist', ...(topSA !== undefined ? { sa: topSA } : {}) });
    yoke.line(Wcb, { edge: 'waist', ...(topSA !== undefined ? { sa: topSA } : {}) });
    yoke.line(C, { edge: 'cb' });
    yoke.path([C, A, rot(S)], { edge: 'yoke' });
    yoke.path(sideUp.map(rot).reverse(), { edge: 'side' });
    yoke.close({ edge: 'side' });
    yoke.notch(A, 1);
    yoke.notch(rot(S), 2);
    yoke.notch(C, 1);
    yoke.grain(P(Wmid.x, Math.min(Wmid.y, A.y) + 1.5), P(Wmid.x, Math.max(A.y - 1.5, Wmid.y + 3)));
    pc.start(S);
    pc.path([S, A, C], { edge: 'yoke' });
    pc.line(P1, { edge: 'cb' });
    pc.path(crotch, { edge: 'rise' });
    pc.path([Fk, ...inseam], { edge: 'inseam' });
    pc.line(P(-hemW / 2, d.L), { edge: 'hem', hem: true });
    pc.path(sideLow.slice().reverse(), { edge: 'side' });
    pc.close({ edge: 'side' });
    pc.name = 'Спинка брюк (ниже кокетки)';
  }

  // вытачки / складки на линии талии (между боковой точкой и серединой)
  const fr = nD === 1 ? [0.42] : nD === 2 ? [0.3, 0.64] : [0.24, 0.5, 0.76];
  const lens = front ? [10, 8.5, 8] : [12, 10.5, 9];
  let pleatTake = 0;
  for (let i = 0; i < (useYoke ? 0 : nD); i++) {
    const xi = xCW - fr[i] * (xCW - xWS);
    const len = Math.min(lens[i], d.hipY - (front ? 7 : 5));
    if (front && d.pleats) {
      // складка: два надсечения на талии и линия сгиба вниз по нити
      const half = dartW / 2;
      pc.notch(P(xi - half, wy(xi - half)), 3);
      pc.notch(P(xi + half, wy(xi + half)), 3);
      pc.guide([P(xi + half, wy(xi + half)), P(xi + half, wy(xi) + len)], { style: 'dashdot' });
      pc.text(P(xi, wy(xi) + len + 1.2), 'складка', { size: 0.3 });
      pleatTake += dartW;
    } else {
      pc.dart(P(xi - dartW / 2, wy(xi - dartW / 2)), P(xi, wy(xi) + len), P(xi + dartW / 2, wy(xi + dartW / 2)));
    }
  }
  // пометки
  pc.notch(P(xSide, d.hipY), front ? 1 : 2);
  pc.notch(P(-kneeW / 2, d.yKnee));
  pc.notch(P(kneeW / 2, d.yKnee));
  pc.notch(P(0, d.L)); // середина низа — для симметричной подгибки
  pc.guide([P(xSide, d.hipY), P(xCB, d.hipY)], { style: 'dot' });
  pc.text(P((xSide + xCB) / 2, d.hipY - 0.6), 'линия бёдер', { size: 0.3 });
  pc.guide([P(xSide, d.D), P(xFork, d.D)], { style: 'dot' });
  pc.text(P(xSide + 4, d.D - 0.6), 'линия шага', { size: 0.3 });
  pc.guide([P(-kneeW / 2, d.yKnee), P(kneeW / 2, d.yKnee)], { style: 'dot' });
  pc.text(P(-kneeW / 2 + 2.2, d.yKnee - 0.6), 'колено', { size: 0.3 });
  if (front) pc.notch(P1, 1); // надсечка гульфика: начало шаговой кривой
  if (o.crease) {
    pc.guide([P(0, d.hipY + 2), P(0, d.L - 3)], { style: 'dashdot' });
    pc.text(P(1.2, d.yKnee + 2), 'стрелка', { size: 0.3 });
  }
  pc.grain(P(0, d.hipY + 4), P(0, d.L - 8));
  return { pc, yoke, pocket, sideLen: polyLength(sideFull), inseamLen: polyLength([Fk, ...inseam]), wy, pleatTake };
}

/**
 * Перед и спинка одной штанины (правой; левые — зеркально).
 * Возвращает { front, back, dims, matches, checks, pleatTake, dartSum }.
 */
export function m2Legs(ctx, o) {
  const d = m2Dims(ctx, o);
  const f = buildLeg(ctx, 'front', d, o);
  // подгоняем спинку: шаговая точка по высоте и боковая точка талии — по длинам швов переда
  let extra = { forkDy: 0, sideDy: 0 };
  let b = buildLeg(ctx, 'back', d, o, extra);
  for (let i = 0; i < 8; i++) {
    extra = { forkDy: extra.forkDy + (b.inseamLen - f.inseamLen), sideDy: extra.sideDy + (b.sideLen - f.sideLen) };
    b = buildLeg(ctx, 'back', d, o, extra);
  }
  const front = f.pc;
  const back = b.pc;
  const yoke = b.yoke;
  const idF = front.id;
  const idB = back.id;
  const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
  const waistLen = (pc) => (pc.hasEdge('waist') ? pc.edgeLen('waist') : 0);
  const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
  const pleatSum = f.pleatTake + b.pleatTake;
  const waistRefs = [`${idF}.waist`, yoke ? `${yoke.id}.waist` : `${idB}.waist`];
  // готовая половина обхвата талии (одна штанина: перед + спинка) за вычетом вытачек и складок
  const halfWaist = waistLen(front) + waistLen(yoke || back) - dartSum(front) - dartSum(back) - pleatSum + (f.pocket ? f.pocket.w : 0);
  const checks = [
    { name: 'Обхват по линии бёдер готовых брюк', got: 2 * (hipW(front) + hipW(back)), want: d.Ch, tol: 0.5 },
    {
      name: 'Обхват по линии талии (с вытачками и складками)',
      got: 2 * halfWaist, want: d.Cw, tol: Math.max(1.5, d.Cw * 0.04),
    },
    {
      name: 'Длина среднего шва (перед+спинка) разумна',
      got: front.edgeLen('cf') + front.edgeLen('rise') + back.edgeLen('cb') + back.edgeLen('rise') + (yoke ? yoke.edgeLen('cb') : 0),
      want: 2 * d.D + 12, tol: 10,
    },
  ];
  const sideBack = yoke ? [`${idB}.side`, `${yoke.id}.side`] : `${idB}.side`;
  const matches = [
    { a: `${idF}.side`, b: sideBack, ease: f.pocket ? f.pocket.h : 0, tol: 0.6, label: f.pocket ? 'Боковые срезы (спинка продолжается до талии на входе в карман)' : 'Боковые срезы' },
    { a: `${idF}.inseam`, b: `${idB}.inseam`, tol: 0.6, label: 'Шаговые срезы' },
    // средний шов: левая и правая половины кроятся зеркально, их срезы стачиваются между собой
    { a: `${idF}.cf`, b: `${idF}.cf`, tol: 0.2, label: 'Средний шов переда (левая ↔ правая половины)' },
    { a: `${idB}.cb`, b: `${idB}.cb`, tol: 0.2, label: 'Средний шов спинки (левая ↔ правая половины)' },
    // шаговая кривая: у спинки она длиннее, чем у переда (на 2–6 см), избыток садится на подъёме ягодиц
    { a: `${idF}.rise`, b: `${idB}.rise`, ease: 4, tol: 6.5, label: 'Шаговая кривая переда ↔ спинки' },
  ];
  if (yoke) {
    matches.push({ a: `${idB}.yoke`, b: `${yoke.id}.yoke`, tol: 0.3, label: 'Кокетка ↔ спинка' });
    matches.push({ a: `${yoke.id}.cb`, b: `${yoke.id}.cb`, tol: 0.2, label: 'Средний шов кокетки (левая ↔ правая половины)' });
  }
  return {
    front, back, yoke, dims: d, matches, checks, pleatSum, dartSum: dartSum(front) + dartSum(back),
    waistRefs, halfWaist, finishedWaist: 2 * halfWaist,
    pieces: yoke ? [front, back, yoke] : [front, back], pocket: f.pocket,
  };
}

/**
 * Длина пояса «под талию»: готовый обхват талии брюк (талиевые срезы минус вытачки и складки) + нахлёст застёжки.
 * Возвращает { len (с нахлёстом), base (без нахлёста), waistEdge (сумма талиевых срезов четырёх половинок) }.
 */
export function m2BandFit(r, overlap = 3) {
  const base = r.finishedWaist;
  const waistEdge = base + 2 * (r.dartSum + r.pleatSum);
  return { len: base + overlap, base, overlap, waistEdge, ease: base + overlap - waistEdge };
}
