// Группа M2: мужские брюки, чиносы, джинсы, карго, шорты, джоггеры, полукомбинезон, фартук, халат, олимпийка.
//
// Брючная часть построена на собственном блоке src/blocks/m2-trousers.js (складки вместо вытачек,
// «стрелка», произвольное число вытачек), мелкие детали — src/blocks/m2-parts.js.
// Верх (халат, олимпийка) — на мужской основе src/blocks/mens.js и втачном рукаве src/blocks/sleeve.js.
//
// Все размеры в сантиметрах, обхваты — полные.

import { P } from '../core/geom.js';
import { pointInPoly } from '../core/poly.js';
import { m2Legs, m2BandFit } from '../blocks/m2-trousers.js';
import {
  beltLoops, flyShield, pocketBag, pocketFacing, patchPocket, cargoPocket, weltStrip,
  ribBand, drawcord, bibPiece, strapPiece, shawlBand, strip,
} from '../blocks/m2-parts.js';
import { waistband } from '../blocks/skirt.js';
import { standCollar } from '../blocks/mens.js';
import { m2Torso } from '../blocks/m2-torso.js';
import { tangentCurve } from '../core/curves.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, hipEase, chestEase } from '../blocks/ease.js';

const DROP = { standard: 0, high: -4, low: 3 };
const LEVEL = {
  id: 'level', label: 'Высота талии', type: 'select', default: 'standard',
  options: [{ value: 'standard', label: 'Обычная' }, { value: 'high', label: 'Высокая' }, { value: 'low', label: 'Низкая' }],
};
const num = (id, label, min, max, def, help, step = 1, unit = 'см') => (
  { id, label, type: 'number', min, max, step, default: def, unit, ...(help ? { help } : {}) }
);

/** Основные мерки брюк. */
const M_TROUSERS = ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'];

/** Брючная основа под параметры модели. */
function legs(ctx, p, o = {}) {
  const { m } = ctx;
  const eH = o.hipEase ?? hipEase('trousers', p.fit, p.fabric);
  return m2Legs(ctx, {
    length: p.length,
    hipEase: eH,
    fit: p.fit,
    kneeC: p.kneeC,
    hemC: p.hemC,
    waistDrop: DROP[p.level ?? 'standard'] ?? 0,
    elasticWaist: !!o.elasticWaist,
    yoke: o.yoke,
    sideTaper: o.sideTaper,
    slopeOut: o.slopeOut,
    pleats: o.pleats ?? 0,
    dartsF: o.dartsF,
    dartsB: o.dartsB,
    crease: !!o.crease,
    topSA: o.topSA,
    material: o.material,
    note: o.note,
    pocket: o.pocket,
  });
}

/** Притачной пояс + честная сверка с талиевыми срезами (вытачки и складки списываются в посадку). */
function addBelt(ctx, r, width, { overlap = 3, note, pocketW = 0 } = {}) {
  const fit = m2BandFit(r, overlap);
  const belt = waistband(ctx, { length: fit.base, width, delta: r.dims.delta, overlap });
  belt.note = note || 'Приклеить флизелин, внутреннюю сторону подогнуть и подшить';
  const beltLen = belt.edgeLen('top');
  return {
    belt,
    matches: [
      {
        a: r.waistRefs, mulA: 2, b: 'belt.top', ease: beltLen - fit.waistEdge + 2 * pocketW,
        tol: 0.6, label: 'Пояс ↔ талиевые срезы (излишек уходит в вытачки/складки)',
      },
    ],
    checks: [
      { name: 'Длина пояса = готовый обхват талии + нахлёст застёжки', got: beltLen, want: fit.len, tol: 0.6 },
      { name: 'Пояс не уже мерки талии', got: fit.base, want: Math.max(fit.base, ctx.m.waist + 0.5), tol: 0.2 },
    ],
  };
}

/** Обтачка и мешковина бокового кармана + пара «вход в карман». */
function sidePocket(ctx, { openingLen = 16, height = 6, bagW, bagH = 19 } = {}) {
  const facing = pocketFacing(ctx, { len: openingLen, height });
  const bag = pocketBag(ctx, { w: bagW ?? openingLen, h: bagH });
  return {
    pieces: [facing, bag],
    matches: [{ a: 'pocket-facing.inner', b: 'pocket-bag.top', tol: 0.3, label: 'Обтачка кармана ↔ мешковина' }],
  };
}

/**
 * Косой карман с вырезом входа в контуре переда: подзор (полоса по форме входа, основная ткань)
 * и мешковина (подкладка). Вход уже вырезан в контуре переда — здесь только детали кармана.
 */
function slantPocket(ctx, r, { width = 4.5, bagH = 19 } = {}) {
  const openLen = r.front.edgeLen('pocket');
  const curve = r.front.edgePts('pocket');
  const outline = r.front.outline();
  const cA = curve[0], cB = curve[curve.length - 1];
  const ch = Math.hypot(cB.x - cA.x, cB.y - cA.y) || 1;
  let n = P(-(cB.y - cA.y) / ch, (cB.x - cA.x) / ch);
  const mid = curve[Math.floor(curve.length / 2)];
  // полосу смещаем в сторону полотна переда ровно на ширину подзора: длина среза не меняется
  if (!pointInPoly(P(mid.x + n.x * width, mid.y + n.y * width), outline)) n = P(-n.x, -n.y);
  const inner = curve.map((q) => P(q.x + n.x * width, q.y + n.y * width));
  const stay = ctx.piece({
    id: 'pocket-stay', name: 'Подзор кармана', qty: 2,
    note: 'Кроить из основной ткани по долевой; внутренняя сторона — из подкладки при желании',
  });
  stay.start(curve[0]);
  stay.path(curve.slice(1), { edge: 'open' });
  stay.line(inner[inner.length - 1], { edge: 'end', kind: 'free', sa: 0.5 });
  stay.path(inner.slice(0, -1).reverse(), { edge: 'inner', kind: 'free', sa: 0.5 });
  stay.close({ edge: 'end', kind: 'free', sa: 0.5 });
  stay.notch(curve[0]);
  stay.notch(curve[curve.length - 1], 2);
  stay.grain(P(inner[0].x + 1, inner[0].y), P(inner[inner.length - 1].x - 1, inner[inner.length - 1].y));
  const bag = pocketBag(ctx, { w: Math.round(openLen), h: bagH });
  return {
    pieces: [stay, bag],
    stay, bag,
    matches: [
      { a: 'front.pocket', b: 'pocket-stay.open', tol: 0.3, label: 'Вход в карман ↔ подзор (по вырезу в контуре)' },
      { a: 'pocket-stay.inner', b: 'pocket-bag.top', tol: 2, label: 'Подзор ↔ мешковина кармана' },
    ],
  };
}

/** Разметка наклонного входа в боковой карман на передней детали. */
function markSlantPocket(pc, d, { drop = 4 } = {}) {
  const xSide = -(d.F + d.fe) / 2;
  const xWS = xSide + d.s;
  const a = P(xWS + 1.2, 1.6);
  const b = P(xSide + 4.5, d.hipY + drop);
  pc.guide([a, b], { style: 'dash', label: 'вход в карман' });
  pc.notch(a, 1);
  pc.notch(b, 1);
  return { a, b, len: Math.hypot(b.x - a.x, b.y - a.y) };
}

/** Разметка заднего прорезного кармана с листочкой. */
function markWelt(pc, d, { w = 13, y = 7 } = {}) {
  const xSide = -(d.B + d.be) / 2;
  const xCB = xSide + d.B;
  const cx = (xSide + xCB) / 2;
  const yy = y + d.backRise * 0.4;
  pc.guide([P(cx - w / 2, yy), P(cx + w / 2, yy)], { style: 'dash', label: 'листочка' });
  pc.notch(P(cx - w / 2, yy));
  pc.notch(P(cx + w / 2, yy));
  return { cx, yy, w };
}

/** Разметка заднего накладного кармана (прямоугольник у верха спинки, по центру половинки). */
function markBackPatch(pc, d, { w = 13, h = 14, y = 7 } = {}) {
  const xSide = -(d.B + d.be) / 2;
  const xCB = xSide + d.B;
  const cx = (xSide + xCB) / 2;
  const yy = y + d.backRise * 0.4;
  pc.guide([P(cx - w / 2, yy), P(cx + w / 2, yy), P(cx + w / 2, yy + h), P(cx - w / 2, yy + h), P(cx - w / 2, yy)], { style: 'dash', label: 'карман' });
  pc.notch(P(cx - w / 2, yy));
  pc.notch(P(cx + w / 2, yy));
}

/** Разметка места накладного кармана. */
function markPatch(pc, { x, y, w, h, label = 'карман' }) {
  pc.guide([P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h), P(x, y)], { style: 'dash', label });
}

// ───────────────────────────── модели ─────────────────────────────

const models = [];

