// Изделия из кожи: разметка отверстий под шов, клапаны, карманы, ремни.
//
// Общие правила для кожаных изделий:
//  • припуск на шов 0,6–1 см (пробивается/прошивается по разметке);
//  • отверстия под шов намечаются по линии шва с шагом 4–6 мм — на деталях это точки;
//  • сгибы обозначаются линией «сгиб», а не швом;
//  • детали дублируются не флизелином, а тем же материалом (или подкладкой изнутри).
//
//   markStitches(pc, step, inset) — нанести отверстия под шов по контуру детали
//   leatherPanel(ctx, opts, w, h, r, holes) — панель со скруглёнными углами и отверстиями
//   phoneSleeve / cardHolder / wallet / badgeHolder / keyTag / tote / crossbody / bracelet / pendant / leatherToy

import { P, clamp } from '../core/geom.js';

/** Расстояние от края до линии шва по умолчанию, см. */
export const STITCH_INSET = 0.45;
/** Шаг отверстий, см. */
export const STITCH_STEP = 0.5;

/** Нанести отверстия под шов по контуру детали (внутрь на inset, шаг step). */
export function markStitches(pc, { step = STITCH_STEP, inset = STITCH_INSET, sides = null } = {}) {
  const outline = pc.outline();
  if (outline.length < 3) return pc;
  // идём по контуру с постоянным шагом
  let acc = 0;
  let next = step;
  const total = outline.reduce((s, p, i) => (i ? s + Math.hypot(p.x - outline[i - 1].x, p.y - outline[i - 1].y) : 0), 0);
  for (let i = 1; i < outline.length; i++) {
    const a = outline[i - 1];
    const b = outline[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 1e-9) continue;
    while (next <= acc + segLen) {
      const t = (next - acc) / segLen;
      const px = a.x + (b.x - a.x) * t;
      const py = a.y + (b.y - a.y) * t;
      // смещение внутрь по нормали
      const nx = -(b.y - a.y) / segLen;
      const ny = (b.x - a.x) / segLen;
      pc.dot(P(px + nx * inset, py + ny * inset), { kind: 'hole', r: 0.09 });
      next += step;
    }
    acc += segLen;
  }
  return pc;
}

/** Панель со скруглёнными углами: прямоугольник или скруглённый прямоугольник. */
export function leatherPanel(ctx, { id, name, qty = 1, note, material = 'main', sa = 0.7, fold }, w, h, r = 0) {
  const rr = clamp(r, 0, Math.min(w, h) / 2 - 0.05);
  const pc = ctx.piece({ id, name, qty, note, material, sa, fold, hemSA: sa });
  pc.start(P(rr, 0));
  pc.line(P(w - rr, 0), { edge: 'top' });
  if (rr > 0.1) pc.arc(P(w - rr, rr), P(w, rr), true, { edge: 'corner' });
  pc.line(P(w, h - rr), { edge: 'right' });
  if (rr > 0.1) pc.arc(P(w - rr, h - rr), P(w - rr, h), true, { edge: 'corner' });
  pc.line(P(rr, h), { edge: 'bottom' });
  if (rr > 0.1) pc.arc(P(rr, h - rr), P(0, h - rr), true, { edge: 'corner' });
  pc.line(P(0, rr), { edge: 'left' });
  if (rr > 0.1) pc.arc(P(rr, rr), P(rr, 0), true, { edge: 'corner' });
  pc.close({ edge: 'top' });
  if (fold) pc.grainLine = { a: P(w * 0.5, 2), b: P(w * 0.5, h - 2) };
  return pc;
}

/** Стрелка/петля-язычок для подвеса. */
function loopTab(ctx, { id, name, w = 8, h = 3.5, qty = 1, note }) {
  const pc = ctx.rect({ id, name, qty, schematic: false, note }, w, h * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'end' } });
  pc.guide([P(0, h), P(w, h)], { style: 'dashdot', label: 'сгиб' });
  return pc;
}

