// Юбки особых форм: из клиньев, круговые (солнце), в сборку. Используют skirtDims из skirt.js.
import { P, angleOf, polar, clamp } from '../core/geom.js';
import { tangentCurve, arc } from '../core/curves.js';
import { mirrorXPts, reversePts, widthAtY } from '../core/poly.js';
import { skirtDims } from './skirt.js';

const R2D = 180 / Math.PI;

/**
 * Юбка из N одинаковых клиньев (4, 6, 8, 12): верх — по талии, на линии бёдер — по бёдрам, к низу расширяется на flare с каждой стороны клина.
 * o: { N, length, hipEase, waistEase, waistDrop, flare }
 * Возвращает { pieces:[клин], dims, checks, matches }.
 */
export function goreSkirt(ctx, o) {
  const d = skirtDims(ctx, { length: o.length, hipEase: o.hipEase, waistEase: o.waistEase, waistDrop: o.waistDrop, flare: 0 });
  const N = o.N;
  const a = d.Cw / (2 * N);
  const b = d.Ch / (2 * N);
  const c = b + o.flare;
  const { hipY, L } = d;
  // подъём бокового угла низа (низ перпендикулярен шву)
  let raise = 0;
  let th = 0;
  for (let i = 0; i < 5; i++) {
    th = Math.atan2(o.flare, L - raise - hipY);
    raise = clamp(((b + o.flare) * Math.tan(th)) / 2, 0, 0.4 * Math.max(4, L - hipY));
  }
  const corner = P(c, L - raise);
  const hip = P(b, hipY);
  const top = P(a, 0);
  const lowAng = angleOf(hip, corner);
  const chord = angleOf(top, hip);
  const a0 = Math.min(chord, lowAng) - 4;
  const curve = tangentCurve(top, hip, a0, lowAng, 0.4, 0.36);
  const hemR = tangentCurve(corner, P(0, L), 180 - th * R2D, 180, 0.38, 0.38);
  const sa = Math.max(ctx.sa, 1.5);
  const pc = ctx.piece({ id: 'gore', name: 'Клин юбки', qty: N });
  const left = (pts) => reversePts(mirrorXPts(pts, 0));
  pc.start(P(-a, 0));
  pc.line(P(a, 0), { edge: 'waist' });
  pc.path(curve, { edge: 'sideR', sa });
  pc.path([hip, corner], { edge: 'sideR', sa });
  pc.path(hemR, { edge: 'hem', hem: true });
  pc.path(left(hemR), { edge: 'hem', hem: true });
  pc.path([P(-corner.x, corner.y), P(-hip.x, hip.y)], { edge: 'sideL', sa });
  pc.path(left(curve), { edge: 'sideL', sa });
  pc.close({ edge: 'waist' });
  pc.notch(hip); pc.notch(P(-hip.x, hip.y));
  pc.guide([P(-b, hipY), P(b, hipY)], { style: 'dot' });
  pc.text(P(0, hipY - 0.7), 'линия бёдер', { size: 0.3 });
  pc.grain(P(0, hipY * 0.6), P(0, L - 5));
  const checks = [
    { name: 'Обхват по бёдрам (все клинья)', got: N * widthAtY(pc.outline(), hipY), want: d.Ch, tol: 0.4 },
    { name: 'Обхват по талии (все клинья)', got: N * 2 * a, want: d.Cw, tol: 0.1 },
  ];
  return { pieces: [pc], dims: { ...d, a, b, c, raise }, checks, matches: [{ a: 'gore.sideR', b: 'gore.sideL', tol: 0.05, label: 'Боковые срезы клина' }] };
}

/**
 * Круговая юбка: fraction — доля круга (1 — «солнце», 0.75, 0.5 — «полусолнце», 0.25 — «четверть»).
 * Выкраивается из секторов по 90° (число секторов = 4·fraction). o: { fraction, length, waistEase, waistDrop }
 */
export function circleSkirt(ctx, o) {
  const { m } = ctx;
  const drop = o.waistDrop ?? 0;
  const hh = m.waistToHip;
  const waistBase = drop >= 0 ? m.waist + (m.hip - m.waist) * Math.min(1, drop / hh) : m.waist - 0.8 * drop;
  const Cw = waistBase + (o.waistEase ?? 1.5);
  const f = o.fraction;
  const r = Cw / (2 * Math.PI * f);
  const R = r + o.length;
  const sectors = Math.round(4 * f);
  const O = P(0, 0);
  const A1 = 135; // левый луч (вниз-влево), правый — 45°
  const pc = ctx.piece({ id: 'sector', name: sectors === 1 ? 'Четверть круга' : 'Сектор юбки (¼ круга)', qty: sectors });
  const sa = Math.max(ctx.sa, 1.5);
  pc.start(polar(O, A1, r));
  pc.line(polar(O, A1, R), { edge: 'seamL', sa });
  pc.path(arc(O, polar(O, A1, R), polar(O, 45, R), false), { edge: 'hem', hem: true });
  pc.line(polar(O, 45, r), { edge: 'seamR', sa });
  pc.path(arc(O, polar(O, 45, r), polar(O, A1, r), true), { edge: 'waist' });
  pc.close({ edge: 'waist' });
  pc.notch(polar(O, 90, r));
  pc.grain(polar(O, 90, r + 5), polar(O, 90, R - 5));
  const checks = [
    { name: 'Длина линии талии (все секторы)', got: sectors * pc.edgeLen('waist'), want: Cw, tol: 0.1 },
    { name: 'Длина юбки по центру сектора', got: R - r, want: o.length, tol: 0.05 },
  ];
  const hemLen = sectors * pc.edgeLen('hem');
  return { pieces: [pc], dims: { Cw, r, R, sectors, hemLen }, checks, matches: [{ a: 'sector.seamL', b: 'sector.seamR', tol: 0.01, label: 'Боковые срезы сектора' }] };
}

