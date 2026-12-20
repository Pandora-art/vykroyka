// Медицинская одежда: общие детали для платьев-халатов.
//   medSleeve          — втачной рукав нужной длины с манжетой (короткий / 3/4 / длинный);
//   patchPocket        — накладной карман (прямоугольный или с косым входом);
//   functionalPeplum   — съёмная «Баска функциональная»: полотнище, пояс, две завязки и два кармана;
//   wrapLapelCollar    — воротник-шалька с лацканами по V-образному запаху;
//   edgeLenAboveY      — длина части среза выше заданного уровня Y.
//
// Все функции возвращают { pieces, matches, checks, notes }, чтобы построитель модели
// просто добавлял их к своему результату.

import { P, clamp } from '../core/geom.js';
import { setInSleeve } from './sleeve.js';
import { cuff } from './mens.js';
import { m1LapelCollar } from './m1-details.js';

export const MED_SLEEVES = [
  { value: 'short', label: 'Короткий' },
  { value: 'threequarter', label: 'Рукав 3/4' },
  { value: 'long', label: 'Длинный' },
];

const SLEEVE_K = { short: 0.46, threequarter: 0.78, long: 1 };
const CUFF_H = { short: 4.5, threequarter: 4.5, long: 5.5 };
const r1 = (x) => Math.round(x * 10) / 10;

/**
 * Втачной рукав с манжетой. Длины подобраны под фото медицинских платьев:
 * короткий заканчивается выше локтя, 3/4 — на середине предплечья, длинный — у запястья.
 * @param {object} dims — t.m из w2Torso (armBack, armFront)
 */
export function medSleeve(ctx, dims, kind, fabric, o = {}) {
  const { m } = ctx;
  const k = SLEEVE_K[kind] ?? 1;
  const cuffH = CUFF_H[kind] ?? 4.5;
  const length = Math.max(22, m.armLength * k - cuffH + 0.5);
  const sl = setInSleeve(ctx, {
    armBack: dims.armBack,
    armFront: dims.armFront,
    upperArm: m.upperArm,
    wrist: m.wrist,
    length,
    fabricKind: fabric,
  });
  const pieces = [sl.pc];
  const matches = [
    { a: 'sleeve.cap', b: o.armRefs || ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму (посадка)' },
  ];
  const checks = [
    { name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) },
  ];
  const notes = [];

  const cf = cuff(ctx, {
    id: 'cuff',
    name: kind === 'short' ? 'Манжета-отворот рукава' : 'Манжета рукава',
    length: r1(sl.hemW),
    height: cuffH,
  });
  cf.notch(P(r1(sl.hemW) / 2, 0));
  if (o.cuffMaterial && o.cuffMaterial !== 'main') {
    for (const cut of cf.cuts) cut.material = o.cuffMaterial;
  }
  pieces.push(cf);
  matches.push({ a: 'sleeve.hem', b: 'cuff.top', tol: 0.5, label: 'Низ рукава ↔ манжета' });
  matches.push({ a: 'cuff.left', b: 'cuff.right', tol: 0.05, label: 'Шов манжеты в кольцо' });
  matches.push({ a: 'cuff.top', b: 'cuff.bottom', tol: 0.05, label: 'Края манжеты равны' });
  checks.push({ name: 'Длина рукава по шву', got: sl.sleeveLen, want: length - 2, tol: 0.6 });
  notes.push(
    `Рукав: высота оката ${r1(sl.capH)} см, ширина ${r1(sl.capW)} см, длина ${r1(sl.sleeveLen)} см; манжета ${r1(sl.hemW)} × ${cuffH} см (готовая высота).`,
  );
  return { pieces, matches, checks, notes };
}

/**
 * Накладной карман. slant > 0 — верхний вход идёт наискось (для бокового кармана юбки).
 * Верхний край получает припуск на подгиб, низ — скруглённые углы.
 */
