// Детская одежда. Простые свободные конструкции — для детей важнее удобство и запас на рост.
import { bodiceBlock } from '../blocks/bodice.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { trouserLegs } from '../blocks/trousers.js';
import { camisole } from '../blocks/camisole.js';
import { chestEase } from '../blocks/ease.js';

const KID_MEASURES = ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip', 'rise', 'thigh', 'knee', 'inseam'];

/** Свободный верх для ребёнка: без вытачек, с запасом на рост. */
function kidsTop(ctx, { kind, sleeve, length }) {
  const { m, p } = ctx;
  const waistY = Math.max(24, m.backLength - 1);
  const block = bodiceBlock(ctx, {
    chestEase: chestEase(kind === 'tee' ? 'tee' : 'top', 'loose', kind === 'tee' ? 'knit' : 'woven') + 4,
    hipEase: 16,
    darts: false,
    length: Math.max(0, length - waistY),
    neckFront: m.neck / 6 + 3,
  });
  const pieces = [block.back, block.front];
  const matches = [...block.matches];
  const checks = [...block.checks];
  if (sleeve !== 'none') {
    const sl = setInSleeve(ctx, {
      armBack: block.m.armBack, armFront: block.m.armFront,
      upperArm: m.upperArm, wrist: m.wrist,
      length: m.armLength * (sleeve === 'short' ? 0.32 : 1), fabricKind: kind === 'tee' ? 'knit' : 'woven', widthEase: 8,
    });
    pieces.push(sl.pc);
    matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 8, label: 'Окат в пройму' });
  }
  return { pieces, matches, checks };
}

