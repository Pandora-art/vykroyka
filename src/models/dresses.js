import { P } from '../core/geom.js';
// Платья. Основа — лиф (src/blocks/bodice.js) + рукав (src/blocks/sleeve.js).
import { bodiceBlock } from '../blocks/bodice.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { camisole } from '../blocks/camisole.js';
import { standCollar, placket } from '../blocks/mens.js';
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
  { value: 'boat', label: 'Лодочка' },
  { value: 'square', label: 'Квадратный' },
];
const FABRIC_KIND = { woven: 'woven', stretch: 'stretch', knit: 'knit' };

const neckDepth = (shape, neckHalf) =>
  shape === 'v' ? neckHalf + 12 : shape === 'square' ? neckHalf + 8 : shape === 'boat' ? neckHalf + 2 : neckHalf + 4;

const sleeveK = (v) => ({ short: 0.28, threequarter: 0.62, long: 1 }[v] || 1);

function buildDress(ctx, { kind, flare }) {
  const { m, p } = ctx;
  const fabric = FABRIC_KIND[p.fabric] || 'woven';
  const waistY = Math.max(30, m.backLength - 1);
  const belowWaist = Math.max(0, p.length - waistY);
  const block = bodiceBlock(ctx, {
    chestEase: chestEase(kind === 'tee' ? 'tee' : 'top', p.fit, fabric),
    waistEase: p.darts ? waistEase(p.fit, fabric) : 6,
    hipEase: hipEase('dress', p.fit, fabric),
    length: belowWaist,
    darts: p.darts,
    flare,
    neckFront: neckDepth(p.neck, m.neck / 6 + 0.5),
  });
  const pieces = [block.back, block.front];
  const matches = [...block.matches];
  const checks = [...block.checks];
  const notes = [];
  if (p.sleeve !== 'none') {
    const sl = setInSleeve(ctx, {
      armBack: block.m.armBack, armFront: block.m.armFront,
      upperArm: m.upperArm, wrist: m.wrist,
      length: m.armLength * sleeveK(p.sleeve), fabricKind: fabric,
    });
    pieces.push(sl.pc);
    matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму (посадка)' });
    checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
    notes.push(`Высота оката ${sl.capH.toFixed(1)} см.`);
  }
  checks.push({ name: 'Длина изделия от плеча', got: waistY + belowWaist, want: p.length, tol: 1.5 });
  return { pieces, matches, checks, notes };
}

const params = (o) => [
  { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: o.min, max: o.max, step: 1, default: o.def, help: 'От высшей точки плеча вниз до низа. Для платья до колена — примерно «рост / 2 + 8».' },
  { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: o.fit || 'semi' },
  { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: o.fabric || 'woven' },
  { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: o.sleeve || 'none' },
  { id: 'neck', label: 'Горловина', type: 'select', options: NECK, default: o.neck || 'round' },
  { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: o.darts !== false },
];

