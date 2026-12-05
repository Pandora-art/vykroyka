// Припуски на швы: из линии готового шва детали строится линия кроя.
//
//   cutOutline(piece, { enabled = true }) → { stitch, cut, notches, warnings }
//
//   stitch   — линия готового шва: замкнутый многоугольник (тот же обход, что у piece.outline()).
//   cut      — линия кроя с припусками по рёбрам (enabled = false → cut = копия stitch).
//              Результат всегда без самопересечений, обход тот же, что у stitch.
//   notches  — надсечки [{ p, dir, n, c, tx, ty }]: p — ближайшая к piece.notches[i].p точка линии шва,
//              dir — направление наружу (градусы, 0° вправо, 90° вниз), n — число чёрточек,
//              c — точка на линии кроя (в неё упирается нормаль из p), (tx, ty) — единичная касательная.
//   warnings — замечания для разработчика/человека (по-русски).
//
// Правила построения (припуск каждого ребра — свой, edge.sa):
//   • выпуклые углы — острый стык (miter); если он длиннее MITER_LIMIT × припуск, угол срезается «по фаске»
//     (срез перпендикулярно биссектрисе) — иначе у острых углов торчали бы длинные «иглы»;
//   • вогнутые углы — пересечение смещённых линий; если звенья слишком коротки (радиус кривизны меньше припуска),
//     образуются петли — они удаляются (removeLoops), контур остаётся простым;
//   • ребро kind:'fold' — припуск 0 (линия сгиба); kind:'free' — тоже 0;
//   • ребро kind:'hem' (подгиб): угол у бокового шва строится ЗЕРКАЛЬНО относительно линии подгиба — после подгибания
//     припуск ляжет ровно на продолжение бокового шва (важно для расклешённых юбок и брюк). У линии сгиба подгиб
//     доходит до сгиба обычным стыком.
// Модуль не зависит от Node/браузера; результаты кэшируются на самом объекте Piece (WeakMap).

export const MITER_LIMIT = 3;

const EPS = 1e-9;
const hypot = Math.hypot;

// ───────────── сбор контура ─────────────

function collect(piece) {
  const V = [];
  const S = [];
  for (let ei = 0; ei < piece.edges.length; ei++) {
    const e = piece.edges[ei];
    for (let k = 1; k < e.pts.length; k++) {
      const a = e.pts[k - 1], b = e.pts[k];
      if (hypot(b.x - a.x, b.y - a.y) < 1e-6) continue;
      if (!V.length) V.push({ x: a.x, y: a.y });
      else {
        const l = V[V.length - 1];
        if (hypot(a.x - l.x, a.y - l.y) > 1e-6) {
          S.push({ sa: 0, kind: 'free', edge: -1 });
          V.push({ x: a.x, y: a.y });
        }
      }
      V.push({ x: b.x, y: b.y });
      S.push({ sa: Number.isFinite(e.sa) ? e.sa : 0, kind: e.kind, edge: ei });
    }
  }
  let closedByGeometry = false;
  if (V.length > 1 && hypot(V[0].x - V[V.length - 1].x, V[0].y - V[V.length - 1].y) < 1e-6) {
    V.pop();
    closedByGeometry = true;
  } else if (V.length) S.push({ sa: 0, kind: 'free', edge: -1 });
  return { V, S, closedByGeometry };
}

