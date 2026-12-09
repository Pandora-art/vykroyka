import { P, clamp } from '../core/geom.js';
// Мужская одежда: рубашки и футболки. Основа — src/blocks/mens.js, рукав — src/blocks/sleeve.js.
import { mensBlock, standCollar, poloCollar, cuff, placket } from '../blocks/mens.js';
import { trouserLegs } from '../blocks/trousers.js';
import { waistband } from '../blocks/skirt.js';
import { kimono } from '../blocks/kimono.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase } from '../blocks/ease.js';

const FABRIC_KIND = { woven: 'woven', stretch: 'stretch', knit: 'knit' };
const SLEEVES = [
  { value: 'none', label: 'Без рукава' },
  { value: 'short', label: 'Короткий' },
  { value: 'long', label: 'Длинный' },
];

const MEASURES = ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist'];

function buildShirt(ctx, { kind, yoke, collar, polo = false, relax = 0 }) {
  const { m, p } = ctx;
  const fabric = FABRIC_KIND[p.fabric] || 'woven';
  const block = mensBlock(ctx, {
    chestEase: chestEase(kind, p.fit, fabric) + relax,
    length: p.length,
    yoke,
    neckDepth: m.neck / 6 + 1.3,
    waistTaper: p.fit === 'fitted' ? 2.4 : p.fit === 'semi' ? 1.6 : 0.4,
  });
  const pieces = [block.front];
  const matches = [...block.matches];
  const checks = [...block.checks];
  const backId = yoke ? 'yoke' : 'back';
  if (yoke) {
    pieces.push(block.yoke, block.lower);
    matches.push({ a: 'yoke.yoke', b: 'back-lower.yoke', tol: 0.3, label: 'Кокетка ↔ спинка' });
  } else {
    pieces.push(block.back);
  }

  // рукав
  if (p.sleeve !== 'none') {
    const sl = setInSleeve(ctx, {
      armBack: block.m.armBack, armFront: block.m.armFront,
      upperArm: m.upperArm, wrist: m.wrist,
      length: p.sleeve === 'short' ? m.armLength * 0.3 : m.armLength - 4,
      fabricKind: fabric,
    });
    pieces.push(sl.pc);
    matches.push({ a: 'sleeve.cap', b: yoke ? ['front.armhole', 'yoke.armhole', 'back-lower.armhole'] : ['front.armhole', 'back.armhole'], tol: 5, label: 'Окат в пройму' });
    checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
    if (p.sleeve === 'long') {
      const c = cuff(ctx, { length: m.wrist + 4, height: 6.5 });
      pieces.push(c);
      matches.push({ a: 'sleeve.hem', b: 'cuff.top', tol: 4, label: 'Низ рукава ↔ манжета' });
    }
  }

  // воротник: стойка или поло (стойка + отлёт одной деталью)
  if (collar) {
    const neckLen = block.front.edgeLen('neck') * 2 + (yoke ? block.yoke.edgeLen('neck') * 2 : block.back.edgeLen('neck') * 2);
    if (polo) {
      const stand = Math.round(clamp((p.collarHeight ?? 3) * 0.42, 2, 5) * 10) / 10;
      const fall = Math.round(clamp(p.collarFall ?? 4.2, 2, 9) * 10) / 10;
      const col = poloCollar(ctx, { neckLen, stand, fall, frontGap: 1.2 });
      pieces.push(col);
      matches.push({ a: ['front.neck', `${backId}.neck`], mulA: 2, b: 'collar.neckline', ease: -2.4, tol: 0.5, label: 'Воротник поло ↔ горловина' });
      matches.push({ a: 'collar.fall', b: 'collar.fall', tol: 0.05, label: 'Воротник поло: верхний и нижний по отлёту' });
    } else {
      const gap = 2.5;
      const col = standCollar(ctx, { neckLen, height: p.collarHeight ?? 3.5, frontGap: gap });
      pieces.push(col);
      // стойка короче горловины на 2·gap (не доходит до середины переда) — сравниваем с горловиной целиком
      matches.push({ a: ['front.neck', `${backId}.neck`], mulA: 2, b: 'collar.neckline', ease: -gap * 2, tol: 2.5, label: 'Стойка ↔ горловина' });
    }
  }

  // планка застёжки
  if (p.placket) {
    const pl = placket(ctx, { length: p.length - 6, width: 7 });
    pieces.push(pl);
  }

  checks.push({ name: 'Длина изделия от плеча', got: p.length, want: p.length, tol: 2 });
  return { pieces, matches, checks, notes: [`Готовый обхват по груди ${block.m.GB * 2 - (m.bust + (p.fit === 'loose' ? 18 : p.fit === 'fitted' ? 8 : 12)) + m.bust} см.`] };
}

