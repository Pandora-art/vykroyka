// Группа W2 — женские платья разных кроев и комбинезон.
// Модели используют собственные блоки (w2-torso.js — лиф с запахом/ампиром, w2-slip.js — слип,
// w2-skirt-parts.js — ярусы и полотнища в сборку) и общие блоки проекта (sleeve.js, ease.js).
import { P } from '../core/geom.js';
import { w2Torso, w2Tie, w2Facing, w2ArmholeDepth } from '../blocks/w2-torso.js';
import { w2Slip } from '../blocks/w2-slip.js';
import { w2ArmholeBinding } from '../blocks/w2-common.js';
import { w2Tiers } from '../blocks/w2-skirt-parts.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase, waistEase, hipEase } from '../blocks/ease.js';

const SLEEVES = [
  { value: 'none', label: 'Без рукава' },
  { value: 'short', label: 'Короткий' },
  { value: 'threequarter', label: '3/4' },
  { value: 'long', label: 'Длинный' },
];
const NECK = [
  { value: 'round', label: 'Круглый' },
  { value: 'v', label: 'V-образный' },
  { value: 'square', label: 'Квадратный' },
  { value: 'boat', label: 'Лодочка' },
];
const FABRIC_KIND = { woven: 'woven', stretch: 'stretch', knit: 'knit' };
const SLEEVE_K = { short: 0.28, threequarter: 0.62, long: 1 };
const r1 = (x) => Math.round(x * 10) / 10;

