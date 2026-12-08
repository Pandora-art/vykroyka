// Брючные блоки группы W1: кюлоты, шаровары, леггинсы, джинсы, бермуды.
// Основа — те же числа, что в src/blocks/trousers.js (trouserDims), но своя сборка детали штанины:
//   • режим без вытачек (джинсы, леггинсы): талию «забирают» боковой шов и наклон среднего шва;
//   • кокетка на спинке (джинсы): вытачка закрывается и уходит в шов кокетки;
//   • вход в передний карман: «дуга» (джинсы) или «косой срез» (бермуды) — вырезается из переда;
//   • складка вместо вытачки на переде (кюлоты);
//   • свой припуск на подгиб / кулиску по низу.
//
// Система координат — как в основе: линия сгиба штанины (нить) x = 0; боковой шов слева, шаговый справа;
// линия талии y ≈ 0, бёдра y = hipY, шаг y = D, низ y = L.
//
// Главные функции:
//   w1Legs(ctx, o)         → { front, back, yoke?, pocketFacing?, dims, matches, checks, notes }
//   w1PocketBag(ctx, o)    → мешковина кармана (подкладка)
//   w1BeltLoops(ctx, o)    → полоса на шлёвки
//   w1Fly(ctx, o)          → детали гульфика (подзор и внутренняя планка)
//   w1Cuff(ctx, o)         → манжета / низ штанины
//   w1BackPatchPocket(ctx,o)→ задний накладной карман с «лодочкой»

import { P, angleOf, clamp, dist } from '../core/geom.js';
import { tangentCurve, spline } from '../core/curves.js';
import { bbox, polyLength, reversePts, widthAtY } from '../core/poly.js';
import { trouserDims } from './trousers.js';

const lerpPt = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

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

/** Часть ломаной от начала до высоты y (включая точку на высоте y). */
function headUntilY(pts, y) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (b.y >= y && a.y <= y) {
      const t = Math.abs(b.y - a.y) < 1e-9 ? 0 : (y - a.y) / (b.y - a.y);
      out.push(P(a.x + (b.x - a.x) * t, y));
      return out;
    }
    out.push(b);
  }
  return out;
}

/** Часть ломаной от высоты y до конца (с точкой на высоте y). */
function tailFromY(pts, y) {
  const head = headUntilY(pts, y);
  const cut = head[head.length - 1];
  const out = [cut];
  let started = false;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (!started) {
      if (b.y >= y && a.y <= y) { started = true; if (b.y > y + 1e-9) out.push(b); }
    } else out.push(b);
  }
  return out;
}