/**
 * Юбка в сборку: два прямоугольных полотнища; верх собирается на резинку или на пояс.
 * o: { length, fullness (ширина низа/верха относительно обхвата бёдер), waistType:'elastic'|'band', elasticW, bandWidth }
 */
export function gatheredSkirt(ctx, o) {
  const { m } = ctx;
  const Ch = m.hip + 4;
  const totalW = Ch * o.fullness;
  const panelW = totalW / 2;
  const elastic = o.waistType === 'elastic';
  const topAllow = elastic ? o.elasticW + 2 : 0; // кулиска под резинку входит в припуск сверху
  const bodyH = elastic ? o.length : o.length - o.bandWidth;
  const pieces = [];
  const panel = ctx.rect({ id: 'panel', name: 'Полотнище юбки', qty: 2, schematic: true },
    panelW, bodyH, { top: { edge: 'top', sa: elastic ? topAllow : undefined }, bottom: { edge: 'hem', hem: true }, left: { edge: 'side1' }, right: { edge: 'side2' } });
  panel.notch(P(panelW / 2, 0));
  panel.grain(P(panelW * 0.25, bodyH * 0.25), P(panelW * 0.25, bodyH * 0.75));
  pieces.push(panel);
  const checks = [];
  let notes;
  if (elastic) {
    const elLen = m.waist - 2;
    notes = [`Резинка шириной ${o.elasticW} см, длина ≈ ${elLen.toFixed(0)} см (по талии минус 2 см; при необходимости подгоните по месту). Сборка равномерно по всему верху.`];
  } else {
    const Cw = m.waist + 1.5;
    const belt = ctx.rect({ id: 'belt', name: 'Пояс', qty: 1, schematic: true, note: 'Приклеить флизелин' }, Cw + 3, o.bandWidth * 2);
    belt.guide([P(0, o.bandWidth), P(Cw + 3, o.bandWidth)], { style: 'dashdot', label: 'сгиб' });
    belt.grain(P((Cw + 3) * 0.2, o.bandWidth * 0.5), P((Cw + 3) * 0.8, o.bandWidth * 0.5));
    pieces.push(belt);
    checks.push({ name: 'Длина пояса', got: belt.edgeLen('top') - 3, want: Cw, tol: 0.05 });
    notes = [`Верх каждого полотнища (${panelW.toFixed(0)} см) соберите до ${(Cw / 2).toFixed(1)} см и пришейте к поясу. Молнию вшейте в боковой шов.`];
  }
  checks.push({ name: 'Ширина полотнищ = пышность × обхват бёдер', got: 2 * panelW, want: totalW, tol: 0.01 });
  return { pieces, checks, matches: [], notes, dims: { totalW, panelW, bodyH } };
}

/**
 * Юбка со складками (плиссе/бантовые): прямоугольное полотно, на которое заложены складки.
 * Полотно кроится в 2–3 раза шире обхвата; на детали размечены линии сгибов складок.
 * o: { length, pleats (шт на половину переда), depth (глубина складки, см), hipEase, waistEase, waistDrop, bandWidth }
 */