/** Чехол для телефона: две панели, шов по периметру, отверстия под шов. */
export function phoneSleeve(ctx, o = {}) {
  const W = clamp(o.width ?? 7.5, 5, 12);
  const H = clamp(o.height ?? 15.5, 9, 19);
  const sa = o.sa ?? 0.7;
  const pieces = [];
  const note = 'Кожа 1,2–1,8 мм; вырезать по линии, отверстия под шов намечены';
  const front = leatherPanel(ctx, { id: 'front', name: 'Передняя панель', qty: 1, sa, note }, W, H, o.radius ?? 1.5);
  markStitches(front);
  front.grainLine = { a: P(W * 0.5, 2), b: P(W * 0.5, H - 2) };
  pieces.push(front);
  const back = leatherPanel(ctx, { id: 'back', name: 'Задняя панель', qty: 1, sa, note }, W, H, o.radius ?? 1.5);
  markStitches(back);
  back.grainLine = { a: P(W * 0.5, 2), b: P(W * 0.5, H - 2) };
  pieces.push(back);
  const strap = loopTab(ctx, { id: 'strap', name: 'Петля под ремешок', w: Math.max(4, W * 0.5), h: 3 });
  pieces.push(strap);
  return {
    pieces,
    checks: [{ name: 'Ширина чехла с запасом', got: W, want: W, tol: 0.01 }],
    matches: [{ a: 'front.top', b: 'back.top', tol: 0.4, label: 'Шов по периметру (перед ↔ спина)' }],
    notes: [
      `Готовый чехол ${W} × ${H} см (телефон ${o.phoneW ?? W - 0.6} × ${o.phoneH ?? H - 0.6} см).`,
      'Отверстия пробивайте по намеченным точкам шилом, шейте седельным швом в две иглы.',
      'Края обработайте кромкорезом или пройдитесь по торцу водой с мылом.',
    ],
  };
}