function area(P) {
  let s = 0;
  for (let i = 0, n = P.length; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

// ───────────── пересечения многоугольника с собой (развёртка по x) ─────────────

/** Все пересечения несмежных сегментов замкнутого многоугольника: [{ i, j, t, u, x, y }] (t — доля вдоль i, u — вдоль j). */
export function findCrossings(P, limit = Infinity) {
  const n = P.length;
  const res = [];
  if (n < 4) return res;
  const minX = new Float64Array(n), maxX = new Float64Array(n), minY = new Float64Array(n), maxY = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    minX[i] = Math.min(a.x, b.x); maxX[i] = Math.max(a.x, b.x);
    minY[i] = Math.min(a.y, b.y); maxY[i] = Math.max(a.y, b.y);
  }
  const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => minX[p] - minX[q]);
  for (let oi = 0; oi < n; oi++) {
    const i = order[oi];
    const a1 = P[i], a2 = P[(i + 1) % n];
    const d1x = a2.x - a1.x, d1y = a2.y - a1.y;
    if (d1x * d1x + d1y * d1y < 1e-18) continue;
    for (let oj = oi + 1; oj < n; oj++) {
      const j = order[oj];
      if (minX[j] > maxX[i] + 1e-9) break;
      if (maxY[j] < minY[i] - 1e-9 || minY[j] > maxY[i] + 1e-9) continue;
      const lo = i < j ? i : j, hi = i < j ? j : i;
      if (hi - lo === 1 || (lo === 0 && hi === n - 1)) continue;
      const b1 = P[j], b2 = P[(j + 1) % n];
      const d2x = b2.x - b1.x, d2y = b2.y - b1.y;
      if (d2x * d2x + d2y * d2y < 1e-18) continue;
      const den = d1x * d2y - d1y * d2x;
      if (Math.abs(den) < 1e-12) continue;
      const wx = b1.x - a1.x, wy = b1.y - a1.y;
      const t = (wx * d2y - wy * d2x) / den;
      const u = (wx * d1y - wy * d1x) / den;
      if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) continue;
      // обеспечим i < j
      if (i < j) res.push({ i, j, t, u, x: a1.x + d1x * t, y: a1.y + d1y * t });
      else res.push({ i: j, j: i, t: u, u: t, x: a1.x + d1x * t, y: a1.y + d1y * t });
      if (res.length >= limit) return res;
    }
  }
  return res;
}

export const isSimplePoly = (P) => findCrossings(P, 1).length === 0;

// ───────────── удаление петель ─────────────

/**
 * Удаляет петли самопересечений. Обход начинается с самой левой вершины (она заведомо на внешней границе),
 * петли с обратным направлением обхода (это «лишние» петли смещения у вогнутых мест) отбрасываются.
 * mode: 'reversed' — только петли обратного знака, 'all' — любые петли.
 */
export function removeLoops(P, sign = 1, mode = 'reversed') {
  const n = P.length;
  const X = findCrossings(P);
  if (!X.length) return P;
  const ev = Array.from({ length: n }, () => []);
  X.forEach((c, id) => {
    ev[c.i].push({ t: c.t, id });
    ev[c.j].push({ t: c.u, id });
  });
  for (const e of ev) if (e.length > 1) e.sort((a, b) => a.t - b.t);
  let s = 0;
  for (let k = 1; k < n; k++) if (P[k].x < P[s].x - 1e-12 || (Math.abs(P[k].x - P[s].x) <= 1e-12 && P[k].y < P[s].y)) s = k;
  const stack = [];
  const pos = new Map();
  for (let step = 0; step < n; step++) {
    const k = (s + step) % n;
    stack.push({ x: P[k].x, y: P[k].y, xid: -1 });
    for (const e of ev[k]) {
      const c = X[e.id];
      const at = pos.get(e.id);
      if (at !== undefined) {
        // замкнулась петля: узлы stack[at+1…] + возврат в точку пересечения
        let a = 0;
        let px = c.x, py = c.y;
        for (let q = at + 1; q < stack.length; q++) {
          a += px * stack[q].y - stack[q].x * py;
          px = stack[q].x; py = stack[q].y;
        }
        a += px * c.y - c.x * py;
        a /= 2;
        const drop = mode === 'all' || a * sign < 0 || Math.abs(a) < 1e-9;
        if (drop) {
          for (const nd of stack.splice(at + 1)) if (nd.xid >= 0) pos.delete(nd.xid);
          pos.delete(e.id);
        } else {
          stack.push({ x: c.x, y: c.y, xid: -1 });
          pos.delete(e.id);
        }
      } else {
        stack.push({ x: c.x, y: c.y, xid: e.id });
        pos.set(e.id, stack.length - 1);
      }
    }
  }
  return stack.map((q) => ({ x: q.x, y: q.y }));
}

