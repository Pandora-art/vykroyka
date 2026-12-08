// Мелкие детали для мужских моделей группы M2: карманы, шлёвки, манжеты, бретели, нагрудник и т.п.
//
// Все функции строят прямоугольные/простые детали через ctx.rect / ctx.piece, ставят нить, надсечки
// и метки. Крупные полосы помечаются schematic: true (печатаются схемой с размерами).

import { P } from '../core/geom.js';

/** Полоса-деталь с нитью по длине и надсечкой по середине. */
export function strip(ctx, { id, name, len, h, qty = 1, material, note, fold = false, schematic }) {
  const sch = schematic ?? len > 40;
  const pc = ctx.rect(
    { id, name, qty, material, note: note || '', schematic: sch },
    len, h,
    { top: { edge: 'top' }, bottom: fold ? { edge: 'fold', fold: true } : { edge: 'bottom' }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  if (fold) pc.guide([P(0, h / 2), P(len, h / 2)], { style: 'dashdot', label: 'сгиб' });
  pc.notch(P(len / 2, 0));
  pc.notch(P(len / 2, h));
  pc.grain(P(len * 0.15, h / 2), P(len * 0.85, h / 2));
  return pc;
}

/** Шлёвки для пояса: узкие полоски, кроить несколько штук. */
export function beltLoops(ctx, { qty = 6, width = 1.2, len = 7.5 } = {}) {
  const pc = ctx.rect(
    { id: 'belt-loops', name: 'Шлёвки для пояса', qty, schematic: true, note: `Длина ${len} см, ширина ${width} см; сложить вдоль и притачать` },
    len, width * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  pc.guide([P(0, width), P(len, width)], { style: 'dashdot', label: 'сгиб' });
  pc.grain(P(1.5, width * 0.3), P(len - 1.5, width * 0.3));
  return pc;
}

/** Гульфик (внутренняя деталь застёжки брюк). */
export function flyShield(ctx, { len = 18, width = 5.5 } = {}) {
  const pc = ctx.rect(
    { id: 'fly-shield', name: 'Гульфик (обтачка застёжки)', qty: 1, schematic: true, note: 'Выкроить из основной ткани, продублировать' },
    len, width,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  pc.grain(P(len * 0.2, width / 2), P(len * 0.8, width / 2));
  return pc;
}

/** Мешковина бокового кармана: одна деталь, кроить 2 (на левый и правый). */
export function pocketBag(ctx, { w = 17, h = 19, id = 'pocket-bag', name = 'Мешковина кармана', material = 'lining', note, qty = 4 } = {}) {
  const pc = ctx.piece({ id, name, qty, material, note: note || 'Кроить из подкладочной или основной ткани' });
  pc.start(P(0, 0));
  pc.line(P(w, 0), { edge: 'top' });
  pc.line(P(w, h), { edge: 'outer', kind: 'free', sa: 1 });
  pc.line(P(0, h * 0.88), { edge: 'bottom', kind: 'free', sa: 1 });
  pc.close({ edge: 'inner', kind: 'free', sa: 1 });
  pc.notch(P(w / 2, 0));
  pc.grain(P(w * 0.4, 4), P(w * 0.4, h - 4));
  return pc;
}

/** Обтачка входа в карман (полоса под вход в карман). */
export function pocketFacing(ctx, { len = 16, height = 6, id = 'pocket-facing', name = 'Обтачка кармана', qty = 2 } = {}) {
  const pc = ctx.rect(
    { id, name, qty, note: 'Кроить из основной ткани' },
    len, height,
    { top: { edge: 'inner' }, bottom: { edge: 'outer' }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  pc.notch(P(len / 2, 0));
  pc.grain(P(len * 0.15, height / 2), P(len * 0.85, height / 2));
  return pc;
}

/** Накладной карман (шорты, халат, комбинезон) с необязательным клапаном. */
export function patchPocket(ctx, { id = 'pocket', name = 'Карман накладной', w = 15, h = 16, flapH = 0, qty = 2, material } = {}) {
  const pc = ctx.rect(
    { id, name, qty, material, note: 'Верхний срез подогнуть и настрочить' },
    w, h,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', kind: 'free', sa: 1 }, left: { edge: 'left', kind: 'free', sa: 1 }, right: { edge: 'right', kind: 'free', sa: 1 } },
  );
  pc.notch(P(w / 2, 0));
  pc.grain(P(w * 0.5, 4), P(w * 0.5, h - 4));
  const res = { pocket: pc, flap: null };
  if (flapH > 0) res.flap = flapPiece(ctx, { id: `${id}-flap`, name: `${name}: клапан`, w: w + 1, h: flapH, qty });
  return res;
}

/** Клапан кармана с петлёй-кнопкой. */
export function flapPiece(ctx, { id = 'flap', name = 'Клапан кармана', w = 16, h = 6, qty = 2 } = {}) {
  const pc = ctx.rect(
    { id, name, qty, note: 'Сложить вдвое, стачать по трём сторонам, вывернуть' },
    w, h,
    { top: { edge: 'fold', fold: true }, bottom: { edge: 'bottom', kind: 'free', sa: 1 }, left: { edge: 'left', kind: 'free', sa: 1 }, right: { edge: 'right', kind: 'free', sa: 1 } },
  );
  pc.button(P(w - 2, h * 0.55));
  pc.notch(P(w / 2, 0));
  pc.grain(P(2, h * 0.5), P(w - 2, h * 0.5));
  return pc;
}

/** Карман-портфель (карго) с клапаном и складкой: возвращает { pocket, flap }. */
export function cargoPocket(ctx, { w = 16, h = 18, flapH = 6.5, qty = 2, bellows = 2.5 } = {}) {
  const pc = ctx.rect(
    { id: 'cargo-pocket', name: 'Карман карго', qty, note: `Накладной со складкой-портфелем: по бокам заложить по ${(bellows / 2).toFixed(1)} см` },
    w, h,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', kind: 'free', sa: 1 }, left: { edge: 'left', kind: 'free', sa: 1 }, right: { edge: 'right', kind: 'free', sa: 1 } },
  );
  pc.guide([P(w * 0.12, 1.5), P(w * 0.12, h - 1.5)], { style: 'dashdot', label: 'складка' });
  pc.guide([P(w * 0.88, 1.5), P(w * 0.88, h - 1.5)], { style: 'dashdot' });
  pc.notch(P(w / 2, 0));
  pc.notch(P(w * 0.12, h));
  pc.notch(P(w * 0.88, h));
  pc.grain(P(w * 0.5, 4), P(w * 0.5, h - 4));
  const flap = flapPiece(ctx, { id: 'cargo-flap', name: 'Клапан кармана карго', w: w + 1.5, h: flapH, qty });
  return { pocket: pc, flap };
}

/** Прорезной карман с листочкой (задний карман брюк): листочка. */
export function weltStrip(ctx, { len = 14, h = 5, id = 'welt', name = 'Листочка заднего кармана', qty = 2 } = {}) {
  const pc = ctx.rect(
    { id, name, qty, note: 'Сложить вдоль пополам, притачать к разметке' },
    len, h,
    { top: { edge: 'fold', fold: true }, bottom: { edge: 'bottom', kind: 'free', sa: 1 }, left: { edge: 'left', kind: 'free', sa: 1 }, right: { edge: 'right', kind: 'free', sa: 1 } },
  );
  pc.notch(P(len / 2, 0));
  pc.grain(P(1.5, h * 0.5), P(len - 1.5, h * 0.5));
  return pc;
}

/** Манжета-рибана: прямоугольник, складывается вдоль. */
export function ribBand(ctx, { id = 'cuff', name = 'Манжета (рибана)', len = 20, h = 8, qty = 2 } = {}) {
  const pc = ctx.rect(
    { id, name, qty, material: 'rib', note: 'Трикотаж-рибана, растяжимость 50–70 %' },
    len, h * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  pc.guide([P(0, h), P(len, h)], { style: 'dashdot', label: 'сгиб' });
  pc.notch(P(len / 2, 0));
  pc.grain(P(len * 0.2, 1.5), P(len * 0.8, 1.5));
  return pc;
}

/** Шнур-кулиска / завязка. */
export function drawcord(ctx, { len = 120, w = 1.2, id = 'drawcord', name = 'Шнур-кулиска', qty = 1 } = {}) {
  const pc = ctx.rect(
    { id, name, qty, schematic: true, note: `Готовая длина ${len} см; можно заменить готовым шнуром` },
    len, w,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  pc.grain(P(len * 0.1, w / 2), P(len * 0.9, w / 2));
  return pc;
}

/** Нагрудник полукомбинезона: трапеция, верхняя часть уже нижней. */
export function bibPiece(ctx, { wTop = 24, wBottom = 30, h = 26, id = 'bib', name = 'Нагрудник', qty = 1, pocket = false } = {}) {
  const pc = ctx.piece({ id, name, qty, note: 'Верх и бока обработать обтачкой или подогнуть' });
  pc.start(P(-wBottom / 2, h));
  pc.line(P(-wTop / 2, 0), { edge: 'left' });
  pc.line(P(wTop / 2, 0), { edge: 'top' });
  pc.line(P(wBottom / 2, h), { edge: 'right' });
  pc.close({ edge: 'bottom' });
  pc.notch(P(0, 0));
  pc.notch(P(0, h));
  pc.notch(P(-wTop / 2, 0), 2);
  pc.notch(P(wTop / 2, 0), 2);
  pc.grain(P(0, 4), P(0, h - 4));
  if (pocket) {
    const w = Math.min(wBottom * 0.62, 16);
    pc.guide([P(-w / 2, h * 0.45), P(w / 2, h * 0.45)], { style: 'dash', label: 'карман' });
    pc.guide([P(-w / 2, h * 0.45), P(-w / 2, h - 4)], { style: 'dash' });
    pc.guide([P(w / 2, h * 0.45), P(w / 2, h - 4)], { style: 'dash' });
  }
  return pc;
}

/** Бретель с пряжкой: полоса, сложенная вдвое. */
export function strapPiece(ctx, { len = 45, w = 3.5, qty = 2, id = 'strap', name = 'Бретель' } = {}) {
  const pc = ctx.rect(
    { id, name, qty, schematic: true, note: `Готовая длина ${len} см; на конце — пряжка-регулятор` },
    len, w,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  pc.button(P(len - 4, w / 2));
  pc.button(P(4, w / 2));
  pc.grain(P(len * 0.1, w / 2), P(len * 0.9, w / 2));
  return pc;
}

/** Шалевый воротник: длинная полоса, внутренний срез равен длине борта с горловиной. */
export function shawlBand(ctx, { len = 120, width = 11, id = 'collar', name = 'Шалевый воротник' } = {}) {
  const pc = ctx.rect(
    { id, name, qty: 1, schematic: true, note: `Длина по внутреннему срезу ${len.toFixed(0)} см, ширина ${width} см; складывается вдоль` },
    len, width * 2,
    { top: { edge: 'inner' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'left' }, right: { edge: 'right' } },
  );
  pc.guide([P(0, width), P(len, width)], { style: 'dashdot', label: 'сгиб' });
  pc.guide([P(len / 2, 0), P(len / 2, width)], { style: 'dot', label: 'середина спинки' });
  pc.grain(P(10, width * 0.5), P(len - 10, width * 0.5));
  return pc;
}