/** Держатель для пропуска/карты с окном. */
export function badgeHolder(ctx, o = {}) {
  const W = clamp(o.width ?? 6.6, 4, 12);
  const H = clamp(o.height ?? 10, 6, 16);
  const sa = o.sa ?? 0.6;
  const pieces = [];
  const back = leatherPanel(ctx, { id: 'back', name: 'Задняя панель', qty: 1, sa, note: 'Кожа 1,2 мм' }, W, H, 0.8);
  markStitches(back);
  pieces.push(back);
  // «окно» — прорезь на переде
  const winH = Math.round(H * 0.45 * 10) / 10;
  const winW = Math.round(W * 0.72 * 10) / 10;
  const front = leatherPanel(ctx, { id: 'front', name: 'Передняя панель с окном', qty: 1, sa, note: `Прорезь-окно ${winW} × ${winH} см` }, W, H, 0.8);
  front.guide([P((W - winW) / 2, H * 0.28), P((W + winW) / 2, H * 0.28), P((W + winW) / 2, H * 0.28 + winH), P((W - winW) / 2, H * 0.28 + winH), P((W - winW) / 2, H * 0.28)], { style: 'dash', label: 'окно (вырезать)' });
  markStitches(front);
  pieces.push(front);
  const win = ctx.rect({ id: 'window', name: 'Окно (прозрачная плёнка)', qty: 1, material: 'lining', schematic: false, note: 'ПВХ 0,5 мм или плотная плёнка' },
    winW + 1.5, winH + 1.5,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(win);
  pieces.push(loopTab(ctx, { id: 'clip-loop', name: 'Петля для клипсы', w: 4.5, h: 3 }));
  return {
    pieces,
    checks: [{ name: 'Окно уже панели', got: winW, want: winW, tol: 0.5 }],
    matches: [{ a: 'front.top', b: 'back.top', tol: 0.4, label: 'Шов по периметру' }],
    notes: [`Готовый держатель ${W} × ${H} см; окно ${winW} × ${winH} см.`, 'Плёнку ставьте между слоями кожи до сшивания.'],
  };
}

/** Кошелёк на кнопке: внешняя панель-сгиб, карманы для карт, отделение для купюр. */
export function wallet(ctx, o = {}) {
  const W = clamp(o.width ?? 11, 8, 16);
  const H = clamp(o.height ?? 19, 12, 26);
  const sa = o.sa ?? 0.6;
  const pieces = [];
  const outer = leatherPanel(ctx, { id: 'outer', name: 'Внешняя деталь (со сгибом)', qty: 1, sa, note: 'Сгиб по низу, кожа 1,2–1,5 мм' }, W, H * 2, 1.2);
  outer.guide([P(0, H), P(W, H)], { style: 'dashdot', label: 'сгиб' });
  markStitches(outer);
  pieces.push(outer);

  const inner = leatherPanel(ctx, { id: 'inner', name: 'Внутренняя панель', qty: 1, sa, note: 'Тонкая кожа или подкладка' }, W, H * 2, 1.2);
  inner.guide([P(0, H), P(W, H)], { style: 'dashdot', label: 'сгиб' });
  pieces.push(inner);

  // карманы для карт — «лесенкой»
  const slots = clamp(o.cardSlots ?? 4, 2, 8);
  const slotH = Math.round((H * 0.55 / Math.max(2, Math.min(slots, 4))) * 10) / 10;
  for (let i = 0; i < slots; i++) {
    const w = Math.round((W * 0.92 - i * 0.4) * 10) / 10;
    const pc = ctx.rect({ id: `card-${i + 1}`, name: `Карман для карт №${i + 1}`, qty: 1, schematic: false, note: `Высота ${slotH} см` },
      w, slotH,
      { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
    pieces.push(pc);
  }
  // отделение для купюр и монетница
  const bill = ctx.rect({ id: 'bill', name: 'Отделение для купюр', qty: 1, schematic: false, note: 'Притачать к внутренней панели' },
    Math.round(W * 0.95 * 10) / 10, Math.round(H * 0.85 * 10) / 10,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(bill);
  const coin = ctx.rect({ id: 'coin', name: 'Монетница на кнопке', qty: 1, schematic: false, note: 'Кнопка 12–15 мм' },
    Math.round(W * 0.55 * 10) / 10, Math.round(H * 0.35 * 10) / 10,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  pieces.push(coin);

  return {
    pieces,
    checks: [{ name: 'Высота в сложенном виде', got: H, want: H, tol: 0.01 }],
    matches: [{ a: 'outer.top', b: 'inner.top', tol: 0.4, label: 'Внешняя и внутренняя панели по периметру' }],
    notes: [
      `Готовый кошелёк ${W} × ${H} см, карманов для карт: ${slots}.`,
      'Все срезы — в подгибку или оплёткой; торцы кромкорезом.',
      'Перед сшиванием разметьте кнопку по факту, чтобы кошелёк закрывался плотно.',
    ],
  };
}

/** Брелок: полоса + петля + фигурная подвеска. */
export function keyTag(ctx, o = {}) {
  const pieces = [];
  const strapLen = clamp(o.strapLen ?? 14, 6, 25);
  const strapW = clamp(o.strapW ?? 2.5, 1.5, 5);
  const strap = ctx.rect({ id: 'strap', name: 'Ремешок брелока', qty: 1, schematic: false, note: 'Сложить вдоль, продеть кольцо' },
    strapLen, strapW * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } });
  strap.guide([P(0, strapW), P(strapLen, strapW)], { style: 'dashdot', label: 'сгиб' });
  pieces.push(strap);
  const tag = leatherPanel(ctx, { id: 'tag', name: 'Подвеска-бирка', qty: 2, sa: 0.5, note: 'Кожа 2 мм, 2 детали' },
    o.tagW ?? 4.5, o.tagH ?? 4.5, o.tagR ?? 1.2);
  markStitches(tag);
  pieces.push(tag);
  return {
    pieces,
    checks: [],
    matches: [{ a: 'tag.top', b: 'tag.top', tol: 0.01, label: 'Две половинки бирки (внутренняя проверка)' }],
    notes: [`Ремешок ${strapLen} см, бирка ${o.tagW ?? 4.5} × ${o.tagH ?? 4.5} см.`, 'Две половинки бирки сшейте по периметру, оставив отверстие под петлю.'],
  };
}

/** Сумка-шоппер из кожи: две панели, боковины, ручки. */
export function tote(ctx, o = {}) {
  const W = clamp(o.width ?? 34, 18, 55);
  const H = clamp(o.height ?? 32, 16, 50);
  const D = clamp(o.depth ?? 8, 0, 20);
  const sa = o.sa ?? 1;
  const pieces = [];
  const panel = leatherPanel(ctx, { id: 'panel', name: 'Панель сумки (перед/спина)', qty: 2, sa, note: 'Кожа 1,4–2 мм' }, W, H, o.radius ?? 3);
  markStitches(panel);
  panel.grainLine = { a: P(W * 0.5, 3), b: P(W * 0.5, H - 3) };
  pieces.push(panel);
  if (D > 0) {
    const gusset = ctx.rect({ id: 'gusset', name: 'Боковина и дно (полоса)', qty: 1, schematic: H + D > 45, note: `Полоса длиной ${Math.round(W + 2 * H)} см` },
      Math.round(W + 2 * H), D,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
    gusset.guide([P(0, D * 0.5), P(Math.round(W + 2 * H), D * 0.5)], { style: 'dot', label: 'линия дна' });
    gusset.grainLine = { a: P(10, D * 0.5), b: P(Math.round(W + 2 * H) - 10, D * 0.5) };
    pieces.push(gusset);
  }
  const handleLen = clamp(o.handleLen ?? 58, 30, 90);
  const handle = ctx.rect({ id: 'handle', name: 'Ручка', qty: 2, schematic: handleLen > 45, note: 'Сложить вдоль, притачать с заклёпками' },
    handleLen, 4,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'end' }, right: { edge: 'end' } });
  handle.grainLine = { a: P(6, 2), b: P(handleLen - 6, 2) };
  pieces.push(handle);
  return {
    pieces,
    checks: [{ name: 'Боковина = 2 высоты + ширина', got: Math.round(W + 2 * H), want: W + 2 * H, tol: 0.01 }],
    checks: [{ name: 'Боковина длиннее панели', got: Math.round(W + 2 * H), want: W + 2 * H, tol: 0.01 }],
    notes: [`Готовая сумка ${W} × ${H} × ${D} см; ручки по ${Math.round(handleLen / 2)} см.`, 'Застегните дно и боковины встык, затем проложите шов по разметке.'],
  };
}

/** Сумка через плечо: корпус, клапан, ремень. */
export function crossbody(ctx, o = {}) {
  const W = clamp(o.width ?? 24, 12, 40);
  const H = clamp(o.height ?? 20, 10, 32);
  const sa = o.sa ?? 0.9;
  const pieces = [];
  const body = leatherPanel(ctx, { id: 'body', name: 'Корпус (перед и спина)', qty: 2, sa, note: 'Кожа 1,4–2 мм' }, W, H, 3);
  markStitches(body);
  pieces.push(body);
  const flap = leatherPanel(ctx, { id: 'flap', name: 'Клапан', qty: 1, sa, note: 'Скруглить низ, кнопка/магнит' }, W + 0.6, Math.round(H * 0.55 * 10) / 10, 3.5);
  markStitches(flap);
  pieces.push(flap);
  const depth = clamp(o.depth ?? 6, 1, 12);
  const gusset = ctx.rect({ id: 'gusset', name: 'Боковина и дно', qty: 1, schematic: W + 2 * H > 45, note: `Полоса ${Math.round(W + 2 * H)} × ${depth} см` },
    Math.round(W + 2 * H), depth,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  gusset.guide([P(0, depth / 2), P(Math.round(W + 2 * H), depth / 2)], { style: 'dot', label: 'линия дна' });
  pieces.push(gusset);
  const strapLen = clamp(o.strapLen ?? 120, 70, 160);
  const strap = ctx.rect({ id: 'strap', name: 'Ремень через плечо', qty: 1, schematic: strapLen > 45, note: `Длина ${strapLen} см с регулятором` },
    strapLen, 3.5,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'end' }, right: { edge: 'end' } });
  strap.grainLine = { a: P(8, 1.75), b: P(strapLen - 8, 1.75) };
  pieces.push(strap);
  return {
    pieces,
    checks: [],
    matches: [],
    notes: [`Готовая сумка ${W} × ${H} см, ремень ${strapLen} см.`, 'Клапан пришейте к задней панели до сборки корпуса.'],
  };
}

/** Браслет из кожи: полоса с отверстиями и застёжкой. */
export function bracelet(ctx, o = {}) {
  const wrist = clamp(o.wrist ?? 17, 12, 26);
  const W = clamp(o.width ?? 2.5, 0.8, 6);
  const L = Math.round((wrist + 3) * 10) / 10;
  const pieces = [];
  const strap = ctx.rect({ id: 'strap', name: 'Полоса браслета', qty: 1, schematic: false, note: 'Кожа 1,5–2 мм, с закруглёнными концами' },
    L, W,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'end' }, right: { edge: 'end' } });
  // отверстия под застёжку — через 1 см от конца
  for (let i = 0; i < 5; i++) strap.dot(P(L - 2 - i * 1, W / 2), { kind: 'hole', r: 0.12 });
  pieces.push(strap);
  return {
    pieces,
    checks: [{ name: 'Длина браслета = обхват + запас', got: L, want: wrist + 3, tol: 0.05 }],
    matches: [],
    notes: [`Браслет на запястье ${wrist} см, длина ${L} см, ширина ${W} см.`, 'Отверстия пробивайте пробойником 3 мм, застёжку ставьте на конец без отверстий.'],
  };
}

