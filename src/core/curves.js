// Построение кривых. Все функции возвращают ПОЛИЛИНИЮ — массив точек {x,y},
// включая начальную и конечную точки. Кривые разбиваются так, чтобы отклонение
// от настоящей кривой не превышало tol (по умолчанию 0,01 см = 0,1 мм).

import { P, dist, sub, add, mul, norm, polar, angleOf, lerp, len, rad, deg, EPS } from './geom.js';

const DEFAULT_TOL = 0.01;

function distToChord(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 < EPS) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}

function flattenCubic(p0, c1, c2, p3, tol, depth, out) {
  const flat = 0.75 * Math.max(distToChord(c1, p0, p3), distToChord(c2, p0, p3));
  if (depth >= 14 || flat <= tol) {
    out.push(p3);
    return;
  }
  const a = lerp(p0, c1, 0.5);
  const b = lerp(c1, c2, 0.5);
  const c = lerp(c2, p3, 0.5);
  const ab = lerp(a, b, 0.5);
  const bc = lerp(b, c, 0.5);
  const m = lerp(ab, bc, 0.5);
  flattenCubic(p0, a, ab, m, tol, depth + 1, out);
  flattenCubic(m, bc, c, p3, tol, depth + 1, out);
}

/** Кубическая кривая Безье p0→p3 с контрольными точками c1, c2. */
export function cubic(p0, c1, c2, p3, tol = DEFAULT_TOL) {
  const out = [P(p0.x, p0.y)];
  flattenCubic(p0, c1, c2, p3, tol, 0, out);
  return out;
}

/** Квадратичная кривая Безье p0→p2 с контрольной точкой c. */
export function quad(p0, c, p2, tol = DEFAULT_TOL) {
  const c1 = lerp(p0, c, 2 / 3);
  const c2 = lerp(p2, c, 2 / 3);
  return cubic(p0, c1, c2, p2, tol);
}

/**
 * Дуга окружности с центром center от точки from до точки to.
 * cw=true — по часовой стрелке (на экране), false — против.
 * Радиус плавно меняется от |center–from| до |center–to| (если они различаются — получится спираль,
 * это удобно для «подгонки» дуги под заданные длины).
 */
export function arc(center, from, to, cw = true, tol = DEFAULT_TOL) {
  const r0 = dist(center, from);
  const r1 = dist(center, to);
  const a0 = Math.atan2(from.y - center.y, from.x - center.x);
  const a1 = Math.atan2(to.y - center.y, to.x - center.x);
  let sweep;
  if (cw) {
    sweep = a1 - a0;
    while (sweep < 0) sweep += 2 * Math.PI;
    if (sweep < 1e-12 && dist(from, to) > 1e-6) sweep = 2 * Math.PI;
  } else {
    sweep = a1 - a0;
    while (sweep > 0) sweep -= 2 * Math.PI;
    if (sweep > -1e-12 && dist(from, to) > 1e-6) sweep = -2 * Math.PI;
  }
  return sampleArc(center, a0, sweep, r0, r1, tol);
}

/** Дуга по углам: от startDeg на sweepDeg градусов (положительный — по часовой стрелке), радиус r. */
export function arcByAngles(center, r, startDeg, sweepDeg, tol = DEFAULT_TOL) {
  return sampleArc(center, rad(startDeg), rad(sweepDeg), r, r, tol);
}

function sampleArc(center, a0, sweep, r0, r1, tol) {
  const rmax = Math.max(r0, r1, 1e-6);
  let step = rmax > tol ? 2 * Math.acos(Math.max(-1, Math.min(1, 1 - tol / rmax))) : Math.PI / 4;
  step = Math.min(step, rad(12));
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / step));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + sweep * t;
    const r = r0 + (r1 - r0) * t;
    pts.push(P(center.x + r * Math.cos(a), center.y + r * Math.sin(a)));
  }
  return pts;
}

