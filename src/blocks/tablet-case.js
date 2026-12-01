// Мягкий дорожный чехол для планшета (или ноутбука): две панели с прослойкой, молния, подкладка.
//
// Схема: внешняя панель → прослойка (синтепон) → подкладка; по периметру — молния.
// Готовые размеры чехла задаются по планшету: ширина, высота, толщина.
//
//   tabletCase(ctx, o) → { pieces, matches, checks, notes }
//     o: { width, height, thickness, sa, radius, zipper ('top'|'three'), padding, handle, pocket, lining }

import { P, clamp } from '../core/geom.js';

/**
 * Прямоугольник со скруглёнными углами как замкнутый контур.
 */
function roundedRect(ctx, { id, name, w, h, r, qty = 1, material = 'main', note, sa }) {
  const pc = ctx.piece({ id, name, qty, material, note, sa });
  const rr = clamp(r, 0, Math.min(w, h) / 2 - 0.1);
  if (rr < 0.15) {
    pc.start(P(0, 0));
    pc.line(P(w, 0), { edge: 'top' });
    pc.line(P(w, h), { edge: 'side' });
    pc.line(P(0, h), { edge: 'hem', hem: false });
    pc.close({ edge: 'cf' });
    return pc;
  }
  // углы — четверти окружности, стороны — прямые
  pc.start(P(rr, 0));
  pc.line(P(w - rr, 0), { edge: 'top' });
  pc.arc(P(w - rr, rr), P(w, rr), true, { edge: 'corner' });
  pc.line(P(w, h - rr), { edge: 'right' });
  pc.arc(P(w - rr, h - rr), P(w - rr, h), true, { edge: 'corner' });
  pc.line(P(rr, h), { edge: 'bottom' });
  pc.arc(P(rr, h - rr), P(0, h - rr), true, { edge: 'corner' });
  pc.line(P(0, rr), { edge: 'left' });
  pc.arc(P(rr, rr), P(rr, 0), true, { edge: 'corner' });
  pc.close({ edge: 'top' });
  return pc;
}

export function tabletCase(ctx, o = {}) {
  const W = clamp(o.width ?? 29, 12, 55);       // готовый размер по ширине
  const H = clamp(o.height ?? 20, 10, 45);      // готовый размер по высоте
  const T = clamp(o.thickness ?? 2, 0.5, 8);    // толщина (сколько планшет «толстый»)
  const sa = o.sa ?? 1;
  const r = o.radius ?? 2.5;
  const zipper = o.zipper || 'top';
  const pieces = [];
  const matches = [];

  // Панель чехла: с учётом толщины по бокам добавляем припуск на «объём»
  const addT = T / 2;
  const panelW = W + 2 * addT;
  const panelH = H + 2 * addT;

  // 1. Внешняя панель — 2 детали
  const outer = roundedRect(ctx, {
    id: 'outer', name: 'Внешняя панель', w: panelW, h: panelH, r, qty: 2, sa,
    note: 'Кроить 2 детали: перед и спинка',
  });
  pieces.push(outer);

  // 2. Прослойка (синтепон, флис, тонкий поролон) — 2 детали
  if (o.padding !== false) {
    const pad = roundedRect(ctx, {
      id: 'padding', name: 'Прослойка (синтепон)', w: panelW, h: panelH, r: Math.max(0.5, r - 0.5), qty: 2,
      material: 'interfacing', sa: 0.3,
      note: 'Вырезать по контуру без припусков, немного меньше панели',
    });
    pieces.push(pad);
  }

  // 3. Подкладка — 2 детали
  if (o.lining !== false) {
    const lining = roundedRect(ctx, {
      id: 'lining', name: 'Подкладка', w: panelW, h: panelH, r, qty: 2, material: 'lining', sa,
      note: 'Мягкая ткань к планшету',
    });
    pieces.push(lining);
  }

  // 4. Планка под молнию: длина считается по линии КРОЯ панели (с припусками и скруглениями)
  const cutW = panelW + 2 * sa;
  const cutH = panelH + 2 * sa;
  const cutR = clamp(r, 0, Math.min(panelW, panelH) / 2 - 0.1) + sa;
  const perimTopCut = (cutW - 2 * cutR) + Math.PI * cutR;
  const perimAllCut = 2 * (cutW - 2 * cutR) + 2 * (cutH - 2 * cutR) + 2 * Math.PI * cutR;
  const zipLen = Math.round(zipper === 'three' ? perimAllCut : perimTopCut);
  const zipStripW = o.zipperWidth ?? 4;
  const zipStrip = ctx.rect(
    { id: 'zip-strip', name: 'Планка под молнию', qty: zipper === 'three' ? 2 : 1, schematic: zipLen > 60,
      note: `Молния нужной длины: ${Math.round(zipLen + 4)} см` },
    zipLen + 4, zipStripW * 2,
    { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  zipStrip.guide([P(0, zipStripW), P(zipLen + 4, zipStripW)], { style: 'dashdot', label: 'сгиб' });
  pieces.push(zipStrip);


  // 5. Ручка-петля
  if (o.handle !== false) {
    const hLen = o.handleLength ?? 26;
    const handle = ctx.rect({ id: 'handle', name: 'Ручка-петля', qty: 1, schematic: hLen > 40, note: 'Сложить вдоль пополам, притачать к задней панели' },
      hLen, 6,
      { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    handle.guide([P(0, 3), P(hLen, 3)], { style: 'dashdot', label: 'сгиб' });
    pieces.push(handle);
  }

  // 6. Внутренний карман (по желанию)
  if (o.pocket) {
    const pk = ctx.rect(
      { id: 'pocket', name: 'Карман внутренний', qty: 1, schematic: true, note: 'Притачать к подкладке, верх — с подгибом' },
      Math.round(W * 0.75), 12,
      { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    pieces.push(pk);
  }

  const checks = [
    { name: 'Готовый размер панели = планшет + толщина', got: panelW, want: W + T, tol: 0.01 },
    { name: 'Готовый размер панели по высоте = планшет + толщина', got: panelH, want: H + T, tol: 0.01 },
    {
      name: zipper === 'three' ? 'Длина молнии = периметр линии кроя' : 'Длина молнии = верхний край кроя',
      got: zipLen + 4, want: Math.round((zipper === 'three' ? perimAllCut : perimTopCut) + 4), tol: 1.5,
    },
  ];

  const notes = [
    `Готовый чехол ≈ ${W} × ${H} × ${T} см (планшет ${W} × ${H} см, толщина ${T} см).`,
    zipper === 'three'
      ? `Молния по трём сторонам, длина ≈ ${zipLen + 4} см (разъёмная или обычная, концы закладываются в шов).`
      : `Молния по верхнему краю, длина ≈ ${zipLen + 4} см.`,
    'Прослойку вырезайте по контуру без припусков, но на 0,5 см меньше панели — иначе она попадёт под молнию.',
    'Для чехла подойдёт плащёвка, плотный хлопок, джинса или эко-кожа сверху; подкладка — мягкий хлопок или флис.',
  ];

  return { pieces, matches, checks, notes, dims: { W, H, T, panelW, panelH, zipLen } };
}
