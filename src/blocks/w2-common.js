// Общие помощники группы W2: рукав к лифу, метка разреза, накладной карман, обтачки.
import { P, dist } from '../core/geom.js';
import { setInSleeve } from './sleeve.js';

export const r1 = (x) => Math.round(x * 10) / 10;
export const SLEEVE_K = { short: 0.28, threequarter: 0.62, long: 1 };

/** Притачной рукав к проймам лифа: добавляет деталь, пару «окат ↔ пройма» и контрольные числа. */
export function w2AddSleeve(ctx, dims, kind, fabric, pieces, matches, checks, notes, o = {}) {
  const { m } = ctx;
  const sl = setInSleeve(ctx, {
    armBack: dims.armBack, armFront: dims.armFront,
    upperArm: m.upperArm, wrist: m.wrist,
    length: m.armLength * (SLEEVE_K[kind] || 1),
    fabricKind: fabric,
    hemWidth: o.hemWidth,
  });
  pieces.push(sl.pc);
  matches.push({ a: 'sleeve.cap', b: o.armRefs || ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму (посадка)' });
  checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
  notes.push(`Рукав: высота оката ${r1(sl.capH)} см, ширина ${r1(sl.capW)} см, длина по шву ${r1(sl.sleeveLen)} см.`);
  return sl;
}

/** Точка на боковом срезе на высоте h от низа детали (для метки разреза). */
export function w2SlitPoint(pc, edgeId, h, yBottom) {
  const pts = pc.edgePts(edgeId);
  const y = (yBottom ?? pts[pts.length - 1].y) - h;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if ((a.y <= y && b.y >= y) || (b.y <= y && a.y >= y)) {
      const t = Math.abs(b.y - a.y) < 1e-9 ? 0 : (y - a.y) / (b.y - a.y);
      return P(a.x + (b.x - a.x) * t, y);
    }
  }
  return pts[pts.length - 1];
}

/** Помечает на боковом срезе верх разреза: надсечка + подпись. */
export function w2MarkSlit(pc, edgeId, h, yBottom) {
  if (h < 1) return;
  const pt = w2SlitPoint(pc, edgeId, h, yBottom);
  pc.notch(pt);
  pc.dot(pt, { kind: 'cross' });
  pc.text(P(pt.x - 1.2, pt.y - 1.5), 'верх разреза', { size: 0.3, angle: -90 });
}

/** Накладной карман: прямоугольник с подгибом сверху. */
export function w2PatchPocket(ctx, o = {}) {
  const w = o.width ?? 15;
  const h = o.height ?? 17;
  const pc = ctx.rect(
    { id: o.id || 'pocket', name: o.name || 'Накладной карман', qty: o.qty ?? 2, note: 'Верх подогнуть на 2,5 см и застрочить; остальные срезы подвернуть' },
    w, h,
    { top: { edge: 'top', hem: true }, right: { edge: 'right' }, bottom: { edge: 'bottom' }, left: { edge: 'left' } },
  );
  pc.grain(P(w * 0.5, 3), P(w * 0.5, h - 2));
  pc.notch(P(w / 2, 0));
  return pc;
}

/** Контур пары карман ↔ равные боковые стороны — для описания в matches. */
export const w2PocketMatches = (id) => [
  { a: `${id}.left`, b: `${id}.right`, tol: 0.05, label: 'Боковые стороны кармана' },
  { a: `${id}.bottom`, b: `${id}.bottom`, tol: 0.01, label: 'Нижний срез кармана (подвернуть)' },
];

/** Сумма ширин вытачек детали. */
export const w2DartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);

/** Косая бейка для проймы безрукавного изделия: длина = сумма пройм, кроится по косой. */
export function w2ArmholeBinding(ctx, refs, len, pieces, matches) {
  const pc = ctx.rect(
    { id: 'armhole-binding', name: 'Бейка для пройм', qty: 2, schematic: true, note: `Длина ${r1(len / 2)} см на каждую пройму, ширина полосы 3 см, кроить по косой` },
    r1(len / 2), 3,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  pc.grain(P(5, 1.5), P(r1(len / 2) - 5, 1.5));
  pieces.push(pc);
  matches.push({ a: refs, b: 'armhole-binding.top', mulB: 2, tol: 0.6, label: 'Бейка ↔ проймы' });
  matches.push({ a: 'armhole-binding.top', b: 'armhole-binding.bottom', tol: 0.05, label: 'Края бейки' });
  matches.push({ a: 'armhole-binding.left', b: 'armhole-binding.right', tol: 0.05, label: 'Концы бейки' });
}

/** Пара «срез сам с собой» — для срезов, которые подгибаются/притачиваются к двойнику той же детали (подкладка, обтачка). */
export const w2Self = (ref, label) => ({ a: ref, b: ref, tol: 0.01, label });