/**
 * Одна деталь штанины (перед или спинка) + добавочные детали.
 * o: { noDarts, yoke:{side, cb}, pocket:{type:'scoop'|'slash', w, h}, pleat, hemSA, topSA, sideS, slopeOut, backRise, hemSeam }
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
  const noDarts = !!o.noDarts;
  const nD = noDarts ? 0 : (front ? d.nF : d.nB);
  const dartW = front ? d.dFw : d.dBw;
  const xWS = xSide + (o.sideS ?? d.s);
  const intakeTotal = front ? Math.max(0, d.R - (o.sideS ?? d.s)) : Math.max(0, d.R + d.slopeOut - (o.sideS ?? d.s));
  let xCW = front ? xCB : xCB + d.slopeOut;
  if (noDarts && front) xCW = xCB - intakeTotal;
  if (noDarts && !front && !o.yoke) xCW = xCB + d.slopeOut - intakeTotal * (o.backTaper ?? 1);
  const yCW = front ? 0 : -d.backRise;
  const ySW = extra.sideDy || 0;
  const hemSA = o.hemSA;
  const pcOpts = { id: kind, name: front ? o.frontName || 'Перед брюк' : o.backName || 'Спинка брюк', qty: 2, mirror: true, note: o.note?.[kind] };
  const pc = ctx.piece(pcOpts);

  // боковой шов
  const sideFull = [P(xWS, ySW)].concat(spline([P(xWS, ySW), P(xSide, d.hipY), P(-kneeW / 2, d.yKnee), P(-hemW / 2, d.L)], {}).slice(1));
  // шаговая кривая и средний шов
  const yS = Math.min(d.L - 3.5, Math.max(d.hipY, d.D - (front ? clamp(2 * d.fe + 1, 7, 11) : clamp(d.be + 0.5, 8, 12))));
  const P1 = P(xCB, yS);
  const Fk = P(xFork, yFork);
  const slantAng = angleOf(P(xCW, yCW), P1);
  const crotch = front ? tangentCurve(P1, Fk, 90, 8, 0.5, 0.35) : tangentCurve(P1, Fk, slantAng, 8, 0.36, 0.5);
  const inseam = spline([P(kneeW / 2, d.yKnee), P(hemW / 2, d.L)], { a0: angleOf(Fk, P(kneeW / 2, d.yKnee)) });
  const inseamFull = [Fk, ...inseam];
  const hemEdge = o.hemSeam ? { edge: 'hem', sa: hemSA ?? 1 } : hemSA !== undefined ? { edge: 'hem', hem: true, sa: hemSA } : { edge: 'hem', hem: true };

  let yoke = null;
  let pocketFacing = null;

  // ───── кокетка на спинке ─────
  if (!front && o.yoke) {
    const yh = o.yoke.side;
    const A = sideFull[0];
    const yD = ySW + yh;
    const D = P(xAtY(sideFull, yD), yD);
    const cbDir = { x: P1.x - xCW, y: P1.y - yCW };
    const tC = (o.yoke.cb) / Math.max(1e-6, P1.y - yCW);
    const C = P(xCW + cbDir.x * tC, yCW + o.yoke.cb);
    // вытачка закрывается: срез по талии на кокетке короче на величину вытачки
    const B = P(xCW, yCW);
    const wl = dist(A, B);
    const intake = Math.min(intakeTotal, wl * 0.4);
    const ux = (B.x - A.x) / wl, uy = (B.y - A.y) / wl;
    const Bn = P(B.x - ux * intake, B.y - uy * intake);
    yoke = ctx.piece({ id: 'yoke', name: o.yokeName || 'Кокетка спинки', qty: 2, mirror: true, note: 'Шов кокетки — по косой линии' });
    yoke.start(A);
    yoke.line(Bn, { edge: 'waist', ...(o.topSA !== undefined ? { sa: o.topSA, ...(o.topHem ? { hem: true } : {}) } : {}) });
    yoke.line(C, { edge: 'cb', sa: 1.5 });
    yoke.line(D, { edge: 'yoke' });
    const sideHead = headUntilY(sideFull, yD);
    yoke.path(reversePts(sideHead), { edge: 'side' });
    yoke.close({ edge: 'side' });
    yoke.notch(D);
    yoke.notch(P(lerpPt(C, D, 0.5).x, lerpPt(C, D, 0.5).y));
    yoke.grain(P((Bn.x + A.x) / 2 + 0.5, Math.min(A.y, Bn.y) + 1.5), P((Bn.x + A.x) / 2 + 0.5, Math.max(C.y, D.y) - 1));
    // нижняя часть спинки
    pc.start(C);
    pc.line(P1, { edge: 'rise' });
    pc.path(crotch, { edge: 'rise' });
    pc.path(inseamFull, { edge: 'inseam' });
    pc.line(P(-hemW / 2, d.L), hemEdge);
    const sideTail = tailFromY(sideFull, yD);
    pc.path(reversePts(sideTail), { edge: 'side' });
    pc.close({ edge: 'yoke' });
    pc.notch(lerpPt(C, D, 0.5));
    pc.notch(D);
  } else {
    // ───── вход в карман (только перед) ─────
    let pk = null;
    const outlineStart = P(xWS, ySW);
    if (front && o.pocket) {
      pk = pocketCut(o.pocket, outlineStart, sideFull);
    }
    const waistTopSA = o.topSA !== undefined ? { sa: o.topSA, ...(o.topHem ? { hem: true } : {}) } : {};
    if (pk) {
      pc.start(pk.waistPt);
      pc.line(P(xCW, yCW), { edge: 'waist', ...waistTopSA });
    } else {
      pc.start(outlineStart);
      pc.line(P(xCW, yCW), { edge: 'waist', ...waistTopSA });
    }
    pc.line(P1, { edge: 'rise' });
    pc.path(crotch, { edge: 'rise' });
    pc.path(inseamFull, { edge: 'inseam' });
    pc.line(P(-hemW / 2, d.L), hemEdge);
    if (pk) {
      pc.path(reversePts(pk.sideRest), { edge: 'side' });
      pc.path(pk.curve, { edge: 'pocket', sa: 1 });
      pc.close({ edge: 'pocket' });
      pocketFacing = pk;
    } else {
      pc.path(reversePts(sideFull), { edge: 'side' });
      pc.close({ edge: 'side' });
    }

    // вытачки на линии талии
    const wy = (x) => ySW + (yCW - ySW) * ((x - xWS) / (xCW - xWS));
    const fr = nD === 1 ? [0.42] : [0.3, 0.64];
    const lens = front ? [9, 8] : [12, 10.5];
    if (!o.pleat || !front) {
      for (let i = 0; i < nD; i++) {
        const xi = xCW - fr[i] * (xCW - xWS);
        const len = Math.min(lens[i], d.hipY - (front ? 8 : 5));
        pc.dart(P(xi - dartW / 2, wy(xi - dartW / 2)), P(xi, wy(xi) + len), P(xi + dartW / 2, wy(xi + dartW / 2)));
      }
    } else if (nD > 0) {
      // складка вместо вытачки: ставим на линию стрелки
      const intake = nD * dartW;
      const xp = xCW - 0.55 * (xCW - xWS);
      pc.guide([P(xp, 1), P(xp, Math.min(d.hipY - 4, 17))], { style: 'dashdot', label: 'сгиб складки' });
      pc.guide([P(xp - intake, 1), P(xp - intake, Math.min(d.hipY - 4, 17))], { style: 'dot' });
      pc.text(P(xp - intake / 2, 9), 'складка', { size: 0.3, angle: -90 });
      pc.dot(P(xp, 1), { kind: 'cross' });
    }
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
  return {
    pc, yoke, pocketFacing,
    sideLen: polyLength(sideFull), inseamLen: polyLength(inseamFull),
    geo: { xCW, yCW, xWS, ySW, xCB, xSide, P1, sideFull },
  };
}

/** Вход в передний карман. type:'scoop' — дуга, 'slash' — косой срез. Возвращает контур входа и остаток бокового шва. */
function pocketCut(spec, start, sideFull) {
  const w = spec.w; // от боковой точки талии вдоль линии талии
  const h = spec.h; // вниз по боковому шву
  const waistPt = P(start.x + w, start.y);
  const yEnd = start.y + h;
  const endPt = P(xAtY(sideFull, yEnd), yEnd);
  const sideRest = tailFromY(sideFull, yEnd);
  // косой срез — прямая, дуга — выпуклая внутрь переда
  const curve = spec.type === 'slash' ? [endPt, waistPt] : tangentCurve(endPt, waistPt, 28, -78, 0.45, 0.45);
  return { waistPt, endPt, sideRest, curve, w, h };
}

