// Геометрия выкройки.
//
// Единицы: сантиметры. Точка — простой объект { x, y }.
// Ось Y направлена ВНИЗ (как на листе бумаги и в SVG): верх изделия — меньшие y.
// Углы — в градусах: 0° → вправо (+x), 90° → вниз (+y), 180° → влево, 270° (−90°) → вверх.
// Положительный поворот — по часовой стрелке (как видит глаз на экране).
// «Правая сторона» вектора a→b — сторона, которая находится справа, если смотреть из a в b.

export const EPS = 1e-9;
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

export const rad = (deg) => deg * D2R;
export const deg = (r) => r * R2D;

export const P = (x = 0, y = 0) => ({ x, y });
export const clonePt = (p) => ({ x: p.x, y: p.y });
export const add = (a, b) => P(a.x + b.x, a.y + b.y);
export const sub = (a, b) => P(a.x - b.x, a.y - b.y);
export const mul = (a, k) => P(a.x * k, a.y * k);
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const len = (v) => Math.hypot(v.x, v.y);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
export const mid = (a, b) => lerp(a, b, 0.5);
export const same = (a, b, tol = 1e-6) => Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;

export function norm(v) {
  const l = len(v);
  return l < EPS ? P(0, 0) : P(v.x / l, v.y / l);
}

/** Сдвиг точки на (dx, dy). */
export const shift = (p, dx = 0, dy = 0) => P(p.x + dx, p.y + dy);

/** Угол направления a→b в градусах (0 → вправо, 90 → вниз), диапазон (−180, 180]. */
export const angleOf = (a, b) => Math.atan2(b.y - a.y, b.x - a.x) * R2D;

/** Нормализация угла в диапазон [0, 360). */
export const normAngle = (a) => ((a % 360) + 360) % 360;

/** Точка на расстоянии r от p в направлении angleDeg. */
export const polar = (p, angleDeg, r) => P(p.x + r * Math.cos(angleDeg * D2R), p.y + r * Math.sin(angleDeg * D2R));

/** Точка на луче a→b на расстоянии d от a (d может быть больше |ab| или отрицательным). */
export function along(a, b, d) {
  const l = dist(a, b);
  if (l < EPS) return clonePt(a);
  return P(a.x + ((b.x - a.x) / l) * d, a.y + ((b.y - a.y) / l) * d);
}

/** Поворот точки p вокруг c на угол angleDeg (положительный — по часовой стрелке). */
export function rotate(p, c, angleDeg) {
  const s = Math.sin(angleDeg * D2R);
  const co = Math.cos(angleDeg * D2R);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return P(c.x + dx * co - dy * s, c.y + dx * s + dy * co);
}

/** Точка, смещённая от a перпендикулярно a→b на d (d>0 — вправо от направления a→b, d<0 — влево). */
export function perp(a, b, d) {
  const n = norm(sub(b, a));
  return P(a.x - n.y * d, a.y + n.x * d);
}

/** Перпендикулярное смещение произвольной точки p относительно направления a→b. */
export function perpFrom(p, a, b, d) {
  const n = norm(sub(b, a));
  return P(p.x - n.y * d, p.y + n.x * d);
}

/** Проекция точки p на прямую a–b. */
export function project(p, a, b) {
  const v = sub(b, a);
  const l2 = dot(v, v);
  if (l2 < EPS) return clonePt(a);
  const t = dot(sub(p, a), v) / l2;
  return P(a.x + v.x * t, a.y + v.y * t);
}

/** Расстояние от точки до прямой a–b (со знаком: >0 — p справа от a→b). */
export function signedDistToLine(p, a, b) {
  const v = norm(sub(b, a));
  const w = sub(p, a);
  return v.x * w.y - v.y * w.x;
}

/** Зеркальное отражение точки p относительно прямой a–b. */
export function reflect(p, a, b) {
  const f = project(p, a, b);
  return P(2 * f.x - p.x, 2 * f.y - p.y);
}