function dedupe(P, tol = 1e-7) {
  const out = [];
  for (const p of P) {
    const l = out[out.length - 1];
    if (l && Math.abs(l.x - p.x) <= tol && Math.abs(l.y - p.y) <= tol) continue;
    out.push(p);
  }
  while (out.length > 1 && Math.abs(out[0].x - out[out.length - 1].x) <= tol && Math.abs(out[0].y - out[out.length - 1].y) <= tol) out.pop();
  return out;
}

/** Убирает «иглы» нулевой ширины (разворот на 180°) и совпадающие точки. */
function removeSpikes(P) {
  let pts = dedupe(P);
  let changed = true;
  let guard = 0;
  while (changed && pts.length > 3 && guard++ < 50) {
    changed = false;
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
      const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y;
      const lu = hypot(ux, uy), lv = hypot(vx, vy);
      if (lu > 1e-9 && lv > 1e-9) {
        const cr = (ux * vy - uy * vx) / (lu * lv);
        const dp = (ux * vx + uy * vy) / (lu * lv);
        if (dp < -0.9999999 && Math.abs(cr) < 1e-6) { changed = true; continue; }
      }
      out.push(b);
    }
    pts = dedupe(out);
  }
  return pts;
}

/** Если многоугольник касается сам себя в вершине — оставляем часть с наибольшей площадью. */
function splitPinches(P) {
  const key = (p) => `${Math.round(p.x * 1e6)},${Math.round(p.y * 1e6)}`;
  let pts = P;
  for (let guard = 0; guard < 20; guard++) {
    const seen = new Map();
    let dup = null;
    for (let i = 0; i < pts.length; i++) {
      const k = key(pts[i]);
      if (seen.has(k)) { dup = [seen.get(k), i]; break; }
      seen.set(k, i);
    }
    if (!dup) return pts;
    const [a, b] = dup;
    const inner = pts.slice(a, b);
    const outer = pts.slice(0, a).concat(pts.slice(b));
    pts = Math.abs(area(inner)) > Math.abs(area(outer)) ? inner : outer;
    if (pts.length < 3) return P;
  }
  return pts;
}

function convexHull(P) {
  const pts = P.map((p) => ({ x: p.x, y: p.y })).sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  upper.pop(); lower.pop();
  return lower.concat(upper);
}

/** Приводит замкнутую ломаную с возможными петлями к простому многоугольнику (знак обхода sign: +1 / −1). */
export function cleanPolygon(raw, sign = 1, warnings = null, name = '') {
  let pts = dedupe(raw);
  if (pts.length < 3) return pts;
  if (isSimplePoly(pts)) return removeSpikes(pts).length >= 3 ? removeSpikesIfSimple(pts) : pts;
  let note = false;
  for (let iter = 0; iter < 6; iter++) {
    pts = removeSpikes(removeLoops(pts, sign, iter < 3 ? 'reversed' : 'all'));
    if (pts.length < 3) break;
    if (isSimplePoly(pts)) { note = true; break; }
    pts = splitPinches(pts);
    if (pts.length >= 3 && isSimplePoly(pts)) { note = true; break; }
  }
  if (!(pts.length >= 3 && isSimplePoly(pts))) {
    pts = convexHull(raw);
    if (sign < 0) pts.reverse();
    if (warnings) warnings.push(`${name}припуск пришлось упростить: контур слишком сложный (взята выпуклая оболочка)`);
  } else if (note && warnings) warnings.push(`${name}в острых вогнутых местах припуск упрощён (убраны петли)`);
  return pts;
}

function removeSpikesIfSimple(pts) {
  const r = removeSpikes(pts);
  return r.length >= 3 && isSimplePoly(r) ? r : pts;
}

// ───────────── построение смещённого контура ─────────────

function lineX(px, py, dx, dy, qx, qy, ex, ey) {
  // пересечение прямых p + t·d и q + u·e; возвращает t или null
  const den = dx * ey - dy * ex;
  if (Math.abs(den) < 1e-12) return null;
  return ((qx - px) * ey - (qy - py) * ex) / den;
}

/**
 * Точки, которые нужно добавить в вершине v между звеньями A (приходит, направление tA, припуск sA, длина lenA) и B.
 * Нормаль наружу — n = (t.y, −t.x) (обход по часовой стрелке на экране).
 */
