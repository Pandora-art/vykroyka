// Рукава группы M1: втачной (с локтевой вытачкой и разрезом у манжеты), спущенное плечо,
// двухшовный (верхняя и нижняя половинки) — для пиджака и пальто.
//
// Общая идея: окат строится так, чтобы его длина ровно равнялась сумме пройм плюс посадка,
// поэтому рукав садится в пройму без перекоса. Ось Y вниз, x = 0 — середина рукава.

import { P, clamp, dist, rotate, angleOf } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { polyLength, pointAtLen, splitAtLen, reversePts, chordsAtY } from '../core/poly.js';

const WIDTH_EASE = { woven: 6, stretch: 4, knit: 2 };
const CAP_EASE = { woven: 2.6, stretch: 2.0, knit: 0.8 };

/** Линия оката при заданной ширине и высоте: от левой подмышки через верх к правой. */
function capCurve(capW, capH, peak = 0) {
  const top = P(0, -peak);
  const left = P(-capW / 2, capH);
  const right = P(capW / 2, capH);
  const leftHalf = spline([P(-capW / 4 - 0.4, capH * 0.42), P(-capW * 0.12, capH * 0.1 - peak), top], { a1: 0 });
  const rightHalf = spline([P(capW * 0.12, capH * 0.1 - peak), P(capW / 4 + 0.8, capH * 0.44), right], { a0: 0 });
  const pts = [left, ...leftHalf.slice(1), ...rightHalf.slice(1)];
  return { pts, len: polyLength(pts), top, left, right };
}

/**
 * Втачной рукав.
 * o: { armBack, armFront, upperArm, wrist, length, fabricKind, widthEase, capEase,
 *      hemWidth, hemStyle ('plain'|'cuff'|'vent'), elbowDart, vent, id, name }
 * → { pc, capH, capW, capLen, targetCap, hemW, sleeveLen, hemPts }
 */
