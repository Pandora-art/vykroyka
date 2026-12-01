// Основа юбки (прилегающая по бёдрам: прямая, карандаш, трапеция) и общие помощники для юбок.
//
// Построение (сантиметры, ось Y вниз; линия талии юбки — y≈0, линия бёдер — y = hipY, низ — y = L):
//  1. Обхват по бёдрам C_h = ОБ + прибавка, по талии C_w = ОТ + прибавка на комфорт (с учётом высоты пояса — waistDrop).
//     «Четверть» = ¼ обхвата. Боковой шов смещён к переду на δ (≈0,7 см): перед чуть уже, спинка чуть шире.
//  2. Разница «бёдра − талия» на четверть R = (C_h − C_w)/4 делится на боковое сужение s (≈¼R, не более ~2,3 см)
//     и вытачки (1–3 шт., каждая ≤ ~3,4 см). Вытачки перпендикулярны линии талии; на переде короче, чем на спинке.
//  3. Линия талии: у переднего/заднего шва горизонтальна (спинка опущена на 0,6 см), к боковому шву приподнята на 1 см,
//     у бокового шва идёт под прямым углом к нему.
//  4. Боковой шов: плавная кривая от талии к линии бёдер с касательной, совпадающей с направлением шва ниже бёдер;
//     дальше — прямая к точке низа (расширение flare > 0 — трапеция, < 0 — сужение «карандаш»).
//     Низ — плавная дуга, горизонтальная у центра и перпендикулярная боковому шву (иначе после подгиба будут «уголки»).
//  5. Шов по центру спинки — под молнию (припуск 1,5 см); перед — на сгибе. Необязательно: шлица/разрез на спинке.
//
// Главные функции:
//   skirtDims(ctx, o)    → числа: обхваты, четверти, распределение вытачек, подъём низа у бока
//   fittedSkirt(ctx, o)  → { pieces:{front, back | backLeft+backRight}, dims, matches, checks }
//   waistband(ctx, o)    → деталь «Пояс» (прямой, сложенный вдоль)

import { P, angleOf, clamp, dist } from '../core/geom.js';
import { tangentCurve, spline } from '../core/curves.js';
import { intersectLine, widthAtY, bbox } from '../core/poly.js';
import { BELT_EASE } from './ease.js';

const R2D = 180 / Math.PI;
const D2R = Math.PI / 180;

/** Распределение разницы «бёдра−талия» на четверть: боковое сужение s и n вытачек по w см. */
export function distributeDarts(R, { maxDart = 3.2, sideMax = 2.3, maxN = 3 } = {}) {
  if (R <= 0.3) return { s: Math.max(R, 0), n: 0, w: 0 };
  let s = clamp(0.25 * R, 0.4, sideMax);
  if (R - s < 0.9) return { s: R, n: 0, w: 0 };
  let rest = R - s;
  const n = clamp(Math.ceil(rest / maxDart - 1e-9), 1, maxN);
  if (rest / n > 3.6) {
    s = clamp(R - 3.6 * n, s, 3.2);
    rest = R - s;
  }
  return { s, n, w: rest / n };
}

/** Положения вытачек (доля ширины линии талии от шва по центру) для n вытачек. */
export function dartFractions(n) {
  return n === 1 ? [0.46] : n === 2 ? [0.34, 0.68] : [0.26, 0.5, 0.74];
}

/**
 * Числа для основы юбки.
 * o: { length, hipEase, waistEase, waistDrop (на сколько пояс ниже естественной талии; <0 — выше),
 *      flare (расширение низа на один боковой шов, см; <0 — сужение), shift, dartRules }
 */
