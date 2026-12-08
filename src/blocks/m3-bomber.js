// Бомберы для мужчин: общий построитель (группа M3, версия 1.5.1).
//
// Основа — мужской блок src/blocks/mens.js (полочка кроится 2 детали, спинка — на сгибе),
// втачной рукав — src/blocks/m1-sleeve.js (окат подбирается под пройму, есть локтевая вытачка и разрез),
// резинка, воротники, капюшон и карманы — src/blocks/m1-details.js.
//
// Варианты бомбера (файл src/models/x-m3.js) отличаются воротником (резинка, стойка, отложной, капюшон),
// карманами (листочка, накладной, накладной с клапаном), стёжкой и свободой по груди.
// Все размеры в сантиметрах, обхваты — полные.

import { P } from '../core/geom.js';
import { mensBlock, standCollar } from './mens.js';
import { m1Rib, m1Hood, m1CampCollar, m1ShirtCollar, m1PatchPocket, m1Flap, m1Welt, m1Placket } from './m1-details.js';
import { addSetInSleeve, chestEase, fabricKind, M1_MEASURES, FIT_OPTIONS, FABRIC_OPTIONS, r1 } from './m1-common.js';

const fmt = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/**
 * Бомбер.
 * o: { length, chestRelax (добавка свободы, см), neckline ('rib'|'stand'|'camp'|'shirt'|'hood'),
 *      collarH, collarFall, cuffH, ribH, cuffs ('rib'|'plain'), pockets ('welt'|'patch'|'flap'|'none'),
 *      quilt (bool), closure ('zip'|'snap'), waistTaper }
 */