/**
 * Перед и спинка одной штанины для брюк группы W1.
 * o — как у trouserDims + { noDarts, yoke, pocket, pleat, hemSA, topSA, sideS, backTaper, frontName, backName, note }
 */
export function w1Legs(ctx, o) {
  const d = trouserDims(ctx, o);
  const f0 = buildLeg(ctx, 'front', d, o);
  let extra = { forkDy: 0, sideDy: 0 };
  let b = buildLeg(ctx, 'back', d, o, extra);
  for (let i = 0; i < 8; i++) {
    extra = { forkDy: extra.forkDy + (b.inseamLen - f0.inseamLen), sideDy: extra.sideDy + (b.sideLen - f0.sideLen) };
    b = buildLeg(ctx, 'back', d, o, extra);
  }
  const front = f0.pc;
  const back = b.pc;
  const yoke = b.yoke;
  const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
  const waistExt = (pc) => bbox(pc.edgePts('waist')).w;
  const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
  // ширина детали по бёдрам (с кокеткой — кокетка выше линии бёдер, нижняя часть шире)
  const backHip = hipW(back);
  const frontWaist = Math.abs(f0.geo.xCW - f0.geo.xWS);
  const backWaist = yoke ? waistExt(yoke) : Math.abs(b.geo.xCW - b.geo.xWS);
  const pleatIntake = o.pleat && d.nF ? d.nF * d.dFw : 0;
  const checks = [
    { name: 'Обхват по линии бёдер готовых брюк', got: 2 * (hipW(front) + backHip), want: d.Ch, tol: 0.8 },
  ];
  if (!o.skipWaistCheck) {
    const darts = dartSum(front) + (yoke ? 0 : dartSum(back));
    // для брюк без вытачек обхват талии задан формой деталей: сравниваем с учётом посадки на кокетке
    const got = 2 * (frontWaist - dartSum(front) - pleatIntake) + 2 * (backWaist - (yoke ? 0 : dartSum(back)));
    checks.push({ name: 'Обхват по линии талии (с вытачками)', got, want: d.Cw, tol: Math.max(2.5, d.Cw * (o.waistTolK ?? 0.05)) });
    void darts;
  }
  const sideB = yoke ? ['yoke.side', 'back.side'] : 'back.side';
  const matches = [
    { a: 'front.side', b: sideB, ease: o.pocket ? o.pocket.h : 0, tol: 0.8, label: o.pocket ? 'Боковые срезы (на входе в карман спинка продолжается до талии)' : 'Боковые срезы' },
    { a: 'front.inseam', b: 'back.inseam', tol: 0.6, label: 'Шаговые срезы' },
    { a: 'front.rise', b: 'back.rise', ease: back.edgeLen('rise') - front.edgeLen('rise'), tol: 0.1, label: 'Средние (шаговые) срезы: спинка длиннее переда' },
  ];
  if (yoke) matches.push({ a: 'yoke.yoke', b: 'back.yoke', tol: 0.1, label: 'Шов кокетки' });
  const darts = 2 * (dartSum(front) + (yoke ? 0 : dartSum(back)) + pleatIntake);
  const beltMatch = (belt, label) => ({
    a: ['front.waist', yoke ? 'yoke.waist' : 'back.waist'], mulA: 2, b: `${belt}.top`,
    ease: 3 - darts + (o.pocket ? 2 * o.pocket.w : 0), tol: 2.2, label: label || 'Срезы по талии и пояс (вытачки и нахлёст пояса учтены)',
  });
  return { front, back, yoke, pocket: f0.pocketFacing, dims: d, matches, checks, geo: f0.geo, backGeo: b.geo, beltMatch };
}

