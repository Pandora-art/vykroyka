// Брюки и шорты. Основа — src/blocks/trousers.js (перед и спинка одной штанины, зеркальные пары).
import { trouserLegs } from '../blocks/trousers.js';
import { waistband } from '../blocks/skirt.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, hipEase } from '../blocks/ease.js';

const STEPS_MAIN = [
  'Сметайте и стачайте боковые швы, обметайте срезы, разутюжьте припуски.',
  'Стачайте шаговые швы, затем одним швом соедините перед и спинку по среднему шву (от низа переда до низа спинки).',
  'Вшейте молнию: в средний шов спинки (или в боковой шов), обработайте припуски.',
  'Выполните вытачки или складки на линии талии, заутюжьте к середине.',
  'Приклейте флизелин на пояс, пришейте пояс к брюкам, застрочите сгиб пояса внутри.',
  'Подогните низ, приутюжьте; отутюжьте «стрелки» (если модель с ними) и швы.',
];

function trouserModel({ id, name, summary, level = 2, aud = ['women'], defKnee, defHem, defLength, fit = 'semi', elastic = false, kneeRange = [28, 100], hemRange = [24, 100], lengthRange = [70, 118], pockets = false, info }) {
  const params = [
    {
      id: 'length', label: 'Длина по боковому шву', type: 'number', unit: 'см',
      min: (m) => Math.max(lengthRange[0], Math.round(m.rise + m.inseam * 0.55)),
      max: (m) => Math.round(m.waistHeight + 4), step: 1,
      default: (m) => Math.round(defLength(m)), help: 'От линии талии вниз по боку до низа. Для полной длины — примерно на 2 см выше пола без обуви.',
    },
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: fit },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'level', label: 'Высота талии', type: 'select', default: 'standard', options: [{ value: 'standard', label: 'Обычная' }, { value: 'high', label: 'Высокая' }, { value: 'low', label: 'Низкая' }] },
    {
      id: 'kneeC', label: 'Ширина на уровне колена (обхват)', type: 'number', unit: 'см',
      min: kneeRange[0], max: kneeRange[1], step: 1, default: (m) => Math.round(defKnee(m)),
      help: 'Обхват одной штанины по линии колена у готовых брюк.',
    },
    {
      id: 'hemC', label: 'Ширина по низу (обхват)', type: 'number', unit: 'см',
      min: hemRange[0], max: hemRange[1], step: 1, default: (m) => Math.round(defHem(m)),
      help: 'Обхват одной штанины по низу у готовых брюк.',
    },
  ];
  if (elastic) {
    params.push({ id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 6, step: 0.5, default: 3 });
  } else {
    params.push({ id: 'bandWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2, max: 8, step: 0.5, default: 4 });
  }
  if (pockets) {
    params.push({ id: 'pocket', label: 'Карман в боковом шве', type: 'bool', default: true, help: 'Добавляет деталь «Мешковина кармана» и линию входа в карман.' });
  }
  const DROP = { standard: 0, high: -4, low: 3 };
  return {
    id, name, category: 'trousers', audience: aud, summary, level,
    measures: elastic ? ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'] : ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'],
    hem: 4,
    params,
    info: {
      fabrics: info.fabrics,
      notions: elastic
        ? 'Широкая резинка нужной ширины; нитки в тон; при желании — шнур-кулиска.'
        : 'Потайная молния 18–20 см (или гульфик с пуговицей); клеевой флизелин для пояса; пуговица; нитки в тон.',
      steps: elastic
        ? [
          'Стачайте шаговые и боковые швы, обметайте срезы.',
          'Одним швом соедините перед и спинку по среднему шву (от низа переда до низа спинки), разутюжьте.',
          'Верх подогните на ширину резинки + 1 см, проложите кулиску, оставив отверстие.',
          'Проденьте резинку, примерьте, отрегулируйте длину и зашейте концы резинки.',
          'Подогните низ брюк на 4 см и подшейте.',
        ]
        : STEPS_MAIN,
    },
    build(ctx) {
      const { m, p } = ctx;
      const drop = DROP[p.level];
      const hipE = hipEase('trousers', p.fit, p.fabric);
      const elasticWaist = elastic;
      const eH = hipE;
      const Ch = Math.max(m.hip + eH, m.waist + 2);
      const r = trouserLegs(ctx, {
        length: p.length,
        hipEase: eH,
        fit: p.fit,
        kneeC: p.kneeC,
        hemC: p.hemC,
        waistDrop: drop,
        elasticWaist,
        widthEase: 0,
        waistEase: elasticWaist ? Math.max(1.5, Ch - m.waist - 2) : 1.5,
        topSA: elasticWaist ? p.elasticW + 2 : undefined,
      });
      const pieces = [r.front, r.back];
      // для брюк на резинке обхват талии не проверяем: верх собран на резинку, его ширина ≈ обхвату бёдер
      const checks = elasticWaist ? r.checks.filter((c) => !/талии/.test(c.name)) : [...r.checks];
      const matches = [...r.matches];
      if (!elasticWaist) {
        const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth, delta: r.dims.delta });
        pieces.push(belt);
        checks.push({ name: 'Длина пояса = обхват талии брюк', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.1 });
      }
      if (pockets) {
        const bag = ctx.piece({ id: 'pocket-bag', name: 'Мешковина кармана', qty: 2, material: 'lining', note: 'Выкроить из подкладочной ткани или основной' });
        const w = 17, h = 19;
        bag.start({ x: 0, y: 0 }).line({ x: w, y: 0 }, { edge: 'top' }).line({ x: w, y: h }, { edge: 'side' }).line({ x: 0, y: h }, { edge: 'bottom' }).close({ edge: 'cf' });
        bag.grain({ x: w * 0.3, y: 3 }, { x: w * 0.3, y: h - 3 });
        pieces.push(bag);

      }
      const notes = [
        `Готовый обхват по бёдрам ${r.dims.Ch.toFixed(1)} см, по талии ${r.dims.Cw.toFixed(1)} см.`,
        `Ширина штанины внизу ${p.hemC.toFixed(0)} см, на колене ${p.kneeC.toFixed(0)} см.`,
      ];
      return { pieces, matches, checks, notes };
    },
  };
}