/** Пересечение двух бесконечных прямых (a1–a2) и (b1–b2). null, если параллельны. */
export function intersectLines(a1, a2, b1, b2) {
  const d1 = sub(a2, a1);
  const d2 = sub(b2, b1);
  const den = cross(d1, d2);
  if (Math.abs(den) < EPS) return null;
  const t = cross(sub(b1, a1), d2) / den;
  return P(a1.x + d1.x * t, a1.y + d1.y * t);
}

/**
 * Пересечение двух отрезков. Возвращает { p, t, u } (t — доля вдоль a1→a2, u — вдоль b1→b2) или null.
 */
export function intersectSegments(a1, a2, b1, b2) {
  const d1 = sub(a2, a1);
  const d2 = sub(b2, b1);
  const den = cross(d1, d2);
  if (Math.abs(den) < EPS) return null;
  const w = sub(b1, a1);
  const t = cross(w, d2) / den;
  const u = cross(w, d1) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null;
  return { p: P(a1.x + d1.x * t, a1.y + d1.y * t), t, u };
}

/**
 * Пересечение прямой a–b с окружностью (c, r). Возвращает массив 0..2 точек,
 * упорядоченных по направлению a→b.
 */
export function intersectLineCircle(a, b, c, r) {
  const d = sub(b, a);
  const f = sub(a, c);
  const A = dot(d, d);
  if (A < EPS) return [];
  const B = 2 * dot(f, d);
  const C = dot(f, f) - r * r;
  let disc = B * B - 4 * A * C;
  if (disc < 0) {
    if (disc > -1e-9) disc = 0;
    else return [];
  }
  const s = Math.sqrt(disc);
  const t1 = (-B - s) / (2 * A);
  const t2 = (-B + s) / (2 * A);
  const pts = [P(a.x + d.x * t1, a.y + d.y * t1)];
  if (s > 1e-12) pts.push(P(a.x + d.x * t2, a.y + d.y * t2));
  return pts;
}

/**
 * Точка на расстоянии r1 от c1 и r2 от c2.
 * side: 'right' — справа от направления c1→c2, 'left' — слева. null, если окружности не пересекаются.
 */
export function intersectCircles(c1, r1, c2, r2, side = 'right') {
  const d = dist(c1, c2);
  if (d < EPS) return null;
  if (d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return null;
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const n = norm(sub(c2, c1));
  const base = P(c1.x + n.x * a, c1.y + n.y * a);
  const sgn = side === 'right' ? 1 : -1;
  return P(base.x - n.y * h * sgn, base.y + n.x * h * sgn);
}

/** Точка по двум расстояниям от a и b (треугольник). side — как в intersectCircles. */
export const trianglePoint = (a, b, ra, rb, side = 'right') => intersectCircles(a, ra, b, rb, side);

/** Точка на биссектрисе угла a–vertex–b на расстоянии d от вершины. */
export function bisect(vertex, a, b, d) {
  const u = norm(sub(a, vertex));
  const v = norm(sub(b, vertex));
  let w = add(u, v);
  if (len(w) < EPS) w = P(-u.y, u.x); // развёрнутый угол
  w = norm(w);
  return P(vertex.x + w.x * d, vertex.y + w.y * d);
}

/** Угол между лучами vertex→a и vertex→b в градусах [0, 180]. */
export function angleBetween(vertex, a, b) {
  const u = norm(sub(a, vertex));
  const v = norm(sub(b, vertex));
  return Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) * R2D;
}

/** Ограничение числа диапазоном. */
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Округление до n знаков (по умолчанию 1 — до миллиметра). */
export const round = (x, n = 1) => {
  const k = Math.pow(10, n);
  return Math.round(x * k) / k;
};

/** Линейная интерполяция по таблице [[x0,y0],[x1,y1],...] (x по возрастанию), с зажимом по краям. */
export function interp(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    if (x <= table[i][0]) {
      const [x0, y0] = table[i - 1];
      const [x1, y1] = table[i];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
  }
  return table[table.length - 1][1];
}