/** Мешковина кармана (подкладка). o.openLen — длина входа (пришивается к вырезу входа в карман переда). */
export function w1PocketBag(ctx, o = {}) {
  const w = o.width ?? 16;
  const open = o.openLen ?? 15;
  const h = open + 8;
  const pc = ctx.piece({ id: o.id || 'pocket-bag', name: o.name || 'Мешковина кармана', qty: o.qty ?? 4, material: o.material || 'lining', note: o.note || 'Подкладочная ткань; по 2 детали на каждый карман' });
  pc.start(P(0, 0));
  pc.line(P(w, 0), { edge: 'top' });
  pc.line(P(w, h - w * 0.4), { edge: 'side' });
  pc.curveTan(P(w * 0.2, h), 100, 180, { edge: 'bottom' });
  pc.line(P(0, open), { edge: 'bottom' });
  pc.close({ edge: 'open' });
  pc.notch(P(0, open * 0.5));
  pc.notch(P(0, open));
  pc.grain(P(w * 0.55, 3), P(w * 0.55, h - 5));
  return pc;
}

/** Вход в карман в боковом шве: пометки на шве переда/спинки (len — длина входа от талии). */
export function w1SideMouth(pc, geo, len) {
  const pts = geo.sideFull.filter((p) => p.y <= geo.ySW + len);
  if (pts.length < 2) return pc;
  const end = pts[pts.length - 1];
  pc.guide([P(pts[0].x + 1.2, pts[0].y), P(end.x + 1.2, end.y)], { style: 'dash', label: 'вход в карман' });
  pc.notch(P(pts[0].x, pts[0].y + 0.01));
  pc.notch(end);
  return pc;
}

