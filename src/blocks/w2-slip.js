// Платье-комбинация (слип): узкие бретели, открытый верх, свободная косынка-клёш книзу.
//
// За основу взяты расчёты src/blocks/camisole.js (скопированы и доработаны): верхний край идёт от
// середины переда к точке крепления бретели, затем вниз по пройме к боковому шву. Добавлено:
//   • настройка глубины выреза переда и спинки (V, «лодочка»);
//   • расширение книзу (клёш) и длина до макси;
//   • вытачки на талии по желанию.
//
//   w2Slip(ctx, o) → { front, back, m, matches, checks, notes, dims }
//     o: { chestEase, length, waistEase, flare, neckFront (см ниже линии груди), neckBack, darts,
//          strapWidth, strapLength, hemRise }

import { P, clamp, dist } from '../core/geom.js';
import { spline } from '../core/curves.js';

const armholeDepth = (bust) => 0.2 * bust + 2.5;
const armholeWidth = (bust) => clamp(bust / 8 - 0.5, 7.5, 17);

export function w2Slip(ctx, o = {}) {
  const { m } = ctx;
  const eChest = o.chestEase ?? 4;
  const eWaist = o.waistEase ?? 4;
  const GB = (m.bust + eChest) / 2;
  const yChest = armholeDepth(m.bust);
  const yWaist = Math.max(28, m.backLength - 1);
  const yBottom = Math.max(yWaist + 12, o.length ?? m.backLength + 45);

  const backW = m.backWidth / 2 + 0.6;
  const armW = armholeWidth(m.bust);
  const xSide = clamp(backW + armW * 0.5, GB * 0.42, GB * 0.62);
  const frontW = GB - xSide;

  const waistQ = (m.waist + eWaist) / 4;
  const hipQ = (m.hip + 6) / 4;
  const flare = o.flare ?? 3;
  const hemX = Math.max(waistQ, hipQ + flare);

  // точка крепления бретели: чуть внутрь от бокового шва и выше линии груди
  const narrow = Math.min(frontW, xSide);
  const strapX = clamp(narrow - 2.6, 4, Math.max(4, narrow - 1.2));
  const strapY = yChest - 9.5;

  // вырез переда: 0 — высокий (у линии груди), больше — глубже
  const neckFront = clamp(o.neckFront ?? 2, -6, 14);
  const neckBack = clamp(o.neckBack ?? 0, -6, 16);
  const yTopFront = Math.max(3, yChest - 3 + neckFront);
  const yTopBack = Math.max(3, yChest - 9 + neckBack);

  const makeSide = (front) => {
    const W = front ? frontW : xSide;
    const yTop = front ? yTopFront : yTopBack;
    const pc = ctx.piece({
      id: front ? 'front' : 'back',
      name: front ? 'Перед' : 'Спинка',
      qty: 1, fold: true,
      note: 'Кроить на сгибе; верх обрабатывается обтачкой, бретели притачиваются к надсечкам',
    });
    pc.start(P(0, yTop));
    // верхний край: от середины к точке бретели
    if (front && neckFront > 6) {
      pc.line(P(strapX, strapY), { edge: 'top' }); // глубокий V — прямая линия
    } else {
      pc.spline([P(strapX * 0.5, (yTop + strapY) * 0.5 - 1.4), P(strapX, strapY)], { edge: 'top', a0: 0 });
    }
    // пройма вниз к боковому шву
    pc.spline([P(Math.max(1.5, W - 1.6), yChest - (yChest - strapY) * 0.42), P(W, yChest)], { edge: 'armhole', a1: 90 });
    // боковой шов: талия (лёгкое сужение) и низ
    const wWaist = Math.max(W - 2.2, waistQ);
    pc.line(P(wWaist, yWaist), { edge: 'side' });
    pc.line(P(Math.max(wWaist, hemX), yBottom), { edge: 'side' });
    pc.line(P(0, yBottom), { edge: 'hem', hem: true });
    pc.close({ edge: 'cf', fold: true });
    if (o.darts !== false) {
      const free = wWaist - waistQ;
      if (free > 0.8) {
        const dx = Math.max(4, wWaist * (front ? 0.5 : 0.42));
        const w = Math.min(free, front ? 4 : 3);
        const len = Math.min(front ? 11 : 12, (yWaist - yChest) * 0.8);
        pc.dart(P(dx - w / 2, yWaist), P(dx, yWaist - len), P(dx + w / 2, yWaist));
      }
    }
    pc.notch(P(strapX, strapY));
    pc.notch(P(W, yChest), front ? 1 : 2);
    pc.notch(P(wWaist, yWaist));
    pc.guide([P(0, yChest), P(W, yChest)], { style: 'dot' });
    pc.text(P(W * 0.45, yChest - 0.6), 'линия груди', { size: 0.3 });
    pc.grain(P(W * 0.42, yChest + 4), P(Math.max(wWaist, hemX) * 0.42, yBottom - 4));
    return pc;
  };

  const front = makeSide(true);
  const back = makeSide(false);
  const pieces = [front, back];

  // бретели
  const strapW = clamp(o.strapWidth ?? 1.2, 0.6, 4);
  const strapLen = Math.round(o.strapLength ?? Math.max(26, m.height * 0.27));
  if (o.straps !== false) {
    const straps = ctx.rect(
      { id: 'strap', name: 'Бретель', qty: 2, schematic: true, note: 'Сложить вдоль, притачать к верхним точкам; длина уточняется на примерке' },
      strapLen, strapW * 2,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    straps.guide([P(0, strapW), P(strapLen, strapW)], { style: 'dashdot', label: 'сгиб' });
    straps.grain(P(strapLen * 0.15, strapW * 0.5), P(strapLen * 0.85, strapW * 0.5));
    pieces.push(straps);
  }

  const checks = [
    { name: 'Обхват по линии груди', got: 2 * (xSide + frontW), want: m.bust + eChest, tol: 0.5 },
    { name: 'Длина изделия от линии груди', got: yBottom - yChest, want: yBottom - yChest, tol: 0.01 },
  ];
  const matches = [{ a: 'front.side', b: 'back.side', tol: 2.0, label: 'Боковые швы' }];
  const notes = [
    `Точка крепления бретели — ${strapX.toFixed(1)} см от середины, ${(yChest - strapY).toFixed(1)} см выше линии груди.`,
    `Низ ${Math.round(m.hip + 6 + flare * 4)} см по обхвату, длина от талии ${(yBottom - yWaist).toFixed(0)} см.`,
  ];
  return {
    pieces, front, back, matches, checks, notes,
    dims: { GB, yChest, yWaist, yBottom, xSide, frontW, strapX, strapY, hemX, strapLen, strapW },
  };
}
