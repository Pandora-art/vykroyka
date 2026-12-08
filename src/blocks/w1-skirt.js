// Юбочные блоки группы W1: полотнище произвольной формы (тюльпан, асимметрия, джинсовая юбка),
// кокетка, ярусные полотнища, волан «кольцом», планка с пуговицами, накладные карманы.
//
// Все детали строятся по линии ГОТОВОГО шва: припуски добавляет вывод (ctx.piece / ctx.rect).
// Ось Y — вниз, линия талии y ≈ 0, линия бёдер y = hipY, низ y = L.
//
// Главные функции:
//   w1Dims(ctx, o)          → числа: обхваты, четверти, боковое сужение s, вытачки
//   w1Panel(ctx, o)         → полотнище: переднее (на сгибе) или боковое (со швом по центру)
//   w1Yoke(ctx, o)          → кокетка (короткое полотнище, низ горизонтальный)
//   w1GatherPanel(ctx, o)   → прямоугольное полотнище в сборку (ярус)
//   w1FlounceRing(ctx, o)   → волан, выкроенный кольцом (дуга по внутреннему срезу = длина низа)
//   w1Placket(ctx, o)       → планка с пуговицами
//   w1PatchPocket(ctx, o)   → накладной карман

import { P, angleOf, clamp, dist } from '../core/geom.js';
import { tangentCurve, spline, arc } from '../core/curves.js';
import { widthAtY, bbox, reversePts, intersectLine, polyLength } from '../core/poly.js';
import { distributeDarts, dartFractions } from './skirt.js';

/** y кривой (полилинии) при заданном x — для посадки вытачек на линию талии. */
function yAtX(pts, x) {
  const r = intersectLine(pts, P(x, -1000), P(x, 1000));
  return r.length ? r[0].p.y : pts[0].y;
}

/**
 * Числа для юбок группы W1.
 * o: { length, hipEase, waistEase, waistDrop, shift, dartRules }
 */
export function w1Dims(ctx, o = {}) {
  const { m } = ctx;
  const drop = o.waistDrop ?? 0;
  const hh = m.waistToHip;
  const hipY = Math.max(10, hh - drop);
  const waistBase = drop >= 0 ? m.waist + (m.hip - m.waist) * Math.min(1, drop / hh) : m.waist - 0.8 * drop;
  let Cw = waistBase + (o.waistEase ?? 1.5);
  let Ch = m.hip + (o.hipEase ?? 4);
  Ch = Math.max(Ch, Cw + 2);
  Cw = Math.min(Cw, Ch);
  const delta = o.shift ?? 0.7;
  const R = (Ch - Cw) / 4;
  const dd = distributeDarts(R, o.dartRules);
  return {
    Cw, Ch, hipY, delta, R, L: o.length, drop,
    s: dd.s, nDarts: dd.n, dartW: dd.w,
    waistQ: { front: Cw / 4 - delta, back: Cw / 4 + delta },
    hipQ: { front: Ch / 4 - delta, back: Ch / 4 + delta },
  };
}

/**
 * Полотнище юбки с настраиваемой формой.
 * o: {
 *   id, name, kind:'front'|'back', fold, qty, mirror, d (из w1Dims),
 *   waistQ, hipQ, hemQ — полуширины детали по талии, бёдрам и низу (см),
 *   hemYCenter — y низа по центру детали, blouseY — y, до которого боковой шов идёт по линии бёдер
 *               (0 или undefined — без «наплыва», тюльпан),
 *   sideS — сужение бокового шва у талии (по умолчанию d.s),
 *   dartCount — сколько вытачек ставить (по умолчанию d.nDarts),
 *   cbSA — припуск по среднему шву (для задних половинок),
 *   slit — { type:'none'|'slit', h, w } — разрез по среднему шву,
 *   labels — { center:'Сгиб переда' … } необязательно
 * }
 */
