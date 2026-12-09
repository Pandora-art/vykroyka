// W3: втачной рукав — копия блока sleeve.js с возможностью задать своё название и примечание к детали.
//
// Ключевая идея: высота оката не задаётся «на глаз», а подбирается так, чтобы длина линии оката
// была ровно равна сумме пройм плюс посадка (2–4 см на тканой ткани, меньше на трикотаже).
// Тогда рукав садится в пройму без перекоса.
//
// Главные функции:
//   setInSleeve(ctx, o) → Piece   (деталь «Рукав», кроить 2 зеркально)
//     o: { armBack, armFront, upperArm, wrist, length, fabricKind ('woven'|'stretch'|'knit'),
//          hemStyle ('plain'|'cuff'|'gather'), capEase, widthEase }

import { P, clamp, dist } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { polyLength } from '../core/poly.js';

/** Прибавка к ширине рукава на уровне подмышки (см). */
const WIDTH_EASE = { woven: 6, stretch: 4, knit: 2 };
/** Посадка оката (см) — насколько окат длиннее проймы. */
const CAP_EASE = { woven: 2.6, stretch: 2.0, knit: 0.8 };

/**
 * Линия оката при заданной высоте: от левой подмышки, через верх, к правой.
 * Возвращает полилинию и её длину.
 */
function capCurve(capW, capH) {
  const top = P(0, 0);
  const left = P(-capW / 2, capH);
  const right = P(capW / 2, capH);
  // спинка (левая половина) — чуть менее глубокая, перед — глубже
  const leftHalf = spline([P(-capW / 4 - 0.4, capH * 0.42), P(-capW * 0.12, capH * 0.1), top], { a1: 0 });
  const rightHalf = spline([P(capW * 0.12, capH * 0.1), P(capW / 4 + 0.8, capH * 0.44), right], { a0: 0 });
  const arcFromLeft = [left, ...leftHalf.slice(1), ...rightHalf.slice(1)];
  return { pts: arcFromLeft, len: polyLength(arcFromLeft), top, left, right };
}

/**
 * Втачной рукав.
 */
export function setInSleeve(ctx, o) {
  const kind = o.fabricKind || 'woven';
  const armBack = o.armBack;
  const armFront = o.armFront;
  // у короткого рукава окат делают с меньшей посадкой — иначе его не «посадить» в неглубокую пройму
  const sleeveLenForEase = Math.max(12, (o.length ?? 58) - 2);
  const easeBase = o.capEase ?? CAP_EASE[kind] ?? 2.5;
  const capEase = sleeveLenForEase < 25 ? easeBase * 0.45 : sleeveLenForEase < 40 ? easeBase * 0.8 : easeBase;
  const targetCap = armBack + armFront + capEase;
  const capW = (o.upperArm ?? 30) + (o.widthEase ?? WIDTH_EASE[kind] ?? 6);

  // Длина оката РАСТЁТ с высотой оката (при постоянной ширине), поэтому высоту ищем бисекцией в допустимом
  // диапазоне; если при максимальной высоте окат короче нужного — расширяем рукав, если длиннее — сужаем.
  const sleeveLenCalc = Math.max(12, (o.length ?? 58) - 2); // от верха оката до низа
  const capLimit = (w) => Math.max(6, Math.min(w * 0.55, 24, sleeveLenCalc - 4));
  let width = capW > 0 ? capW : 30;
  let capH = 12;
  let cap = capCurve(width, capH);
  for (let attempt = 0; attempt < 18; attempt++) {
    const hiLim = capLimit(width);
    let lo = 2.5, hi = hiLim;
    let best = { capH: lo, ...capCurve(width, lo) };
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      const c = capCurve(width, mid);
      if (c.len < targetCap) lo = mid;
      else hi = mid;
      best = { capH: mid, ...c };
    }
    capH = clamp(best.capH, 2.5, hiLim);
    cap = capCurve(width, capH);
    const diff = cap.len - targetCap;
    if (Math.abs(diff) <= 0.4) break;
    // не хватает длины при предельной высоте — расширяем; слишком длинно — сужаем
    if (diff > 0) width = Math.max(16, width - 1.2);
    else width += 1.2;
  }
  const capWfinal = width;
  const sleeveLen = sleeveLenCalc;
  const hemW = o.hemWidth ?? Math.max(capWfinal * 0.45, (o.wrist ?? 16) + (kind === 'knit' ? 2 : 6));
  const elbowY = capH + (sleeveLen - capH) * 0.55;

  const pc = ctx.piece({ id: o.id || 'sleeve', name: o.name || 'Рукав', qty: 2, mirror: true, note: o.note });
  const left = cap.left;
  const right = cap.right;
  const hemL = P(-hemW / 2, sleeveLen);
  const hemR = P(hemW / 2, sleeveLen);
  pc.start(left);
  // окат: левая половина идёт вверх к верху, затем вниз к правой подмышке
  const capPts = cap.pts;
  pc.path(capPts.slice(1), { edge: 'cap' });
  pc.line(hemR, { edge: 'underarm' });
  pc.line(hemL, { edge: 'hem', hem: true });
  pc.close({ edge: 'underarm' });

  // надсечки: верх оката, перед (1) и спинка (2) — на уровне подмышек, ровно на контуре.
  // Надсечку на середине бокового шва не ставим: шов сужается книзу, и точка на уровне
  // подмышки оказывается вне контура (лишняя надсечка на превью).
  pc.notch(cap.top);
  pc.notch(left, 2);
  pc.notch(right, 1);
  pc.grain(P(0, capH + 3), P(0, sleeveLen - 4));
  pc.text(P(0, capH + 2.4), 'верх оката', { size: 0.28 });
  return { pc, capH, capW: capWfinal, capLen: cap.len, targetCap, hemW, sleeveLen };
}