export function pleatedSkirt(ctx, o = {}) {
  const d = skirtDims(ctx, { length: o.length, hipEase: o.hipEase ?? 4, waistEase: o.waistEase ?? 1.5, waistDrop: o.waistDrop ?? 0, flare: 0 });
  const n = Math.max(2, Math.round(o.pleats ?? 5)); // складок на половинку (перед или спинку)
  const depth = clamp(o.depth ?? 5, 2, 10);
  const visibleW = d.Ch / 4; // видимая ширина половинки по бёдрам
  const panelW = visibleW + n * depth * 2; // ткань на складки
  const bodyH = o.length - (o.bandWidth ?? 4);
  const pieces = [];
  const front = ctx.piece({ id: 'front', name: 'Переднее полотно (со складками)', qty: 1, fold: true, note: `Складок ${n}, глубина ${depth} см` });
  front.start(P(0, 0));
  front.line(P(panelW, 0), { edge: 'top' });
  front.line(P(panelW, bodyH), { edge: 'side' });
  front.line(P(0, bodyH), { edge: 'hem', hem: true });
  front.close({ edge: 'cf', fold: true });
  // разметка складок
  for (let i = 1; i <= n; i++) {
    const x = (panelW * i) / (n + 1);
    front.guide([P(x - depth, 1.5), P(x - depth, bodyH - 2)], { style: 'dashdot', label: 'сгиб' });
    front.guide([P(x + depth, 1.5), P(x + depth, bodyH - 2)], { style: 'dot' });
  }
  front.notch(P(panelW * 0.5, 0));
  front.grain(P(panelW * 0.5, 4), P(panelW * 0.5, bodyH - 4));
  pieces.push(front);
  const back = front.clone({ id: 'back', name: 'Заднее полотно (со складками)' });
  pieces.push(back);
  // пояс
  const band = ctx.rect({ id: 'band', name: 'Пояс', qty: 1, schematic: true, note: 'Приклеить флизелин' }, Math.round(d.Cw) + 3, (o.bandWidth ?? 4) * 2);
  band.guide([P(0, o.bandWidth ?? 4), P(Math.round(d.Cw) + 3, o.bandWidth ?? 4)], { style: 'dashdot', label: 'сгиб' });
  band.grain(P(12, 2), P(Math.round(d.Cw) - 9, 2));
  pieces.push(band);
  // верх полотнищ шире пояса — разница уходит в складки, поэтому сопоставлять их длины нельзя
  const checks = [
    { name: 'Длина пояса = обхват талии', got: band.edgeLen('top') - 3, want: d.Cw, tol: 0.5 },
    { name: 'Полотно шире обхвата в 1,5–3 раза', got: panelW / visibleW, want: 1 + (2 * n * depth) / visibleW, tol: 0.01 },
  ];
  return {
    pieces,
    dims: d,
    checks,
    matches: [],
    notes: [
      `Ткани нужно в ${(panelW / visibleW).toFixed(1)} раза больше обхвата бёдер: полотно ${(panelW * 2).toFixed(0)} см шириной при обхвате ${d.Ch.toFixed(0)} см.`,
      `Складок на каждой половинке: ${n}, глубина ${depth} см. Разметка сгибов нанесена на детали.`,
    ],
  };
}

/**
 * Юбка с запахом: спинка — две половинки, перед — две полочки, левая с нахлёстом.
 * o: { length, hipEase, waistEase, waistDrop, overlap, bandWidth }
 */
export function wrapSkirt(ctx, o = {}) {
  const d = skirtDims(ctx, { length: o.length, hipEase: o.hipEase ?? 4, waistEase: o.waistEase ?? 1.5, waistDrop: o.waistDrop ?? 0, flare: o.flare ?? 1 });
  const ov = clamp(o.overlap ?? 8, 3, 20);
  const bandW = o.bandWidth ?? 3.5;
  const bodyH = o.length - bandW;
  const W = d.Ch / 4; // полуобхват на половинку
  const waist = d.Cw / 4;
  const pieces = [];

  const panel = (id, name, extra, mirror) => {
    const pc = ctx.piece({ id, name, qty: mirror ? 2 : 1, mirror: !!mirror, note: extra > 0 ? `Нахлёст ${ov} см` : '' });
    const wTop = waist + extra;
    const wBot = W + extra + (o.flare ?? 1);
    pc.start(P(0, 0));
    pc.line(P(wTop, 0), { edge: 'top' });
    pc.line(P(wBot, bodyH), { edge: 'side' });
    pc.line(P(0, bodyH), { edge: 'hem', hem: true });
    pc.close({ edge: 'cf' });
    pc.notch(P(wTop * 0.5, 0));
    pc.grain(P(wTop * 0.5, 4), P(wTop * 0.5, bodyH - 4));
    if (extra > 0) pc.text(P(extra / 2, bodyH * 0.5), 'нахлёст', { size: 0.3, angle: -90 });
    return pc;
  };

  const backL = panel('back-left', 'Спинка (левая половинка)', 0, false);
  const backR = panel('back-right', 'Спинка (правая половинка)', 0, true);
  const frontL = panel('front-left', 'Полочка с нахлёстом', ov, false);
  const frontR = panel('front-right', 'Полочка под нахлёст', 0, true);
  pieces.push(frontL, frontR, backL, backR);

  const bandLen = Math.round(d.Cw) + ov + 3;
  const band = ctx.rect({ id: 'band', name: 'Пояс (с завязками)', qty: 1, schematic: true, note: `Длина ${bandLen} см, приклеить флизелин` }, bandLen, bandW * 2);
  band.guide([P(0, bandW), P(bandLen, bandW)], { style: 'dashdot', label: 'сгиб' });
  band.grain(P(12, 1.4), P(bandLen - 9, 1.4));
  pieces.push(band);

  return {
    pieces,
    dims: d,
    checks: [{ name: 'Обхват по бёдрам (4 половинки)', got: 4 * W, want: d.Ch, tol: 0.01 }],
    matches: [
      { a: 'front-left.side', b: 'back-left.side', tol: 0.6, label: 'Боковой шов (левый)' },
      { a: 'front-right.side', b: 'back-right.side', tol: 0.6, label: 'Боковой шов (правый)' },
    ],
    notes: [`Нахлёст переда ${ov} см — юбка застёгивается на пуговицу или завязки пояса.`],
  };
}
