// Юбки. Основа — src/blocks/skirt.js (прилегающие по бёдрам: прямая, карандаш, трапеция).
import { fittedSkirt, waistband } from '../blocks/skirt.js';
import { goreSkirt, circleSkirt, gatheredSkirt, pleatedSkirt, wrapSkirt } from '../blocks/skirt-shapes.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, hipEase, BELT_EASE } from '../blocks/ease.js';

const WAIST_LEVEL = [
  { value: 'standard', label: 'Классическая (по талии)' },
  { value: 'high', label: 'Завышенная (на 4 см выше)' },
  { value: 'low', label: 'Заниженная (на 3 см ниже)' },
];
const DROP = { standard: 0, high: -4, low: 3 };

const STEPS_COMMON = [
  'Сметайте и стачайте вытачки на переде и спинке от края к вершине, концы не закрепляйте узлом — сделайте закрепку. Вытачки заутюжьте к центру.',
  'Стачайте центральный шов спинки, оставив вверху место под молнию (около 20 см), разутюжьте шов.',
  'Вметайте и вшейте потайную молнию в центральный шов.',
  'Стачайте боковые швы, обметайте срезы, разутюжьте припуски.',
  'Приклейте флизелин на пояс. Пришейте пояс к верхнему срезу юбки, подогните внутреннюю сторону и застрочите.',
  'Подогните низ на нужную глубину и подшейте потайным швом, пришейте крючок и петлю на пояс.',
];

function fittedSkirtModel({ id, name, summary, level = 1, flare, slit, flareRange, taperLabel, info, aud = ['women'], lengthK = 0.35, lengthRange = [30, 100] }) {
  const params = [
    {
      id: 'length', label: 'Длина юбки', type: 'number', unit: 'см', min: (m) => Math.max(lengthRange[0], Math.round(m.waistToHip + 14)), max: lengthRange[1], step: 1,
      default: (m) => Math.round(m.height * lengthK), help: 'От линии талии (верха юбки) до низа.',
    },
    { id: 'fit', label: 'Посадка по бёдрам', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    { id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2, max: 8, step: 0.5, default: 3.5 },
  ];
  if (flare) {
    params.push({ id: 'flare', label: flare.label, type: 'number', unit: 'см', min: flareRange[0], max: flareRange[1], step: 0.5, default: flare.def, help: flare.help });
  }
  if (slit) {
    params.push({
      id: 'slit', label: 'Шлица / разрез сзади', type: 'select', default: slit.def,
      options: [{ value: 'none', label: 'Нет' }, { value: 'vent', label: 'Разрез по шву' }, { value: 'slit', label: 'Шлица с нахлёстом' }],
    });
    params.push({
      id: 'slitHeight', label: 'Высота шлицы', type: 'number', unit: 'см', min: 8, step: 1,
      max: (m, a, p) => Math.max(10, p.length - m.waistToHip - 10), default: (m, a, p) => Math.min(Math.max(10, p.length - m.waistToHip - 10), 22),
    });
  }
  return {
    id, name, category: 'skirts', audience: aud, summary, level,
    measures: ['height', 'waist', 'hip', 'waistToHip'],
    hem: 3,
    params,
    info: {
      fabrics: info.fabrics,
      notions: 'Потайная молния 18–20 см; клеевой флизелин для пояса; крючок и петля; нитки в тон.',
      steps: info.steps || STEPS_COMMON,
    },
    build(ctx) {
      const { p } = ctx;
      const flareV = flare ? p.flare : 0;
      const drop = DROP[p.level];
      const taper = flare && flare.sign < 0 ? -flareV : flareV;
      const s = slit && p.slit !== 'none' ? { type: p.slit, h: p.slitHeight, w: 4 } : null;
      const r = fittedSkirt(ctx, {
        length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: drop, flare: taper, slit: s,
      });
      const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth, delta: r.dims.delta });
      return {
        pieces: [...r.pieces, belt],
        matches: r.matches,
        checks: [...r.checks, { name: 'Длина пояса = обхват талии юбки', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.05 }],
        notes: [
          `Готовый обхват талии юбки ${r.dims.Cw.toFixed(1)} см, по бёдрам ${r.dims.Ch.toFixed(1)} см.`,
          `Вытачки: ${r.dims.nDarts} на каждую четверть, по ${r.dims.dartW.toFixed(1)} см.`,
        ],
      };
    },
  };
}

