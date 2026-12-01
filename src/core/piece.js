// Деталь выкройки.
//
// Деталь — замкнутый контур по линии ГОТОВОГО шва (без припусков), разбитый на «рёбра» (edges).
// Каждое ребро — полилиния с именем, видом (шов / сгиб / низ / свободный) и шириной припуска.
// Припуски на швы строит модуль вывода — гарнитура только задаёт, сколько нужно на каждое ребро.
//
// Пример:
//   const pc = ctx.piece({ id: 'front', name: 'Перед', qty: 1, fold: true });
//   pc.start(A)
//     .line(B, { edge: 'cf', fold: true })           // линия сгиба — припуска нет
//     .line(C, { edge: 'hem', hem: true })           // низ — припуск на подгиб
//     .curveTan(D, 80, 270, { edge: 'side' })        // боковой шов по кривой
//     .line(E, { edge: 'waist' })
//     .close({ edge: 'cf2' });

import { P, same, dist, clonePt, rotate } from './geom.js';
import { cubic, tangentCurve, spline, arc as arcCurve } from './curves.js';
import {
  polyLength, concat, clonePts, bbox, signedArea, centroid, reversePts, closest, selfIntersections, mapPts,
} from './poly.js';

/** Склонение: pluralRu(5, 'деталь', 'детали', 'деталей') → 'деталей'. */
export function pluralRu(n, one, few, many) {
  const a = Math.abs(Math.round(n)) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export const MATERIALS = {
  main: 'основная ткань',
  lining: 'подкладка',
  interfacing: 'клеевой флизелин',
  rib: 'трикотаж-рибана',
  contrast: 'контрастная ткань',
  knit: 'трикотаж',
  elastic: 'резинка',
  leather: 'кожа',
  fur: 'мех/флис',
};

const KINDS = ['seam', 'fold', 'hem', 'free'];

export class Piece {
  /**
   * @param {object} o
   * @param {string} o.id        короткий латинский идентификатор (уникален в изделии)
   * @param {string} o.name      название детали по-русски («Перед», «Спинка», «Рукав»…)
   * @param {number} [o.qty=1]   сколько деталей вырезать
   * @param {boolean} [o.fold]   деталь начерчена половинкой — кроить на сгибе
   * @param {boolean} [o.mirror] детали кроят зеркальными парами (правая/левая)
   * @param {string} [o.material='main'] main|lining|interfacing|rib|contrast|knit|elastic
   * @param {Array} [o.cuts]     несколько вариантов кроя: [{qty, fold, mirror, material, label}]
   * @param {number} [o.sa=1]    припуск по умолчанию (см)
   * @param {number} [o.hemSA=3] припуск на подгиб по умолчанию (см)
   * @param {string} [o.note]    примечание под названием
   * @param {boolean} [o.schematic] прямоугольная деталь, достаточно размеров (пояс, оборка, полотнище): рисуется схемой с размерами
   */
  constructor(o) {
    if (!o || !o.id) throw new Error('Piece: нужен id');
    this.id = o.id;
    this.name = o.name || o.id;
    this.cuts = o.cuts
      ? o.cuts.map((c) => ({ qty: 1, fold: false, mirror: false, material: 'main', ...c }))
      : [{ qty: o.qty ?? 1, fold: !!o.fold, mirror: !!o.mirror, material: o.material || 'main', label: o.materialLabel }];
    this.sa = o.sa ?? 1;
    this.hemSA = o.hemSA ?? 3;
    this.note = o.note || '';
    this.schematic = !!o.schematic; // true — прямоугольник/полоса: печатается схемой с размерами, а не в натуральную величину
    this.meta = o.meta ? { ...o.meta } : {};
    this.edges = [];
    this.guides = [];
    this.notches = [];
    this.dots = [];
    this.texts = [];
    this.grainLine = null;
    this.closed = false;
    this._start = null;
    this._cur = null;
    this._auto = 0;
  }

  // ───────────── построение контура ─────────────

  get cur() {
    return this._cur;
  }

  start(p) {
    this._start = clonePt(p);
    this._cur = clonePt(p);
    return this;
  }

  _resolveEdge(o = {}) {
    let kind = o.kind || 'seam';
    if (o.fold) kind = 'fold';
    else if (o.hem) kind = 'hem';
    if (!KINDS.includes(kind)) throw new Error(`Piece ${this.id}: неизвестный вид ребра «${kind}»`);
    let sa;
    if (o.sa !== undefined && o.sa !== null) sa = o.sa;
    else if (kind === 'fold' || kind === 'free') sa = 0;
    else if (kind === 'hem') sa = this.hemSA;
    else sa = this.sa;
    return { kind, sa };
  }

  _append(pts, o = {}) {
    if (!this._cur) throw new Error(`Piece ${this.id}: сначала вызовите start()`);
    if (this.closed) throw new Error(`Piece ${this.id}: контур уже замкнут`);
    let seg = pts;
    if (!seg.length) return this;
    if (!same(seg[0], this._cur, 1e-4)) seg = [clonePt(this._cur), ...seg];
    seg = clonePts(seg);
    const { kind, sa } = this._resolveEdge(o);
    const last = this.edges[this.edges.length - 1];
    if (o.edge && last && last.id === o.edge) {
      if (last.kind !== kind || Math.abs(last.sa - sa) > 1e-9) {
        throw new Error(`Piece ${this.id}: ребро «${o.edge}» собрано из частей с разными свойствами`);
      }
      last.pts = concat(last.pts, seg);
    } else {
      const id = o.edge || `e${++this._auto}`;
      this.edges.push({ id, pts: seg, kind, sa });
    }
    this._cur = clonePt(seg[seg.length - 1]);
    return this;
  }

  /** Прямая до точки p. */
  line(p, o) {
    return this._append([clonePt(this._cur), clonePt(p)], o);
  }

  /** Ломаная через несколько точек. */
  lines(points, o) {
    return this._append([clonePt(this._cur), ...points.map(clonePt)], o);
  }

  /** Кубическая кривая Безье до p с контрольными точками c1, c2. */
  curve(c1, c2, p, o) {
    return this._append(cubic(this._cur, c1, c2, p), o);
  }

  /** Кривая до p по касательным: a0 — направление в начале, a1 — в конце (градусы); o.k0/o.k1 — вытянутость. */
  curveTan(p, a0, a1, o = {}) {
    return this._append(tangentCurve(this._cur, p, a0, a1, o.k0 ?? 0.4, o.k1 ?? 0.4), o);
  }

  /** Плавная кривая через точки (текущая точка — начало). o.a0/o.a1 — касательные на концах. */
  spline(points, o = {}) {
    return this._append(spline([this._cur, ...points], { a0: o.a0, a1: o.a1, k: o.k }), o);
  }

  /** Дуга вокруг центра center от текущей точки до точки to (cw=true — по часовой стрелке). */
  arc(center, to, cw, o) {
    return this._append(arcCurve(center, this._cur, to, cw), o);
  }

  /** Добавить готовую полилинию (первая точка должна совпадать с текущей). */
  path(pts, o) {
    return this._append(pts, o);
  }

  /** Замкнуть контур прямой к начальной точке (если конец уже в начале — просто замкнуть). */
  close(o) {
    if (!this._cur) throw new Error(`Piece ${this.id}: сначала вызовите start()`);
    if (!same(this._cur, this._start, 1e-6)) this.line(this._start, o);
    this.closed = true;
    return this;
  }

  // ───────────── пометки ─────────────

  /** Вытачка: основание a–b, вершина apex. */
  dart(a, apex, b) {
    this.guides.push({ pts: [clonePt(a), clonePt(apex), clonePt(b)], style: 'dart', arrow: 'none' });
    return this;
  }

  /** Вспомогательная линия. style: solid | dash | dot | dashdot; arrow: none | end | both. */
  guide(pts, o = {}) {
    this.guides.push({ pts: clonePts(pts), style: o.style || 'dash', arrow: o.arrow || 'none', label: o.label });
    return this;
  }

  /** Надсечка на контуре (n — количество: 1, 2, 3). Точка p может лежать рядом с контуром — берётся ближайшая. */
  notch(p, n = 1) {
    this.notches.push({ p: clonePt(p), n });
    return this;
  }

  /** Метка-точка (kind: dot | cross | button | hole). */
  dot(p, o = {}) {
    this.dots.push({ p: clonePt(p), kind: o.kind || 'dot', r: o.r ?? 0.15, label: o.label });
    return this;
  }

  button(p, o = {}) {
    return this.dot(p, { ...o, kind: 'button', r: o.r ?? 0.9 / 2 });
  }

  /** Надпись (size — высота букв в см; angle — поворот в градусах; anchor: start | middle | end). */
  text(p, str, o = {}) {
    this.texts.push({ p: clonePt(p), text: String(str), size: o.size ?? 0.45, angle: o.angle ?? 0, anchor: o.anchor || 'middle' });
    return this;
  }

  /** Направление долевой нити: от a до b (стрелка с двух сторон). Если не задано — строится автоматически вертикально. */
  grain(a, b) {
    this.grainLine = { a: clonePt(a), b: clonePt(b) };
    return this;
  }

  // ───────────── анализ ─────────────

  /** Замкнутый контур: массив точек без повтора первой точки в конце. */
  outline() {
    let pts = [];
    for (const e of this.edges) pts = concat(pts, e.pts);
    if (pts.length > 1 && same(pts[0], pts[pts.length - 1], 1e-6)) pts.pop();
    return pts;
  }

  edgeIds() {
    return [...new Set(this.edges.map((e) => e.id))];
  }

  /** Все части ребра с данным id, склеенные подряд. */
  edgePts(id) {
    const parts = this.edges.filter((e) => e.id === id);
    if (!parts.length) throw new Error(`Piece ${this.id}: нет ребра «${id}»`);
    return parts.length === 1 ? clonePts(parts[0].pts) : concat(...parts.map((e) => e.pts));
  }

  /** Длина ребра по линии шва (см). */
  edgeLen(id) {
    return this.edges.filter((e) => e.id === id).reduce((s, e) => s + polyLength(e.pts), 0);
  }

  hasEdge(id) {
    return this.edges.some((e) => e.id === id);
  }

  perimeter() {
    return this.edges.reduce((s, e) => s + polyLength(e.pts), 0);
  }

  bbox() {
    return bbox(this.outline());
  }

  area() {
    return Math.abs(signedArea(this.outline()));
  }

  centroid() {
    return centroid(this.outline());
  }

  /** Ширина и высота описанного прямоугольника, см. */
  size() {
    const b = this.bbox();
    return { w: b.w, h: b.h };
  }

  /** Проверка корректности: возвращает массив строк-замечаний (пустой — всё хорошо). */
  validate() {
    const errs = [];
    const out = this.outline();
    if (!this.closed) errs.push('контур не замкнут (нет close())');
    if (out.length < 3) errs.push('в контуре меньше трёх точек');
    else {
      if (this.area() < 0.005) errs.push('нулевая площадь'); // мельчайшие детали (глазки игрушек) допустимы
      const si = selfIntersections(out, true);
      if (si.length) errs.push(`самопересечение контура (${si.length}) около (${si[0].p.x.toFixed(1)}; ${si[0].p.y.toFixed(1)})`);
    }
    const b = this.bbox();
    if (!this.schematic && (b.w > 800 || b.h > 800)) errs.push(`подозрительный размер ${b.w.toFixed(0)}×${b.h.toFixed(0)} см`);
    for (const p of out) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
        errs.push('в контуре есть нечисловые координаты');
        break;
      }
    }
    return errs;
  }

  // ───────────── копии и преобразования ─────────────

  clone(overrides = {}) {
    const c = new Piece({ id: overrides.id || this.id, name: overrides.name || this.name, sa: this.sa, hemSA: this.hemSA, note: overrides.note ?? this.note, schematic: overrides.schematic ?? this.schematic });
    c.cuts = (overrides.cuts || this.cuts).map((x) => ({ ...x }));
    if (overrides.qty !== undefined) c.cuts.forEach((x) => (x.qty = overrides.qty));
    if (overrides.material) c.cuts.forEach((x) => (x.material = overrides.material));
    c.meta = { ...this.meta, ...(overrides.meta || {}) };
    c.edges = this.edges.map((e) => ({ ...e, pts: clonePts(e.pts) }));
    c.guides = this.guides.map((g) => ({ ...g, pts: clonePts(g.pts) }));
    c.notches = this.notches.map((n) => ({ ...n, p: clonePt(n.p) }));
    c.dots = this.dots.map((d) => ({ ...d, p: clonePt(d.p) }));
    c.texts = this.texts.map((t) => ({ ...t, p: clonePt(t.p) }));
    c.grainLine = this.grainLine ? { a: clonePt(this.grainLine.a), b: clonePt(this.grainLine.b) } : null;
    c.closed = this.closed;
    c._start = this._start ? clonePt(this._start) : null;
    c._cur = this._cur ? clonePt(this._cur) : null;
    c._auto = this._auto;
    return c;
  }

  /** Новая деталь с отображением всех точек через fn(p) → {x,y}. flip=true — если fn меняет ориентацию (зеркало). */
  transform(fn, flip = false, angleDelta = 0) {
    const c = this.clone();
    const m = (p) => fn(p);
    c.edges = c.edges.map((e) => ({ ...e, pts: e.pts.map(m) }));
    if (flip) c.edges = c.edges.reverse().map((e) => ({ ...e, pts: reversePts(e.pts) }));
    c.guides = c.guides.map((g) => ({ ...g, pts: g.pts.map(m) }));
    c.notches = c.notches.map((n) => ({ ...n, p: m(n.p) }));
    c.dots = c.dots.map((d) => ({ ...d, p: m(d.p) }));
    c.texts = c.texts.map((t) => ({ ...t, p: m(t.p), angle: t.angle + angleDelta }));
    if (c.grainLine) c.grainLine = { a: m(c.grainLine.a), b: m(c.grainLine.b) };
    if (c._start) c._start = m(c._start);
    if (c._cur) c._cur = m(c._cur);
    if (flip && c.edges.length) c._start = clonePt(c.edges[0].pts[0]);
    return c;
  }

  translate(dx, dy) {
    return this.transform((p) => P(p.x + dx, p.y + dy));
  }

  rotate(center, angleDeg) {
    return this.transform((p) => rotate(p, center, angleDeg), false, angleDeg);
  }

  /** Зеркало относительно вертикальной прямой x = x0 (для «левой» детали). */
  mirrorX(x0 = 0) {
    return this.transform((p) => P(2 * x0 - p.x, p.y), true);
  }

  /** Переместить так, чтобы левый верхний угол описанного прямоугольника оказался в (0,0). */
  normalized() {
    const b = this.bbox();
    return this.translate(-b.minX, -b.minY);
  }

  // ───────────── описание кроя ─────────────

  /** Строки описания кроя: ['2 детали (зеркально)', '1 деталь на сгибе — подкладка', …]. */
  cutLines() {
    return this.cuts.map((c) => {
      let s = `${c.qty} ${pluralRu(c.qty, 'деталь', 'детали', 'деталей')}`;
      if (c.fold) s += ' на сгибе';
      else if (c.mirror) s += ' (зеркально)';
      const mat = c.label || (c.material && c.material !== 'main' ? MATERIALS[c.material] || c.material : '');
      if (mat) s += ` — ${mat}`;
      return s;
    });
  }

  /** Прямоугольная деталь w×h с левым верхним углом в (x0,y0). edges: { top, right, bottom, left } — опции рёбер. */
  static rect(o, w, h, edges = {}, x0 = 0, y0 = 0) {
    const pc = new Piece(o);
    const a = P(x0, y0), b = P(x0 + w, y0), c = P(x0 + w, y0 + h), d = P(x0, y0 + h);
    pc.start(a);
    pc.line(b, { edge: 'top', ...(edges.top || {}) });
    pc.line(c, { edge: 'right', ...(edges.right || {}) });
    pc.line(d, { edge: 'bottom', ...(edges.bottom || {}) });
    pc.close({ edge: 'left', ...(edges.left || {}) });
    return pc;
  }
}