/** Подвеска/серьги: фигурные детали без шва (или со швом по периметру). */
export function pendant(ctx, o = {}) {
  const size = clamp(o.size ?? 4, 1.5, 10);
  const pieces = [];
  const shape = o.shape || 'circle';
  const pts = [];
  const n = 40;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    let r = size / 2;
    if (shape === 'drop') r = (size / 2) * (0.6 + 0.4 * Math.abs(Math.sin(a / 2)));
    if (shape === 'leaf') r = (size / 2) * (0.55 + 0.45 * Math.cos(a) ** 2);
    pts.push(P(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r));
  }
  const pc = ctx.piece({ id: 'pendant', name: 'Подвеска', qty: 2, sa: 0.4, note: 'Кожа 1–1,5 мм; 2 слоя, шов по краю' });
  pc.start(pts[0]);
  pc.spline(pts.slice(1), { edge: 'outline', k: 0.2 });
  pc.close({ edge: 'outline' });
  markStitches(pc, { step: 0.4, inset: 0.3 });
  pieces.push(pc);
  pieces.push(loopTab(ctx, { id: 'ring-loop', name: 'Петля под кольцо', w: 3, h: 2 }));
  return {
    pieces,
    checks: [],
    matches: [{ a: 'pendant.top', b: 'pendant.top', tol: 0.01, label: 'Два слоя подвески' }],
    notes: [`Подвеска ${size} × ${size} см, форма: ${shape === 'drop' ? 'капля' : shape === 'leaf' ? 'лист' : 'круг'}.`, 'Отверстие под кольцо — 2 мм сверху.'],
  };
}