const models = [
  fittedSkirtModel({
    id: 'skirt-straight', name: 'Юбка прямая классическая', level: 1,
    summary: 'Классическая юбка с вытачками, молнией в шве и поясом',
    flare: { label: 'Сужение к низу (на один шов)', def: 0.5, help: 'Сколько сантиметров убрать у низа на каждом боковом шве. 0 — совсем прямая.', sign: -1 },
    flareRange: [0, 2], slit: { def: 'none' },
    info: { fabrics: 'Костюмная ткань, габардин, хлопок с эластаном, шерсть, плотный лён.' },
    aud: ['women'],
  }),
  fittedSkirtModel({
    id: 'skirt-pencil', name: 'Юбка-карандаш', level: 2,
    summary: 'Зауженная к низу юбка с вытачками и шлицей сзади',
    flare: { label: 'Сужение к низу (на один шов)', def: 3.5, help: 'Чем больше, тем уже низ юбки. Для узкого низа нужна шлица.', sign: -1 },
    flareRange: [1.5, 6], slit: { def: 'slit' },
    info: { fabrics: 'Костюмная ткань, шерсть, джинса, плотный трикотаж, ткани с эластаном.' },
    lengthK: 0.33, lengthRange: [35, 90],
  }),
  fittedSkirtModel({
    id: 'skirt-aline', name: 'Юбка-трапеция (А-силуэт)', level: 1,
    summary: 'Юбка, расширяющаяся к низу, с вытачками и молнией',
    flare: { label: 'Расширение к низу (на один шов)', def: 6, help: 'На сколько сантиметров расширить низ на каждом боковом шве.', sign: 1 },
    flareRange: [2, 16], slit: null,
    info: { fabrics: 'Хлопок, джинса, жаккард, шерсть, вискоза, плотный трикотаж.' },
    aud: ['women', 'girls'],
  }),
];

const lengthParam = (k, min = 25, max = 110, hipBound = false) => ({
  id: 'length', label: 'Длина юбки', type: 'number', unit: 'см', min: hipBound ? (m) => Math.max(min, Math.round(m.waistToHip + 14)) : min, max, step: 1,
  default: (m) => Math.round(m.height * k), help: 'От линии талии (верха юбки) до низа.',
});
const bandParam = { id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2, max: 8, step: 0.5, default: 3.5 };

const gored = {
  id: 'skirt-gored', name: 'Юбка из клиньев (клёш)', category: 'skirts', audience: ['women', 'girls'], level: 2,
  summary: 'Облегает бёдра и красиво расходится к низу, без вытачек',
  measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 2,
  params: [
    lengthParam(0.4, 25, 110, true),
    { id: 'gores', label: 'Количество клиньев', type: 'select', default: '6', options: [4, 6, 8, 12].map((n) => ({ value: String(n), label: `${n} клиньев` })) },
    { id: 'flare', label: 'Расширение низа (на каждую сторону клина)', type: 'number', unit: 'см', min: 1, max: 14, step: 0.5, default: 5, help: 'Чем больше, тем пышнее подол.' },
    { id: 'fit', label: 'Посадка по бёдрам', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' },
    bandParam,
  ],
  info: {
    fabrics: 'Лёгкая шерсть, вискоза, штапель, хлопок, джинса, жаккард, подкладочные ткани.',
    notions: 'Потайная молния 18–20 см; клеевой флизелин для пояса; крючок и петля.',
    steps: [
      'Все клинья одинаковые — вырежьте нужное количество, соблюдая направление нити (вдоль середины клина).',
      'Сметайте и стачайте клинья между собой, оставив один шов открытым на 20 см сверху под молнию.',
      'Разутюжьте припуски швов, обметайте их.',
      'Вшейте потайную молнию в открытый шов.',
      'Приклейте флизелин на пояс, пришейте пояс к верху юбки, застрочите внутреннюю сторону.',
      'Дайте юбке «повисеть» сутки (клинья вытянутся по косой), выровняйте низ и подогните узким швом.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const r = goreSkirt(ctx, { N: Number(p.gores), length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: DROP[p.level], flare: p.flare });
    const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth, delta: 0 });
    return {
      pieces: [...r.pieces, belt], matches: r.matches,
      checks: [...r.checks, { name: 'Длина пояса', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.05 }],
      notes: [`Выкроите ${p.gores} одинаковых клиньев. Молнию вшейте в один из швов.`],
    };
  },
};

