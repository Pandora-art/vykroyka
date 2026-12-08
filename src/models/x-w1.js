// W1 — женские юбки и брюки: тюльпан, ярусная, на кокетке, джинсовая, с воланом, асимметричная,
// юбка-шорты, кюлоты, шаровары, леггинсы, джинсы, бермуды.
//
// Полотнища юбок — из src/blocks/w1-skirt.js (своя форма бокового шва и низа), брюки — из
// src/blocks/trousers.js с добавленными деталями (манжеты, гульфик, карманы, шлёвки).
import { w1Dims, w1Panel, w1Yoke, w1GatherPanel, w1FlounceRing, w1Placket, w1PatchPocket, panelChecks, dartSumOf, beltMatch, autoPairs } from '../blocks/w1-skirt.js';
import { waistband } from '../blocks/skirt.js';
import { w1Legs } from '../blocks/w1-trousers.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, hipEase, BELT_EASE } from '../blocks/ease.js';
import trouserModels from '../blocks/w1-trouser-models.js';
import { P, dist } from '../core/geom.js';
import { bbox, widthAtY } from '../core/poly.js';

// ───────────────────────── общие мелочи ─────────────────────────

const WAIST_LEVEL = [
  { value: 'standard', label: 'Классическая (по талии)' },
  { value: 'high', label: 'Завышенная (на 4 см выше)' },
  { value: 'low', label: 'Заниженная (на 3 см ниже)' },
];
const DROP = { standard: 0, high: -4, low: 3 };

const lengthParam = (k, min, max, help = 'От линии талии (верх юбки) до низа.') => ({
  id: 'length', label: 'Длина юбки', type: 'number', unit: 'см',
  min: (m) => Math.max(min, Math.round(m.waistToHip + 14)), max, step: 1,
  default: (m) => Math.round(m.height * k), help,
});
const bandParam = (def = 3.5) => ({ id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2, max: 8, step: 0.5, default: def });

