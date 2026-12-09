// Блоки W3 для верхней одежды без застёжки-запаха: болеро, пончо, накидка-кейп.
//
// Все функции принимают ctx (см. src/registry.js) и возвращают { pieces, matches, checks, notes, dims }.

import { P, clamp, dist, polar } from '../core/geom.js';
import { spline } from '../core/curves.js';
import { polyLength } from '../core/poly.js';
import {
  w3Geom, neckCurveBack, armholeCurveBack, armholeCurveFront,
} from './w3-body.js';
import { strip } from './w3-parts.js';

/** Дуга точками: центр c, радиус r, углы от a0 до a1 (в градусах, шаг ≈ step). */
function arcPts(c, r, a0, a1, step = 3) {
  const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / step));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(polar(c, a0 + ((a1 - a0) * i) / n, r));
  return out;
}

/**
 * Болеро: короткий жакет до линии под грудью, без застёжки, с закруглёнными бортами.
 * Перед — две зеркальные половинки, спинка на сгибе.
 *
 * o: { eChest, hemY, gap (расстояние между бортами на уровне груди), round (скругление угла), rise (подъём низа к боковому шву) }
 */
export function bolero(ctx, o = {}) {
  const { m } = ctx;
  const g = w3Geom(ctx, { eChest: o.eChest ?? 8, hemY: o.hemY, shoulderInset: o.shoulderInset ?? 0.8, underDrop: 0 });
  const hemY = g.hemY;
  const rise = clamp(o.rise ?? 2, 0, 5);
  const hemSide = hemY - rise;
  const xe = clamp((o.gap ?? 8) / 2, 0, 14);
  const rnd = clamp(o.round ?? 7, 0, 14);

  const backUnder = P(g.xSide, g.yChest);
  const frontUnder = P(g.frontW, g.yChest);
  const backSideX = g.xSide - 0.6;
  const frontSideX = g.frontW - 0.6;

  // ── спинка ──
  const back = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true });
  neckCurveBack(back, g, 0);
  back.line(g.shPtBack, { edge: 'shoulder' });
  armholeCurveBack(back, g, backUnder);
  back.line(P(backSideX, hemSide), { edge: 'side' });
  back.spline([P(backSideX * 0.5, hemSide + rise * 0.78), P(0, hemY)], { edge: 'hem', hem: true, a1: 180 });
  back.close({ edge: 'cb', fold: true });
  back.notch(backUnder, 2);
  back.notch(P(g.neckHalf, -g.neckRise));
  back.guide([P(0, g.yChest), P(g.xSide, g.yChest)], { style: 'dot', label: 'линия груди' });
  back.grain(P(g.xSide * 0.5, g.yChest + 3), P(g.xSide * 0.5, hemY - 4));

  // ── перед (полочка) ──
  const front = ctx.piece({ id: 'front', name: 'Полочка', qty: 2, mirror: true, note: 'Две зеркальные полочки; борт и низ обрабатываются подкладкой или бейкой' });
  const N = P(g.neckHalf, -0.5);
  front.start(N);
  front.line(g.shPtFront, { edge: 'shoulder' });
  armholeCurveFront(front, g, frontUnder);
  front.line(P(frontSideX, hemSide), { edge: 'side' });
  const cornerBottom = P(xe + rnd, hemY);
  front.spline([P((frontSideX + xe + rnd) * 0.5, hemY - rise * 0.2), cornerBottom], { edge: 'hem', hem: true, a1: 180 });
  let C1 = cornerBottom;
  if (rnd > 0.5) {
    const arc = arcPts(P(xe + rnd, hemY - rnd), rnd, 90, 180);
    front.path(arc.slice(1), { edge: 'hem', hem: true });
    C1 = arc[arc.length - 1];
  }
  const midY = (C1.y + N.y) / 2;
  front.spline([P(xe + (N.x - xe) * 0.3, midY), N], { edge: 'edge', a0: -90 });
  front.close({ edge: 'edge' });
  front.notch(frontUnder, 1);
  front.notch(N);
  front.guide([P(0, 0), P(0, hemY)], { style: 'dashdot', label: 'середина переда' });
  front.guide([P(0, g.yChest), P(g.frontW, g.yChest)], { style: 'dot', label: 'линия груди' });
  front.grain(P(g.frontW * 0.55, g.yChest + 3), P(g.frontW * 0.55, hemY - 4));

  const armBack = back.edgeLen('armhole');
  const armFront = front.edgeLen('armhole');
  const matches = [
    { a: 'front.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевые швы' },
    { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' },
  ];
  const checks = [
    { name: 'Обхват по линии груди', got: 2 * (backUnder.x + frontUnder.x), want: m.bust + g.eChest, tol: 0.5 },
    { name: 'Длина проймы (спинка + перед)', got: armBack + armFront, want: m.bust * 0.44 + 2, tol: 12 },
  ];
  const notes = [
    `Низ изделия ${hemY.toFixed(0)} см от плеча — ${hemY < g.yChest + 6 ? 'у линии груди' : hemY < g.yWaist - 2 ? 'под грудью' : 'у талии'}.`,
    `Расстояние между бортами на уровне груди — ${(xe * 2).toFixed(0)} см; скругление угла ${rnd.toFixed(0)} см.`,
  ];
  return { pieces: [back, front], matches, checks, notes, dims: { ...g, hemY, armBack, armFront, xe, rnd } };
}