const models = [
  {
    id: 'dress-sheath', name: 'Платье-футляр', category: 'dresses', audience: ['women'], level: 2,
    summary: 'Классическое платье по фигуре с вытачками, длиной до колена',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 4,
    params: params({ min: 85, max: 125, def: (m) => Math.round(m.height * 0.62), fit: 'fitted', sleeve: 'none' }),
    info: {
      fabrics: 'Костюмная ткань, плотный трикотаж, шерсть с эластаном, габардин, жаккард.',
      notions: 'Потайная молния 50–60 см (в средний шов спинки), клеевой флизелин для обтачки горловины, нитки в тон.',
      steps: [
        'Стачайте вытачки на переде и спинке, заутюжьте к центру.',
        'Стачайте плечевые швы, обработайте горловину обтачкой.',
        'Втачайте молнию в средний шов спинки.',
        'Стачайте боковые швы, обметайте, разутюжьте.',
        'Подогните низ на 4 см, подшейте потайным швом, отутюжьте.',
      ],
    },
    build: (ctx) => buildDress(ctx, { kind: 'top', flare: 0 }),
  },
  {
    id: 'dress-aline', name: 'Платье-трапеция', category: 'dresses', audience: ['women'], level: 1,
    summary: 'Платье, расширяющееся от груди к низу — без вытачек, свободное',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 3,
    params: params({ min: 80, max: 125, def: (m) => Math.round(m.height * 0.62), fit: 'loose', sleeve: 'short', darts: false }),
    info: {
      fabrics: 'Хлопок, лён, вискоза, штапель, лёгкая шерсть, плотный трикотаж.',
      notions: 'Нитки в тон, обтачка горловины с флизелином. Молния не нужна — платье надевается через голову.',
      steps: [
        'Стачайте плечевые швы, обработайте горловину обтачкой.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов одной строчкой.',
        'Подогните низ и низ рукавов.',
      ],
    },
    build: (ctx) => buildDress(ctx, { kind: 'top', flare: Math.round(ctx.m.hip * 0.16) }),
  },
  {
    id: 'dress-tshirt', name: 'Платье-футболка', category: 'dresses', audience: ['women'], level: 1,
    summary: 'Трикотажное платье прямого кроя с коротким или длинным рукавом',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 2,
    params: params({ min: 80, max: 120, def: (m) => Math.round(m.height * 0.58), fit: 'semi', sleeve: 'short', fabric: 'knit', darts: false }),
    info: {
      fabrics: 'Трикотаж средней плотности (джерси, интерлок) с растяжимостью от 30 %.',
      notions: 'Нитки в тон, бейка из трикотажа для горловины, оверлок или зигзаг.',
      steps: [
        'Стачайте плечевые швы.',
        'Обработайте горловину бейкой из трикотажа.',
        'Втачайте рукава, совмещая надсечки.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ изделия и рукавов двойной иглой.',
      ],
    },
    build: (ctx) => buildDress(ctx, { kind: 'tee', flare: Math.round(ctx.m.hip * 0.06) }),
  },
  {
    id: 'dress-sundress', name: 'Сарафан на бретелях', category: 'dresses', audience: ['women', 'girls'], level: 1,
    summary: 'Летний сарафан на тонких бретелях свободного силуэта',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'waistToHip'],
    hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 70, max: 130, step: 1, default: (m) => Math.round(m.height * 0.62) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'semi', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'strapWidth', label: 'Ширина бретели', type: 'number', unit: 'см', min: 0.8, max: 3, step: 0.2, default: 1.2 },
      { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Хлопок, лён, вискоза, штапель, лёгкие плательные ткани.',
      notions: 'Косая бейка для обработки верха и пройм, нитки в тон, при желании — регуляторы бретелей.',
      steps: [
        'Стачайте вытачки, заутюжьте к центру.',
        'Стачайте боковые швы, примерьте.',
        'Обработайте верхний край и проймы косой бейкой.',
        'Притачайте бретели к верхним точкам, отрегулируйте длину.',
        'Подогните низ на 3 см и подшейте потайным швом.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = camisole(ctx, {
        chestEase: chestEase('top', p.fit, p.fabric === 'knit' ? 'knit' : p.fabric),
        length: p.length,
        darts: p.darts,
        strapWidth: p.strapWidth,
        facing: false,
        straps: true,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'dress-shirt', name: 'Платье-рубашка', category: 'dresses', audience: ['women'], level: 2,
    summary: 'Платье-рубашка с планкой, стойкой и рукавом — носится с ремнём или без',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 75, max: 125, step: 1, default: (m) => Math.round(m.height * 0.6) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'loose', options: [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'threequarter', label: '3/4' }, { value: 'long', label: 'Длинный' }] },
      { id: 'collarHeight', label: 'Высота стойки', type: 'number', unit: 'см', min: 2.5, max: 5, step: 0.5, default: 3 },
      { id: 'belt', label: 'Пояс в комплекте', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Плотный хлопок, поплин, лён, вискоза, тенсел, джинса.',
      notions: 'Пуговицы 10–12 шт, клеевой флизелин для планки и стойки, нитки в тон.',
      steps: [
        'Продублируйте планку и стойку флизелином.',
        'Обработайте планку на переде, разметьте петли.',
        'Стачайте плечевые швы, втачайте стойку и рукава.',
        'Стачайте боковые швы и швы рукавов одной строчкой.',
        'Подогните низ и низ рукавов, пришейте пуговицы.',
        'Сшейте пояс-кушак или используйте готовый ремень.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = buildDress(ctx, { kind: 'top', flare: 2 });
      const block = { front: r.pieces.find((x) => x.id === 'front'), back: r.pieces.find((x) => x.id === 'back') };
      const pieces = [...r.pieces];
      const matches = [...r.matches];
      const checks = [...r.checks];
      // планка и стойка
      const pl = placket(ctx, { length: p.length - 14, width: 7 });
      pieces.push(pl);
      const neckLen = block.front.edgeLen('neck') * 2 + block.back.edgeLen('neck') * 2;
      const col = standCollar(ctx, { neckLen, height: p.collarHeight, frontGap: 2.5 });
      pieces.push(col);
      matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar.neckline', ease: -5, tol: 2.5, label: 'Стойка ↔ горловина' });
      if (p.belt) {
        const beltLen = m.waist + 75;
        const belt = ctx.rect({ id: 'belt', name: 'Пояс-кушак', qty: 1, schematic: true }, beltLen, 5);
        belt.grain(P(8, 2.5), P(beltLen - 8, 2.5));
        pieces.push(belt);
      }
      return { pieces, matches, checks, notes: r.notes };
    },
  },
  {
    id: 'dress-midi', name: 'Платье миди с рукавом', category: 'dresses', audience: ['women'], level: 2,
    summary: 'Полуприлегающее платье до середины икры с рукавом — универсальная базовая модель',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 4,
    params: params({ min: 85, max: 130, def: (m) => Math.round(m.height * 0.68), fit: 'semi', sleeve: 'long' }),
    info: {
      fabrics: 'Вискоза, штапель, лён, костюмная ткань, тонкая шерсть, плотный трикотаж.',
      notions: 'Потайная молния 50–60 см в среднем шве спинки, флизелин для обтачки горловины, нитки в тон.',
      steps: [
        'Стачайте вытачки на переде и спинке, заутюжьте к центру.',
        'Стачайте плечевые швы, обработайте горловину обтачкой.',
        'Втачайте рукава, совмещая надсечки (перед — 1, спинка — 2).',
        'Стачайте боковые швы и швы рукавов одной строчкой.',
        'Вшейте потайную молнию в средний шов спинки.',
        'Подогните низ и низ рукавов, отутюжьте.',
      ],
    },
    build: (ctx) => buildDress(ctx, { kind: 'top', flare: 3 }),
  },
];

export default models;