/**
 * Кубическая кривая по касательным — самый удобный способ чертить выкройку.
 * a0 — направление движения (в градусах) в начале p0, a1 — направление движения в конце p1.
 * k0, k1 — «вытянутость» кривой у начала/конца как доля расстояния |p0p1| (обычно 0,3–0,5).
 * Если a0/a1 не заданы — берётся направление хорды.
 */
export function tangentCurve(p0, p1, a0, a1, k0 = 0.4, k1 = 0.4, tol = DEFAULT_TOL) {
  const d = dist(p0, p1);
  const chord = angleOf(p0, p1);
  const s = a0 === undefined || a0 === null ? chord : a0;
  const e = a1 === undefined || a1 === null ? chord : a1;
  const c1 = polar(p0, s, d * k0);
  const c2 = polar(p1, e + 180, d * k1);
  return cubic(p0, c1, c2, p1, tol);
}

/**
 * Гладкая кривая через набор точек (сплайн Катмулла–Рома с масштабированием по длине хорд).
 * opts: { a0, a1 — направления движения (градусы) в начале и конце (необязательно),
 *         k — вытянутость 0.2…0.5 (по умолчанию 1/3), tol }
 */
export function spline(points, opts = {}) {
  const tol = opts.tol ?? DEFAULT_TOL;
  const k = opts.k ?? 1 / 3;
  const n = points.length;
  if (n < 2) return points.map((p) => P(p.x, p.y));
  if (n === 2 && opts.a0 === undefined && opts.a1 === undefined) return [P(points[0].x, points[0].y), P(points[1].x, points[1].y)];

  // касательные (единичные векторы направления движения) в каждой точке
  const T = [];
  for (let i = 0; i < n; i++) {
    let v;
    if (i === 0) {
      v = opts.a0 !== undefined && opts.a0 !== null ? polar(P(0, 0), opts.a0, 1) : norm(sub(points[1], points[0]));
    } else if (i === n - 1) {
      v = opts.a1 !== undefined && opts.a1 !== null ? polar(P(0, 0), opts.a1, 1) : norm(sub(points[n - 1], points[n - 2]));
    } else {
      // направление: сумма единичных векторов к соседям — устойчиво при неравных расстояниях
      const u = norm(sub(points[i], points[i - 1]));
      const w = norm(sub(points[i + 1], points[i]));
      v = norm(add(u, w));
      if (len(v) < EPS) v = w;
    }
    T.push(v);
  }
  let out = [P(points[0].x, points[0].y)];
  for (let i = 0; i < n - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const d = dist(a, b);
    const c1 = add(a, mul(T[i], d * k));
    const c2 = sub(b, mul(T[i + 1], d * k));
    const seg = cubic(a, c1, c2, b, tol);
    out = out.concat(seg.slice(1));
  }
  return out;
}

/** Эллиптическая дуга: центр, радиусы rx, ry, от startDeg на sweepDeg градусов. */
export function ellipseArc(center, rx, ry, startDeg, sweepDeg, tol = DEFAULT_TOL) {
  const rmax = Math.max(rx, ry, 1e-6);
  let step = rmax > tol ? 2 * Math.acos(Math.max(-1, Math.min(1, 1 - tol / rmax))) : Math.PI / 4;
  step = Math.min(step, rad(12));
  const n = Math.max(1, Math.ceil(Math.abs(rad(sweepDeg)) / step));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(startDeg + (sweepDeg * i) / n);
    pts.push(P(center.x + rx * Math.cos(a), center.y + ry * Math.sin(a)));
  }
  return pts;
}

/** Угол (градусы) касательной в конце полилинии (направление движения). */
export function endTangent(pts) {
  const n = pts.length;
  return angleOf(pts[n - 2], pts[n - 1]);
}

/** Угол (градусы) касательной в начале полилинии. */
export function startTangent(pts) {
  return angleOf(pts[0], pts[1]);
}

export { deg };