export function m1SetInSleeve(ctx, o) {
  const kind = o.fabricKind || 'woven';
  const armBack = o.armBack;
  const armFront = o.armFront;
  const sleeveLenForEase = Math.max(12, (o.length ?? 58) - 2);
  const easeBase = o.capEase ?? CAP_EASE[kind] ?? 2.5;
  const capEase = sleeveLenForEase < 25 ? easeBase * 0.45 : sleeveLenForEase < 40 ? easeBase * 0.8 : easeBase;
  const targetCap = armBack + armFront + capEase;
  const capW = (o.upperArm ?? 30) + (o.widthEase ?? WIDTH_EASE[kind] ?? 6);
  const sleeveLen = sleeveLenForEase;
  const capLimit = (w) => Math.max(6, Math.min(w * 0.55, 24, sleeveLen - 4));

  let width = capW;
  let capH = 12;
  let cap = capCurve(width, capH);
  for (let attempt = 0; attempt < 18; attempt++) {
    const hiLim = capLimit(width);
    let lo = 2.5;
    let hi = hiLim;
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
    if (diff > 0) width = Math.max(16, width - 1.2);
    else width += 1.2;
  }

  const capWfinal = width;
  const hemW = o.hemWidth ?? (o.vent
    ? Math.max(capWfinal * 0.62, (o.wrist ?? 16) + 10) // низ с разрезом шире, чтобы рука свободно проходила
    : Math.max(capWfinal * 0.45, (o.wrist ?? 16) + (kind === 'knit' ? 2 : 6)));
  const elbowY = capH + (sleeveLen - capH) * 0.55;
  const elbowW = capWfinal * (o.elbowFull ? 0.86 : 1);

  const pc = ctx.piece({ id: o.id || 'sleeve', name: o.name || 'Рукав', qty: 2, mirror: true });
  const left = cap.left;
  const right = cap.right;
  const hemL = P(-hemW / 2, sleeveLen);
  const hemR = P(hemW / 2, sleeveLen);
  pc.start(left);
  pc.path(cap.pts.slice(1), { edge: 'cap' });
  if (o.elbowFull) {
    // рукав с локтевым изгибом: линия локтя чуть шире, к низу сужение — как у пиджака
    const rSide = spline([right, P(elbowW / 2, elbowY), hemR], { a0: 92, a1: 264 });
    pc.path(rSide.slice(1), { edge: 'underarm' });
    pc.line(hemL, { edge: 'hem', hem: !o.vent });
    pc.path(rSide.map((p) => P(-p.x, p.y)).reverse().slice(1), { edge: 'underarm' });
  } else {
    pc.line(hemR, { edge: 'underarm' });
    pc.line(hemL, { edge: 'hem', hem: !o.vent });
    pc.line(left, { edge: 'underarm' });
  }
  pc.close();

  pc.notch(cap.top);
  pc.notch(left, 2);
  pc.notch(right, 1);
  // надсечку на середине бокового шва не ставим: у рукава с локтевым изгибом шов —
  // кривая, и середина хорды оказывается вне контура (лишняя надсечка на превью)

  if (o.elbowDart) {
    // Локтевая вытачка: раствор на линии локтя. Точки раствора берём на самом боковом срезе
    // (ширина рукава к локтю уже сужается), иначе они оказываются вне детали.
    const out = pc.outline();
    const seamX = (y) => {
      const c = chordsAtY(out, y);
      return c.length ? c[c.length - 1][1] : elbowW / 2;
    };
    const a = P(seamX(elbowY - 3.2) - 0.1, elbowY - 3.2);
    const b = P(seamX(elbowY + 3.2) - 0.1, elbowY + 3.2);
    const apex = P(Math.min(a.x, b.x) - 6.5, elbowY + 0.4);
    pc.dart(a, apex, b);
    pc.notch(a, 2);
    pc.notch(b, 2);
  }
  if (o.vent) {
    const vLen = o.ventLength ?? 9;
    const yv = sleeveLen - vLen;
    const chord = chordsAtY(pc.outline(), yv);
    const xv = chord.length ? chord[chord.length - 1][1] : hemR.x - 0.6;
    pc.guide([P(xv, sleeveLen - vLen), P(xv, sleeveLen)], { style: 'solid', label: 'разрез' });
    pc.notch(P(xv, sleeveLen - vLen), 1);
  }

  pc.grain(P(0, capH + 3), P(0, sleeveLen - 4));
  pc.text(P(0, capH + 2.4), 'верх оката', { size: 0.28 });
  return { pc, capH, capW: capWfinal, capLen: cap.len, targetCap, hemW, sleeveLen, hemPts: [hemL, hemR] };
}

/**
 * Рукав со спущенным плечом: верхний срез повторяет линию проймы, ниже рукав расширяется
 * до обхвата плеча и сужается к низу. Крой как в трикотаже.
 * o: { armLen (длина проймы спинки + переда), upperArm, wrist, length, hemWidth, capH, bicepEase }
 */