export function w1Panel(ctx, o) {
  const d = o.d;
  const fold = o.fold !== undefined ? o.fold : o.kind === 'front';
  const y0 = o.y0 ?? (o.kind === 'front' ? 0 : 0.6);
  const hipY = d.hipY;
  const waistQ = o.waistQ;
  const hipQ = o.hipQ;
  const hemQ = o.hemQ;
  const s = o.sideS ?? d.s;
  const waistTop = P(hipQ - s, y0 - 1.0);
  const hipPt = P(hipQ, hipY);
  const blousePt = o.blouseY !== undefined && o.blouseY > hipY + 0.5 ? P(hipQ, o.blouseY) : null;
  const hemYCenter = o.hemYCenter;

  // боковой шов: талия → бёдра → низ. Низ должен быть перпендикулярен шву у бока,
  // поэтому высоту бокового угла низа подбираем итеративно.
  // «поясок» перехода к низу: сначала шов идёт почти вертикально, сужение — в нижней части детали
  const yTopN = blousePt ? blousePt.y : hipY;
  const bias = o.narrowBias ?? 0.22;
  const narrowPt = P(hipQ + (hemQ - hipQ) * bias, yTopN + ((o.hemYSideFixed ?? hemYCenter) - yTopN) * 0.62);
  const yokeMode = hemYCenter <= hipY + 0.5; // низ детали на линии бёдер — это кокетка
  let hemYSide = o.hemYSideFixed ?? hemYCenter;
  let side = null;
  if (yokeMode) {
    hemYSide = hemYCenter;
    side = spline([waistTop, P(hemQ, hemYCenter)], { a0: 88 });
    side = [...side];
  } else {
    if (o.hemYSideFixed === undefined) {
      // угол низа у бокового шва ~ перпендикулярен шву: боковой угол чуть выше середины низа
      for (let i = 0; i < 4; i++) {
        const dy = Math.max(6, hemYSide - yTopN);
        const raise = clamp((0.5 * hemQ * (hemQ - hipQ)) / dy, 0, 0.12 * (hemYCenter - yTopN) + 1.5);
        hemYSide = hemYCenter - raise;
      }
    }
    side = spline([waistTop, hipPt, ...(blousePt ? [blousePt] : []), narrowPt, P(hemQ, hemYSide)], { a0: 88 });
  }
  const sideEnd = P(hemQ, hemYSide);
  const sideDir = { x: sideEnd.x - side[side.length - 2].x, y: sideEnd.y - side[side.length - 2].y };
  const hemEndAngle = angleOf(P(0, 0), P(sideDir.y, -sideDir.x));

  const hemCenter = P(0, hemYCenter);
  const hemCurve = yokeMode || o.hemYSideFixed !== undefined
    ? [hemCenter, sideEnd]
    : tangentCurve(hemCenter, sideEnd, 0, hemEndAngle, 0.45, 0.4);
  // линия талии чертится от середины к боку и приходит к боковому шву горизонтально
  const waistCurve = reversePts(tangentCurve(P(0, y0), waistTop, 0, 88 - 90, 0.38, 0.38));

  const pc = ctx.piece({
    id: o.id, name: o.name, qty: o.qty ?? (fold ? 1 : 2), fold, mirror: o.mirror ?? (!fold && o.kind === 'back'),
    note: o.note,
  });

  const centerEdge = o.centerEdge || (fold ? 'cf' : 'cb');
  pc.start(P(0, y0));
  if (fold) {
    pc.line(hemCenter, { edge: centerEdge, fold: true });
  } else {
    pc.line(hemCenter, { edge: centerEdge, sa: o.cbSA ?? 1.0 });
  }
  const hemEdge = o.hemEdge || 'hem';
  pc.path(hemCurve, o.hemIsSeam ? { edge: hemEdge, sa: ctx.sa } : { edge: hemEdge, hem: true });
  pc.path(reversePts(side), { edge: 'side' });
  pc.path(waistCurve, { edge: 'waist' });
  pc.close({ edge: 'waist' });

  // вытачки
  const n = o.dartCount ?? d.nDarts;
  if (n > 0 && d.dartW > 0.3) {
    const fr = dartFractions(n);
    const lens = o.kind === 'front' ? [10.5, 9, 7.5] : [14, 12, 10];
    for (let i = 0; i < n; i++) {
      const xi = fr[i] * waistTop.x;
      const w = d.dartW;
      const len = Math.min(lens[i], hipY - 5);
      const bl = P(xi - w / 2, yAtX(waistCurve, xi - w / 2));
      const br = P(xi + w / 2, yAtX(waistCurve, xi + w / 2));
      const apex = P(xi, yAtX(waistCurve, xi) + len);
      pc.dart(bl, apex, br);
    }
  }
  // надсечки и вспомогательные линии
  pc.notch(hipPt, o.kind === 'front' ? 1 : 2);
  pc.guide([P(0, hipY), P(hipQ, hipY)], { style: 'dot' });
  pc.text(P(hipQ * 0.5, hipY - 0.7), yokeMode ? 'низ кокетки' : 'линия бёдер', { size: 0.3 });
  const gx = Math.max(Math.min(waistTop.x, hemQ) * 0.45, 4);
  if (yokeMode) pc.grain(P(gx, 2.5), P(gx, Math.max(4, hemYCenter - 2)));
  else pc.grain(P(gx, hipY + 2), P(gx, Math.min(hemYCenter, hemYSide) - 4));
  return { pc, sideEnd, waistTop, hipPt, hemCurve, waistCurve, hemYSide };
}

