// Модели брюк и шорт группы W1: кюлоты, шаровары, леггинсы, джинсы женские, бермуды женские.
// Лежат в блоках, чтобы файл src/models/x-w1.js оставался единственным файлом моделей группы.
import { w1Legs, w1PocketBag, w1SideMouth, w1BeltLoops, w1Fly, w1Cuff, w1BackPatchPocket } from './w1-trousers.js';
import { waistband } from './skirt.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, hipEase } from './ease.js';
import { P, dist } from '../core/geom.js';
import { tangentCurve } from '../core/curves.js';

const LEVEL = [
  { value: 'standard', label: 'Обычная' },
  { value: 'high', label: 'Высокая (на 4 см выше)' },
  { value: 'low', label: 'Низкая (на 3 см ниже)' },
];
const DROP = { standard: 0, high: -4, low: 3 };
const MEASURES_FULL = ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'ankle', 'inseam', 'waistToHip'];

const bandParam = (def = 4) => ({ id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2.5, max: 8, step: 0.5, default: def });
const levelParam = (def = 'standard') => ({ id: 'level', label: 'Высота талии', type: 'select', options: LEVEL, default: def });

const lengthParam = (def, minFn, maxFn, help) => ({
  id: 'length', label: 'Длина по боковому шву', type: 'number', unit: 'см', step: 1,
  min: minFn, max: maxFn, default: (m) => Math.round(def(m)), help,
});

const flyPairs = [
  { a: 'fly-facing.top', b: 'fly-shield.top', tol: 1.5, label: 'Подзор и внутренняя планка гульфика: верх' },
  { a: 'fly-facing.side', b: 'fly-shield.side', tol: 1.5, label: 'Подзор и внутренняя планка гульфика: край' },
  { a: 'fly-facing.j', b: 'fly-shield.j', tol: 1.5, label: 'Подзор и внутренняя планка гульфика: закругление' },
  { a: 'fly-facing.cf', b: 'fly-shield.cf', tol: 1.5, label: 'Подзор и внутренняя планка гульфика: средний срез' },
];

/** Контрольные размеры, общие для всех брюк. */
function commonNotes(r, p) {
  return [
    `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см.`,
    `Длина по боковому шву ${r.dims.L.toFixed(0)} см, глубина посадки (шаг) ${r.dims.D.toFixed(1)} см.`,
  ];
}

// ───────────────────────── Кюлоты ─────────────────────────

