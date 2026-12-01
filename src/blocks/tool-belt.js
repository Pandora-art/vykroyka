// Пояса для инструмента: полоса-пояс + карманы разного размера, петли, клапан, кольцо.
//
// Блок собирает детали по описанию конфигурации, поэтому все 10 моделей — это один и тот же
// проверенный конструктив с разными карманами и фурнитурой.
//
//   toolBelt(ctx, o) → { pieces, checks, matches, notes }
//     o: {
//       waist,        // обхват талии (см)
//       beltWidth,    // ширина пояса
//       pockets: [{ name, w, h, flap, zip, division }],  // карманы
//       loops,        // количество петель для инструмента
//       dring,        // кольцо-подвес
//       shoulder,     // плечевой ремень (для модели «через плечо»)
//       buckle,       // пряжка/фастекс
//     }

import { P, clamp } from '../core/geom.js';

const R = (x) => Math.round(x * 10) / 10;

export function toolBelt(ctx, o = {}) {
  const waist = clamp(o.waist ?? 95, 55, 140);
  const beltW = clamp(o.beltWidth ?? 5, 2.5, 10);
  const overlap = clamp(o.overlap ?? 12, 6, 25); // нахлёст под пряжку
  const pieces = [];
  const matches = [];
  const checks = [];
  const notes = [];

  // 1. Пояс-полоса
  const beltLen = R(waist + overlap);
  const belt = ctx.rect(
    { id: 'belt', name: 'Пояс (полоса)', qty: 1, schematic: beltLen > 45, note: `Длина ${beltLen} см, ширина ${beltW} см; продублировать плотной тканью` },
    beltLen, beltW,
    { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'end' }, right: { edge: 'end' } },
  );
  belt.notch(P(beltLen - overlap, 0));
  belt.grainLine = { a: P(8, beltW * 0.5), b: P(beltLen - 8, beltW * 0.5) };
  pieces.push(belt);

  // 2. Основное полотно с карманами (пришивается к поясу)
  const pockets = (o.pockets || []).filter((p) => p && p.w > 0);
  const totalW = pockets.reduce((s, p) => s + p.w + 1.2, 0); // + припуски между карманами
  const panelW = R(Math.max(clamp(o.panelWidth ?? totalW, 12, 70), totalW));
  const maxH = Math.max(...pockets.map((p) => p.h + (p.flap ? 3 : 0)), 8);
  const panel = ctx.rect(
    { id: 'panel', name: 'Полотно с карманами', qty: 1, schematic: panelW > 45, note: 'На него нашиваются карманы, верх притачивается к поясу' },
    panelW, R(maxH + 2),
    { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } },
  );
  panel.guide([P(0, maxH), P(panelW, maxH)], { style: 'dash', label: 'линия притачивания пояса' });
  panel.grainLine = { a: P(panelW * 0.2, 3), b: P(panelW * 0.2, maxH - 2) };
  pieces.push(panel);

  // 3. Карманы
  pockets.forEach((pk, i) => {
    const id = `pocket-${i + 1}`;
    const pocket = ctx.rect(
      {
        id, name: `Карман: ${pk.name || `№${i + 1}`}`, qty: 1, schematic: pk.w > 30,
        note: [pk.division ? `с перегородкой (${pk.division} отделения)` : '', pk.zip ? 'на молнии' : '', pk.flap ? 'с клапаном' : '']
          .filter(Boolean).join(', ') || 'накладной карман',
      },
      R(pk.w), R(pk.h),
      { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    if (pk.division > 1) {
      for (let d = 1; d < pk.division; d++) {
        pocket.guide([P(R((pk.w * d) / pk.division), 2), P(R((pk.w * d) / pk.division), pk.h - 2)], { style: 'dot', label: 'перегородка' });
      }
    }
    if (pk.zip) pocket.guide([P(1, 2), P(pk.w - 1, 2)], { style: 'dash', label: 'молния' });
    pocket.grainLine = { a: P(pk.w * 0.25, 2), b: P(pk.w * 0.25, pk.h - 2) };
    pieces.push(pocket);

    if (pk.flap) {
      const flap = ctx.rect(
        { id: `${id}-flap`, name: `Клапан кармана №${i + 1}`, qty: 1, schematic: pk.w > 30, note: 'Притачать сверху кармана, застегнуть на кнопку' },
        R(pk.w + 0.8), 5,
        { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } },
      );
      flap.grainLine = { a: P(3, 2.5), b: P(pk.w - 3, 2.5) };
      pieces.push(flap);
    }
  });

  // 4. Петли для инструмента
  const loopsN = clamp(o.loops ?? 3, 0, 6);
  if (loopsN > 0) {
    const loopW = 5;
    const loops = ctx.rect(
      { id: 'loops', name: `Петли для инструмента`, qty: loopsN, schematic: false, note: `Сложить вдоль, притачать шагом ${Math.round(panelW / loopsN)} см` },
      loopW, 9,
      { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    loops.guide([P(0, 4.5), P(loopW, 4.5)], { style: 'dashdot', label: 'сгиб' });
    loops.grainLine = { a: P(loopW * 0.5, 1), b: P(loopW * 0.5, 8) };
    pieces.push(loops);
  }

  // 5. Кольцо-подвес
  if (o.dring !== false) {
    const ring = ctx.rect(
      { id: 'dring-tab', name: 'Петля под кольцо', qty: 1, schematic: false, note: 'Продеть полукольцо 25–38 мм' },
      12, 4,
      { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    ring.guide([P(0, 2), P(12, 2)], { style: 'dashdot', label: 'сгиб' });
    pieces.push(ring);
  }

  // 6. Плечевой ремень
  if (o.shoulder) {
    const strapLen = R(waist + 55);
    const strap = ctx.rect(
      { id: 'strap', name: 'Плечевой ремень', qty: 1, schematic: strapLen > 45, note: `Длина ${strapLen} см, с регулятором` },
      strapLen, 4,
      { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    strap.grainLine = { a: P(8, 2), b: P(strapLen - 8, 2) };
    pieces.push(strap);
  }

  // 5б. Пряжка
  if (o.buckle) {
    const buck = ctx.rect(
      { id: 'buckle-tab', name: 'Планка под пряжку', qty: 1, schematic: false, note: 'Фастекс 25–40 мм или пряжка' },
      overlap + 4, beltW + 1,
      { top: { edge: 'top' }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'side' }, right: { edge: 'side' } },
    );
    pieces.push(buck);
  }

  checks.push({ name: 'Длина пояса = обхват + нахлёст', got: belt.edgeLen('top'), want: beltLen, tol: 0.2 });
  checks.push({ name: 'Карманы помещаются на полотне', got: totalW, want: panelW, tol: Math.max(2, panelW * 0.15) });
  if (panelW > beltLen + 2) {
    notes.push(`Полотно с карманами (${panelW} см) шире пояса — концы полотна подрежьте под пояс или притачайте к поясу с посадкой.`);
  }

  notes.push(`Пояс на обхват ${waist} см + нахлёст ${overlap} см, ширина ${beltW} см.`);
  notes.push(`Полотно ${panelW} см, карманов: ${pockets.length}${loopsN ? `, петель: ${loopsN}` : ''}.`);
  notes.push('Детали кроя продублируйте плотной тканью или кожзамом — карманы не должны растягиваться под весом инструмента.');

  return { pieces, checks, matches, notes, dims: { waist, beltW, beltLen, panelW, pockets: pockets.length } };
}
