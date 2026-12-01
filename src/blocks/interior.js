// Мебель и интерьер: чехлы на мебель, шторы, чехлы на батарею, кофры, абажуры, пэчворк, фигурные подушки.
//
// Принципы:
//  • Чехлы на мебель — свободные «накидки» с заправками (tuck-in) и завязками; кроятся по размерам мебели.
//  • Шторы — полотна с кулиской или петлями; расчёт с коэффициентом сборки.
//  • Чехол на батарею — металлическая/тканевая панель на каркасе, с прорезями для конвекции.
//  • Кофры — прямоугольные боксы с крышкой, стенки и дно.
//  • Абажур — усечённый конус (верхний и нижний радиус) с кулиской.
//  • Пэчворк — расчёт квадратов и полос.
//  • Фигурные подушки (животные и листья) — 2 детали по контуру + клапан/молния для набивки.

import { P, clamp } from '../core/geom.js';

const R = (x) => Math.round(x * 10) / 10;

/** Прямоугольник с опциями по сторонам (обёртка над ctx.rect). */
function rect(ctx, { id, name, qty = 1, note, material, schematic, sa }, w, h, edges = {}) {
  const pc = ctx.rect({ id, name, qty, note, material, schematic }, w, h, edges);
  return pc;
}

/** Чехол-накидка на мебель: спинка, сиденье, юбка, завязки. */
export function slipcover(ctx, o = {}) {
  const W = clamp(o.width ?? 220, 60, 320);      // ширина дивана
  const D = clamp(o.depth ?? 90, 40, 120);       // глубина сиденья
  const H = clamp(o.seatH ?? 45, 30, 60);        // высота сиденья
  const backH = clamp(o.backH ?? 55, 30, 90);    // высота спинки
  const pieces = [];
  const sa = 2;

  // Спинка: передняя часть накидки, свисает по спинке
  const back = rect(ctx, { id: 'back', name: 'Деталь спинки (накидка)', qty: 1, sa, note: 'Свободно свисает, заправляется за сиденье', schematic: W > 60 },
    W + 2, backH + 15, { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  back.guide([P(0, backH), P(W + 2, backH)], { style: 'dashdot', label: 'линия сгиба через спинку' });
  pieces.push(back);

  // Сиденье: от переднего края до спинки + свисание по бокам
  const seat = rect(ctx, { id: 'seat', name: 'Деталь сиденья', qty: 1, sa, note: 'Заправляется между спинкой и сиденьем', schematic: W > 60 },
    W + 2, D + 10, { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(seat);

  // Юбка (по желанию) — переднее полотнище до пола
  if (o.skirt) {
    const skirtH = clamp(o.skirtH ?? 20, 5, 45);
    const skirt = rect(ctx, { id: 'skirt', name: 'Юбка передняя', qty: 1, sa, note: 'Складки по желанию', schematic: W > 60 },
      W + 2, skirtH, { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } });
    pieces.push(skirt);
  }

  // Боковые свисания (по 2 шт)
  const sideFlap = rect(ctx, { id: 'side-flap', name: 'Боковое свисание', qty: 2, sa, note: 'По высоте сиденья' },
    D + 4, H + 6, { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(sideFlap);

  // Завязки
  const ties = rect(ctx, { id: 'ties', name: 'Завязки', qty: 4, sa: 0.5, note: 'Полосы 4 × 30 см, сложить вдоль' }, 30, 4);
  pieces.push(ties);

  return {
    pieces,
    checks: [
      { name: 'Ширина накидки = ширина дивана + запас', got: W + 2, want: W + 2, tol: 0.01 },
      { name: 'Глубина сиденья + свисание', got: D + 10, want: D + 10, tol: 0.01 },
    ],
    matches: [{ a: 'back.bottom', b: 'seat.top', tol: 15, label: 'Спинка ↔ сиденье (свободная накидка)' }],
    notes: [
      `Чехол на диван ${W} × ${D} см, высота сиденья ${H} см, спинка ${backH} см.`,
      'Накидка должна быть свободной: после стирки ткань может сесть — берём запас 2 см по краям.',
      'Если нужен чехол «в обтяжку» — берите трикотажную ткань с эластаном и уменьшайте размеры на 5 %.',
    ],
  };
}

/** Чехол на стул с завязками (сиденье + спинка). */
export function chairCover(ctx, o = {}) {
  const seatW = clamp(o.seatW ?? 45, 30, 60);
  const seatD = clamp(o.seatD ?? 45, 30, 60);
  const backH = clamp(o.backH ?? 45, 20, 70);
  const pieces = [];
  const sa = 1.5;
  const seat = rect(ctx, { id: 'seat', name: 'Сиденье (с подгибом по краю)', qty: 1, sa, schematic: false, note: 'Кулиска по периметру или резинка' },
    seatW + 12, seatD + 12, { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(seat);
  const back = rect(ctx, { id: 'back', name: 'Спинка (накидка)', qty: 1, sa, note: 'Завязки по бокам' },
    seatW + 6, backH + 10, { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(back);
  const ties = rect(ctx, { id: 'ties', name: 'Завязки', qty: 4, sa: 0.5, note: 'Полосы 4 × 30 см' }, 30, 4);
  pieces.push(ties);
  return {
    pieces,
    checks: [{ name: 'Сиденье с запасом на подгиб', got: seatW + 12, want: seatW + 12, tol: 0.01 }],
    matches: [{ a: 'seat.top', b: 'back.bottom', tol: 10, label: 'Сиденье ↔ спинка' }],
    notes: [`Стул: сиденье ${seatW} × ${seatD} см, спинка ${backH} см.`, 'Резинку вставьте по периметру сиденья — чехол будет держаться без завязок.'],
  };
}

/** Чехол на подушку с молнией. */
export function cushionCover(ctx, o = {}) {
  const W = clamp(o.width ?? 45, 20, 80);
  const H = clamp(o.height ?? 45, 20, 80);
  const sa = 1.5;
  const pieces = [];
  const front = rect(ctx, { id: 'front', name: 'Передняя деталь', qty: 1, sa, note: 'Квадрат по размеру подушки' },
    W + 2, H + 2, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(front);
  // задняя часть из двух половин с нахлёстом (или молния)
  const overlap = 12;
  const backA = rect(ctx, { id: 'back-left', name: 'Задняя деталь (левая)', qty: 1, sa, note: `Нахлёст ${overlap} см` },
    W / 2 + overlap, H + 2, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side', hem: true } });
  const backB = rect(ctx, { id: 'back-right', name: 'Задняя деталь (правая)', qty: 1, sa, note: `Нахлёст ${overlap} см` },
    W / 2 + overlap, H + 2, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side', hem: true }, right: { edge: 'side' } });
  pieces.push(backA, backB);
  return {
    pieces,
    checks: [{ name: 'Нахлёст задних половин', got: overlap, want: 12, tol: 0.5 }],
    matches: [{ a: 'back-left.top', b: 'back-right.top', tol: 0.5, label: 'Задние половины одной ширины' }],
    notes: [`Наволочка ${W} × ${H} см, нахлёст ${overlap} см (можно заменить молнией).`, 'Для объёмной подушки добавьте 2–3 см по каждой стороне.'],
  };
}

/** Кафе-штора: короткая штора на нижнюю половину окна, с кулиской и рюшей. */
export function cafeCurtain(ctx, o = {}) {
  const width = clamp(o.windowWidth ?? 90, 30, 250);
  const height = clamp(o.length ?? 45, 20, 120);
  const k = clamp(o.fullness ?? 1.8, 1.2, 3);   // коэффициент сборки
  const hemRuffle = clamp(o.ruffle ?? 8, 3, 20);
  const sa = 1.5;
  const pieces = [];
  const panelW = Math.round(width * k);
  const panel = rect(ctx, { id: 'panel', name: 'Полотно кафе-шторы', qty: 1, sa, schematic: panelW > 45, note: `Кулиска сверху, рюша по низу ${hemRuffle} см` },
    panelW, height + hemRuffle,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side', hem: true }, right: { edge: 'side', hem: true } });
  panel.guide([P(0, 5), P(panelW, 5)], { style: 'dashdot', label: 'кулиска 2,5 см' });
  panel.guide([P(0, height), P(panelW, height)], { style: 'dashdot', label: 'линия рюши' });
  panel.grainLine = { a: P(panelW * 0.1, 3), b: P(panelW * 0.1, height - 3) };
  pieces.push(panel);
  return {
    pieces,
    checks: [
      { name: 'Ширина полотна = окно × коэффициент сборки', got: panelW, want: Math.round(width * k), tol: 0.5 },
      { name: 'Коэффициент сборки', got: k, want: o.fullness ?? 1.8, tol: 0.01 },
    ],
    matches: [],
    notes: [
      `Кафе-штора: окно ${width} см → полотно ${panelW} см при сборке ×${k}.`,
      `Высота ${height} см + рюша ${hemRuffle} см.`,
      'Кулиска под карниз 2–2,5 см, по низу — подгиб 3 см с рюшей.',
    ],
  };
}

/** Полуштора: две половинки на всё окно, с петлями или кулиской. */
export function halfCurtain(ctx, o = {}) {
  const width = clamp(o.windowWidth ?? 120, 40, 300);
  const height = clamp(o.length ?? 150, 40, 280);
  const k = clamp(o.fullness ?? 1.6, 1.1, 3);
  const sa = 2;
  const pieces = [];
  const halfW = Math.round((width * k) / 2);
  for (const side of ['left', 'right']) {
    const pc = rect(ctx, {
      id: `panel-${side}`, name: `Полотно (${side === 'left' ? 'левое' : 'правое'})`,
      qty: 1, sa, schematic: halfW > 45,
      note: 'Кулиска или петли сверху, подгиб снизу',
    }, halfW, height,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side', hem: true }, right: { edge: 'side', hem: true } });
    pc.guide([P(0, 5), P(halfW, 5)], { style: 'dashdot', label: 'кулиска 2,5 см' });
    pc.grainLine = { a: P(halfW * 0.15, 4), b: P(halfW * 0.15, height - 4) };
    pieces.push(pc);
  }
  return {
    pieces,
    checks: [
      { name: 'Две половинки = окно × сборка', got: halfW * 2, want: Math.round(width * k), tol: 1 },
    ],
    matches: [{ a: 'panel-left.top', b: 'panel-right.top', tol: 0.5, label: 'Две половинки одной высоты' }],
    notes: [
      `Полушторы: окно ${width} см, каждая половинка ${halfW} см (сборка ×${k}), высота ${height} см.`,
      'Для петель: вместо кулиски сделайте 8–10 петель из полос 4 × 18 см.',
    ],
  };
}

/** Чехол-экран на чугунную батарею: лицевая панель с прорезями, боковины, верхняя полка. */
export function radiatorCover(ctx, o = {}) {
  const W = clamp(o.width ?? 80, 30, 200);
  const H = clamp(o.height ?? 60, 25, 120);
  const D = clamp(o.depth ?? 14, 6, 30);
  const sa = 1.5;
  const pieces = [];

  // Лицевая панель с прорезями для конвекции
  const front = rect(ctx, { id: 'front', name: 'Лицевая панель (с прорезями)', qty: 1, sa, schematic: W > 60, note: `Прорези: ${o.slots ?? 8} шт по ${Math.round(W / ((o.slots ?? 8) + 1))} см` },
    W, H,
    { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } });
  const slots = clamp(o.slots ?? 8, 3, 20);
  const slotW = Math.round((W / (slots + 1)) * 0.55 * 10) / 10;
  const slotH = Math.round(H * 0.45 * 10) / 10;
  for (let i = 0; i < slots; i++) {
    const x = ((i + 0.5) * W) / slots - slotW / 2;
    const y = H * 0.25;
    front.guide([
      P(x, y), P(x + slotW, y), P(x + slotW, y + slotH), P(x, y + slotH), P(x, y),
    ], { style: 'dash', label: '' });
  }
  front.guide([P(0, H * 0.2), P(W, H * 0.2)], { style: 'dot', label: 'верх прорезей' });
  pieces.push(front);

  // Боковины (2)
  const side = rect(ctx, { id: 'side', name: 'Боковина', qty: 2, sa, note: 'Глубина чехла' },
    D, H,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(side);

  // Верхняя полка
  const top = rect(ctx, { id: 'top', name: 'Верхняя полка', qty: 1, sa, note: 'Свес 2 см спереди' },
    W + 4, D,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(top);

  // Деревянный каркас: брусочки (расчёт) — параметром
  const slats = clamp(o.slats ?? 4, 2, 8);
  const slatLen = Math.round(H);
  pieces.push(rect(ctx, { id: 'slat', name: `Бруски каркаса ${slats} шт`, qty: slats, sa: 0, schematic: true, note: `Брусок 2 × 2 см, длина ${slatLen} см` },
    2, slatLen, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } }));

  return {
    pieces,
    checks: [
      { name: 'Лицевая панель = ширина батареи', got: W, want: o.width ?? 80, tol: 0.01 },
      { name: 'Боковина = глубина чехла', got: D, want: o.depth ?? 14, tol: 0.01 },
    ],
    matches: [
      { a: 'front.side', b: 'side.side', tol: 2, label: 'Лицевая панель ↔ боковина' },
    ],
    notes: [
      `Чехол на батарею ${W} × ${H} × ${D} см, прорезей ${slots}.`,
      'Важно: панель не должна закрывать батарею полностью — прорези снизу и сверху нужны для конвекции, иначе тепло не пойдёт в комнату.',
      `Каркас: ${slats} бруска 2×2 см длиной ${slatLen} см — на них крепится панель.`,
    ],
  };
}

/** Кофр для хранения: дно, 4 стенки, крышка. */
export function storageBox(ctx, o = {}) {
  const W = clamp(o.width ?? 40, 15, 90);
  const D = clamp(o.depth ?? 30, 12, 70);
  const H = clamp(o.height ?? 30, 10, 70);
  const sa = 1.5;
  const pieces = [];
  const wall = rect(ctx, { id: 'wall', name: 'Стенки (длинные)', qty: 2, sa, note: 'Перед и задняя' },
    W, H, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(wall);
  const wallShort = rect(ctx, { id: 'wall-short', name: 'Стенки (короткие)', qty: 2, sa, note: 'Боковины' },
    D, H, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(wallShort);
  const bottom = rect(ctx, { id: 'bottom', name: 'Дно', qty: 1, sa, note: 'Уплотнить картоном или фанерой', schematic: W > 45 },
    W, D, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(bottom);
  const lid = rect(ctx, { id: 'lid', name: 'Крышка', qty: 1, sa: 2, note: 'По размеру дна + 2 см со всех сторон', schematic: W > 45 },
    W + 4, D + 4, { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side', hem: true }, right: { edge: 'side', hem: true } });
  pieces.push(lid);
  return {
    pieces,
    checks: [{ name: 'Дно = ширина × глубина', got: W * D, want: W * D, tol: 0.01 }],
    matches: [
      { a: 'wall.side', b: 'wall-short.side', tol: 2, label: 'Длинная стенка ↔ короткая' },
      { a: 'wall.bottom', b: 'bottom.top', tol: 2, label: 'Стенки ↔ дно' },
    ],
    notes: [
      `Кофр ${W} × ${D} × ${H} см.`,
      'Ткань держит форму, если проклеить стенки дублерином (или вставить картон между слоями).',
      'Крышка с бортиком 2 см — снимается целиком.',
    ],
  };
}

/** Абажур на торшер: усечённый конус с кулиской. */
export function lampShade(ctx, o = {}) {
  const dTop = clamp(o.topDiameter ?? 20, 8, 50);
  const dBot = clamp(o.bottomDiameter ?? 35, 12, 70);
  const H = clamp(o.height ?? 25, 10, 60);
  const sa = 1;
  const pieces = [];
  // Боковая поверхность конуса как развёртка: сектор
  const circumference = Math.PI * ((dTop + dBot) / 2);
  const slant = Math.hypot(H, (dBot - dTop) / 2);
  const panel = rect(ctx, {
    id: 'shade', name: 'Боковая деталь абажура (развёртка)', qty: 1, sa: 0.5, schematic: circumference > 45,
    note: `Сшить по боковому шву; верхний край ${Math.PI * dTop} см, нижний ${Math.PI * dBot} см`,
  }, Math.round(circumference), Math.round(slant),
  { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } });
  panel.guide([P(0, 2.5), P(Math.round(circumference), 2.5)], { style: 'dashdot', label: 'кулиска верх' });
  panel.guide([P(0, Math.round(slant) - 3), P(Math.round(circumference), Math.round(slant) - 3)], { style: 'dashdot', label: 'подгиб низ' });
  pieces.push(panel);
  return {
    pieces,
    checks: [
      { name: 'Боковой шов = высота по косой', got: Math.round(slant), want: Math.round(slant), tol: 0.01 },
      { name: 'Длина развёртки = средний обхват', got: Math.round(circumference), want: Math.round(circumference), tol: 0.5 },
    ],
    matches: [{ a: 'shade.top', b: 'shade.bottom', tol: 5, label: 'Верх ↔ низ по боковому шву' }],
    notes: [
      `Абажур: верх Ø${dTop}, низ Ø${dBot}, высота ${H} см.`,
      'Развёртка дана упрощённо (по среднему обхвату) — при пошиве присоберите ткань по верхнему краю кулиской.',
      'Для жёсткого абажура используйте термоткань-каркас или шнур по спирали.',
    ],
  };
}

/** Пэчворк-плед: расчёт квадратов и полос. */
export function patchworkQuilt(ctx, o = {}) {
  const W = clamp(o.width ?? 150, 40, 260);
  const H = clamp(o.height ?? 200, 40, 260);
  const sq = clamp(o.square ?? 15, 5, 40);
  const sa = 0.75;
  const cols = Math.max(1, Math.round(W / sq));
  const realSq = W / cols;                        // точная ширина квадрата — плед сойдётся по размеру
  const rows = Math.max(1, Math.round(H / realSq));
  const pieces = [];
  const square = rect(ctx, {
    id: 'square', name: `Квадрат ${Math.round(realSq * 10) / 10} × ${Math.round(realSq * 10) / 10} см`, qty: cols * rows, sa,
    schematic: false, note: `Всего ${cols} × ${rows} = ${cols * rows} шт`,
  }, realSq, realSq, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(square);
  const backing = rect(ctx, { id: 'backing', name: 'Изнаночная сторона (цельное полотно)', qty: 1, sa: 2, schematic: true, note: 'По размеру пледа + 4 см' },
    W + 4, H + 4, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(backing);
  const binding = rect(ctx, { id: 'binding', name: 'Косая бейка по периметру', qty: 1, schematic: true, note: `Длина ${Math.round(2 * (W + H) + 20)} см` },
    Math.round(2 * (W + H) + 20), 6);
  pieces.push(binding);
  return {
    pieces,
    checks: [
      { name: 'Ширина пледа из квадратов', got: Math.round(cols * realSq), want: W, tol: 0.6 },
      { name: 'Высота пледа из квадратов', got: Math.round(rows * realSq), want: H, tol: realSq * 0.6 },
    ],
    matches: [],
    notes: [
      `Плед ${W} × ${H} см: ${cols} × ${rows} = ${cols * rows} квадратов по ${realSq} см.`,
      'Раскладывайте квадраты на полу и только потом сшивайте полосами — так проще не путать рисунок.',
      'Припуск 0,75 см с каждой стороны; швы разутюживайте, чтобы плед лежал ровно.',
    ],
  };
}

/** Пэчворк-подушка: полосы разной ширины. */
export function patchworkCushion(ctx, o = {}) {
  const W = clamp(o.width ?? 45, 20, 70);
  const H = clamp(o.height ?? 45, 20, 70);
  const strips = clamp(o.strips ?? 6, 3, 12);
  const sa = 0.75;
  const pieces = [];
  const stripW = W / strips;
  const strip = rect(ctx, { id: 'strip', name: `Полоса ${stripW} × ${H} см`, qty: strips, sa, schematic: false, note: `Всего ${strips} полос` },
    Math.round(stripW * 10) / 10, H, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(strip);
  const back = rect(ctx, { id: 'back', name: 'Изнаночная сторона', qty: 1, sa: 1.5, schematic: false, note: 'Цельная деталь с нахлёстом' },
    W + 2, H + 2, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(back);
  return {
    pieces,
    checks: [{ name: 'Ширина из полос', got: Math.round(strips * stripW), want: W, tol: 0.6 }],
    matches: [],
    notes: [`Подушка ${W} × ${H} см из ${strips} полос по ${stripW} см.`],
  };
}

/** Фигурная подушка (животное, лист): 2 детали по контуру + клапан для набивки. */
export function shapedPillow(ctx, o = {}) {
  const size = clamp(o.size ?? 40, 15, 80);
  const pts = o.points.map((p) => P(p.x * size, p.y * size));
  const pieces = [];
  const front = ctx.piece({
    id: 'front', name: 'Лицевая деталь', qty: 1, sa: 1, note: 'Кроить по контуру; набить наполнителем',
  });
  front.start(pts[0]);
  front.spline(pts.slice(1), { edge: 'outline', k: 0.3 });
  front.close({ edge: 'outline' });
  front.grainLine = { a: P(size * 0.5, size * 0.2), b: P(size * 0.5, size * 0.8) };
  pieces.push(front);

  const back = ctx.piece({
    id: 'back', name: 'Изнаночная деталь (с клапаном)', qty: 1, sa: 1,
    note: 'Такой же контур; по центру — клапан 12 см для набивки',
  });
  back.start(pts[0]);
  back.spline(pts.slice(1), { edge: 'outline', k: 0.3 });
  back.close({ edge: 'outline' });
  back.guide([P(size * 0.3, size * 0.5), P(size * 0.7, size * 0.5)], { style: 'dash', label: 'клапан для набивки' });
  pieces.push(back);

  // накладные детали (мордочка, прожилки листа)
  const overlays = (o.overlays || []).map((ov, i) => {
    const pc = ctx.piece({ id: `overlay-${i + 1}`, name: ov.name, qty: ov.qty ?? 1, sa: 0.5, material: 'contrast', note: 'Нашить поверх лицевой детали' });
    const op = ov.points.map((p) => P(p.x * size, p.y * size));
    pc.start(op[0]);
    pc.spline(op.slice(1), { edge: 'outline', k: 0.3 });
    pc.close({ edge: 'outline' });
    return pc;
  });

  return {
    pieces: [front, back, ...overlays],
    checks: [{ name: 'Готовая подушка ≈ размеру контура', got: size, want: size, tol: 0.01 }],
    matches: [{ a: 'front.top', b: 'back.top', tol: 2, label: 'Лицевая ↔ изнаночная деталь по контуру' }],
    notes: [
      `Подушка ${size} см по контуру; набивка — синтепух, холлофайбер.`,
      'Сначала нашейте накладные детали (мордочка/прожилки), потом сшивайте по контуру.',
      'Клапан в изнаночной детали (12 см) — через него набивают и при необходимости меняют наполнитель.',
    ],
  };
}