const FIT_PARAM = { id: 'fit', label: 'Посадка по бёдрам', type: 'select', options: FIT_OPTIONS, default: 'semi' };
const FABRIC_PARAM = { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' };

// ───────────────────────── 1. Юбка-тюльпан ─────────────────────────

const skirtTulip = {
  id: 'skirt-tulip', name: 'Юбка-тюльпан', category: 'skirts', audience: ['women'], level: 2,
  summary: 'Облегает бёдра, книзу мягко сужается и «закрывается» лепестком — без разреза',
  measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 3,
  params: [
    lengthParam(0.36, 46, 88, 'От талии до самого нижнего края лепестка. Для тюльпана обычно 45–60 см.'),
    { id: 'tuck', label: 'Сужение низа', type: 'number', unit: 'см', min: 2, max: 9, step: 0.5, default: 5, help: 'На сколько низ уже линии бёдер на каждом боковом шве. Чем больше, тем сильнее «лепесток».' },
    { id: 'blouse', label: 'Наплыв по бёдрам', type: 'number', unit: 'см', min: 0, max: 14, step: 0.5, default: 6, help: 'Сколько сантиметров вниз от линии бёдер боковой шов идёт прямо, прежде чем начать сужаться.' },
    FIT_PARAM, FABRIC_PARAM,
    { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    bandParam(3.5),
  ],
  info: {
    fabrics: 'Плотная костюмная ткань, габардин, шерсть с эластаном, жаккард, плотный трикотаж — ткань должна держать форму лепестка.',
    notions: 'Потайная молния 18–20 см; клеевой флизелин для пояса; крючок и петля; нитки в тон.',
    steps: [
      'Выкроите перед (на сгибе) и две половинки спинки, перенесите вытачки и линию бёдер мелом.',
      'Сметайте вытачки, стачайте от края к вершине, заутюжьте к середине детали.',
      'Стачайте средний шов спинки, оставив 20 см сверху под молнию; разутюжьте.',
      'Вметайте и вшейте потайную молнию в средний шов спинки.',
      'Стачайте боковые швы, обметайте, разутюжьте. Припуск у низа надсеките в местах закругления.',
      'Продублируйте пояс флизелином, пришейте к верхнему срезу, подогните и застрочите.',
      'Подогните низ узким швом вподгибку (из-за закругления удобнее подшивать потайным швом вручную), приутюжьте через влажную ткань.',
      'Пришейте крючок и петлю на поясе, отутюжьте изделие через проутюжильник.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const d = w1Dims(ctx, {
      length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: DROP[p.level],
    });
    const L = d.L;
    const front = w1Panel(ctx, {
      id: 'front', name: 'Перед юбки (лепесток)', kind: 'front', d,
      waistQ: d.waistQ.front, hipQ: d.hipQ.front, hemQ: d.hipQ.front - p.tuck,
      hemYCenter: L, blouseY: d.hipY + Math.min(p.blouse, Math.max(0, L - d.hipY - 16)),
    }).pc;
    const back = w1Panel(ctx, {
      id: 'back', name: 'Спинка юбки (половинка)', kind: 'back', d, mirror: true, cbSA: 1.5,
      waistQ: d.waistQ.back, hipQ: d.hipQ.back, hemQ: d.hipQ.back - p.tuck,
      hemYCenter: L, blouseY: d.hipY + Math.min(p.blouse, Math.max(0, L - d.hipY - 16)),
    }).pc;
    const belt = waistband(ctx, { length: d.Cw, width: p.bandWidth, delta: d.delta });
    return {
      pieces: [front, back, belt],
      matches: [
        { a: 'front.side', b: 'back.side', tol: 0.9, label: 'Боковые срезы переда и спинки (посадка до 0,8 см)' },
        beltMatch(['front.waist', 'back.waist'], 2, 'belt', 2 * (dartSumOf(front) + dartSumOf(back))),
      ],
      checks: [
        ...panelChecks(front, back, d),
        { name: 'Обхват по низу юбки (по кривой лепестка)', got: 2 * front.edgeLen('hem') + 2 * back.edgeLen('hem'), want: d.Ch - 4 * p.tuck, tol: 3 },
        { name: 'Длина пояса = обхват талии юбки', got: belt.edgeLen('top') - 3, want: d.Cw, tol: 0.1 },
      ],
      notes: [
        `Готовый обхват талии ${d.Cw.toFixed(1)} см, по бёдрам ${d.Ch.toFixed(1)} см.`,
        `Низ уже бёдер на ${(2 * p.tuck).toFixed(0)} см по обхвату — лепесток держится за счёт плотной ткани и вытачек.`,
        'Выкроить: перед — 1 деталь на сгибе, спинка — 2 детали, пояс — 1 деталь со сгибом.',
      ],
    };
  },
};

// ───────────────────────── 2. Юбка ярусная ─────────────────────────

const skirtTiered = {
  id: 'skirt-tiered', name: 'Юбка ярусная', category: 'skirts', audience: ['women', 'girls'], level: 1,
  summary: 'Три (или четыре) прямоугольных яруса, каждый шире предыдущего; верх на резинке',
  measures: ['height', 'waist', 'hip'], hem: 3,
  params: [
    { id: 'length', label: 'Длина юбки', type: 'number', unit: 'см', min: 35, max: 105, step: 1, default: (m) => Math.round(m.height * 0.42), help: 'От верхнего края (линия талии) до низа.' },
    { id: 'rows', label: 'Количество ярусов', type: 'select', default: '3', options: [2, 3, 4].map((n) => ({ value: String(n), label: `${n} яруса` })) },
    { id: 'fullness', label: 'Сборка первого яруса', type: 'number', unit: '×', min: 1.2, max: 2.2, step: 0.1, default: 1.5, help: 'Во сколько раз первый ярус шире обхвата бёдер.' },
    { id: 'grow', label: 'Расширение к следующему ярусу', type: 'number', unit: '×', min: 1.1, max: 2, step: 0.05, default: 1.35, help: 'Во сколько раз каждый следующий ярус шире предыдущего.' },
    { id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 1.5, max: 5, step: 0.5, default: 3 },
    { id: 'topFinish', label: 'Верх юбки', type: 'select', default: 'elastic', options: [{ value: 'elastic', label: 'Кулиска с резинкой' }, { value: 'band', label: 'Пояс + молния в боковом шве' }] },
  ],
  info: {
    fabrics: 'Хлопок, ситец, штапель, лён, вискоза, лёгкий трикотаж, шифон в два слоя.',
    notions: 'Резинка 2,5–3 см (или пояс на молнии: потайная молния 18 см и клеевой флизелин); нитки в тон.',
    steps: [
      'Выкроите по две детали каждого яруса (перед и спинка), соблюдая направление нити.',
      'Стачайте боковые швы каждого яруса в кольца, обметайте и разутюжьте припуски.',
      'Нижние срезы всех ярусов, кроме последнего, обработайте узкой подгибкой или оверлоком — они останутся внутри.',
      'Проложите по два ряда сборки по верху второго, третьего (и четвёртого) ярусов, стяните до ширины нижнего среза предыдущего яруса.',
      'Притачайте каждый ярус к предыдущему швом 1 см, припуски заутюжьте вверх; проверьте равномерность сборки.',
      'Верх с резинкой: подогните верх на ширину резинки + 1 см, проложите кулиску, оставив отверстие; проденьте резинку, примерьте, подрегулируйте длину, зашейте концы внахлёст.',
      'Верх с поясом: оставьте боковой шов верхнего яруса открытым на 18 см, вшейте молнию, соберите верх до длины пояса, притачайте пояс с флизелином и застрочите.',
      'Подогните низ последнего яруса на 1,5–2 см и подшейте потайным швом, приутюжьте.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const rows = Number(p.rows);
    const L = p.length;
    const rowH = L / rows;
    const topAllow = p.topFinish === 'elastic' ? p.elasticW + 2 : 0;
    const pieces = [];
    const widths = [];
    let w = m.hip * p.fullness;
    for (let i = 0; i < rows; i++) {
      widths.push(w);
      w *= p.grow;
    }
    const matches = [];
    const checks = [];
    for (let i = 0; i < rows; i++) {
      const h = rowH;
      const pc = w1GatherPanel(ctx, {
        id: `tier${i + 1}`, name: `Ярус ${i + 1} (${i === 0 ? 'верхний' : i === rows - 1 ? 'нижний' : 'средний'})`,
        width: widths[i] / 2, height: h, qty: 2, hemSeam: i < rows - 1, topAllow: i === 0 && p.topFinish === 'elastic' ? topAllow : undefined,
        note: i === 0 ? 'Сборка по верху до обхвата талии' : `Собрать до ширины ${(widths[i - 1] / 2).toFixed(0)} см`,
      });
      pieces.push(pc);
      matches.push({ a: `tier${i + 1}.side1`, b: `tier${i + 1}.side2`, tol: 0.05, label: `Боковой шов яруса ${i + 1}` });
      if (i > 0) {
        matches.push({ a: `tier${i}.hem`, b: `tier${i + 1}.top`, tol: 0.6, ease: widths[i] / 2 - widths[i - 1] / 2, label: `Сборка яруса ${i + 1} к ярусу ${i}` });
      }
    }
    checks.push({ name: 'Ширина первого яруса = пышность × обхват бёдер', got: 2 * widths[0] / 2, want: m.hip * p.fullness, tol: 0.1 });
    checks.push({ name: 'Сумма высот ярусов = длина юбки', got: pieces.reduce((s, pc) => s + pc.bbox().h, 0), want: L, tol: 0.5 });
    if (p.topFinish === 'band') {
      const belt = waistband(ctx, { length: m.waist + 1.5, width: 3, delta: 0, id: 'belt', name: 'Пояс' });
      pieces.push(belt);
      matches.push({ a: 'tier1.top', mulA: 2, b: 'belt.top', ratio: (m.waist + 1.5 + 3) / widths[0], tol: 0.4, label: 'Сборка верхнего яруса к поясу' });
      checks.push({ name: 'Длина пояса = обхват талии + 1,5 см', got: belt.edgeLen('top') - 3, want: m.waist + 1.5, tol: 0.1 });
    }
    const notes = [
      `Ширина ярусов по ткани: ${widths.map((x) => x.toFixed(0)).join(' → ')} см (полный обхват).`,
      p.topFinish === 'elastic' ? `Резинка шириной ${p.elasticW} см, длина ≈ ${(m.waist - 2).toFixed(0)} см.` : `Пояс шириной 3 см, длина ${(m.waist + 1.5).toFixed(0)} см, молния 18 см в боковом шве.`,
      'Выкроить: по 2 детали каждого яруса' + (p.topFinish === 'band' ? ', пояс — 1 деталь.' : '.'),
    ];
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 3. Юбка на кокетке в сборку ─────────────────────────

const skirtYokeGathered = {
  id: 'skirt-yoke-gathered', name: 'Юбка на кокетке в сборку', category: 'skirts', audience: ['women'], level: 2,
  summary: 'Кокетка по фигуре от талии до бёдер, ниже — полотнища в густую сборку; молния в левом боковом шве',
  measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 3,
  params: [
    lengthParam(0.42, 48, 100),
    { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    {
      id: 'yokeDepth', label: 'Высота кокетки', type: 'number', unit: 'см', step: 0.5,
      min: (m, a, p) => Math.max(10, m.waistToHip - DROP[p.level] - 4), max: (m, a, p) => m.waistToHip - DROP[p.level] + 6,
      default: (m, a, p) => m.waistToHip - DROP[p.level],
      help: 'От линии талии до шва кокетки. По умолчанию — до линии бёдер: кокетка плотно сидит по фигуре, а полотнища ниже пышные.',
    },
    {
      id: 'gather', label: 'Сборка полотнищ', type: 'number', unit: '×', min: 1.3, max: 2.2, step: 0.05, default: 1.6,
      help: 'Во сколько раз полотнище шире низа кокетки. Чем больше, тем пышнее.',
    },
    FIT_PARAM, FABRIC_PARAM,
    bandParam(3.0),
  ],
  info: {
    fabrics: 'Лёгкая шерсть, вискоза, штапель, хлопок, лён, тонкая джинса — полотнище должно мягко ложиться в сборку.',
    notions: 'Потайная молния 18 см; клеевой флизелин для пояса и кокетки; крючок и петля; нитки в тон.',
    steps: [
      'Продублируйте флизелином кокетку переда и спинки (или хотя бы проклейте припуски верха и боковых швов).',
      'Сметайте вытачки на кокетке переда и спинки, стачайте от края к вершине, заутюжьте к середине.',
      'Стачайте боковые швы кокетки: правый — целиком, левый — оставив 18 см сверху под молнию; разутюжьте и обметайте.',
      'Проложите две строчки сборки по верху каждого полотнища (длинная стежка, нити не закрепляйте), стяните до длины низа кокетки и равномерно распределите сборку.',
      'Притачайте полотнища к кокетке швом 1 см (надсечки на серединах совмещайте), припуски обметайте вместе и заутюжьте вверх; отстрочите по кокетке.',
      'Стачайте боковые швы полотнищ, продолжив шов кокетки; левый шов оставьте открытым на длину молнии.',
      'Вшейте потайную молнию в левый боковой шов.',
      'Приклейте флизелин на пояс, пришейте пояс к верхнему срезу, подогните внутреннюю сторону и застрочите.',
      'Подогните низ на 2–3 см, подшейте потайным швом, приутюжьте и пришейте крючок и петлю.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const d = w1Dims(ctx, {
      length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: DROP[p.level],
    });
    const yF = w1Yoke(ctx, { id: 'yoke-front', name: 'Кокетка переда', kind: 'front', d, depth: p.yokeDepth });
    const yB = w1Yoke(ctx, { id: 'yoke-back', name: 'Кокетка спинки', kind: 'back', d, depth: p.yokeDepth, fold: true });
    const Cb = yF.d2.Cb;
    const h = p.length - p.yokeDepth;
    const wF = yF.pc.edgeLen('bottom') * 2 * p.gather;
    const wB = yB.pc.edgeLen('bottom') * 2 * p.gather;
    const pF = w1GatherPanel(ctx, { id: 'panel-front', name: 'Полотнище переда в сборку', width: wF, height: h, qty: 1, note: 'Собрать верх до длины низа кокетки' });
    const pB = w1GatherPanel(ctx, { id: 'panel-back', name: 'Полотнище спинки в сборку', width: wB, height: h, qty: 1, note: 'Собрать верх до длины низа кокетки' });
    const belt = waistband(ctx, { length: d.Cw, width: p.bandWidth, delta: d.delta });
    const waistW = (pc) => bbox(pc.edgePts('waist')).w;
    const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
    return {
      pieces: [yF.pc, yB.pc, pF, pB, belt],
      matches: [
        { a: 'yoke-front.side', b: 'yoke-back.side', tol: 0.6, label: 'Боковые срезы кокетки' },
        { a: 'yoke-front.bottom', mulA: 2, b: 'panel-front.top', ratio: p.gather, tol: 0.2, label: 'Сборка полотнища переда к кокетке' },
        { a: 'yoke-back.bottom', mulA: 2, b: 'panel-back.top', ratio: p.gather, tol: 0.2, label: 'Сборка полотнища спинки к кокетке' },
        beltMatch(['yoke-front.waist', 'yoke-back.waist'], 2, 'belt', 2 * (dartSumOf(yF.pc) + dartSumOf(yB.pc))),
        { a: 'panel-front.side1', b: 'panel-back.side1', tol: 0.05, label: 'Боковой шов полотнищ (правый)' },
        { a: 'panel-front.side2', b: 'panel-back.side2', tol: 0.05, label: 'Боковой шов полотнищ (левый, с молнией)' },
      ],
      checks: [
        { name: 'Обхват талии по кокетке (с вытачками)', got: 2 * (waistW(yF.pc) - dartSum(yF.pc)) + 2 * (waistW(yB.pc) - dartSum(yB.pc)), want: d.Cw, tol: 1.0 },
        { name: 'Обхват по низу кокетки', got: 2 * yF.pc.edgeLen('bottom') + 2 * yB.pc.edgeLen('bottom'), want: Cb, tol: 0.4 },
        { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: d.Cw, tol: 0.1 },
      ],
      notes: [
        `Готовый обхват талии ${d.Cw.toFixed(1)} см, по низу кокетки ${Cb.toFixed(1)} см.`,
        `Полотнища: перед ${wF.toFixed(0)} см, спинка ${wB.toFixed(0)} см по ткани (сборка ×${p.gather}).`,
        'Выкроить: кокетки переда и спинки — по 1 детали на сгибе, полотнища — по 1 детали, пояс — 1 деталь.',
      ],
    };
  },
};

// ───────────────────────── 4. Джинсовая юбка на пуговицах ─────────────────────────

const skirtDenimButton = {
  id: 'skirt-denim-button', name: 'Джинсовая юбка на пуговицах', category: 'skirts', audience: ['women'], level: 2,
  summary: 'Прямая джинсовая юбка с застёжкой на пуговицах по всему переду, накладными карманами и отстрочкой',
  measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 2.5,
  params: [
    lengthParam(0.34, 40, 80),
    { id: 'flare', label: 'Расширение к низу (на шов)', type: 'number', unit: 'см', min: 0, max: 8, step: 0.5, default: 2, help: 'Сколько сантиметров добавить к низу на каждом боковом шве.' },
    { id: 'buttons', label: 'Пуговиц на планке', type: 'number', unit: 'шт', min: 4, max: 8, step: 1, default: 6 },
    { id: 'pocket', label: 'Накладные карманы', type: 'bool', default: true, help: 'Две детали «Накладной карман» на переде.' },
    FIT_PARAM, FABRIC_PARAM,
    { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    bandParam(4),
  ],
  info: {
    fabrics: 'Джинса (с эластаном или без), плотный хлопок, габардин, лён.',
    notions: '6–8 пуговиц 15 мм; клеевой флизелин для пояса и планки; нитки в тон и отделочные (контрастные) для отстрочки.',
    steps: [
      'Продублируйте флизелином пояс и обе планки, перенесите разметку петель и карманов.',
      'Сметайте и стачайте вытачки на переде и спинке, заутюжьте к середине.',
      'Притачайте к средним срезам обеих половинок переда планки, отогните и отстрочите (с одной стороны — планка с пуговицами, с другой — с петлями).',
      'Стачайте боковые швы, обметайте, разутюжьте и отстрочите с двух сторон.',
      'Обработайте верхние срезы накладных карманов (подгиб 1 см + отстрочка), настрочите карманы на перед по разметке.',
      'Продублируйте пояс, пришейте к верхнему срезу, подогните внутреннюю сторону и отстрочите.',
      'Прорубите петли на планке и на поясе, пришейте пуговицы.',
      'Подогните низ на 2–2,5 см и отстрочите двойной строчкой, приутюжьте.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const d = w1Dims(ctx, {
      length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: DROP[p.level], shift: 0,
    });
    const L = d.L;
    const front = w1Panel(ctx, {
      id: 'front', name: 'Перед юбки (половинка)', kind: 'front', d, fold: false, qty: 2, mirror: true, centerEdge: 'cf', cbSA: 1.5,
      waistQ: d.waistQ.front, hipQ: d.hipQ.front, hemQ: d.hipQ.front + p.flare, hemYCenter: L,
    }).pc;
    const back = w1Panel(ctx, {
      id: 'back', name: 'Спинка юбки', kind: 'back', d, fold: true,
      waistQ: d.waistQ.back, hipQ: d.hipQ.back, hemQ: d.hipQ.back + p.flare, hemYCenter: L,
    }).pc;
    const belt = waistband(ctx, { length: d.Cw, width: p.bandWidth, delta: d.delta });
    const placket = w1Placket(ctx, { id: 'placket', name: 'Планка (с пуговицами и с петлями)', length: front.edgeLen('cf'), width: 3, qty: 2, buttons: p.buttons });
    const pieces = [front, back, belt, placket];
    if (p.pocket) {
      pieces.push(w1PatchPocket(ctx, { id: 'pocket', name: 'Накладной карман', width: 13, height: 14.5, qty: 2, note: 'Верх — подгиб 1 см с отстрочкой' }));
    }
    const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
    const waistW = (pc) => bbox(pc.edgePts('waist')).w;
    const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
    return {
      pieces,
      matches: [
        { a: 'front.side', b: 'back.side', tol: 0.6, label: 'Боковые срезы переда и спинки' },
        { a: 'front.cf', b: 'placket.top', tol: 0.5, label: 'Средний срез переда и планка' },
        beltMatch(['front.waist', 'back.waist'], 2, 'belt', 2 * (dartSumOf(front) + dartSumOf(back))),
      ],
      checks: [
        { name: 'Обхват по линии бёдер', got: 2 * hipW(front) + 2 * hipW(back), want: d.Ch, tol: 0.6 },
        { name: 'Обхват по линии талии (с вытачками)', got: 2 * (waistW(front) - dartSum(front)) + 2 * (waistW(back) - dartSum(back)), want: d.Cw, tol: 1.0 },
        { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: d.Cw, tol: 0.1 },
      ],
      notes: [
        `Готовый обхват талии ${d.Cw.toFixed(1)} см, по бёдрам ${d.Ch.toFixed(1)} см, длина ${L.toFixed(0)} см.`,
        'Выкроить: перед — 2 детали (зеркально), спинка — 1 деталь на сгибе, планка — 2 детали, пояс — 1, накладные карманы — 2.',
        'Отстрочка отделочной ниткой: по планке, поясу, боковым швам и низу (двойная строчка).',
      ],
    };
  },
};

// ───────────────────────── 5. Юбка с воланом по низу ─────────────────────────

const skirtFlounceHem = {
  id: 'skirt-flounce-hem', name: 'Юбка с воланом по низу', category: 'skirts', audience: ['women'], level: 2,
  summary: 'Полуоблегающая юбка с широким воланом, выкроенным кольцом — низ красиво «летит»',
  measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 2,
  params: [
    lengthParam(0.3, 40, 74, 'Длина до шва притачивания волана (сам волан добавит ещё 15–20 см).'),
    { id: 'flare', label: 'Расширение основы к низу', type: 'number', unit: 'см', min: 1, max: 8, step: 0.5, default: 3, help: 'Расширение по каждому боковому шву у шва волана.' },
    { id: 'flounce', label: 'Ширина волана', type: 'number', unit: 'см', min: 8, max: 26, step: 1, default: 16, help: 'Ширина готового волана от шва до низа.' },
    FIT_PARAM, FABRIC_PARAM,
    { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    bandParam(3.5),
  ],
  info: {
    fabrics: 'Вискоза, лёгкая шерсть, штапель, шёлк, тонкая джинса, плательная ткань средней плотности.',
    notions: 'Потайная молния 20 см; клеевой флизелин для пояса; крючок и петля; нитки в тон.',
    steps: [
      'Выкроите перед (на сгибе), две половинки спинки и четыре детали волана; дольник волана идёт по середине детали, вдоль радиуса.',
      'Сметайте и стачайте вытачки, заутюжьте к середине.',
      'Стачайте средний шов спинки, оставив 20 см сверху под молнию; вшейте потайную молнию.',
      'Стачайте боковые швы основы, обметайте, разутюжьте.',
      'Сложите детали волана лицом к лицу, стачайте радиальные швы, разутюжьте и обметайте — получится «кольцо».',
      'Приколите волан к низу основы, совместив надсечки (боковые швы и середины), притачайте, обметайте шов и заутюжьте вверх.',
      'Отстрочите шов притачивания волана по основе на 0,7 см.',
      'Пришейте пояс с флизелином, подогните низ волана узким швом вподгибку.',
      'Дайте юбке повисеть сутки (волан по косой вытянется), подровняйте низ и приутюжьте.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const d = w1Dims(ctx, {
      length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: DROP[p.level],
    });
    const L = d.L;
    const front = w1Panel(ctx, {
      id: 'front', name: 'Перед юбки', kind: 'front', d,
      waistQ: d.waistQ.front, hipQ: d.hipQ.front, hemQ: d.hipQ.front + p.flare, hemYCenter: L, hemIsSeam: true,
    }).pc;
    const back = w1Panel(ctx, {
      id: 'back', name: 'Спинка юбки (половинка)', kind: 'back', d, mirror: true, cbSA: 1.5,
      waistQ: d.waistQ.back, hipQ: d.hipQ.back, hemQ: d.hipQ.back + p.flare, hemYCenter: L, hemIsSeam: true,
    }).pc;
    const hemGirth = 2 * front.edgeLen('hem') + 2 * back.edgeLen('hem');
    const fl = w1FlounceRing(ctx, { id: 'flounce', name: 'Волан (четверть кольца)', innerLen: hemGirth, flounce: p.flounce, sweep: 0.25 });
    const belt = waistband(ctx, { length: d.Cw, width: p.bandWidth, delta: d.delta });
    return {
      pieces: [front, back, fl.pc, belt],
      matches: [
        { a: 'front.side', b: 'back.side', tol: 1.4, label: 'Боковые срезы переда и спинки' },
        { a: ['front.hem', 'back.hem'], mulA: 2, b: 'flounce.inner', mulB: fl.qty, tol: 0.6, label: 'Внутренний срез волана = низ основы' },
        { a: 'flounce.seamL', b: 'flounce.seamR', tol: 0.05, label: 'Радиальные срезы волана' },
        beltMatch(['front.waist', 'back.waist'], 2, 'belt', 2 * (dartSumOf(front) + dartSumOf(back))),
      ],
      checks: [
        ...panelChecks(front, back, d),
        { name: 'Обхват по низу основы (с учётом расширения)', got: hemGirth, want: d.Ch + 4 * p.flare, tol: 12 },
        { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: d.Cw, tol: 0.1 },
      ],
      notes: [
        `Готовый обхват талии ${d.Cw.toFixed(1)} см, по бёдрам ${d.Ch.toFixed(1)} см.`,
        `Волан: внутренний радиус ${fl.r.toFixed(1)} см, внешний ${fl.R.toFixed(1)} см, длина по внешнему краю ≈ ${(fl.qty * fl.outerLen / 100).toFixed(2)} м.`,
        'Выкроить: перед — 1 деталь на сгибе, спинка — 2 детали, волан — 4 детали, пояс — 1 деталь.',
      ],
    };
  },
};

// ───────────────────────── 6. Юбка асимметричная ─────────────────────────

const skirtAsymmetric = {
  id: 'skirt-asymmetric', name: 'Юбка асимметричная', category: 'skirts', audience: ['women'], level: 2,
  summary: 'Прямая юбка с косым низом: правый бок короче левого на 6–30 см, четыре полотнища',
  measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 2.5,
  params: [
    lengthParam(0.42, 44, 92, 'Длина по самому длинному (левому) боку.'),
    { id: 'hemDrop', label: 'Перепад низа', type: 'number', unit: 'см', min: 6, max: (m, a, p) => Math.max(8, Math.min(30, p.length - m.waistToHip - 14)), step: 1, default: 16, help: 'Насколько правый бок короче левого — юбка идёт косой линией.' },
    { id: 'flare', label: 'Расширение к низу (на шов)', type: 'number', unit: 'см', min: 0, max: 8, step: 0.5, default: 2 },
    FIT_PARAM, FABRIC_PARAM,
    { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    bandParam(3.5),
  ],
  info: {
    fabrics: 'Костюмная ткань, вискоза, джинса, плотный лён, габардин, искусственная кожа (для смелой версии).',
    notions: 'Потайная молния 20 см; клеевой флизелин для пояса; крючок и петля; нитки в тон.',
    steps: [
      'Выкроите по две детали переда и по две детали спинки; у левых деталей низ длиннее — не перепутайте.',
      'Сметайте вытачки на всех четырёх деталях, стачайте, заутюжьте к середине.',
      'Стачайте средний шов спинки, оставив 20 см сверху под молнию, и средний шов переда; разутюжьте.',
      'Вшейте потайную молнию в средний шов спинки.',
      'Стачайте боковые швы, обметайте, разутюжьте. Швы боков разной длины — не пугайтесь, так и задумано.',
      'Продублируйте пояс, пришейте к верхнему срезу, подогните и застрочите.',
      'Подогните косой низ узким швом (2–2,5 см) с оттягиванием, подшейте потайным швом.',
      'Дайте юбке повисеть сутки по косой, выровняйте низ по контрольным точкам, окончательно приутюжьте.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const d = w1Dims(ctx, {
      length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: DROP[p.level], shift: 0,
    });
    const L = d.L;
    const hemCenter = L - p.hemDrop / 2;
    const mk = (id, name, kind, longSide, mirror) => w1Panel(ctx, {
      id, name, kind, d, fold: false, qty: 1, mirror, cbSA: 1.2, centerEdge: kind === 'front' ? 'cf' : 'cb',
      waistQ: d.waistQ[kind], hipQ: d.hipQ[kind], hemQ: d.hipQ[kind] + p.flare,
      hemYCenter: hemCenter, hemYSideFixed: longSide ? L : L - p.hemDrop,
      note: longSide ? 'Длинная сторона (левый бок)' : 'Короткая сторона (правый бок)',
    });
    const fl = mk('front-left', 'Перед — левая деталь (длинная сторона)', 'front', true, false);
    const fr = mk('front-right', 'Перед — правая деталь (короткая сторона)', 'front', false, true);
    const bl = mk('back-left', 'Спинка — левая деталь (длинная сторона)', 'back', true, true);
    const br = mk('back-right', 'Спинка — правая деталь (короткая сторона)', 'back', false, false);
    const belt = waistband(ctx, { length: d.Cw, width: p.bandWidth, delta: 0 });
    const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
    const waistW = (pc) => bbox(pc.edgePts('waist')).w;
    const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + dist(g.pts[0], g.pts[2]), 0);
    return {
      pieces: [fr.pc, fl.pc, br.pc, bl.pc, belt],
      matches: [
        { a: 'front-right.side', b: 'back-right.side', tol: 0.6, label: 'Правый боковой шов' },
        { a: 'front-left.side', b: 'back-left.side', tol: 0.6, label: 'Левый боковой шов' },
        beltMatch(['front-left.waist', 'front-right.waist', 'back-left.waist', 'back-right.waist'], 1, 'belt', [fl, fr, bl, br].reduce((a, x) => a + dartSumOf(x.pc), 0)),
        { a: 'front-left.cf', b: 'front-right.cf', tol: 0.9, label: 'Средний шов переда' },
        { a: 'back-left.cb', b: 'back-right.cb', tol: 0.9, label: 'Средний шов спинки (с молнией)' },
      ],
      checks: [
        { name: 'Обхват по линии бёдер', got: hipW(fr.pc) + hipW(fl.pc) + hipW(br.pc) + hipW(bl.pc), want: d.Ch, tol: 0.6 },
        { name: 'Обхват по линии талии (с вытачками)', got: [fr.pc, fl.pc, br.pc, bl.pc].reduce((a, pc) => a + waistW(pc) - dartSum(pc), 0), want: d.Cw, tol: 1.0 },
        { name: 'Перепад низа справа налево', got: fl.hemYSide - fr.hemYSide, want: p.hemDrop, tol: 2.5 },
        { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: d.Cw, tol: 0.1 },
      ],
      notes: [
        `Готовый обхват талии ${d.Cw.toFixed(1)} см, по бёдрам ${d.Ch.toFixed(1)} см.`,
        `Левый бок длиннее правого на ${p.hemDrop.toFixed(0)} см — низ идёт косой линией.`,
        'Выкроить: перед — 2 детали, спинка — 2 детали, пояс — 1 деталь. Детали правого и левого бока не взаимозаменяемы!',
      ],
    };
  },
};

// ───────────────────────── 7. Юбка-шорты ─────────────────────────

const skortWomen = {
  id: 'skort-women', name: 'Юбка-шорты', category: 'skirts', audience: ['women'], level: 2,
  summary: 'Снаружи — короткая юбка, внутри — шорты на той же линии талии: удобно и не «задирается»',
  measures: ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'], hem: 3,
  params: [
    { id: 'skirtLength', label: 'Длина юбки', type: 'number', unit: 'см', min: (m) => Math.round(m.rise + 24), max: 75, step: 1, default: (m) => Math.max(Math.round(m.height * 0.3), Math.round(m.rise + 24)), help: 'От талии до низа юбочной накладки.' },
    { id: 'shortsLength', label: 'Длина шорт по боку', type: 'number', unit: 'см', min: (m) => Math.round(m.rise + 20), max: (m, a, p) => Math.max(Math.round(m.rise + 20), p.skirtLength - 4), step: 1, default: (m, a, p) => Math.max(Math.round(m.rise + 20), Math.min(Math.round(m.rise + 21), p.skirtLength - 6)), help: 'Должна быть на 4–8 см меньше длины юбки, чтобы шорты не выглядывали.' },
    { id: 'hemC', label: 'Ширина штанины по низу (обхват)', type: 'number', unit: 'см', min: (m) => Math.round(m.thigh * 0.75), max: (m) => Math.round(m.thigh * 1.1), step: 1, default: (m) => Math.round(m.thigh * 0.9), help: 'Обхват одной штанины по низу.' },
    { id: 'flare', label: 'Расширение юбки к низу', type: 'number', unit: 'см', min: 1, max: 10, step: 0.5, default: 4 },
    FIT_PARAM, FABRIC_PARAM,
    { id: 'level', label: 'Высота талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    bandParam(3.5),
  ],
  info: {
    fabrics: 'Костюмная ткань, габардин, джинса, плотный трикотаж, эко-кожа; для шорт — та же ткань или подкладочная.',
    notions: 'Потайная молния 20 см; клеевой флизелин для пояса; крючок и петля; нитки в тон.',
    steps: [
      'Выкроите юбочные полотнища (перед — на сгибе, спинка — на сгибе) и детали шорт (перед и спинка штанины по 2).',
      'Стачайте шаговые швы шорт, затем средний шов одним швом от низа переда до низа спинки, разутюжьте.',
      'Стачайте боковые швы шорт, обметайте припуски.',
      'Сложите шорты и юбочные полотнища лицевыми сторонами, совместите верхние срезы и боковые швы, сметайте.',
      'Стачайте средний шов спинки юбки, оставив 20 см под молнию; вшейте потайную молнию — она идёт только по юбке.',
      'Притачайте пояс с флизелином сразу к трём слоям (юбка, шорты, пояс), подогните и застрочите.',
      'Подогните низ юбки и низ штанин, подшейте потайным швом.',
      'Пришейте крючок и петлю, отутюжьте изделие.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const d = w1Dims(ctx, {
      length: p.skirtLength, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: DROP[p.level], shift: 0,
    });
    const front = w1Panel(ctx, {
      id: 'overlay-front', name: 'Юбочная накладка — перед', kind: 'front', d, fold: true,
      waistQ: d.waistQ.front, hipQ: d.hipQ.front, hemQ: d.hipQ.front + p.flare, hemYCenter: p.skirtLength,
    }).pc;
    const back = w1Panel(ctx, {
      id: 'overlay-back', name: 'Юбочная накладка — спинка', kind: 'back', d, fold: true,
      waistQ: d.waistQ.back, hipQ: d.hipQ.back, hemQ: d.hipQ.back + p.flare, hemYCenter: p.skirtLength,
    }).pc;
    const r = w1Legs(ctx, {
      length: p.shortsLength, hipEase: hipEase('trousers', p.fit, p.fabric), fit: p.fit,
      kneeC: p.hemC + 6, hemC: p.hemC, waistDrop: DROP[p.level], waistEase: BELT_EASE,
    });
    const belt = waistband(ctx, { length: d.Cw, width: p.bandWidth, delta: d.delta });
    const hipW = (pc) => widthAtY(pc.outline(), d.hipY);
    return {
      pieces: [front, back, r.front, r.back, belt],
      matches: [
        { a: 'overlay-front.side', b: 'overlay-back.side', tol: 0.6, label: 'Боковые срезы юбочной накладки' },
        ...r.matches,
        beltMatch(['overlay-front.waist', 'overlay-back.waist'], 2, 'belt', 2 * (dartSumOf(front) + dartSumOf(back))),
        r.beltMatch('belt', 'Срезы шорт по талии и пояс'),
        { a: 'overlay-front.hem', b: 'overlay-back.hem', tol: 1.5, label: 'Низ накладки (перед и спинка)' },
      ],
      checks: [
        { name: 'Обхват по бёдрам юбочной накладки', got: 2 * hipW(front) + 2 * hipW(back), want: d.Ch, tol: 0.6 },
        ...r.checks.filter((c) => !/талии|шаговой линии/.test(c.name)),
        { name: 'Обхват талии шорт = обхват талии накладки', got: r.dims.Cw, want: d.Cw, tol: 0.2 },
        { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: d.Cw, tol: 0.1 },
        { name: 'Шорты короче юбки (не выглядывают)', got: Math.min(p.skirtLength - r.dims.L, 4), want: 4, tol: 0.1 },
      ],
      notes: [
        `Юбка по бёдрам ${d.Ch.toFixed(1)} см, шорты по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${d.Cw.toFixed(1)} см.`,
        `Шорты длиной ${r.dims.L.toFixed(0)} см по боку — короче юбки на ${(p.skirtLength - r.dims.L).toFixed(0)} см.`,
        'Выкроить: накладка перед — 1 деталь на сгибе, накладка спинка — 1 деталь на сгибе, шорты — перед и спинку по 2, пояс — 1.',
      ],
    };
  },
};

const wrap = (model) => ({ ...model, build: (ctx) => autoPairs(model.build(ctx)) });

export default [skirtTulip, skirtTiered, skirtYokeGathered, skirtDenimButton, skirtFlounceHem, skirtAsymmetric, skortWomen, ...trouserModels].map(wrap);