function circleModel({ id, name, fraction, summary, defLen }) {
  return {
    id, name, category: 'skirts', audience: ['women', 'girls'], level: 1, summary,
    measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 1.5,
    params: [lengthParam(defLen), { id: 'level', label: 'Линия талии', type: 'select', options: WAIST_LEVEL, default: 'standard' }, bandParam],
    info: {
      fabrics: 'Крепдешин, шифон, штапель, лёгкая шерсть, трикотаж-масло, вискоза (ткань не должна быть слишком жёсткой).',
      notions: 'Потайная молния 20 см; клеевой флизелин для пояса; крючок и петля.',
      steps: [
        'Выкроите секторы, расположив их нитью основы вдоль середины каждого сектора (на ткани вдвое сложенной).',
        'Стачайте секторы боковыми срезами, оставив один шов открытым сверху на 20 см под молнию.',
        'Дайте изделию повисеть сутки: по косой края вытянутся — потом подровняйте низ по линейке от пола.',
        'Вшейте потайную молнию, пришейте пояс (с флизелином).',
        'Подгибайте низ очень узко (1–1,5 см) строчкой «зигзаг» или на оверлоке со стягиванием.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = circleSkirt(ctx, { fraction, length: p.length, waistEase: BELT_EASE, waistDrop: DROP[p.level] });
      const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth });
      return {
        pieces: [...r.pieces, belt], matches: r.matches,
        checks: [...r.checks, { name: 'Длина пояса', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.05 }],
        notes: [`Радиус по талии ${r.dims.r.toFixed(1)} см, по низу ${r.dims.R.toFixed(1)} см. Окружность подола ≈ ${(r.dims.hemLen / 100).toFixed(1)} м.`],
      };
    },
  };
}

const gathered = {
  id: 'skirt-gathered', name: 'Юбка в сборку (на резинке или поясе)', category: 'skirts', audience: ['women', 'girls'], level: 1,
  summary: 'Две прямоугольные части, собранные на резинку или на пояс',
  measures: ['height', 'waist', 'hip'], hem: 4,
  params: [
    lengthParam(0.4, 30, 110),
    { id: 'waistType', label: 'Верх юбки', type: 'select', default: 'elastic', options: [{ value: 'elastic', label: 'На резинке' }, { value: 'band', label: 'На поясе с молнией' }] },
    { id: 'fullness', label: 'Пышность', type: 'select', default: '1.5', options: [{ value: '1.2', label: 'Лёгкая (×1,2)' }, { value: '1.5', label: 'Умеренная (×1,5)' }, { value: '2', label: 'Пышная (×2)' }] },
    { id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 1.5, max: 6, step: 0.5, default: 3, help: 'Только для варианта «на резинке».' },
    { ...bandParam, help: 'Только для варианта «на поясе».' },
  ],
  info: {
    fabrics: 'Хлопок, штапель, лён, ситец, вискоза, лёгкий трикотаж.',
    notions: 'Резинка (ширина по выбору) или молния и флизелин для пояса.',
    steps: [
      'Вырежьте две одинаковые прямоугольные части по размерам со схемы.',
      'Сложите лицом к лицу, стачайте боковые швы, обметайте срезы. (Для варианта с поясом оставьте 18 см сверху в одном шве под молнию.)',
      'Резинка: подогните верх на кулиску, застрочите, оставив щель, продёрните резинку и сшейте её концы. Пояс: настрочите две строчки сборки, стяните до длины пояса и пришейте пояс.',
      'Равномерно распределите сборку, закрепите.',
      'Подогните низ на 4 см и подшейте.',
    ],
  },
  build(ctx) {
    const { p } = ctx;
    const r = gatheredSkirt(ctx, { length: p.length, fullness: Number(p.fullness), waistType: p.waistType, elasticW: p.elasticW, bandWidth: p.bandWidth });
    return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
  },
};