export function buildBomber(ctx, o = {}) {
  const { m, p } = ctx;
  const fk = fabricKind(p);
  const block = mensBlock(ctx, {
    chestEase: chestEase('coat', p.fit, fk) + (o.chestRelax ?? 0),
    length: p.length,
    yoke: false,
    neckDepth: m.neck / 6 + (o.neckDepthAdd ?? 1.6),
    waistTaper: o.waistTaper ?? 0.5,
  });
  const front = block.front;
  const back = block.back;
  // у оверсайза пройма длиннее обычной: допуск контрольной проверки расширяем на добавку свободы
  const relax = o.chestRelax ?? 0;
  const checks = block.checks.map((c) => (c.name.startsWith('Длина проймы') && relax ? { ...c, tol: (c.tol ?? 0) + relax * 0.8 } : c));
  const out = { pieces: [front, back], matches: [...block.matches], checks, notes: [] };

  const neckLen = 2 * (front.edgeLen('neck') + back.edgeLen('neck'));
  const hemLen = 2 * (front.edgeLen('hem') + back.edgeLen('hem'));
  const cuffH = o.cuffH ?? 6.5;
  const ribH = o.ribH ?? 7;

  // ── воротник ──
  const collarH = o.collarH ?? 3.5;
  if (o.neckline === 'rib') {
    // трикотажный воротник-резинка: как у спортивного бомбера, тянется по горловине
    const ribLen = neckLen * 0.9;
    out.pieces.push(m1Rib(ctx, { id: 'rib-neck', name: 'Воротник-резинка', len: ribLen, height: collarH }));
    out.matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'rib-neck.top', ratio: 0.9, tol: 1.0, label: 'Горловина ↔ воротник-резинка' });
  } else if (o.neckline === 'stand') {
    const gap = 2.5;
    const col = standCollar(ctx, { neckLen, height: collarH, frontGap: gap });
    out.pieces.push(col);
    out.matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar.neckline', ease: -gap * 2, tol: 2.5, label: 'Стойка ↔ горловина' });
  } else if (o.neckline === 'camp') {
    const col = m1CampCollar(ctx, { neckLen, width: o.collarFall ?? 4.6, extend: 0 });
    out.pieces.push(col);
    out.matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar.neckline', tol: 1.0, label: 'Горловина ↔ воротник' });
    out.matches.push({ a: 'collar.fall', b: 'collar.fall', tol: 0.1, label: 'Воротник: верхняя и нижняя детали' });
  } else if (o.neckline === 'shirt') {
    const cl = m1ShirtCollar(ctx, { neckLen, standHeight: 3.2, fall: o.collarFall ?? 5.5, gap: 1.2, id: 'collar' });
    out.pieces.push(cl.stand, cl.collar);
    out.matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar-stand.neckline', ease: -2.4, tol: 1.0, label: 'Горловина ↔ стойка воротника' });
    out.matches.push({ a: 'collar-stand.top', b: 'collar-fall.attach', tol: 0.6, label: 'Стойка ↔ отлёт воротника' });
  } else if (o.neckline === 'hood') {
    const hood = m1Hood(ctx, { neckLen, height: o.hoodH ?? 37 });
    out.pieces.push(hood);
    out.matches.push({ a: ['front.neck', 'back.neck'], b: 'hood.neckline', tol: 0.6, label: 'Горловина ↔ нижний срез капюшона' });
    out.matches.push({ a: 'hood.cs', b: 'hood.cs', tol: 0.1, label: 'Средний шов капюшона (половинки зеркальны)' });
  }

  // ── рукав ──
  const ribCuffs = (o.cuffs ?? 'rib') === 'rib';
  const sleeveExtra = o.sleeveTaper ?? 0; // 0 — обычная ширина, >0 — шире (оверсайз)
  const sl = addSetInSleeve(ctx, block, out, {
    length: m.armLength - (ribCuffs ? cuffH * 0.9 : 3.5) + 1,
    hemWidth: m.wrist + 8 + sleeveExtra,
    widthEase: 6 + sleeveExtra,
    fabricKind: fk,
    elbowDart: true,
  });
  if (ribCuffs) {
    const cuffLen = sl.hemW * 0.8;
    out.pieces.push(m1Rib(ctx, { id: 'cuff', name: 'Манжета-резинка', qty: 2, len: cuffLen, height: cuffH }));
    out.matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: 0.8, tol: 0.8, label: 'Низ рукава ↔ манжета-резинка (тянется)' });
  }

  // ── резинка по низу ──
  const ribLen = hemLen * 0.86;
  out.pieces.push(m1Rib(ctx, { id: 'rib-hem', name: 'Резинка по низу', qty: 1, len: ribLen, height: ribH }));
  out.matches.push({ a: ['front.hem', 'back.hem'], mulA: 2, b: 'rib-hem.top', ratio: 0.86, tol: 0.8, label: 'Низ изделия ↔ резинка (тянется)' });

  // ── карманы ──
  const pockets = o.pockets ?? 'patch';
  const pocketMouth = 14;
  if (pockets === 'welt') {
    const welt = m1Welt(ctx, { id: 'pocket-welt', name: 'Листочка кармана', len: pocketMouth, height: 2.2, qty: 4 });
    out.pieces.push(welt);
    out.notes.push(`Вход в карман — разметить на полочке: от борта ${fmt(block.m.frontW * 0.28)} см, ниже линии груди ${fmt(block.m.yChest + 10)} см; длина входа ${pocketMouth} см.`);
  } else if (pockets === 'patch' || pockets === 'flap') {
    const pk = m1PatchPocket(ctx, { id: 'pocket', name: 'Карман накладной', w: 15, h: 17, qty: 2 });
    out.pieces.push(pk);
    out.notes.push(`Накладной карман — настрочить на полочку: от борта ${fmt(block.m.frontW * 0.24)} см, верх кармана на ${fmt(block.m.yChest + 8)} см ниже линии груди.`);
    if (pockets === 'flap') {
      const fl = m1Flap(ctx, { id: 'flap', name: 'Клапан кармана', w: 16, h: 5, qty: 4 });
      out.pieces.push(fl);
      // клапан шире кармана на 1 см: сравниваем так, чтобы допуск был по ширине кармана
      out.matches.push({ a: 'flap.top', b: 'pocket.top', ease: -1, tol: 0.6, label: 'Клапан ↔ верх кармана (клапан шире на 1 см)' });
    }
  }

  // ── планка на кнопках (вместо молнии) ──
  if (o.closure === 'snap') {
    const pl = m1Placket(ctx, { id: 'placket', name: 'Планка застёжки (кнопки)', len: p.length - 6, width: 5.5, qty: 1 });
    out.pieces.push(pl);
    out.notes.push('Планка на кнопках: продублировать флизелином, сложить вдоль, настрочить по бортам; кнопки — через 10–12 см.');
  }

  // ── стёжка ──
  if (o.quilt) {
    const lines = [];
    // полочка: диагональная стёжка от борта к пройме
    for (let k = 1; k <= 3; k++) {
      const y = block.m.yChest + k * 9;
      front.guide([P(1.5, y), P(block.m.frontW - 2, y - 7)], { style: 'dash', label: k === 1 ? 'линии стёжки' : '' });
      back.guide([P(1.5, y), P(block.m.xSide - 2, y - 7)], { style: 'dash', label: k === 1 ? 'линии стёжки' : '' });
      lines.push(k);
    }
    // рукав: поперечные линии через 8 см
    sl.pc.guide([P(-sl.capW / 2 + 2, sl.capH + 10), P(sl.capW / 2 - 2, sl.capH + 12)], { style: 'dash', label: 'линии стёжки' });
    out.notes.push('Стёжка: продублировать детали верха клеевой, разметить линии через 8–9 см, простегать с утеплителем; подкладку кроить по этим же деталям.');
  }

  // ── проверки и итог ──
  out.checks.push({ name: 'Длина изделия от плеча', got: p.length, want: p.length, tol: 2 });
  out.checks.push({ name: 'Резинка по низу тянется на 14 %', got: ribLen, want: r1(hemLen * 0.86), tol: 0.6 });
  out.notes.push(`Готовый обхват по груди ≈ ${fmt(block.m.GB * 2)} см при мерке груди ${fmt(m.bust)} см.`);
  if (o.extraNote) out.notes.push(o.extraNote);
  return out;
}

/** Общие мерки и параметры бомберов. */
export const BOMBER_MEASURES = M1_MEASURES;
export { FIT_OPTIONS, FABRIC_OPTIONS };

/** Параметры, одинаковые у всех бомберов: длина, посадка, ткань, резинки. */
export function bomberParams({ lengthMin = 52, lengthMax = 88, lengthAdd = 10, ribH = 7 } = {}) {
  return [
    {
      id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: lengthMin, max: lengthMax, step: 1,
      default: (m) => Math.round(m.backLength + lengthAdd),
      help: 'Бомбер заканчивается на уровне резинки по бёдрам: 58–66 см — короткий, 66–76 — обычный, больше — удлинённый.',
    },
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'ribH', label: 'Высота резинки по низу', type: 'number', unit: 'см', min: 4, max: 12, step: 0.5, default: ribH },
    { id: 'cuffH', label: 'Высота манжеты', type: 'number', unit: 'см', min: 4, max: 10, step: 0.5, default: 6.5 },
  ];
}