export function m1DropSleeve(ctx, o) {
  const target = o.armLen - (o.capEase ?? 0);
  const capH0 = clamp(o.capH ?? 0.24 * target, 3.5, 9);
  // полуширина оката подбирается так, чтобы его длина совпала с проймой
  const dropCap = (w, h) => {
    const pk = h * 0.35;
    const pts = spline([P(-w / 2, h), P(-w * 0.3, h * 0.5 - pk * 0.5), P(0, -pk), P(w * 0.3, h * 0.5 - pk * 0.5), P(w / 2, h)], { a0: 292, a1: 68 });
    return { pts, len: polyLength(pts), top: P(0, -pk), left: P(-w / 2, h), right: P(w / 2, h) };
  };
  const capLenOf = (w) => dropCap(w, capH0).len;
  let lo = 8;
  let hi = Math.max(o.upperArm ?? 30, 12) + 26;
  let w = hi;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (capLenOf(mid) < target) lo = mid;
    else hi = mid;
    w = mid;
  }
  const cap = dropCap(w, capH0);
  const len = o.length ?? 58;
  const bicepY = Math.min(len * 0.45, capH0 + clamp(0.28 * len, 8, 16));
  const bicepW = Math.max(w - 1, (o.upperArm ?? 30) + (o.bicepEase ?? 9));
  const hemW = o.hemWidth ?? Math.max(bicepW * 0.55, (o.wrist ?? 16) + 4);

  const pc = ctx.piece({ id: o.id || 'sleeve', name: o.name || 'Рукав со спущенным плечом', qty: 2, mirror: true });
  pc.start(cap.left);
  pc.path(cap.pts.slice(1), { edge: 'cap' });
  const tB = (bicepY - cap.right.y) / Math.max(1, len - cap.right.y);
  const rSide = spline([cap.right, P(cap.right.x + (hemW / 2 - cap.right.x) * tB + 0.7, bicepY), P(hemW / 2, len)], { a0: 84, a1: 100 });
  pc.path(rSide.slice(1), { edge: 'underarm' });
  pc.line(P(-hemW / 2, len), { edge: 'hem', hem: true });
  pc.path(rSide.map((p) => P(-p.x, p.y)).reverse().slice(1), { edge: 'underarm' });
  pc.close();
  pc.notch(cap.top);
  pc.notch(cap.left, 2);
  pc.notch(cap.right, 1);
  pc.notch(rSide[Math.floor(rSide.length / 2)]);
  pc.grain(P(0, capH0 + 4), P(0, len - 4));
  return { pc, capH: capH0, capW: w, capLen: cap.len, targetCap: target, hemW, sleeveLen: len, bicepY, bicepW };
}


/**
 * Двухшовный рукав (пиджак, пальто): верхняя половинка с окатом и нижняя (подмышечная) половинка.
 * Швы (передний и локтевой) у половинок одинаковой длины: нижняя половинка — это верхняя, суженная на
 * k = kF + kB по ширине, поэтому линии швов сдвинуты на постоянную величину.
 * Окат делится на верхнюю дугу (на верхней половинке) и подмышечную (на нижней); их сумма = пройма + посадка.
 * Слева — спинка (2 надсечки), справа — перед (1 надсечка), как у втачного рукава.
 * o: { armBack, armFront, upperArm, wrist, length, widthEase, capEase, hemWidth, kF, kB }
 */