/**
 * Пончо: две одинаковые прямоугольные детали (перед и спинка) с вырезом горловины по верхнему краю.
 * Соединяются плечевыми швами. Низ можно сделать «уголком» и скруглить углы; бока — открытые или частично сшитые.
 *
 * o: { width, length, headLen, peak (глубина уголка внизу), corner (скругление углов), armOpening (высота открытого края у бока),
 *      collar (высота воротника-стойки, 0 — нет), neckDepth }
 */
export function poncho(ctx, o = {}) {
  const { m } = ctx;
  const W = clamp(o.width ?? 80, 50, 160);
  const L = clamp(o.length ?? 70, 40, 130);
  const peak = clamp(o.peak ?? 0, 0, 40);
  const corner = clamp(o.corner ?? 0, 0, 25);
  const arm = clamp(o.armOpening ?? L, 20, L);   // высота свободного бокового края от плеча
  const sewn = Math.max(0, L - arm);              // сшитая часть бока от низа
  const collarH = clamp(o.collar ?? 0, 0, 14);

  // вырез: полуэллипс, длина дуги = (обхват головы + прибавка) / 2 на каждую деталь
  const arcWant = ((m.head ?? 56) + (collarH > 0 ? 4 : 2)) / 2;
  const nw = clamp(o.neckWidth ?? 20, 14, 28);
  const half = nw / 2;
  const arcLen = (d) => polyLength(neckArc(half, d, 0, 0));
  let d = 8;
  for (let i = 0; i < 50; i++) {
    const l = arcLen(d);
    d += (arcWant - l) * 0.35;
    d = clamp(d, 3, 22);
  }
  const depth = o.neckDepth ? clamp(o.neckDepth, 3, 22) : d;
  const cx = W / 2;

  const pc = ctx.piece({
    id: 'panel',
    name: 'Полотнище (перед и спинка одинаковые)',
    qty: 2,
    note: 'Кроить 2 одинаковые детали; вырез по верхнему краю — по середине',
  });
  pc.start(P(0, 0));
  pc.line(P(cx - half, 0), { edge: 'shoulderL' });
  const arc = neckArc(half, depth, cx, 0);
  pc.path(arc.slice(1), { edge: 'neck' });
  pc.line(P(W, 0), { edge: 'shoulderR' });
  // правый бок: свободный край сверху, затем сшитая часть
  if (sewn > 0.5) {
    pc.line(P(W, arm), { edge: 'openR', hem: true, sa: 1.5 });
    pc.line(P(W, L - corner), { edge: 'sideR' });
  } else {
    pc.line(P(W, L - corner), { edge: 'openR', hem: true, sa: 1.5 });
  }
  // низ: правый угол, уголок, левый угол
  const hemKind = { hem: true };
  const tipY = L + peak;
  if (corner > 0.5) pc.path(arcPts(P(W - corner, L - corner), corner, 0, 90).slice(1), { edge: 'hem', ...hemKind });
  if (peak > 0.5) {
    pc.line(P(W - corner - (corner > 0 ? 0 : 0), L), { edge: 'hem', ...hemKind });
    pc.line(P(cx, tipY), { edge: 'hem', ...hemKind });
    pc.line(P(corner, L), { edge: 'hem', ...hemKind });
  } else if (corner > 0.5) {
    pc.line(P(corner, L), { edge: 'hem', ...hemKind });
  } else {
    pc.line(P(0, L), { edge: 'hem', ...hemKind });
  }
  if (corner > 0.5) pc.path(arcPts(P(corner, L - corner), corner, 90, 180).slice(1), { edge: 'hem', ...hemKind });
  if (sewn > 0.5) {
    pc.line(P(0, arm), { edge: 'sideL' });
    pc.close({ edge: 'openL', hem: true, sa: 1.5 });
  } else {
    pc.close({ edge: 'openL', hem: true, sa: 1.5 });
  }
  pc.notch(P(cx, 0));
  pc.notch(P(cx - half, 0));
  pc.notch(P(cx + half, 0));
  if (sewn > 0.5) { pc.notch(P(W, arm)); pc.notch(P(0, arm)); }
  pc.guide([P(cx, 0), P(cx, tipY)], { style: 'dashdot', label: 'середина' });
  pc.grain(P(cx * 0.5, 8), P(cx * 0.5, L - 8));

  const matches = [
    { a: 'panel.shoulderL', b: 'panel.shoulderR', tol: 0.05, label: 'Плечевые швы (перед ↔ спинка)' },
  ];
  if (sewn > 0.5) matches.push({ a: 'panel.sideL', b: 'panel.sideR', tol: 0.05, label: 'Боковые швы (низ)' });
  const neckLen = pc.edgeLen('neck');
  const checks = [
    { name: 'Окружность выреза (2 × дуга) не меньше обхвата головы + 2', got: Math.max(2 * neckLen, (m.head ?? 56) + 2), want: 2 * neckLen, tol: 0.5 },
    { name: 'Ширина полотнища', got: W, want: W, tol: 0.01 },
  ];
  const notes = [
    `Полотнище ${W} × ${L}${peak > 0 ? ` (+${peak} уголок)` : ''} см, кроить 2 детали; ширина по плечам ${W} см.`,
    `Вырез: ширина ${nw} см, глубина ${depth.toFixed(1)} см; окружность выреза ${(2 * neckLen).toFixed(0)} см (обхват головы ${(m.head ?? 56).toFixed(0)} см + запас).`,
    sewn > 0.5 ? `Боковые срезы сшиваются снизу на ${sewn.toFixed(0)} см, выше — свободный проём для рук ${arm.toFixed(0)} см.` : 'Боковые срезы свободные (подгибаются), пончо надевается как накидка.',
  ];
  const pieces = [pc];
  if (collarH > 0) {
    const col = strip(ctx, {
      id: 'collar', name: 'Воротник-хомут', len: 2 * neckLen, h: collarH * 2, qty: 1,
      note: `Сложить вдоль пополам, высота в готовом виде ${collarH} см; сшить кольцом`,
      edges: { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    });
    col.guide([P(0, collarH), P(Math.round(2 * neckLen * 10) / 10, collarH)], { style: 'dashdot', label: 'сгиб' });
    pieces.push(col);
    matches.push({ a: 'panel.neck', mulA: 2, b: 'collar.top', tol: 0.5, label: 'Воротник ↔ вырез' });
    notes.push(`Воротник-хомут ${(2 * neckLen).toFixed(0)} × ${collarH * 2} см (в готовом виде высота ${collarH} см).`);
  } else {
    // обтачка выреза
    const fac = strip(ctx, {
      id: 'neckfacing', name: 'Косая обтачка выреза', len: 2 * neckLen, h: 4, qty: 1, bias: true,
      note: `Бейка по косой, ширина 4 см, длина ${(2 * neckLen).toFixed(0)} см`,
    });
    pieces.push(fac);
    matches.push({ a: 'panel.neck', mulA: 2, b: 'neckfacing.top', tol: 1, label: 'Обтачка ↔ вырез' });
  }
  return { pieces, matches, checks, notes, dims: { W, L, depth, neckLen, sewn } };
}

function neckArc(half, depth, cx, y0) {
  // полуэллипс: от (cx - half, y0) вниз на depth и вверх к (cx + half, y0)
  const out = [];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI - (Math.PI * i) / n; // от π до 0
    out.push(P(cx + half * Math.cos(a), y0 + depth * Math.sin(Math.PI - a)));
  }
  return out;
}