/** Низ и обхваты полотнищ: контрольные числа и пара «боковой шов». */
export function panelChecks(front, back, d, o = {}) {
  const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
  const waistW = (pc) => bbox(pc.edgePts('waist')).w;
  const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
  return [
    { name: 'Обхват по линии бёдер готовой юбки', got: 2 * hipW(front) + 2 * hipW(back), want: o.Ch ?? d.Ch, tol: 0.5 },
    {
      name: 'Обхват по линии талии (с вытачками)',
      got: 2 * (waistW(front) - dartSum(front)) + 2 * (waistW(back) - dartSum(back)),
      want: o.Cw ?? d.Cw, tol: 1.0,
    },
  ];
}

/**
 * Кокетка юбки (верх по талии, низ горизонтальный на глубине depth). Ширина низа — доля разницы «талия → бёдра».
 * o: { id, name, kind, depth, d, fold, mirror, cbSA, hemEdge }
 * Возвращает { pc, d2 } — d2 содержит обхват по низу кокетки (Cb) и пересчитанные вытачки.
 */
export function w1Yoke(ctx, o) {
  const d = o.d;
  const frac = Math.min(1, o.depth / d.hipY);
  const Cb = d.Cw + (d.Ch - d.Cw) * frac;
  const R = (Cb - d.Cw) / 4;
  const dd = distributeDarts(R, { maxDart: 3.0, sideMax: 2.0, maxN: 2 });
  const hipQ = { front: Cb / 4 - d.delta, back: Cb / 4 + d.delta };
  const d2 = { ...d, Cb, R, hipY: o.depth, s: dd.s, nDarts: dd.n, dartW: dd.w, hipQ };
  const r = w1Panel(ctx, {
    ...o, d: d2, hemYCenter: o.depth, waistQ: d.waistQ[o.kind], hipQ: hipQ[o.kind], hemQ: hipQ[o.kind],
    sideS: dd.s, hemIsSeam: true, hemEdge: 'bottom', blouseY: undefined,
  });
  r.pc.notch(P(0, o.depth));
  return { pc: r.pc, d2 };
}

/**
 * Прямоугольное полотнище в сборку (ярус юбки) — деталь-схема.
 * o: { id, name, width, height, qty, fold, note, topAllow }
 */
export function w1GatherPanel(ctx, o) {
  const edges = {
    top: { edge: 'top', ...(o.topAllow ? { sa: o.topAllow, hem: true } : {}) },
    bottom: o.hemSeam ? { edge: 'hem' } : { edge: 'hem', hem: true },
    left: { edge: 'side1' },
    right: { edge: 'side2' },
  };
  const pc = ctx.rect({ id: o.id, name: o.name, qty: o.qty ?? 2, schematic: true, note: o.note }, o.width, o.height, edges);
  pc.grain(P(o.width * 0.25, o.height * 0.2), P(o.width * 0.25, o.height * 0.8));
  pc.notch(P(o.width / 2, 0));
  pc.notch(P(o.width / 2, o.height));
  pc.text(P(o.width / 2, o.height / 2), `сборка по верху`, { size: 0.4 });
  return pc;
}

