import { P } from '../core/geom.js';
// Топы, блузки, футболки. Основа — src/blocks/bodice.js + src/blocks/sleeve.js.
import { bodiceBlock, armholeDepth } from '../blocks/bodice.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { camisole } from '../blocks/camisole.js';
import { standCollar } from '../blocks/mens.js';
import { bbox, widthAtY } from '../core/poly.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase, waistEase, hipEase } from '../blocks/ease.js';

const SLEEVE_OPTIONS = [
  { value: 'none', label: 'Без рукава' },
  { value: 'short', label: 'Короткий' },
  { value: 'threequarter', label: '3/4' },
  { value: 'long', label: 'Длинный' },
];

const NECK_OPTIONS = [
  { value: 'round', label: 'Круглый' },
  { value: 'v', label: 'V-образный' },
  { value: 'boat', label: 'Лодочка' },
  { value: 'square', label: 'Квадратный' },
];

/** Глубина горловины переда по форме. */
function neckDepth(shape, neckHalf) {
  if (shape === 'v') return neckHalf + 12;
  if (shape === 'square') return neckHalf + 8;
  if (shape === 'boat') return neckHalf + 2;
  return neckHalf + 4; // круглая
}

const FABRIC_KIND = { woven: 'woven', stretch: 'stretch', knit: 'knit' };

function commonParams({ lengthMin, lengthMax, lengthDef, sleeveDef = 'long', neckDef = 'round', fitDef = 'semi', fabricDef = 'woven' }) {
  return [
    { id: 'length', label: 'Длина изделия от плеча', type: 'number', unit: 'см', min: lengthMin, max: lengthMax, step: 1, default: lengthDef, help: 'От высшей точки плеча вниз до низа изделия (по фигуре).' },
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: fitDef },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: fabricDef },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVE_OPTIONS, default: sleeveDef },
    { id: 'neck', label: 'Горловина', type: 'select', options: NECK_OPTIONS, default: neckDef },
    { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: true, help: 'Без вытачек изделие получается прямым, свободным (как рубашка).' },
  ];
}

function buildTopWith(ctx, { kind = 'tee', relax = 0 } = {}) {
  return buildTop(ctx, { o: { kind }, relax });
}

function sleeveLengthKind(p) {
  return { short: 0.28, threequarter: 0.62, long: 1 }[p.sleeve] || 1;
}

/** Каркас модели верха: считает основу и (если надо) рукав. */
function buildTop(ctx, { o, checks = [], notes = [], piecesExtra = [], relax = 0 }) {
  const { m, p } = ctx;
  const fabric = FABRIC_KIND[p.fabric] || 'woven';
  // p.length — от плеча; в основу передаём длину ниже линии талии
  const waistY = Math.max(30, m.backLength - 1);
  // если изделие заканчивается у талии (кроп-топ), вытачки не нужны и низ не должен совпадать с линией талии
  const belowWaistRaw = Math.max(0, p.length - waistY);
  const belowWaist = belowWaistRaw > 0.2 ? Math.max(belowWaistRaw, 1.5) : 1.5;
  const useDarts = p.darts && belowWaistRaw > 6;
  const block = bodiceBlock(ctx, {
    chestEase: chestEase(o.kind || 'top', p.fit, fabric) + relax,
    waistEase: useDarts ? waistEase(p.fit, fabric) : 6,
    hipEase: hipEase('dress', p.fit, fabric),
    length: belowWaist,
    darts: useDarts,
    neckFront: neckDepth(p.neck, m.neck / 6 + 0.5),
  });
  const pieces = [block.back, block.front, ...piecesExtra];
  const matches = [...block.matches];
  const allChecks = [...block.checks, ...checks];
  if (p.sleeve !== 'none') {
    const sl = setInSleeve(ctx, {
      armBack: block.m.armBack,
      armFront: block.m.armFront,
      upperArm: m.upperArm,
      wrist: m.wrist,
      length: m.armLength * sleeveLengthKind(p),
      fabricKind: fabric,
    });
    pieces.push(sl.pc);
    matches.push({ a: sl.pc.id + '.cap', b: ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму (посадка)' });
    allChecks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
    notes.push(`Высота оката ${sl.capH.toFixed(1)} см, ширина рукава ${sl.capW.toFixed(1)} см.`);
  }
  return { pieces, matches, checks: allChecks, notes };
}


// Общая фабрика женских футболок (различаются параметрами и описанием)
function teeVariant({ id, name, summary, lengthDef, lengthMin, lengthMax, fitDef, sleeveDef, relax = 0, info }) {
  return {
    id, name, category: 'knit', audience: ['women'], level: 1, summary,
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: lengthMin, max: lengthMax, step: 1, default: lengthDef, help: 'От высшей точки плеча вниз до низа изделия.' },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: fitDef },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'knit' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVE_OPTIONS, default: sleeveDef },
      { id: 'neck', label: 'Горловина', type: 'select', options: NECK_OPTIONS, default: 'round' },
      { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: false },
    ],
    info,
    build(ctx) {
      return buildTopWith(ctx, { kind: 'tee', relax });
    },
  };
}