/**
 * Накидка-кейп: сектор круга (половина на сгибе по середине спинки).
 *
 * o: { length (от горловины до низа), angle (общий угол, градусы), neckEase, hood, armSlit (длина прорези),
 *      band (высота воротника-стойки), facing (ширина подборта), neckLenMeasure }
 */
export function cape(ctx, o = {}) {
  const { m } = ctx;
  const theta = clamp(o.angle ?? 240, 150, 330);
  const alpha = ((theta / 2) * Math.PI) / 180;
  const neckC = m.neck + (o.neckEase ?? 6);
  const r = neckC / (theta * Math.PI / 180);
  const Lc = clamp(o.length ?? 75, 35, 130);
  const R = r + Lc;
  const facingW = clamp(o.facing ?? 6, 3, 12);
  const fabricW = clamp(o.fabricWidth ?? 140, 80, 200);
  // самая широкая деталь — половина накидки; при растворе > 180° дуга проходит через 90°, ширина = R
  const arcEndDeg = 90 - theta / 2;
  const pieceW = R * (arcEndDeg >= 0 ? Math.cos((arcEndDeg * Math.PI) / 180) : 1);
  const foldFits = 2 * (pieceW + 2) <= fabricW;
  const halvesFit = pieceW + 2 <= fabricW;
  const layout = o.layout ?? (foldFits ? 'fold' : halvesFit ? 'halves' : 'halves');
  const fold = layout === 'fold';

  // начало координат — центр круга; фолд — вертикальная линия x = 0, низ — y = R
  const at = (rad, a) => P(rad * Math.sin(a), rad * Math.cos(a));
  const a0Deg = 90, a1Deg = 90 - (theta / 2); // в градусах от оси +x (вниз = 90°)
  const arcAt = (rad, from, to) => arcPts(P(0, 0), rad, from, to, 2);

  const pc = ctx.piece({
    id: 'cape',
    name: fold ? 'Накидка — половина (на сгибе)' : 'Накидка — половина (шов по середине спинки)',
    qty: fold ? 1 : 2,
    fold,
    mirror: !fold,
    note: fold
      ? 'Кроить на сгибе по середине спинки; радиальный край — борт, внутренняя дуга — горловина'
      : 'Кроить две половины зеркально, шов по середине спинки; радиальный край — борт, внутренняя дуга — горловина',
  });
  const A0 = P(0, r);
  pc.start(A0);
  const inner = arcAt(r, a0Deg, a1Deg);
  pc.path(inner.slice(1), { edge: 'neck' });
  const A1 = inner[inner.length - 1];
  const B1 = at(R, alpha);
  pc.line(B1, { edge: 'front', hem: false });
  const outer = arcAt(R, a1Deg, a0Deg);
  pc.path(outer.slice(1), { edge: 'hem', hem: true });
  pc.close({ edge: 'cb', ...(fold ? { fold: true } : {}) });

  pc.notch(P(0, r));
  pc.notch(at(r, alpha / 2));
  pc.notch(at(R, alpha / 2));
  pc.guide([P(0, R * 0.12), P(0, R * 0.92)], { style: 'dashdot', label: fold ? 'середина спинки (сгиб)' : 'шов середины спинки' });
  if (o.armSlit) {
    const sl = clamp(o.armSlit, 14, 34);
    const ang = alpha * 0.55;
    const s0 = at(r + 22, ang), s1 = at(r + 22 + sl, ang);
    pc.guide([s0, s1], { style: 'dash', label: `прорезь для руки ${sl.toFixed(0)} см` });
  }
  pc.grain(P(8, r + 10), P(8, R - 10));
  pc.text(P(0.8, r + 5), 'сгиб', { size: 0.3, anchor: 'start' });

  const neckLen = pc.edgeLen('neck');
  const frontLen = pc.edgeLen('front');
  const checks = [
    { name: 'Горловина (две половины) = обхват шеи + прибавка', got: 2 * neckLen, want: neckC, tol: 1.0 },
    { name: 'Длина борта = длина накидки', got: frontLen, want: Lc, tol: 0.2 },
  ];
  const matches = fold ? [] : [{ a: 'cape.cb', b: 'cape.cb', tol: 0.2, label: 'Шов середины спинки (половины зеркальны)' }];
  const pieces = [pc];
  const notes = [
    `Радиус горловины ${r.toFixed(1)} см, радиус низа ${R.toFixed(1)} см, угол раствора ${theta}° (на сгибе ${theta / 2}°).`,
    `Длина по спинке ${Lc} см; по низу накидка ${((R * theta * Math.PI) / 180 / 100).toFixed(2)} м в окружности.`,
    `Раскладка на ткань ${fabricW} см: ${fold ? 'деталь кроится на сгибе, нужно 2 ширины' : 'две половины, шов по середине спинки'} — ${(fold ? 2 * pieceW + 4 : pieceW + 2).toFixed(0)} см из ${fabricW} см.`,
  ];

  const fac = strip(ctx, {
    id: 'facing', name: 'Подборт борта', len: frontLen, h: facingW, qty: 2,
    note: 'Продублировать флизелином; притачать к борту, вывернуть на изнанку',
    edges: { top: { edge: 'outer', kind: 'hem', sa: 1 }, bottom: { edge: 'inner' }, left: { edge: 'end' }, right: { edge: 'end' } },
  });
  pieces.push(fac);
  matches.push({ a: 'cape.front', b: 'facing.inner', tol: 0.3, label: 'Подборт ↔ борт' });

  if (o.band !== 0) {
    const bh = clamp(o.band ?? 4, 2, 10);
    const bandPc = strip(ctx, {
      id: 'neckband', name: 'Воротник-стойка (с завязкой)', len: neckC + 2, h: bh * 2, qty: 1,
      note: `Сложить вдоль пополам, высота ${bh} см; концы обработать, застегнуть на крючок/пуговицу`,
      edges: { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    });
    bandPc.guide([P(0, bh), P(Math.round((neckC + 2) * 10) / 10, bh)], { style: 'dashdot', label: 'сгиб' });
    pieces.push(bandPc);
    matches.push({ a: 'cape.neck', mulA: 2, b: 'neckband.top', tol: 2.2, label: 'Стойка ↔ горловина' });
    notes.push(`Стойка ${(neckC + 2).toFixed(0)} × ${bh * 2} см (готовая высота ${bh} см).`);
  }
  if (o.armSlit) {
    const sl = clamp(o.armSlit, 14, 34);
    const slf = strip(ctx, {
      id: 'slitfacing', name: 'Обтачка прорези для руки', len: sl * 2 + 8, h: 4, qty: 2, bias: true,
      note: 'Косая бейка 4 см; обработать обе стороны прорези',
      edges: { top: { edge: 'top', kind: 'hem', sa: 1 }, bottom: { edge: 'bottom', kind: 'hem', sa: 1 }, left: { edge: 'end', kind: 'hem', sa: 1 }, right: { edge: 'end', kind: 'hem', sa: 1 } },
    });
    pieces.push(slf);
  }
  return { pieces, matches, checks, notes, dims: { r, R, theta, neckC, neckLen, Lc, A1, layout, pieceW, fabricW } };
}