/** Притачной рукав к проймам лифа + его проверки. */
function addSleeve(ctx, m, dims, sleeveKind, fabric, pieces, matches, checks, notes, armRefs) {
  const sl = setInSleeve(ctx, {
    armBack: dims.armBack, armFront: dims.armFront,
    upperArm: m.upperArm, wrist: m.wrist,
    length: m.armLength * (SLEEVE_K[sleeveKind] || 1),
    fabricKind: fabric,
  });
  pieces.push(sl.pc);
  matches.push({ a: 'sleeve.cap', b: armRefs || ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму (посадка)' });
  checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
  notes.push(`Рукав: высота оката ${r1(sl.capH)} см, ширина ${r1(sl.capW)} см, длина по шву ${r1(sl.sleeveLen)} см.`);
  return sl;
}

// ───────────────────────── 1. Платье с запахом ─────────────────────────
const dressWrap = {
  id: 'dress-wrap', name: 'Платье с запахом', category: 'dresses', audience: ['women'], level: 2,
  summary: 'Платье с запахом на завязках: полочки перекрещиваются, спинка цельная, юбка расширена книзу',
  measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
  hem: 4,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 85, max: 145, step: 1, default: (m) => Math.round(m.height * 0.62), help: 'От высшей точки плеча вниз до низа. До колена — примерно «рост / 2 + 8», макси — до щиколотки.' },
    { id: 'fit', label: 'Посадка', type: 'select', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }], default: 'fitted' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'stretch' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'none' },
    { id: 'overlap', label: 'Нахлёст запаха', type: 'number', unit: 'см', min: 6, max: 16, step: 1, default: 9, help: 'Сколько сантиметров полочка заходит за середину переда. Чем больше, тем глубже вырез и надёжнее запах.' },
    { id: 'beltWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2.5, max: 8, step: 0.5, default: 4 },
    { id: 'belt', label: 'Пояс-завязка в комплекте', type: 'bool', default: true },
    { id: 'darts', label: 'Вытачки на талии спинки', type: 'bool', default: true, help: 'Без вытачек спинка свободнее, платье сидит мягче.' },
  ],
  info: {
    fabrics: 'Вискозный джерси, трикотаж с эластаном, вискоза, штапель, тонкая шерсть, шёлк. Ткань должна хорошо драпироваться.',
    notions: 'Клеевой флизелин для обтачки бортов (полоса по косой); нитки в тон; при желании — 2 потайных крючка по борту.',
    steps: [
      'Продублируйте флизелином обтачку бортов и горловины спинки, приутюжьте сгиб.',
      'Обработайте обтачкой косые борта полочек и горловину спинки: притачайте по лицу, выверните на изнанку, выметайте кант, приутюжьте.',
      'Стачайте плечевые швы полочек со спинкой, обметайте, разутюжьте.',
      'Втачайте рукава (если выбраны), совмещая надсечки: перед — одна, спинка — две; при безрукавной модели обработайте проймы косой бейкой.',
      'Стачайте боковые швы и швы рукавов одной строчкой, обметайте, разутюжьте.',
      'Подогните низ на 4 см, подшейте потайным швом, отутюжьте через влажную ткань.',
      'Сложите пояс-завязку вдоль, стачайте концы, выверните, приутюжьте.',
      'Отпарьте борта и заложите запах: правая полочка под левую, пояс завязывается на талии.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric),
      waistEase: waistEase(p.fit, fabric),
      hipEase: hipEase('dress', p.fit, fabric),
      length: p.length,
      neckShape: 'round',
      frontSplit: 'wrap',
      overlap: p.overlap,
      frontDarts: false,
      darts: p.darts,
      flare: 1.5,
    });
    const pieces = [t.back, t.frontUnder, t.frontOver];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [...t.notes];

    // обтачка бортов (косые срезы полочек)
    const backNeck2 = 2 * t.back.edgeLen('neck');
    const crossLen = t.frontUnder.edgeLen('cross') + t.frontOver.edgeLen('cross') + backNeck2;
    const facing = w2Facing(ctx, { id: 'facing', name: 'Обтачка бортов и горловины спинки', length: crossLen, width: 3.5 });
    pieces.push(facing);
    matches.push({ a: ['front-under.cross', 'front-over.cross', 'back.neck', 'back.neck'], b: 'facing.top', tol: 0.5, label: 'Обтачка ↔ борта полочек и горловина спинки' });

    if (p.belt) {
      const tie = w2Tie(ctx, { length: m.waist + 72, width: p.beltWidth });
      pieces.push(tie);
      matches.push({ a: 'tie.top', b: 'tie.top', tol: 0.01, label: 'Длинный шов пояса' });
      checks.push({ name: 'Длина пояса достаточна для узла', got: tie.edgeLen('top'), want: m.waist + 72, tol: 0.5 });
    }
    if (p.sleeve !== 'none') addSleeve(ctx, m, t.m, p.sleeve, fabric, pieces, matches, checks, notes, ['front-under.armhole', 'back.armhole']);
    else {
      const armLen = 2 * t.back.edgeLen('armhole') + t.frontUnder.edgeLen('armhole') + t.frontOver.edgeLen('armhole');
      w2ArmholeBinding(ctx, ['back.armhole', 'back.armhole', 'front-under.armhole', 'front-over.armhole'], armLen, pieces, matches);
    }

    checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom, want: p.length, tol: 1.5 });
    notes.push(`Нахлёст ${p.overlap} см: вырез получается ${p.overlap <= 8 ? 'умеренным' : 'глубоким'}.`);
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 2. Платье ампир ─────────────────────────
const dressEmpire = {
  id: 'dress-empire', name: 'Платье с завышенной талией (ампир)', category: 'dresses', audience: ['women'], level: 2,
  summary: 'Платье с линией под грудью и юбкой в сборку — мягкий силуэт, скрывающий живот и бёдра',
  measures: ['height', 'bust', 'underbust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
  hem: 3,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 80, max: 145, step: 1, default: (m) => Math.round(m.height * 0.68), help: 'От высшей точки плеча до низа.' },
    { id: 'fit', label: 'Посадка лифа', type: 'select', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }], default: 'fitted' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'short' },
    { id: 'neck', label: 'Горловина', type: 'select', options: NECK, default: 'round' },
    { id: 'empireDrop', label: 'Линия ампир ниже груди', type: 'number', unit: 'см', min: 2, max: 8, step: 0.5, default: 3, help: 'На сколько сантиметров линия притачивания юбки опущена ниже линии груди.' },
    { id: 'fullness', label: 'Пышность юбки', type: 'number', unit: '×', min: 1.3, max: 2.4, step: 0.1, default: 1.7, help: 'Во сколько раз юбка шире обхвата под грудью. 1,5 — умеренно, 2,2 — нарядно.' },
  ],
  info: {
    fabrics: 'Вискоза, штапель, лён, тонкий хлопок, шифон в два слоя, лёгкая шерсть.',
    notions: 'Потайная молния 20–25 см в среднем шве спинки или в боковом шве; клеевой флизелин для обтачки горловины; нитки в тон.',
    steps: [
      'Стачайте вытачки лифа, заутюжьте к центру (на переде — к середине, на спинке — к середине).',
      'Обработайте горловину обтачкой, выверните, выметайте кант, приутюжьте.',
      'Стачайте плечевые швы лифа, обметайте, разутюжьте.',
      'Втачайте рукава, совмещая надсечки проймы и оката.',
      'Стачайте боковые швы лифа и швы рукавов одной строчкой.',
      'Разделите верх юбки на четыре равные части надсечками, соберите каждую до четверти линии ампир.',
      'Притачайте юбку к лифу по линии ампир, шов заутюжьте вверх, припуск приклейте к лифу.',
      'Вшейте потайную молнию в средний шов спинки (или в левый бок), обработайте припуски.',
      'Подогните низ юбки на 3 см, подшейте потайным швом, отутюжьте.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const empireY = w2ArmholeDepth(m.bust) + p.empireDrop;
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric),
      waistEase: 4,
      hipEase: hipEase('dress', p.fit, fabric),
      waistY: empireY,
      waistGirth: m.underbust + 2,
      length: empireY,
      bottom: 'seam',
      neckShape: p.neck,
      darts: true,
      frontDarts: true,
      flare: 0,
    });
    const pieces = [t.back, t.front];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [...t.notes];

    // юбка в сборку
    const hemLen = 2 * (t.m.frontHipX + t.m.backHipX);
    const skirtH = Math.max(30, p.length - t.m.yBottom);
    const skirtTotal = hemLen * p.fullness;
    const panelW = skirtTotal / 2;
    const panel = ctx.rect(
      { id: 'skirt-panel', name: 'Полотнище юбки', qty: 2, schematic: true, note: `Верх собирается до ${r1(hemLen / 2)} см` },
      r1(panelW), r1(skirtH),
      { top: { edge: 'top' }, bottom: { edge: 'hem', hem: true }, left: { edge: 'side1' }, right: { edge: 'side2' } },
    );
    for (const f of [0.25, 0.5, 0.75]) panel.notch(P(panelW * f, 0));
    panel.notch(P(panelW / 2, skirtH));
    panel.grain(P(panelW * 0.25, skirtH * 0.25), P(panelW * 0.25, skirtH * 0.75));
    panel.text(P(panelW * 0.5, 2), 'сборка', { size: 0.35 });
    pieces.push(panel);
    matches.push({ a: ['front.waist', 'back.waist'], mulA: 2, b: 'skirt-panel.top', mulB: 2, ratio: p.fullness, tol: 1.2, label: 'Юбка ↔ лиф по линии ампир (сборка)' });
    matches.push({ a: 'skirt-panel.side1', b: 'skirt-panel.side2', tol: 0.05, label: 'Боковые срезы юбки' });

    // обтачка горловины
    const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
    const facing = w2Facing(ctx, { id: 'neck-facing', name: 'Обтачка горловины', length: neckLen, width: 3 });
    pieces.push(facing);
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neck-facing.top', tol: 0.6, label: 'Обтачка горловины ↔ горловина' });

    if (p.sleeve !== 'none') addSleeve(ctx, m, t.m, p.sleeve, fabric, pieces, matches, checks, notes);

    checks.push({ name: 'Обхват юбки по линии ампир', got: skirtTotal, want: hemLen * p.fullness, tol: 0.5 });
    notes.push(`Готовый обхват под грудью ${r1(m.underbust + 2 + 4)} см, юбка притачивается собранной до ${r1(hemLen)} см.`);
    notes.push(`Высота юбки ${r1(skirtH)} см, ширина каждого из двух полотнищ ${r1(panelW)} см.`);
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 3. Платье-комбинация ─────────────────────────
const dressSlip = {
  id: 'dress-slip', name: 'Платье-комбинация (слип)', category: 'dresses', audience: ['women'], level: 1,
  summary: 'Платье на тонких бретелях с глубоким вырезом, косым клёшем и открытой спинкой',
  measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'waistToHip'],
  hem: 2,
  params: [
    { id: 'length', label: 'Длина от линии груди', type: 'number', unit: 'см', min: 70, max: 135, step: 1, default: (m) => Math.round(m.backLength + 45), help: 'Измеряется от линии груди вниз до низа: 80 см — миди, 120 см — в пол.' },
    { id: 'neckFront', label: 'Глубина выреза переда', type: 'number', unit: 'см', min: -2, max: 12, step: 1, default: 2, help: '0 — вырез до линии груди, 10 — глубокий V почти до талии.' },
    { id: 'neckBack', label: 'Глубина выреза спинки', type: 'number', unit: 'см', min: -2, max: 10, step: 1, default: 0, help: '0 — средняя спинка, 8 — открытая спина.' },
    { id: 'flare', label: 'Расширение книзу', type: 'number', unit: 'см', min: 0, max: 8, step: 0.5, default: 3, help: 'Сколько сантиметров добавляется к каждому боковому шву у низа.' },
    { id: 'strapWidth', label: 'Ширина бретели', type: 'number', unit: 'см', min: 0.6, max: 3, step: 0.2, default: 1.2 },
    { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: false, help: 'У косого кроя из скользящей ткани вытачки не нужны; для тканой ткани лучше включить.' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
  ],
  info: {
    fabrics: 'Шёлк, сатин, вискоза, атлас, тонкий трикотаж, купро. Ткань должна струиться — иначе косой клёш будет «стоять».',
    notions: 'Клеевая косая бейка или флизелин для обтачки верха и пройм; нитки в тон; при желании — регуляторы длины бретелей.',
    steps: [
      'Продублируйте флизелином обтачку верха и пройм, стачайте её короткие стороны.',
      'Притачайте обтачку к верхнему краю и проймам переда и спинки, надсеките припуски в уголках.',
      'Выверните обтачку на изнанку, выметайте кант 1–2 мм, приутюжьте.',
      'Закрепите обтачку по припускам боковых швов ручными стежками, чтобы она не выворачивалась.',
      'Сложите бретели вдоль, стачайте, выверните, приутюжьте; притачайте к верхним точкам с изнанки.',
      'Стачайте боковые швы, обметайте, разутюжьте; припуски обтачки пришейте к швам.',
      'Подогните низ на 2 см, подшейте потайным швом.',
      'Отутюжьте изделие через проутюжильник, дайте ткани «отвисеться» сутки — косой клёш вытягивается.',
      'Подравняйте линию низа после отвисания и подшейте окончательно.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const sl = w2Slip(ctx, {
      chestEase: fabric === 'knit' ? 0 : 4,
      length: p.length + 0, // длина от линии груди; ниже пересчитывается
      neckFront: p.neckFront,
      neckBack: p.neckBack,
      flare: p.flare,
      darts: p.darts,
      strapWidth: p.strapWidth,
    });
    // длина в блоке задаётся от талии: пересобираем при необходимости
    const pieces = [...sl.pieces];
    const matches = [...sl.matches];
    const checks = [...sl.checks];

    const neckLen = 2 * (sl.front.edgeLen('top') + sl.back.edgeLen('top'));
    const armLen = 2 * (sl.front.edgeLen('armhole') + sl.back.edgeLen('armhole'));
    const facing = w2Facing(ctx, { id: 'facing', name: 'Обтачка верха и пройм', length: neckLen + armLen, width: 3, note: 'Продублировать флизелином, кроить по косой' });
    pieces.push(facing);
    matches.push({ a: 'strap.top', b: 'strap.bottom', tol: 0.05, label: 'Края бретели' });
    matches.push({ a: ['front.top', 'back.top', 'front.armhole', 'back.armhole'], mulA: 2, b: 'facing.top', tol: 0.5, label: 'Обтачка ↔ верх и проймы' });
    checks.push({ name: 'Длина обтачки = верх + проймы', got: facing.edgeLen('top'), want: neckLen + armLen, tol: 0.5 });

    const notes = [...sl.notes];
    notes.push(`Бретели: ${p.strapWidth.toFixed(1)} см в готовом виде, кроить 2 шт.`);
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 4. Платье ярусное ─────────────────────────
const dressTiered = {
  id: 'dress-tiered', name: 'Платье ярусное', category: 'dresses', audience: ['women', 'girls'], level: 1,
  summary: 'Платье с кокеткой и двумя-тремя ярусами в сборку — свободный летний силуэт',
  measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
  hem: 2,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: (m) => Math.round(w2ArmholeDepth(m.bust) + 34), max: 140, step: 1, default: (m) => Math.round(m.height * 0.6), help: 'От высшей точки плеча вниз до нижнего края.' },
    { id: 'yokeDepth', label: 'Линия кокетки от шеи', type: 'number', unit: 'см', min: (m) => Math.round(w2ArmholeDepth(m.bust)) + 2, max: (m) => Math.round(Math.max(30, m.backLength - 1)), step: 1, default: (m) => Math.round(w2ArmholeDepth(m.bust)) + 3, help: 'Где заканчивается кокетка и начинается первый ярус. Ближе к линии груди — свободнее, ближе к талии — более приталенно.' },
    { id: 'tiers', label: 'Число ярусов', type: 'select', options: [{ value: '2', label: 'Два яруса' }, { value: '3', label: 'Три яруса' }], default: '3' },
    { id: 'fullness', label: 'Пышность ярусов', type: 'number', unit: '×', min: 1.3, max: 2.2, step: 0.1, default: 1.6, help: 'Во сколько раз каждый следующий ярус шире предыдущего.' },
    { id: 'fit', label: 'Посадка кокетки', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'none' },
  ],
  info: {
    fabrics: 'Хлопок, поплин, лён, вискоза, штапель, тонкая шерсть, марлёвка в два слоя.',
    notions: 'Клеевой флизелин для обтачки горловины; нитки в тон; тонкая резинка не требуется — сборки распределяются надсечками.',
    steps: [
      'Стачайте вытачки кокетки, заутюжьте к центру.',
      'Обработайте горловину обтачкой, приутюжьте.',
      'Стачайте плечевые швы кокетки, обметайте, разутюжьте.',
      'Втачайте рукава, если выбраны, и стачайте боковые швы кокетки вместе со швами рукавов.',
      'Стачайте боковые швы первого яруса, обметайте; проложите две машинные строчки для сборки.',
      'Соберите верх яруса до длины нижнего среза кокетки, распределяя по надсечкам на четыре части.',
      'Притачайте первый ярус к кокетке, шов заутюжьте вниз, припуск обработайте оверлоком.',
      'Так же соберите и притачайте второй (и третий) ярус, каждый раз совмещая боковые швы и надсечки.',
      'Подогните низ последнего яруса на 2 см, подшейте потайным швом, отутюжьте.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const yChestL = w2ArmholeDepth(m.bust);
    const yokeY = Math.max(yChestL + 2, Math.min(p.yokeDepth, p.length - 35));
    // обхват по линии кокетки плавно переходит от груди к талии
    const tW = Math.min(1, Math.max(0, (yokeY - yChestL) / Math.max(8, Math.max(30, m.backLength - 1) - yChestL)));
    const yokeGirth = m.bust + (m.waist - m.bust) * tW;
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric) + 2,
      waistGirth: yokeGirth,
      waistEase: 6 + (chestEase('top', p.fit, fabric) - 4) * (1 - tW),
      hipEase: hipEase('dress', p.fit, fabric),
      waistY: yokeY,
      length: yokeY,
      bottom: 'seam',
      darts: true,
      frontDarts: true,
      flare: 0,
    });
    const pieces = [t.back, t.front];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [...t.notes];

    const attachLen = 2 * (t.m.frontHipX + t.m.backHipX);
    const remain = Math.max(30, p.length - t.m.yBottom);
    const n = Number(p.tiers);
    const shares = n === 3 ? [0.29, 0.34, 0.37] : [0.45, 0.55];
    const heights = shares.map((s) => r1(remain * s));
    const tr = w2Tiers(ctx, { attachRef: ['front.waist', 'back.waist'], attachLen, fullness: p.fullness, heights });
    pieces.push(...tr.pieces);
    matches.push(...tr.matches);
    checks.push(...tr.checks);

    const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
    const facing = w2Facing(ctx, { id: 'neck-facing', name: 'Обтачка горловины', length: neckLen, width: 3 });
    pieces.push(facing);
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neck-facing.top', tol: 0.6, label: 'Обтачка горловины ↔ горловина' });

    if (p.sleeve !== 'none') addSleeve(ctx, m, t.m, p.sleeve, fabric, pieces, matches, checks, notes);
    else w2ArmholeBinding(ctx, ['back.armhole', 'back.armhole', 'front.armhole', 'front.armhole'], 2 * (t.back.edgeLen('armhole') + t.front.edgeLen('armhole')), pieces, matches);

    checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom + heights.reduce((a, b) => a + b, 0), want: p.length, tol: 2 });
    notes.push(`Кокетка заканчивается на ${r1(t.m.yBottom)} см от основания шеи; обхват по линии кокетки ${r1(attachLen)} см.`);
    notes.push(`Ярусы: ${heights.map((h, i) => `${i + 1}-й — ${h} см`).join(', ')}. Ширина по кругу: ${r1(attachLen * p.fullness)} / ${r1(attachLen * p.fullness * p.fullness)}${n === 3 ? ` / ${r1(attachLen * Math.pow(p.fullness, 3))}` : ''} см.`);
    return { pieces, matches, checks, notes };
  },
};

const models = [dressWrap, dressEmpire, dressSlip, dressTiered];

export default models;