function joinAt(v, A, B, miter, flags) {
  const aex = v.x + A.s * A.ny, aey = v.y - A.s * A.nx; // нормаль = (ty, −tx) → хранится как (nx, ny) = (ty, −tx)
  void aex; void aey;
  const ax = v.x + A.s * A.nx, ay = v.y + A.s * A.ny; // конец смещённого звена A
  const bx = v.x + B.s * B.nx, by = v.y + B.s * B.ny; // начало смещённого звена B
  const cr = A.tx * B.ty - A.ty * B.tx;
  const dp = A.tx * B.tx + A.ty * B.ty;
  if (Math.abs(cr) < 1e-9) {
    if (dp > 0) {
      if (Math.abs(A.s - B.s) < 1e-9) return [{ x: ax, y: ay }];
      return [{ x: ax, y: ay }, { x: bx, y: by }];
    }
    return [{ x: ax, y: ay }, { x: bx, y: by }];
  }
  const sMax = Math.max(A.s, B.s);
  if (cr > 0) {
    // выпуклый угол: звенья расходятся — острый стык
    if (sMax < EPS) return [{ x: v.x, y: v.y }];
    const t = lineX(ax, ay, A.tx, A.ty, bx, by, B.tx, B.ty);
    const mx = ax + A.tx * t, my = ay + A.ty * t;
    const dm = hypot(mx - v.x, my - v.y);
    if (dm <= miter * sMax) return [{ x: mx, y: my }];
    // срез по фаске: перпендикулярно биссектрисе на расстоянии miter·s от вершины
    let bxn = A.nx + B.nx, byn = A.ny + B.ny;
    const bl = hypot(bxn, byn);
    bxn /= bl; byn /= bl;
    const cutD = miter * sMax;
    const la = (cutD - ((ax - v.x) * bxn + (ay - v.y) * byn)) / (A.tx * bxn + A.ty * byn);
    const lb = (cutD - ((bx - v.x) * bxn + (by - v.y) * byn)) / (B.tx * bxn + B.ty * byn);
    flags.clipped = true;
    return [{ x: ax + A.tx * la, y: ay + A.ty * la }, { x: bx + B.tx * lb, y: by + B.ty * lb }];
  }
  // вогнутый угол: смещённые звенья пересекаются
  if (sMax < EPS) return [{ x: v.x, y: v.y }];
  const t = lineX(ax, ay, A.tx, A.ty, bx, by, B.tx, B.ty);
  if (t !== null) {
    const mx = ax + A.tx * t, my = ay + A.ty * t;
    // M должна лежать на обоих смещённых звеньях: до конца A' и после начала B', внутри длин
    const tA = (mx - ax) * A.tx + (my - ay) * A.ty; // ≤ 0 и ≥ −lenA
    const tB = (mx - bx) * B.tx + (my - by) * B.ty; // ≥ 0 и ≤ lenB
    if (tA <= 1e-9 && tA >= -A.len - 1e-9 && tB >= -1e-9 && tB <= B.len + 1e-9) return [{ x: mx, y: my }];
  }
  flags.loops = true;
  return [{ x: ax, y: ay }, { x: bx, y: by }];
}

// Смещение открытой ломаной pts с припусками hs (по одному на звено) со стыками внутри.
function offsetOpen(pts, hs, miter, flags) {
  const m = pts.length - 1;
  const segs = [];
  for (let i = 0; i < m; i++) {
    const dx = pts[i + 1].x - pts[i].x, dy = pts[i + 1].y - pts[i].y;
    const l = hypot(dx, dy);
    const tx = dx / l, ty = dy / l;
    segs.push({ tx, ty, nx: ty, ny: -tx, s: hs[i], len: l });
  }
  const out = [{ x: pts[0].x + segs[0].s * segs[0].nx, y: pts[0].y + segs[0].s * segs[0].ny }];
  for (let i = 1; i < m; i++) for (const q of joinAt(pts[i], segs[i - 1], segs[i], miter, flags)) out.push(q);
  const L = segs[m - 1];
  out.push({ x: pts[m].x + L.s * L.nx, y: pts[m].y + L.s * L.ny });
  return out;
}

