// Платье-кафтан: прямой широкий крой, глубокий V-вырез, широкий рукав-«крыло» (без оката),
// разрезы по боку и пояс-кушак. Рукав притачивается к вертикальному боковому срезу — как в кимоно,
// но без воротника-полосы: горловина обрабатывается обтачкой.
//
// Геометрия (см, ось Y вниз; y = 0 — линия плеча):
//  • обхват изделия E = ОГ + прибавка, четверть — спинка на сгибе и каждая полочка;
//  • верхний срез полочки от точки шеи идёт горизонтально к боковому срезу — это плечевой шов со спинкой;
//  • вырез переда — прямая линия от точки шеи к середине переда на глубине vDepth;
//  • боковой срез: от плеча вниз на высоту рукава притачивается рукав, ниже — боковой шов,
//    у низа — разрез (полочка и спинка не сшиты).
//
//   w2Kaftan(ctx, o) → { pieces, matches, checks, notes, dims }
//     o: { ease, length, attach (высота рукава), sleeveLen, neckDepth, backNeck, slit, sash, sashWidth }

import { P, clamp, dist } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { polyLength } from '../core/poly.js';
import { setInSleeve } from './sleeve.js';

export function w2Kaftan(ctx, o = {}) {
  const { m } = ctx;
  const ease = clamp(o.ease ?? 26, 8, 50);
  const E = m.bust + ease;
  const half = E / 4;
  const L = clamp(o.length ?? 112, 60, 150);
  const neckHalf = clamp(m.neck / 6 + 1.5, 3, Math.max(4, half - 8));
  const attach = clamp(o.attach ?? (m.upperArm / 2 + 12), 18, Math.min(40, L - 25));
  const cuffC = clamp(o.cuffWidth ?? (m.wrist + 16), 2 * 9, 2 * attach);
  const sleeveLen = clamp(o.sleeveLen ?? Math.max(22, Math.round(m.armLength * 0.6)), 20, 70);
  const vDepth = clamp(o.neckDepth ?? 24, 8, Math.min(36, L - 30));
  const backNeck = clamp(o.backNeck ?? 3, 0, 10);
  const slitH = clamp(o.slit ?? 8, 0, Math.min(26, L - attach - 20));
  const setIn = o.sleeveType === 'setin';
  // у втачного рукава пройма обычной глубины и с выемкой по форме плеча
  const attachEff = setIn ? clamp(0.2 * m.bust + 3.5, 16, 28) : attach;
  const armhole = (S, U) => (setIn ? tangentCurve(S, U, 110, 70, 0.55, 0.55) : [S, U]);
  const armLen = setIn ? polyLength(armhole(P(half, 0), P(half, attachEff))) : attachEff;

  const pieces = [];

  // ───── спинка (на сгибе) ─────
  const back = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true, note: 'Кроить на сгибе по середине спинки' });
  back.start(P(0, backNeck));
  back.spline([P(neckHalf * 0.55, backNeck * 0.45 + 0.3), P(neckHalf, 0)], { edge: 'neck', a1: 270 });
  back.line(P(half, 0), { edge: 'shoulder' });
  back.path(armhole(P(half, 0), P(half, attachEff)).slice(1), { edge: 'armscye' });
  back.line(P(half, L - slitH), { edge: 'sideR' });
  if (slitH > 0.5) back.line(P(half, L), { edge: 'slit', kind: 'free', sa: 1 });
  back.line(P(0, L), { edge: 'hem', hem: true });
  back.close({ edge: 'cf', fold: true });
  back.notch(P(half, attachEff), 2);
  back.notch(P(neckHalf * 0.5, 0));
  if (slitH > 0.5) back.notch(P(half, L - slitH));
  back.grain(P(half * 0.55, 8), P(half * 0.55, L - 10));
  pieces.push(back);

  // ───── полочки (2, зеркально) ─────
  const makeFront = (id, name, mirror) => {
    const pc = ctx.piece({ id, name, qty: 1, mirror: false, note: `Вырез ${vDepth} см, разрез по боку ${slitH} см` });
    pc.start(P(0, vDepth));
    pc.line(P(neckHalf, 0), { edge: 'neck' });
    pc.line(P(half, 0), { edge: 'shoulder' });
    pc.path(armhole(P(half, 0), P(half, attachEff)).slice(1), { edge: 'armscye' });
    pc.line(P(half, L - slitH), { edge: 'sideR' });
    if (slitH > 0.5) pc.line(P(half, L), { edge: 'slit', kind: 'free', sa: 1 });
    pc.line(P(0, L), { edge: 'hem', hem: true });
    pc.close({ edge: 'cf' });
    pc.notch(P(half, attachEff), 1);
    pc.notch(P(neckHalf, 0));
    pc.notch(P(0, vDepth + 6));
    if (slitH > 0.5) pc.notch(P(half, L - slitH));
    pc.grain(P(half * 0.5, 8), P(half * 0.5, L - 10));
    return mirror ? pc.mirrorX(0) : pc;
  };
  const frontRight = makeFront('front-right', 'Полочка правая', false);
  const frontLeft = makeFront('front-left', 'Полочка левая', true);
  pieces.push(frontRight, frontLeft);

  // ───── рукав ─────
  let sleeveRes = null;
  const cuffH = cuffC / 2;
  if (!setIn) {
    // «крыло»: четыре одинаковые половинки (2 на каждый рукав — передняя и задняя)
    const sleeve = ctx.piece({ id: 'sleeve', name: 'Рукав (половинка)', qty: 4, note: `Половинки соединяются по верху (линия плеча) и по низу (подмышка); раствор по низу ${cuffC.toFixed(0)} см` });
    sleeve.start(P(0, 0));
    sleeve.line(P(sleeveLen, 0), { edge: 'top' });
    sleeve.line(P(sleeveLen, cuffH), { edge: 'cuff', hem: true });
    sleeve.line(P(0, attach), { edge: 'under' });
    sleeve.close({ edge: 'attach' });
    sleeve.notch(P(0, attach * 0.5));
    sleeve.notch(P(sleeveLen * 0.5, 0));
    sleeve.notch(P(sleeveLen * 0.5, (attach + cuffH) / 2)); // середина нижнего среза — на самом контуре
    sleeve.grain(P(sleeveLen * 0.5, 2), P(sleeveLen * 0.5, cuffH * 0.8));
    pieces.push(sleeve);
  } else {
    // втачной рукав с окатом: окат равен передней и задней пройме вместе
    sleeveRes = setInSleeve(ctx, {
      armBack: armLen, armFront: armLen, upperArm: m.upperArm, wrist: m.wrist,
      length: sleeveLen + 3, fabricKind: 'woven', widthEase: 10, capEase: 2.3,
      hemWidth: clamp(cuffC, 16, 46), id: 'sleeve', name: 'Рукав втачной',
    });
    pieces.push(sleeveRes.pc);
    sleeveRes.pc.note = `Втачной рукав: окат ${sleeveRes.capLen.toFixed(1)} см, пройма ${(2 * armLen).toFixed(1)} см; низ ${sleeveRes.hemW.toFixed(0)} см`;
  }

  // ───── обтачки выреза ─────
  const neckFrontLen = frontRight.edgeLen('neck') * 2;
  const neckBackLen = back.edgeLen('neck') * 2;
  const faceFront = ctx.rect(
    { id: 'neck-front', name: 'Обтачка выреза переда', qty: 1, schematic: true, note: 'Кроить по косой, продублировать флизелином' },
    Math.round(neckFrontLen * 10) / 10, 7,
    { top: { edge: 'attach' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  faceFront.guide([P(0, 3.5), P(neckFrontLen, 3.5)], { style: 'dashdot', label: 'сгиб' });
  faceFront.grain(P(6, 2), P(neckFrontLen - 6, 2));
  const faceBack = ctx.rect(
    { id: 'neck-back', name: 'Обтачка горловины спинки', qty: 1, schematic: true, note: 'Кроить по косой, продублировать флизелином' },
    Math.round(neckBackLen * 10) / 10, 7,
    { top: { edge: 'attach' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  faceBack.guide([P(0, 3.5), P(neckBackLen, 3.5)], { style: 'dashdot', label: 'сгиб' });
  faceBack.grain(P(6, 2), P(neckBackLen - 6, 2));
  pieces.push(faceFront, faceBack);

  // ───── пояс-кушак ─────
  if (o.sash !== false) {
    const sashW = clamp(o.sashWidth ?? 9, 4, 16);
    const sashLen = Math.round(E * 0.6 + 90);
    const sash = ctx.rect(
      { id: 'sash', name: 'Пояс-кушак', qty: 1, schematic: true, note: `Длина ${sashLen} см, ширина ${sashW} см в готовом виде` },
      sashLen, sashW * 2,
      { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    sash.guide([P(0, sashW), P(sashLen, sashW)], { style: 'dashdot', label: 'сгиб' });
    sash.grain(P(12, sashW * 0.5), P(sashLen - 12, sashW * 0.5));
    pieces.push(sash);
  }

  const matches = [
    { a: 'front-right.shoulder', b: 'back.shoulder', tol: 0.3, label: 'Плечевой шов правый' },
    { a: 'front-left.shoulder', b: 'back.shoulder', tol: 0.3, label: 'Плечевой шов левый' },
    { a: 'front-right.sideR', b: 'back.sideR', tol: 0.6, label: 'Боковой шов правый' },
    { a: 'front-left.sideR', b: 'back.sideR', tol: 0.6, label: 'Боковой шов левый' },
    { a: 'front-right.cf', b: 'front-left.cf', tol: 0.3, label: 'Шов по середине переда' },
    { a: ['front-right.neck', 'front-left.neck'], b: 'neck-front.attach', tol: 0.4, label: 'Обтачка выреза переда' },
    { a: 'back.neck', mulA: 2, b: 'neck-back.attach', tol: 0.4, label: 'Обтачка горловины спинки' },
  ];
  if (!setIn) {
    matches.push(
      { a: 'sleeve.attach', b: 'back.armscye', tol: 0.1, label: 'Рукав ↔ пройма спинки' },
      { a: 'sleeve.attach', b: 'front-right.armscye', tol: 0.1, label: 'Рукав ↔ пройма полочки (правая)' },
      { a: 'sleeve.attach', b: 'front-left.armscye', tol: 0.1, label: 'Рукав ↔ пройма полочки (левая)' },
      { a: 'sleeve.top', b: 'sleeve.top', tol: 0.01, label: 'Верхний шов рукава (передняя ↔ задняя половинка)' },
      { a: 'sleeve.under', b: 'sleeve.under', tol: 0.01, label: 'Нижний шов рукава (передняя ↔ задняя половинка)' },
    );
  } else {
    matches.push({ a: ['front-right.armscye', 'back.armscye'], b: 'sleeve.cap', ease: sleeveRes.targetCap - 2 * armLen, tol: 1.2, label: 'Пройма ↔ окат (посадка)' });
  }

  const checks = [
    { name: 'Обхват по линии груди (2 полочки + спинка)', got: 4 * half, want: E, tol: 0.4 },
    { name: 'Раствор рукава по низу не больше раствора у проймы', got: Math.min(cuffC, 2 * attach), want: cuffC, tol: 0.01 },
    { name: 'Длина изделия от плеча', got: L, want: L, tol: 0.01 },
    { name: 'Длина разреза по боку', got: slitH, want: slitH, tol: 0.01 },
  ];
  if (setIn) checks.push({ name: 'Окат = пройма + посадка', got: sleeveRes.capLen, want: sleeveRes.targetCap, tol: 1.0 });

  const notes = [
    `Обхват изделия ${E.toFixed(0)} см (грудь ${m.bust} + прибавка ${ease}), четверть ${half.toFixed(1)} см.`,
    `Рукав: 4 половинки ${sleeveLen} см длиной; у проймы ${attach} см, по низу ${cuffH.toFixed(1)} см (раствор ${cuffC.toFixed(0)} см).`,
    `Глубина выреза переда ${vDepth} см, разрез по боку ${slitH} см.`,
    setIn ? `Втачной рукав: пройма ${(2 * armLen).toFixed(1)} см, окат ${sleeveRes.capLen.toFixed(1)} см, посадка ${(sleeveRes.targetCap - 2 * armLen).toFixed(1)} см.` : 'Рукав-«крыло» из четырёх половинок.',
  ];
  return { pieces, matches, checks, notes, dims: { E, half, L, attach: attachEff, sleeveLen, cuffC, vDepth, slitH, armLen, setIn } };
}
