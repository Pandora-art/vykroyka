// Медицинская одежда — шесть женских платьев-халатов по фотографиям пользователя.
//
// Модели построены на двух проверенных основах:
//   • платье-рубашка с отрезной талией и юбкой в сборку (фото с коротким и длинным рукавом);
//   • платье с запахом (V-вырез, рукав 3/4, пояс-завязка, воротник-шалька, контрастный кант).
// У каждой модели есть необязательная «Баска функциональная» — съёмная баска-полуфартук на завязке
// с двумя накладными карманами (src/blocks/medical.js, functionalPeplum).

import { P } from '../core/geom.js';
import { w2Torso, w2Tie, w2Facing } from '../blocks/w2-torso.js';
import { m1ShirtCollar } from '../blocks/m1-details.js';
import { placket } from '../blocks/mens.js';
import {
  MED_SLEEVES, medSleeve, patchPocket, functionalPeplum, wrapLapelCollar,
} from '../blocks/medical.js';

const r1 = (x) => Math.round(x * 10) / 10;
const MEASURES = ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'];

const PEPLUM_HELP = 'Добавляет съёмную баску на завязке: переднее полотнище с двумя накладными карманами, пояс и две завязки. Надевается поверх платья на талии. Во вкладке «Фото» появится отдельная иллюстрация баски без модели.';
const PEPLUM_STEP = 'Баска функциональная (если включена): пришейте накладные карманы к полотнищу, стачайте пояс с завязками и притачайте полотнище к поясу. Наденьте баску поверх платья и завяжите сзади.';
const PEPLUM_PARAM = { id: 'functionalPeplum', label: 'Баска функциональная', type: 'bool', default: false, help: PEPLUM_HELP };

const lengthParam = (factor, help) => ({
  id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 86, max: 118, step: 1,
  default: (m) => Math.round(m.height * factor), help,
});
const sleeveParam = (def) => ({ id: 'sleeve', label: 'Рукав', type: 'select', options: MED_SLEEVES, default: def });
const fullnessParam = (def = 1.6) => ({
  id: 'fullness', label: 'Пышность юбки', type: 'number', unit: '×', min: 1.25, max: 2.2, step: 0.1, default: def,
  help: 'Во сколько раз верх юбки шире линии талии. 1,4 — умеренная сборка, 2,0 — пышная.',
});
const tieParam = (def, label = 'Пояс-завязка в комплекте', help = '') => ({
  id: 'tieBelt', label, type: 'bool', default: def,
  help: help || 'Длинный пояс из основной ткани; завязывается на талии. Можно отключить и носить платье без пояса.',
});
const collarParam = (def) => ({
  id: 'collar', label: 'Воротник-шалька с лацканами', type: 'bool', default: def,
  help: 'Широкий отложной воротник, переходящий в лацканы по краям запаха. Для V-образного выреза без воротника снимите галочку.',
});

function medicalInfo(o) {
  return {
    ...o,
    steps: [...o.steps, PEPLUM_STEP],
  };
}

/** Добавляет результат вспомогательного построителя к общему результату модели. */
function add(out, part) {
  if (part.pieces) out.pieces.push(...part.pieces);
  if (part.matches) out.matches.push(...part.matches);
  if (part.checks) out.checks.push(...part.checks);
  if (part.notes) out.notes.push(...part.notes);
  return part;
}

/** Пояс-завязка из основной или контрастной ткани (длинная полоса со сгибом). */
function addTie(ctx, out, o = {}) {
  const width = o.width ?? 4;
  const length = Math.round(ctx.m.waist + 72);
  const tie = w2Tie(ctx, {
    id: 'tie',
    name: o.name || 'Пояс-завязка',
    length,
    width,
    note: o.material === 'contrast'
      ? `Контрастная лента: длина ${length} см, ширина ${width} см в готовом виде`
      : `Длина ${length} см, ширина ${width} см в готовом виде`,
  });
  if (o.material === 'contrast') for (const cut of tie.cuts) cut.material = 'contrast';
  out.pieces.push(tie);
  out.matches.push({ a: 'tie.top', b: 'tie.top', tol: 0.01, label: 'Длинный шов пояса' });
  out.checks.push({ name: 'Длина пояса достаточна для узла', got: tie.edgeLen('top'), want: length, tol: 0.5 });
  out.notes.push(`Пояс-завязка: ${length} × ${width} см, сложить вдоль и вывернуть.`);
  return tie;
}

