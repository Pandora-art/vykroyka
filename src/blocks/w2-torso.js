// Женский лиф «с расширениями» для группы W2 (платья).
//
// За основу взяты расчёты src/blocks/bodice.js (скопированы и доработаны), чтобы силуэт, вытачки
// и контрольные числа сходились с остальным проектом. Добавлено:
//   • произвольная линия членения по талии — можно строить лиф до талии, до бёдер или ампир (под грудью);
//   • перед из двух полочек с запахом (surplice): каждая полочка — половина переда плюс нахлёст,
//     косой борт от точки шеи к линии талии противоположного бока;
//   • разные горловины (круглая, V, квадратная, «лодочка») и углублённая горловина спинки;
//   • прибавки и обхваты задаются отдельно, поэтому лиф можно притачивать к брюкам и к юбке.
//
// Система координат детали: x = 0 — середина переда/спинки, y = 0 — основание шеи, ось Y вниз.
//
//   w2Torso(ctx, o) → { back, front | frontUnder+frontOver, m, matches, checks, notes, dims }
//     o: { chestEase, waistEase, hipEase, length, waistY, waistGirth, hipGirth, darts, frontDarts,
//          flare, neckShape, neckFrontDepth, neckBackDepth, frontSplit:'fold'|'wrap', overlap, tie }

import { P, clamp, dist } from '../core/geom.js';
import { spline } from '../core/curves.js';

/** Глубина проймы (линия груди) от линии основания шеи, см. */
export const w2ArmholeDepth = (bust) => 0.2 * bust + 2.5;
/** Ширина проймы в чертеже, см. */
export const w2ArmholeWidth = (bust) => clamp(bust / 8 - 0.5, 7.5, 17);

const sideLen = (under, w, h) => dist(under, w) + dist(w, h);

/** Раскладка сужения по талии: сколько забрать боковым швом, сколько — вытачками. */
function splitWaist(free) {
  const n = free <= 4.2 ? 1 : free <= 8.4 ? 2 : 3;
  return { n, w: free / n };
}

/**
 * Лиф с настраиваемой линией членения.
 * Возвращает детали, сопрягаемые срезы (matches), контрольные числа (checks) и пояснения (notes).
 */