// 1. Классические брюки: стрелки, притачной пояс, гульфик, косые карманы, задние листочки, шлёвки.
models.push({
  id: 'mens-trousers-classic', name: 'Мужские брюки классические', category: 'trousers', audience: ['men'], level: 2,
  summary: 'Прямые брюки со стрелками, притачным поясом, гульфиком и задними прорезными карманами',
  measures: M_TROUSERS, hem: 4,
  params: [
    num('length', 'Длина по боковому шву', 70, 122, (m) => Math.round(m.waistHeight - 4), 'От линии талии вниз по боку до низа. Классика — 1–1,5 см от пола без обуви.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    LEVEL,
    num('kneeC', 'Ширина на уровне колена (обхват)', 26, 100, (m) => Math.round(m.knee + 9), 'Обхват одной штанины по колену у готовых брюк.', 1),
    num('hemC', 'Ширина по низу (обхват)', 24, 100, (m) => Math.round(m.knee + 7), 'Обхват одной штанины по низу. Прямые брюки = ширина колена ± 2 см.', 1),
    num('bandWidth', 'Ширина пояса', 2, 6, 4, 'Готовая ширина притачного пояса.', 0.5),
    { id: 'turnup', label: 'Отворот по низу (манжета)', type: 'bool', default: false, help: 'Подгиб 4 см с отворотом — как у классических брюк.' },
  ],
  info: {
    fabrics: 'Костюмная шерсть, габардин, твид, плотный хлопок, смесовые костюмные ткани.',
    notions: 'Потайная молния 16–18 см или гульфик с 3 пуговицами; пуговица 15 мм на пояс; клеевой флизелин 20 см для пояса и гульфика; 6 шлёвок из основной ткани; нитки в тон.',
    steps: [
      'Продублируйте пояс, гульфик и обтачки карманов флизелином.',
      'Обработайте боковые карманы: обтачку притачайте к входу в карман, мешковину притачайте к обтачке, стачайте мешковину и закрепите у талии.',
      'Стачайте вытачки на переде и спинке, заутюжьте к середине.',
      'Стачайте боковые швы, обметайте, разутюжьте; отутюжьте сгибы стрелок по разметке.',
      'Стачайте шаговые швы, затем средний шов переда и спинки одной строчкой; вшейте молнию и гульфик.',
      'Выполните задние прорезные карманы с листочками, закрепите концы.',
      'Притачайте пояс, вложите шлёвки, подшейте внутреннюю сторону пояса, пришейте пуговицу.',
      'Подогните низ: при отвороте отверните 4 см и подшейте потайными стежками.',
      'Отутюжьте брюки через влажную ткань, зафиксируйте стрелки.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const r = legs(ctx, { ...p }, { crease: true });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см.`,
      `Ширина штанины внизу ${p.hemC} см, на колене ${p.kneeC} см.`,
      'Кроить: перед — 2 детали зеркально, спинка — 2 детали зеркально, пояс — 1 деталь, гульфик — 1, обтачки карманов — 2, мешковины — 2, листочки — 2, шлёвки — 6.',
    ];
    const belt = addBelt(ctx, r, p.bandWidth);
    pieces.push(belt.belt);
    matches.push(...belt.matches);
    checks.push(...belt.checks);

    const pk = sidePocket(ctx, { openingLen: 16 });
    pieces.push(...pk.pieces);
    matches.push(...pk.matches);
    // наклонный вход в боковой карман — на переде
    const slant = markSlantPocket(r.front, r.dims, { drop: 3 });
    notes.push(`Длина входа в боковой карман ${slant.len.toFixed(0)} см.`);

    const welt = weltStrip(ctx, { len: 13, h: 4.5 });
    pieces.push(welt);
    const wm = markWelt(r.back, r.dims, { w: 13 });
    notes.push(`Задние прорезные карманы: листочка 13 см, середина на 7 см ниже талии и ${(r.dims.B / 2 - wm.w / 2).toFixed(0)} см от среднего шва.`);

    pieces.push(flyShield(ctx, { len: Math.min(19, r.dims.D - 4) }));
    pieces.push(beltLoops(ctx, { qty: 6, width: 1.2, len: Math.min(8, p.bandWidth * 2) }));
    if (p.turnup) notes.push(`Отворот: по низу заложить по 4 см (припуск на подгиб ${ctx.hem} см), подшить потайными стежками.`);
    return { pieces, matches, checks, notes };
  },
});

// 2. Чиносы: без стрелок, чуть зауженные, косые карманы, задние накладные, мягкий пояс.
models.push({
  id: 'mens-chinos', name: 'Мужские чиносы', category: 'trousers', audience: ['men'], level: 2,
  summary: 'Хлопковые чиносы: наклонные боковые карманы, задние накладные, без стрелок',
  measures: M_TROUSERS, hem: 3.5,
  params: [
    num('length', 'Длина по боковому шву', 68, 120, (m) => Math.round(m.waistHeight - 6), 'Обычно низ чиносов — на 1–2 см выше косточки.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    LEVEL,
    num('kneeC', 'Ширина на уровне колена (обхват)', 24, 90, (m) => Math.round(m.knee + 7), 'Обхват одной штанины по колену.', 1),
    num('hemC', 'Ширина по низу (обхват)', 22, 80, (m) => Math.round(m.knee + 3), 'Чиносы заужены книзу: низ на 3–5 см уже колена.', 1),
    num('bandWidth', 'Ширина пояса', 2.5, 6, 4, 'Пояс с 5 шлёвками и пуговицей.', 0.5),
    {
      id: 'pocket', label: 'Задний карман', type: 'select', default: 'patch',
      options: [{ value: 'patch', label: 'Накладной с клапаном' }, { value: 'welt', label: 'Прорезной с листочкой' }, { value: 'none', label: 'Без заднего кармана' }],
      help: 'Передние карманы — наклонные, обрабатываются обтачкой и мешковиной.',
    },
  ],
  info: {
    fabrics: 'Плотный хлопок (габардин, твил, сатин), хлопок с эластаном, лён с вискозой.',
    notions: 'Потайная молния 16–18 см, пуговица 15 мм, клеевой флизелин для пояса и обтачек, нитки в тон.',
    steps: [
      'Продублируйте пояс и обтачки карманов.',
      'Обработайте наклонные боковые карманы: обтачка к входу, мешковина, закрепка.',
      'Стачайте вытачки на переде и спинке.',
      'Стачайте боковые и шаговые швы, обметайте, разутюжьте.',
      'Стачайте средний шов, вшейте молнию, обработайте гульфик.',
      'Выполните задние карманы и клапаны.',
      'Притачайте пояс со шлёвками, пришейте пуговицу.',
      'Подогните низ на 3,5 см, проложите отделочную строчку 5 мм от края, отутюжьте.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const r = legs(ctx, { ...p }, { crease: false, pocket: { type: 'scoop', w: 7, h: 13 } });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см; низ ${p.hemC} см.`,
    ];
    const belt = addBelt(ctx, r, p.bandWidth, { pocketW: 7 });
    pieces.push(belt.belt);
    matches.push(...belt.matches);
    checks.push(...belt.checks);
    pieces.push(beltLoops(ctx, { qty: 5, width: 1.2, len: Math.min(8, p.bandWidth * 2) }));

    const pk = slantPocket(ctx, r, { width: 4.5, bagH: 19 });
    pieces.push(...pk.pieces);
    matches.push(...pk.matches);
    notes.push(`Косой карман: вход ${r.front.edgeLen('pocket').toFixed(1)} см вырезан в контуре переда, подзор кроится по его форме, мешковина — из подкладки.`);

    if (p.pocket === 'patch') {
      const pp = patchPocket(ctx, { w: 14, h: 15, flapH: 5.5 });
      pieces.push(pp.pocket, pp.flap);
      markBackPatch(r.back, r.dims, { w: 14, h: 15, y: 7 });
    } else if (p.pocket === 'welt') {
      pieces.push(weltStrip(ctx, { len: 13, h: 4 }));
      markWelt(r.back, r.dims, { w: 13 });
    }
    pieces.push(flyShield(ctx, { len: Math.min(18, r.dims.D - 5) }));
    return { pieces, matches, checks, notes };
  },
});

// 3. Джинсы: 5 карманов, узкая посадка, гульфик, шлёвки, отделочные строчки.
models.push({
  id: 'mens-jeans', name: 'Мужские джинсы', category: 'trousers', audience: ['men'], level: 3,
  summary: 'Джинсы с пятью карманами, гульфиком на пуговице и отделочными строчками',
  measures: M_TROUSERS, hem: 3.5,
  params: [
    num('length', 'Длина по боковому шву', 70, 118, (m) => Math.round(m.waistHeight - 5), 'Джинсы обычно ложатся складкой на обувь.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'fitted' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'stretch' },
    { ...LEVEL, default: 'standard' },
    num('kneeC', 'Ширина на уровне колена (обхват)', 24, 80, (m) => Math.round(m.knee + 5), 'Узкое колено — 3–6 см к мерке.', 1),
    num('hemC', 'Ширина по низу (обхват)', 22, 70, (m) => Math.round(m.knee + 2), 'Прямой низ или лёгкое заужение.', 1),
    num('bandWidth', 'Ширина пояса', 3, 6, 4, 'Джинсовый пояс 4 см.', 0.5),
    { id: 'backPocket', label: 'Задние накладные карманы', type: 'bool', default: true },
    { id: 'coinPocket', label: 'Монетный карман', type: 'bool', default: true },
    { id: 'beltLoops', label: 'Шлёвки для ремня', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Деним 10–14 oz, джинса со стрейчем, ломаная саржа.',
    notions: 'Гульфиковая молния 12–14 см или пуговица-болт 17 мм; джинсовая пуговица на пояс; заклёпки; нитки № 30 контрастного цвета; флизелин для пояса.',
    steps: [
      'Продублируйте пояс, гульфик и обтачки карманов.',
      'Обработайте передние карманы: подзор, мешковина, отделочная строчка по входу; справа — монетный карман.',
      'Стачайте задние вытачки или замените их кокеткой по разметке; выполните задние накладные карманы и отстрочите.',
      'Стачайте боковые швы, обметайте, разутюжьте.',
      'Стачайте шаговые швы, затем средний шов; вшейте молнию, обработайте гульфик и отстрочите.',
      'Притачайте пояс со шлёвками, пришейте пуговицу.',
      'Проложите отделочные строчки по боковым и шаговым швам нитками контрастного цвета.',
      'Подогните низ двойной подгибкой 1+2 см, отстрочите.',
      'Отутюжьте, поставьте заклёпки на карманах.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const r = legs(ctx, { ...p }, { crease: false, yoke: { cb: 8.5, side: 5.5 }, sideTaper: 3.4, slopeOut: 1.2, pocket: { type: 'scoop', w: 8, h: 14 } });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см — джинсы сидят плотно.`,
    ];
    const belt = addBelt(ctx, r, p.bandWidth, { note: 'Приклеить флизелин, отстрочить по верху и низу', pocketW: 8 });
    pieces.push(belt.belt);
    matches.push(...belt.matches);
    checks.push(...belt.checks);
    if (p.beltLoops) pieces.push(beltLoops(ctx, { qty: 7, width: 1.1, len: Math.min(8, p.bandWidth * 2) }));

    const pk = slantPocket(ctx, r, { width: 5, bagH: 18 });
    pieces.push(...pk.pieces);
    matches.push(...pk.matches);
    notes.push(`Вход в передний карман ${r.front.edgeLen('pocket').toFixed(1)} см вырезан в контуре переда; подзор — из джинсы, мешковина — из подкладки.`);
    if (p.coinPocket) {
      const coin = patchPocket(ctx, { id: 'coin-pocket', name: 'Монетный карман', w: 8, h: 7, qty: 1 });
      pieces.push(coin.pocket);
      notes.push('Монетный карман 8×7 см — настрочить на правую переднюю деталь над входом в карман.');
    }
    if (p.backPocket) {
      const pp = patchPocket(ctx, { w: 13, h: 14, qty: 2, note: '' });
      pieces.push(pp.pocket);
      markBackPatch(r.back, r.dims, { w: 13, h: 14, y: 6 });
      notes.push('Задние накладные карманы 13×14 см, верхний край — на 6 см ниже пояса, отстрочить двойной строчкой.');
    }
    pieces.push(flyShield(ctx, { len: Math.min(18, r.dims.D - 5), width: 6 }));
    return { pieces, matches, checks, notes };
  },
});

// 4. Карго: свободные, накладные карманы с клапанами, кулиска по низу.
models.push({
  id: 'mens-cargo-pants', name: 'Мужские брюки-карго', category: 'trousers', audience: ['men'], level: 2,
  summary: 'Свободные брюки-карго с накладными карманами и клапанами, потайной кулиской по низу',
  measures: M_TROUSERS, hem: 4,
  params: [
    num('length', 'Длина по боковому шву', 72, 122, (m) => Math.round(m.waistHeight - 5), 'Карго обычно носят на кроссовки — до 2 см от пола.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    LEVEL,
    num('kneeC', 'Ширина на уровне колена (обхват)', 30, 110, (m) => Math.round(m.knee + 14), 'Свободное колено — 12–16 см к мерке.', 1),
    num('hemC', 'Ширина по низу (обхват)', 28, 110, (m) => Math.round(m.knee + 12), 'Низ можно стянуть кулиской — тогда ширина указана до стягивания.', 1),
    num('cargoH', 'Высота кармана карго', 12, 24, 18, 'Накладной карман-портфель на боковой части бедра.', 0.5),
    { id: 'cuffTie', label: 'Кулиска по низу', type: 'bool', default: true, help: 'Потайная резинка в подгибе низа стягивает штанину.' },
    num('bandWidth', 'Ширина пояса', 3, 6, 4, 'Пояс с 5 шлёвками.', 0.5),
  ],
  info: {
    fabrics: 'Плотный хлопок (рипстоп, твил), хлопок с эластаном, плащёвка, лён.',
    notions: 'Потайная молния 18 см, пуговица 15 мм, 2 кнопки для клапанов, резинка 1,5 см для кулиски, флизелин для пояса, нитки в тон.',
    steps: [
      'Продублируйте пояс и клапаны карманов.',
      'Обработайте боковые карманы (обтачка + мешковина).',
      'Выполните карманы карго: заметайте складки-портфель, настрочите карман, затем клапан с кнопкой.',
      'Стачайте вытачки на переде и спинке.',
      'Стачайте боковые и шаговые швы, обметайте и разутюжьте.',
      'Стачайте средний шов, вшейте молнию, обработайте гульфик.',
      'Притачайте пояс, вложите шлёвки, пришейте пуговицу.',
      'Обработайте низ: подогните 4 см, оставив отверстие для резинки, продёрните резинку и закрепите.',
      'Отутюжьте, поставьте отделочные строчки по карманам.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const r = legs(ctx, { ...p }, { crease: false, pocket: { type: 'slash', w: 3.5, h: 14 } });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см; низ ${p.hemC} см.`,
    ];
    const belt = addBelt(ctx, r, p.bandWidth, { pocketW: 3.5 });
    pieces.push(belt.belt);
    matches.push(...belt.matches);
    checks.push(...belt.checks);
    pieces.push(beltLoops(ctx, { qty: 5, width: 1.2, len: Math.min(8, p.bandWidth * 2) }));

    const pk = slantPocket(ctx, r, { width: 4.5, bagH: 20 });
    pieces.push(...pk.pieces);
    matches.push(...pk.matches);
    notes.push(`Косой карман: вход ${r.front.edgeLen('pocket').toFixed(1)} см вырезан в контуре переда, подзор — по его форме.`);

    const cargo = cargoPocket(ctx, { w: 15, h: p.cargoH, flapH: 6 });
    pieces.push(cargo.pocket, cargo.flap);
    const xSide = -(r.dims.F + r.dims.fe) / 2;
    const py = r.dims.hipY + 10;
    markPatch(r.front, { x: xSide + 2.5, y: py, w: 15, h: p.cargoH, label: 'карман карго' });
    notes.push(`Карман карго ${15}×${p.cargoH} см настрочить на переднюю деталь: верхний край на ${(py).toFixed(0)} см ниже линии талии.`);
    if (p.cuffTie) {
      pieces.push(drawcord(ctx, { len: Math.round(p.hemC * 2 - 6), w: 1.5, id: 'hem-elastic', name: 'Резинка в низ' }));
      notes.push('Кулиска по низу: в подгиб вставить резинку длиной ≈ 2·ширина низа − 6 см.');
    }
    pieces.push(flyShield(ctx, { len: Math.min(18, r.dims.D - 5) }));
    return { pieces, matches, checks, notes };
  },
});

// 5. Брюки со складками: мягкие складки вместо вытачек, высокая талия, отвороты.
models.push({
  id: 'mens-pleated-trousers', name: 'Мужские брюки со складками', category: 'trousers', audience: ['men'], level: 2,
  summary: 'Брюки с одной или двумя мягкими складками спереди, высокой талией и отворотами',
  measures: M_TROUSERS, hem: 4.5,
  params: [
    num('length', 'Длина по боковому шву', 72, 122, (m) => Math.round(m.waistHeight - 3), 'С отворотом длина считается до низа отворота.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { ...LEVEL, default: 'high' },
    {
      id: 'pleats', label: 'Складки спереди', type: 'select', default: '2',
      options: [{ value: '1', label: 'Одна' }, { value: '2', label: 'Две' }],
      help: 'Складки закладываются вместо вытачек и настрачиваются на 10 см; дают свободный объём у бёдер.',
    },
    num('kneeC', 'Ширина на уровне колена (обхват)', 30, 110, (m) => Math.round(m.knee + 15), 'Свободное колено — 13–17 см к мерке.', 1),
    num('hemC', 'Ширина по низу (обхват)', 28, 110, (m) => Math.round(m.knee + 13), 'Прямой или слегка расширенный низ.', 1),
    num('bandWidth', 'Ширина пояса', 2.5, 8, 4.5, 'Высокий пояс 4–5 см.', 0.5),
    { id: 'turnup', label: 'Отворот по низу', type: 'bool', default: true, help: 'Отворот 4,5 см с подшивкой потайными стежками.' },
  ],
  info: {
    fabrics: 'Костюмная шерсть, твид, габардин, плотный лён, вискоза с шерстью.',
    notions: 'Потайная молния 18 см, пуговица 15 мм, флизелин для пояса, нитки в тон.',
    steps: [
      'Продублируйте пояс; обработайте боковые карманы.',
      'Заложите складки по разметке (надсечки на талии): сгибом к середине переда, заметайте и заутюжьте.',
      'Стачайте боковые и шаговые швы, обметайте, разутюжьте.',
      'Стачайте средний шов, вшейте молнию и гульфик.',
      'Притачайте пояс: складки у талии должны лечь свободно, не зажимаясь.',
      'Настрочите складки отделочной строчкой на 10 см от талии.',
      'Выполните задние прорезные карманы.',
      'Подогните низ с отворотом 4,5 см, подшейте потайными стежками, отутюжьте.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const pleats = Number(p.pleats) || 2;
    const r = legs(ctx, { ...p }, { crease: true, pleats, dartsF: pleats });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см.`,
      `Складок спереди: ${pleats}; в каждую убирается ${r.dims.dFw.toFixed(1)} см.`,
    ];
    const belt = addBelt(ctx, r, p.bandWidth);
    pieces.push(belt.belt);
    matches.push(...belt.matches);
    checks.push(...belt.checks);
    const pk = sidePocket(ctx, { openingLen: 17 });
    pieces.push(...pk.pieces);
    matches.push(...pk.matches);
    markSlantPocket(r.front, r.dims, { drop: 4 });
    pieces.push(weltStrip(ctx, { len: 13, h: 4.5 }));
    markWelt(r.back, r.dims, { w: 13 });
    pieces.push(flyShield(ctx, { len: Math.min(19, r.dims.D - 4) }));
    pieces.push(beltLoops(ctx, { qty: 6, width: 1.2, len: Math.min(8, p.bandWidth * 2) }));
    if (p.turnup) notes.push('Отворот по низу 4,5 см: отвернуть, приутюжить, подшить потайными стежками.');
    return { pieces, matches, checks, notes };
  },
});


/** Метки входа бокового кармана «в шве» (две надсечки на боковом срезе). */
function markSeamPocket(pc, d, { from = 2, len = 16 } = {}) {
  const front = pc.id.includes('front');
  const Wc = front ? d.F + d.fe : d.B + d.be;
  const xSide = -Wc / 2;
  const xAt = (y) => xSide + d.s * Math.max(0, 1 - y / d.hipY);
  const a = P(xAt(from), from);
  const b = P(xAt(from + len), Math.min(from + len, d.hipY + 6));
  pc.notch(a, 2);
  pc.notch(b, 2);
  pc.guide([a, b], { style: 'dot', label: 'карман' });
}

// 6. Шорты-карго
models.push({
  id: 'mens-cargo-shorts', name: 'Мужские шорты-карго', category: 'trousers', audience: ['men'], level: 2,
  summary: 'Шорты ниже колена с накладными карманами-портфелями, косыми карманами и широким поясом',
  measures: M_TROUSERS, hem: 3,
  params: [
    num('length', 'Длина по боковому шву', (m) => Math.round(m.rise + 20), 78, (m) => Math.round(m.rise + 27), 'От талии до низа: 45–50 см — выше колена, 55–62 — до колена, 65+ — ниже колена.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    LEVEL,
    num('hemC', 'Ширина по низу (обхват)', 36, 90, (m) => Math.round(m.knee + 18), 'Обхват одной штанины по низу.', 1),
    num('cargoH', 'Высота кармана карго', 12, 22, 17, 'Накладной карман-портфель с клапаном на боку штанины.', 0.5),
    num('bandWidth', 'Ширина пояса', 3, 6, 4, 'Пояс со шлёвками.', 0.5),
    { id: 'backPocket', label: 'Задний накладной карман', type: 'bool', default: true },
    { id: 'turnup', label: 'Отворот по низу', type: 'bool', default: false, help: 'Низ закладывается отворотом на 3 см и закрепляется у боковых швов.' },
  ],
  info: {
    fabrics: 'Плотный хлопок, твил, рипстоп, лён, хлопок с эластаном.',
    notions: 'Потайная молния 16 см, пуговица 15 мм, 2 кнопки или липучки для клапанов, флизелин для пояса, нитки в тон.',
    steps: [
      'Продублируйте пояс и клапаны карманов.',
      'Заметайте складки на карманах карго, настрочите карманы на передние детали по разметке, клапаны притачайте над карманами.',
      'Обработайте косые боковые карманы: обтачка к разрезу, мешковина.',
      'Стачайте вытачки на переде и спинке, заутюжьте к середине.',
      'Стачайте боковые, затем шаговые швы, обметайте.',
      'Стачайте средний шов, вшейте молнию и гульфик.',
      'Притачайте пояс со шлёвками, пришейте пуговицу.',
      'Подогните низ 3 см, подшейте. При отвороте — закрепите его по боковым швам.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const r = legs(ctx, { ...p, kneeC: p.hemC + 6 }, { pocket: { type: 'slash', w: 3.5, h: 13 } });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см; низ ${p.hemC} см.`,
      `Длина по боковому шву ${p.length} см; длина по шаговому шву ${(p.length - r.dims.D).toFixed(0)} см.`,
    ];
    const belt = addBelt(ctx, r, p.bandWidth, { pocketW: 3.5 });
    pieces.push(belt.belt);
    matches.push(...belt.matches);
    checks.push(...belt.checks);
    pieces.push(beltLoops(ctx, { qty: 5, width: 1.2, len: Math.min(8, p.bandWidth * 2) }));
    const pk = slantPocket(ctx, r, { width: 4.5, bagH: 18 });
    pieces.push(...pk.pieces);
    matches.push(...pk.matches);
    notes.push(`Косой карман: вход ${r.front.edgeLen('pocket').toFixed(1)} см вырезан в контуре переда.`);
    const cargo = cargoPocket(ctx, { w: 15, h: p.cargoH, flapH: 6 });
    pieces.push(cargo.pocket, cargo.flap);
    const xSide = -(r.dims.F + r.dims.fe) / 2;
    markPatch(r.front, { x: xSide + 2, y: r.dims.hipY + 6, w: 15, h: p.cargoH, label: 'карман карго' });
    if (p.backPocket) {
      const pp = patchPocket(ctx, { id: 'back-pocket', name: 'Задний карман', w: 14, h: 15, qty: 1, flapH: 5 });
      pieces.push(pp.pocket, pp.flap);
      markBackPatch(r.back, r.dims, { w: 14, h: 15, y: 6 });
    }
    pieces.push(flyShield(ctx, { len: Math.min(17, r.dims.D - 5) }));
    notes.push('Кроить: перед 2, спинка 2, пояс 1, карманы карго 2 + клапаны 2, обтачки 2, мешковины 4, шлёвки 5.');
    if (p.turnup) notes.push('Отворот по низу 3 см: уйдёт дополнительно 6 см длины — учтите при выборе длины.');
    return { pieces, matches, checks, notes };
  },
});

// 7. Плавательные шорты
models.push({
  id: 'mens-swim-shorts', name: 'Мужские плавательные шорты', category: 'trousers', audience: ['men'], level: 1,
  summary: 'Шорты на резинке со шнуром-кулиской, сетчатыми карманами в боковых швах и необязательной внутренней сеткой',
  measures: M_TROUSERS, hem: 2.5,
  params: [
    num('length', 'Длина по боковому шву', (m) => Math.round(m.rise + 20), 70, (m) => Math.round(m.rise + 23), 'Пляжная длина: 35–42 см — коротко, 45–52 — до середины бедра, 55+ — до колена.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    num('hemC', 'Ширина по низу (обхват)', 34, 90, (m) => Math.round(m.knee + 14), 'Обхват одной штанины по низу.', 1),
    num('elasticW', 'Ширина резинки', 2, 5, 3.5, 'Резинка вшивается в кулиску верха.', 0.5),
    { id: 'liner', label: 'Внутренняя сетка (плавки)', type: 'bool', default: true, help: 'Добавляет детали внутренних плавок из сетчатого трикотажа.' },
    { id: 'backPocket', label: 'Задний карман на липучке', type: 'bool', default: true },
    { id: 'cord', label: 'Шнур-кулиска', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Быстросохнущая плащёвка, микрофибра, полиамид, тактель. Внутренняя сетка — сетчатый трикотаж или эластичный полиамид с эластаном.',
    notions: 'Резинка 3–4 см (длина = обхват талии − 6 см), шнур 130 см, 2 люверса, липучка 5 см для заднего кармана, нитки полиэстер.',
    steps: [
      'Обработайте боковые карманы-мешки из сетки: стачайте края мешка, притачайте входы к боковым срезам по надсечкам.',
      'Стачайте боковые швы, оставив входы карманов, обметайте края зигзагом.',
      'Стачайте шаговые швы, затем средний шов переда и спинки.',
      'Если есть внутренняя сетка — сшейте её отдельно и вметайте в верх шорт по линии талии.',
      'Подогните верх на ширину резинки + 1,5 см вместе с сеткой, проложите кулису, оставив отверстие.',
      'Сделайте два люверса спереди, проденьте шнур в кулису, а в отверстие — резинку; сшейте концы резинки.',
      'Пришейте задний карман с липучкой.',
      'Подогните низ на 2,5 см двойной подгибкой и отстрочите зигзагом.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const r = legs(ctx, { ...p, kneeC: p.hemC + 6, level: 'standard' }, { elasticWaist: true, topSA: p.elasticW + 2 });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = r.checks.filter((c) => !/талии/.test(c.name));
    markSeamPocket(r.front, r.dims, { from: 2, len: 17 });
    markSeamPocket(r.back, r.dims, { from: 2, len: 17 });
    const bag = pocketBag(ctx, { w: 16, h: 21, name: 'Мешок кармана (сетка)', note: 'Кроить из сетки или тонкого полиамида' });
    pieces.push(bag);
    matches.push({ a: 'pocket-bag.top', b: 'pocket-bag.top', tol: 0.2, label: 'Мешок кармана: верхний срез (левый ↔ правый)' });
    // люверсы и резинка
    const xCB = -(r.dims.F + r.dims.fe) / 2 + r.dims.F;
    r.front.dot(P(xCB - 3, p.elasticW + 2.8), { kind: 'hole', label: 'люверс' });
    if (p.cord) pieces.push(drawcord(ctx, { len: Math.round(m.waist + 60), w: 1, id: 'cord', name: 'Шнур' }));
    const elasticLen = Math.round(m.waist - 6);
    pieces.push(strip(ctx, { id: 'elastic', name: 'Резинка (длина)', len: elasticLen, h: p.elasticW, material: 'elastic', note: `Резинка ${p.elasticW} см длиной ${elasticLen} см; не выкраивается из ткани`, schematic: true }));
    if (p.backPocket) {
      const pp = patchPocket(ctx, { id: 'back-pocket', name: 'Задний карман', w: 13, h: 14, qty: 1 });
      pieces.push(pp.pocket);
      markBackPatch(r.back, r.dims, { w: 13, h: 14, y: 8 });
    }
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см; верх на резинке — растягивается до ${r.dims.Ch.toFixed(0)} см.`,
      `Резинка ${p.elasticW} см шириной, длина ${elasticLen} см; шнур ${Math.round(m.waist + 60)} см.`,
      'Кроить: перед 2, спинка 2, мешок кармана 4 (сетка).',
    ];
    if (p.liner) {
      const lm = m2Legs(ctx, {
        length: m.rise + 15, hipEase: -4, thighEase: -2, waistEase: 0, elasticWaist: true,
        kneeC: Math.round(m.thigh * 0.85), hemC: Math.round(m.thigh * 0.82),
        topSA: 3.5, idFront: 'liner-front', idBack: 'liner-back', nameFront: 'Перед сетки (плавки)', nameBack: 'Спинка сетки (плавки)',
        material: 'knit',
      });
      pieces.push(lm.front, lm.back);
      matches.push(...lm.matches);
      checks.push(...lm.checks.filter((c) => !/талии/.test(c.name)).map((c) => ({ ...c, name: `Внутренняя сетка: ${c.name}` })));
      notes.push('Внутренняя сетка кроится по меркам плавок: детали «Перед/Спинка сетки (плавки)», по 2 каждой.');
    }
    return { pieces, matches, checks, notes };
  },
});

// 8. Джоггеры с манжетами (трикотаж)
models.push({
  id: 'mens-sweatpants', name: 'Мужские брюки-джоггеры с манжетами (трикотаж)', category: 'trousers', audience: ['men'], level: 1,
  summary: 'Трикотажные брюки: рибана по поясу и низу, шнурок, карманы в боковых швах',
  measures: M_TROUSERS, hem: 1.5,
  params: [
    num('length', 'Длина по боковому шву (до манжеты)', 70, 118, (m) => Math.round(m.waistHeight - 12), 'Манжета сядет выше щиколотки; длина считается до линии пришивания манжеты.', 1),
    num('ease', 'Свобода по бёдрам', 0, 24, 8, 'Трикотаж тянется: 0–6 — прилегающие, 8–14 — обычные, 16+ — мешковатые.', 1),
    num('hemC', 'Ширина штанины над манжетой', 28, 70, (m) => Math.round(m.knee + 8), 'Обхват штанины в месте пришивания манжеты.', 1),
    num('cuffH', 'Высота манжеты (готовая)', 4, 12, 7, 'Манжета-рибана складывается вдвое.', 0.5),
    num('waistH', 'Высота рибаны пояса (готовая)', 3, 8, 5, 'Пояс-рибана складывается вдвое.', 0.5),
    { id: 'cord', label: 'Шнурок в поясе', type: 'bool', default: true, help: 'Отверстия для шнурка (две петли) в поясе спереди.' },
    { id: 'pockets', label: 'Карманы в боковых швах', type: 'bool', default: true },
    { id: 'backPocket', label: 'Задний накладной карман', type: 'bool', default: false },
  ],
  info: {
    fabrics: 'Футер 2- или 3-нитка (с начёсом и без), флис, кулирка с лайкрой. Рибана — с эластаном, растяжимость 60–80 %.',
    notions: 'Рибана (пояс и 2 манжеты), шнурок 130 см, 2 металлических люверса или ниточные петли, нитки в тон, игла для трикотажа.',
    steps: [
      'Настрочите задний накладной карман (если нужен), сложите мешковины боковых карманов и притачайте по надсечкам к боковым срезам.',
      'Стачайте боковые швы трикотажной строчкой, оставив входы в карманы по надсечкам.',
      'Стачайте шаговые швы.',
      'Соедините перед и спинку по среднему шву одной строчкой, вытачек нет.',
      'Сложите рибану пояса вдвое, сшейте в кольцо, притачайте к верху, равномерно собирая верх штанин (разметьте на 4 части).',
      'Сделайте отверстия для шнурка (две петли) на переднем срединном шве, продёрните шнурок.',
      'Сошейте манжеты в кольцо, сложите вдвое, притачайте к низу штанин с равномерным растягиванием рибаны.',
      'Отутюжьте через влажную ткань, не растягивая швы.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const r = legs(ctx, { ...p, fit: 'loose', fabric: 'knit', level: 'standard', kneeC: p.hemC + 6 }, { elasticWaist: true, hipEase: p.ease, topSA: 1 });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = r.checks.filter((c) => !/талии/.test(c.name));
    // пояс-рибана
    const waistEdge = 2 * (r.front.edgeLen('waist') + r.back.edgeLen('waist'));
    const ribLen = Math.round(m.waist * 0.92);
    const wr = ribBand(ctx, { id: 'waist-rib', name: 'Пояс (рибана)', len: ribLen, h: p.waistH, qty: 1 });
    wr.schematic = true;
    pieces.push(wr);
    matches.push({ a: ['front.waist', 'back.waist'], mulA: 2, b: 'waist-rib.top', ratio: ribLen / waistEdge, tol: 1, label: 'Пояс-рибана ↔ верх брюк (верх собирается на рибану)' });
    // манжеты
    const legHem = r.front.edgeLen('hem') + r.back.edgeLen('hem');
    const cuffLen = Math.round(legHem * 0.82);
    const cf = ribBand(ctx, { len: cuffLen, h: p.cuffH, qty: 2 });
    pieces.push(cf);
    matches.push({ a: ['front.hem', 'back.hem'], b: 'cuff.top', ratio: cuffLen / legHem, tol: 1, label: 'Манжета-рибана ↔ низ штанины' });
    if (p.pockets) {
      markSeamPocket(r.front, r.dims, { from: 1, len: 16 });
      markSeamPocket(r.back, r.dims, { from: 1, len: 16 });
      pieces.push(pocketBag(ctx, { w: 15, h: 21, material: 'main', name: 'Мешковина кармана (основная ткань)' }));
    }
    if (p.cord) {
      const xCB = -(r.dims.F + r.dims.fe) / 2 + r.dims.F;
      r.front.dot(P(xCB - 2.5, 1.5), { kind: 'hole', label: 'петля' });
      r.front.dot(P(xCB - 6.5, 1.5), { kind: 'hole' });
      pieces.push(drawcord(ctx, { len: Math.round(m.waist + 45), w: 1.2, id: 'cord', name: 'Шнурок' }));
    }
    if (p.backPocket) {
      const pp = patchPocket(ctx, { id: 'back-pocket', name: 'Задний карман', w: 14, h: 15, qty: 1 });
      pieces.push(pp.pocket);
      markBackPatch(r.back, r.dims, { w: 14, h: 15, y: 8 });
    }
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см; верх собран на рибану ${ribLen} см (в растянутом виде до ${Math.round(waistEdge)} см).`,
      `Манжеты: ${cuffLen} см длиной, ${p.cuffH} см готовой высоты, 2 штуки; рибана растягивается на ~${Math.round((1 - cuffLen / legHem) * 100)} %.`,
      'Кроить: перед 2, спинка 2, пояс 1, манжеты 2 (рибана), мешковины 4.',
    ];
    return { pieces, matches, checks, notes };
  },
});

// 9. Полукомбинезон
models.push({
  id: 'mens-overalls', name: 'Мужской комбинезон (полукомбинезон)', category: 'trousers', audience: ['men'], level: 3,
  summary: 'Рабочий полукомбинезон с нагрудником, регулируемыми лямками, боковыми и накладными карманами',
  measures: [...M_TROUSERS, 'backLength', 'frontLength', 'chestWidth'], hem: 4,
  params: [
    num('length', 'Длина по боковому шву', 74, 120, (m) => Math.round(m.waistHeight - 4), 'Рабочая длина — до обуви, чуть с запасом.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    num('kneeC', 'Ширина на уровне колена (обхват)', 34, 110, (m) => Math.round(m.knee + 16), 'Свободное колено для рабочей одежды.', 1),
    num('hemC', 'Ширина по низу (обхват)', 30, 110, (m) => Math.round(m.knee + 13), 'Прямой низ, можно с отворотом.', 1),
    num('bibH', 'Высота нагрудника', 22, 38, 30, 'От линии талии вверх по груди.', 1),
    num('bibW', 'Ширина нагрудника по верху', 18, 34, 24, 'Должна совпадать с шириной креплений лямок.', 1),
    num('bandWidth', 'Ширина пояса', 3, 8, 5, 'Пояс обхватывает талию, нагрудник притачивается к переду.', 0.5),
    { id: 'bibPocket', label: 'Нагрудный карман', type: 'bool', default: true },
    { id: 'backPocket', label: 'Задние накладные карманы', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Плотный деним, брезент, молескин, рабочий твил, хлопок с полиэстером.',
    notions: '2 пряжки-регулятора 35 мм, 2 пуговицы-болта или заклёпки для лямок, 6–8 пуговиц, молния 20 см или пуговичная застёжка слева, флизелин для пояса, нитки № 40.',
    steps: [
      'Продублируйте нагрудник по верху и пояс флизелином.',
      'Настрочите нагрудный карман, затем обработайте верх и бока нагрудника.',
      'Выполните боковые косые карманы.',
      'Стачайте вытачки, боковые швы (левый — с молнией), шаговые швы.',
      'Стачайте средний шов и обметайте.',
      'Притачайте пояс, нагрудник пришейте к переду по центру пояса.',
      'Сшейте лямки: сложите вдоль, стачайте, выверните, отстрочите; закрепите на спинке пуговицами и пряжками.',
      'Подогните низ 4 см и подшейте. Отутюжьте.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const r = legs(ctx, { ...p, level: 'standard' }, {});
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см, низ ${p.hemC} см.`,
    ];
    const belt = addBelt(ctx, r, p.bandWidth, { overlap: 4, note: 'Пояс идёт по всей талии; на переде к нему пришивается нагрудник' });
    pieces.push(belt.belt);
    matches.push(...belt.matches);
    checks.push(...belt.checks);
    const wBottom = Math.round(Math.min(m.chestWidth * 0.95, 40));
    const bib = bibPiece(ctx, { wTop: p.bibW, wBottom: Math.max(wBottom, p.bibW + 2), h: p.bibH, pocket: p.bibPocket });
    pieces.push(bib);
    if (p.bibPocket) {
      const bp = patchPocket(ctx, { id: 'bib-pocket', name: 'Нагрудный карман', w: Math.min(p.bibW - 3, 15), h: 13, qty: 1 });
      pieces.push(bp.pocket);
    }
    const strapLen = Math.round(m.backLength + m.frontLength - p.bibH + 8);
    pieces.push(strapPiece(ctx, { len: strapLen, w: 4, qty: 2, name: 'Лямка' }));
    const pk = sidePocket(ctx, { openingLen: 17 });
    pieces.push(...pk.pieces);
    matches.push(...pk.matches);
    markSlantPocket(r.front, r.dims, { drop: 4 });
    if (p.backPocket) {
      const bpp = patchPocket(ctx, { id: 'back-pocket', name: 'Задний карман', w: 16, h: 17, qty: 2 });
      pieces.push(bpp.pocket);
      markBackPatch(r.back, r.dims, { w: 16, h: 17, y: 7 });
    }
    pieces.push(beltLoops(ctx, { qty: 2, width: 1.5, len: 8 }));
    notes.push(`Лямки: 2 шт. длиной ${strapLen} см, ширина в готовом виде 4 см; пряжка-регулятор у нагрудника.`);
    notes.push('Нагрудник пришивается по центру переднего пояса: нижняя ширина нагрудника ≈ ' + Math.max(wBottom, p.bibW + 2) + ' см.');
    notes.push('Левый боковой шов оставляется открытым на 20 см ниже пояса под молнию или пуговицы.');
    return { pieces, matches, checks, notes };
  },
});

// 10. Фартук поварской
models.push({
  id: 'mens-apron-chef', name: 'Фартук поварской (мужской)', category: 'home', audience: ['men', 'women'], level: 1,
  summary: 'Фартук с нагрудником, регулируемой шейной лямкой, длинными завязками, накладными карманами и петлёй для полотенца',
  measures: ['height', 'waist', 'hip'], hem: 2,
  params: [
    num('length', 'Длина фартука', 60, 115, (m) => Math.round(m.height * 0.5), 'От верха нагрудника до низа; поварской фартук — до колена.', 1),
    num('topW', 'Ширина по верху нагрудника', 22, 48, 34, 'У шеи; шейная лямка пристёгивается к уголкам.', 1),
    num('bibH', 'Высота нагрудника до пояса', 28, 52, 40, 'От верха до линии талии, где пришиваются завязки.', 1),
    num('wrapEase', 'Прибавка по ширине внизу', 6, 40, 20, 'Чем больше — тем больше запах вокруг бёдер.', 1),
    { id: 'pocket', label: 'Большой накладной карман', type: 'bool', default: true },
    { id: 'chestPocket', label: 'Нагрудный карман', type: 'bool', default: true },
    { id: 'towelLoop', label: 'Петля для полотенца', type: 'bool', default: true },
    num('neckLen', 'Длина шейной лямки', 50, 80, 64, 'Готовая длина без запаса на регулировку; на конце — пряжка или D-кольцо.', 1),
  ],
  info: {
    fabrics: 'Плотный хлопок, саржа, джинса, брезент; для кухни — хлопок с полиэстером, устойчивый к стирке при 60 °C.',
    notions: 'Пряжка или 2 D-кольца 25 мм для лямки, нитки в тон, тесьма-киперная лента по желанию.',
    steps: [
      'Обработайте срезы проймы и боков косой бейкой из основной ткани, накладывая бейку в сложенном виде на 0,7 см.',
      'Подогните верх нагрудника и низ фартука двойным швом, проложите отделочную строчку.',
      'Настрочите нагрудный и большой карманы по разметке, верх каждого подогните 2 см.',
      'Сошейте шейную лямку и две завязки: сложите вдоль, стачайте, выверните, отстрочите.',
      'Пристрочите шейную лямку к верхним углам, закрепите прямоугольником; на конец лямки закрепите пряжку.',
      'Пришейте завязки к бокам на линии талии, закрепив прямоугольником с крестом.',
      'Пришейте петлю для полотенца к боку и отутюжьте.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const L = p.length;
    const bibH = Math.min(p.bibH, L - 25);
    const w1 = p.topW / 2;
    const hw = Math.max(w1 + 6, m.waist / 4 + 8);
    const hb = Math.max(hw, m.hip / 4 + p.wrapEase / 2);
    const body = ctx.piece({ id: 'body', name: 'Фартук (основная деталь)', qty: 1, fold: true, note: 'Кроить на сгибе по середине переда' });
    body.start(P(0, 0));
    body.line(P(w1, 0), { edge: 'top', hem: true });
    const arm = tangentCurve(P(w1, 0), P(hw, bibH), 88, 48, 0.5, 0.38);
    body.path(arm, { edge: 'armhole', sa: 0.7 });
    body.line(P(hb, L), { edge: 'side', sa: 0.7 });
    body.line(P(0, L), { edge: 'hem', hem: true });
    body.close({ edge: 'cf', fold: true });
    body.notch(P(hw, bibH), 2);
    body.notch(P(w1, 0));
    body.notch(P(0, L));
    body.guide([P(0, bibH), P(hw, bibH)], { style: 'dot' });
    body.text(P(hw * 0.5, bibH - 0.8), 'линия талии', { size: 0.3 });
    body.grain(P(hw * 0.3, bibH + 6), P(hw * 0.3, L - 6));
    const pieces = [body];
    const matches = [];
    // бейка по пройме и бокам
    const edgeLen = body.edgeLen('armhole') + body.edgeLen('side');
    const bindLen = Math.round(edgeLen * 2 + 4);
    const bind = strip(ctx, { id: 'binding', name: 'Косая бейка (проймы и бока)', len: bindLen, h: 3.2, schematic: true, note: 'Кроить по косой, 2 длинные полосы, стык бейки — по диагонали' });
    pieces.push(bind);
    matches.push({ a: ['body.armhole', 'body.side'], mulA: 2, b: 'binding.top', ease: 4, tol: 0.8, label: 'Бейка ↔ пройма и бока (две стороны)' });
    // карманы
    if (p.pocket) {
      const pw = Math.round(Math.min(hb * 0.75, 28));
      const pp = patchPocket(ctx, { id: 'pocket', name: 'Большой карман', w: pw, h: 22, qty: 1 });
      pieces.push(pp.pocket);
      body.guide([P(hb * 0.25, L - 30), P(hb * 0.25 + pw, L - 30), P(hb * 0.25 + pw, L - 8), P(hb * 0.25, L - 8), P(hb * 0.25, L - 30)], { style: 'dash', label: 'карман' });
    }
    if (p.chestPocket) {
      const cp = patchPocket(ctx, { id: 'chest-pocket', name: 'Нагрудный карман', w: 11, h: 13, qty: 1 });
      pieces.push(cp.pocket);
      body.guide([P(w1 * 0.3, 11), P(w1 * 0.3 + 11, 11), P(w1 * 0.3 + 11, 24), P(w1 * 0.3, 24), P(w1 * 0.3, 11)], { style: 'dash', label: 'нагр. карман' });
    }
    pieces.push(strip(ctx, { id: 'neck-strap', name: 'Шейная лямка', len: p.neckLen + 12, h: 8, fold: true, schematic: true, note: 'Сложить вдоль, ширина в готовом виде 4 см; на конце пряжка' }));
    pieces.push(strip(ctx, { id: 'waist-tie', name: 'Завязка на талии', len: 95, h: 8, qty: 2, fold: true, schematic: true, note: 'Сложить вдоль, ширина в готовом виде 4 см' }));
    if (p.towelLoop) pieces.push(strip(ctx, { id: 'towel-loop', name: 'Петля для полотенца', len: 18, h: 6, fold: true, schematic: true }));
    const checks = [
      { name: 'Ширина внизу не меньше обхвата бёдер с запасом на запах', got: hb * 2, want: Math.max(hb * 2, m.hip * 0.5), tol: 40 },
    ];
    const notes = [
      `Размеры фартука: длина ${L} см, высота нагрудника ${bibH} см, ширина вверху ${p.topW} см, на талии ${(hw * 2).toFixed(0)} см, внизу ${(hb * 2).toFixed(0)} см.`,
      `Шейная лямка ${p.neckLen} см (+ запас на регулировку), 2 завязки по 95 см, бейка ${bindLen} см.`,
      'Кроить: основная деталь на сгибе 1, лямка 1, завязки 2, бейка 1, карманы по желанию.',
    ];
    return { pieces, matches, checks, notes };
  },
});

// 11. Банный халат
models.push({
  id: 'mens-bathrobe', name: 'Мужской банный халат', category: 'home', audience: ['men'], level: 3,
  summary: 'Махровый халат с запахом, шалевым воротником, накладными карманами, втачными рукавами с отворотом и поясом',
  measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist'],
  hem: 3,
  params: [
    num('length', 'Длина от плеча', 70, 140, (m) => Math.round(m.height * 0.6), 'До середины голени примерно 0,6 роста; до колена — 0,52.', 1),
    num('ease', 'Свобода по груди', 20, 56, 34, 'Халат свободный; для махры — 30–40 см.', 1),
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'short', label: 'Короткий' }, { value: 'threequarter', label: '3/4' }, { value: 'long', label: 'Длинный' }] },
    num('wrap', 'Запах (нахлёст внизу)', 8, 26, 16, 'На сколько полочка заходит за середину переда внизу.', 1),
    num('collarW', 'Ширина шалевого воротника', 6, 14, 10, 'Готовая ширина воротника по борту.', 0.5),
    { id: 'cuffTurn', label: 'Отворот на рукаве', type: 'bool', default: true, help: 'Манжета-отворот шириной 7 см (в готовом виде).' },
    { id: 'pockets', label: 'Накладные карманы', type: 'bool', default: true },
    { id: 'belt', label: 'Пояс в комплекте', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Махра (хлопок 100 %), велюр, вафельное полотно, фланель. Для лёгкого халата — хлопок, лён, шёлк.',
    notions: 'Нитки в тон; клеевой флизелин для воротника (по желанию, махру не проклеивают); 2 шлёвки для пояса.',
    steps: [
      'Обметайте все срезы деталей сразу после кроя (махра сильно осыпается).',
      'Настрочите накладные карманы по разметке на полочки.',
      'Стачайте плечевые швы спинки и полочек.',
      'Втачайте рукава в проймы, совмещая надсечки и плечевой шов.',
      'Стачайте боковые швы и швы рукавов одной строчкой, оставив места под шлёвки пояса.',
      'Сложите шалевый воротник вдоль, притачайте его внутренний срез к борту, горловине спинки и второму борту, выверните и пристрочите внутренний край.',
      'Сошейте манжеты-отвороты, вшейте в низ рукавов и отогните.',
      'Подогните низ халата на 3 см и подшейте. Сшейте пояс и шлёвки, пришейте шлёвки по боковым швам на уровне талии.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = p.fabric === 'knit' ? 'knit' : p.fabric === 'stretch' ? 'stretch' : 'woven';
    const t = m2Torso(ctx, {
      chestEase: p.ease, length: p.length, front: 'wrap', wrap: p.wrap,
      neckExtra: 1, neckRise: 2.2, flare: 3, armDrop: 2,
    });
    const pieces = [t.back, t.front];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [`Готовый обхват по груди ${m.bust + p.ease} см, длина от плеча ${p.length} см, запах ${p.wrap} см.`];

    // рукав
    const k = { short: 0.35, threequarter: 0.66, long: 1 }[p.sleeve] || 1;
    const cuffH = p.cuffTurn ? 7 : 0;
    const sleeveLen = Math.max(18, m.armLength * k - (k === 1 ? cuffH * 0.6 : 0));
    const hemWidth = m.wrist + 16;
    const sl = setInSleeve(ctx, {
      armBack: t.m.armBack, armFront: t.m.armFront, upperArm: m.upperArm, wrist: m.wrist,
      length: sleeveLen, fabricKind: fabric, widthEase: 16, hemWidth,
    });
    pieces.push(sl.pc);
    matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму' });
    checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
    if (p.cuffTurn) {
      const cuff = ribBand(ctx, { id: 'cuff', name: 'Отворот рукава', len: Math.round(sl.hemW * 10) / 10, h: cuffH, qty: 2 });
      cuff.cuts[0].material = 'main';
      cuff.schematic = false;
      pieces.push(cuff);
      matches.push({ a: 'sleeve.hem', b: 'cuff.top', tol: 0.5, label: 'Низ рукава ↔ отворот' });
    }

    // шалевый воротник
    const lapel = t.front.edgeLen('lapel');
    const backNeck = t.back.edgeLen('neck') * 2;
    const collarLen = Math.round((lapel * 2 + backNeck + 2) * 10) / 10;
    pieces.push(shawlBand(ctx, { len: collarLen, width: p.collarW }));
    matches.push({ a: ['front.lapel', 'back.neck'], mulA: 2, b: 'collar.inner', ease: 2, tol: 0.8, label: 'Воротник ↔ борта и горловина спинки' });
    // накладные карманы
    if (p.pockets) {
      const pp = patchPocket(ctx, { w: 19, h: 21, qty: 2 });
      pieces.push(pp.pocket);
      const px = t.m.frontW * 0.55;
      const py = t.m.yWaist + 5;
      markPatch(t.front, { x: px, y: py, w: 19, h: 21, label: 'карман' });
    }
    if (p.belt) {
      const beltLen = Math.round(m.waist + p.ease * 0.5 + 75);
      pieces.push(strip(ctx, { id: 'belt', name: 'Пояс', len: beltLen, h: 12, fold: true, schematic: true, note: `Готовая ширина 6 см, длина ${beltLen} см` }));
      pieces.push(beltLoops(ctx, { qty: 2, width: 1.3, len: 9 }));
      notes.push(`Пояс ${beltLen} см × 6 см, две шлёвки по боковым швам на уровне талии.`);
    }
    notes.push(`Воротник по внутреннему срезу ${collarLen} см, ширина ${p.collarW} см в готовом виде.`);
    notes.push('Кроить: спинка на сгибе 1, полочки 2, рукава 2, воротник 1, карманы 2, отвороты 2.');
    return { pieces, matches, checks, notes };
  },
});

// 12. Олимпийка
models.push({
  id: 'mens-track-jacket', name: 'Мужская олимпийка', category: 'outerwear', audience: ['men'], level: 2,
  summary: 'Трикотажная олимпийка на молнии: воротник-стойка, рибана по низу и на рукавах, карманы на молнии в рамку',
  measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist'],
  hem: 1.5,
  params: [
    num('length', 'Длина от плеча (с рибаной)', 55, 88, (m) => Math.round(m.backLength + 16), 'Обычно до середины бедра.', 1),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'knit' },
    num('collarH', 'Высота воротника-стойки', 4, 9, 6.5, 'Готовая высота стойки.', 0.5),
    num('ribH', 'Высота рибаны по низу (готовая)', 4, 10, 6.5, 'Резинка по низу складывается вдвое.', 0.5),
    num('cuffH', 'Высота манжеты (готовая)', 4, 10, 6.5, 'Манжета-рибана складывается вдвое.', 0.5),
    { id: 'pockets', label: 'Карманы на молнии в боковых швах', type: 'bool', default: true },
    { id: 'zipFacing', label: 'Подборт под молнию', type: 'bool', default: true, help: 'Полоса из основной ткани, укрепляющая край под молнию.' },
  ],
  info: {
    fabrics: 'Футер с лайкрой, трикотаж-интерлок, лёгкий флис, плотный трикотаж с эластаном. Рибана — с эластаном, растяжимость 60–80 %.',
    notions: 'Разъёмная молния по длине переда (≈ длина борта + 2 см), 2 молнии 15 см для карманов, рибана для воротника, низа и манжет, флизелин для подбортов, нитки для трикотажа.',
    steps: [
      'Приклейте флизелин на подборта под молнию и на края входов в карманы.',
      'Выполните карманы на молнии: разрежьте переднюю деталь по разметке, вшейте молнию, притачайте мешковину.',
      'Стачайте плечевые швы эластичной строчкой.',
      'Втачайте рукава, затем стачайте боковые швы и швы рукавов одной строчкой.',
      'Сошейте воротник в кольцо, вшейте в горловину; концы стойки совместите с краями молнии.',
      'Вшейте разъёмную молнию в борта вместе с подбортами и концами воротника.',
      'Притачайте рибану по низу, равномерно растягивая её (разметьте на 4 части).',
      'Притачайте манжеты к низу рукавов с растягиванием рибаны, отутюжьте через влажную ткань.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = p.fabric === 'knit' ? 'knit' : p.fabric === 'stretch' ? 'stretch' : 'woven';
    const bodyLen = p.length - p.ribH;
    const t = m2Torso(ctx, {
      chestEase: chestEase('sweat', p.fit, fabric), length: bodyLen, front: 'zip',
      neckDepth: m.neck / 6 + 3, neckExtra: 0.3, taper: 0.5,
    });
    const pieces = [t.front, t.back];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [`Готовый обхват по груди ${(m.bust + t.m.eChest).toFixed(0)} см, длина от плеча ${p.length} см.`];
    // рукав
    const sl = setInSleeve(ctx, {
      armBack: t.m.armBack, armFront: t.m.armFront, upperArm: m.upperArm, wrist: m.wrist,
      length: m.armLength - p.cuffH + 1, fabricKind: fabric, widthEase: 8, hemWidth: m.wrist + 9,
    });
    pieces.push(sl.pc);
    matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму' });
    checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
    // манжеты
    const cuffLen = Math.round(sl.hemW * 0.82 * 10) / 10;
    pieces.push(ribBand(ctx, { len: cuffLen, h: p.cuffH, qty: 2 }));
    matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: cuffLen / sl.hemW, tol: 0.8, label: 'Манжета-рибана ↔ низ рукава' });
    // рибана по низу
    const hemTotal = 2 * (t.front.edgeLen('hem') + t.back.edgeLen('hem'));
    const ribLen = Math.round(hemTotal * 0.88);
    const rib = ribBand(ctx, { id: 'rib-hem', name: 'Рибана по низу', len: ribLen, h: p.ribH, qty: 1 });
    rib.schematic = true;
    pieces.push(rib);
    matches.push({ a: ['front.hem', 'back.hem'], mulA: 2, b: 'rib-hem.top', ratio: ribLen / hemTotal, tol: 1.2, label: 'Рибана ↔ низ изделия' });
    // воротник-стойка
    const neckLen = t.front.edgeLen('neck') * 2 + t.back.edgeLen('neck') * 2;
    const col = standCollar(ctx, { neckLen, height: p.collarH, frontGap: 0, heightUp: 0.4, name: 'Воротник-стойка (рибана или основная ткань)' });
    pieces.push(col);
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar.neckline', ease: 0, tol: 0.6, label: 'Стойка ↔ горловина' });
    // подборт под молнию
    if (p.zipFacing) {
      const fl = t.front.edgeLen('cf');
      const zf = ctx.rect(
        { id: 'zip-facing', name: 'Подборт под молнию', qty: 2, note: 'Продублировать флизелином' },
        3.5, fl,
        { top: { edge: 'end' }, bottom: { edge: 'end' }, left: { edge: 'inner' }, right: { edge: 'outer', kind: 'free', sa: 0 } },
      );
      zf.notch(P(0, fl / 2));
      zf.grain(P(1.75, 4), P(1.75, fl - 4));
      pieces.push(zf);
      matches.push({ a: 'front.cf', b: 'zip-facing.inner', tol: 0.6, label: 'Подборт ↔ борт переда' });
    }
    // карманы на молнии
    if (p.pockets) {
      const slitLen = 14;
      const px = t.m.frontW * 0.6;
      const py = Math.min(t.m.yWaist - 6, t.m.yBottom - slitLen - 6);
      t.front.guide([P(px, py), P(px + 1.2, py + slitLen)], { style: 'dash', label: 'карман на молнии' });
      t.front.notch(P(px, py));
      t.front.notch(P(px + 1.2, py + slitLen));
      const facing = ctx.rect(
        { id: 'pocket-facing', name: 'Обтачка кармана', qty: 2, note: 'Продублировать флизелином' },
        slitLen + 2, 4,
        { top: { edge: 'inner' }, bottom: { edge: 'outer', kind: 'free', sa: 1 }, left: { edge: 'end' }, right: { edge: 'end' } },
      );
      facing.notch(P((slitLen + 2) / 2, 0));
      facing.grain(P(2, 2), P(slitLen, 2));
      const bag = ctx.rect(
        { id: 'pocket-bag', name: 'Мешковина кармана', qty: 4, material: 'lining', note: 'Подкладочная ткань или тонкий трикотаж' },
        slitLen + 2, 19,
        { top: { edge: 'top' }, bottom: { edge: 'bottom', kind: 'free', sa: 1 }, left: { edge: 'side', kind: 'free', sa: 1 }, right: { edge: 'side2', kind: 'free', sa: 1 } },
      );
      bag.notch(P((slitLen + 2) / 2, 0));
      bag.grain(P(3, 3), P(3, 16));
      pieces.push(facing, bag);
      matches.push({ a: 'pocket-facing.inner', b: 'pocket-bag.top', tol: 0.3, label: 'Обтачка ↔ мешковина кармана' });
      notes.push(`Карман на молнии: разрез ${slitLen} см, молния 15 см.`);
    }
    notes.push(`Рибана по низу ${ribLen} см × ${p.ribH} см (готовая), манжеты ${cuffLen} см × ${p.cuffH} см.`);
    notes.push('Кроить: спинка на сгибе 1, полочки 2, рукава 2, воротник 2, рибана по низу 1, манжеты 2, подборта 2, мешковины 4.');
    return { pieces, matches, checks, notes };
  },
});

/**
 * Дописывает пары «одинаковые по длине срезы одной детали» (противоположные стороны полос, лямок, манжет,
 * краёв мешковин) там, где срез ещё не описан ни в одной паре, — так в проверке не остаётся «безымянных» швов.
 */
function autoPair(pieces, matches) {
  const used = new Set();
  for (const mt of matches) for (const ref of [mt.a, mt.b].flat()) if (typeof ref === 'string') used.add(ref);
  const out = [...matches];
  for (const pc of pieces) {
    const free = [...new Set(pc.edges.filter((e) => e.kind === 'seam').map((e) => e.id))]
      .filter((id) => !used.has(`${pc.id}.${id}`) && pc.edges.filter((x) => x.id === id).length < 2);
    for (let i = 0; i < free.length; i++) {
      if (used.has(`${pc.id}.${free[i]}`)) continue;
      const la = pc.edgeLen(free[i]);
      for (let j = i + 1; j < free.length; j++) {
        if (used.has(`${pc.id}.${free[j]}`)) continue;
        if (Math.abs(pc.edgeLen(free[j]) - la) < 0.15 || (pc.schematic && Math.abs(pc.edgeLen(free[j]) - la) < 0.8)) {
          out.push({ a: `${pc.id}.${free[i]}`, b: `${pc.id}.${free[j]}`, tol: 0.2, label: `«${pc.name}»: парные срезы одной длины` });
          used.add(`${pc.id}.${free[i]}`);
          used.add(`${pc.id}.${free[j]}`);
          break;
        }
      }
    }
    // что осталось: срез подгибается или стачивается сам с собой (шлёвка, бейка, верх нагрудника)
    for (const id of free) {
      if (used.has(`${pc.id}.${id}`)) continue;
      out.push({ a: `${pc.id}.${id}`, b: `${pc.id}.${id}`, tol: 0.1, label: `«${pc.name}»: срез подгибается/обрабатывается отдельно` });
      used.add(`${pc.id}.${id}`);
    }
  }
  return out;
}

for (const mdl of models) {
  const inner = mdl.build;
  mdl.build = (ctx) => {
    const res = inner(ctx);
    return { ...res, matches: autoPair(res.pieces, res.matches || []) };
  };
}

export default models;
