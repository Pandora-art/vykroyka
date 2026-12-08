// Мужская основа верха для халата и олимпийки (группа M2).
//
// Отличается от src/blocks/mens.js: низ помечен как подгиб (hem), борт чётко отделён от низа,
// есть два вида переда — «молния» (прямой борт, горловина-стойка) и «запах» (диагональный борт под шалевый воротник).
// Ось Y вниз, x = 0 — середина спинки/переда, y = 0 — линия плеча у шеи.
//
//   m2Torso(ctx, o) → { back, front, m, matches, checks }
//     o: { chestEase, length (от плеча до низа), front: 'zip' | 'wrap', wrap (нахлёст запаха внизу), neckDepth,
//          neckRise, neckExtra (расширение горловины), flare (расклёшивание низа каждого бока), taper (приталивание),
//          armDrop (углубление проймы) }

import { P, clamp } from '../core/geom.js';
import { spline } from '../core/curves.js';
import { mensArmholeDepth } from './mens.js';

export function m2Torso(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? 14;
  const GB = (m.bust + eChest) / 2;
  const yChest = mensArmholeDepth(m.bust) + (o.armDrop ?? 0);
  const yWaist = Math.max(32, m.backLength);
  const yBottom = Math.max(yWaist + 4, o.length ?? m.backLength + 18);
  const backW = m.backWidth / 2 + 0.8;
  const armW = clamp(m.bust / 8 + 0.3, 8, 18);
  const xSide = clamp(backW + armW * 0.45, GB * 0.44, GB * 0.6);
  const frontW = GB - xSide;
  const neckHalf = m.neck / 6 + 1 + (o.neckExtra ?? 0);
  const neckRise = o.neckRise ?? 2.5;
  const neckFrontDepth = o.neckDepth ?? neckHalf + 1;
  const shDx = m.shoulder * 0.93;
  const backSlope = 4.8 + 0.02 * (m.bust - 100);
  const frontSlope = backSlope + 1.0;
  const taper = o.taper ?? 0;
  const flare = o.flare ?? 0;
  const bWx = xSide - taper;
  const bHx = xSide + flare - taper * 0.4;
  const fWx = frontW - taper;
  const fHx = frontW + flare - taper * 0.4;

  // ── спинка (на сгибе) ──
  const back = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true, note: 'Кроить на сгибе по середине спинки' });
  const shB = P(neckHalf + shDx, -neckRise + backSlope);
  back.start(P(0, 0));
  back.spline([P(neckHalf * 0.45, -neckRise * 0.55), P(neckHalf, -neckRise)], { edge: 'neck', a0: 0 });
  back.line(shB, { edge: 'shoulder' });
  back.path(
    spline([shB, P(shB.x + 0.8, yChest * 0.5), P(backW + 1.8, yChest * 0.82), P(xSide, yChest)], { a0: 78, a1: 34 }).slice(1),
    { edge: 'armhole' },
  );
  back.line(P(bWx, yWaist), { edge: 'side' });
  back.line(P(bHx, yBottom), { edge: 'side' });
  back.line(P(0, yBottom), { edge: 'hem', hem: true });
  back.close({ edge: 'cb', fold: true });
  back.notch(P(xSide, yChest), 2);
  back.notch(P(neckHalf, -neckRise));
  back.notch(P(bWx, yWaist));
  back.guide([P(0, yChest), P(xSide, yChest)], { style: 'dot' });
  back.text(P(xSide * 0.4, yChest - 0.7), 'линия груди', { size: 0.3 });
  back.guide([P(0, yWaist), P(bWx, yWaist)], { style: 'dot' });
  back.text(P(xSide * 0.4, yWaist - 0.7), 'линия талии', { size: 0.3 });
  back.grain(P(xSide * 0.45, yChest + 5), P(xSide * 0.45, yBottom - 5));

  // ── перед ──
  const wrapMode = o.front === 'wrap';
  const wrap = o.wrap ?? 12;
  const front = ctx.piece({
    id: 'front', name: wrapMode ? 'Полочка с запахом' : 'Полочка', qty: 2, mirror: true,
    note: wrapMode ? `Запах ${wrap} см внизу, борт обрабатывается воротником` : 'Борт обрабатывается подбортом и молнией',
  });
  const snY = -0.4;
  const shF = P(neckHalf + shDx, snY + frontSlope);
  const armF = spline([shF, P(shF.x + 0.9, yChest * 0.52), P(frontW - 1.4, yChest * 0.85), P(frontW, yChest)], { a0: 82, a1: 36 });
  if (wrapMode) {
    front.start(P(neckHalf, snY));
    front.line(shF, { edge: 'shoulder' });
    front.path(armF.slice(1), { edge: 'armhole' });
    front.line(P(fWx, yWaist), { edge: 'side' });
    front.line(P(fHx, yBottom), { edge: 'side' });
    front.line(P(-wrap, yBottom), { edge: 'hem', hem: true });
    front.close({ edge: 'lapel' });
    front.notch(P(neckHalf, snY));
    front.notch(P(-wrap * 0.4, yBottom * 0.55));
  } else {
    front.start(P(0, neckFrontDepth));
    front.spline([P(neckHalf * 0.6, neckFrontDepth * 0.4), P(neckHalf, snY)], { edge: 'neck', a1: 275 });
    front.line(shF, { edge: 'shoulder' });
    front.path(armF.slice(1), { edge: 'armhole' });
    front.line(P(fWx, yWaist), { edge: 'side' });
    front.line(P(fHx, yBottom), { edge: 'side' });
    front.line(P(0, yBottom), { edge: 'hem', hem: true });
    front.close({ edge: 'cf' });
    front.notch(P(0, neckFrontDepth));
  }
  front.notch(P(frontW, yChest), 1);
  front.notch(P(fWx, yWaist));
  front.guide([P(0, yChest), P(frontW, yChest)], { style: 'dot' });
  front.guide([P(0, yWaist), P(fWx, yWaist)], { style: 'dot' });
  front.grain(P(frontW * 0.45, yChest + 5), P(frontW * 0.45, yBottom - 5));

  const armBack = back.edgeLen('armhole');
  const armFront = front.edgeLen('armhole');
  return {
    back, front,
    m: { GB, yChest, yWaist, yBottom, backW, armW, frontW, xSide, neckHalf, neckRise, neckFrontDepth, armBack, armFront, eChest, wrap },
    matches: [
      { a: 'front.shoulder', b: 'back.shoulder', tol: 1.0, label: 'Плечевые швы' },
      { a: 'front.side', b: 'back.side', tol: 0.8, label: 'Боковые швы' },
    ],
    checks: [
      { name: 'Обхват по линии груди готового изделия', got: 2 * (xSide + frontW), want: m.bust + eChest, tol: 0.5 },
      { name: 'Длина проймы (спинка + перед)', got: armBack + armFront, want: m.bust * 0.44 + 3 + 0.3 * (eChest - 14) + 1.8 * (o.armDrop ?? 0), tol: 9 },
    ],
  };
}
