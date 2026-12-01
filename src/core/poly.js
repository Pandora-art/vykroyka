// Операции над полилиниями (массивами точек {x,y}).
// Криволинейные участки выкройки хранятся как мелко разбитые полилинии,
// поэтому все операции — длина, разрез, смещение, пересечение — работают единообразно.

import {
  P, dist, sub, add, mul, norm, cross, dot, len, same, EPS, lerp, angleOf, rotate, reflect, intersectSegments,
} from './geom.js';

export const clonePts = (pts) => pts.map((p) => P(p.x, p.y));
export const reversePts = (pts) => clonePts(pts).reverse();
export const mapPts = (pts, fn) => pts.map((p, i) => {
  const q = fn(p, i);
  return P(q.x, q.y);
});
export const translatePts = (pts, dx, dy) => pts.map((p) => P(p.x + dx, p.y + dy));
export const rotatePts = (pts, c, angleDeg) => pts.map((p) => rotate(p, c, angleDeg));
export const mirrorPts = (pts, a, b) => pts.map((p) => reflect(p, a, b));
/** Зеркало относительно вертикальной прямой x = x0. */
export const mirrorXPts = (pts, x0 = 0) => pts.map((p) => P(2 * x0 - p.x, p.y));

/** Длина полилинии. */
export function polyLength(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

/** Накопленные длины: cum[i] — расстояние от начала до точки i. */
export function cumLengths(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  return cum;
}

/** Точка на полилинии на расстоянии d от начала (d зажимается в [0, длина]). */
export function pointAtLen(pts, d) {
  const cum = cumLengths(pts);
  const total = cum[cum.length - 1];
  const dd = Math.max(0, Math.min(total, d));
  for (let i = 1; i < pts.length; i++) {
    if (dd <= cum[i] + 1e-12) {
      const seg = cum[i] - cum[i - 1];
      const t = seg < EPS ? 0 : (dd - cum[i - 1]) / seg;
      return { p: lerp(pts[i - 1], pts[i], t), angle: angleOf(pts[i - 1], pts[i]), i: i - 1, t, d: dd };
    }
  }
  const n = pts.length;
  return { p: P(pts[n - 1].x, pts[n - 1].y), angle: n > 1 ? angleOf(pts[n - 2], pts[n - 1]) : 0, i: n - 2, t: 1, d: total };
}

/** Точка на полилинии в доле t∈[0,1] от длины. */
export const pointAtFraction = (pts, t) => pointAtLen(pts, polyLength(pts) * t).p;

/** Разрезать полилинию на расстоянии d от начала → [от начала до d, от d до конца]. */
export function splitAtLen(pts, d) {
  const cum = cumLengths(pts);
  const total = cum[cum.length - 1];
  const dd = Math.max(0, Math.min(total, d));
  const a = [P(pts[0].x, pts[0].y)];
  const b = [];
  let done = false;
  for (let i = 1; i < pts.length; i++) {
    if (!done && dd <= cum[i] + 1e-12) {
      const seg = cum[i] - cum[i - 1];
      const t = seg < EPS ? 0 : (dd - cum[i - 1]) / seg;
      const q = lerp(pts[i - 1], pts[i], t);
      if (!same(q, a[a.length - 1], 1e-9)) a.push(q);
      b.push(q);
      if (!same(pts[i], q, 1e-9)) b.push(P(pts[i].x, pts[i].y));
      done = true;
    } else if (!done) {
      a.push(P(pts[i].x, pts[i].y));
    } else {
      b.push(P(pts[i].x, pts[i].y));
    }
  }
  if (!b.length) b.push(P(pts[pts.length - 1].x, pts[pts.length - 1].y));
  return [a, b];
}

/** Часть полилинии между расстояниями d0 и d1 от начала (d0 ≤ d1). */
export function sliceLen(pts, d0, d1) {
  const [, rest] = splitAtLen(pts, d0);
  const [mid] = splitAtLen(rest, d1 - d0);
  return mid;
}

/** Ближайшая к p точка полилинии: { p, d (расстояние от начала), dist (расстояние до p), i, t }. */
export function closest(pts, p) {
  let best = null;
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const v = sub(b, a);
    const l2 = dot(v, v);
    let t = l2 < EPS ? 0 : dot(sub(p, a), v) / l2;
    t = Math.max(0, Math.min(1, t));
    const q = P(a.x + v.x * t, a.y + v.y * t);
    const dd = dist(p, q);
    if (!best || dd < best.dist) best = { p: q, d: acc + Math.sqrt(l2) * t, dist: dd, i: i - 1, t };
    acc += Math.sqrt(l2);
  }
  if (!best) best = { p: pts.length ? P(pts[0].x, pts[0].y) : P(0, 0), d: 0, dist: pts.length ? dist(p, pts[0]) : 0, i: 0, t: 0 };
  return best;
}