const models = [
  trouserModel({
    id: 'trousers-classic', name: 'Брюки классические прямые', level: 2,
    summary: 'Прямые брюки с вытачками, поясом и молнией — базовая модель',
    defKnee: (m) => m.knee + 10, defHem: (m) => m.knee + 8, defLength: (m) => m.waistHeight - 5,
    pockets: true,
    info: { fabrics: 'Костюмная ткань, габардин, шерсть с эластаном, плотный хлопок.' },
  }),
  trouserModel({
    id: 'trousers-slim', name: 'Брюки зауженные (слим)', level: 2,
    summary: 'Зауженные к низу брюки с посадкой по фигуре',
    fit: 'fitted',
    defKnee: (m) => m.knee + 6, defHem: (m) => m.knee + 1, defLength: (m) => m.waistHeight - 6,
    kneeRange: [24, 80], hemRange: [22, 70],
    info: { fabrics: 'Ткань с эластаном (стрейч), джинса со стрейчем, костюмная ткань.' },
  }),
  trouserModel({
    id: 'trousers-wide', name: 'Брюки широкие (палаццо)', level: 2,
    summary: 'Широкие брюки от бедра, струящиеся и удобные',
    fit: 'loose',
    defKnee: (m) => m.knee + 22, defHem: (m) => m.knee + 24, defLength: (m) => m.waistHeight - 3,
    kneeRange: [34, 120], hemRange: [34, 120],
    info: { fabrics: 'Вискоза, штапель, лён, лёгкая шерсть, струящиеся ткани.' },
  }),
  trouserModel({
    id: 'shorts-classic', name: 'Шорты', level: 1,
    summary: 'Короткие шорты с поясом и карманами в боковых швах',
    defKnee: (m) => m.knee + 14, defHem: (m) => m.knee + 16,
    defLength: (m) => Math.round(m.rise + 16),
    lengthRange: [38, 70], kneeRange: [26, 90], hemRange: [26, 90],
    pockets: true,
    info: { fabrics: 'Хлопок, лён, джинса, костюмная ткань.' },
  }),
  trouserModel({
    id: 'trousers-elastic', name: 'Брюки на резинке', level: 1,
    summary: 'Удобные брюки на мягкой резинке, без молнии и вытачек',
    elastic: true, fit: 'loose',
    defKnee: (m) => m.knee + 14, defHem: (m) => m.knee + 12, defLength: (m) => m.waistHeight - 5,
    info: { fabrics: 'Хлопок, лён, вискоза, лёгкий трикотаж, пижамные ткани.' },
  }),
  trouserModel({
    id: 'trousers-banana', name: 'Брюки-бананы (большие размеры)', level: 2,
    summary: 'Свободные у бёдер и колена, зауженные к щиколотке — для 50–66 размера',
    defKnee: (m) => m.knee + 20, defHem: (m) => m.knee - 2,
    defLength: (m) => m.waistHeight - 10,
    lengthRange: [92, 118], kneeRange: [30, 100], hemRange: [22, 60],
    pockets: true,
    info: {
      fabrics: 'Костюмная ткань, плотный трикотаж, габардин, лён с вискозой, ткани с эластаном — держат форму.',
      notions: 'Потайная молния 20 см или резинка по спинке, флизелин для пояса, нитки в тон.',
      steps: [
        'Сметайте и стачайте боковые и шаговые швы, обметайте, разутюжьте.',
        'Соедините перед и спинку по среднему шву одним швом, вшейте молнию.',
        'Заложите вытачки по линии талии, заутюжьте к центру.',
        'Приклейте флизелин на пояс, пришейте пояс к брюкам, застрочите внутреннюю сторону.',
        'Подогните низ, приутюжьте; из-за заужения снизу низ удобно обработать с небольшим оттягиванием.',
      ],
    },
  }),
  trouserModel({
    id: 'shorts-women-large', name: 'Шорты женские (большие размеры)', level: 2,
    summary: 'Шорты с поясом, молнией и карманами — до середины бедра, для 50–66 размера',
    defKnee: (m) => m.knee + 16, defHem: (m) => m.knee + 12,
    defLength: (m) => Math.round(m.rise + 22),
    lengthRange: [45, 70], kneeRange: [30, 90], hemRange: [28, 80],
    pockets: true,
    info: {
      fabrics: 'Костюмная ткань, лён, хлопок с эластаном, джинса, плотная вискоза.',
      notions: 'Потайная молния 18–20 см, клеевой флизелин для пояса, пуговица, нитки в тон.',
      steps: [
        'Сметайте и стачайте шаговые швы, обметайте и разутюжьте.',
        'Стачайте боковые швы, оставив в левом место под молнию.',
        'Соедините перед и спинку по среднему шву одним швом.',
        'Обработайте боковые карманы (в шве) — см. деталь «Мешковина кармана».',
        'Вшейте молнию, продублируйте и пришейте пояс, пришейте пуговицу или крючок.',
        'Подогните низ и отутюжьте.',
      ],
    },
  }),
];

export default models;