const culottes = {
  id: 'trousers-culottes', name: 'Кюлоты', category: 'trousers', audience: ['women'], level: 2,
  summary: 'Широкие брюки-юбка до середины икры: высокая талия, складки спереди, карманы в швах',
  measures: MEASURES_FULL, hem: 3,
  params: [
    lengthParam((m) => m.waistHeight - 33, (m) => Math.round(m.rise + 26), (m) => Math.round(m.waistHeight - 12), 'Кюлоты — до середины икры. Длиннее 85 см это уже палаццо.'),
    {
      id: 'hemC', label: 'Ширина по низу (обхват одной штанины)', type: 'number', unit: 'см', min: (m) => Math.round(m.thigh + 20), max: (m) => Math.round(m.thigh * 2.4), step: 1,
      default: (m) => Math.round(m.thigh * 1.75), help: 'Обхват одной штанины внизу. Чем больше, тем больше штанина похожа на юбку.',
    },
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    levelParam('high'),
    { id: 'pleats', label: 'Складки спереди вместо вытачек', type: 'bool', default: true, help: 'Заложенные складки добавляют объёма и красиво расходятся от пояса.' },
    { id: 'pocket', label: 'Карманы в боковых швах', type: 'bool', default: true },
    bandParam(4),
  ],
  info: {
    fabrics: 'Лён, вискоза, штапель, тенсель, плательно-костюмная ткань, шерсть тонкая — струящиеся ткани лучше всего.',
    notions: 'Потайная молния 18 см (в левый боковой шов); клеевой флизелин для пояса; пуговица или крючок; нитки в тон.',
    steps: [
      'Выкроите перед и спинку (по 2 детали зеркально), пояс и (при карманах) мешковины.',
      'Заложите складки на переде (или стачайте вытачки) по разметке, заутюжьте к боковому шву, закрепите по верху.',
      'Стачайте вытачки на спинке от края к вершине, заутюжьте к середине.',
      'Пришейте мешковины карманов к входам в боковых швах (если выбраны карманы), закрепите вход кромкой.',
      'Стачайте боковые швы, оставив справа вход в карман, а слева — 18 см под молнию; разутюжьте.',
      'Стачайте шаговые швы, затем средний шов одним швом от низа переда до низа спинки, надсеките припуск в изгибе.',
      'Вшейте потайную молнию в левый боковой шов.',
      'Продублируйте пояс, пришейте к верхнему срезу, подогните и застрочите, пришейте пуговицу или крючок.',
      'Подогните низ на 3 см (широкий низ подшивайте потайным швом) и приутюжьте — кюлоты лучше повисеть сутки.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const drop = DROP[p.level];
    const hipE = hipEase('trousers', p.fit, p.fabric);
    const kneeC = Math.round(0.5 * p.hemC + 0.5 * (m.thigh + 14));
    const r = w1Legs(ctx, {
      length: p.length, hipEase: hipE, thighEase: hipE + 4, fit: p.fit, kneeC, hemC: p.hemC, waistDrop: drop, waistEase: 1.5,
      pleat: p.pleats, frontName: 'Перед кюлот', backName: 'Спинка кюлот',
    });
    const pieces = [r.front, r.back];
    const matches = [...r.matches];
    if (p.pocket) {
      w1SideMouth(r.front, r.geo, 17);
      w1SideMouth(r.back, r.backGeo, 17);
      pieces.push(w1PocketBag(ctx, { id: 'pocket-bag', openLen: 17, width: 17, qty: 4 }));
      matches.push({ a: 'pocket-bag.open', b: 'pocket-bag.open', tol: 0.05, label: 'Вход в карман — 17 см по шву переда и спинки' });
    }
    const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth, delta: r.dims.delta });
    pieces.push(belt);
    matches.push(r.beltMatch('belt'));
    const checks = [...r.checks, { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.1 }];
    return {
      pieces, matches, checks,
      notes: [
        ...commonNotes(r, p),
        `Ширина штанины по низу ${p.hemC.toFixed(0)} см, на колене ${kneeC} см.`,
        'Выкроить: перед — 2 детали (зеркально), спинка — 2 детали (зеркально), пояс — 1 деталь' + (p.pocket ? ', мешковины — 4 детали.' : '.'),
      ],
    };
  },
};

// ───────────────────────── Шаровары (афгани) ─────────────────────────