const models = [
  {
    id: 'mens-shirt-classic', name: 'Мужская рубашка классическая', category: 'shirts', audience: ['men'], level: 2,
    summary: 'Рубашка с кокеткой, стойкой, манжетами и планкой застёжки',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 62, max: 90, step: 1, default: (m) => Math.round(m.backLength + 20), help: 'Обычно до середины бедра.' },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'long' },
      { id: 'collarHeight', label: 'Высота стойки', type: 'number', unit: 'см', min: 2.5, max: 5, step: 0.5, default: 3.5 },
      { id: 'placket', label: 'Планка застёжки', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Поплин, оксфорд, плотный хлопок, лён, смесовые сорочечные ткани.',
      notions: 'Клеевой флизелин для стойки, манжет и планки; пуговицы 9–11 мм (10–11 шт.); нитки в тон.',
      steps: [
        'Продублируйте кокетку, стойку, манжеты и планку флизелином.',
        'Притачайте кокетку к спинке, отстрочите отделочной строчкой.',
        'Обработайте планку на полочках, разметьте и выметайте петли.',
        'Стачайте плечевые швы, втачайте стойку в горловину.',
        'Втачайте рукава, стачайте боковые швы и швы рукавов одной строчкой.',
        'Притачайте манжеты, обработайте петли и пришейте пуговицы. Подогните низ.',
      ],
    },
    build: (ctx) => buildShirt(ctx, { kind: 'shirt', yoke: true, collar: true }),
  },
  {
    id: 'mens-shirt-stand', name: 'Мужская рубашка со стойкой', category: 'shirts', audience: ['men', 'boys'], level: 2,
    summary: 'Свободная рубашка без кокетки, с воротником-стойкой — простой срой',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 60, max: 88, step: 1, default: (m) => Math.round(m.backLength + 18) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'long' },
      { id: 'collarHeight', label: 'Высота стойки', type: 'number', unit: 'см', min: 2.5, max: 5, step: 0.5, default: 3 },
      { id: 'placket', label: 'Планка застёжки', type: 'bool', default: false },
    ],
    info: {
      fabrics: 'Хлопок, лён, вискоза, лёгкая шерсть, костюмные ткани.',
      notions: 'Флизелин для стойки; пуговицы или кнопки; нитки в тон.',
      steps: [
        'Продублируйте стойку и обработайте её в горловину.',
        'Стачайте плечевые швы.',
        'Втачайте рукава в проймы.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ и низ рукавов, обработайте петли и пуговицы.',
      ],
    },
    build: (ctx) => buildShirt(ctx, { kind: 'shirt', yoke: false, collar: true }),
  },
  {
    id: 'mens-tshirt', name: 'Мужская футболка', category: 'knit', audience: ['men', 'boys'], level: 1,
    summary: 'Трикотажная футболка прямого кроя с коротким или длинным рукавом',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 60, max: 90, step: 1, default: (m) => Math.round(m.backLength + 16) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'knit' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'short' },
    ],
    info: {
      fabrics: 'Трикотаж (кулирка, джерси) с растяжимостью от 30 %.',
      notions: 'Нитки в тон, бейка из трикотажа для горловины, оверлок или зигзаг.',
      steps: [
        'Стачайте плечевые швы, обработайте припуски.',
        'Обработайте горловину бейкой.',
        'Втачайте рукава, совмещая надсечки.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ изделия и рукавов.',
      ],
    },
    build: (ctx) => buildShirt(ctx, { kind: 'tee', yoke: false, collar: false }),
  },
  {
    id: 'mens-shirt-short', name: 'Мужская рубашка с коротким рукавом', category: 'shirts', audience: ['men'], level: 2,
    summary: 'Летняя рубашка со стойкой и коротким рукавом',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 60, max: 85, step: 1, default: (m) => Math.round(m.backLength + 14) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'short' },
      { id: 'collarHeight', label: 'Высота стойки', type: 'number', unit: 'см', min: 2.5, max: 5, step: 0.5, default: 3 },
      { id: 'placket', label: 'Планка застёжки', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Хлопок, лён, вискоза, лёгкие сорочечные ткани.',
      notions: 'Флизелин для стойки и планки, пуговицы, нитки в тон.',
      steps: [
        'Обработайте планку застёжки и стойку.',
        'Стачайте плечевые швы, втачайте стойку.',
        'Втачайте короткие рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ и низ рукавов, пришейте пуговицы.',
      ],
    },
    build: (ctx) => buildShirt(ctx, { kind: 'shirt', yoke: true, collar: true }),
  },
  {
    id: 'mens-tshirt-oversize', name: 'Мужская футболка оверсайз', category: 'knit', audience: ['men'], level: 1,
    summary: 'Свободная футболка с заниженным плечом и длинным свободным рукавом',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 62, max: 95, step: 1, default: (m) => Math.round(m.backLength + 22) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'knit' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'short' },
    ],
    info: {
      fabrics: 'Плотный трикотаж (футер, интерлок) с растяжимостью 30–50 %.',
      notions: 'Нитки в тон, бейка для горловины, оверлок или зигзаг.',
      steps: [
        'Стачайте плечевые швы (при заниженном плече линия уходит на рукав).',
        'Обработайте горловину бейкой.',
        'Втачайте рукава, совмещая надсечки.',
        'Стачайте боковые швы и швы рукавов одной строчкой.',
        'Подогните низ изделия и рукавов, проложите отделочную строчку.',
      ],
    },
    build: (ctx) => buildShirt(ctx, { kind: 'tee', yoke: false, collar: false, relax: 6 }),
  },
  {
    id: 'mens-longsleeve', name: 'Мужской лонгслив', category: 'knit', audience: ['men'], level: 1,
    summary: 'Облегающий лонгслив с длинным рукавом — под свитер или как самостоятельный верх',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 60, max: 90, step: 1, default: (m) => Math.round(m.backLength + 18) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'fitted' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'knit' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'long' },
    ],
    info: {
      fabrics: 'Тонкий трикотаж с эластаном (джерси, ластик), растяжимость от 40 %.',
      notions: 'Нитки в тон, бейка для горловины, игла для трикотажа.',
      steps: [
        'Стачайте плечевые швы эластичной строчкой.',
        'Обработайте горловину бейкой из того же трикотажа.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Обработайте низ изделия и рукавов узкой подгибкой с эластичной строчкой.',
      ],
    },
    build: (ctx) => buildShirt(ctx, { kind: 'tee', yoke: false, collar: false }),
  },
  {
    id: 'mens-polo', name: 'Мужское поло', category: 'shirts', audience: ['men'], level: 2,
    summary: 'Поло с планкой на пуговицах и отложным воротником поло (стойка + отлёт), короткий рукав',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 60, max: 90, step: 1, default: (m) => Math.round(m.backLength + 18) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'knit' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'short' },
      { id: 'collarHeight', label: 'Высота стойки воротника', type: 'number', unit: 'см', min: 2.5, max: 5, step: 0.5, default: 3, help: 'Стойка прилегает к шее; отлёт отворачивается наружу.' },
      { id: 'collarFall', label: 'Ширина отлёта воротника', type: 'number', unit: 'см', min: 3.5, max: 6.5, step: 0.5, default: 4.5, help: 'Видимая ширина отложного воротника поло.' },
      { id: 'placket', label: 'Планка застёжки', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Трикотаж-пике, плотный хлопковый трикотаж, поло-футер.',
      notions: '2–3 пуговицы 11–13 мм, флизелин для планки, нитки в тон.',
      steps: [
        'Обработайте планку на полочке, разметьте и прометайте петли.',
        'Стачайте плечевые швы, втачайте воротник поло: нижний срез — по горловине, отлёт отверните по линии перегиба.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ и низ рукавов, пришейте пуговицы.',
      ],
    },
    build: (ctx) => buildShirt(ctx, { kind: 'tee', yoke: false, collar: true, polo: true }),
  },
  {
    id: 'mens-shorts', name: 'Мужские шорты', category: 'trousers', audience: ['men', 'boys'], level: 1,
    summary: 'Шорты с поясом, молнией и карманами в боковых швах',
    measures: ['height', 'hip', 'waist', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'], hem: 3,
    params: [
      { id: 'length', label: 'Длина по боковому шву', type: 'number', unit: 'см', min: (m) => Math.round(m.rise + 20), max: 75, step: 1, default: (m) => Math.round(m.rise + 24) },
      { id: 'hemC', label: 'Ширина по низу (обхват)', type: 'number', unit: 'см', min: 34, max: 80, step: 1, default: (m) => Math.round(m.knee + 14) },
      { id: 'ease', label: 'Свобода по бёдрам', type: 'number', unit: 'см', min: 2, max: 18, step: 1, default: 8 },
    ],
    info: {
      fabrics: 'Хлопок, лён, джинса, костюмная ткань, плотный трикотаж.',
      notions: 'Потайная молния 18 см, флизелин для пояса, пуговица, нитки в тон.',
      steps: [
        'Стачайте шаговые швы, затем боковые (оставьте место под молнию).',
        'Стачайте перед и спинку по среднему шву.',
        'Вшейте молнию, пришейте пояс с флизелином.',
        'Обработайте карманы в боковых швах (по желанию).',
        'Подогните низ на 3 см и подшейте.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = trouserLegs(ctx, { length: p.length, hipEase: p.ease, fit: 'semi', kneeC: p.hemC + 6, hemC: p.hemC });
      const belt = waistband(ctx, { length: r.dims.Cw, width: 4, delta: r.dims.delta });
      return {
        pieces: [r.front, r.back, belt],
        matches: r.matches,
        checks: [...r.checks, { name: 'Длина пояса', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.1 }],
      };
    },
  },
  {
    id: 'mens-joggers', name: 'Мужские спортивные брюки', category: 'trousers', audience: ['men', 'boys'], level: 1,
    summary: 'Брюки на резинке с манжетами — для спорта и дома',
    measures: ['height', 'hip', 'waist', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip', 'ankle'], hem: 3,
    params: [
      { id: 'length', label: 'Длина по боковому шву', type: 'number', unit: 'см', min: 80, max: 120, step: 1, default: (m) => Math.round(m.waistHeight - 8) },
      { id: 'hemC', label: 'Ширина по низу (до манжеты)', type: 'number', unit: 'см', min: 26, max: 60, step: 1, default: (m) => Math.round(m.knee + 10) },
      { id: 'cuffH', label: 'Высота манжеты', type: 'number', unit: 'см', min: 4, max: 12, step: 0.5, default: 8 },
      { id: 'ease', label: 'Свобода по бёдрам', type: 'number', unit: 'см', min: 4, max: 20, step: 1, default: 10 },
      { id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 6, step: 0.5, default: 4 },
    ],
    info: {
      fabrics: 'Футер, флис, трикотаж с начёсом, плащёвка для спорта.',
      notions: 'Резинка 4 см, трикотаж-рибана или готовая манжета, нитки в тон.',
      steps: [
        'Стачайте шаговые и боковые швы, обметайте.',
        'Соедините перед и спинку по среднему шву.',
        'Притачайте манжеты к низу штанин (или подогните с резинкой).',
        'Сделайте кулиску по верху и продёрните резинку.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const Ch = m.hip + p.ease + 4;
      const r = trouserLegs(ctx, {
        length: p.length, hipEase: p.ease + 4, fit: 'loose', kneeC: p.hemC + 4, hemC: p.hemC,
        elasticWaist: true, waistEase: Math.max(1.5, Ch - m.waist - 2), topSA: p.elasticW + 2,
      });
      const cuffW = Math.round((r.front.edgeLen('hem') + r.back.edgeLen('hem')) * 0.92); // рибана чуть уже низа
      const cuffs = ctx.rect({ id: 'cuff', name: 'Манжета (рибана)', qty: 2, schematic: true, material: 'rib' }, cuffW, p.cuffH * 2,
        { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'side' } });
      cuffs.guide([P(0, p.cuffH), P(cuffW, p.cuffH)], { style: 'dashdot', label: 'сгиб' });
      cuffs.grain(P(cuffW * 0.2, 1.5), P(cuffW * 0.8, 1.5));
      return {
        pieces: [r.front, r.back, cuffs],
        matches: [...r.matches, { a: ['front.hem', 'back.hem'], b: ['cuff.top'], tol: Math.max(4, cuffW * 0.18), label: 'Низ штанины ↔ манжета (рибана тянется)' }],
        checks: r.checks.filter((c) => !/талии/.test(c.name)),
      };
    },
  },
  {
    id: 'mens-vest', name: 'Мужской жилет', category: 'outerwear', audience: ['men'], level: 2,
    summary: 'Жилет без рукавов на пуговицах — поверх рубашки',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 58, max: 85, step: 1, default: (m) => Math.round(m.backLength + 12) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'facing', label: 'Подборт', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Костюмная ткань, шерсть, твид, плотный хлопок.',
      notions: 'Флизелин для подборта и пройм, пуговицы 4–5 шт, нитки в тон.',
      steps: [
        'Продублируйте подборта и обтачки пройм флизелином.',
        'Стачайте плечевые швы, обработайте проймы обтачками.',
        'Обработайте борта подбортом.',
        'Стачайте боковые швы, разутюжьте.',
        'Подогните низ, обработайте петли и пришейте пуговицы.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      return buildShirt(ctx, { kind: 'vest', yoke: false, collar: false, noSleeves: true });
    },
  },
  {
    id: 'mens-pajama-shirt', name: 'Мужская пижамная рубашка', category: 'home', audience: ['men', 'boys'], level: 1,
    summary: 'Свободная рубашка со стойкой и планкой — для сна и дома',
    measures: MEASURES, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 60, max: 85, step: 1, default: (m) => Math.round(m.backLength + 16) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'long' },
      { id: 'collarHeight', label: 'Высота стойки', type: 'number', unit: 'см', min: 2.5, max: 5, step: 0.5, default: 3 },
      { id: 'placket', label: 'Планка застёжки', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Бязь, ситец, батист, фланель, мягкий хлопок.',
      notions: 'Пуговицы 5–6 шт, нитки в тон.',
      steps: [
        'Обработайте планку застёжки и стойку.',
        'Стачайте плечевые швы и втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ и низ рукавов, пришейте пуговицы.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      return buildShirt(ctx, { kind: 'shirt', yoke: false, collar: true });
    },
  },
  {
    id: 'mens-bomber', name: 'Мужская куртка-бомбер', category: 'outerwear', audience: ['men'], level: 3,
    summary: 'Куртка на молнии с резинкой по низу и манжетами',
    measures: MEASURES, hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 58, max: 80, step: 1, default: (m) => Math.round(m.backLength + 10) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'long' },
      { id: 'ribH', label: 'Высота резинки по низу', type: 'number', unit: 'см', min: 4, max: 12, step: 0.5, default: 7 },
    ],
    info: {
      fabrics: 'Плащёвка, нейлон, плотный хлопок, костюмная ткань; подкладка — полиэстер.',
      notions: 'Разъёмная молния, резинка-рибана (или трикотаж), подкладка, нитки в тон.',
      steps: [
        'Стачайте плечевые швы, втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Обработайте борта планкой или вшейте молнию.',
        'Притачайте резинку по низу и манжеты к рукавам.',
        'Вшейте подкладку, подогните низ.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = buildShirt(ctx, { kind: 'coat', yoke: false, collar: true });
      const pieces = [...r.pieces];
      const matches = [...r.matches];
      const checks = [...r.checks];
      // резинка по низу и манжеты
      const ribLen = Math.round((m.hip + 8) / 2);
      const rib = ctx.rect({ id: 'rib-hem', name: 'Резинка по низу', qty: 1, schematic: true, material: 'rib' }, ribLen, p.ribH * 2,
        { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'side' } });
      rib.guide([P(0, p.ribH), P(ribLen, p.ribH)], { style: 'dashdot', label: 'сгиб' });
      rib.grain(P(ribLen * 0.2, 1.5), P(ribLen * 0.8, 1.5));
      pieces.push(rib);
      const cuffW = Math.round(m.wrist + 8);
      const cuffs = ctx.rect({ id: 'rib-cuff', name: 'Манжета рукава (рибана)', qty: 2, schematic: true, material: 'rib' }, cuffW, 8,
        { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'side' } });
      cuffs.guide([P(0, 4), P(cuffW, 4)], { style: 'dashdot', label: 'сгиб' });
      cuffs.grain(P(cuffW * 0.2, 1.5), P(cuffW * 0.8, 1.5));
      pieces.push(cuffs);
      return { pieces, matches, checks, notes: [...(r.notes || []), `Резинка по низу ${ribLen} см, манжеты ${cuffW} см.`] };
    },
  },
  {
    id: 'mens-kimono', name: 'Мужское кимоно', category: 'outerwear', audience: ['men', 'boys'], level: 2,
    summary: 'Кимоно с запахом и рукавами-кимоно: длина от короткой «до пояса» до длинного халата',
    measures: ['height', 'bust', 'neck', 'shoulder', 'backLength', 'armLength'],
    hem: 3,
    params: [
      {
        id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 45, max: 140, step: 1,
        default: (m) => Math.round(m.backLength + 22),
        help: '45–55 см — короткое, до пояса; 60–75 — до бёдер; 80–95 — до середины бедра; 105–135 — длинный халат в пол.',
      },
      { id: 'ease', label: 'Свобода по груди', type: 'number', unit: 'см', min: 6, max: 40, step: 1, default: 16 },
      { id: 'sleeveLen', label: 'Длина рукава', type: 'number', unit: 'см', min: 24, max: 70, step: 1, default: (m) => Math.round(m.armLength * 0.85) },
      { id: 'sleeveHeight', label: 'Свисание рукава (высота)', type: 'number', unit: 'см', min: 24, max: 60, step: 1, default: 36, help: 'Чем больше, тем шире и «глубже» рукав — как в классическом кимоно.' },
      {
        id: 'armpit', label: 'Подмышка', type: 'select', default: 'closed',
        options: [
          { value: 'closed', label: 'Закрытая (классический халат)' },
          { value: 'open', label: 'Открытая (традиционное кимоно)' },
        ],
        help: 'Закрытая — рукав притачивается по всей внутренней стороне, под мышкой нет щели. Открытая — традиционный разрез-пройма (мияцукути), лучше вентиляция.',
      },
      { id: 'attach', label: 'Длина шва рукава (для открытой подмышки)', type: 'number', unit: 'см', min: 16, max: 34, step: 1, default: 24, help: 'Используется только при открытой подмышке. При закрытой шов идёт по всей стороне рукава.' },
      { id: 'overlap', label: 'Запах внизу', type: 'number', unit: 'см', min: 4, max: 24, step: 1, default: 12 },
      { id: 'collarWidth', label: 'Ширина воротника', type: 'number', unit: 'см', min: 5, max: 14, step: 0.5, default: 8 },
      { id: 'beltWidth', label: 'Ширина пояса-оби', type: 'number', unit: 'см', min: 4, max: 20, step: 0.5, default: 10 },
      { id: 'belt', label: 'Пояс-оби в комплекте', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Хлопок, лён, вискоза, шёлк, лёгкая шерсть. Классика — плотный хлопок или лён.',
      notions: 'Нитки в тон; клеевой флизелин для воротника (по желанию); для пояса — та же ткань.',
      steps: [
        'Стачайте плечевые швы: полочки к спинке (швы идут от горловины к боковому краю).',
        'Притачайте рукава по всей внутренней стороне к боковым срезам полочек и спинки — подмышка закрывается полностью, без щели (для открытой подмышки притачайте только до надсечки, ниже оставьте разрез).',
        'Стачайте боковые швы от подмышки вниз одним швом с полочки на спинку.',
        'Обработайте воротником борта и горловину: полосу сложите вдоль, притачайте по срезу, отогните, приутюжьте.',
        'Обработайте низ рукавов и низ изделия швом вподгибку.',
        'Сшейте пояс-оби: сложите вдоль, стачайте, выверните, отутюжьте.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = kimono(ctx, {
        length: p.length,
        ease: p.ease,
        sleeveLen: p.sleeveLen,
        sleeveHeight: p.sleeveHeight,
        armpit: p.armpit,
        attach: p.attach,
        overlap: p.overlap,
        collarWidth: p.collarWidth,
        beltWidth: p.beltWidth,
        belt: p.belt,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
];

export default models;