/**
 * Волан, выкроенный кольцом: внутренняя дуга = длина низа юбки, наружная — длиннее (волан «сам» расширяется).
 * o: { id, name, innerLen (полная длина внутренней дуги на все детали), flounce (ширина волана),
 *      sweep (доля окружности на одну деталь, 0.5 — половинка), qty }
 */
export function w1FlounceRing(ctx, o) {
  const sweep = o.sweep ?? 0.5;
  const qty = o.qty ?? Math.round(1 / sweep);
  const innerLen = o.innerLen / qty; // на одну деталь
  const r = innerLen / (2 * Math.PI * sweep);
  const R = r + o.flounce;
  const startA = 180;
  const endA = 180 + 360 * sweep;
  const O = P(0, 0);
  const pIn0 = P(-r, 0);
  const pOut0 = P(-R, 0);
  const pIn1 = P(O.x + r * Math.cos(endA * (Math.PI / 180)), O.y + r * Math.sin(endA * (Math.PI / 180)));
  const pOut1 = P(O.x + R * Math.cos(endA * (Math.PI / 180)), O.y + R * Math.sin(endA * (Math.PI / 180)));
  const pc = ctx.piece({ id: o.id, name: o.name, qty, note: o.note });
  pc.start(pOut0);
  pc.line(pIn0, { edge: 'seamL', sa: Math.max(ctx.sa, 1) });
  pc.path(arc(O, pIn0, pIn1, true), { edge: 'inner', sa: Math.max(ctx.sa, 1) });
  pc.line(pOut1, { edge: 'seamR', sa: Math.max(ctx.sa, 1) });
  const outerArc = arc(O, pOut1, pOut0, false);
  pc.path(outerArc, { edge: 'outer', hem: true });
  pc.close({ edge: 'outer' });
  pc.notch(pIn0);
  pc.notch(pIn1);
  const mid = (startA + endA) / 2;
  const g0 = P(O.x + (r + 2) * Math.cos(mid * (Math.PI / 180)), O.y + (r + 2) * Math.sin(mid * (Math.PI / 180)));
  const g1 = P(O.x + (R - 2) * Math.cos(mid * (Math.PI / 180)), O.y + (R - 2) * Math.sin(mid * (Math.PI / 180)));
  pc.grain(g0, g1);
  return { pc, r, R, qty, innerLen, outerLen: polyLength(outerArc) };
}

/**
 * Планка с пуговицами (притачная полоса по линии середины переда).
 * o: { id, name, length, width, qty, buttons (штук) }
 */
export function w1Placket(ctx, o) {
  const w = o.width ?? 4;
  const pc = ctx.rect({ id: o.id || 'placket', name: o.name || 'Планка с пуговицами', qty: o.qty ?? 1, schematic: o.length > 40, note: 'Приклеить флизелин, продублировать петли' }, o.length, w * 2);
  pc.guide([P(0, w), P(o.length, w)], { style: 'dashdot', label: 'сгиб' });
  const n = Math.max(2, Math.round(o.buttons ?? 6));
  for (let i = 0; i < n; i++) {
    const x = 3 + ((o.length - 6) * i) / (n - 1);
    pc.button(P(x, w * 0.65));
  }
  pc.grain(P(o.length * 0.2, w * 0.5), P(o.length * 0.8, w * 0.5));
  return pc;
}

/** Накладной карман (юбка/шорты): прямоугольник со скруглённым низом. */
export function w1PatchPocket(ctx, o = {}) {
  const w = o.width ?? 13;
  const h = o.height ?? 15;
  const r = Math.min(2.5, w / 5);
  const pc = ctx.piece({ id: o.id || 'pocket', name: o.name || 'Накладной карман', qty: o.qty ?? 2, note: o.note });
  const H = { hem: true, sa: 1.5 };
  pc.start(P(0, 0));
  pc.line(P(w, 0), { edge: 'top', hem: true, sa: 3 });
  pc.line(P(w, h - r), { edge: 'side', ...H });
  pc.curveTan(P(w - r, h), 90, 180, { edge: 'bottom', ...H });
  pc.line(P(r, h), { edge: 'bottom', ...H });
  pc.curveTan(P(0, h - r), 180, 270, { edge: 'bottom', ...H });
  pc.close({ edge: 'side2', ...H });
  pc.grain(P(w / 2, 3), P(w / 2, h - 3));
  pc.text(P(w / 2, h * 0.35), 'карман', { size: 0.35 });
  return pc;
}