const harem = {
  id: 'trousers-harem', name: 'Шаровары (афгани)', category: 'trousers', audience: ['women', 'men'], level: 2,
  summary: 'Широкие брюки с низкой мотнёй и узкими манжетами на щиколотках, на резинке',
  measures: MEASURES_FULL, hem: 3,
  params: [
    lengthParam((m) => m.waistHeight - 5, (m) => Math.round(m.rise + 40), (m) => Math.round(m.waistHeight + 2), 'От линии талии до низа (до щиколотки).'),
    { id: 'drop', label: 'Опускание мотни', type: 'number', unit: 'см', min: 8, max: 28, step: 1, default: 16, help: 'На сколько мотня (шаговый шов) ниже обычного уровня. Чем больше — тем свободнее и «восточнее» силуэт.' },
    {
      id: 'kneeC', label: 'Ширина по колену (обхват)', type: 'number', unit: 'см', min: (m) => Math.round(m.thigh + 14), max: (m) => Math.round(m.thigh * 2.2), step: 1,
      default: (m) => Math.round(m.thigh * 1.55), help: 'Самое широкое место штанины: «шар» на уровне колена.',
    },
    { id: 'cuffType', label: 'Низ штанины', type: 'select', default: 'band', options: [{ value: 'band', label: 'Манжета (притачная)' }, { value: 'elastic', label: 'Кулиска с резинкой' }] },
    { id: 'cuffH', label: 'Высота манжеты', type: 'number', unit: 'см', min: 4, max: 14, step: 0.5, default: 8, help: 'Только для варианта с манжетой (готовая высота).' },
    { id: 'elasticW', label: 'Ширина резинки в поясе', type: 'number', unit: 'см', min: 2, max: 6, step: 0.5, default: 3.5 },
  ],
  info: {
    fabrics: 'Хлопок, вискоза, лён, штапель, мягкий трикотаж, тонкая шерсть; манжеты — рибана или та же ткань.',
    notions: 'Резинка шириной 3–4 см для пояса (длина = обхват талии минус 4–6 см); резинка 1,5 см для низа или рибана для манжет; нитки в тон.',
    steps: [
      'Выкроите перед и спинку (по 2 детали зеркально) и манжеты — по 2 детали на каждую штанину.',
      'Стачайте шаговые швы (перед со спинкой), обметайте припуски, разутюжьте.',
      'Стачайте боковые швы, обметайте.',
      'Сложите половинки лицом к лицу, одним швом стачайте средний шов (мотню) от низа переда до низа спинки; надсеките припуск по кривой, обметайте.',
      'Верх подогните на кулиску (ширина резинки + 1 см), застрочите, оставив отверстие 3 см, проденьте резинку и зашейте концы.',
      'Манжета: сложите в кольцо, стачайте узкий шов; сложите вдвое вдоль, утюжьте.',
      'Соберите низ штанины на ширину манжеты (две строчки сборки), равномерно распределите и притачайте манжету.',
      'Для варианта с кулиской — подогните низ на ширину резинки + 1 см, застрочите и проденьте резинку.',
      'Приутюжьте швы и сборку.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const hipE = hipEase('trousers', 'loose', 'woven');
    const cuffLoop = m.ankle + 6; // манжета свободно надевается на стопу
    const hemC = Math.round(Math.max(m.ankle * 2.1, cuffLoop + 10));
    const casing = p.cuffType === 'elastic';
    const r = w1Legs(ctx, {
      length: p.length, hipEase: hipE, thighEase: 30, depthEase: 2.5 + p.drop, fit: 'loose', kneeC: p.kneeC, hemC,
      waistDrop: 0, waistEase: 1.5, elasticWaist: true, topSA: p.elasticW + 2,
      hemSA: casing ? 3.5 : 1, hemSeam: !casing, topHem: true, skipWaistCheck: true,
      frontName: 'Перед шаровар', backName: 'Спинка шаровар',
    });
    const pieces = [r.front, r.back];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const hemLen = r.front.edgeLen('hem') + r.back.edgeLen('hem');
    if (!casing) {
      const cuff = w1Cuff(ctx, { id: 'cuff', name: 'Манжета (на каждую штанину)', length: cuffLoop, width: p.cuffH, qty: 2, note: 'Рибана или основная ткань; приклеить флизелин при тканой манжете' });
      pieces.push(cuff);
      checks.push({ name: 'Длина низа штанины (перед+спинка) = ширина по низу', got: hemLen, want: hemC, tol: 0.3 });
      matches.push({ a: ['front.hem', 'back.hem'], b: 'cuff.top', ratio: (cuffLoop + 2) / hemC, tol: 0.8, label: 'Низ штанины собирается на манжету' });
    }
    const elLen = Math.round(m.waist - 4);
    return {
      pieces, matches, checks,
      notes: [
        `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(0)} см, глубина посадки (шаг) ${r.dims.D.toFixed(0)} см.`,
        `Резинка в поясе ${p.elasticW} см шириной, длина ≈ ${elLen} см (по месту). Ширина штанины на колене ${p.kneeC} см, у манжеты ${hemC} см → собирается до ${cuffLoop.toFixed(0)} см.`,
        'Выкроить: перед — 2 детали (зеркально), спинка — 2 детали (зеркально)' + (casing ? '.' : ', манжеты — 2 детали.'),
      ],
    };
  },
};

// ───────────────────────── Леггинсы ─────────────────────────

const leggings = {
  id: 'trousers-leggings', name: 'Леггинсы', category: 'trousers', audience: ['women', 'girls'], level: 1,
  summary: 'Облегающие брюки из трикотажа: широкий пояс или резинка, без молний и вытачек',
  measures: MEASURES_FULL, hem: 2.5,
  params: [
    lengthParam((m) => m.waistHeight - 6, (m) => Math.round(m.rise + 12 + m.inseam * 0.2), (m) => Math.round(m.waistHeight), 'По боковому шву от талии. До щиколотки — примерно «рост × 0,57».'),
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'fitted' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: [{ value: 'knit', label: 'Трикотаж (тянется)' }, { value: 'stretch', label: 'Тканая с эластаном' }], default: 'knit' },
    {
      id: 'waistType', label: 'Верх', type: 'select', default: 'band',
      options: [{ value: 'band', label: 'Широкий трикотажный пояс' }, { value: 'elastic', label: 'Кулиска с резинкой' }],
    },
    { id: 'bandH', label: 'Высота пояса (готовая)', type: 'number', unit: 'см', min: 3, max: 18, step: 0.5, default: 10, help: 'Только для широкого пояса. Йога-пояс — 12–15 см.' },
    { id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 1.5, max: 5, step: 0.5, default: 3, help: 'Только для кулиски.' },
    { id: 'level', label: 'Высота талии', type: 'select', options: LEVEL, default: 'standard' },
  ],
  info: {
    fabrics: 'Трикотаж с эластаном (вискоза/хлопок/полиэстер + 5–10 % лайкры), кулирка, интерлок, футер тонкий; растяжимость по ширине не менее 40 %.',
    notions: 'Резинка 3 см (при кулиске) или трикотажный пояс; нитки для трикотажа, иглы «стрейч» №75–90.',
    steps: [
      'Выкроите перед и спинку (по 2 детали зеркально) строго по долевой — тянется поперёк, а не вдоль.',
      'Стачайте боковые и шаговые швы строчкой «зигзаг» или оверлоком со смещением, не растягивая ткань.',
      'Сложите половинки лицом к лицу и стачайте средний шов (мотню) в два ряда — шов в этом месте работает на разрыв.',
      'Верх: пояс сложите в кольцо, стачайте узкий шов и сложите вдвое; растягивая пояс по длине детали, притачайте оверлоком.',
      'Верх с резинкой: подогните верх на ширину резинки + 1 см, застрочите «зигзагом», оставив щель, и проденьте резинку.',
      'Подгибайте низ двойной иглой или строчкой «зигзаг» на 2,5 см, не вытягивая ткань.',
      'Не гладьте утюгом слишком горячим — трикотаж с эластаном «садится».',
    ],
  },
  build(ctx) {
    const { m, p, aud } = ctx;
    const drop = DROP[p.level];
    const hipE = hipEase('trousers', p.fit, p.fabric);
    const kneeC = Math.round(m.knee - 3);
    const hemC = Math.round(Math.max(m.ankle - 2, 16));
    const bandMode = p.waistType === 'band';
    const waistE = p.fabric === 'knit' ? -6 : -3;
    const r = w1Legs(ctx, {
      length: p.length, hipEase: hipE, thighEase: hipE - 1, depthEase: -1, fit: 'fitted', kneeC, hemC, waistDrop: drop, waistEase: waistE,
      noDarts: true, sideS: 2.5, waistTolK: 0.1, topSA: bandMode ? 1 : p.elasticW + 2, topHem: !bandMode, hemSA: 2.5, backTaper: 1,
      frontName: 'Перед леггинс', backName: 'Спинка леггинс',
    });
    const pieces = [r.front, r.back];
    const checks = [...r.checks];
    if (bandMode) {
      const len = Math.round(r.dims.Cw * 0.9);
      const band = ctx.rect({ id: 'band', name: 'Пояс из трикотажа', qty: 1, schematic: true, note: 'Кроить по растяжимости ткани: длина вдоль направления растяжения' }, len + 2, p.bandH * 2);
      band.guide([P(0, p.bandH), P(len + 2, p.bandH)], { style: 'dashdot', label: 'сгиб' });
      band.notch(P((len + 2) / 2, 0));
      band.notch(P((len + 2) / 2, p.bandH * 2));
      band.grain(P(6, p.bandH * 0.5), P(len - 4, p.bandH * 0.5));
      pieces.push(band);
      checks.push({ name: 'Пояс = 90 % обхвата талии (притачивается растянутым)', got: band.edgeLen('top') - 2, want: r.dims.Cw * 0.9, tol: 0.6 });
      r.matches.push({ a: ['front.waist', 'back.waist'], mulA: 2, b: 'band.top', ratio: (len + 2) / r.dims.Cw, tol: 1.2 + 0.1 * r.dims.Cw / 2, label: 'Верх штанин и пояс (пояс короче на 10 %, притачивается растянутым)' });
    }
    const notes = [
      `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(0)} см (облегают с натяжением), по талии ${r.dims.Cw.toFixed(0)} см.`,
      `Ширина по колену ${kneeC} см, по низу ${hemC} см (обхват одной штанины).`,
      `Для ${aud === 'girls' ? 'девочки' : 'женщины'}: ткань должна тянуться поперёк не меньше 40 %.`,
      'Выкроить: перед — 2 детали (зеркально), спинка — 2 детали (зеркально)' + (bandMode ? ', пояс — 1 деталь.' : '.'),
    ];
    return { pieces, matches: r.matches, checks, notes };
  },
};