export function m1TwoSeamSleeve(ctx, o) {
  const target = o.armBack + o.armFront + (o.capEase ?? 2.2);
  const W = (o.upperArm ?? 34) + (o.widthEase ?? 7); // обхват рукава на линии локтевого сгиба-выше
  const sleeveLen = Math.max(26, (o.length ?? 62));
  const kF = o.kF ?? 3.2; // сужение нижней половинки со стороны переда
  const kB = o.kB ?? 3.8; // со стороны спинки
  const k = kF + kB;
  const topW = (W + k) / 2; // ширина верхней половинки на уровне подмышки
  // подмышечная дуга: слегка вогнута (глубина 2,4 см)
  const dip = 2.4;
  const underCapAt = (c, d) => spline(
    [P(c / 2, 0), P(c * 0.2, d * 0.78), P(-c * 0.2, d * 0.78), P(-c / 2, 0)],
    { a0: 110, a1: 250 },
  );
  // хорда верхней дуги не может быть длиннее самой дуги: подгоняем, чтобы купол имел высоту не меньше ~4 см
  let chordU = clamp(topW, 14, 30);
  let chordN = Math.max(8, chordU - k);
  let underCap = underCapAt(chordN, dip);
  let underLen = polyLength(underCap);
  for (let it = 0; it < 12 && target - underLen < chordU * 1.07; it++) {
    chordU = Math.max(12, chordU - 1);
    chordN = Math.max(6, chordU - k);
    underCap = underCapAt(chordN, dip);
    underLen = polyLength(underCap);
  }
  const upperTarget = target - underLen;

  // верхняя дуга (купол): высоту подбираем под длину
  const upperCapAt = (h) => spline(
    [P(-chordU / 2, h), P(-chordU * 0.3, h * 0.42), P(0, 0), P(chordU * 0.3, h * 0.4), P(chordU / 2, h)],
    { a0: 285, a1: 75 },
  );
  let lo = 2;
  let hi = sleeveLen * 0.6;
  for (let i = 0; i < 44; i++) {
    const mid = (lo + hi) / 2;
    if (polyLength(upperCapAt(mid)) < upperTarget) lo = mid;
    else hi = mid;
  }
  const capH = (lo + hi) / 2;
  const upperCap = upperCapAt(capH);

  const hemW = o.hemWidth ?? Math.max(W * 0.5, (o.wrist ?? 17) + 8);
  const hemU = Math.max(k + 6, (hemW + k) / 2); // ширина верхней половинки по низу
  const midY = capH + (sleeveLen - capH) * 0.4;
  const midBulge = 0.8;

  // линии швов верхней половинки (левая — локтевой, правая — передний)
  const seamBack = spline([P(-chordU / 2, capH), P(-(chordU + hemU) / 4 - midBulge, midY), P(-hemU / 2, sleeveLen)], { a0: 92, a1: 92 });
  const seamFront = seamBack.map((p) => P(-p.x, p.y)); // зеркально — для верхней половинки

  const upper = ctx.piece({ id: 'sleeve-upper', name: 'Рукав, верхняя половинка', qty: 2, mirror: true });
  upper.start(P(-chordU / 2, capH));
  upper.path(upperCap.slice(1), { edge: 'cap' });
  upper.path(seamFront.slice(1), { edge: 'front-seam' });
  upper.line(P(-hemU / 2, sleeveLen), { edge: 'hem', hem: true });
  upper.path(seamBack.slice().reverse().slice(1), { edge: 'back-seam' });
  upper.close();
  upper.notch(P(0, 0));
  upper.notch(P(-chordU / 2, capH), 2);
  upper.notch(P(chordU / 2, capH), 1);
  upper.notch(P(seamFront[Math.floor(seamFront.length * 0.6)].x, seamFront[Math.floor(seamFront.length * 0.6)].y));
  upper.grain(P(0, capH + 6), P(0, sleeveLen - 5));
  upper.text(P(0, capH + 3.2), 'верх оката', { size: 0.28 });

  // нижняя половинка: швы — те же линии, сдвинутые внутрь на kB (слева) и kF (справа)
  const underBack = seamBack.map((p) => P(p.x + kB, p.y)); // левый шов
  const underFront = seamFront.map((p) => P(p.x - kF, p.y)); // правый шов
  const under = ctx.piece({ id: 'sleeve-under', name: 'Рукав, нижняя половинка', qty: 2, mirror: true });
  // подмышечная дуга строится в системе, где её концы лежат на линии capH между швами
  const uL = underBack[0];
  const uR = underFront[0];
  const cx = (uL.x + uR.x) / 2;
  const arc = underCapAt(uR.x - uL.x, dip).map((p) => P(p.x + cx, p.y + capH));
  under.start(arc[0]);
  under.path(arc.slice(1), { edge: 'cap' });
  under.path(underBack.slice(1), { edge: 'back-seam' });
  under.line(underFront[underFront.length - 1], { edge: 'hem', hem: true });
  under.path(underFront.slice().reverse().slice(1), { edge: 'front-seam' });
  under.close();
  under.notch(P(uL.x, capH), 2);
  under.notch(P(uR.x, capH), 1);
  under.grain(P(cx, capH + 8), P(cx, sleeveLen - 5));

  return {
    upper,
    under,
    capH,
    capW: W,
    capLen: polyLength(upperCap) + underLen,
    targetCap: target,
    hemW,
    sleeveLen,
    matches: [
      { a: 'sleeve-upper.front-seam', b: 'sleeve-under.front-seam', tol: 0.3, label: 'Передний шов рукава' },
      { a: 'sleeve-upper.back-seam', b: 'sleeve-under.back-seam', tol: 0.3, label: 'Локтевой шов рукава' },
    ],
  };
}