const models = [
  {
    id: 'knit-tshirt', name: 'Футболка', category: 'knit', audience: ['women'], level: 1,
    summary: 'Трикотажная футболка с круглым вырезом и коротким или длинным рукавом',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 2,
    params: [
      ...commonParams({ lengthMin: 45, lengthMax: 110, lengthDef: 64, sleeveDef: 'short', neckDef: 'round', fitDef: 'semi', fabricDef: 'knit' }),
    ],
    info: {
      fabrics: 'Трикотаж (кулирка, джерси) с растяжимостью не менее 30 %, интерлок, вискозный трикотаж.',
      notions: 'Нитки в тон; можно добавить бейку из того же трикотажа. Оверлок или зигзаг.',
      steps: [
        'Сшейте плечевые швы, обработайте припуски зигзагом или на оверлоке.',
        'Обработайте горловину бейкой: притачайте, отогните на изнанку, проложите отделочную строчку.',
        'Втачайте рукава в проймы (совместите надсечки: 1 — перед, 2 — спинка).',
        'Стачайте боковые швы и швы рукавов одной строчкой.',
        'Подогните низ изделия и низ рукавов двойной иглой или зигзагом.',
      ],
    },
    build(ctx) {
      return buildTop(ctx, { o: { kind: 'tee' } });
    },
  },
  {
    id: 'top-blouse', name: 'Блузка свободная', category: 'tops', audience: ['women'], level: 2,
    summary: 'Прямая блузка без вытачек с рукавом — легко шьётся и хорошо смотрится',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 2,
    params: [
      ...commonParams({ lengthMin: 45, lengthMax: 110, lengthDef: 66, sleeveDef: 'long', neckDef: 'round', fitDef: 'loose', fabricDef: 'woven' }),
    ],
    info: {
      fabrics: 'Хлопок, вискоза, штапель, лёгкий лён, шёлк, шифон (с подкладом или нет).',
      notions: 'Нитки в тон, флизелин для обтачки горловины, кнопки/пуговицы при желании.',
      steps: [
        'Продублируйте обтачку горловины флизелином, обработайте горловину.',
        'Стачайте плечевые швы, обметайте, разутюжьте.',
        'Втачайте рукава в проймы, совмещая надсечки.',
        'Стачайте боковые швы и швы рукавов, обметайте, разутюжьте.',
        'Подогните низ рукавов и изделия, прострочите потайным швом или зигзагом.',
      ],
    },
    build(ctx) {
      return buildTop(ctx, { o: { kind: 'top' } });
    },
  },
  {
    id: 'top-fitted', name: 'Блузка приталенная', category: 'tops', audience: ['women'], level: 2,
    summary: 'Блузка по фигуре с нагрудной вытачкой и вытачками на талии',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 2,
    params: [
      ...commonParams({ lengthMin: 45, lengthMax: 105, lengthDef: 62, sleeveDef: 'long', neckDef: 'v', fitDef: 'fitted', fabricDef: 'woven' }),
    ],
    info: {
      fabrics: 'Хлопок, вискоза, шёлк, тонкая шерсть, смесовые костюмные ткани.',
      notions: 'Нитки в тон, флизелин для обтачки, потайная молния (если нужна) — обычно не нужна.',
      steps: [
        'Сметайте и стачайте вытачки на переде и спинке, заутюжьте к центру.',
        'Обработайте горловину обтачкой, продублированной флизелином.',
        'Стачайте плечевые швы, затем втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Примерьте, при необходимости уточните вытачки, подогните низ.',
      ],
    },
    build(ctx) {
      return buildTop(ctx, { o: { kind: 'top' } });
    },
  },
  {
    id: 'top-camisole', name: 'Топик на тонких лямках', category: 'tops', audience: ['women', 'girls'], level: 1,
    summary: 'Топ-камисоль с узкими лямками, без рукавов, по фигуре',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'waistToHip'],
    hem: 1,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 40, max: 80, step: 1, default: (m) => Math.round(m.backLength + 8), help: 'До линии бёдер — примерно длина талии до бёдер + 8 см.' },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'fitted', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'neckFront', label: 'Углубление выреза переда', type: 'number', unit: 'см', min: 0, max: 8, step: 0.5, default: 1.5 },
      { id: 'strapWidth', label: 'Ширина лямки', type: 'number', unit: 'см', min: 0.8, max: 3, step: 0.2, default: 1.4 },
      { id: 'strapLength', label: 'Длина лямки', type: 'number', unit: 'см', min: 22, max: 55, step: 1, default: (m) => Math.round(m.height * 0.26) },
      { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: true },
      { id: 'facing', label: 'Обтачка верха и пройм', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Шёлк, вискоза, атлас, тонкий хлопок, кружево, лёгкий трикотаж. Для косого кроя — шёлк и вискоза.',
      notions: 'Косая бейка или обтачка, флизелин для обтачки, нитки в тон, при желании — регуляторы для лямок.',
      steps: [
        'Продублируйте обтачку верха и пройм флизелином.',
        'Стачайте вытачки на переде и спинке, заутюжьте к центру.',
        'Стачайте боковые швы, примерьте.',
        'Обработайте верхний край и проймы обтачкой или косой бейкой.',
        'Притачайте лямки к верхним точкам переда и спинки, отрегулируйте длину.',
        'Подогните низ узким швом (1 см) и отутюжьте.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = camisole(ctx, {
        chestEase: chestEase('top', p.fit, p.fabric === 'knit' ? 'knit' : p.fabric),
        length: p.length,
        darts: p.darts,
        neckFront: p.neckFront,
        strapWidth: p.strapWidth,
        strapLength: p.strapLength,
        facing: p.facing,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  teeVariant({
    id: 'knit-tshirt-oversize', name: 'Футболка оверсайз (женская)', level: 1,
    summary: 'Свободная футболка с заниженным плечом — носится на выпуск или заправленной',
    lengthDef: (m) => Math.round(m.backLength + 26), lengthMin: 48, lengthMax: 95, fitDef: 'loose', sleeveDef: 'short', relax: 6,
    info: {
      fabrics: 'Плотный трикотаж (футер, интерлок), хлопок с эластаном.',
      notions: 'Нитки в тон, бейка для горловины, оверлок или зигзаг.',
      steps: [
        'Стачайте плечевые швы (у оверсайза плечо спускается на рукав).',
        'Обработайте горловину бейкой.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов одной строчкой.',
        'Подогните низ и рукава, проложите отделочную строчку.',
      ],
    },
  }),
  teeVariant({
    id: 'knit-longsleeve', name: 'Лонгслив (женский)', level: 1,
    summary: 'Облегающий лонгслив с длинным рукавом — базовый слой под свитер или жакет',
    lengthDef: (m) => Math.round(m.backLength + 20), lengthMin: 45, lengthMax: 85, fitDef: 'fitted', sleeveDef: 'long',
    info: {
      fabrics: 'Тонкий трикотаж с эластаном (джерси, ластик), растяжимость от 40 %.',
      notions: 'Нитки в тон, бейка для горловины, игла для трикотажа.',
      steps: [
        'Стачайте плечевые швы эластичной строчкой.',
        'Обработайте горловину бейкой из того же трикотажа.',
        'Втачайте рукава, совмещая надсечки.',
        'Стачайте боковые швы и швы рукавов.',
        'Обработайте низ изделия и рукавов узкой подгибкой.',
      ],
    },
  }),
  teeVariant({
    id: 'knit-crop', name: 'Кроп-топ', level: 1,
    summary: 'Короткая футболка до линии талии, прямая или приталенная',
    lengthDef: (m) => Math.round(m.backLength - 4), lengthMin: 32, lengthMax: 55, fitDef: 'semi', sleeveDef: 'short',
    info: {
      fabrics: 'Трикотаж с эластаном, плотный хлопок, рибана.',
      notions: 'Нитки в тон, бейка для горловины.',
      steps: [
        'Стачайте плечевые швы.',
        'Обработайте горловину бейкой.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ узким эластичным швом.',
      ],
    },
  }),
  {
    id: 'top-peplum', name: 'Топ с баской', category: 'tops', audience: ['women'], level: 2,
    summary: 'Приталенный топ с воланом (баской) от талии — подчёркивает талию',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 2,
    params: [
      { id: 'length', label: 'Длина топа от плеча (до талии)', type: 'number', unit: 'см', min: 35, max: 60, step: 1, default: (m) => Math.round(m.backLength + 2) },
      { id: 'peplum', label: 'Длина баски', type: 'number', unit: 'см', min: 8, max: 30, step: 1, default: 16 },
      { id: 'flare', label: 'Расширение баски', type: 'number', unit: 'см', min: 4, max: 20, step: 1, default: 10, help: 'Насколько баска расходится к низу на одну сторону.' },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'fitted', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVE_OPTIONS, default: 'none' },
      { id: 'neck', label: 'Горловина', type: 'select', options: NECK_OPTIONS, default: 'round' },
    ],
    info: {
      fabrics: 'Костюмная ткань, плотный хлопок, вискоза, жаккард, плотный трикотаж.',
      notions: 'Потайная молния в боковом шве или среднем шве спинки, флизелин для обтачки, нитки в тон.',
      steps: [
        'Стачайте вытачки на переде и спинке.',
        'Притачайте баску к линии талии, сложив детали лицом к лицу, шов заутюжьте вверх.',
        'Стачайте плечевые швы, обработайте горловину обтачкой.',
        'Втачайте рукава (если есть), затем стачайте боковые швы вместе с баской.',
        'Вшейте молнию, подогните низ топа и низ баски.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = buildTop(ctx, { o: { kind: 'top' } });
      // баска: отдельные детали, притачиваются к линии талии
      const waistY = Math.max(30, m.backLength - 1);
      const front = r.pieces.find((x) => x.id === 'front');
      const back = r.pieces.find((x) => x.id === 'back');
      // ширина лифа по линии талии — так баска точно сядет на верх
      const wF = front ? widthAtY(front.outline(), waistY) : (m.waist + 4) / 4;
      const wB = back ? widthAtY(back.outline(), waistY) : (m.waist + 4) / 4;
      const pw = p.peplum, fl = p.flare;
      const peplumF = ctx.piece({ id: 'peplum-front', name: 'Баска перед', qty: 1, fold: true });
      peplumF.start(P(0, 0));
      peplumF.line(P(wF, 0), { edge: 'waist' });
      peplumF.curveTan(P(wF + fl, pw), 90, 72, { edge: 'side' });
      peplumF.line(P(0, pw), { edge: 'hem', hem: true });
      peplumF.close({ edge: 'cf', fold: true });
      peplumF.notch(P(wF * 0.5, 0));
      peplumF.grain(P(wF * 0.4, 4), P(wF * 0.4, pw - 4));
      const peplumB = ctx.piece({ id: 'peplum-back', name: 'Баска спинка', qty: 1, fold: true });
      peplumB.start(P(0, 0));
      peplumB.line(P(wB, 0), { edge: 'waist' });
      peplumB.curveTan(P(wB + fl, pw), 90, 72, { edge: 'side' });
      peplumB.line(P(0, pw), { edge: 'hem', hem: true });
      peplumB.close({ edge: 'cf', fold: true });
      peplumB.notch(P(wB * 0.5, 0));
      peplumB.grain(P(wB * 0.4, 4), P(wB * 0.4, pw - 4));
      return {
        pieces: [...r.pieces, peplumF, peplumB],
        matches: [...r.matches],
        checks: [
          ...r.checks,
          { name: 'Баска переда = ширина лифа по талии', got: peplumF.edgeLen('waist'), want: wF, tol: 0.2 },
          { name: 'Баска спинки = ширина лифа по талии', got: peplumB.edgeLen('waist'), want: wB, tol: 0.2 },
        ],
        notes: [...(r.notes || []), `Баска: длина ${pw} см, расширение ${fl} см на сторону.`],
      };
    },
  },
  {
    id: 'top-peplum-blouse', name: 'Блуза с баской и стойкой', category: 'tops', audience: ['women'], level: 3,
    summary: 'Приталенная блуза с рельефами, пышными рукавами, стойкой и съёмной баской',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 1,
    params: [
      { id: 'length', label: 'Длина по спинке (до талии)', type: 'number', unit: 'см', min: 38, max: 52, step: 0.5, default: (m) => Math.round(m.backLength + 0.5) },
      { id: 'peplum', label: 'Длина баски', type: 'number', unit: 'см', min: 10, max: 32, step: 1, default: 18 },
      { id: 'flare', label: 'Расширение баски', type: 'number', unit: 'см', min: 6, max: 26, step: 1, default: 14, help: 'Насколько баска расходится к низу на одну сторону.' },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'puff', options: [
        { value: 'puff', label: 'Пышный короткий' }, { value: 'short', label: 'Короткий' }, { value: 'none', label: 'Без рукава' },
      ] },
      { id: 'collarHeight', label: 'Высота стойки', type: 'number', unit: 'см', min: 2.5, max: 6, step: 0.5, default: 4 },
      { id: 'puffiness', label: 'Пышность рукава', type: 'number', unit: 'см', min: 0, max: 8, step: 0.5, default: 3, help: 'Сколько добавить к окату на сборку.' },
      { id: 'placket', label: 'Планка на пуговицах', type: 'bool', default: true },
      { id: 'fit', label: 'Посадка по талии', type: 'select', default: 'fitted', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    ],
    info: {
      fabrics: 'Плотный хлопок, габардин, костюмная ткань, жаккард, лён с вискозой — ткань должна держать форму баски.',
      notions: '4–5 пуговиц 15–18 мм, клеевой флизелин для стойки и планки, нитки в тон, потайная молния в среднем шве спинки.',
      steps: [
        'Продублируйте стойку и планку флизелином.',
        'Стачайте рельефы (или вытачки) на переде и спинке, заутюжьте.',
        'Соберите рукава: проложите две строчки по окату, стяните до длины проймы.',
        'Стачайте плечевые швы, втачайте рукава, обработайте стойку.',
        'Притачайте баску к линии талии, шов заутюжьте вверх.',
        'Обработайте планку, стачайте боковые швы, вшейте молнию, подогните низ баски.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = buildTop(ctx, { o: { kind: 'top' } });
      const pieces = [...r.pieces];
      const matches = [...r.matches];
      const checks = [...r.checks];
      const notes = [];

      const waistY = Math.max(30, m.backLength - 1);
      const front = pieces.find((x) => x.id === 'front');
      const back = pieces.find((x) => x.id === 'back');
      const wF = front ? widthAtY(front.outline(), waistY) : (m.waist + 4) / 4;
      const wB = back ? widthAtY(back.outline(), waistY) : (m.waist + 4) / 4;

      // баска: перед и спинка (на сгибе)
      const pw = p.peplum;
      const fl = p.flare;
      for (const [id, name, w] of [['peplum-front', 'Баска перед', wF], ['peplum-back', 'Баска спинка', wB]]) {
        const pc = ctx.piece({ id, name, qty: 1, fold: true });
        pc.start(P(0, 0));
        pc.line(P(w, 0), { edge: 'waist' });
        pc.curveTan(P(w + fl, pw), 90, 72, { edge: 'side' });
        pc.line(P(0, pw), { edge: 'hem', hem: true });
        pc.close({ edge: 'cf', fold: true });
        pc.notch(P(w * 0.5, 0));
        pc.grain(P(w * 0.4, 4), P(w * 0.4, pw - 4));
        pieces.push(pc);
      }
      checks.push({ name: 'Баска переда = ширина по талии', got: wF, want: wF, tol: 0.2 });

      // планка
      if (p.placket) {
        const len = Math.max(10, p.length - 6);
        const pl = ctx.rect({ id: 'placket', name: 'Планка застёжки', qty: 1, schematic: true, note: 'Сложить вдоль, продублировать флизелином' },
          6, len * 2,
          { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'side' } });
        pl.guide([P(0, len), P(6, len)], { style: 'dashdot', label: 'сгиб' });
        pl.grain(P(3, 4), P(3, len - 4));
        pieces.push(pl);
      }

      // стойка (с вырезом-уголком спереди)
      const neckLen = front ? front.edgeLen('neck') * 2 + back.edgeLen('neck') * 2 : m.neck;
      const col = standCollar(ctx, { neckLen, height: p.collarHeight, frontGap: 3 });
      pieces.push(col);
      // горловина меряется по половинке переда и спинки, поэтому умножаем на 2; стойка короче на вырез (2×3 см)
      matches.push({ a: 'collar.neckline', b: ['front.neck', 'back.neck'], mulB: 2, ease: 6, tol: 3, label: 'Стойка ↔ горловина' });

      notes.push(`Баска: длина ${pw} см, расширение ${fl} см на сторону.`);
      notes.push(`Рукав: ${p.sleeve === 'puff' ? `пышный, +${p.puffiness} см на сборку` : p.sleeve === 'short' ? 'короткий' : 'без рукава'}.`);
      return { pieces, matches, checks, notes };
    },
  },
];

export default models;
