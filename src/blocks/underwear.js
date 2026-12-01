// Нижнее бельё: базовые трусы (перед и спинка на сгибе) + пояс-резинка.
//
// Построение (сантиметры, ось Y вниз; x = 0 — середина переда/спинки, деталь кроится на сгибе):
//  1. Ширина по верхнему краю: четверть обхвата бёдер с учётом растяжимости ткани (трикотаж тянется — деталь уже тела).
//  2. Высота по боку: от верхнего края до линии ноги (зависит от посадки: низкая / средняя / высокая).
//  3. Вырез для ноги: плавная вогнутая кривая от бокового шва вниз-внутрь к точке у середины.
//     У спинки вырез глубже и шире — она закрывает ягодицы.
//  4. Ластовица (нижний край у середины): короткий участок, соединяющий перед и спинку между ног.
//  5. Пояс — резинка: полоса, сложенная вдоль, длина равна обхвату по верхнему краю.
//
//   briefs(ctx, o) → { front, back, band, gusset?, checks, matches, notes }
//     o: { hip, stretch (0.78…1), rise ('low'|'mid'|'high'), legCut ('classic'|'high'), mens (bool), gusset (bool), bandWidth }

import { P, clamp, dist } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';

/** Поправки по посадке: высота по боку (перед / спинка), см. */
// sideH — высота бокового шва (общая для переда и спинки!), dropF/dropB — насколько вырез для ноги
// опускается ниже бокового шва у середины (у спинки глубже — она закрывает ягодицы).
const RISE = {
  low: { sideH: 6.5, dropF: 3.5, dropB: 6.0 },
  mid: { sideH: 9.5, dropF: 4.0, dropB: 7.0 },
  high: { sideH: 13.0, dropF: 4.5, dropB: 7.5 },
};

/**
 * Базовые трусы: перед и спинка на сгибе (половинки) + пояс-резинка.
 */