export function skirtDims(ctx, o) {
  const { m } = ctx;
  const drop = o.waistDrop ?? 0;
  const hh = m.waistToHip;
  const hipY = Math.max(10, hh - drop);
  const waistBase = drop >= 0 ? m.waist + (m.hip - m.waist) * Math.min(1, drop / hh) : m.waist - 0.8 * drop;
  let Cw = waistBase + (o.waistEase ?? BELT_EASE);
  let Ch = m.hip + (o.hipEase ?? 4);
  Ch = Math.max(Ch, Cw + 2);
  Cw = Math.min(Cw, Ch);
  const delta = o.shift ?? 0.7;
  const R = (Ch - Cw) / 4;
  const dd = distributeDarts(R, o.dartRules);
  const L = o.length;
  const flare = o.flare ?? 0;
  // боковая линия ниже бёдер и подъём бокового угла низа (низ перпендикулярен шву у бока)
  const hemMean = Ch / 4 + flare;
  let raise = 0;
  let lowAng = 90;
  for (let i = 0; i < 5; i++) {
    lowAng = angleOf(P(0, 0), P(flare, L - raise - hipY));
    const lim = 0.4 * Math.max(4, L - hipY);
    raise = clamp((hemMean * Math.tan((90 - lowAng) * D2R)) / 2, -lim, lim);
  }
  return {
    Cw, Ch, delta, R, hipY, L, drop, flare, raise, lowAng,
    s: dd.s, nDarts: dd.n, dartW: dd.w,
    hipQ: { front: Ch / 4 - delta, back: Ch / 4 + delta },
  };
}

function yAtX(pts, x) {
  const r = intersectLine(pts, P(x, -100), P(x, 100));
  return r.length ? r[0].p.y : pts[0].y;
}

const DART_LEN = { front: [10.5, 9, 7.5], back: [14, 12, 10] };

/**
 * Одна панель юбки: перед (на сгибе) или половина спинки.
 * spec: { id, name, kind:'front'|'back', d (результат skirtDims), qty, mirror, slit:{type,h,w}, side:'left'|'right', cbSA }
 */
export function skirtPanel(ctx, spec) {
  const d = spec.d;
  const front = spec.kind === 'front';
  const hipQ = front ? d.hipQ.front : d.hipQ.back;
  const { s, hipY, L, flare, raise } = d;
  const hemQ = hipQ + flare;
  const y0 = front ? 0 : 0.6;
  const ySide = -1.0;
  const xs = hipQ - s;
  const pc = ctx.piece({ id: spec.id, name: spec.name, qty: spec.qty ?? (front ? 1 : 2), fold: front, mirror: !front && !!spec.mirror });

  const sideTop = P(xs, ySide);
  const sideHip = P(hipQ, hipY);
  const sideHem = P(hemQ, L - raise);
  const lowAng = angleOf(sideHip, sideHem);
  const chord = angleOf(sideTop, sideHip);
  const a0 = Math.min(chord, lowAng) - 5;
  const sideCurve = tangentCurve(sideTop, sideHip, a0, lowAng, 0.4, 0.36);
  const waistCurve = tangentCurve(P(0, y0), sideTop, 0, a0 - 90, 0.38, 0.38);
  const hemAng = lowAng - 90; // направление дуги низа у бокового шва (вправо-вверх при расширении)

  const slit = !front && spec.slit && spec.slit.type !== 'none' ? spec.slit : null;
  const underlap = slit && slit.type === 'slit' && spec.side === 'left';
  const hemStartX = underlap ? -slit.w : 0;

  pc.start(P(0, y0));
  if (front) {
    pc.line(P(0, L), { edge: 'cf', fold: true });
  } else if (slit) {
    const yT = L - slit.h;
    pc.line(P(0, yT), { edge: 'cb', sa: spec.cbSA ?? 1.5 });
    if (underlap) {
      pc.line(P(-slit.w, yT), { edge: 'cbx', sa: 1.5 });
      pc.line(P(-slit.w, L), { edge: 'cby', sa: 1.5 });
    } else {
      pc.line(P(0, L), { edge: 'cby', sa: 1.5 });
    }
    pc.dot(P(0, yT), { kind: 'cross' });
    pc.text(P(slit.type === 'slit' && underlap ? -slit.w / 2 : 0.8, yT - 1.2), 'верх разреза', { size: 0.3, angle: -90 });
  } else {
    pc.line(P(0, L), { edge: 'cb', sa: spec.cbSA ?? 1.5 });
  }
  pc.path(tangentCurve(P(hemStartX, L), sideHem, 0, hemAng, 0.36, 0.36), { edge: 'hem', hem: true });
  pc.path([sideHem, sideHip], { edge: 'side' });
  pc.path(sideCurve.slice().reverse(), { edge: 'side' });
  pc.path(waistCurve.slice().reverse(), { edge: 'waist' });
  pc.close({ edge: 'waist' });

  // вытачки
  const lens = DART_LEN[front ? 'front' : 'back'];
  const fr = dartFractions(d.nDarts);
  for (let i = 0; i < d.nDarts; i++) {
    const xi = fr[i] * xs;
    const w = d.dartW;
    const bl = P(xi - w / 2, yAtX(waistCurve, xi - w / 2));
    const br = P(xi + w / 2, yAtX(waistCurve, xi + w / 2));
    const len = Math.min(lens[i], hipY - 5);
    pc.dart(bl, P(xi, yAtX(waistCurve, xi) + len), br);
  }
  // пометки
  pc.notch(sideHip, front ? 1 : 2);
  pc.guide([P(0, hipY), P(hipQ, hipY)], { style: 'dot' });
  pc.text(P(hipQ * 0.5, hipY - 0.6), 'линия бёдер', { size: 0.3 });
  const gx = Math.max(hipQ * 0.5, 7);
  pc.grain(P(gx, hipY + 2), P(gx, L - 4));
  return pc;
}