/** Разрезать полилинию в ближайшей к p точке. */
export function splitAtPoint(pts, p) {
  return splitAtLen(pts, closest(pts, p).d);
}

/** Часть полилинии от ближайшей к a точки до ближайшей к b точки (в направлении от a к b вдоль линии). */
export function trimBetween(pts, a, b) {
  const da = closest(pts, a).d;
  const db = closest(pts, b).d;
  if (da <= db) return sliceLen(pts, da, db);
  return reversePts(sliceLen(pts, db, da));
}

/** Длина части полилинии между ближайшими к a и b точками. */
export const lengthBetween = (pts, a, b) => Math.abs(closest(pts, a).d - closest(pts, b).d);

/** Склеить полилинии подряд, не дублируя совпадающие стыковые точки. */
export function concat(...arrs) {
  const out = [];
  for (const arr of arrs) {
    for (const p of arr) {
      if (out.length && same(out[out.length - 1], p, 1e-7)) continue;
      out.push(P(p.x, p.y));
    }
  }
  return out;
}

/** Продолжить полилинию прямо за конец (или перед началом) на длину d. */
export function extend(pts, d, atEnd = true) {
  const out = clonePts(pts);
  if (atEnd) {
    const n = out.length;
    const dir = norm(sub(out[n - 1], out[n - 2]));
    out.push(P(out[n - 1].x + dir.x * d, out[n - 1].y + dir.y * d));
  } else {
    const dir = norm(sub(out[0], out[1]));
    out.unshift(P(out[0].x + dir.x * d, out[0].y + dir.y * d));
  }
  return out;
}

export function bbox(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Знаковая площадь многоугольника; > 0 — обход по часовой стрелке на экране (ось Y вниз). */
export function signedArea(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}
export const polyArea = (pts) => Math.abs(signedArea(pts));
export const isClockwise = (pts) => signedArea(pts) > 0;

export function centroid(pts) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const f = p.x * q.y - q.x * p.y;
    a += f;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  if (Math.abs(a) < EPS) return pts.length ? P(pts[0].x, pts[0].y) : P(0, 0);
  return P(cx / (3 * a), cy / (3 * a));
}

/** Точка внутри многоугольника (чёт-нечет). */
export function pointInPoly(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Все пересечения двух полилиний: [{ p, ia, ib, da, db }] (da/db — расстояния вдоль a и b от начала). */
export function intersections(a, b) {
  const res = [];
  const ca = cumLengths(a);
  const cb = cumLengths(b);
  for (let i = 1; i < a.length; i++) {
    const a1 = a[i - 1], a2 = a[i];
    const minAx = Math.min(a1.x, a2.x), maxAx = Math.max(a1.x, a2.x);
    const minAy = Math.min(a1.y, a2.y), maxAy = Math.max(a1.y, a2.y);
    for (let j = 1; j < b.length; j++) {
      const b1 = b[j - 1], b2 = b[j];
      if (Math.max(b1.x, b2.x) < minAx - 1e-9 || Math.min(b1.x, b2.x) > maxAx + 1e-9) continue;
      if (Math.max(b1.y, b2.y) < minAy - 1e-9 || Math.min(b1.y, b2.y) > maxAy + 1e-9) continue;
      const r = intersectSegments(a1, a2, b1, b2);
      if (r) {
        res.push({
          p: r.p, ia: i - 1, ib: j - 1,
          da: ca[i - 1] + (ca[i] - ca[i - 1]) * r.t,
          db: cb[j - 1] + (cb[j] - cb[j - 1]) * r.u,
        });
      }
    }
  }
  return res;
}

/** Пересечения полилинии с бесконечной прямой a–b: [{ p, i, d }] в порядке вдоль полилинии. */
export function intersectLine(pts, a, b) {
  const res = [];
  const cum = cumLengths(pts);
  const dir = sub(b, a);
  for (let i = 1; i < pts.length; i++) {
    const p1 = pts[i - 1], p2 = pts[i];
    const s1 = cross(dir, sub(p1, a));
    const s2 = cross(dir, sub(p2, a));
    if ((s1 > 1e-12 && s2 < -1e-12) || (s1 < -1e-12 && s2 > 1e-12) || Math.abs(s2) <= 1e-12) {
      if (Math.abs(s1 - s2) < EPS) continue;
      const t = s1 / (s1 - s2);
      if (t < -1e-9 || t > 1 + 1e-9) continue;
      const q = lerp(p1, p2, t);
      if (res.length && dist(res[res.length - 1].p, q) < 1e-7) continue;
      res.push({ p: q, i: i - 1, d: cum[i - 1] + (cum[i] - cum[i - 1]) * t });
    }
  }
  return res;
}

/** Самопересечения полилинии/многоугольника: [{ p, i, j }] (индексы сегментов). */
export function selfIntersections(pts, closed = true) {
  const res = [];
  const n = pts.length;
  const segCount = closed ? n : n - 1;
  const get = (k) => [pts[k % n], pts[(k + 1) % n]];
  // для замкнутого контура, где последняя точка повторяет первую, последний сегмент нулевой — пропускаем
  for (let i = 0; i < segCount; i++) {
    const [a1, a2] = get(i);
    if (dist(a1, a2) < 1e-9) continue;
    for (let j = i + 2; j < segCount; j++) {
      if (closed && i === 0 && j === segCount - 1) continue; // соседние через стык
      const [b1, b2] = get(j);
      if (dist(b1, b2) < 1e-9) continue;
      const r = intersectSegments(a1, a2, b1, b2);
      if (r) res.push({ p: r.p, i, j });
    }
  }
  return res;
}
export const isSimple = (pts, closed = true) => selfIntersections(pts, closed).length === 0;

/**
 * Параллельная линия на расстоянии d (d>0 — справа от направления движения, d<0 — слева).
 * Углы соединяются «острым» стыком (miter) с ограничением длины.
 */
export function offsetPoly(pts, d, closed = false, miterLimit = 3) {
  const n = pts.length;
  if (n < 2) return clonePts(pts);
  const segs = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const l = dist(a, b);
    if (l < 1e-9) continue;
    const t = P((b.x - a.x) / l, (b.y - a.y) / l);
    segs.push({ a, b, n: P(-t.y, t.x) });
  }
  const out = [];
  const m = segs.length;
  if (!m) return clonePts(pts);
  if (!closed) out.push(P(segs[0].a.x + segs[0].n.x * d, segs[0].a.y + segs[0].n.y * d));
  const lim = closed ? m : m - 1;
  for (let k = 0; k < lim; k++) {
    const s1 = segs[k];
    const s2 = segs[(k + 1) % m];
    const v = s1.b; // общая вершина
    const c = 1 + dot(s1.n, s2.n);
    if (c < 1e-6) {
      out.push(P(v.x + s1.n.x * d, v.y + s1.n.y * d));
      out.push(P(v.x + s2.n.x * d, v.y + s2.n.y * d));
    } else {
      const k2 = 1 / c;
      const mx = (s1.n.x + s2.n.x) * k2;
      const my = (s1.n.y + s2.n.y) * k2;
      const ml = Math.hypot(mx, my);
      if (ml > miterLimit) {
        out.push(P(v.x + s1.n.x * d, v.y + s1.n.y * d));
        out.push(P(v.x + s2.n.x * d, v.y + s2.n.y * d));
      } else {
        out.push(P(v.x + mx * d, v.y + my * d));
      }
    }
  }
  if (!closed) {
    const s = segs[m - 1];
    out.push(P(s.b.x + s.n.x * d, s.b.y + s.n.y * d));
  }
  return out;
}