const more = [
  gored,
  circleModel({ id: 'skirt-circle-full', name: 'Юбка-солнце', fraction: 1, summary: 'Полный круг: самая пышная и летящая юбка', defLen: 0.34 }),
  circleModel({ id: 'skirt-circle-half', name: 'Юбка-полусолнце', fraction: 0.5, summary: 'Полукруг: красивые мягкие складки, меньше расход ткани', defLen: 0.4 }),
  circleModel({ id: 'skirt-circle-quarter', name: 'Юбка «четверть солнца»', fraction: 0.25, summary: 'Лёгкий клёш от талии, экономно по ткани', defLen: 0.4 }),
  gathered,
  ...[].concat([]),
  {
    id: 'skirt-pleated', name: 'Юбка со складками', category: 'skirts', audience: ['women', 'girls'], level: 2,
    summary: 'Юбка в складку с разметкой сгибов на полотне — школьная классика',
    measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 3,
    params: [
      lengthParam(0.38, 30, 90, true),
      { id: 'pleats', label: 'Складок на половинку', type: 'number', unit: 'шт', min: 2, max: 10, step: 1, default: 5 },
      { id: 'depth', label: 'Глубина складки', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 5, help: 'Чем глубже, тем пышнее и больше нужно ткани.' },
      { id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2, max: 8, step: 0.5, default: 4 },
    ],
    info: {
      fabrics: 'Шерсть, габардин, костюмная ткань, плотный хлопок, полиэстер с держащей форму.',
      notions: 'Потайная молния 18–20 см или застёжка в поясе; флизелин для пояса; нитки в тон.',
      steps: [
        'Перенесите разметку складок с выкройки на ткань мелом и заложите складки, заутюжьте.',
        'Сметайте складки по верху и по низу, проверьте ширину по талии.',
        'Стачайте боковые швы, оставив место под молнию.',
        'Вшейте молнию, пришейте пояс с флизелином.',
        'Подогните низ, закрепите складки по низу потайным швом.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = pleatedSkirt(ctx, { length: p.length, pleats: p.pleats, depth: p.depth, hipEase: 4, waistEase: BELT_EASE, bandWidth: p.bandWidth });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'skirt-wrap', name: 'Юбка с запахом', category: 'skirts', audience: ['women'], level: 2,
    summary: 'Юбка с нахлёстом на пуговице или завязках, без молнии',
    measures: ['height', 'waist', 'hip', 'waistToHip'], hem: 3,
    params: [
      lengthParam(0.36, 35, 95),
      { id: 'overlap', label: 'Величина нахлёста', type: 'number', unit: 'см', min: 4, max: 20, step: 1, default: 8 },
      { id: 'hipEase', label: 'Свобода по бёдрам', type: 'number', unit: 'см', min: 0, max: 16, step: 1, default: 4 },
      { id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2, max: 8, step: 0.5, default: 3.5 },
    ],
    info: {
      fabrics: 'Костюмная ткань, шерсть, джинса, лён, плотный трикотаж.',
      notions: 'Пуговица или завязки, флизелин для пояса, нитки в тон. Молния не нужна.',
      steps: [
        'Стачайте боковые швы (полочки с половинками спинки), обметайте и разутюжьте.',
        'Обработайте передние края полочек швом вподгибку или обтачкой.',
        'Продублируйте пояс флизелином, пришейте его к верхнему срезу.',
        'Срежьте низ, подогните и подшейте потайным швом.',
        'Прорубите петлю и пришейте пуговицу (или пришейте завязки).',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const r = wrapSkirt(ctx, {
        length: p.length, overlap: p.overlap, hipEase: p.hipEase, waistEase: BELT_EASE,
        waistDrop: 0, bandWidth: p.bandWidth,
      });
      const notes = [...r.notes, `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(0)} см, по талии ${r.dims.Cw.toFixed(0)} см.`];
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes };
    },
  },
];
export default [...models, ...more];
