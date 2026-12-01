// Женский лифчик-топик (бралетт) без пушапа: мягкая чашка, пояс-резинка, бретели, застёжка на кнопках спереди.
//
// Построение (сантиметры, ось Y вниз; x = 0 — середина переда):
//  1. Нижний обхват (под грудью) задаёт ширину деталей: передняя половинка = ОПГ/4, спинка = ОПГ/4.
//  2. Чашка: от линии под грудью вверх на высоту, зависящую от разницы «грудь − под грудью»
//     (чем больше разница, тем глубже чашка). Верхний край — от середины переда к точке бретели.
//  3. Внешний край чашки («пройма») идёт от бретели вниз-наружу к боковому шву.
//  4. Пояс: полоса высотой 4–6 см под чашкой, по ней идёт боковой шов со спинкой.
//  5. Застёжка: левая полочка длиннее на величину нахлёста, кнопки ставятся по разметке.
//  6. Бретели — полосы, длина регулируется по фигуре.
//
//   bralette(ctx, o) → { pieces, checks, matches, notes }
//     o: { underbust, bust, bustSpan, overlap (нахлёст, см), bandHeight, cupHeight, straps (bool), elasticBand (bool) }

import { P, clamp, dist } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';

export function bralette(ctx, o = {}) {
  const { m } = ctx;
  const U = o.underbust ?? m.underbust ?? m.bust * 0.86;
  const B = o.bust ?? m.bust;
  const span = o.bustSpan ?? m.bustSpan ?? B * 0.2;
  const stretch = clamp(o.stretch ?? 0.92, 0.8, 1);
  const Ue = U * stretch; // обхват изделия по подгрудью

  const bandH = o.bandHeight ?? 5.5;
  const cupH = clamp(o.cupHeight ?? (B - U) / 2 + 5.5, 6, 16);
  const overlap = o.overlap ?? 2.5; // нахлёст под кнопки
  const xSide = Ue / 4; // от середины переда до бокового шва
  const xStrap = clamp(span / 2 + 2, 7, xSide * 0.75); // точка бретели
  const yStrap = 2.5; // насколько точка бретели ниже верха середины

  const totalH = cupH + bandH;

  /** Полочка: одинаковая деталь для левой и правой стороны (кроится в зеркальном отражении). */
  const makeFront = () => {
    const pc = ctx.piece({
      id: 'front',
      name: 'Полочка (чашка + пояс)',
      qty: 2,
      mirror: true,
      note: 'Кроить 2 детали зеркально',
    });
    pc.start(P(0, 0));
    // верхний край чашки: от середины к точке бретели (мягкая дуга)
    pc.spline([P(xStrap * 0.55, 0.5), P(xStrap, yStrap)], { edge: 'neck', a0: 0 });
    // внешний край чашки вниз к боковому шву
    pc.spline([P(xSide - 1.2, cupH * 0.55), P(xSide, cupH)], { edge: 'cupSide', a1: 90 });
    // пояс по боку
    pc.line(P(xSide, totalH), { edge: 'side' });
    // нижний край
    pc.line(P(0, totalH), { edge: 'bottom' });
    // середина переда
    pc.close({ edge: 'cf' });
    // вытачка на чашку (мягкая, для объёма — не пушап)
    if (o.dart !== false) {
      const dx = clamp(span / 2 - 1, 4, xSide - 3);
      pc.dart(P(dx - 1.2, cupH + 0.2), P(dx, cupH * 0.45), P(dx + 1.2, cupH + 0.2));
    }
    pc.notch(P(0, cupH));
    pc.grain(P(xSide * 0.4, totalH * 0.2), P(xSide * 0.4, totalH * 0.8));
    return pc;
  };

  const front = makeFront();


  // спинка — на сгибе
  const backW = Ue / 4;
  const backTopY = 2.2; // верхний край спинки чуть ниже, у бокового шва
  const backH = backTopY + bandH;
  const back = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true, note: 'Кроить на сгибе' });
  back.start(P(0, 0));
  back.spline([P(backW * 0.5, 1.0), P(backW, backTopY)], { edge: 'top', a0: 0 });
  back.line(P(backW, backH), { edge: 'side' });
  back.line(P(0, backH), { edge: 'bottom' });
  back.close({ edge: 'cb', fold: true });
  back.grain(P(backW * 0.4, 3), P(backW * 0.4, backH - 2));

  const pieces = [front, back];
  const matches = [
    { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые швы' },
  ];
  // полный обхват по низу: перед собран из двух полочек, спинка — деталь на сгибе (кроится в двух экземплярах)
  const girthGot = 2 * (xSide + backW); // перед = 2 полочки, спинка — деталь на сгибе (кроится дважды)
  const checks = [
    { name: 'Обхват под грудью (по низу изделия)', got: girthGot, want: Ue, tol: 3 },
  ];

  // планка с кнопками (притачивается к левой полочке, даёт нахлёст)
  if (overlap > 0) {
    const plackW = overlap * 2 + 1;
    const plack = ctx.rect(
      { id: 'placket', name: 'Планка под кнопки', qty: 1, schematic: true, note: `Нахлёст ${overlap} см, кнопки по разметке` },
      plackW, totalH,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'edge' }, right: { edge: 'sew' } },
    );
    for (let i = 0; i < 3; i++) plack.button(P(overlap + 0.5, totalH * (0.22 + i * 0.28)));
    plack.guide([P(overlap + 0.5, 1.2), P(overlap + 0.5, totalH - 1.2)], { style: 'dash', label: 'линия кнопок' });
    plack.grain(P(overlap + 0.5, 2), P(overlap + 0.5, totalH - 2));
    pieces.push(plack);
    matches.push({ a: 'placket.sew', b: 'front.cf', tol: 1.2, label: 'Планка ↔ середина переда' });
  }

  // бретели
  if (o.straps !== false) {
    const strapLen = o.strapLength ?? Math.round(m.height * 0.24);
    const strapW = o.strapWidth ?? 3;
    const strap = ctx.rect(
      { id: 'strap', name: 'Бретель', qty: 2, schematic: strapLen > 45, note: 'Сложить вдоль, притачать к чашке и спинке' },
      strapLen, strapW * 2,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    strap.guide([P(0, strapW), P(strapLen, strapW)], { style: 'dashdot', label: 'сгиб' });
    strap.grain(P(strapLen * 0.15, 1.2), P(strapLen * 0.85, 1.2));
    pieces.push(strap);
  }

  // пояс-резинка (если низ не подшивается)
  if (o.elasticBand) {
    const bandLen = Math.round(girthGot);
    const band = ctx.rect(
      { id: 'band', name: 'Пояс-резинка', qty: 1, schematic: true, note: `Резинка ${bandLen} см, ширина ${o.elasticWidth ?? 2.5} см` },
      bandLen, (o.elasticWidth ?? 2.5) * 2,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    band.guide([P(0, (o.elasticWidth ?? 2.5)), P(bandLen, (o.elasticWidth ?? 2.5))], { style: 'dashdot', label: 'сгиб' });
    band.grain(P(bandLen * 0.15, 1.2), P(bandLen * 0.85, 1.2));
    pieces.push(band);
    checks.push({ name: 'Длина пояса-резинки = обхват по низу', got: bandLen, want: girthGot, tol: 2 });
  }

  const notes = [
    `Обхват под грудью изделия ${Ue.toFixed(0)} см (мерка ${U.toFixed(0)} см × ${stretch}).`,
    `Высота чашки ${cupH.toFixed(1)} см, пояс ${bandH.toFixed(1)} см.`,
    `Нахлёст под кнопки ${overlap} см — кнопки ставятся на левую полочку, ответные части на правую.`,
  ];
  return { pieces, checks, matches, notes, dims: { U, Ue, cupH, bandH, xSide, xStrap, overlap } };
}
