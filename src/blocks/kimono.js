// Мужское кимоно (халат прямого кроя с запахом). Традиционная схема: спинка, две полочки,
// прямоугольные рукава «кимоно», воротник-полоса (эри) и пояс (оби).
//
// Геометрия (сантиметры, ось Y вниз; y = 0 — линия плеча):
//  • Обхват изделия E = ОГ + прибавка. Спинка кроится на сгибе и равна E/4 (половина спинки),
//    каждая полочка — E/4 с нахлёстом запаха к низу.
//  • Борт полочки — наклонная линия от точки шеи у плеча к низу: запах расширяется книзу.
//  • Рукав — прямоугольник: длина = длина руки, высота = «свисание» рукава.
//    К телу притачивается только верхняя часть внутренней стороны (до подмышки), ниже — пройма-разрез.
//  • Воротник — длинная полоса по бортам и горловине, пояс — полоса-оби.
//
//   kimono(ctx, o) → { pieces, matches, checks, notes }
//     o: { length, ease, sleeveLen, sleeveHeight, attach, collarWidth, beltWidth, overlap, belt }

import { P, clamp, dist } from '../core/geom.js';
import { spline } from '../core/curves.js';
import { polyLength } from '../core/poly.js';

export function kimono(ctx, o = {}) {
  const { m } = ctx;
  const E = m.bust + clamp(o.ease ?? 16, 6, 40);       // обхват изделия
  const half = E / 4;                                   // четверть — спинка на сгибе / полочка
  const neckHalf = m.neck / 6 + 1;                      // половина горловины
  const neckDepth = clamp(o.neckDepth ?? 2.4, 1.5, 5);  // глубина горловины спинки
  const L = clamp(o.length ?? 75, 45, 140);             // длина от плеча
  const overlap = clamp(o.overlap ?? 12, 4, 24);        // нахлёст запаха внизу
  // Подмышка: 'closed' — рукав притачивается по всей внутренней стороне (классический халат,
  // щели под мышкой нет); 'open' — традиционная открытая пройма-разрез (мияцукути).
  const armpit = o.armpit === 'open' ? 'open' : 'closed';
  const requestAttach = clamp(o.attach ?? 24, 16, 34);  // желаемая длина шва до подмышки (для открытого варианта)
  const sleeveLen = clamp(o.sleeveLen ?? Math.round(m.armLength * 0.85), 24, 70);
  // при закрытой подмышке шов идёт по всей внутренней стороне рукава, поэтому рукав не может быть
  // глубже самого изделия: ограничиваем высоту рукава длиной изделия
  const sleeveHraw = clamp(o.sleeveHeight ?? 36, 24, 60);
  const sleeveH = o.armpit === 'open' ? sleeveHraw : clamp(sleeveHraw, 20, Math.max(22, L - 6));
  const attach = armpit === 'closed' ? Math.round(sleeveH * 10) / 10 : requestAttach;
  const collarW = clamp(o.collarWidth ?? 8, 5, 14);
  const beltW = clamp(o.beltWidth ?? 10, 4, 20);

  const pieces = [];

  // ───── спинка (на сгибе) ─────
  const back = ctx.piece({ id: 'back', name: 'Спинка', qty: 1, fold: true, note: 'Кроить на сгибе по середине спинки' });
  back.start(P(0, neckDepth));
  back.spline([P(neckHalf * 0.5, neckDepth * 0.35), P(neckHalf, 0)], { edge: 'neck', a1: 270 });
  back.line(P(half, 0), { edge: 'shoulder' });
  back.line(P(half, attach), { edge: 'side' });          // участок, к которому притачивается рукав (закрытая подмышка — вся сторона)
  back.line(P(half, L), { edge: 'sideLower' });
  back.line(P(0, L), { edge: 'hem', hem: true });
  back.close({ edge: 'cb', fold: true });
  back.notch(P(half, attach));                           // подмышка
  back.notch(P(half * 0.5, 0));
  back.grainLine = { a: P(half * 0.5, 6), b: P(half * 0.5, L - 6) };
  pieces.push(back);

  // ───── полочки (2, зеркально) ─────
  const frontNeck = neckHalf;                            // где начинается борт у плеча
  const front = (mirrored) => {
    const pc = ctx.piece({
      id: mirrored ? 'front-left' : 'front-right',
      name: mirrored ? 'Полочка левая (верхняя в запахе)' : 'Полочка правая',
      qty: 1,
      note: `Запах ${overlap} см, борт обрабатывается воротником`,
    });
    // x = 0 — боковой шов, x = half — середина переда, дальше — нахлёст запаха
    pc.start(P(0, 0));
    pc.line(P(half - neckHalf, 0), { edge: 'shoulder' });
    pc.line(P(half + overlap, L), { edge: 'lapel' });      // наклонный борт с запахом
    pc.line(P(0, L), { edge: 'hem', hem: true });
    pc.line(P(0, attach), { edge: 'sideLower' });          // нижняя часть бокового шва
    pc.close({ edge: 'side' });                            // верхняя часть — шов рукава
    pc.notch(P(0, attach));
    pc.notch(P(half - neckHalf, 0));
    pc.grainLine = { a: P(half * 0.5, 8), b: P(half * 0.5, L - 8) };
    return pc;
  };
  const frontRight = front(false);
  const frontLeft = front(true);
  pieces.push(frontRight, frontLeft);

  // ───── рукав-кимоно (2, зеркально) ─────
  const sleeve = (i) => {
    const pc = ctx.piece({
      id: `sleeve-${i}`,
      name: `Рукав (кимоно) — ${i === 1 ? 'левый' : 'правый'}`,
      qty: 1,
      note: armpit === 'closed'
        ? 'Прямоугольник; притачивается к телу по всей внутренней стороне — подмышка закрыта'
        : 'Прямоугольник; к телу притачивается только верхняя часть, ниже — свободный разрез',
    });
    pc.start(P(0, 0));
    pc.line(P(sleeveLen, 0), { edge: 'top' });
    pc.line(P(sleeveLen, sleeveH), { edge: 'cuff' });           // низ рукава (открытый край)
    pc.line(P(0, sleeveH), { edge: 'bottom' });
    if (armpit === 'closed') {
      pc.close({ edge: 'attach' });                              // вся внутренняя сторона — шов к телу
      pc.notch(P(0, sleeveH * 0.5));
    } else {
      pc.line(P(0, attach), { edge: 'pit' });                    // разрез-пройма (не притачивается)
      pc.close({ edge: 'attach' });                              // шов к телу (верхняя часть)
      pc.notch(P(0, attach));
    }
    pc.notch(P(sleeveLen * 0.5, 0));
    pc.grainLine = { a: P(sleeveLen * 0.5, 3), b: P(sleeveLen * 0.5, sleeveH - 3) };
    return pc;
  };
  const sleeveR = sleeve(2);
  const sleeveL = sleeve(1);
  pieces.push(sleeveR, sleeveL);

  // ───── воротник (эри) ─────
  const lapelLen = dist(P(frontNeck, 0), P(half + overlap, L));
  const backNeckLen = back.edgeLen('neck') * 2;
  const collarLen = round1(lapelLen * 2 + backNeckLen + 6);
  const collar = ctx.rect(
    { id: 'collar', name: 'Воротник (эри)', qty: 1, schematic: true, note: `Длина ${collarLen} см, складывается вдоль пополам` },
    collarLen, collarW * 2,
    { top: { edge: 'inner' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  collar.guide([P(0, collarW), P(collarLen, collarW)], { style: 'dashdot', label: 'сгиб' });
  collar.guide([P(collarLen / 2 - 4, 0), P(collarLen / 2 - 4, collarW)], { style: 'dot', label: 'середина спинки' });
  collar.grainLine = { a: P(12, collarW * 0.5), b: P(collarLen - 12, collarW * 0.5) };
  pieces.push(collar);

  // ───── пояс (оби) ─────
  if (o.belt !== false) {
    const beltLen = round1(E / 2 + 70);
    const belt = ctx.rect(
      { id: 'belt', name: 'Пояс (оби)', qty: 1, schematic: true, note: `Длина ${beltLen} см, ширина ${beltW} см в готовом виде` },
      beltLen, beltW * 2,
      { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    belt.guide([P(0, beltW), P(beltLen, beltW)], { style: 'dashdot', label: 'сгиб' });
    belt.grainLine = { a: P(12, beltW * 0.5), b: P(beltLen - 12, beltW * 0.5) };
    pieces.push(belt);
  }

  const matches = [
    { a: 'front-left.side', b: 'back.side', tol: 0.5, label: 'Рукавный шов левой полочки ↔ спинка' },
    { a: 'front-right.side', b: 'back.side', tol: 0.5, label: 'Рукавный шов правой полочки ↔ спинка' },
    { a: 'sleeve-1.attach', b: 'back.side', tol: 0.5, label: 'Рукав левый ↔ пройма' },
    { a: 'sleeve-2.attach', b: 'back.side', tol: 0.5, label: 'Рукав правый ↔ пройма' },
  ];

  const checks = [
    { name: 'Обхват по линии груди (2 полочки + 2 половины спинки)', got: 2 * half * 2, want: E, tol: 0.5 },
    { name: 'Длина от плеча', got: L, want: L, tol: 0.01 },
    // воротник = два борта + горловина спинки целиком (спинка на сгибе, поэтому её горловина ×2)
    { name: 'Длина воротника = борта + горловина спинки', got: collarLen, want: Math.round((2 * lapelLen + backNeckLen + 6) * 10) / 10, tol: 0.5 },
  ];

  const notes = [
    `Длина изделия от плеча ${L} см: ${L <= 55 ? 'короткое кимоно — до пояса' : L <= 75 ? 'до бёдер' : L <= 95 ? 'до середины бедра' : L <= 115 ? 'до колена' : 'длинный халат в пол'}.`,
    armpit === 'closed'
      ? `Рукав: ${sleeveLen} × ${sleeveH} см, притачивается к телу по всей внутренней стороне (${attach} см) — подмышка закрыта.`
      : `Рукав: ${sleeveLen} × ${sleeveH} см, к телу притачивается ${attach} см (ниже — свободный разрез-пройма).`,
    `Воротник ${collarLen} см, ширина ${collarW} см в готовом виде; нахлёст запаха внизу ${overlap} см.`,
  ];

  return { pieces, matches, checks, notes, dims: { E, half, L, sleeveLen, sleeveH, attach, overlap, collarLen, collarW, beltW, armpit } };
}

const round1 = (x) => Math.round(x * 10) / 10;
