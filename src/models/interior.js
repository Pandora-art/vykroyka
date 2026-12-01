// Мебель и интерьер: чехлы на мебель, шторы, чехлы на батарею, кофры, абажуры, пэчворк.
import {
  slipcover, chairCover, cushionCover, cafeCurtain, halfCurtain, radiatorCover, storageBox, lampShade,
  patchworkQuilt, patchworkCushion,
} from '../blocks/interior.js';

const models = [
  {
    id: 'home-sofa-cover', name: 'Чехол на диван', category: 'covers', audience: 'all', level: 2,
    summary: 'Свободная накидка на диван с заправками, боковыми свисаниями и завязками',
    measures: [], hem: 3, params: [
      { id: 'width', label: 'Ширина дивана', type: 'number', unit: 'см', min: 60, max: 320, step: 5, default: 220 },
      { id: 'depth', label: 'Глубина сиденья', type: 'number', unit: 'см', min: 40, max: 120, step: 5, default: 90 },
      { id: 'seatH', label: 'Высота сиденья', type: 'number', unit: 'см', min: 30, max: 60, step: 1, default: 45 },
      { id: 'backH', label: 'Высота спинки', type: 'number', unit: 'см', min: 30, max: 90, step: 1, default: 55 },
      { id: 'skirt', label: 'Юбка до пола', type: 'bool', default: false },
    ],
    info: {
      fabrics: 'Плотный хлопок, гобелен, велюр, лён с вискозой, готовое стёганое полотно.',
      notions: 'Нитки в тон, завязки из той же ткани; при желании — резинка по углам.',
      steps: [
        'Выкроите детали; для стёганой ткани припуски не нужны.',
        'Обработайте края деталей швом вподгибку или оверлоком.',
        'Сложите детали спинки и сиденья, сколите по центру и притачайте по разметке.',
        'Притачайте боковые свисания и юбку, пришейте завязки.',
        'Натяните на диван, заправьте излишки между спинкой и сиденьем, отутюжьте.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = slipcover(ctx, { width: p.width, depth: p.depth, seatH: p.seatH, backH: p.backH, skirt: p.skirt });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-chair-cover', name: 'Чехол на стул', category: 'covers', audience: 'all', level: 1,
    summary: 'Чехол на сиденье с резинкой и накидка на спинку с завязками',
    measures: [], hem: 3, params: [
      { id: 'seatW', label: 'Ширина сиденья', type: 'number', unit: 'см', min: 30, max: 60, step: 1, default: 45 },
      { id: 'seatD', label: 'Глубина сиденья', type: 'number', unit: 'см', min: 30, max: 60, step: 1, default: 45 },
      { id: 'backH', label: 'Высота спинки', type: 'number', unit: 'см', min: 20, max: 70, step: 1, default: 45 },
    ],
    info: {
      fabrics: 'Плотный хлопок, лён, плащёвка (для кухни), трикотаж с эластаном.',
      notions: 'Резинка 1–1,5 см, нитки в тон.',
      steps: [
        'Обработайте края сиденья швом вподгибку, оставив отверстие для резинки.',
        'Вденьте резинку, стяните по углам.',
        'Обработайте накидку на спинку, пришейте завязки.',
        'Натяните чехол, отутюжьте.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = chairCover(ctx, { seatW: p.seatW, seatD: p.seatD, backH: p.backH });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-cushion-cover', name: 'Наволочка на подушку', category: 'covers', audience: 'all', level: 1,
    summary: 'Квадратная наволочка с нахлёстом сзади — без молнии',
    measures: [], hem: 2, params: [
      { id: 'width', label: 'Ширина подушки', type: 'number', unit: 'см', min: 20, max: 80, step: 1, default: 45 },
      { id: 'height', label: 'Высота подушки', type: 'number', unit: 'см', min: 20, max: 80, step: 1, default: 45 },
    ],
    info: {
      fabrics: 'Хлопок, лён, вискоза, гобелен; для декора — велюр, рогожка.',
      notions: 'Нитки в тон; при желании — молния 40 см вместо нахлёста.',
      steps: [
        'Обработайте края задних половин швом вподгибку.',
        'Сложите перед и половины задней части лицевыми сторонами, стачайте по периметру.',
        'Выверните, отутюжьте.',
        'Вставьте подушку через нахлёст.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = cushionCover(ctx, { width: p.width, height: p.height });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-cafe-curtain', name: 'Кафе-штора', category: 'curtains', audience: 'all', level: 1,
    summary: 'Короткая штора на нижнюю половину окна, с кулиской и рюшей',
    measures: [], hem: 3, params: [
      { id: 'windowWidth', label: 'Ширина окна', type: 'number', unit: 'см', min: 30, max: 250, step: 5, default: 90 },
      { id: 'length', label: 'Длина шторы', type: 'number', unit: 'см', min: 20, max: 120, step: 5, default: 45 },
      { id: 'fullness', label: 'Сборка (коэффициент)', type: 'number', unit: '×', min: 1.2, max: 3, step: 0.1, default: 1.8 },
      { id: 'ruffle', label: 'Рюша по низу', type: 'number', unit: 'см', min: 3, max: 20, step: 1, default: 8 },
    ],
    info: {
      fabrics: 'Лён, хлопок, кружево, вуаль, органза.',
      notions: 'Карниз-струна или штанга, нитки в тон.',
      steps: [
        'Обработайте боковые края швом вподгибку.',
        'Сделайте кулиску сверху (под карниз 2–2,5 см).',
        'Обработайте низ с рюшей.',
        'Продублируйте, повесьте и расправьте сборку.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = cafeCurtain(ctx, { windowWidth: p.windowWidth, length: p.length, fullness: p.fullness, ruffle: p.ruffle });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-half-curtains', name: 'Полушторы (две половинки)', category: 'curtains', audience: 'all', level: 2,
    summary: 'Две половинки на всё окно — на кулиске или на петлях',
    measures: [], hem: 4, params: [
      { id: 'windowWidth', label: 'Ширина окна', type: 'number', unit: 'см', min: 40, max: 300, step: 5, default: 120 },
      { id: 'length', label: 'Длина шторы', type: 'number', unit: 'см', min: 40, max: 280, step: 5, default: 150 },
      { id: 'fullness', label: 'Сборка (коэффициент)', type: 'number', unit: '×', min: 1.1, max: 3, step: 0.1, default: 1.6 },
    ],
    info: {
      fabrics: 'Лён, хлопок, вискоза, блэкаут для спальни.',
      notions: 'Карниз, нитки в тон, при желании — крючки и петли.',
      steps: [
        'Обработайте боковые края и низ швом вподгибку.',
        'Сделайте кулиску сверху или пришейте петли.',
        'Повесьте шторы, дайте отвисеться сутки, выровняйте низ по полу.',
        'Подшейте низ потайным швом.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = halfCurtain(ctx, { windowWidth: p.windowWidth, length: p.length, fullness: p.fullness });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-radiator-cover', name: 'Чехол на чугунную батарею', category: 'radiator', audience: 'all', level: 2,
    summary: 'Экран-чехол с прорезями для конвекции, боковинами и полкой',
    measures: [], hem: 2, params: [
      { id: 'width', label: 'Ширина батареи', type: 'number', unit: 'см', min: 30, max: 200, step: 5, default: 80 },
      { id: 'height', label: 'Высота батареи', type: 'number', unit: 'см', min: 25, max: 120, step: 5, default: 60 },
      { id: 'depth', label: 'Глубина чехла', type: 'number', unit: 'см', min: 6, max: 30, step: 1, default: 14 },
      { id: 'slots', label: 'Прорезей для тепла', type: 'number', unit: 'шт', min: 3, max: 20, step: 1, default: 8 },
      { id: 'slats', label: 'Брусков каркаса', type: 'number', unit: 'шт', min: 2, max: 8, step: 1, default: 4 },
    ],
    info: {
      fabrics: 'Плотная ткань (лён, рогожка), металлическая сетка или решётка; для каркаса — брусок 2×2 см.',
      notions: 'Степлер мебельный, саморезы, нитки, при желании — декоративная решётка.',
      steps: [
        'Соберите каркас из брусков по размеру батареи.',
        'Натяните ткань на каркас и закрепите степлером с изнанки.',
        'Вырежьте прорези для конвекции (или используйте решётку).',
        'Прикрепите боковины и верхнюю полку.',
        'Проверьте, что воздух свободно проходит снизу и сверху — иначе батарея будет греть хуже.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = radiatorCover(ctx, { width: p.width, height: p.height, depth: p.depth, slots: p.slots, slats: p.slats });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-storage-box', name: 'Кофр для хранения', category: 'storage', audience: 'all', level: 1,
    summary: 'Прямоугольный кофр с крышкой — для белья, игрушек, мелочей',
    measures: [], hem: 2, params: [
      { id: 'width', label: 'Длина', type: 'number', unit: 'см', min: 15, max: 90, step: 1, default: 40 },
      { id: 'depth', label: 'Глубина', type: 'number', unit: 'см', min: 12, max: 70, step: 1, default: 30 },
      { id: 'height', label: 'Высота', type: 'number', unit: 'см', min: 10, max: 70, step: 1, default: 30 },
    ],
    info: {
      fabrics: 'Плотный хлопок, лён, рогожка, джинса; для жёсткости — дублерин или картон.',
      notions: 'Дублерин, картон/фанера для дна и стенок, нитки в тон.',
      steps: [
        'Проклейте все стенки дублерином, дно уплотните картоном.',
        'Стачайте стенки между собой по периметру, обметайте.',
        'Притачайте дно.',
        'Сшейте крышку с бортиком, обработайте края.',
        'Вставьте картон между слоями стенок, отутюжьте.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = storageBox(ctx, { width: p.width, depth: p.depth, height: p.height });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-lamp-shade', name: 'Абажур на торшер', category: 'lamps', audience: 'all', level: 2,
    summary: 'Усечённый конус с кулиской — новый абажур для торшера или настольной лампы',
    measures: [], hem: 2, params: [
      { id: 'topDiameter', label: 'Диаметр сверху', type: 'number', unit: 'см', min: 8, max: 50, step: 1, default: 20 },
      { id: 'bottomDiameter', label: 'Диаметр снизу', type: 'number', unit: 'см', min: 12, max: 70, step: 1, default: 35 },
      { id: 'height', label: 'Высота абажура', type: 'number', unit: 'см', min: 10, max: 60, step: 1, default: 25 },
    ],
    info: {
      fabrics: 'Плотный хлопок, лён, шёлк; для жёсткого абажура — термоткань или самоклеящийся каркас.',
      notions: 'Кулиска или кольцо-каркас, нитки в тон.',
      steps: [
        'Сшейте боковую деталь по боковому шву, разутюжьте.',
        'Сделайте кулиску сверху и подгиб снизу.',
        'Натяните на каркас (или наденьте на кольцо), расправьте.',
        'Проверьте, что ткань не касается лампы — минимум 5 см.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = lampShade(ctx, { topDiameter: p.topDiameter, bottomDiameter: p.bottomDiameter, height: p.height });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-patchwork-quilt', name: 'Пэчворк-плед', category: 'patchwork', audience: 'all', level: 3,
    summary: 'Плед из квадратов с расчётом количества деталей',
    measures: [], hem: 2, params: [
      { id: 'width', label: 'Ширина пледа', type: 'number', unit: 'см', min: 40, max: 260, step: 5, default: 150 },
      { id: 'height', label: 'Длина пледа', type: 'number', unit: 'см', min: 40, max: 260, step: 5, default: 200 },
      { id: 'square', label: 'Размер квадрата', type: 'number', unit: 'см', min: 5, max: 40, step: 1, default: 15 },
    ],
    info: {
      fabrics: 'Хлопок для пэчворка (или лоскуты), флис/синтепон для прокладки, ткань на изнанку.',
      notions: 'Нитки, булавки, роликовый нож и коврик (по желанию).',
      steps: [
        'Нарежьте квадраты с припуском 0,75 см.',
        'Сшейте квадраты в полосы, затем полосы между собой.',
        'Соберите «сэндвич»: лицевая часть, прокладка, изнанка; сметайте.',
        'Простегайте по швам или свободной строчкой.',
        'Обработайте периметр косой бейкой.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = patchworkQuilt(ctx, { width: p.width, height: p.height, square: p.square });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'home-patchwork-cushion', name: 'Пэчворк-подушка', category: 'patchwork', audience: 'all', level: 2,
    summary: 'Наволочка из полос разных тканей с нахлёстом сзади',
    measures: [], hem: 2, params: [
      { id: 'width', label: 'Ширина', type: 'number', unit: 'см', min: 20, max: 70, step: 1, default: 45 },
      { id: 'height', label: 'Высота', type: 'number', unit: 'см', min: 20, max: 70, step: 1, default: 45 },
      { id: 'strips', label: 'Количество полос', type: 'number', unit: 'шт', min: 3, max: 12, step: 1, default: 6 },
    ],
    info: {
      fabrics: 'Хлопок, лён; лоскуты разных тканей в одной гамме.',
      notions: 'Нитки в тон, булавки.',
      steps: [
        'Нарежьте полосы с припуском 0,75 см.',
        'Сшейте полосы между собой, разутюжьте швы.',
        'Сложите с изнаночной деталью, стачайте по периметру.',
        'Выверните, вставьте подушку.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = patchworkCushion(ctx, { width: p.width, height: p.height, strips: p.strips });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
];

export default models;