function refl(wx, wy, tx, ty) { // отражение вектора w относительно прямой с направлением t (единичный)
  const d = 2 * (wx * tx + wy * ty);
  return { x: d * tx - wx, y: d * ty - wy };
}

// Пересечение луча (q + λ·r, λ ≥ 0) с ломаной O: ближайшее к началу (fromStart) или к концу ломаной.
function rayHitPolyline(qx, qy, rx, ry, O, fromStart) {
  const m = O.length - 1;
  let best = null;
  for (let k = 0; k < m; k++) {
    const i = fromStart ? k : m - 1 - k;
    const a = O[i], b = O[i + 1];
    const ex = b.x - a.x, ey = b.y - a.y;
    const den = rx * ey - ry * ex;
    if (Math.abs(den) < 1e-12) continue;
    const lam = ((a.x - qx) * ey - (a.y - qy) * ex) / den;
    const u = ((a.x - qx) * ry - (a.y - qy) * rx) / den;
    if (lam < -1e-9 || u < -1e-9 || u > 1 + 1e-9) continue;
    best = { i, u, x: qx + rx * lam, y: qy + ry * lam, lam };
    break;
  }
  return best;
}

// Касательная подгиба у конца ломаной: направление от вершины 0 вдоль цепочки (хорда ≈ 1,2 см).
function chainTangent(pts, fromStart) {
  const n = pts.length;
  const get = (k) => pts[fromStart ? k : n - 1 - k];
  const p0 = get(0);
  let acc = 0, prev = p0;
  let q = get(1);
  for (let k = 1; k < n; k++) {
    q = get(k);
    acc += hypot(q.x - prev.x, q.y - prev.y);
    prev = q;
    if (acc >= 1.2) break;
  }
  const dx = q.x - p0.x, dy = q.y - p0.y, l = hypot(dx, dy);
  return { x: dx / l, y: dy / l };
}