/** Контрастный кант вдоль обоих бортов запаха. */
function addWrapTrim(ctx, t, out, width = 2.4) {
  const len = r1(t.frontUnder.edgeLen('cross'));
  const h = width * 2;
  const trim = ctx.rect(
    {
      id: 'trim', name: 'Кант по бортам запаха', qty: 2, schematic: true, material: 'contrast',
      note: `Готовая ширина ${width} см; сложить вдоль по линии сгиба, притачать к борту`,
    },
    len, h,
    { top: { edge: 'attach' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'endL' }, right: { edge: 'endR' } },
  );
  trim.guide([P(0, width), P(len, width)], { style: 'dashdot', label: 'сгиб' });
  trim.notch(P(len / 2, 0));
  trim.grain(P(6, width), P(len - 6, width));
  out.pieces.push(trim);
  out.matches.push({ a: ['front-under.cross', 'front-over.cross'], b: 'trim.attach', mulB: 2, tol: 1.0, label: 'Кант бортов ↔ запах' });
  out.matches.push({ a: 'trim.endL', b: 'trim.endR', tol: 0.05, label: 'Концы канта равны' });
  out.notes.push(`Контрастный кант: 2 полосы ${len} × ${r1(h)} см (готовая ширина ${width} см).`);
}

/** Обтачка бортов и горловины спинки для запаха без контрастного канта. */
function addWrapFacing(ctx, t, out) {
  const len = r1(t.frontUnder.edgeLen('cross') + t.frontOver.edgeLen('cross') + 2 * t.back.edgeLen('neck'));
  const facing = w2Facing(ctx, { id: 'facing', name: 'Обтачка бортов и горловины спинки', length: len, width: 3.5 });
  out.pieces.push(facing);
  out.matches.push({
    a: ['front-under.cross', 'front-over.cross', 'back.neck', 'back.neck'],
    b: 'facing.top', tol: 0.9, label: 'Обтачка ↔ борта и горловина спинки',
  });
  out.notes.push(`Обтачка бортов и горловины: ${len} см полосой, кроить по косой.`);
}

function addShirtFinish(ctx, out, t, o = {}) {
  const { m, p } = ctx;

  // Воротник рубашечного типа: стойка + отлёт, нижний срез по горловине.
  const gap = o.collarGap ?? 2.2;
  const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
  const collar = m1ShirtCollar(ctx, {
    neckLen, gap, standHeight: 3.2, fall: 4.6, id: 'collar',
  });
  out.pieces.push(collar.stand, collar.collar);
  out.matches.push({
    a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar-stand.neckline', ease: -2 * gap, tol: 1.0,
    label: 'Стойка воротника ↔ горловина',
  });
  out.matches.push({ a: 'collar-stand.top', b: 'collar-fall.attach', tol: 0.6, label: 'Отлёт воротника ↔ стойка' });

  // Накладная планка с пуговицами (у модели с длинным рукавом застёжка скрыта в боковом шве).
  if (o.placket !== false) {
    const plen = r1(Math.max(16, t.m.yBottom - 6));
    const pl = placket(ctx, { length: plen, width: 7 });
    const buttons = o.buttons ?? 7;
    for (let i = 0; i < buttons; i++) {
      // Планка — горизонтальная полоса: её длина идёт по X, ширина 7 см — по Y.
      // Пуговицы располагаем вдоль длины по центру ширины, не выводим точки в пустое место листа.
      const x = r1(4 + ((plen - 8) * (buttons === 1 ? 0.5 : i / (buttons - 1))));
      pl.button(P(x, 3.5));
    }
    out.pieces.push(pl);
    out.matches.push({ a: 'placket.top', b: 'placket.bottom', tol: 0.05, label: 'Длинные края планки равны' });
    out.matches.push({ a: 'placket.left', b: 'placket.right', tol: 0.05, label: 'Торцы планки равны' });
  }

  add(out, medSleeve(ctx, t.m, p.sleeve || o.sleeve || 'short', 'woven', {
    armRefs: ['front.armhole', 'back.armhole'],
  }));

  if (p.tieBelt) addTie(ctx, out, { width: o.tieWidth ?? 4 });
  if (p.functionalPeplum) add(out, functionalPeplum(ctx));
  return out;
}