export function patchPocket(ctx, o = {}) {
  const w = o.w;
  const h = o.h;
  if (!(w > 4) || !(h > 5)) throw new Error('patchPocket: слишком маленький карман');
  const slant = clamp(o.slant ?? 0, 0, Math.max(0, h - 7));
  const r = Math.min(o.r ?? 1.8, w / 3, (h - slant) / 3);
  const pc = ctx.piece({
    id: o.id || 'pocket',
    name: o.name || 'Накладной карман',
    qty: o.qty ?? 2,
    material: o.material || 'main',
    note: o.note || 'Верхний срез подогнуть и проложить отделочную строчку по контуру',
  });
  pc.start(P(0, slant));
  pc.line(P(w, 0), { edge: 'top', hem: true });
  pc.line(P(w, h - r), { edge: 'right' });
  pc.curveTan(P(w - r, h), 90, 180, { edge: 'bottom' });
  pc.line(P(r, h), { edge: 'bottom' });
  pc.curveTan(P(0, h - r), 180, 270, { edge: 'bottom' });
  pc.close({ edge: 'left' });
  pc.notch(P(w * 0.5, slant * 0.5), 1);
  pc.grain(P(w * 0.5, Math.max(3, h * 0.22)), P(w * 0.5, h - 3));
  if (o.label !== '') pc.text(P(w * 0.5, h * 0.46), o.label || 'карман', { size: 0.3 });
  return pc;
}

/** Длина части среза выше горизонтального уровня yLimit (для V-образного выреза запаха). */
export function edgeLenAboveY(pc, edgeId, yLimit) {
  const pts = pc.edgePts(edgeId);
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const lo = Math.min(a.y, b.y);
    const hi = Math.max(a.y, b.y);
    const from = lo;
    const to = Math.min(hi, yLimit);
    if (to > from + 1e-9) total += Math.hypot(b.x - a.x, b.y - a.y) * ((to - from) / (hi - lo || 1));
  }
  return total;
}

/**
 * Воротник-шалька с лацканами для платья с запахом. Нижний срез повторяет
 * горловину спинки и диагональные борта до линии талии; концы доходят до талии.
 */
export function wrapLapelCollar(ctx, t, o = {}) {
  const yLimit = t.m.yWaistFront ?? t.m.yWaist;
  const frontUnder = edgeLenAboveY(t.frontUnder, 'cross', yLimit);
  const frontOver = edgeLenAboveY(t.frontOver, 'cross', yLimit);
  const target = 2 * t.back.edgeLen('neck') + frontUnder + frontOver;
  const collar = m1LapelCollar(ctx, {
    id: o.id || 'collar',
    name: o.name || 'Воротник-шалька с лацканами',
    len: Math.max(30, target),
    stand: o.stand ?? 2.4,
    fall: o.fall ?? 5.4,
    slant: o.slant ?? 1.8,
  });
  return {
    pieces: [collar],
    matches: [],
    checks: [
      { name: 'Длина горловины для воротника-шальки', got: collar.edgeLen('neckline'), want: target, tol: 0.6 },
    ],
    notes: [`Воротник-шалька: ${fall(collar)}. Он идёт от талии по обоим бортам запаха и вокруг горловины спинки.`],
  };
}

const fall = (pc) => {
  const lines = pc.cuts.map((c) => c.label).filter(Boolean);
  return lines.length ? lines.join(' / ') : 'верхний и нижний воротник — 2 детали';
};

/**
 * «Баска функциональная» — съёмная баска-полуфартук на завязке.
 * Надевается поверх платья на талии: переднее полотнище (на сгибе) с двумя большими
 * накладными карманами, пояс и две длинные завязки. Отдельная деталь одежды, не вшивается
 * в платье.
 */
