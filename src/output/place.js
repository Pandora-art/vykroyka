// Размещение внутри детали: поле «удалённости от краёв» (сетка выборок), поиск места под подпись и под линию нити.
// Все числа — см, ось Y вниз. Многоугольник — массив {x,y}; препятствия (obs) — отрезки и прямоугольники.
//
//   makeField(poly, centroid?) → поле { x0, y0, step, nx, ny, D, order, pole, poly:{xs,ys} }
//       D[j*nx+i] > 0 — запас до края в узле сетки (внутри многоугольника), 0 — снаружи;
//       order — индексы внутренних узлов по возрастанию расстояния до «полюса» (точка максимального удаления от краёв).
//   newObstacles() → { segs: [], boxes: [] };  addSeg(obs, a, b) · addPoly(obs, pts) · addBox(obs, x0, y0, x1, y1)
//   findSpot(field, obs, w, h, margin) → { x, y } | null — центр прямоугольника w×h, целиком внутри детали, вне препятствий
//   findGrain(field, obs, target, min) → { x, y1, y2 } | null — вертикальный отрезок для нити

const hyp = Math.hypot;

/** Отрезок a–b пересекает прямоугольник [x0,x1]×[y0,y1] (включая касание). */
export function segHitsBox(ax, ay, bx, by, x0, y0, x1, y1) {
  if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (ay < y0 && by < y0) || (ay > y1 && by > y1)) return false;
  if ((ax >= x0 && ax <= x1 && ay >= y0 && ay <= y1) || (bx >= x0 && bx <= x1 && by >= y0 && by <= y1)) return true;
  const dx = bx - ax, dy = by - ay;
  const c1 = dx * (y0 - ay) - dy * (x0 - ax);
  const c2 = dx * (y0 - ay) - dy * (x1 - ax);
  const c3 = dx * (y1 - ay) - dy * (x0 - ax);
  const c4 = dx * (y1 - ay) - dy * (x1 - ax);
  return !((c1 > 0 && c2 > 0 && c3 > 0 && c4 > 0) || (c1 < 0 && c2 < 0 && c3 < 0 && c4 < 0));
}

function distSeg2(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const l2 = vx * vx + vy * vy;
  let t = l2 > 1e-12 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + t * vx - px, qy = ay + t * vy - py;
  return qx * qx + qy * qy;
}

/** Упрощение замкнутого многоугольника (Дуглас–Пекер по кольцу, допуск tol). */
export function simplifyRing(pts, tol = 0.06) {
  const n = pts.length;
  if (n < 8) return pts;
  // опорные точки: первая и самая далёкая от неё
  let far = 0, fd = -1;
  for (let i = 1; i < n; i++) {
    const d = hyp(pts[i].x - pts[0].x, pts[i].y - pts[0].y);
    if (d > fd) { fd = d; far = i; }
  }
  const keep = new Uint8Array(n);
  keep[0] = 1; keep[far] = 1;
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const [s, e] = stack.pop();
    const a = pts[s], b = pts[e % n];
    let md = 0, mi = -1;
    for (let i = s + 1; i < e; i++) {
      const d = Math.sqrt(distSeg2(pts[i].x, pts[i].y, a.x, a.y, b.x, b.y));
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([s, mi], [mi, e]); }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
  return out.length >= 3 ? out : pts;
}

export function newObstacles() {
  return { segs: [], boxes: [] };
}
export const addSeg = (obs, a, b) => obs.segs.push([a.x, a.y, b.x, b.y]);
export function addPoly(obs, pts, closed = false) {
  for (let i = 1; i < pts.length; i++) addSeg(obs, pts[i - 1], pts[i]);
  if (closed && pts.length > 2) addSeg(obs, pts[pts.length - 1], pts[0]);
}
export const addBox = (obs, x0, y0, x1, y1) => obs.boxes.push([Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)]);

/** Поле запаса до края по сетке. poly — [{x,y}] (замкнутый, без повтора первой точки); cen — центр масс (необязательно). */
export function makeField(poly, cen) {
  const ring = simplifyRing(poly);
  const n = ring.length;
  const xs = new Float64Array(n), ys = new Float64Array(n);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    xs[i] = ring[i].x; ys[i] = ring[i].y;
    if (xs[i] < minX) minX = xs[i];
    if (xs[i] > maxX) maxX = xs[i];
    if (ys[i] < minY) minY = ys[i];
    if (ys[i] > maxY) maxY = ys[i];
  }
  const w = maxX - minX, h = maxY - minY;
  const step = Math.min(1.5, Math.max(0.4, Math.sqrt((w * h) / 2000)));
  const nx = Math.floor(w / step) + 1, ny = Math.floor(h / step) + 1;
  const ox = minX + (w - (nx - 1) * step) / 2, oy = minY + (h - (ny - 1) * step) / 2; // сетка по центру
  const D = new Float32Array(nx * ny);
  let dmax = 0;
  for (let j = 0; j < ny; j++) {
    const y = oy + j * step;
    // пересечения горизонтали с рёбрами → интервалы «внутри»
    const cr = [];
    for (let k = 0, m = n - 1; k < n; m = k++) {
      const ay = ys[m], by = ys[k];
      if ((ay > y) !== (by > y)) cr.push(xs[m] + ((y - ay) * (xs[k] - xs[m])) / (by - ay));
    }
    cr.sort((a, b) => a - b);
    for (let c = 0; c + 1 < cr.length; c += 2) {
      const i0 = Math.max(0, Math.ceil((cr[c] - ox) / step)), i1 = Math.min(nx - 1, Math.floor((cr[c + 1] - ox) / step));
      for (let i = i0; i <= i1; i++) {
        const x = ox + i * step;
        let best = Infinity;
        for (let k = 0, m = n - 1; k < n; m = k++) {
          const d2 = distSeg2(x, y, xs[m], ys[m], xs[k], ys[k]);
          if (d2 < best) best = d2;
        }
        const d = Math.sqrt(best);
        D[j * nx + i] = d;
        if (d > dmax) dmax = d;
      }
    }
  }
  // «полюс»: среди узлов с запасом ≥ 90 % максимума — ближайший к центру масс
  const cx = cen ? cen.x : (minX + maxX) / 2, cy = cen ? cen.y : (minY + maxY) / 2;
  let pole = null, pd = Infinity;
  const inside = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const d = D[j * nx + i];
      if (d <= 0) continue;
      inside.push(j * nx + i);
      if (d >= dmax * 0.9) {
        const dd = hyp(ox + i * step - cx, oy + j * step - cy);
        if (dd < pd) { pd = dd; pole = { x: ox + i * step, y: oy + j * step, d }; }
      }
    }
  }
  const field = { x0: ox, y0: oy, step, nx, ny, D, dmax, pole, poly: { xs, ys, n }, bbox: { minX, minY, maxX, maxY, w, h }, order: [] };
  if (pole) {
    inside.sort((a, b) => {
      const ax = ox + (a % nx) * step - pole.x, ay = oy + Math.floor(a / nx) * step - pole.y;
      const bx = ox + (b % nx) * step - pole.x, by = oy + Math.floor(b / nx) * step - pole.y;
      return ax * ax + ay * ay - (bx * bx + by * by);
    });
    field.order = inside;
  }
  return field;
}