/** Платье-рубашка с отрезной талией и отдельной юбкой в сборку (фото A, B). */
function buildSkirtedShirtDress(ctx, o = {}) {
  const { m, p } = ctx;
  const wy = Math.max(30, m.backLength - 1);
  const waistEase = o.waistEase ?? 4;
  const t = w2Torso(ctx, {
    chestEase: o.chestEase ?? 6, waistEase, hipEase: 4,
    waistY: wy, length: wy, bottom: 'seam',
    neckShape: 'round', neckFrontDepth: o.neckDepth ?? 7.5,
    darts: true, frontDarts: true, flare: 0,
  });
  const out = {
    pieces: [t.back, t.front],
    matches: [...t.matches],
    checks: [...t.checks],
    notes: [...t.notes],
  };

  const rawWaist = 2 * (t.front.edgeLen('waist') + t.back.edgeLen('waist'));
  const fullness = p.fullness ?? o.fullness ?? 1.6;
  const skirtTop = rawWaist * fullness;
  const panelW = skirtTop / 2;
  const skirtH = Math.max(25, p.length - t.m.yBottom);
  if (o.alineSkirt) {
    // Юбка А-силуэта без сборки: два одинаковых полотнища (перед и спинка),
    // встречная складка по центру переда и втачные боковые карманы.
    const flare = o.alineFlare ?? 11;
    const alineTop = rawWaist / 2;
    const skirt = ctx.piece({
      id: 'skirt', name: 'Юбка А-силуэта (полотнище)', qty: 2,
      note: 'Перед и спинка; на переде — встречная складка по центру, в боковых швах — карманы',
    });
    skirt.start(P(0, 0));
    skirt.line(P(alineTop, 0), { edge: 'top' });
    skirt.line(P(alineTop + flare, skirtH), { edge: 'side2' });
    skirt.line(P(flare, skirtH), { edge: 'hem', hem: true });
    skirt.close({ edge: 'side1' });
    skirt.notch(P(alineTop / 2, 0));
    skirt.notch(P(alineTop / 2, skirtH), 2);
    skirt.notch(P((alineTop + flare) / 2, skirtH));
    skirt.grain(P(alineTop * 0.3, 5), P(alineTop * 0.3 + flare * 0.2, skirtH - 5));
    skirt.text(P(alineTop * 0.64, Math.min(10, skirtH * 0.12)), 'перед — со складкой', { size: 0.38 });

    if (p.pockets) {
      const ya = skirtH * 0.08;
      const yb = skirtH * 0.27;
      const xa = alineTop + flare * (ya / skirtH);
      const xb = alineTop + flare * (yb / skirtH);
      const inset = Math.min(4.5, alineTop * 0.16 + 1.2);
      skirt.guide([P(xa, ya), P(xb - inset, yb)], { style: 'solid', label: 'вход в карман' });
      skirt.notch(P(xa, ya), 1);
      skirt.dot(P(xb - inset, yb), { kind: 'cross', r: 0.35 });
      skirt.text(P(xb - inset - 5, yb + 1.5), 'вход в карман', { size: 0.3 });
    }
    out.pieces.push(skirt);
    out.matches.push({
      a: ['front.waist', 'back.waist'], mulA: 2, b: 'skirt.top', mulB: 2, tol: 0.8,
      label: 'Юбка ↔ лиф по талии',
    });
    out.matches.push({ a: 'skirt.side1', b: 'skirt.side2', tol: 0.05, label: 'Боковые срезы юбки' });
    out.checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom + skirtH, want: p.length, tol: 1.5 });
    out.notes.push(`Юбка А-силуэта: ${r1(alineTop)} см по талии, ${r1(alineTop + flare)} см по низу, высота ${r1(skirtH)} см, 2 полотнища.`);

    const pleatW = Math.round(Math.min(16, Math.max(10, alineTop * 0.3)) * 10) / 10;
    const pleat = ctx.rect(
      {
        id: 'box-pleat', name: 'Встречная складка переда', qty: 1,
        note: 'Вставить по центру переднего полотнища юбки; заложить складку глубиной 4–5 см',
      },
      pleatW, skirtH,
      { top: { edge: 'top' }, bottom: { edge: 'hem', hem: true }, left: { edge: 'fold', fold: true }, right: { edge: 'fold', fold: true } },
    );
    pleat.guide([P(pleatW / 2, 0), P(pleatW / 2, skirtH)], { style: 'dashdot', label: 'середина складки' });
    pleat.notch(P(pleatW / 2, 0));
    pleat.grain(P(pleatW / 2, 4), P(pleatW / 2, skirtH - 4));
    out.pieces.push(pleat);
    out.notes.push(`Встречная складка: надставка ${r1(pleatW)} × ${r1(skirtH)} см, притачивается к центру переда юбки.`);

    if (p.pockets) {
      const bag = ctx.piece({
        id: 'pocket-bag', name: 'Мешковина бокового кармана', qty: 2, material: 'lining',
        note: 'Притачать к срезу входа в боковой шов юбки',
      });
      bag.start(P(0, 0));
      bag.line(P(16, 0), { edge: 'top' });
      bag.line(P(16, 13), { edge: 'side2' });
      bag.curveTan(P(8, 18), 90, 180, { edge: 'bottom' });
      bag.curveTan(P(0, 13), 180, 270, { edge: 'bottom' });
      bag.close({ edge: 'side1' });
      bag.notch(P(8, 0), 1);
      bag.grain(P(8, 3), P(8, 15));
      out.pieces.push(bag);
      out.notes.push('Боковые карманы: 2 мешковины из подкладочной ткани, вход — по разметке на боковом срезе юбки.');
    }
  } else {
    const skirt = ctx.rect(
      {
        id: 'skirt', name: 'Юбка (полотнище в сборку)', qty: 2, schematic: true,
        note: `Верх стянуть в сборку до ${r1(rawWaist / 2)} см; высота ${r1(skirtH)} см`,
      },
      panelW, skirtH,
      { top: { edge: 'top' }, bottom: { edge: 'hem', hem: true }, left: { edge: 'side1' }, right: { edge: 'side2' } },
    );
    for (const f of [0.25, 0.5, 0.75]) skirt.notch(P(panelW * f, 0));
    skirt.notch(P(panelW / 2, skirtH));
    skirt.grain(P(panelW * 0.25, skirtH * 0.25), P(panelW * 0.25, skirtH * 0.75));
    skirt.text(P(panelW * 0.5, Math.min(10, skirtH * 0.12)), 'сборка', { size: 0.38 });
    out.pieces.push(skirt);
    out.matches.push({
      a: ['front.waist', 'back.waist'], mulA: 2, b: 'skirt.top', mulB: 2, ratio: fullness, tol: 1.2,
      label: 'Юбка ↔ лиф по талии (сборка)',
    });
    out.matches.push({ a: 'skirt.side1', b: 'skirt.side2', tol: 0.05, label: 'Боковые срезы юбки' });
    out.checks.push({ name: 'Обхват юбки по верхнему срезу', got: skirtTop, want: rawWaist * fullness, tol: 0.5 });
    out.checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom + skirtH, want: p.length, tol: 1.5 });
    out.notes.push(`Юбка в сборку: 2 полотнища по ${r1(panelW)} см, высота ${r1(skirtH)} см, коэффициент ${fullness}.`);
  }

  addShirtFinish(ctx, out, t, { ...o, placket: !o.alineSkirt });
  return out;
}