/**
 * Прилегающая юбка по основе: перед + спинка (без пояса).
 * o: { length, hipEase, waistEase, waistDrop, flare, slit:{type:'none'|'vent'|'slit', h, w}, cbSA }
 * Возвращает { pieces: Piece[], dims, matches, checks }.
 */
export function fittedSkirt(ctx, o) {
  const d = skirtDims(ctx, o);
  const slit = o.slit && o.slit.type !== 'none' ? o.slit : null;
  const front = skirtPanel(ctx, { id: 'front', name: 'Перед юбки', kind: 'front', d });
  const pieces = [front];
  let backs;
  if (slit && slit.type === 'slit') {
    const bl = skirtPanel(ctx, { id: 'back-left', name: 'Спинка юбки — левая половина (с нахлёстом)', kind: 'back', d, qty: 1, side: 'left', slit, cbSA: o.cbSA });
    const br = skirtPanel(ctx, { id: 'back-right', name: 'Спинка юбки — правая половина', kind: 'back', d, qty: 1, side: 'right', slit, cbSA: o.cbSA });
    pieces.push(bl, br);
    backs = [bl, br];
  } else {
    const b = skirtPanel(ctx, { id: 'back', name: 'Спинка юбки', kind: 'back', d, qty: 2, mirror: true, side: 'left', slit, cbSA: o.cbSA });
    pieces.push(b);
    backs = [b, b];
  }
  const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
  const waistW = (pc) => bbox(pc.edgePts('waist')).w;
  const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
  const backHipW = hipW(backs[0].id === 'back-left' ? backs[1] : backs[0]);
  const checks = [
    { name: 'Обхват по линии бёдер готовой юбки', got: 2 * hipW(front) + 2 * backHipW, want: d.Ch, tol: 0.4 },
    { name: 'Обхват по линии талии (с вытачками)', got: 2 * (waistW(front) - dartSum(front)) + 2 * (waistW(backs[1]) - dartSum(backs[1])), want: d.Cw, tol: 0.8 },
  ];
  const matches = [{ a: 'front.side', b: 'back.side'.replace('back', backs[0].id === 'back-left' ? 'back-right' : 'back'), tol: 0.5, label: 'Боковые срезы переда и спинки' }];
  return { pieces, dims: d, matches, checks };
}

/**
 * Прямой пояс (складывается вдоль пополам). o: { length (готовая длина без нахлёста), width (готовая ширина), overlap=3, delta, id, name, notchesFrom }
 */
export function waistband(ctx, o) {
  const overlap = o.overlap ?? 3;
  const len = o.length + overlap;
  const pc = ctx.rect({ id: o.id || 'belt', name: o.name || 'Пояс', qty: 1, schematic: len > 40, note: 'Приклеить флизелин на всю длину' }, len, o.width * 2);
  pc.guide([P(0, o.width), P(len, o.width)], { style: 'dashdot', label: 'сгиб' });
  if (o.delta !== undefined) {
    const q = o.length / 4;
    [q + o.delta, o.length / 2, o.length - q - o.delta + 0].forEach((x) => {
      pc.notch(P(x, 0));
      pc.notch(P(x, o.width * 2));
    });
  }
  pc.grain(P(len * 0.2, o.width * 0.5), P(len * 0.8, o.width * 0.5));
  return pc;
}