/** Равномерная передискретизация с шагом step (концы сохраняются). */
export function resample(pts, step) {
  const L = polyLength(pts);
  const n = Math.max(1, Math.round(L / step));
  const out = [];
  for (let i = 0; i <= n; i++) out.push(pointAtLen(pts, (L * i) / n).p);
  return out;
}

/** Упрощение (Дуглас–Пекер) с допуском tol. */
export function simplify(pts, tol = 0.005) {
  if (pts.length < 3) return clonePts(pts);
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop();
    let maxD = 0, idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = distToSeg(pts[i], pts[s], pts[e]);
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > tol && idx > 0) {
      keep[idx] = true;
      stack.push([s, idx], [idx, e]);
    }
  }
  return pts.filter((_, i) => keep[i]).map((p) => P(p.x, p.y));
}

export function distToSeg(p, a, b) {
  const v = sub(b, a);
  const l2 = dot(v, v);
  if (l2 < EPS) return dist(p, a);
  let t = dot(sub(p, a), v) / l2;
  t = Math.max(0, Math.min(1, t));
  return dist(p, P(a.x + v.x * t, a.y + v.y * t));
}

/** Угол (градусы) направления движения по полилинии в точке на расстоянии d. */
export const angleAtLen = (pts, d) => pointAtLen(pts, d).angle;

export { len, add, mul };

/** Горизонтальные хорды замкнутого многоугольника на уровне y: [[x0, x1], …]. */
export function chordsAtY(pts, y) {
  const xs = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
  }
  xs.sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
}

/** Суммарная ширина многоугольника по горизонтали на уровне y (для проверки обхватов). */
export function widthAtY(pts, y) {
  return chordsAtY(pts, y).reduce((s, [a, b]) => s + (b - a), 0);
}

/** Вертикальные хорды на уровне x: [[y0, y1], …]. */
export function chordsAtX(pts, x) {
  const ys = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    if ((a.x <= x && b.x > x) || (b.x <= x && a.x > x)) ys.push(a.y + ((x - a.x) * (b.y - a.y)) / (b.x - a.x));
  }
  ys.sort((p, q) => p - q);
  const out = [];
  for (let i = 0; i + 1 < ys.length; i += 2) out.push([ys[i], ys[i + 1]]);
  return out;
}