function buildRaw(V, S, miter, flags) {
  const n = V.length;
  const seg = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = V[i], b = V[(i + 1) % n];
    const dx = b.x - a.x, dy = b.y - a.y;
    const l = hypot(dx, dy);
    const tx = dx / l, ty = dy / l;
    seg[i] = { tx, ty, nx: ty, ny: -tx, s: Math.max(0, S[i].sa), len: l, kind: S[i].kind };
  }
  const isHem = (i) => seg[(i + n) % n].kind === 'hem' && seg[(i + n) % n].s > 0;
  // цепочки подгибов
  let i0 = 0;
  const chains = [];
  const startAt = new Map();
  const endAt = new Map();
  const interior = new Set();
  let anyHem = false;
  for (let i = 0; i < n; i++) if (isHem(i)) anyHem = true;
  let allHem = true;
  for (let i = 0; i < n; i++) if (!isHem(i)) allHem = false;
  if (anyHem && !allHem) {
    for (let i = 0; i < n; i++) {
      if (isHem(i) && !isHem(i - 1)) { i0 = i; break; }
    }
    for (let st = 0; st < n; st++) {
      const i = (i0 + st) % n;
      if (isHem(i) && !isHem(i - 1)) {
        let e = i;
        const idx = [];
        while (isHem(e)) { idx.push(e); e = (e + 1) % n; }
        const ch = { a: i, b: e, idx, pts: idx.map((k) => V[k]).concat([V[e]]) };
        chains.push(ch);
        startAt.set(i, ch);
        endAt.set(e, ch);
        for (let q = 1; q < idx.length; q++) interior.add(idx[q]);
      }
    }
  }
  // расчёт цепочек
  for (const ch of chains) {
    ch.hs = ch.idx.map((k) => seg[k].s);
    ch.O = offsetOpen(ch.pts, ch.hs, miter, flags);
    ch.startMirror = false;
    ch.endMirror = false;
    const nA = (ch.a - 1 + n) % n; // звено перед цепочкой
    const nB = ch.b; // звено после цепочки
    const first = seg[ch.idx[0]], last = seg[ch.idx[ch.idx.length - 1]];
    // начало цепочки: сосед A входит в вершину, подгиб уходит
    const tryMirror = (nb, atStart) => {
      const N = seg[nb];
      if (N.kind === 'fold') return null;
      const v = atStart ? V[ch.a] : V[ch.b];
      const H = chainTangent(ch.pts, atStart); // направление от v вдоль подгиба
      const hemNorm = atStart ? { x: first.nx, y: first.ny } : { x: last.nx, y: last.ny };
      // выпуклость угла
      const cr = atStart ? N.tx * first.ty - N.ty * first.tx : last.tx * N.ty - last.ty * N.tx;
      if (cr < 0.05) return null;
      // Q: пересечение смещённой линии соседа с линией подгиба
      const px = v.x + N.s * N.nx, py = v.y + N.s * N.ny;
      const t = lineX(px, py, N.tx, N.ty, v.x, v.y, H.x, H.y);
      if (t === null) return null;
      const qx = px + N.tx * t, qy = py + N.ty * t;
      if (hypot(qx - v.x, qy - v.y) > miter * Math.max(N.s, 1e-9) + 1e-9) return null;
      // зеркальный луч: у начала — отражение (−tN), у конца — отражение (+tN)
      const w = atStart ? { x: -N.tx, y: -N.ty } : { x: N.tx, y: N.ty };
      const r = refl(w.x, w.y, H.x, H.y);
      if (r.x * hemNorm.x + r.y * hemNorm.y < 0.2) return null;
      const hit = rayHitPolyline(qx, qy, r.x, r.y, ch.O, atStart);
      if (hit) return { q: { x: qx, y: qy }, r, hit };
      // продолжение касательной (подгиб короче зеркальной стороны) — пересечение с прямой крайнего звена O
      const O = ch.O;
      const a = atStart ? O[0] : O[O.length - 1];
      const b = atStart ? O[1] : O[O.length - 2];
      const ex = b.x - a.x, ey = b.y - a.y;
      const lam = lineX(qx, qy, r.x, r.y, a.x, a.y, ex, ey);
      if (lam === null || lam < 0) return null;
      const hx = qx + r.x * lam, hy = qy + r.y * lam;
      const along = (hx - a.x) * ex + (hy - a.y) * ey; // должно быть «до начала» звена
      if (along > 1e-9) return null;
      return { q: { x: qx, y: qy }, r, ext: { x: hx, y: hy } };
    };
    const ms = tryMirror(nA, true);
    const me = tryMirror(nB, false);
    // обрезка O зеркальными лучами
    let O = ch.O.slice();
    let lo = 0, hi = O.length - 1; // индексы звеньев (O[lo]…O[hi])
    let startPt = null, endPt = null;
    if (ms) {
      if (ms.hit) { lo = ms.hit.i; startPt = { x: ms.hit.x, y: ms.hit.y, k: ms.hit.i + ms.hit.u }; } else startPt = { x: ms.ext.x, y: ms.ext.y, k: -1 };
    }
    if (me) {
      if (me.hit) { hi = me.hit.i + 1; endPt = { x: me.hit.x, y: me.hit.y, k: me.hit.i + me.hit.u }; } else endPt = { x: me.ext.x, y: me.ext.y, k: O.length };
    }
    if (ms && me && startPt.k > endPt.k - 1e-9) { startPt = null; endPt = null; } // слишком короткий подгиб — обычные стыки
    ch.startMirror = !!startPt;
    ch.endMirror = !!endPt;
    if (ch.startMirror) ch.Q_a = ms.q;
    if (ch.endMirror) ch.Q_b = me.q;
    const mid = [];
    // внутренняя часть O: между startPt и endPt
    let from = 0, to = O.length - 1; // включительно
    if (ch.startMirror) from = startPt.k < 0 ? 0 : Math.floor(startPt.k) + 1;
    else from = 1; // O[0] заменит стык
    if (ch.endMirror) to = endPt.k >= O.length ? O.length - 1 : Math.floor(endPt.k);
    else to = O.length - 2; // последняя точка заменяется стыком
    if (ch.startMirror) mid.push({ x: startPt.x, y: startPt.y });
    if (ch.startMirror && startPt.k < 0) mid.push({ x: O[0].x, y: O[0].y }), from = 1;
    for (let k = from; k <= to; k++) {
      if (ch.startMirror && startPt.k < 0 && k === 0) continue;
      mid.push({ x: O[k].x, y: O[k].y });
    }
    if (ch.endMirror && endPt.k >= O.length) mid.push({ x: O[O.length - 1].x, y: O[O.length - 1].y });
    if (ch.endMirror) mid.push({ x: endPt.x, y: endPt.y });
    void lo; void hi;
    ch.block = mid;
  }
  // сборка
  const out = [];
  for (let st = 0; st < n; st++) {
    const i = (i0 + st) % n;
    if (interior.has(i)) continue;
    const A = seg[(i - 1 + n) % n], B = seg[i];
    const chS = startAt.get(i);
    const chE = endAt.get(i);
    if (chS && chS.startMirror) out.push({ x: chS.Q_a.x, y: chS.Q_a.y });
    else if (chE && chE.endMirror) out.push({ x: chE.Q_b.x, y: chE.Q_b.y });
    else for (const q of joinAt(V[i], A, B, miter, flags)) out.push(q);
    if (chS) for (const q of chS.block) out.push(q);
  }
  return out;
}

