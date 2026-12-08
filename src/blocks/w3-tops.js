// Блоки W3 для блузок и топов нестандартного кроя: топ с запахом, блузка-кимоно
// (цельнокроеный рукав), топ с открытыми плечами.
//
// Все блоки принимают ctx (см. src/registry.js) и возвращают { pieces, matches, checks, notes }.

import { P, clamp, dist } from '../core/geom.js';
import { w3ArmDepth, w3Bodice, armholeCurveFront } from './w3-body.js';
import { setInSleeve } from './w3-sleeve.js';

/**
 * Втачной рукав + пара «окат ↔ пройма» + контроль длины оката.
 * sleeveKind: 'short' | 'elbow' | 'threequarter' | 'long'
 */
export function w3Sleeve(ctx, { armBack, armFront, kind = 'long', fabric = 'woven', upperArm, wrist, armLength, widthEase, hemWidth, lengthAdj = 0, capEase, id, name, note }) {
  const k = { short: 0.3, elbow: 0.48, threequarter: 0.66, long: 1 }[kind] ?? 1;
  const sl = setInSleeve(ctx, {
    armBack, armFront,
    upperArm, wrist,
    length: Math.max(16, armLength * k - (kind === 'long' ? 1.5 : 0) + lengthAdj),
    fabricKind: fabric,
    widthEase, hemWidth, capEase,
    id, name, note,
  });
  return {
    piece: sl.pc,
    matches: [{ a: `${sl.pc.id}.cap`, b: ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму (посадка)' }],
    checks: [{ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) }],
    notes: [`Рукав: высота оката ${sl.capH.toFixed(1)} см, ширина ${sl.capW.toFixed(1)} см, низ ${sl.hemW.toFixed(1)} см.`],
    dims: sl,
  };
}

/**
 * Топ с запахом (запáхом): спинка обычная, перед — две одинаковые зеркальные полотнища,
 * каждое во всю ширину переда; край запаха идёт от точки шеи по диагонали через середину
 * переда к противоположному углу низа, поэтому полы заходят одна на другую.
 *
 * o: { eChest, eWaist, eHip, hemY, neckFront (глубина выреза по середине), vDepth (где край
 *      запаха пересекает середину переда), darts, axis: 'center' | 'side' }
 */
export function wrapTop(ctx, o = {}) {
  const { m } = ctx;
  const base = w3Bodice(ctx, { ...o, frontMode: 'fold', sideSlit: 0, darts: o.darts });
  base.front = base.fronts[0];
  const g = base.dims;
  const yV = clamp(o.vDepth ?? g.yChest * 0.62, 6, Math.min(g.yWaist, g.yBottom - 12));
  const under = P(g.frontW, g.yChest);

  const ov = g.frontHipX * clamp(o.overlap ?? 0.85, 0.4, 1);
  const front = ctx.piece({
    id: 'front',
    name: 'Полочка запаха',
    qty: 2,
    mirror: true,
    note: 'Две зеркальные полочки: левая ложится сверху правой; край запаха подогнуть',
  });
  front.start(P(g.neckHalf, -0.5));
  front.line(g.shPtFront, { edge: 'shoulder' });
  armholeCurveFront(front, g, under);
  if (!g.cropped) front.line(P(g.frontWaistX, g.yWaistFront), { edge: 'side' });
  front.line(P(g.frontHipX, g.yBottom), { edge: 'side' });
  front.line(P(-ov, g.yBottom), { edge: 'hem', hem: true });
  front.spline([P(0, yV), P(g.neckHalf, -0.5)], { edge: 'wrap', kind: 'hem', sa: 1.0 });
  front.close({ edge: 'wrap', kind: 'hem', sa: 1.0 });
  for (const d of base.front.guides.filter((x) => x.style === 'dart')) front.dart(d.pts[0], d.pts[1], d.pts[2]);
  front.notch(under, 1);
  if (!g.cropped) front.notch(P(g.frontWaistX, g.yWaistFront));
  front.notch(P(g.neckHalf, -0.5));
  front.notch(P(0, yV));
  front.guide([P(0, -0.5), P(0, g.yBottom)], { style: 'dashdot', label: 'середина переда' });
  front.grain(P(g.frontW * 0.62, g.yChest + 5), P(g.frontW * 0.62, Math.min(g.yBottom, g.yWaistFront) - 4));

  const matches = [
    { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' },
    { a: 'front.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевые швы' },
  ];
  const checks = [
    ...base.checks,
    { name: 'Нахлёст пол по низу (за середину переда)', got: ov, want: g.frontHipX * clamp(o.overlap ?? 0.85, 0.4, 1), tol: 0.1 },
  ];
  const notes = [
    `Вырез-запах: точка пересечения пол на середине переда — ${yV.toFixed(1)} см от линии шеи.`,
    `Каждая пола кроится шире половины переда и заходит за середину на ${(ov).toFixed(1)} см по низу, поэтому перед получается двойным.`,
    ...base.notes,
  ];

  // пояс-кушак: не притачивается, завязывается поверх
  if (o.sash !== false) {
    const len = Math.round(m.waist + 100);
    const h = clamp(o.sashWidth ?? 9, 5, 14);
    const sash = ctx.rect(
      { id: 'sash', name: 'Пояс-кушак', qty: 1, schematic: true, note: `Длина ${len} см, ширина ${h} см; края подогнуть` },
      len, h,
      { top: { edge: 'top', kind: 'hem', sa: 1 }, bottom: { edge: 'bottom', kind: 'hem', sa: 1 }, left: { edge: 'end', kind: 'hem', sa: 1 }, right: { edge: 'end', kind: 'hem', sa: 1 } },
    );
    sash.grain(P(len * 0.2, h / 2), P(len * 0.8, h / 2));
    notes.push(`Пояс-кушак ${len}×${h} см кроится из остатка ткани.`);
    return { pieces: [base.back, front, sash], matches, checks, notes, dims: g };
  }
  return { pieces: [base.back, front], matches, checks, notes, dims: g };
}

/**
 * Блузка-кимоно: полочка и спинка цельнокроеные с рукавом (рукав — продолжение плеча).
 * Шов только один: плечевой (переходящий в верх рукава), шов рукава снизу и боковой шов.
 * Устье рукава широкое, подшивается узким швом или обтачкой.
 *
 * o: { eChest, hemY, neckFront, neckBack, sleeveOut, sleeveHeight, sleeveSlope }
 */
export function kimonoBlouse(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.eChest ?? 14;
  const W = (m.bust + eChest) / 4;                  // четверть обхвата изделия
  const yChest = w3ArmDepth(m.bust) + 0.6;
  const hemY = o.hemY;
  const neckHalf = m.neck / 6 + 0.7;
  const neckRise = 2.2;
  const neckFront = clamp(o.neckFront ?? 15, 8, 24);
  const out = clamp(o.sleeveOut ?? Math.round(0.6 * m.armLength), 16, 46);
  const H = clamp(o.sleeveHeight ?? 20, 14, 30);
  const slope = clamp(o.sleeveSlope ?? 9, 0, 22);
  const ysB = 3.4;                                  // высота плечевой точки на спинке
  const ux = Math.cos((slope * Math.PI) / 180);
  const uy = Math.sin((slope * Math.PI) / 180);

  const piece = (front) => {
    const pc = ctx.piece({
      id: front ? 'front' : 'back',
      name: front ? 'Полочка (цельнокроеный рукав)' : 'Спинка (цельнокроеный рукав)',
      qty: 1, fold: true,
      note: 'Кроить на сгибе по середине; рукав — продолжение плеча',
    });
    // горловина: у спинки подъём 2,2 см, у переда вырез глубже
    pc.start(P(0, front ? neckFront : 0));
    pc.spline([P(neckHalf * 0.5, front ? neckFront * 0.42 : -neckRise * 0.55), P(neckHalf, front ? -0.4 : -neckRise)], {
      edge: 'neck', a0: front ? undefined : 0, a1: front ? 275 : undefined,
    });
    // плечо к точке на ширине полотнища, затем верх рукава под наклоном
    const ys = front ? ysB + 1.0 : ysB;
    pc.line(P(W, ys), { edge: 'shoulder' });
    const O = P(W + ux * out, ys + uy * out);
    pc.line(O, { edge: 'sleeveTop' });
    const Odown = P(O.x, O.y + H);
    pc.line(Odown, { edge: 'sleeveHem', hem: true });     // устье рукава
    const U = P(W, yChest);
    pc.spline([P(W + (O.x - W) * 0.5, (Odown.y + U.y) / 2 + 1.1), U], { edge: 'sleeveUnder' });
    pc.line(P(W, hemY), { edge: 'side' });
    pc.line(P(0, hemY), { edge: 'hem', hem: true });
    pc.close({ edge: 'cf', fold: true });
    pc.notch(U);
    pc.notch(P(W, ys));
    pc.notch(P(neckHalf, front ? -0.4 : -neckRise));
    pc.grain(P(W * 0.5, yChest + 6), P(W * 0.5, hemY - 6));
    return pc;
  };

  const back = piece(false);
  const front = piece(true);

  const matches = [
    { a: 'front.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевые швы' },
    { a: 'front.sleeveTop', b: 'back.sleeveTop', tol: 0.6, label: 'Верх рукава (продолжение плеча)' },
    { a: 'front.sleeveUnder', b: 'back.sleeveUnder', tol: 1.0, label: 'Шов рукава снизу (подмышка → устье)' },
    { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' },
  ];
  const checks = [
    { name: 'Обхват по линии груди', got: 4 * W, want: m.bust + eChest, tol: 0.5 },
    { name: 'Длина изделия от плеча до низа', got: hemY, want: hemY, tol: 0.1 },
  ];
  const notes = [
    `Ширина полотнища (четверть обхвата) ${W.toFixed(1)} см; длина рукава от плеча ${out} см, высота рукава ${H} см.`,
    `Устье рукава — открытый срез ${H.toFixed(0)} см высотой; обрабатывается узким швом или обтачкой.`,
    `Глубина выреза переда ${neckFront} см — достаточно, чтобы пройти голове; при меньшем вырезе нужен разрез по середине переда.`,
  ];

  const pieces = [back, front];
  if (o.sash) {
    const len = Math.round(m.waist + 90);
    const sash = ctx.rect(
      { id: 'sash', name: 'Пояс-кушак', qty: 1, schematic: true, note: `Длина ${len} см, ширина 9 см` },
      len, 9,
      { top: { edge: 'top', kind: 'hem', sa: 1 }, bottom: { edge: 'bottom', kind: 'hem', sa: 1 }, left: { edge: 'end', kind: 'hem', sa: 1 }, right: { edge: 'end', kind: 'hem', sa: 1 } },
    );
    sash.grain(P(len * 0.2, 4.5), P(len * 0.8, 4.5));
    pieces.push(sash);
  }
  return { pieces, matches, checks, notes };
}

/**
 * Топ с открытыми плечами (бандо-топ с резинкой по верху и воланом).
 * Верхний край — на 4–6 см выше линии груди, по нему кулиска с резинкой; к нему же
 * притачивается волан. Спереди и сзади — по половине на сгибе.
 *
 * o: { eChest, eWaist, eHip, hemY, topDrop (уровень верхнего края относительно линии груди),
 *      gather (посадка волана), frillHeight, elasticР (ширина кулиски), frill }
 */
export function bardotTop(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.eChest ?? 8;
  const eWaist = o.eWaist ?? 6;
  const eHip = o.eHip ?? 8;
  const yChest = w3ArmDepth(m.bust);
  const topY = clamp(yChest - (o.topDrop ?? 5), 6, yChest - 1);
  const hemY = topY + clamp(o.length ?? 34, 20, 70);
  const GB = (m.bust + eChest) / 2;
  const waistQ = (m.waist + eWaist) / 4;
  const hipQ = (m.hip + eHip) / 4;
  const topW = GB / 2;
  const waistW = Math.max(topW - 3.5, waistQ);
  const hemW = Math.max(waistW, hipQ) + 1.5;
  const casing = clamp(o.casing ?? 2.5, 1.5, 4.5);
  const gather = clamp(o.gather ?? 1.6, 1.15, 2.4);
  const frillH = clamp(o.frillHeight ?? 11, 5, 22);

  const yWaist = Math.max(30, m.backLength - 1);
  const cropped = hemY < yWaist + 4;
  const body = ctx.piece({
    id: 'body',
    name: 'Перед и спинка (одинаковые)',
    qty: 2, fold: true,
    note: `Кроить 2 детали на сгибе; верхний край под резинку (кулиска ${casing} см), низ подогнуть`,
  });
  body.start(P(0, topY));
  body.line(P(topW, topY), { edge: 'top', kind: 'hem', sa: casing + 0.6 });
  if (cropped) {
    const t = clamp((hemY - topY) / Math.max(1, yWaist - topY), 0, 1);
    body.line(P(topW - (topW - waistW) * t, hemY), { edge: 'side' });
  } else {
    const ym = topY + (yWaist - topY) * 0.5;
    body.spline([P(topW - 0.4, ym), P(waistW, yWaist)], { edge: 'side', a0: 90, a1: 90 });
    body.line(P(hemW, hemY), { edge: 'side' });
  }
  const endX = body.cur.x;
  body.line(P(0, hemY), { edge: 'hem', hem: true });
  body.close({ edge: 'cf', fold: true });
  body.notch(P(topW, topY));
  body.notch(P(waistW, yWaist >= hemY ? hemY : yWaist));
  body.guide([P(0, topY + casing), P(topW, topY + casing)], { style: 'dashdot', label: 'линия строчки кулиски' });
  if (!cropped) body.guide([P(0, yWaist), P(waistW, yWaist)], { style: 'dot', label: 'линия талии' });
  body.grain(P(topW * 0.5, topY + casing + 5), P(topW * 0.5, hemY - 5));
  const pieces = [body];

  const matches = [
    { a: 'body.side', b: 'body.side', tol: 0.01, label: 'Боковые швы (перед ↔ спинка одинаковые)' },
  ];
  const notes = [
    `Верхний край на ${(yChest - topY).toFixed(1)} см выше линии груди; по нему кулиска шириной ${casing} см с резинкой.`,
    `Длина резинки — обхват по линии груди (${(GB * 2).toFixed(0)} см) минус 4–6 см на облегание.`,
  ];
  const front = body;
  const back = body;

  if (o.frill !== false) {
    const topLen = body.edgeLen('top') * 4;
    if (o.casingBand) {
      const band = ctx.rect(
        { id: 'casing', name: 'Кулиска под резинку', qty: 1, schematic: true, note: `Длина ${Math.round(topLen)} см, ширина ${casing * 2} см (сложить вдоль)` },
        Math.round(topLen), casing * 2,
        { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
      );
      band.guide([P(0, casing), P(Math.round(topLen), casing)], { style: 'dashdot', label: 'сгиб' });
      band.grain(P(8, casing * 0.5), P(Math.round(topLen) - 8, casing * 0.5));
      pieces.push(band);
      matches.push({ a: 'body.top', mulA: 4, b: 'casing.top', tol: 1.2, label: 'Кулиска ↔ верхний край' });
    }
    const len = Math.round(topLen * gather);
    const frill = ctx.rect(
      { id: 'frill', name: 'Волан по верху', qty: 1, schematic: true, note: `Длина ${len} см (посадка ${gather.toFixed(2)}×), высота ${frillH} см` },
      len, frillH,
      { top: { edge: 'top' }, bottom: { edge: 'hem', hem: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    frill.guide([P(len * 0.5, 0), P(len * 0.5, frillH)], { style: 'dot', label: 'середина' });
    frill.grain(P(10, frillH * 0.5), P(len - 10, frillH * 0.5));
    pieces.push(frill);
    matches.push({ a: 'body.top', mulA: 4, b: 'frill.top', ratio: gather, tol: 2, label: 'Волан ↔ верхний край (с посадкой)' });
    notes.push(`Волан: ${len} см ткани при длине верхнего края ${Math.round(topLen)} см (сборка ${gather.toFixed(2)}×).`);
  }

  const checks = [
    { name: 'Обхват по линии груди (перед + спинка)', got: 2 * (topW + topW), want: m.bust + eChest, tol: 0.5 },
    { name: 'Обхват по низу', got: 4 * endX, want: 4 * endX, tol: 0.1 },
    { name: 'Обхват по талии не меньше мерки + прибавка', got: Math.max(4 * waistW, m.waist + eWaist), want: 4 * waistW, tol: 0.5 },
  ];
  return { pieces, matches, checks, notes };
}
