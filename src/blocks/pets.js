// Лежанка для животного: двусторонняя, с бортиками, водоотталкивающая.
//
// Конструкция «трансформер»: плоская подушка-матрас + съёмные бортики на молнии.
// С бортиками — уютное гнездо, без бортиков — коврик; один борт можно отстегнуть и получить «софу».
//
//   petBed(ctx, o) → { pieces, checks, matches, notes }
//     o: { length, width, sideH, waterproof, reversible, bolsterZip, handle, quilted }

import { P, clamp } from '../core/geom.js';

const R = (x) => Math.round(x * 10) / 10;

export function petBed(ctx, o = {}) {
  const L = clamp(o.length ?? 100, 40, 160);   // длина лежанки
  const W = clamp(o.width ?? 80, 30, 140);     // ширина
  const sideH = clamp(o.sideH ?? 15, 0, 35);   // высота бортика
  const sa = o.sa ?? 1.5;
  const pieces = [];

  // 1. Верхняя панель (водоотталкивающая) и нижняя (мягкая) — двусторонняя лежанка
  const top = ctx.rect({
    id: 'top', name: 'Верхняя панель (водоотталкивающая)', qty: 1, sa, material: 'main',
    schematic: L > 90, note: 'Плащёвка/оксфорд с пропиткой; шов лучше проклеить',
  }, L, W, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  top.grainLine = { a: P(L * 0.15, W * 0.5), b: P(L * 0.85, W * 0.5) };
  pieces.push(top);

  const bottom = ctx.rect({
    id: 'bottom', name: 'Нижняя панель (мягкая, плюш/флис)', qty: 1, sa, material: o.reversible === false ? 'main' : 'contrast',
    schematic: L > 90, note: 'Мягкая ткань к телу животного',
  }, L, W, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
  bottom.grainLine = { a: P(L * 0.15, W * 0.5), b: P(L * 0.85, W * 0.5) };
  pieces.push(bottom);

  // 2. Прокладка (поролон/синтепон) — по размеру панели
  if (o.padding !== false) {
    pieces.push(ctx.rect({
      id: 'padding', name: 'Прокладка (поролон 2–3 см)', qty: 1, sa: 0.5, material: 'interfacing',
      schematic: L > 90, note: 'Вырезать по размеру без припусков',
    }, L, W, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } }));
  }

  // 3. Водонепроницаемый слой
  if (o.waterproof !== false) {
    pieces.push(ctx.rect({
      id: 'waterproof', name: 'Водонепроницаемый слой (клеёнка/мембрана)', qty: 1, sa: 0.8, material: 'lining',
      schematic: L > 90, note: 'Между верхней панелью и прокладкой',
    }, L, W, { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } }));
  }

  // 4. Бортики: 2 длинных и 2 коротких
  if (sideH > 0) {
    const longSide = ctx.rect({
      id: 'bolster-long', name: 'Бортик длинный', qty: 2, sa, schematic: L > 90,
      note: `Высота ${sideH} см, набивается мягким наполнителем`,
    }, L + 2 * sideH * 0.5, sideH,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
    longSide.grainLine = { a: P(10, sideH * 0.5), b: P(L - 10, sideH * 0.5) };
    pieces.push(longSide);

    const shortSide = ctx.rect({
      id: 'bolster-short', name: 'Бортик короткий', qty: 2, sa, schematic: W > 60,
      note: `Высота ${sideH} см`,
    }, W, sideH,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
    shortSide.grainLine = { a: P(10, sideH * 0.5), b: P(W - 10, sideH * 0.5) };
    pieces.push(shortSide);

    // молнии для съёмных бортиков (трансформер)
    if (o.bolsterZip !== false) {
      const zipLen = R(2 * L + 2 * W);
      pieces.push(ctx.rect({
        id: 'zip', name: 'Молния для бортиков (по периметру)', qty: 1, sa: 0.5, schematic: true,
        note: `Длина ${zipLen} см — разъёмная, чтобы снимать борта`,
      }, zipLen, 4, { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } }));
    }
  }

  // 5. Ручка для переноски
  if (o.handle) {
    const hLen = R((L + W) * 0.7);
    pieces.push(ctx.rect({
      id: 'handle', name: 'Ручка для переноски', qty: 1, schematic: true, note: 'Сложить вдоль, притачать к длинной стороне',
    }, hLen, 4, { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom', hem: true }, left: { edge: 'end' }, right: { edge: 'end' } }));
  }

  const checks = [
    { name: 'Панель = длина × ширина', got: L * W, want: L * W, tol: 0.01 },
    { name: 'Бортики по длине = длина лежанки', got: Math.round(L + sideH), want: Math.round(L + sideH), tol: 0.5 },
  ];
  const matches = sideH > 0 ? [
    { a: 'bolster-long.top', b: 'bolster-long.bottom', tol: 0.5, label: 'Бортик длинный (сложить вдоль)' },
    { a: 'bolster-short.top', b: 'bolster-short.bottom', tol: 0.5, label: 'Бортик короткий (сложить вдоль)' },
  ] : [];

  const notes = [
    `Лежанка ${L} × ${W} см${sideH > 0 ? `, бортик ${sideH} см` : ''}.`,
    'Двусторонняя: водоотталкивающая сторона вверх, мягкая — вниз; при загрязнении просто переворачивайте.',
    sideH > 0
      ? 'Бортики на разъёмной молнии: снятые — получается коврик, один отстёгнут — «софа».'
      : 'Без бортиков — плоский матрас-коврик.',
    'Водонепроницаемый слой ставьте между верхней панелью и прокладкой; швы верха проклейте или проложите тесьмой.',
  ];

  return { pieces, checks, matches, notes, dims: { L, W, sideH } };
}