export function w2Torso(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? 10;
  const eWaist = o.waistEase ?? 6;
  const eHip = o.hipEase ?? 6;
  const darts = o.darts !== false;
  const frontDarts = o.frontDarts !== false;
  const wrap = o.frontSplit === 'wrap';
  const GB = (m.bust + eChest) / 2;

  const yChest = w2ArmholeDepth(m.bust);
  const yWaist = Math.max(yChest + 1.5, o.waistY ?? Math.max(30, m.backLength - 1));
  const yBottom = Math.max(yWaist + 2, o.length ?? (m.backLength + 20));
  const waistGirth = Math.max(24, (o.waistGirth ?? m.waist) + eWaist);
  const hipGirth = Math.max(waistGirth + 1.5, (o.hipGirth ?? m.hip) + eHip);
  const flare = o.flare ?? 0;

  const waistQ = waistGirth / 4;
  const backW0 = m.backWidth / 2 + 0.6;
  const armW0 = w2ArmholeWidth(m.bust);
  const GB0 = (m.bust + eChest) / 2;
  // перед не должен быть уже линии плеча: иначе пройма переда получает «горб»
  const frontMin = (m.neck / 6 + 0.5) + m.shoulder * 0.94 + 1.5;
  const xSide0 = Math.max(GB0 * 0.4, Math.min(clamp(backW0 + armW0 / 2, GB0 * 0.42, GB0 * 0.62), GB0 - frontMin));
  // если обхват по линии членения больше, чем «влезает» в переднюю часть, добавляем недостающее на спинку
  const waistQf = Math.min(waistQ, (m.bust + eChest) / 2 - xSide0 - 0.4);
  const waistQb = Math.min(2 * waistQ - waistQf, xSide0);
  const hipQbase = hipGirth / 4;
  // доля пути от линии членения до линии бёдер: 1 — низ ровно на бёдрах, меньше — короче
  const seam = o.bottom === 'seam';
  const hipDrop = Math.max(6, o.hipDrop ?? m.waistToHip);
  const hipY = yWaist + hipDrop;
  // «длинный» лиф: ниже линии бёдер — отдельная точка по бёдрам, дальше боковой шов идёт к низу (клёш / сужение)
  const longBody = !seam && yBottom > hipY + 3;
  const tHip = seam ? 0 : longBody ? 1 : clamp((yBottom - yWaist) / hipDrop, 0, 1);
  const hemQ = (longBody ? hipQbase : waistQ + (hipQbase - waistQ) * tHip) + flare;
  const hipsMatter = longBody || (!seam && tHip > 0.7);

  const backW = m.backWidth / 2 + 0.6;
  const armW = w2ArmholeWidth(m.bust);
  const xSide = xSide0;
  const frontW = GB - xSide;

  const neckHalf = m.neck / 6 + 0.5;
  const neckRise = 2.2;
  const neckShape = o.neckShape || 'round';
  const depthDefault = { v: neckHalf + 12, square: neckHalf + 7, boat: neckHalf + 1.5, scoop: neckHalf + 8 }[neckShape] ?? neckHalf + 4;
  const neckFrontDepth = Math.max(neckHalf + 0.5, o.neckFrontDepth ?? depthDefault);
  const neckBackDepth = Math.max(0, o.neckBackDepth ?? 0);
  const shDx = m.shoulder * 0.94;
  const backSlope = 4.2 + 0.02 * (m.bust - 92);
  const frontSlope = backSlope + 1.0;

  // у короткого лифа (ампир, кокетка) боковые швы идут почти вертикально, смещение талии спинки/переда убираем
  const shortBody = yBottom - yWaist < 8;
  const yWaistBack = shortBody ? yWaist : yWaist - 0.6;
  const yWaistFront = shortBody ? yWaist : yWaist + 0.4;
  // низ лифа: подгиб (низ изделия) или шов притачивания (юбка, брюки, ярус)
  const bottomEdge = o.bottom === 'seam' ? { edge: 'waist' } : { edge: 'hem', hem: true };

  // ── боковые швы: талия → (бёдра) → низ; обхваты делим между спинкой и передом пропорционально их ширине ──
  const shareB = xSide / GB;
  const shareF = frontW / GB;
  const backUnder = P(xSide, yChest);
  const freeB = Math.max(0, xSide - waistQb);
  const takeB = freeB > 0.9 ? clamp(freeB * 0.4, 0.6, 2.6) : 0;
  const backWaistX = xSide - takeB;
  const frontUnder = P(frontW, yChest);
  const freeF = Math.max(0, frontW - waistQf);
  const takeF = freeF > 0.9 ? clamp(freeF * 0.4, 0.6, 2.6) : 0;
  // при запахе перед сужается до линии талии полностью (нахлёст завязывается поясом)
  const frontWaistX = clamp(frontDarts ? frontW - takeF : waistQf, 4, frontW - 0.4);
  const hipB = longBody ? Math.max(backWaistX, 2 * hipQbase * shareB) : 0;
  const hipF = longBody ? Math.max(frontWaistX, 2 * hipQbase * shareF) : 0;
  let backHipX = Math.max(1, 2 * hemQ * shareB);
  let frontHipX = Math.max(1, 2 * hemQ * shareF);
  const sidePts = (waistPt, hipX, hemX, yb) => (longBody
    ? [waistPt, P(hipX, hipY), P(hemX, yb)]
    : [waistPt, P(hemX, yb)]);
  const polyL = (pts) => pts.slice(1).reduce((acc, q, i) => acc + dist(pts[i], q), 0);
  const lenB = (hx) => { const sp = sidePts(P(backWaistX, yWaistBack), hipB, hx, yBottom); return dist(backUnder, sp[0]) + polyL(sp); };
  const lenF = (hx, yb) => { const sp = sidePts(P(frontWaistX, yWaistFront), hipF, hx, yb); return dist(frontUnder, sp[0]) + polyL(sp); };
  if (!longBody) {
    // короткий лиф: обхват по низу сохраняем, но переносим часть ширины со спинки на перед (или наоборот),
    // чтобы боковые швы получились равной длины
    const sum = backHipX + frontHipX;
    let bestD = 0;
    let bestErr = Infinity;
    for (let i = 0; i <= 160; i++) {
      const d = -5 + (10 * i) / 160;
      const bx = backHipX - d;
      const fx = sum - bx;
      if (bx < 1 || fx < 1) continue;
      const err = Math.abs(lenF(fx, yBottom) - lenB(bx));
      if (err < bestErr) { bestErr = err; bestD = d; }
    }
    backHipX -= bestD;
    frontHipX = sum - backHipX;
  }
  const backSide = sidePts(P(backWaistX, yWaistBack), hipB, backHipX, yBottom);
  const backSideBase = lenB(backHipX);
  // боковые швы переда и спинки должны быть равны: небольшим смещением низа переда гасим остаток
  const yBottomF = yBottom - clamp(lenF(frontHipX, yBottom) - backSideBase, -3, 3);
  const frontSide = sidePts(P(frontWaistX, yWaistFront), hipF, frontHipX, yBottomF);

  const makeDarts = (waistX, yW, front) => {
    const w = Math.max(0, waistX - (front ? waistQf : waistQb));
    if (!darts || w <= 0.7) return [];
    const { n, w: wd } = splitWaist(w);
    const out = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.55 : i === 0 ? 0.4 : i === 1 ? 0.72 : 0.9;
      const x = Math.max(3.2, waistX * t);
      const len = front
        ? Math.min(Math.max(6, yW - 4), Math.max(7, yW - (yChest + 2)))
        : Math.min(14, Math.max(6, (yW - yChest) * 0.8));
      out.push({ x, w: wd, top: len, bottom: front ? Math.min(6, len * 0.5) : 3 });
    }
    return out;
  };

  // ─────────── спинка ───────────
  const shPtBack = P(neckHalf + shDx, -neckRise + backSlope);
  const back = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true });
  // «американка» (халтер): спинка с прямым верхним краем без плеча и проймы
  const halter = o.top === 'halter';
  const yTopB = yChest - Math.max(2.5, o.backTop ?? 5);
  if (halter) {
    back.start(P(0, yTopB));
    back.spline([P(xSide * 0.55, yTopB + (yChest - 2.5 - yTopB) * 0.18), P(xSide, yChest - 2.5)], { edge: 'top' });
    back.line(P(xSide, yChest), { edge: 'side' });
  } else {
    back.start(P(0, neckBackDepth));
    back.spline([P(neckHalf * 0.45, neckBackDepth * 0.5 - neckRise * 0.5), P(neckHalf, -neckRise)], { edge: 'neck', a0: 0 });
    back.line(shPtBack, { edge: 'shoulder' });
    back.spline([P(shPtBack.x + 0.55, yChest * 0.5), P(backW + 1.7, yChest * 0.82), backUnder], { edge: 'armhole', a0: 78, a1: 34 });
  }
  back.lines(backSide, { edge: 'side' });
  back.line(P(0, yBottom), bottomEdge);
  back.close({ edge: 'cf', fold: true });
  for (const d of makeDarts(backWaistX, yWaistBack, false)) {
    back.dart(P(d.x - d.w / 2, yWaistBack), P(d.x, yWaistBack - d.top), P(d.x + d.w / 2, yWaistBack));
  }
  back.notch(backUnder, 2);
  back.notch(P(backWaistX, yWaistBack));
  if (longBody) { back.notch(P(hipB, hipY), 2); back.guide([P(0, hipY), P(hipB, hipY)], { style: 'dot' }); back.text(P(hipB * 0.45, hipY - 0.6), 'линия бёдер', { size: 0.3 }); }
  back.guide([P(0, yChest), P(xSide, yChest)], { style: 'dot' });
  back.text(P(xSide * 0.45, yChest - 0.7), 'линия груди', { size: 0.3 });
  back.guide([P(0, yWaistBack), P(backWaistX, yWaistBack)], { style: 'dot' });
  { const ge = Math.min(yBottom - 2, Math.max(yWaist - 3, yChest + 8)); back.grain(P(xSide * 0.5, Math.min(yChest + 4, ge - 5)), P(xSide * 0.5, ge)); }

  // ─────────── перед ───────────
  const shPtFront = P(neckHalf + shDx, -0.5 + frontSlope);
  const frontNeckEdges = (pc) => {
    if (neckShape === 'v') {
      pc.line(P(neckHalf, -0.5), { edge: 'neck' });
    } else if (neckShape === 'square') {
      pc.line(P(neckHalf, neckFrontDepth), { edge: 'neck' });
      pc.line(P(neckHalf, -0.5), { edge: 'neck' });
    } else if (neckShape === 'boat') {
      pc.spline([P(neckHalf * 0.55, neckFrontDepth * 0.25), P(neckHalf, -0.5)], { edge: 'neck', a1: 278 });
    } else if (neckShape === 'scoop') {
      pc.spline([P(neckHalf * 0.72, neckFrontDepth * 0.55), P(neckHalf, -0.5)], { edge: 'neck', a1: 272 });
    } else {
      pc.spline([P(neckHalf * 0.62, neckFrontDepth * 0.42), P(neckHalf, -0.5)], { edge: 'neck', a1: 275 });
    }
  };

  let front = null;
  let frontUnderPc = null;
  let frontOver = null;

  if (!wrap) {
    front = ctx.piece({ id: 'front', name: 'Перед', qty: 1, fold: true });
    if (halter) {
      // лямка-«американка»: узкая полоса от выреза вверх к основанию шеи, пройма уходит внутрь
      const sw = o.strapWidth ?? 4;
      const x0 = Math.max(2, neckHalf - 1.5);
      const x1 = x0 + sw;
      const yTopF = o.halterDepth ?? yChest - 6;
      front.start(P(0, yTopF));
      front.spline([P(x0 * 0.55, yTopF * 0.52 + 0.8), P(x0, -1.5)], { edge: 'neck', a1: 275 });
      front.line(P(x1, -1.5), { edge: 'strap' });
      front.spline([P(x1 + 0.2, yChest * 0.3), P(x1 + 1.6, yChest * 0.62), P(frontW, yChest - 2.5)], { edge: 'armhole', a0: 88, a1: 90 });
      front.line(P(frontW, yChest), { edge: 'side' });
    } else {
      front.start(P(0, neckFrontDepth));
      frontNeckEdges(front);
      front.line(shPtFront, { edge: 'shoulder' });
      front.spline([P(shPtFront.x + 0.7, yChest * 0.52), P(frontW - 1.2, yChest * 0.85), frontUnder], { edge: 'armhole', a0: 82, a1: 36 });
    }
    front.lines(frontSide, { edge: 'side' });
    front.line(P(0, yBottomF), bottomEdge);
    front.close({ edge: 'cf', fold: true });
    if (frontDarts) {
      for (const d of makeDarts(frontWaistX, yWaistFront, true)) {
        const apexY = Math.min(yWaistFront - 6, yChest + 2);
        front.dart(P(d.x - d.w / 2, yWaistFront), P(d.x, apexY), P(d.x + d.w / 2, yWaistFront));
      }
    }
    front.notch(frontUnder, 1);
    front.notch(P(frontWaistX, yWaistFront));
    if (longBody) { front.notch(P(hipF, hipY), 1); front.guide([P(0, hipY), P(hipF, hipY)], { style: 'dot' }); front.text(P(hipF * 0.45, hipY - 0.6), 'линия бёдер', { size: 0.3 }); }
    front.guide([P(0, yChest), P(frontW, yChest)], { style: 'dot' });
    front.text(P(frontW * 0.45, yChest - 0.7), 'линия груди', { size: 0.3 });
    { const ge = Math.min(yBottomF - 2, Math.max(yWaist - 3, yChest + 8)); front.grain(P(frontW * 0.5, Math.min(yChest + 4, ge - 5)), P(frontW * 0.5, ge)); }
  } else {
    // полочка с запахом: половина переда + нахлёст за середину
    const crossW = Math.max(5, o.overlap ?? 9);
    // край запаха продолжается по юбке наклонной линией — нахлёст у низа шире
    const skirtExtra = yBottom - yWaist > 8 ? Math.min(8, (yBottom - yWaist) * 0.1) : 0;
    const buildWrapPanel = () => {
      const pc = ctx.piece({ id: 'front-under', name: 'Полочка правая (нижняя в запахе)', qty: 1 });
      pc.start(P(neckHalf, -0.5));
      pc.line(shPtFront, { edge: 'shoulder' });
      pc.spline([P(shPtFront.x + 0.7, yChest * 0.52), P(frontW - 1.2, yChest * 0.85), frontUnder], { edge: 'armhole', a0: 82, a1: 36 });
      pc.lines(frontSide, { edge: 'side' });
      pc.line(P(-crossW - skirtExtra, yBottomF), bottomEdge);
      pc.line(P(-crossW, yWaistFront), { edge: 'cross' });
      pc.close({ edge: 'cross' });
      pc.notch(frontUnder, 1);
      pc.notch(P((neckHalf - crossW) / 2, (yWaistFront - 0.5) / 2));
      pc.notch(P(-crossW, yWaistFront));
      pc.guide([P(-crossW, yWaistFront), P(frontW, yWaistFront)], { style: 'dashdot', label: 'линия талии' });
      pc.text(P((frontW - crossW) * 0.5, yWaistFront - 0.8), 'линия талии', { size: 0.3 });
      { const ge = Math.min(yBottomF - 2, Math.max(yWaist - 3, yChest + 8)); pc.grain(P(frontW * 0.45, Math.min(yChest + 4, ge - 5)), P(frontW * 0.45, ge)); }
      return pc;
    };
    frontUnderPc = buildWrapPanel();
    frontOver = frontUnderPc.clone({ id: 'front-over', name: 'Полочка левая (верхняя в запахе)' });
    frontOver = frontOver.mirrorX(0);
    frontOver.note = `Нахлёст ${crossW} см`;
    frontUnderPc.note = 'Кроить по долевой; борт обрабатывается обтачкой';
  }

  // ─────────── контрольные числа и пары срезов ───────────
  const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
  const checks = [{ name: 'Обхват по линии груди', got: 2 * (backUnder.x + frontUnder.x), want: m.bust + eChest, tol: 0.5 }];
  if (darts) {
    checks.push({
      name: 'Обхват по линии талии (с вытачками)',
      got: 2 * (backWaistX - dartSum(back)) + 2 * (frontWaistX - (front ? dartSum(front) : 0)),
      want: Math.min(waistGirth, 2 * (waistQb + waistQf)), tol: Math.max(1.5, 0.06 * waistGirth),
    });
  }
  if (longBody) {
    checks.push({ name: 'Обхват по линии бёдер готового изделия', got: 2 * (hipB + hipF), want: hipGirth, tol: 0.8 });
  }
  if (hipsMatter && !o.noHipCheck) {
    checks.push({ name: 'Обхват по низу лифа', got: 2 * (backHipX + frontHipX), want: 4 * hemQ, tol: 0.8 });
  }
  if (!halter) checks.push({ name: 'Длина проймы (спинка + перед)', got: back.edgeLen('armhole') + (front ? front.edgeLen('armhole') : frontUnderPc.edgeLen('armhole')), want: m.bust * 0.44 + 2, tol: 14 });

  const matches = halter
    ? [{ a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' }]
    : front
    ? [
      { a: 'front.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевые швы' },
      { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' },
    ]
    : [
      { a: 'front-under.side', b: 'back.side', tol: 2.5, label: 'Боковой шов правый' },
      { a: 'front-over.side', b: 'back.side', tol: 2.5, label: 'Боковой шов левый' },
      { a: 'front-under.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевой шов (нижняя полочка)' },
      { a: 'front-over.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевой шов (верхняя полочка)' },
    ];

  const dims = {
    GB, eChest, eWaist, eHip, yChest, yWaist, yWaistBack, yWaistFront, yBottom, waistGirth, hipGirth, hemQ,
    backW, armW, frontW, xSide, neckHalf, neckRise, neckFrontDepth, neckBackDepth, shPtBack, shPtFront,
    backUnder, frontUnder, backWaistX, frontWaistX, backHipX, frontHipX, waistQ, tHip,
    armBack: halter ? back.edgeLen('top') : back.edgeLen('armhole'),
    armFront: (front || frontUnderPc).edgeLen('armhole'),
    crossW: wrap ? Math.max(5, o.overlap ?? 9) : 0,
  };
  const notes = [`Линия членения лифа на ${yWaist.toFixed(0)} см от основания шеи, низ — на ${yBottom.toFixed(0)} см.`];

  return {
    back, front, frontUnder: frontUnderPc, frontOver, m: dims, matches, checks, notes, dims,
  };
}

/**
 * Прямоугольное полотнище (ярус, оборка, юбка в сборку).
 * o: { id, name, width, height, qty, fold, note, hemBottom (низ — подгиб), gathersTop }
 */
export function w2Panel(ctx, o) {
  const w = o.width;
  const h = o.height;
  const edges = {
    top: { edge: 'top' },
    bottom: o.hemBottom === false ? { edge: 'bottom' } : { edge: 'hem', hem: true },
    left: { edge: 'side1' },
    right: o.fold ? { edge: 'fold', fold: true } : { edge: 'side2' },
  };
  const pc = ctx.rect({ id: o.id, name: o.name, qty: o.qty ?? 2, fold: !!o.fold, schematic: true, note: o.note }, w, h, edges);
  pc.grain(P(w * 0.25, h * 0.3), P(w * 0.25, h * 0.7));
  pc.notch(P(w / 2, 0));
  pc.notch(P(w / 2, h));
  if (o.gathersTop !== false) {
    for (const f of [0.25, 0.5, 0.75]) pc.notch(P(w * f, 0));
    pc.text(P(w * 0.5, 2), 'сборка', { size: 0.35 });
  }
  return pc;
}

/** Длинный пояс-завязка (схемой). */
export function w2Tie(ctx, o) {
  const len = Math.round(o.length);
  const w = o.width ?? 4;
  const pc = ctx.rect(
    { id: o.id || 'tie', name: o.name || 'Пояс-завязка', qty: o.qty ?? 1, schematic: true, note: o.note ?? `Длина ${len} см, ширина ${w} см в готовом виде` },
    len, w * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  pc.guide([P(0, w), P(len, w)], { style: 'dashdot', label: 'сгиб' });
  pc.grain(P(10, w * 0.5), P(len - 10, w * 0.5));
  return pc;
}

/** Обтачка/косая бейка нужной длины (полоса, кроится по косой). */
export function w2Facing(ctx, o) {
  const len = Math.round(o.length * 10) / 10;
  const w = o.width ?? 4;
  const pc = ctx.rect(
    { id: o.id, name: o.name, qty: o.qty ?? 1, schematic: true, note: o.note ?? `Длина ${len} см, ширина полосы ${w * 2} см, кроить по косой` },
    len, w * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  pc.guide([P(0, w), P(len, w)], { style: 'dashdot', label: 'сгиб' });
  pc.grain(P(8, w * 0.5), P(len - 8, w * 0.5));
  return pc;
}