/** Обтачка-подзор для накладного кармана? нет — обтачка верха юбки (для моделей без пояса). */
export function w1WaistFacing(ctx, o) {
  const len = o.length;
  const h = o.height ?? 4;
  const pc = ctx.rect({ id: o.id || 'facing', name: o.name || 'Обтачка верхнего среза', qty: o.qty ?? 2, schematic: true, note: 'Приклеить флизелин' }, len, h);
  pc.grain(P(len * 0.2, h * 0.5), P(len * 0.8, h * 0.5));
  return pc;
}


/** Сумма вытачек детали (см). */
export const dartSumOf = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);

/**
 * Пара «срезы по талии ↔ пояс»: пояс = сумма срезов по талии − вытачки + 3 см нахлёста.
 * refs — ссылки на срезы талии (сумма длин даёт ½ или весь обхват, mulA — во сколько раз умножить).
 */
export function beltMatch(refs, mulA, belt, darts, extra = 0, label = 'Срез по талии и пояс (вытачки и нахлёст пояса учтены)') {
  return { a: refs, mulA, b: `${belt}.top`, ease: 3 + extra - darts, tol: 1.8, label };
}

/**
 * Дополняет пары срезов очевидными парами: прямоугольные детали (верх↔низ, лево↔право),
 * средний шов зеркальной пары (сам с собой), шаговые срезы переда и спинки, мешковины карманов.
 * Вызывать в конце build: res = autoPairs(res).
 */
export function autoPairs(res) {
  const pieces = res.pieces;
  const matches = res.matches || [];
  const have = new Set();
  for (const mt of matches) for (const ref of [mt.a, mt.b].flat()) have.add(ref);
  const push = (a, b, extra = {}) => { matches.push({ a, b, tol: 0.05, ...extra }); have.add(a); have.add(b); };
  const byId = Object.fromEntries(pieces.map((pc) => [pc.id, pc]));
  for (const pc of pieces) {
    const ids = new Set(pc.edgeIds());
    const qty = pc.cuts.reduce((q, c) => q + c.qty, 0);
    if (['top', 'bottom', 'left', 'right'].every((e) => ids.has(e))) {
      if (!have.has(`${pc.id}.top`) || !have.has(`${pc.id}.bottom`)) push(`${pc.id}.top`, `${pc.id}.bottom`, { label: `${pc.name}: длинные срезы` });
      if (!have.has(`${pc.id}.left`) || !have.has(`${pc.id}.right`)) push(`${pc.id}.left`, `${pc.id}.right`, { label: `${pc.name}: короткие срезы` });
    }
    for (const e of ['cb', 'cf']) {
      const edge = pc.edges.find((x) => x.id === e);
      if (edge && edge.kind === 'seam' && qty >= 2 && !have.has(`${pc.id}.${e}`)) push(`${pc.id}.${e}`, `${pc.id}.${e}`, { label: `${pc.name}: средний шов (две половинки)` });
    }
    if (pc.id.startsWith('pocket-bag') && qty >= 2) {
      for (const e of ['top', 'side', 'bottom']) if (ids.has(e) && !have.has(`${pc.id}.${e}`)) push(`${pc.id}.${e}`, `${pc.id}.${e}`, { label: 'Слои мешковины кармана' });
    }
  }
  const f = byId.front, b = byId.back;
  if (f && b && f.hasEdge('rise') && b.hasEdge('rise') && !have.has('front.rise')) {
    push('front.rise', 'back.rise', { ease: b.edgeLen('rise') - f.edgeLen('rise'), tol: 0.1, label: 'Средние срезы: спинка длиннее переда' });
  }
  res.matches = matches;
  return res;
}