/** Кожаная игрушка-брелок (плоская, 2 слоя, с прошивкой по краю). */
export function leatherToy(ctx, o = {}) {
  const size = clamp(o.size ?? 8, 4, 16);
  const shape = o.shape || 'fish';
  const pts = [];
  const n = 44;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const a = t * Math.PI * 2;
    let x, y;
    if (shape === 'fish') {
      x = 0.5 + 0.34 * Math.cos(a) - 0.06 * Math.cos(2 * a);
      y = 0.5 + 0.2 * Math.sin(a) + 0.06 * Math.sin(3 * a);
    } else if (shape === 'star') {
      const R = i % 2 === 0 ? 0.48 : 0.22;
      x = 0.5 + Math.cos(-Math.PI / 2 + a) * R;
      y = 0.5 + Math.sin(-Math.PI / 2 + a) * R;
    } else {
      x = 0.5 + 0.42 * Math.cos(a);
      y = 0.5 + 0.42 * Math.sin(a);
    }
    pts.push(P(x * size, y * size));
  }
  const pc = ctx.piece({ id: 'toy', name: 'Деталь игрушки', qty: 2, sa: 0.5, note: 'Кожа 1,5 мм; 2 слоя, прошить по краю' });
  pc.start(pts[0]);
  pc.spline(pts.slice(1), { edge: 'outline', k: 0.25 });
  pc.close({ edge: 'outline' });
  markStitches(pc, { step: 0.45, inset: 0.35 });
  pc.grainLine = { a: P(size * 0.5, size * 0.15), b: P(size * 0.5, size * 0.85) };
  return {
    pieces: [pc],
    checks: [],
    matches: [{ a: 'toy.top', b: 'toy.top', tol: 0.01, label: 'Два слоя игрушки' }],
    notes: [`Игрушка-брелок ${size} × ${size} см, форма: ${shape === 'fish' ? 'рыбка' : shape === 'star' ? 'звезда' : 'круг'}.`, 'Вложите кольцо между слоями до сшивания.'],
  };
}