// ───────────── надсечки ─────────────

function closestOnPoly(P, p) {
  let best = null;
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n];
    const vx = b.x - a.x, vy = b.y - a.y;
    const l2 = vx * vx + vy * vy;
    let t = l2 < 1e-18 ? 0 : ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2;
    t = Math.max(0, Math.min(1, t));
    const qx = a.x + vx * t, qy = a.y + vy * t;
    const d = hypot(p.x - qx, p.y - qy);
    if (!best || d < best.d) best = { i, t, x: qx, y: qy, d };
  }
  return best;
}

function notchGeometry(stitch, cut, notches, sign) {
  const n = stitch.length;
  const res = [];
  for (const nt of notches) {
    const cl = closestOnPoly(stitch, nt.p);
    if (!cl) continue;
    const a = stitch[cl.i], b = stitch[(cl.i + 1) % n];
    const l = hypot(b.x - a.x, b.y - a.y) || 1;
    let tx = (b.x - a.x) / l, ty = (b.y - a.y) / l;
    // у вершины — среднее направление соседних звеньев
    const eps = 1e-6;
    if (cl.t < eps || cl.t > 1 - eps) {
      const vi = cl.t < eps ? cl.i : (cl.i + 1) % n;
      const p0 = stitch[(vi - 1 + n) % n], p1 = stitch[vi], p2 = stitch[(vi + 1) % n];
      const ux = p1.x - p0.x, uy = p1.y - p0.y, vx = p2.x - p1.x, vy = p2.y - p1.y;
      const lu = hypot(ux, uy) || 1, lv = hypot(vx, vy) || 1;
      let mx = ux / lu + vx / lv, my = uy / lu + vy / lv;
      const ml = hypot(mx, my);
      if (ml > 1e-6) { tx = mx / ml; ty = my / ml; }
    }
    // нормаль наружу: для обхода по часовой (sign > 0) n = (ty, −tx)
    const nx = sign > 0 ? ty : -ty, ny = sign > 0 ? -tx : tx;
    const dir = (Math.atan2(ny, nx) * 180) / Math.PI;
    // точка на линии кроя вдоль нормали
    let c = { x: cl.x, y: cl.y };
    if (cut) {
      let bestT = Infinity;
      const m = cut.length;
      for (let i = 0; i < m; i++) {
        const p = cut[i], q = cut[(i + 1) % m];
        const ex = q.x - p.x, ey = q.y - p.y;
        const den = nx * ey - ny * ex;
        if (Math.abs(den) < 1e-12) continue;
        const lam = ((p.x - cl.x) * ey - (p.y - cl.y) * ex) / den;
        const u = ((p.x - cl.x) * ny - (p.y - cl.y) * nx) / den;
        if (u < -1e-9 || u > 1 + 1e-9 || lam < -1e-6) continue;
        if (lam < bestT) bestT = lam;
      }
      if (Number.isFinite(bestT)) c = { x: cl.x + nx * bestT, y: cl.y + ny * bestT };
    }
    res.push({ p: { x: cl.x, y: cl.y }, dir, n: Math.max(1, Math.round(nt.n || 1)), c, tx: -ny * (sign > 0 ? -1 : 1) * -1, ty: nx * (sign > 0 ? -1 : 1) * -1 });
  }
  return res;
}

