// Портновские детали группы M1: подборт лацкана, подкладка полочки, карман-мешок, обтачка проймы.
// Работают по готовой основе m1Body (block.front, block.m.lapel и т. д.).

import { P, lerp, clamp } from '../core/geom.js';
import { spline } from '../core/curves.js';
import { polyLength } from '../core/poly.js';

/**
 * Подборт с лацканом. Наружный контур совпадает с краем полочки (лацкан, борт, низ),
 * внутренний — идёт от низа вверх к плечу.
 * o: { width (по низу), id, shoulderPart (доля плечевого шва, 0.2–0.4) }
 */
export function m1LapelFacing(ctx, block, o = {}) {
  const L = block.m.lapel;
  const { yBottom, xcf, shFront } = block.m;
  const W = o.width ?? 8;
  const Fs = lerp(L.N, shFront, o.shoulderPart ?? 0.3);
  const pc = ctx.piece({
    id: o.id || 'facing', name: 'Подборт', qty: 2, mirror: true,
    note: 'Продублировать клеевым флизелином. Лацкан подборта — одним куском с бортом',
  });
  pc.start(L.N);
  pc.line(L.G, { edge: 'gorge' });
  pc.lines([L.M, L.T, L.B], { edge: 'lapel' });
  pc.line(P(xcf, yBottom), { edge: 'cf' });
  pc.line(P(xcf + W, yBottom), { edge: 'hem', hem: true });
  const inner = spline(
    [P(xcf + W, yBottom), P(xcf + W, L.B.y + 6), P(lerp(P(xcf + W, L.B.y), Fs, 0.55).x + 1.2, lerp(P(xcf + W, L.B.y), Fs, 0.55).y), Fs],
    { a0: 270, a1: 290 },
  );
  pc.path(inner.slice(1), { edge: 'inner', kind: 'free' });
  block.front.guide(inner, { style: 'dash', label: 'граница подборта' });
  pc.close({ edge: 'shoulder' });
  pc.notch(L.B, 1);
  pc.notch(L.G, 2);
  pc.guide([L.B, L.N], { style: 'dashdot', label: 'линия перегиба' });
  pc.grain(P(xcf + W * 0.4, yBottom - 30), P(xcf + W * 0.4, yBottom - 6));
  return { pc, shoulderRatio: pc.edgeLen('shoulder') };
}

/** Подкладка полочки: копия полочки из подкладочной ткани без подборта (контур тот же). */
export function m1FrontLining(block, o = {}) {
  const src = block.front;
  const mc = src.clone({ id: o.id || 'front-lining', name: o.name || 'Полочка — подкладка', note: 'Из подкладочной ткани; по борту стачивается с подбортом' });
  mc.cuts = [{ qty: 2, fold: false, mirror: true, material: 'lining' }];
  mc.edges = mc.edges.map((e) => (e.id === 'hem' ? { ...e, kind: 'hem', sa: mc.hemSA } : e));
  return mc;
}

/** Карман-мешок (подкладка кармана): прямоугольник, края подгибаются. o: { w, h, qty, id, name } */
export function m1PocketBag(ctx, o = {}) {
  const w = o.w ?? 17;
  const h = o.h ?? 19;
  const pc = ctx.rect(
    { id: o.id || 'pocket-bag', name: o.name || 'Карман-мешок (подкладка)', qty: o.qty ?? 4, material: 'lining', schematic: true, note: 'Подкладочная или хлопковая ткань; детали стачать по краям, выкроенную сторону — в разрез кармана' },
    w, h,
    { top: { edge: 'top', hem: true, sa: 1 }, bottom: { edge: 'bottom', hem: true, sa: 1 }, left: { edge: 'left', hem: true, sa: 1 }, right: { edge: 'right', hem: true, sa: 1 } },
  );
  pc.notch(P(w / 2, 0));
  pc.grain(P(w * 0.3, 3), P(w * 0.3, h - 3));
  return pc;
}