// ───────────────────────── Джинсы женские ─────────────────────────

const STYLE = {
  skinny: { name: 'Скинни (узкие)', kneeAdd: 3, hemAdd: -4, fit: 'fitted' },
  straight: { name: 'Прямые', kneeAdd: 10, hemAdd: 8, fit: 'semi' },
  bootcut: { name: 'Слегка клёш от колена', kneeAdd: 8, hemAdd: 17, fit: 'semi' },
  mom: { name: 'Мом (свободные, зауженные книзу)', kneeAdd: 16, hemAdd: 8, fit: 'loose' },
};

const jeans = {
  id: 'trousers-jeans-women', name: 'Джинсы женские', category: 'trousers', audience: ['women'], level: 3,
  summary: 'Пятикарманные джинсы: кокетка, мешковина карманов, гульфик на молнии, шлёвки',
  measures: MEASURES_FULL, hem: 3,
  params: [
    lengthParam((m) => m.waistHeight - 5, (m) => Math.round(m.rise + m.inseam * 0.5), (m) => Math.round(m.waistHeight + 2), 'От линии талии до низа. Для обуви — на 1–2 см выше пола.'),
    { id: 'style', label: 'Силуэт ног', type: 'select', default: 'straight', options: Object.entries(STYLE).map(([value, v]) => ({ value, label: v.name })) },
    { id: 'fabric', label: 'Ткань', type: 'select', default: 'stretch', options: [{ value: 'woven', label: 'Джинса без эластана' }, { value: 'stretch', label: 'Джинса с эластаном' }, { value: 'knit', label: 'Трикотажная джинса (деним-джерси)' }] },
    levelParam('standard'),
    {
      id: 'hemC', label: 'Ширина по низу (обхват)', type: 'number', unit: 'см', min: (m) => Math.round(m.ankle + 2), max: (m) => Math.round(m.knee + 30), step: 1,
      default: (m, a, p) => Math.round(m.knee + STYLE[p.style].hemAdd), help: 'Обхват одной штанины внизу; по умолчанию — по выбранному силуэту.',
    },
    { id: 'yoke', label: 'Кокетка на спинке', type: 'bool', default: true, help: 'Кокетка заменяет вытачки и придаёт посадку по фигуре.' },
    { id: 'backPockets', label: 'Задние накладные карманы', type: 'bool', default: true },
    bandParam(4),
  ],
  info: {
    fabrics: 'Джинса 8–12 унций (с эластаном 1–3 % для облегающих), деним-стрейч; карманы — подкладочный хлопок или поплин.',
    notions: 'Молния для джинсов 14–16 см (металл, крупные зубцы); пуговица джинсовая (шанк) и 4–6 заклёпок; нитки отделочные и обычные; клеевой флизелин для пояса и подзора; иглы для джинсы №100–110.',
    steps: [
      'Выкроите все детали, перенесите разметку: вход в карман, линию гульфика, место задних карманов.',
      'Обработайте задние накладные карманы: верх подогните дважды по 1,5 см, отстрочите, нижний край заутюжьте на картон и приметайте на спинку по разметке, отстрочите двойной строчкой.',
      'Приметайте мешковины к входам в передние карманы, прострочите, выверните внутрь и отстрочите вход по краю.',
      'Подзор и внутреннюю планку гульфика обработайте: подзор обметайте, внутреннюю планку приметайте к левой половинке переда.',
      'Стачайте средний шов переда ниже гульфика; вшейте молнию — к подзору слева, к планке справа, отстрочите «J» по разметке.',
      'Стачайте средний шов спинки, соедините с кокеткой (шов кокетки сложите двойной строчкой «в замок»).',
      'Стачайте боковые швы «в замок» — припуски шов в шов, отстрочите отделочной ниткой с двух сторон.',
      'Стачайте шаговые швы, стачайте средний шов (мотню) одним швом, затем двойным швом закрепите.',
      'Нарежьте шлёвки, подогните края, настрочите; продублируйте пояс, пришейте, оформите концы и пришейте пуговицу.',
      'Подогните низ дважды (3 + 3 см) и отстрочите двойной строчкой, поставьте заклёпки на углах карманов.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const st = STYLE[p.style];
    const drop = DROP[p.level];
    const hipE = hipEase('trousers', st.fit, p.fabric);
    const pocketBagLen = 17;
    const kneeC = Math.round(m.knee + st.kneeAdd - (p.fabric === 'stretch' ? 1 : 0));
    const r = w1Legs(ctx, {
      length: p.length, hipEase: hipE, fit: st.fit, kneeC, hemC: p.hemC, waistDrop: drop, waistEase: 1.0,
      noDarts: true, sideS: 2.3, yoke: p.yoke ? { side: 5.5, cb: 8.5 } : undefined, topSA: undefined,
      pocket: { type: 'scoop', w: 8, h: 14 }, hemSA: 3, frontName: 'Перед джинсов', backName: p.yoke ? 'Спинка джинсов (нижняя часть)' : 'Спинка джинсов',
    });
    const pieces = [r.front, r.back];
    const matches = [...r.matches];
    if (r.yoke) pieces.splice(2, 0, r.yoke);
    const open = r.front.edgeLen('pocket');
    pieces.push(w1PocketBag(ctx, { id: 'pocket-bag', openLen: open, width: 16, qty: 4 }));
    matches.push({ a: 'front.pocket', b: 'pocket-bag.open', tol: 0.3, label: 'Вход в карман и мешковина' });
    const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth, delta: r.dims.delta });
    pieces.push(belt);
    matches.push(r.beltMatch('belt'));
    matches.push(...flyPairs);
    // гульфик: разметка J-образной линии на переде
    const { xCW, P1 } = r.geo;
    const flyLen = 14;
    const xc = xCW + (P1.x - xCW) * (flyLen / P1.y);
    const a = P(xCW - 3.6, 0);
    const b = P(xCW - 3.6 + 0.1 * flyLen * (P1.x - xCW) / P1.y, flyLen - 3.5);
    const j = tangentCurve(b, P(xc, flyLen + 0.8), 92, 45, 0.45, 0.45);
    r.front.guide([a, b, ...j.slice(1)], { style: 'dash', label: 'линия гульфика' });
    r.front.dot(P(xc, flyLen + 0.8), { kind: 'cross' });
    pieces.push(...w1Fly(ctx, { length: flyLen + 1.5, width: 4 }));
    pieces.push(w1BeltLoops(ctx, { length: 44, count: 6, loopLen: 8 }));
    if (p.backPockets) {
      pieces.push(w1BackPatchPocket(ctx, { id: 'back-pocket', width: 14, height: 15.5, qty: 2 }));
      // разметка: контур кармана на спинке
      const g = r.backGeo;
      const cx = (g.xSide + g.xCB) / 2 + 1.5;
      const ty = (p.yoke ? 8.5 : 6) + 4.5;
      r.back.guide([P(cx - 7, ty), P(cx + 7, ty), P(cx + 7, ty + 9.5), P(cx, ty + 15.5), P(cx - 7, ty + 9.5), P(cx - 7, ty)], { style: 'dash', label: 'карман' });
    }
    const checks = [...r.checks, { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.1 }];
    return {
      pieces, matches, checks,
      notes: [
        ...commonNotes(r, p),
        `Силуэт: ${st.name}. Ширина штанины по колену ${kneeC} см, по низу ${p.hemC} см.`,
        'Выкроить: перед — 2 (зеркально), спинка — 2 (зеркально)' + (p.yoke ? ', кокетка — 2 (зеркально)' : '') + ', пояс — 1, мешковина — 4 (подкладка), подзор и внутренняя планка гульфика — по 1, полоса на шлёвки — 1' + (p.backPockets ? ', задние карманы — 2.' : '.'),
        'Джинсы выкраиваются строго по долевой — шов «стрелки» на штанине идёт вдоль нити.',
      ],
    };
  },
};