// ───────────── публичная функция ─────────────

const CACHE = new WeakMap();

function fingerprint(piece) {
  let h = piece.edges.length * 1000003;
  for (const e of piece.edges) {
    h += e.pts.length * 31 + (e.sa || 0) * 17 + (e.kind === 'hem' ? 3 : e.kind === 'fold' ? 5 : 0);
    const p = e.pts[0], q = e.pts[e.pts.length - 1];
    h += p.x * 13 + p.y * 7 + q.x * 3 + q.y;
  }
  for (const nt of piece.notches) h += nt.p.x * 5 + nt.p.y * 11 + (nt.n || 1);
  return `${piece.edges.length}:${h.toFixed(5)}`;
}

/**
 * Линия шва и линия кроя детали (см. описание в начале файла).
 * Результат кэшируется (не изменяйте возвращённые массивы).
 */
export function cutOutline(piece, { enabled = true, miterLimit = MITER_LIMIT } = {}) {
  const fp = fingerprint(piece);
  let rec = CACHE.get(piece);
  if (!rec || rec.fp !== fp) { rec = { fp, by: new Map() }; CACHE.set(piece, rec); }
  const key = `${enabled ? 1 : 0}|${miterLimit}`;
  if (rec.by.has(key)) return rec.by.get(key);
  const res = compute(piece, enabled, miterLimit);
  rec.by.set(key, res);
  return res;
}

function compute(piece, enabled, miter) {
  const warnings = [];
  // Защита от физически невозможного припуска: на узкой детали (лямка, браслет, планка)
  // припуск 1 см «съедает» всю ширину. Ограничиваем припуск четвертью меньшей стороны.
  (() => {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const e of piece.edges) for (const q of e.pts) {
      if (q.x < minX) minX = q.x;
      if (q.x > maxX) maxX = q.x;
      if (q.y < minY) minY = q.y;
      if (q.y > maxY) maxY = q.y;
    }
    const minSide = Math.min(maxX - minX, maxY - minY);
    if (!Number.isFinite(minSide) || minSide <= 0) return;
    const limit = Math.max(0.3, minSide / 4);
    for (const e of piece.edges) {
      if ((e.sa || 0) > limit) e.sa = Math.round(limit * 10) / 10;
    }
  })();
  const label = piece.name ? `«${piece.name}»: ` : '';
  const { V: V0, S: S0 } = collect(piece);
  if (V0.length < 3) {
    warnings.push(`${label}в контуре меньше трёх точек`);
    return { stitch: V0, cut: V0.map((p) => ({ ...p })), notches: [], warnings };
  }
  let V = V0, S = S0;
  const ar = area(V0);
  const sign = ar >= 0 ? 1 : -1; // знак исходного обхода
  if (sign < 0) {
    const n = V0.length;
    V = V0.slice().reverse();
    S = new Array(n);
    for (let j = 0; j < n; j++) S[j] = S0[(((n - 2 - j) % n) + n) % n];
  }
  const anyAllowance = enabled && S.some((s) => s.sa > 1e-9);
  let cutN;
  if (!anyAllowance) cutN = V.map((p) => ({ x: p.x, y: p.y }));
  else {
    const flags = { clipped: false, loops: false };
    const raw = buildRaw(V, S, miter, flags);
    cutN = cleanPolygon(raw, 1, warnings, label);
    if (flags.clipped) warnings.push(`${label}острые углы срезаны (припуск у острого угла ограничен)`);
  }
  // возврат исходного обхода
  const stitch = sign < 0 ? V.slice().reverse() : V.map((p) => ({ x: p.x, y: p.y }));
  const cut = sign < 0 ? cutN.slice().reverse() : cutN;
  // надсечки: нормаль считаем в нормализованном обходе (sign = 1) по V
  const notches = notchGeometry(V, cutN, piece.notches || [], 1);
  return { stitch, cut, notches, warnings };
}

export const _internals = { collect, buildRaw, joinAt, offsetOpen, area, closestOnPoly };
