// Топик на тонких лямках (камисоль). Лиф без рукава и без плечевых швов:
// верхний край идёт от середины переда к точке крепления лямки, затем вниз по пройме к боковому шву.
//
//   camisole(ctx, o) → { pieces, matches, checks, notes }
//     o: { chestEase, length, darts, neckFront (насколько глубоко), strapWidth, straps (bool), facing (bool) }

import { P, clamp, dist } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { chestEase } from './ease.js';
import { armholeDepth } from './bodice.js';

export function camisole(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? chestEase('top', 'fitted', 'woven');
  const GB = (m.bust + eChest) / 2;
  const yChest = armholeDepth(m.bust);
  const yWaist = Math.max(30, m.backLength - 1);
  const length = o.length ?? m.backLength + 8; // от плеча до низа
  const yBottom = Math.max(yWaist + 8, length);

  const backW = m.backWidth / 2 + 0.6;
  const armW = clamp(m.bust / 8 - 0.5, 7.5, 17);
  const xSide = clamp(backW + armW * 0.5, GB * 0.42, GB * 0.62);
  const frontW = GB - xSide;

  const neckHalf = m.neck / 6 + 0.5;
  const spanHalf = (m.bustSpan ?? m.bust * 0.2) / 2;

  // верхний край: у середины — на уровне на 4–6 см выше линии груди, у лямки — выше
  const topCF = yChest - 4.5;             // перед: вырез (V или плавный)
  const topCFback = yChest - 9.5;         // спинка выше
  const narrowest = Math.min(frontW, xSide);
  const strapX = clamp(Math.min(xSide - 2.6, narrowest - 2.2), Math.min(spanHalf + 1.5, narrowest - 2.6), Math.max(3, narrowest - 2.2));
  const strapY = yChest - 9.5;
  const neckDepth = o.neckFront ?? 0;     // дополнительное углубление переда по центру
  const yTopCFfront = Math.max(2.5, Math.min(topCF + neckDepth, yChest - 1.5)); // не глубже линии груди

  const waistQ = (m.waist + 4) / 4;
  const hipQ = (m.hip + 8) / 4;

  const makeSide = (front) => {
    const W = front ? frontW : xSide;
    const yTop = front ? yTopCFfront : topCFback;
    const yStrap = strapY;
    const pc = ctx.piece({
      id: front ? 'front' : 'back',
      name: front ? 'Перед' : 'Спинка',
      qty: 1, fold: true,
      note: 'Кроить на сгибе; лямки притачиваются к верхним точкам',
    });
    pc.start(P(0, yTop));
    // верхний край к точке лямки
    pc.spline([P(strapX * 0.5, yTop - 1.4), P(strapX, yStrap)], { edge: 'top', a0: 0 });
    // пройма вниз к боковому шву
    pc.spline([P(Math.max(1.5, W - 1.6), yChest - (yChest - yStrap) * 0.42), P(W, yChest)], { edge: 'armhole', a1: 90 });
    // боковой шов (с небольшим сужением к талии)
    const wWaist = Math.max(W - 2.2, waistQ);
    // низ — общая ширина по бёдрам (перед и спинка одинаково), чтобы боковые швы сошлись
    pc.line(P(wWaist, yWaist), { edge: 'side' });
    pc.line(P(Math.max(wWaist, hipQ - 0.5 + (front ? 0.5 : -0.5) * 0), yBottom), { edge: 'side' });
    // низ
    pc.line(P(0, yBottom), { edge: 'hem', hem: true });
    pc.close({ edge: 'cf', fold: true });
    // вытачки на талии (для тканых материалов)
    if (o.darts !== false) {
      const free = wWaist - waistQ;
      if (free > 0.8) {
        const dx = Math.max(4, wWaist * (front ? 0.5 : 0.42));
        const w = Math.min(free, front ? 4 : 3);
        const len = Math.min(front ? 11 : 12, (yWaist - yChest) * 0.8);
        pc.dart(P(dx - w / 2, yWaist), P(dx, yWaist - len), P(dx + w / 2, yWaist));
      }
    }
    pc.notch(P(strapX, yStrap));
    pc.notch(P(W, yChest), front ? 1 : 2);
    pc.grain(P(W * 0.45, yChest + 4), P(W * 0.45, yBottom - 4));
    return pc;
  };

  const front = makeSide(true);
  const back = makeSide(false);
  const pieces = [front, back];
  const matches = [
    { a: 'front.side', b: 'back.side', tol: 2.2, label: 'Боковые швы' },
  ];

  // лямки
  const strapW = o.strapWidth ?? 1.4;
  const strapLen = o.strapLength ?? Math.round(m.height * 0.26);
  if (o.straps !== false) {
    const straps = ctx.rect({ id: 'strap', name: 'Лямка', qty: 2, schematic: strapLen > 45, note: 'Сложить вдоль, притачать к верхним точкам' },
      strapLen, strapW * 2,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } });
    straps.guide([P(0, strapW), P(strapLen, strapW)], { style: 'dashdot', label: 'сгиб' });
    straps.grain(P(strapLen * 0.15, 0.7), P(strapLen * 0.85, 0.7));
    pieces.push(straps);
  }

  // обтачка верхнего края и проймы (если не косой бейкой)
  if (o.facing) {
    const lenTop = front.edgeLen('top') * 2 + back.edgeLen('top') * 2;
    const lenArm = front.edgeLen('armhole') * 2 + back.edgeLen('armhole') * 2;
    const f = ctx.rect({ id: 'facing', name: 'Обтачка верха и пройм', qty: 1, material: 'main', schematic: true, note: 'Продублировать клеевым флизелином' },
      Math.round(lenTop + lenArm), 7,
      { top: { edge: 'top' }, bottom: { edge: 'inner' }, left: { edge: 'end' }, right: { edge: 'end' } });
    f.grain(P(6, 3.5), P(Math.round(lenTop + lenArm) - 6, 3.5));
    pieces.push(f);

  }

  const checks = [
    { name: 'Обхват по линии груди', got: 2 * (xSide + frontW), want: m.bust + eChest, tol: 0.5 },
  ];
  const notes = [
    `Точка лямки спереди — ${strapX.toFixed(1)} см от середины, ${(yChest - strapY).toFixed(1)} см выше линии груди.`,
    `Длина лямки ${strapLen} см (сложить вдоль пополам).`,
  ];
  return { pieces, matches, checks, notes, dims: { GB, yChest, xSide, frontW, strapX, strapY, yTopCFfront, topCFback } };
}