/** Платье-халат с длинным рукавом, юбкой А-силуэта, встречной складкой и боковыми карманами (фото E). */
function buildTailoredShirtDress(ctx, o = {}) {
  return buildSkirtedShirtDress(ctx, { ...o, alineSkirt: true, sleeve: o.sleeve || 'long' });
}

/** Платье медицинское с запахом: чёрное (C), с кантом (D), с воротником (F). */
function buildWrapDress(ctx, o = {}) {
  const { m, p } = ctx;
  const t = w2Torso(ctx, {
    chestEase: o.chestEase ?? 6, waistEase: o.waistEase ?? 3, hipEase: 4,
    length: p.length, neckShape: 'v', frontSplit: 'wrap',
    overlap: o.overlap ?? 10, frontDarts: false, darts: true, flare: o.flare ?? 4,
  });
  const out = {
    pieces: [t.back, t.frontUnder, t.frontOver],
    matches: [...t.matches],
    checks: [...t.checks],
    notes: [...t.notes],
  };

  const hasTrim = !!(o.trimParam && p.contrastTrim);
  if (hasTrim) addWrapTrim(ctx, t, out, o.trimWidth ?? 2.4);
  else addWrapFacing(ctx, t, out);

  if (p.collar) add(out, wrapLapelCollar(ctx, t, {
    name: o.collarName || 'Воротник-шалька с лацканами', fall: o.collarFall ?? 5.4,
  }));

  add(out, medSleeve(ctx, t.m, p.sleeve || o.sleeve || 'threequarter', 'woven', {
    armRefs: ['front-under.armhole', 'back.armhole'],
    cuffMaterial: hasTrim ? 'contrast' : 'main',
  }));

  if (p.tieBelt) {
    addTie(ctx, out, {
      width: o.tieWidth ?? 4,
      name: hasTrim ? 'Контрастная лента-завязка' : 'Пояс-завязка',
      material: hasTrim ? 'contrast' : 'main',
    });
  } else {
    out.notes.push('Запах без пояса: зафиксируйте полочки потайным крючком или кнопкой на уровне талии.');
  }

  out.checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom, want: p.length, tol: 1.5 });
  if (p.functionalPeplum) add(out, functionalPeplum(ctx));
  return out;
}