const models = [
  {
    id: 'kids-tshirt', name: 'Детская футболка', category: 'knit', audience: ['girls', 'boys'], level: 1,
    summary: 'Свободная трикотажная футболка с запасом на рост',
    measures: KID_MEASURES.filter((x) => !['rise', 'thigh', 'knee', 'inseam'].includes(x)), hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: (m) => Math.round(m.backLength + 10), max: 80, step: 1, default: (m) => Math.round(m.height * 0.38) },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'short', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'long', label: 'Длинный' }] },
    ],
    info: {
      fabrics: 'Детский трикотаж (кулирка), хлопок с эластаном.',
      notions: 'Нитки в тон, бейка для горловины, оверлок или зигзаг.',
      steps: [
        'Стачайте плечевые швы.',
        'Обработайте горловину бейкой.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ и низ рукавов.',
      ],
    },
    build(ctx) {
      return kidsTop(ctx, { kind: 'tee', sleeve: ctx.p.sleeve, length: ctx.p.length });
    },
  },
  {
    id: 'kids-dress', name: 'Детское платье-трапеция', category: 'dresses', audience: ['girls'], level: 1,
    summary: 'Простое платье, расширяющееся к низу — с запасом на рост',
    measures: KID_MEASURES.filter((x) => !['rise', 'thigh', 'knee', 'inseam'].includes(x)), hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: (m) => Math.round(m.backLength + 12), max: 100, step: 1, default: (m) => Math.round(m.height * 0.5) },
      { id: 'flare', label: 'Расширение к низу', type: 'number', unit: 'см', min: 4, max: 24, step: 1, default: 12 },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'short', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'long', label: 'Длинный' }] },
    ],
    info: {
      fabrics: 'Хлопок, лён, штапель, лёгкий трикотаж, плательные ткани для детей.',
      notions: 'Нитки в тон, обтачка горловины с флизелином.',
      steps: [
        'Стачайте плечевые швы, обработайте горловину обтачкой.',
        'Втачайте рукава (если есть).',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ платья.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const waistY = Math.max(22, m.backLength - 1);
      const block = bodiceBlock(ctx, {
        chestEase: chestEase('top', 'loose', 'woven') + 4,
        hipEase: 20, darts: false, flare: p.flare,
        length: Math.max(0, p.length - waistY),
        neckFront: m.neck / 6 + 3,
      });
      const pieces = [block.back, block.front];
      const matches = [...block.matches];
      const checks = [...block.checks];
      if (p.sleeve !== 'none') {
        const sl = setInSleeve(ctx, {
          armBack: block.m.armBack, armFront: block.m.armFront,
          upperArm: m.upperArm, wrist: m.wrist,
          length: m.armLength * (p.sleeve === 'short' ? 0.3 : 1), fabricKind: 'woven', widthEase: 8,
        });
        pieces.push(sl.pc);
        matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 8, label: 'Окат в пройму' });
      }
      return { pieces, matches, checks };
    },
  },
  {
    id: 'kids-pants', name: 'Детские брюки на резинке', category: 'trousers', audience: ['girls', 'boys'], level: 1,
    summary: 'Свободные брюки на мягкой резинке',
    measures: ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'], hem: 3,
    params: [
      { id: 'length', label: 'Длина по боковому шву', type: 'number', unit: 'см', min: (m) => Math.round(m.rise + 22), max: 110, step: 1, default: (m) => Math.round(m.waistHeight - 4) },
      { id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 5, step: 0.5, default: 2.5 },
      { id: 'hemC', label: 'Ширина по низу (обхват)', type: 'number', unit: 'см', min: 18, max: 60, step: 1, default: (m) => Math.round(m.knee + 12) },
    ],
    info: {
      fabrics: 'Хлопок, трикотаж, футер, лён.',
      notions: 'Резинка, нитки в тон.',
      steps: ['Стачайте шаговые и боковые швы.', 'Соедините по среднему шву.', 'Сделайте кулиску и продёрните резинку.', 'Подогните низ.'],
    },
    build(ctx) {
      const { m, p } = ctx;
      const Ch = Math.max(m.hip + 10, m.waist + 4);
      const r = trouserLegs(ctx, {
        length: p.length, hipEase: 10, fit: 'loose', kneeC: p.hemC + 4, hemC: p.hemC,
        elasticWaist: true, waistEase: Math.max(1.5, Ch - m.waist - 2), topSA: p.elasticW + 2,
      });
      return { pieces: [r.front, r.back], matches: r.matches, checks: r.checks.filter((c) => !/талии/.test(c.name)) };
    },
  },
  {
    id: 'girls-sundress', name: 'Детский сарафан на бретелях', category: 'dresses', audience: ['girls'], level: 1,
    summary: 'Лёгкий сарафан на тонких бретелях — для садика и лета',
    measures: [...KID_MEASURES.filter((x) => !['rise', 'thigh', 'knee', 'inseam'].includes(x)), 'bustSpan'], hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: (m) => Math.round(m.backLength + 14), max: 100, step: 1, default: (m) => Math.round(m.height * 0.52) },
      { id: 'strapWidth', label: 'Ширина бретели', type: 'number', unit: 'см', min: 0.8, max: 3, step: 0.2, default: 1.2 },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'semi', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
    ],
    info: {
      fabrics: 'Хлопок, лён, штапель, лёгкая вискоза.',
      notions: 'Косая бейка, нитки в тон.',
      steps: [
        'Стачайте вытачки (если есть) и боковые швы.',
        'Обработайте верх и проймы косой бейкой.',
        'Притачайте бретели, отрегулируйте длину на примерке.',
        'Подогните низ.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = camisole(ctx, {
        chestEase: chestEase('top', p.fit, 'woven'),
        length: p.length,
        darts: false,
        strapWidth: p.strapWidth,
        facing: false,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'girls-tshirt-dress', name: 'Детское платье-футболка', category: 'knit', audience: ['girls', 'boys'], level: 1,
    summary: 'Трикотажное платье прямого кроя — удобно и шьётся за вечер',
    measures: KID_MEASURES.filter((x) => !['rise', 'thigh', 'knee', 'inseam'].includes(x)), hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: (m) => Math.round(m.backLength + 12), max: 100, step: 1, default: (m) => Math.round(m.height * 0.55) },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'short', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'long', label: 'Длинный' }] },
    ],
    info: {
      fabrics: 'Детский трикотаж (кулирка, интерлок) с растяжимостью от 30 %.',
      notions: 'Нитки в тон, бейка для горловины, оверлок или зигзаг.',
      steps: [
        'Стачайте плечевые швы, обработайте горловину бейкой.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ и низ рукавов.',
      ],
    },
    build(ctx) {
      return kidsTop(ctx, { kind: 'tee', sleeve: ctx.p.sleeve, length: ctx.p.length });
    },
  },
  {
    id: 'girls-cardigan', name: 'Детский кардиган', category: 'outerwear', audience: ['girls'], level: 2,
    summary: 'Мягкий кардиган без рукава с планкой — накинуть поверх футболки',
    measures: KID_MEASURES.filter((x) => !['rise', 'thigh', 'knee', 'inseam'].includes(x)), hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: (m) => Math.round(m.backLength + 10), max: 90, step: 1, default: (m) => Math.round(m.height * 0.46) },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'none', label: 'Без рукава' }, { value: 'long', label: 'Длинный' }] },
    ],
    info: {
      fabrics: 'Трикотаж (футер), мягкая шерсть, флис.',
      notions: 'Нитки в тон, флизелин для планки, пуговицы по желанию.',
      steps: [
        'Стачайте плечевые швы.',
        'Обработайте борта и горловину планкой или косой бейкой.',
        'Втачайте рукава (если есть).',
        'Стачайте боковые швы.',
        'Подогните низ и низ рукавов.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const waistY = Math.max(22, m.backLength - 1);
      const block = bodiceBlock(ctx, {
        chestEase: chestEase('coat', 'loose', 'knit') + 6,
        hipEase: 20, darts: false,
        length: Math.max(0, p.length - waistY),
        neckFront: m.neck / 6 + 3,
      });
      const pieces = [block.front, block.back];
      const matches = [...block.matches];
      const checks = [...block.checks];
      if (p.sleeve !== 'none') {
        const sl = setInSleeve(ctx, {
          armBack: block.m.armBack, armFront: block.m.armFront,
          upperArm: m.upperArm, wrist: m.wrist,
          length: m.armLength, fabricKind: 'knit', widthEase: 6,
        });
        pieces.push(sl.pc);
        matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 8, label: 'Окат в пройму' });
      }
      return { pieces, matches, checks };
    },
  },
  {
    id: 'girls-shorts', name: 'Детские шорты', category: 'trousers', audience: ['girls', 'boys'], level: 1,
    summary: 'Короткие шорты на резинке — на лето и для спорта',
    measures: ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'], hem: 2,
    params: [
      { id: 'length', label: 'Длина по боковому шву', type: 'number', unit: 'см', min: (m) => Math.round(m.rise + 20), max: 62, step: 1, default: (m) => Math.round(m.rise + 24) },
      { id: 'hemC', label: 'Ширина по низу (обхват)', type: 'number', unit: 'см', min: 24, max: 60, step: 1, default: (m) => Math.round(m.knee + 12) },
      { id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 5, step: 0.5, default: 2.5 },
    ],
    info: {
      fabrics: 'Хлопок, лён, трикотаж, джинса с эластаном.',
      notions: 'Резинка, нитки в тон.',
      steps: ['Стачайте шаговые и боковые швы.', 'Соедините по среднему шву.', 'Сделайте кулиску, продёрните резинку.', 'Подогните низ.'],
    },
    build(ctx) {
      const { m, p } = ctx;
      const Ch = Math.max(m.hip + 10, m.waist + 4);
      const r = trouserLegs(ctx, {
        length: p.length, hipEase: 10, fit: 'loose', kneeC: p.hemC + 4, hemC: p.hemC,
        elasticWaist: true, waistEase: Math.max(1.5, Ch - m.waist - 2), topSA: p.elasticW + 2,
      });
      return { pieces: [r.front, r.back], matches: r.matches, checks: r.checks.filter((c) => !/талии/.test(c.name)) };
    },
  },
  {
    id: 'girls-blouse', name: 'Детская блузка с рукавом', category: 'tops', audience: ['girls'], level: 2,
    summary: 'Аккуратная блузка с рукавом — на праздник и в школу',
    measures: KID_MEASURES.filter((x) => !['rise', 'thigh', 'knee', 'inseam'].includes(x)), hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: (m) => Math.round(m.backLength + 8), max: 70, step: 1, default: (m) => Math.round(m.backLength + 12) },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'long', label: 'Длинный' }] },
      { id: 'neck', label: 'Горловина', type: 'select', default: 'round', options: [{ value: 'round', label: 'Круглый' }, { value: 'v', label: 'V-образный' }, { value: 'boat', label: 'Лодочка' }] },
    ],
    info: {
      fabrics: 'Хлопок, батист, поплин, лёгкая вискоза.',
      notions: 'Обтачка горловины с флизелином, нитки в тон.',
      steps: [
        'Стачайте плечевые швы, обработайте горловину обтачкой.',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Подогните низ и низ рукавов.',
      ],
    },
    build(ctx) {
      return kidsTop(ctx, { kind: 'top', sleeve: ctx.p.sleeve, length: ctx.p.length });
    },
  },
];

export default models;