/** Прямоугольник [x0,x1]×[y0,y1] не задевает ни край детали, ни препятствия. */
function rectFree(field, obs, x0, y0, x1, y1, om) {
  const { xs, ys, n } = field.poly;
  for (let k = 0, m = n - 1; k < n; m = k++) {
    if (segHitsBox(xs[m], ys[m], xs[k], ys[k], x0, y0, x1, y1)) return false;
  }
  for (const s of obs.segs) if (segHitsBox(s[0], s[1], s[2], s[3], x0 - om, y0 - om, x1 + om, y1 + om)) return false;
  for (const b of obs.boxes) if (!(b[2] < x0 - om || b[0] > x1 + om || b[3] < y0 - om || b[1] > y1 + om)) return false;
  return true;
}

/**
 * Центр прямоугольника w×h (с зазором margin вокруг), целиком внутри детали и вне препятствий.
 * Перебор узлов — от «полюса» (макс. удаление от краёв) наружу; возвращает первый подходящий.
 */
export function findSpot(field, obs, w, h, margin = 0.3) {
  if (!field.pole) return null;
  const a = w / 2 + margin, b = h / 2 + margin;
  const need = Math.min(a, b);
  const { nx, step, x0, y0, D } = field;
  let tried = 0;
  for (const idx of field.order) {
    if (D[idx] < need) continue;
    const cx = x0 + (idx % nx) * step, cy = y0 + Math.floor(idx / nx) * step;
    if (rectFree(field, obs, cx - a, cy - b, cx + a, cy + b, 0.12)) return { x: cx, y: cy };
    if (++tried > 1500) break; // страховка по времени
  }
  return null;
}

/**
 * Отрезок для нити: самый длинный свободный участок строки/столбца сетки (запас от края ≥ 0.6, вне препятствий);
 * длина — не больше target. Линии ближе к центру фигуры предпочтительнее.
 *   вертикальный (по умолчанию) → { x, y1, y2 };  horizontal = true → { y, x1, x2 }.
 * Возвращает null, если свободный участок короче min.
 */
export function findGrain(field, obs, target, min = 2.5, pref = null, horizontal = false) {
  const { nx, ny, step, x0, y0, D } = field;
  const bb = field.bbox;
  const px = pref ?? (horizontal ? (bb.minY + bb.maxY) / 2 : (bb.minX + bb.maxX) / 2);
  const free = (i, j) => {
    if (D[j * nx + i] < 0.6) return false;
    const x = x0 + i * step, y = y0 + j * step;
    for (const s of obs.segs) {
      if (distSeg2(x, y, s[0], s[1], s[2], s[3]) < 0.36) return false;
    }
    for (const bx of obs.boxes) if (x > bx[0] - 0.45 && x < bx[2] + 0.45 && y > bx[1] - 0.45 && y < bx[3] + 0.45) return false;
    return true;
  };
  const outer = horizontal ? ny : nx, inner = horizontal ? nx : ny;
  const at = horizontal ? (o, t) => free(t, o) : (o, t) => free(o, t);
  let best = null;
  for (let o = 0; o < outer; o++) {
    let t = 0;
    while (t < inner) {
      if (!at(o, t)) { t++; continue; }
      let e = t;
      while (e + 1 < inner && at(o, e + 1)) e++;
      const len = (e - t) * step;
      const pos = horizontal ? y0 + o * step : x0 + o * step;
      const full = len >= target;
      const score = (full ? 1000 : len) - Math.abs(pos - px) * (full ? 1 : 0.15);
      if (len >= min && (!best || score > best.score)) {
        const c = (horizontal ? x0 : y0) + ((t + e) / 2) * step;
        const L = Math.min(len, target);
        best = horizontal ? { score, y: pos, x1: c - L / 2, x2: c + L / 2 } : { score, x: pos, y1: c - L / 2, y2: c + L / 2 };
      }
      t = e + 1;
    }
  }
  return best;
}