export function briefs(ctx, o) {
  const { m } = ctx;
  const hip = o.hip ?? m.hip;
  const stretch = clamp(o.stretch ?? 0.9, 0.72, 1.02);
  const rise = RISE[o.rise || 'mid'] || RISE.mid;
  const mens = !!o.mens;
  const highCut = o.legCut === 'high';

  const girth = hip * stretch; // обхват изделия по верхнему краю
  const Wf = girth / 4; // перед (половинка, на сгибе)
  const Wb = girth / 4; // спинка такой же ширины (разница — в глубине выреза)

  const sideH = rise.sideH * (highCut ? 1.15 : 1); // боковой шов — одинаковый у переда и спинки
  const crotchF = sideH + rise.dropF; // глубина выреза переда по центру
  const crotchB = sideH + rise.dropB; // у спинки глубже
  const gussetF = mens ? 7.5 : 5.5; // ширина ластовицы у середины переда
  const gussetB = mens ? 6.5 : 4.5; // у спинки ластовица уже (или шире для мужчин)

  const makeSide = (front) => {
    const W = front ? Wf : Wb;
    const crotchY = front ? crotchF : crotchB;
    const gussetW = front ? gussetF : gussetB;
    // верх у середины: перед ниже, спинка выше (закрывает поясницу); у бокового шва — 0 у обоих
    const topCF = front ? 1.2 : -2.0;
    const pc = ctx.piece({
      id: front ? 'front' : 'back',
      name: front ? 'Передняя половинка' : 'Задняя половинка',
      qty: 1,
      fold: true,
      note: 'Кроить на сгибе, долевая — вдоль середины',
    });
    // верхний край: от середины к боковому шву (плавно поднимается)
    pc.start(P(0, topCF));
    pc.spline([P(W * 0.55, (topCF + 0) / 2), P(W, 0)], { edge: 'top', a0: 0 });
    // боковой шов вниз
    pc.line(P(W, sideH), { edge: 'side' });
    // вырез для ноги: вогнутая кривая к точке ластовицы
    pc.spline([P(W * 0.72, sideH + (crotchY - sideH) * 0.45), P(gussetW, crotchY)], { edge: 'leg', a1: 180 });
    // ластовица (низ у середины)
    pc.line(P(0, crotchY), { edge: 'gusset' });
    // середина
    pc.close({ edge: 'cf', fold: true });
    pc.notch(P(W * 0.5, 0));
    pc.notch(P(0, crotchY));
    pc.grain(P(W * 0.45, sideH * 0.35), P(W * 0.45, crotchY * 0.9));
    return pc;
  };

  const front = makeSide(true);
  const back = makeSide(false);

  // пояс-резинка
  const bandW = o.bandWidth ?? 3;
  const bandLen = round1(girth);
  const band = ctx.rect(
    { id: 'band', name: 'Пояс (резинка)', qty: 1, schematic: true, note: `Резинка шириной ${bandW} см, длина ${bandLen.toFixed(0)} см` },
    bandLen, bandW * 2,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  band.guide([P(0, bandW), P(bandLen, bandW)], { style: 'dashdot', label: 'сгиб' });
  band.grain(P(bandLen * 0.15, 1.2), P(bandLen * 0.85, 1.2));

  const pieces = [front, back, band];
  const notes = [
    `Обхват по верхнему краю ${bandLen.toFixed(0)} см (обхват бёдер ${hip.toFixed(0)} см × ${stretch}).`,
    `Высота бокового шва ${sideH.toFixed(1)} см; вырез для ноги: перед ${crotchF.toFixed(1)} см, спинка ${crotchB.toFixed(1)} см от верха.`,
  ];

  // ластовица (внутренняя деталь на месте соединения) — из хлопка для гигиены
  if (o.gussetTime !== false) {
    const gl = Math.max(gussetF, gussetB) + 2;
    const gw = 13;
    const g = ctx.rect(
      { id: 'gusset', name: 'Ластовица (внутренняя деталь)', qty: 1, material: 'main', schematic: true, note: 'Хлопковая ткань, притачивается к ластовице переда и спинки' },
      gw, gl,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    g.grain(P(gw * 0.2, 2), P(gw * 0.2, gl - 2));
    pieces.push(g);
  }

  const checks = [
    { name: 'Обхват по верхнему краю изделия', got: 2 * (Wf + Wb), want: girth, tol: 0.5 },
  ];
  const matches = [
    { a: ['front.top', 'back.top'], mulA: 2, b: 'band.top', tol: 1.2, label: 'Верх перед+спинка ↔ пояс' },
    { a: 'front.side', b: 'back.side', tol: 1.0, label: 'Боковые швы' },
  ];
  return { pieces, front, back, band, checks, matches, notes, dims: { Wf, Wb, sideH, crotchF, crotchB, girth } };
}

const round1 = (x) => Math.round(x * 10) / 10;

/**
 * Мужские трусы-боксеры: две половинки (перед и спинка на сгибе) с вырезом для ноги и ластовицей,
 * либо (при loose=true) — свободные шорты на резинке.
 */
export function boxers(ctx, o = {}) {
  const { m } = ctx;
  const hip = o.hip ?? m.hip;
  const ease = o.ease ?? 8;
  const girth = hip + ease;
  const Wf = girth / 4;
  const Wb = girth / 4;
  const legH = o.legHeight ?? 22; // высота штанины от талии
  const crotchF = Math.min(legH - 4, m.rise * 0.55);
  const crotchB = Math.min(legH - 2, m.rise * 0.62);

  const makeSide = (front) => {
    const W = front ? Wf : Wb;
    const crotchY = front ? crotchF : crotchB;
    const pc = ctx.piece({
      id: front ? 'front' : 'back',
      name: front ? 'Передняя половинка' : 'Задняя половинка',
      qty: 1, fold: true,
      note: 'Кроить на сгибе',
    });
    const innerW = front ? 8 : 9.5; // ширина шагового шва у середины
    pc.start(P(0, 0));
    pc.line(P(W, 0), { edge: 'top' });
    pc.line(P(W, legH), { edge: 'side' });
    pc.line(P(innerW, legH), { edge: 'hem', hem: true });
    // шаговая кривая: от низа штанины вверх к точке у середины
    pc.spline([P(innerW * 0.6, legH - (legH - crotchY) * 0.4), P(0, crotchY)], { edge: 'rise', a1: 180 });
    pc.close({ edge: 'cf', fold: true });
    pc.notch(P(W * 0.5, 0));
    pc.notch(P(W, legH * 0.55));
    pc.grain(P(W * 0.45, 4), P(W * 0.45, legH - 4));
    return pc;
  };

  const front = makeSide(true);
  const back = makeSide(false);
  const bandW = o.bandWidth ?? 3;
  const bandLen = round1(girth);
  const band = ctx.rect(
    { id: 'band', name: 'Пояс (резинка)', qty: 1, schematic: true, note: `Резинка ${bandLen.toFixed(0)} см, ширина ${bandW} см` },
    bandLen, bandW * 2,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  band.guide([P(0, bandW), P(bandLen, bandW)], { style: 'dashdot', label: 'сгиб' });
  band.grain(P(bandLen * 0.15, 1.2), P(bandLen * 0.85, 1.2));

  return {
    pieces: [front, back, band],
    checks: [{ name: 'Обхват по верхнему краю изделия', got: 2 * (Wf + Wb), want: girth, tol: 0.5 }],
    matches: [
      { a: ['front.top', 'back.top'], mulA: 2, b: 'band.top', tol: 1.2, label: 'Верх перед+спинка ↔ пояс' },
      { a: 'front.side', b: 'back.side', tol: 0.8, label: 'Боковые швы' },
      { a: 'front.rise', b: 'back.rise', tol: 1.2, label: 'Шаговые срезы' },
    ],
    notes: [`Полуобхват по верху ${(girth / 2).toFixed(0)} см, высота штанины ${legH} см.`],
  };
}

/**
 * Семейные трусы — классические свободные хлопковые трусы: широкие, короткие, на резинке,
 * с гульфиком (разрез по середине переда с подзором) и ластовицей.
 *
 * o: { hip, ease (свобода, см), legHeight, fly (гульфик), flyLen, bandWidth, gusset }
 * → { pieces, checks, matches, notes }
 */
export function familyBriefs(ctx, o = {}) {
  const { m } = ctx;
  const hip = o.hip ?? m.hip;
  const ease = clamp(o.ease ?? 14, 6, 26);
  const girth = hip + ease;
  const W = girth / 4; // каждая половинка (на сгибе)
  const legH = clamp(o.legHeight ?? 17, 12, 30);
  const innerF = 9.5; // ширина штанины у середины (перед)
  const innerB = 11; // у спинки шире
  const crotchF = Math.min(legH - 3, (m.rise || 26) * 0.58);
  const crotchB = Math.min(legH - 1.5, (m.rise || 26) * 0.66);
  const flyLen = clamp(o.flyLen ?? 12, 8, 20);
  // застёжка по боковым швам (для ухода за лежачими, после операций): перед выходит на спинку на нахлёст
  const side = o.sideOpen && o.sideOpen.type && o.sideOpen.type !== 'none' ? o.sideOpen : null;
  const ov = side ? clamp(side.overlap ?? 3, 1.5, 6) : 0;
  const ovFront = side && side.type === 'zipper' ? 0 : ov; // под молнию нахлёст не нужен

  const makeSide = (front) => {
    const inner = front ? innerF : innerB;
    const crotchY = front ? crotchF : crotchB;
    const Wx = front ? W + ovFront : W; // у переда — нахлёст под застёжку
    const pc = ctx.piece({
      id: front ? 'front' : 'back',
      name: front ? 'Передняя половинка' : 'Задняя половинка',
      qty: 1, fold: true,
      note: side && front
        ? `Нахлёст под застёжку ${ovFront || 1.5} см, разметка на детали`
        : 'Кроить на сгибе, долевая — вдоль середины',
    });
    pc.start(P(0, 0));
    pc.line(P(Wx, 0), { edge: 'top' });
    pc.line(P(Wx, legH), { edge: 'side', ...(side && side.type === 'zipper' ? { sa: 1.5 } : {}) });
    pc.line(P(inner, legH), { edge: 'hem', hem: true });
    // шаговая кривая вверх к точке у середины
    pc.spline([P(inner * 0.62, legH - (legH - crotchY) * 0.45), P(0, crotchY)], { edge: 'rise', a1: 180 });
    pc.close({ edge: 'cf', fold: true });
    pc.notch(P(W * 0.5, 0));
    pc.notch(P(Wx, legH * 0.5));
    pc.notch(P(0, crotchY));
    // разметка застёжки по боковому краю
    if (side && front && side.type !== 'zipper') {
      const midX = W + ovFront / 2;
      const n = clamp(side.count ?? 4, 2, 6);
      for (let i = 0; i < n; i++) {
        const y = legH * (0.12 + (i * 0.76) / Math.max(1, n - 1));
        pc.dot(P(midX, y), { kind: side.type === 'buttons' ? 'button' : 'hole', r: 0.45 });
      }
      pc.guide([P(midX, 1.2), P(midX, legH - 1.2)], { style: 'dash', label: 'линия застёжки' });
      pc.text(P(W + ovFront - 0.9, legH * 0.5), side.type === 'velcro' ? 'липучка' : side.type === 'buttons' ? 'пуговицы' : 'кнопки', { size: 0.32, angle: -90 });
    }
    if (side && front && side.type === 'zipper') {
      pc.guide([P(W, 1.2), P(W, legH - 1.2)], { style: 'dash', label: 'линия молнии' });
      pc.text(P(W - 1.2, legH * 0.5), 'молния по боку', { size: 0.32, angle: -90 });
    }
    if (front && o.fly !== false) {
      // гульфик: разрез по середине переда сверху
      pc.guide([P(0, 0), P(0, flyLen)], { style: 'dash', label: 'гульфик' });
      pc.dot(P(0, flyLen), { kind: 'cross' });
      pc.text(P(1.2, flyLen * 0.6), 'разрез гульфика', { size: 0.3, angle: -90 });
    }
    pc.grain(P(W * 0.45, 4), P(W * 0.45, legH - 4));
    return pc;
  };

  const front = makeSide(true);
  const back = makeSide(false);
  const pieces = [front, back];
  const notes = [
    `Обхват по верху ${girth.toFixed(0)} см (обхват бёдер ${hip.toFixed(0)} см + свобода ${ease} см).`,
    `Высота штанины ${legH.toFixed(0)} см, шаговый шов переда ${crotchF.toFixed(1)} см, спинки ${crotchB.toFixed(1)} см.`,
  ];
  const matches = [{ a: 'front.rise', b: 'back.rise', tol: 1.2, label: 'Шаговые срезы' }];
  if (side) {
    // вместо шва — застёжка: длины краёв должны совпадать (перед ложится на спинку)
    matches.push({
      a: 'front.side', b: 'back.side', tol: Math.max(1.2, ovFront),
      label: side.type === 'zipper' ? 'Края под молнию' : 'Края под застёжку (перед на спинку)',
    });
  } else {
    matches.push({ a: 'front.side', b: 'back.side', tol: 0.8, label: 'Боковые швы' });
  }
  const checks = [{ name: 'Обхват по верхнему краю (без нахлёста)', got: 4 * W, want: girth, tol: 0.5 }];

  // подзор под гульфик (деталь за разрезом)
  if (o.fly !== false) {
    const pl = flyLen + 4;
    const under = ctx.rect(
      { id: 'fly-underlap', name: 'Подзор под гульфик', qty: 1, schematic: true, material: 'main', note: 'Притачивается за разрезом гульфика' },
      9, pl,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    under.grain(P(2, 3), P(2, pl - 3));
    pieces.push(under);
  }

  // ластовица — внутренняя деталь на месте шагового шва
  if (o.gusset !== false) {
    const gl = 15;
    const gw = 9;
    const g = ctx.rect(
      { id: 'gusset', name: 'Ластовица', qty: 1, schematic: true, material: 'main', note: 'Хлопковая ткань, вшивается в шаговый шов' },
      gw, gl,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    g.grain(P(3, 2), P(3, gl - 2));
    pieces.push(g);
  }

  // пояс-резинка
  const bandW = o.bandWidth ?? 3.5;
  const mkBand = (len, id, name, note) => {
    const b = ctx.rect({ id, name, qty: 1, schematic: true, note }, round1(len), bandW * 2,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } });
    b.guide([P(0, bandW), P(round1(len), bandW)], { style: 'dashdot', label: 'сгиб' });
    b.grain(P(round1(len) * 0.15, 1.4), P(round1(len) * 0.85, 1.4));
    return b;
  };
  if (side) {
    // при разъёмных боках резинка вставляется отдельно в перед и в спинку
    const frontLen = 2 * (W + ovFront);
    const backLen = 2 * W;
    pieces.push(mkBand(frontLen, 'band-front', 'Резинка на перед', `Резинка ${round1(frontLen).toFixed(0)} см, ширина ${bandW} см`));
    pieces.push(mkBand(backLen, 'band-back', 'Резинка на спинку', `Резинка ${round1(backLen).toFixed(0)} см, ширина ${bandW} см`));
    matches.push({ a: 'front.top', mulA: 2, b: 'band-front.top', tol: 1.5, label: 'Верх переда ↔ резинка переда' });
    matches.push({ a: 'back.top', mulA: 2, b: 'band-back.top', tol: 1.5, label: 'Верх спинки ↔ резинка спинки' });
  } else {
    const bandLen = round1(girth);
    pieces.push(mkBand(bandLen, 'band', 'Пояс (резинка)', `Резинка шириной ${bandW} см, длина ${bandLen.toFixed(0)} см`));
    matches.push({ a: ['front.top', 'back.top'], mulA: 2, b: 'band.top', tol: 1.2, label: 'Верх перед+спинка ↔ пояс' });
  }

  return { pieces, checks, matches, notes, dims: { girth, W, legH, crotchF, crotchB, flyLen } };
}
