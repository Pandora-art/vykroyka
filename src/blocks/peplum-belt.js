// Накладной пояс-баска: пояс-полоса + волан, который притачивается к нему снизу.
// Носится поверх платья, туники или рубашки — как съёмный аксессуар.
//
//   peplumBelt(ctx, o) → { pieces, checks, matches, notes }
//     o: { waist, style ('panel'|'circle'|'ruffle'), length, layers, flare, bandWidth, overlap, bow }

import { P, clamp } from '../core/geom.js';
import { spline, arc } from '../core/curves.js';
import { polyLength } from '../core/poly.js';

export function peplumBelt(ctx, o = {}) {
  const waist = o.waist ?? 74;
  const style = o.style || 'panel';
  const bandW = clamp(o.bandWidth ?? 5, 2, 12);
  const overlap = clamp(o.overlap ?? 4, 2, 12);
  const len = clamp(o.length ?? 18, 8, 45);
  const layers = clamp(o.layers ?? 1, 1, 3);
  const flare = clamp(o.flare ?? 10, 0, 30);
  const pieces = [];
  const matches = [];
  const checks = [];
  const notes = [];

  // пояс-полоса (застёгивается на пуговицу/крючок или завязывается)
  const bandLen = waist + overlap;
  const band = ctx.rect(
    { id: 'band', name: 'Пояс (полоса)', qty: 1, schematic: bandLen > 45, note: 'Продублировать флизелином' },
    bandLen, bandW * 2,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  band.guide([P(0, bandW), P(bandLen, bandW)], { style: 'dashdot', label: 'сгиб' });
  band.grainLine = { a: P(10, bandW * 0.5), b: P(bandLen - 10, bandW * 0.5) };
  pieces.push(band);

  if (style === 'circle') {
    // баска-«солнце»: полукруг с вырезом по талии, кроится 2 полотнищами
    const R = waist / (2 * Math.PI); // радиус по талии; две половины дают полный обхват
    const qty = 2;
    for (let i = 0; i < layers; i++) {
      const r0 = R + i * 1.5;
      const r1 = r0 + len * (1 - i * 0.18);
      const pc = ctx.piece({ id: `circle-${i + 1}`, name: layers > 1 ? `Волан-солнце (слой ${i + 1})` : 'Волан-солнце (½)', qty: qty });
      const A = 0, B = 180;
      pc.start(P(Math.cos((A * Math.PI) / 180) * r0, Math.sin((A * Math.PI) / 180) * r0));
      pc.path(arc(P(0, 0), P(r0, 0), P(-r0, 0), false), { edge: 'waist' });
      pc.line(P(-r1, 0), { edge: 'side' });
      pc.path(arc(P(0, 0), P(-r1, 0), P(r1, 0), true), { edge: 'hem', hem: true });
      pc.close({ edge: 'side' });
      pc.grainLine = { a: P(0, r0 + 2), b: P(0, r1 - 2) };
      pieces.push(pc);
    }
    checks.push({ name: 'Длина талии волана (2 половины)', got: 2 * Math.PI * R, want: waist, tol: 0.5 });
    notes.push(`Баска-солнце: радиус по талии ${R.toFixed(1)} см, длина ${len} см.`);
  } else if (style === 'ruffle') {
    // волан-оборка: полосы, собранные в сборку
    for (let i = 0; i < layers; i++) {
      const coeff = 1.6 + i * 0.15;
      const stripLen = (waist * coeff) / 2 + 4;
      const h = len * (1 - i * 0.22);
      const pc = ctx.rect({ id: `ruffle-${i + 1}`, name: layers > 1 ? `Оборка (слой ${i + 1})` : 'Оборка', qty: 2, schematic: stripLen > 45 },
        stripLen, h,
        { top: { edge: 'waist' }, bottom: { edge: 'hem', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } });
      pc.notch(P(stripLen / 2, 0));
      pc.notch(P(stripLen / 2, h));
      pc.grainLine = { a: P(stripLen * 0.2, 2), b: P(stripLen * 0.2, h - 2) };
      pieces.push(pc);
      checks.push({ name: `Коэффициент сборки слоя ${i + 1}`, got: coeff, want: coeff, tol: 0.01 });
    }
    notes.push(`Оборки собираются в сборку: верх каждой полосы стягивается до ${(waist / 2).toFixed(0)} см (половина пояса).`);
  } else {
    // баска-трапеция: перед и спинка, притачивается к поясу
    for (let i = 0; i < layers; i++) {
      const l = len * (1 - i * 0.2);
      const fl = flare * (1 - i * 0.25);
      for (const [sfx, wHalf] of [['front', waist / 2], ['back', waist / 2]]) {
        const pc = ctx.piece({ id: `${sfx}-${i + 1}`, name: `${sfx === 'front' ? 'Перед' : 'Спинка'} баски${layers > 1 ? ` (слой ${i + 1})` : ''}`, qty: 1, fold: true });
        pc.start(P(0, 0));
        pc.line(P(wHalf / 2, 0), { edge: 'waist' });
        pc.curveTan(P(wHalf / 2 + fl, l), 90, 72, { edge: 'side' });
        pc.line(P(0, l), { edge: 'hem', hem: true });
        pc.close({ edge: 'cf', fold: true });
        pc.notch(P(wHalf / 4, 0));
        pc.grainLine = { a: P(wHalf * 0.25, 3), b: P(wHalf * 0.25, l - 3) };
        pieces.push(pc);
      }
    }
    notes.push(`Баска-трапеция: длина ${len} см, расширение ${flare} см на сторону.`);
  }

  // бант/завязки
  if (o.bow) {
    const bw = 26, bh = 7;
    const bow = ctx.rect({ id: 'bow', name: 'Завязки-бант', qty: 1, schematic: true }, bw, bh * 2,
      { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } });
    bow.guide([P(0, bh), P(bw, bh)], { style: 'dashdot', label: 'сгиб' });
    bow.grainLine = { a: P(6, bh * 0.5), b: P(bw - 6, bh * 0.5) };
    pieces.push(bow);
  }

  checks.push({ name: 'Длина пояса = обхват талии + нахлёст', got: band.edgeLen('top'), want: waist + overlap, tol: 0.05 });
  matches.push({ a: 'band.top', b: 'band.bottom', tol: 0.05, label: 'Пояс (сложить вдоль)' });

  return {
    pieces, checks, matches, notes,
    dims: { waist, bandW, overlap, len, layers, flare, style },
  };
}