// ───────────────────────── Бермуды женские ─────────────────────────

const bermuda = {
  id: 'shorts-bermuda-women', name: 'Бермуды женские', category: 'trousers', audience: ['women'], level: 2,
  summary: 'Шорты до колена: косые карманы, пояс со шлёвками, застёжка на молнии, подгиб-отворот',
  measures: MEASURES_FULL, hem: 4,
  params: [
    lengthParam((m) => m.waistHeight - m.inseam * 0.52, (m) => Math.round(m.rise + 14), (m) => Math.round(m.waistHeight - m.inseam * 0.3), 'Бермуды — примерно до колена. Измеряется по боковому шву от линии талии.'),
    {
      id: 'hemC', label: 'Ширина по низу (обхват)', type: 'number', unit: 'см', min: (m) => Math.round(m.thigh * 0.85), max: (m) => Math.round(m.thigh * 1.7), step: 1,
      default: (m) => Math.round(m.thigh * 1.1), help: 'Обхват одной штанины внизу.',
    },
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    levelParam('standard'),
    { id: 'hemDepth', label: 'Глубина подгиба (отворот)', type: 'number', unit: 'см', min: 2.5, max: 9, step: 0.5, default: 4, help: 'Если отворачиваете подгиб наружу — получится отворот: чем больше, тем он шире.' },
    { id: 'closure', label: 'Застёжка', type: 'select', default: 'fly', options: [{ value: 'fly', label: 'Молния спереди (гульфик)' }, { value: 'side', label: 'Молния в левом боковом шве' }] },
    { id: 'loops', label: 'Шлёвки на поясе', type: 'bool', default: true },
    bandParam(3.5),
  ],
  info: {
    fabrics: 'Хлопок, лён, твил, чинос, костюмная ткань с эластаном, плотная вискоза.',
    notions: 'Молния 14–16 см (при гульфике) или потайная 18 см (в боковой шов); клеевой флизелин для пояса; пуговица или крючок; нитки в тон.',
    steps: [
      'Выкроите перед и спинку (по 2 детали зеркально), пояс, мешковины карманов (4 шт.) и при выборе шлёвки.',
      'Стачайте вытачки на переде и спинке, заутюжьте: на переде — к боковому шву, на спинке — к середине.',
      'Пришейте мешковины к косым срезам карманов (вход в карман), заутюжьте и отстрочите вход, закрепите мешковину по боковому шву.',
      'Обработайте гульфик: подзор и внутреннюю планку, вшейте молнию (вариант «гульфик»); либо оставьте место под молнию в левом боковом шве.',
      'Стачайте боковые швы (мешковины карманов — вместе), разутюжьте.',
      'Стачайте шаговые швы, затем одним швом средний шов от низа переда до низа спинки.',
      'Нарежьте шлёвки (по 8–9 см), приметайте на пояс, продублируйте пояс и пришейте к верхнему срезу.',
      'Подогните низ на выбранную глубину, прострочите; при отвороте — отверните на лицо и закрепите в боковых швах.',
      'Пришейте пуговицу или крючок, отутюжьте стрелки по передним и задним линиям.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const drop = DROP[p.level];
    const hipE = hipEase('trousers', p.fit, p.fabric);
    const kneeC = Math.round(p.hemC + 2);
    const r = w1Legs(ctx, {
      length: p.length, hipEase: hipE, fit: p.fit, kneeC, hemC: p.hemC, waistDrop: drop, waistEase: 1.5,
      pocket: { type: 'slash', w: 6.5, h: 15 }, hemSA: p.hemDepth, frontName: 'Перед бермуд', backName: 'Спинка бермуд',
    });
    const pieces = [r.front, r.back];
    const matches = [...r.matches];
    const open = r.front.edgeLen('pocket');
    pieces.push(w1PocketBag(ctx, { id: 'pocket-bag', openLen: open, width: 15, qty: 4 }));
    matches.push({ a: 'front.pocket', b: 'pocket-bag.open', tol: 0.3, label: 'Вход в карман и мешковина' });
    const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth, delta: r.dims.delta });
    pieces.push(belt);
    matches.push(r.beltMatch('belt'));
    if (p.closure === 'fly') {
      const { xCW, P1 } = r.geo;
      const flyLen = 12;
      const xc = xCW + (P1.x - xCW) * (flyLen / P1.y);
      const a = P(xCW - 3.2, 0);
      const b = P(xCW - 3.2 + 0.1 * flyLen * (P1.x - xCW) / P1.y, flyLen - 3.5);
      const j = tangentCurve(b, P(xc, flyLen + 0.8), 92, 45, 0.45, 0.45);
      r.front.guide([a, b, ...j.slice(1)], { style: 'dash', label: 'линия гульфика' });
      pieces.push(...w1Fly(ctx, { length: flyLen + 1.5, width: 3.6 }));
      matches.push(...flyPairs);
    } else {
      r.back.guide([P(r.backGeo.xWS + 0.8, 0), P(r.backGeo.xWS + 0.8, 18)], { style: 'dash', label: 'молния' });
    }
    if (p.loops) pieces.push(w1BeltLoops(ctx, { length: 40, count: 5, loopLen: 8 }));
    const checks = [...r.checks, { name: 'Длина пояса = обхват талии', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.1 }];
    return {
      pieces, matches, checks,
      notes: [
        ...commonNotes(r, p),
        `Ширина штанины по низу ${p.hemC.toFixed(0)} см, глубина подгиба ${p.hemDepth} см.`,
        'Выкроить: перед — 2 (зеркально), спинка — 2 (зеркально), пояс — 1, мешковины — 4 (подкладка)' + (p.closure === 'fly' ? ', подзор и внутренняя планка гульфика — по 1' : '') + (p.loops ? ', полоса на шлёвки — 1.' : '.'),
      ],
    };
  },
};

export default [culottes, harem, leggings, jeans, bermuda];
void dist;