const models = [
  {
    id: 'med-dress-classic',
    name: 'Платье медицинское классическое',
    category: 'medical-dresses',
    audience: ['women'],
    level: 2,
    summary: 'Платье-халат с отложным воротником, пуговицами, коротким рукавом и юбкой в сборку — по первому фото',
    measures: MEASURES,
    hem: 3,
    optionPhotos: ['functionalPeplum'],
    params: [
      lengthParam(0.59, 'От высшей точки плеча до низа. Для колена — примерно «рост / 2 + 14».'),
      sleeveParam('short'),
      fullnessParam(1.6),
      PEPLUM_PARAM,
    ],
    info: medicalInfo({
      fabrics: 'Поплин, саржа, плотный хлопок или медицинская смесовая ткань (хлопок/полиэстер). Материал должен держать форму и выдерживать частые стирки.',
      notions: 'Пуговицы 7–8 шт. диаметром 10–12 мм, клеевой флизелин для планки, стойки воротника и манжет, нитки в тон.',
      steps: [
        'Продублируйте флизелином планку, стойку и отлёт воротника, манжеты.',
        'Стачайте вытачки полочки и спинки, заутюжьте к центру.',
        'Стачайте плечевые швы, притачайте стойку воротника, затем отлёт.',
        'Стачайте боковые швы лифа, втачайте рукава и притачайте манжеты-отвороты.',
        'Верх юбки разделите на четыре части, соберите по талии и притачайте к лифу; шов заутюжьте вверх.',
        'Обработайте середину переда накладной планкой, разметьте петли, пришейте пуговицы.',
        'Подогните низ юбки и приутюжьте.',
      ],
    }),
    build: (ctx) => buildSkirtedShirtDress(ctx, { chestEase: 6, waistEase: 4 }),
  },
  {
    id: 'med-dress-belted',
    name: 'Платье медицинское с поясом',
    category: 'medical-dresses',
    audience: ['women'],
    level: 2,
    summary: 'Платье-халат с отложным воротником, коротким рукавом, юбкой в сборку и широким поясом-завязкой — по второму фото',
    measures: MEASURES,
    hem: 3,
    optionPhotos: ['functionalPeplum'],
    params: [
      lengthParam(0.59, 'От высшей точки плеча до низа. Для колена — примерно «рост / 2 + 14».'),
      sleeveParam('short'),
      fullnessParam(1.65),
      tieParam(true, 'Пояс-завязка в комплекте', 'Широкий пояс из основной ткани завязывается спереди бантом. Снимите галочку, чтобы получить платье без пояса.'),
      PEPLUM_PARAM,
    ],
    info: medicalInfo({
      fabrics: 'Поплин, саржа, смесовая медицинская ткань. Для пояса-завязки — та же ткань.',
      notions: 'Пуговицы 8 шт. диаметром 10–12 мм, клеевой флизелин для планки, воротника и манжет, нитки в тон.',
      steps: [
        'Продублируйте флизелином планку, стойку и отлёт воротника, манжеты.',
        'Стачайте вытачки, плечевые и боковые швы лифа; втачайте рукава.',
        'Обработайте середину переда планкой, притачайте стойку и отлёт воротника, пришейте пуговицы.',
        'Соберите юбку по талии и притачайте к лифу; подогните низ.',
        'Сложите пояс-завязку вдоль, стачайте концы, выверните и приутюжьте.',
        'Завяжите пояс на талии спереди бантом с длинными концами.',
      ],
    }),
    build: (ctx) => buildSkirtedShirtDress(ctx, { chestEase: 6, waistEase: 4, tieWidth: 5 }),
  },
  {
    id: 'med-dress-wrap',
    name: 'Платье медицинское с запахом',
    category: 'medical-dresses',
    audience: ['women'],
    level: 2,
    summary: 'Платье-халат с V-вырезом, рукавом 3/4, юбкой А-силуэта и поясом-завязкой — по третьему фото',
    measures: MEASURES,
    hem: 3,
    optionPhotos: ['functionalPeplum'],
    params: [
      lengthParam(0.57, 'От высшей точки плеча до низа. По фото — длина до колена или чуть выше.'),
      sleeveParam('threequarter'),
      tieParam(true, 'Пояс-завязка в комплекте'),
      collarParam(false),
      PEPLUM_PARAM,
    ],
    info: medicalInfo({
      fabrics: 'Вискоза, штапель, смесовая костюмная ткань, плотный трикотаж с растяжимостью до 30 %.',
      notions: 'Нитки в тон, клеевой флизелин для обтачки, потайной крючок или кнопка для запаха.',
      steps: [
        'Продублируйте обтачку бортов и горловины спинки, обработайте ею края запаха.',
        'Стачайте плечевые швы, втачайте рукава, совместив надсечки оката и проймы.',
        'Стачайте боковые швы и швы рукавов одной строчкой, притачайте манжеты.',
        'Сложите пояс-завязку вдоль, стачайте концы, выверните и приутюжьте.',
        'Подогните низ изделия; заложите запах и завяжите пояс на талии.',
        'Для варианта без пояса закрепите полочки потайным крючком.',
      ],
    }),
    build: (ctx) => buildWrapDress(ctx, { overlap: 10, flare: 4, tieWidth: 4, sleeve: 'threequarter' }),
  },
  {
    id: 'med-dress-trim',
    name: 'Платье медицинское с отделкой',
    category: 'medical-dresses',
    audience: ['women'],
    level: 3,
    summary: 'Платье-халат с запахом, воротником-шалькой, рукавом 3/4, контрастным кантом и лентой на талии — по четвёртому фото',
    measures: MEASURES,
    hem: 3,
    optionPhotos: ['functionalPeplum'],
    params: [
      lengthParam(0.55, 'От высшей точки плеча до низа. По фото — чуть выше колена.'),
      sleeveParam('threequarter'),
      collarParam(true),
      { id: 'contrastTrim', label: 'Контрастный кант и манжеты', type: 'bool', default: true, help: 'Добавляет две полосы канта вдоль бортов запаха и делает манжеты и ленту на талии из контрастной ткани.' },
      tieParam(true, 'Лента-завязка на талии'),
      PEPLUM_PARAM,
    ],
    info: medicalInfo({
      fabrics: 'Плотный костюмный креп, смесовая ткань, вискоза с эластаном. Для канта, манжет и ленты — контрастная ткань того же состава.',
      notions: 'Нитки в тон и контрастные, клеевой флизелин для воротника, потайной крючок, булавка для ленты.',
      steps: [
        'Обработайте борта запаха контрастным кантом: сложите полосу вдоль, притачайте, отогните и приутюжьте.',
        'Стачайте плечевые швы; притачайте воротник-шальку с лацканами к горловине и бортам до талии.',
        'Стачайте боковые швы и швы рукавов, притачайте контрастные манжеты.',
        'Подогните низ; ленту-завязку сложите вдоль, стачайте и выверните.',
        'Заложите полочки запахом и завяжите контрастную ленту на левом боку бантом.',
      ],
    }),
    build: (ctx) => buildWrapDress(ctx, {
      overlap: 11, flare: 4, trimParam: true, trimWidth: 2.4, tieWidth: 3.5,
      sleeve: 'threequarter', collarFall: 5.6,
    }),
  },
  {
    id: 'med-dress-long',
    name: 'Платье медицинское с длинным рукавом',
    category: 'medical-dresses',
    audience: ['women'],
    level: 2,
    summary: 'Платье-халат с отложным воротником, длинным рукавом, юбкой А-силуэта со встречной складкой и боковыми карманами — по пятому фото',
    measures: MEASURES,
    hem: 3,
    optionPhotos: ['functionalPeplum'],
    params: [
      lengthParam(0.59, 'От высшей точки плеча до низа. По фото — длина до колена.'),
      sleeveParam('long'),
      { id: 'pockets', label: 'Боковые карманы в швах', type: 'bool', default: true, help: 'Два втачных кармана в боковых швах юбки с косым входом и мешковиной из подкладочной ткани.' },
      PEPLUM_PARAM,
    ],
    info: medicalInfo({
      fabrics: 'Плотный хлопок, саржа, смесовая медицинская ткань. Ткань должна держать форму и не просвечивать.',
      notions: 'Потайная молния 45–50 см для левого бокового шва, клеевой флизелин для воротника, обтачки пройм и манжет, потайной крючок у воротника, нитки в тон.',
      steps: [
        'Продублируйте флизелином стойку и отлёт воротника, обтачку пройм и манжеты.',
        'Стачайте вытачки полочки и спинки лифа, плечевые швы; притачайте воротник.',
        'Стачайте боковые швы лифа, втачайте рукава с манжетами; в левом боковом шве оставьте место для потайной молнии.',
        'Соберите юбку: стачайте боковые швы, оставив входы в карманы, притачайте мешковины; вставьте встречную складку по центру переда.',
        'Притачайте юбку к лифу, вшейте потайную молнию, подогните низ изделия.',
      ],
    }),
    build: (ctx) => buildTailoredShirtDress(ctx, { chestEase: 6, waistEase: 4, alineFlare: 11 }),
  },
  {
    id: 'med-dress-wrap-collar',
    name: 'Платье медицинское с воротником',
    category: 'medical-dresses',
    audience: ['women'],
    level: 2,
    summary: 'Платье-халат с запахом, воротником-шалькой с лацканами и рукавом 3/4 без пояса — по шестому фото',
    measures: MEASURES,
    hem: 3,
    optionPhotos: ['functionalPeplum'],
    params: [
      lengthParam(0.58, 'От высшей точки плеча до низа. По фото — длина до колена.'),
      sleeveParam('threequarter'),
      collarParam(true),
      tieParam(false, 'Пояс-завязка в комплекте', 'По фото платье без пояса; можно добавить пояс-завязку из основной ткани.'),
      PEPLUM_PARAM,
    ],
    info: medicalInfo({
      fabrics: 'Плотный хлопок, поплин, смесовая медицинская ткань, лёгкая костюмная ткань.',
      notions: 'Нитки в тон, клеевой флизелин для воротника и обтачки, потайной крючок или кнопка для фиксации запаха.',
      steps: [
        'Продублируйте воротник-шальку и обтачку бортов, обработайте края запаха.',
        'Стачайте плечевые швы, притачайте воротник-шальку с лацканами до линии талии.',
        'Стачайте боковые швы и швы рукавов, притачайте манжеты.',
        'Подогните низ изделия; заложите запах и закрепите его потайным крючком на уровне талии.',
      ],
    }),
    build: (ctx) => buildWrapDress(ctx, {
      overlap: 10, flare: 4, sleeve: 'threequarter', collarFall: 5.4,
    }),
  },
];

export default models;