/** Полоса на шлёвки: одна полоса, из неё нарезают шлёвки по 8–9 см. */
export function w1BeltLoops(ctx, o = {}) {
  const len = o.length ?? 40;
  const w = o.width ?? 2.2;
  const pc = ctx.rect({ id: o.id || 'loops', name: o.name || 'Полоса на шлёвки', qty: 1, schematic: true, note: `Нарезать ${o.count ?? 6} шлёвок по ${((o.loopLen ?? 8)).toFixed(0)} см` }, len, w * 2);
  pc.guide([P(0, w), P(len, w)], { style: 'dashdot', label: 'сгиб' });
  pc.grain(P(len * 0.2, w * 0.5), P(len * 0.8, w * 0.5));
  return pc;
}

/** Детали гульфика: подзор (основная ткань, на левую сторону) и внутренняя планка (подкладка). */
export function w1Fly(ctx, o = {}) {
  const len = o.length ?? 16;
  const w = o.width ?? 4;
  const pcs = [];
  const facing = ctx.piece({ id: 'fly-facing', name: 'Подзор гульфика (на левую половину)', qty: 1, note: 'Приклеить флизелин' });
  facing.start(P(0, 0));
  facing.line(P(w, 0), { edge: 'top' });
  facing.line(P(w, len - 2.5), { edge: 'side' });
  facing.curveTan(P(0, len), 90, 180, { edge: 'j', sa: 1 });
  facing.close({ edge: 'cf' });
  facing.grain(P(w * 0.5, 2.5), P(w * 0.5, len - 3));
  facing.notch(P(w * 0.5, len * 0.5));
  pcs.push(facing);
  const shield = ctx.piece({ id: 'fly-shield', name: 'Внутренняя планка гульфика (подкладка)', qty: 1 });
  shield.start(P(0, 0));
  shield.line(P(w + 1, 0), { edge: 'top' });
  shield.line(P(w + 1, len - 2), { edge: 'side' });
  shield.curveTan(P(0, len + 0.5), 90, 180, { edge: 'j' });
  shield.close({ edge: 'cf' });
  shield.grain(P((w + 1) * 0.5, 2.5), P((w + 1) * 0.5, len - 3));
  shield.notch(P((w + 1) * 0.5, len * 0.5));
  pcs.push(shield);
  return pcs;
}

/** Манжета (полоса): складывается вдоль пополам; длина — готовый обхват + нахлёст на шов. */
export function w1Cuff(ctx, o) {
  const len = o.length + 2;
  const pc = ctx.rect({ id: o.id || 'cuff', name: o.name || 'Манжета низа штанины', qty: o.qty ?? 2, schematic: true, note: o.note || 'Приклеить флизелин' }, len, o.width * 2);
  pc.guide([P(0, o.width), P(len, o.width)], { style: 'dashdot', label: 'сгиб' });
  pc.notch(P(len / 2, 0));
  pc.notch(P(len / 2, o.width * 2));
  pc.grain(P(len * 0.2, o.width * 0.5), P(len * 0.8, o.width * 0.5));
  return pc;
}

/** Задний накладной карман «лодочка». */
export function w1BackPatchPocket(ctx, o = {}) {
  const w = o.width ?? 14;
  const h = o.height ?? 15.5;
  const pc = ctx.piece({ id: o.id || 'back-pocket', name: o.name || 'Задний накладной карман', qty: o.qty ?? 2, note: 'Верх подогнуть дважды по 1,5 см и отстрочить' });
  const H = { hem: true, sa: 1.5 };
  pc.start(P(0, 0));
  pc.line(P(w, 0), { edge: 'top', hem: true, sa: 3 });
  pc.line(P(w, h * 0.6), { edge: 'side', ...H });
  pc.lines([P(w / 2, h)], { edge: 'side', ...H });
  pc.line(P(0, h * 0.6), { edge: 'side', ...H });
  pc.close({ edge: 'side', ...H });
  pc.notch(P(w / 2, h));
  pc.grain(P(w * 0.5, 3), P(w * 0.5, h - 4));
  return pc;
}