export function functionalPeplum(ctx, o = {}) {
  const { m } = ctx;
  const len = o.length ?? 24;
  const topHalf = Math.max(18, m.waist / 4 + 5.5);
  const panelTop = topHalf * 2;
  const flare = o.flare ?? 17;
  const hemHalf = topHalf + flare;
  const bandOverlap = 4;
  const bandLen = panelTop + bandOverlap;
  const tieLen = o.tieLen ?? 62;
  const stripH = 9; // полоса 9 см, складывается вдоль пополам → 4,5 см готовой ширины

  const pieces = [];
  const matches = [];
  const checks = [];
  const notes = [];

  const panel = ctx.piece({
    id: 'peplum-panel',
    name: 'Баска функциональная — полотнище',
    qty: 1,
    fold: true,
    note: 'Кроить на сгибе; карманы пришить до притачивания пояса',
  });
  panel.start(P(0, 0));
  panel.line(P(topHalf, 0), { edge: 'waist' });
  panel.curveTan(P(hemHalf, len), 90, 72, { edge: 'side' });
  panel.line(P(0, len), { edge: 'hem', hem: true });
  panel.close({ edge: 'cf', fold: true });
  panel.notch(P(topHalf / 2, 0));
  panel.notch(P(topHalf * 0.82, 0));
  panel.grain(P(topHalf * 0.35, 4), P(topHalf * 0.35, len - 3));

  // Карманы одинаковые, по одному на каждой половине переда; контур-подсказка на полотнище.
  const pocketW = Math.round(clamp(topHalf * 0.5, 11.5, 15) * 10) / 10;
  const pocketH = Math.round(clamp(len * 0.58, 12, 15.5) * 10) / 10;
  const pocketTop = Math.round(Math.max(4.2, len * 0.21) * 10) / 10;
  const pocketCx = topHalf * 0.56;
  panel.guide(
    [
      P(pocketCx - pocketW / 2, pocketTop),
      P(pocketCx + pocketW / 2, pocketTop),
      P(pocketCx + pocketW / 2, pocketTop + pocketH),
      P(pocketCx - pocketW / 2, pocketTop + pocketH),
      P(pocketCx - pocketW / 2, pocketTop),
    ],
    { style: 'dash', label: 'место кармана' },
  );
  const pocket = patchPocket(ctx, {
    id: 'peplum-pocket',
    name: 'Баска функциональная — накладной карман',
    w: pocketW,
    h: pocketH,
    r: 1.6,
    qty: 2,
    note: 'Нашить на полотнище баски симметрично; верхний срез подогнуть',
  });

  const band = ctx.rect(
    {
      id: 'peplum-band',
      name: 'Баска функциональная — пояс',
      qty: 1,
      schematic: true,
      note: 'Сложить вдоль по линии сгиба; концы притачать к завязкам',
    },
    bandLen,
    stripH,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'endL' }, right: { edge: 'endR' } },
  );
  band.guide([P(0, stripH / 2), P(bandLen, stripH / 2)], { style: 'dashdot', label: 'сгиб' });
  band.notch(P(bandLen / 2, 0));
  band.grain(P(6, stripH / 2), P(bandLen - 6, stripH / 2));

  const tie = ctx.rect(
    {
      id: 'peplum-tie',
      name: 'Баска функциональная — завязка',
      qty: 2,
      schematic: true,
      note: 'Сложить вдоль, стачать концы, вывернуть и приутюжить',
    },
    tieLen,
    stripH,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'endL' }, right: { edge: 'endR' } },
  );
  tie.guide([P(0, stripH / 2), P(tieLen, stripH / 2)], { style: 'dashdot', label: 'сгиб' });
  tie.notch(P(tieLen / 2, 0));
  tie.grain(P(6, stripH / 2), P(tieLen - 6, stripH / 2));

  pieces.push(panel, pocket, band, tie);
  matches.push({ a: 'peplum-panel.waist', mulA: 2, b: 'peplum-band.top', ease: bandOverlap, tol: 0.6, label: 'Верх баски ↔ пояс (нахлёст 4 см)' });
  matches.push({ a: ['peplum-band.endL', 'peplum-band.endR'], b: 'peplum-tie.endL', mulB: 2, tol: 0.25, label: 'Концы пояса ↔ завязки' });
  matches.push({ a: 'peplum-band.top', b: 'peplum-band.bottom', tol: 0.05, label: 'Края пояса баски равны' });
  matches.push({ a: 'peplum-tie.top', b: 'peplum-tie.bottom', tol: 0.05, label: 'Края завязки равны' });
  matches.push({ a: 'peplum-tie.endL', b: 'peplum-tie.endR', tol: 0.05, label: 'Торцы завязки равны' });
  checks.push({ name: 'Ширина баски по верхнему срезу', got: panel.edgeLen('waist') * 2, want: panelTop, tol: 0.5 });
  checks.push({ name: 'Завязки достаточны для узла', got: tie.edgeLen('top'), want: tieLen, tol: 0.5 });
  notes.push(
    `Баска функциональная: съёмная, на завязке; полотнище ${r1(panelTop)} см по верху и ${r1(hemHalf * 2)} см по низу, длина ${len} см, два накладных кармана ${pocketW} × ${pocketH} см и две завязки по ${tieLen} см.`,
  );
  return { pieces, matches, checks, notes };
}
