// Нижнее бельё: базовые трусы для женщин и мужчин. Основа — src/blocks/underwear.js.
import { briefs, boxers, familyBriefs } from '../blocks/underwear.js';
import { bralette } from '../blocks/bralette.js';

const STRETCH_OPTIONS = [
  { value: '0.82', label: 'Очень тянется (ластик, стрейч-трусики)' },
  { value: '0.9', label: 'Тянется (обычный трикотаж)' },
  { value: '0.97', label: 'Слабо тянется (хлопок с эластаном)' },
  { value: '1', label: 'Почти не тянется (тканый хлопок)' },
];

const RISE_OPTIONS = [
  { value: 'low', label: 'Низкая (на бёдрах)' },
  { value: 'mid', label: 'Средняя (классика)' },
  { value: 'high', label: 'Высокая (на талии)' },
];

const models = [
  {
    id: 'underwear-women-briefs', name: 'Трусики-слипы (женские)', category: 'underwear', audience: ['women', 'girls'], level: 1,
    summary: 'Базовые трусики: перед и спинка на сгибе, пояс-резинка, ластовица',
    measures: ['hip', 'waist'], hem: 1,
    params: [
      { id: 'rise', label: 'Посадка', type: 'select', options: RISE_OPTIONS, default: 'mid' },
      { id: 'legCut', label: 'Вырез для ноги', type: 'select', default: 'classic', options: [{ value: 'classic', label: 'Классический' }, { value: 'high', label: 'Высокий (высокая нога)' }] },
      { id: 'stretch', label: 'Растяжимость ткани', type: 'select', options: STRETCH_OPTIONS, default: '0.9' },
      { id: 'bandWidth', label: 'Ширина резинки', type: 'number', unit: 'см', min: 1, max: 6, step: 0.5, default: 2.5 },
    ],
    info: {
      fabrics: 'Трикотаж с эластаном (хлопок/вискоза + 5–10 % эластана), ластик, кружево с эластаном. Ластовица — хлопок.',
      notions: 'Резинка-эластик шириной 2–3 см (или готовая резинка для трусов), нитки в тон, игла для трикотажа.',
      steps: [
        'Сложите перед и спинку лицом к лицу, стачайте боковые швы эластичной строчкой (зигзаг или оверлок).',
        'Притачайте ластовицу к срезам ластовицы переда и спинки, отогните и закрепите.',
        'Обработайте вырезы для ног эластичной бейкой или узким швом вподгибку с эластичной строчкой.',
        'Разметьте резинку в обхват и притачайте к верхнему краю с натяжением.',
        'Отутюжьте, примерьте и при необходимости ушейте по бокам.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const r = briefs(ctx, {
        hip: m.hip,
        stretch: Number(p.stretch) || 0.9,
        rise: p.rise,
        legCut: p.legCut,
        mens: false,
        bandWidth: p.bandWidth,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'underwear-men-briefs', name: 'Трусы-слипы (мужские)', category: 'underwear', audience: ['men', 'boys'], level: 1,
    summary: 'Мужские слипы: широкий перед, глубокая спинка, пояс-резинка',
    measures: ['hip', 'waist'], hem: 1,
    params: [
      { id: 'rise', label: 'Посадка', type: 'select', options: RISE_OPTIONS, default: 'mid' },
      { id: 'stretch', label: 'Растяжимость ткани', type: 'select', options: STRETCH_OPTIONS, default: '0.86' },
      { id: 'bandWidth', label: 'Ширина резинки', type: 'number', unit: 'см', min: 1.5, max: 6, step: 0.5, default: 3 },
    ],
    info: {
      fabrics: 'Трикотаж с эластаном (хлопок + 5–8 % эластана), ластик, молочный трикотаж.',
      notions: 'Резинка 3–4 см, нитки в тон, игла для трикотажа.',
      steps: [
        'Стачайте боковые швы эластичной строчкой.',
        'Сшейте перед и спинку по шаговому шву (ластовице).',
        'Обработайте вырезы для ног эластичной бейкой.',
        'Притачайте резинку к поясу с натяжением.',
        'Отутюжьте и примерьте.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const r = briefs(ctx, {
        hip: m.hip,
        stretch: Number(p.stretch) || 0.86,
        rise: p.rise,
        mens: true,
        bandWidth: p.bandWidth,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'underwear-men-boxers', name: 'Трусы-боксеры (мужские)', category: 'underwear', audience: ['men', 'boys'], level: 1,
    summary: 'Свободные боксеры на резинке — удобно и просто в пошиве',
    measures: ['hip', 'waist', 'rise'], hem: 2,
    params: [
      { id: 'legHeight', label: 'Высота штанины от талии', type: 'number', unit: 'см', min: 14, max: 32, step: 1, default: 22 },
      { id: 'ease', label: 'Свобода облегания', type: 'number', unit: 'см', min: 2, max: 20, step: 1, default: 8 },
      { id: 'bandWidth', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 6, step: 0.5, default: 3 },
    ],
    info: {
      fabrics: 'Хлопковый трикотаж, ластик, кулирка с эластаном, байка (для зимы).',
      notions: 'Резинка 3 см, нитки в тон.',
      steps: [
        'Стачайте боковые швы.',
        'Сшейте шаговый шов (перед со спинкой).',
        'Подогните низы штанин эластичной строчкой или обработайте бейкой.',
        'Притачайте резинку по верху с натяжением.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const r = boxers(ctx, { hip: m.hip, ease: p.ease, legHeight: p.legHeight, bandWidth: p.bandWidth });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'underwear-men-family', name: 'Семейные трусы (мужские)', category: 'underwear', audience: ['men', 'boys'], level: 1,
    summary: 'Классические свободные хлопковые трусы на резинке, с гульфиком и ластовицей',
    measures: ['hip', 'waist', 'rise'], hem: 2,
    params: [
      { id: 'ease', label: 'Свобода облегания', type: 'number', unit: 'см', min: 6, max: 26, step: 1, default: 14, help: 'Чем больше, тем свободнее. 10–12 — по фигуре, 16–20 — очень свободно.' },
      { id: 'legHeight', label: 'Высота штанины от талии', type: 'number', unit: 'см', min: 12, max: 30, step: 1, default: 17 },
      { id: 'fly', label: 'Гульфик (разрез спереди)', type: 'bool', default: true },
      { id: 'flyLen', label: 'Длина разреза гульфика', type: 'number', unit: 'см', min: 8, max: 20, step: 1, default: 12 },
      { id: 'gusset', label: 'Ластовица', type: 'bool', default: true },
      { id: 'bandWidth', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 5, step: 0.5, default: 3.5 },
    ],
    info: {
      fabrics: 'Бязь, ситец, сатин, хлопковый трикотаж, байка (на зиму). Классика — хлопок 100 %.',
      notions: 'Резинка 3–4 см длиной чуть меньше обхвата бёдер, нитки в тон, при желании пуговица на гульфик.',
      steps: [
        'Сложите переднюю и заднюю половинки лицом к лицу, стачайте боковые швы, обметайте.',
        'Стачайте шаговый шов: переднюю половинку с задней по линии шага, одновременно вшивая ластовицу.',
        'Обработайте разрез гульфика: подложите подзор, проложите строчки по разметке, закрепите уголком.',
        'Обработайте низки штанин швом вподгибку с закрытым срезом или на оверлоке.',
        'Притачайте резинку к верхнему краю, растягивая её до длины пояса (можно проложить кулиску).',
        'Отутюжьте, примерьте, пришейте пуговицу на гульфик при желании.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const r = familyBriefs(ctx, {
        hip: m.hip,
        ease: p.ease,
        legHeight: p.legHeight,
        fly: p.fly,
        flyLen: p.flyLen,
        gusset: p.gusset,
        bandWidth: p.bandWidth,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'underwear-bralette', name: 'Лифчик-топик на кнопках', category: 'underwear', audience: ['women'], level: 2,
    summary: 'Мягкий бралетт без пушапа: чашки из трикотажа, застёжка на кнопках спереди, бретели',
    measures: ['height', 'bust', 'underbust', 'bustSpan'], hem: 1,
    params: [
      { id: 'bandHeight', label: 'Высота пояса под чашкой', type: 'number', unit: 'см', min: 3, max: 9, step: 0.5, default: 5.5 },
      { id: 'cupHeight', label: 'Высота чашки', type: 'number', unit: 'см', min: 6, max: 16, step: 0.5, default: (m) => Math.round(((m.bust - (m.underbust || m.bust * 0.86)) / 2 + 5.5) * 2) / 2 },
      { id: 'overlap', label: 'Нахлёст под кнопки', type: 'number', unit: 'см', min: 1.5, max: 5, step: 0.5, default: 2.5 },
      { id: 'stretch', label: 'Растяжимость ткани', type: 'select', default: '0.92', options: [{ value: '0.86', label: 'Очень тянется (ластик, лайкра)' }, { value: '0.92', label: 'Тянется (трикотаж с эластаном)' }, { value: '0.98', label: 'Слабо тянется (хлопок с эластаном)' }] },
      { id: 'strapLength', label: 'Длина бретелей', type: 'number', unit: 'см', min: 26, max: 55, step: 1, default: (m) => Math.round(m.height * 0.24) },
      { id: 'elasticBand', label: 'Пояс-резинка по низу', type: 'bool', default: true },
      { id: 'dart', label: 'Вытачка на чашке', type: 'bool', default: true, help: 'Даёт объём мягкой чашке; для сильно тянущегося трикотажа можно отключить.' },
    ],
    info: {
      fabrics: 'Трикотаж с эластаном (хлопок/вискоза + 8–15 % эластана), бифлекс, спортивный трикотаж, кружево с эластаном. Без пушапа — только мягкие материалы.',
      notions: 'Кнопки (3 шт.), резинка-эластик 2–3 см, нитки в тон, игла для трикотажа; при желании — косточки не нужны.',
      steps: [
        'Продублируйте место под кнопки флизелином или полоской трикотажа с изнанки.',
        'Сложите полочку с нахлёстом и правую полочку по середине, поставьте кнопки по разметке.',
        'Стачайте боковые швы эластичной строчкой, примерьте.',
        'Притачайте бретели к верхним точкам чашек и к спинке (или к поясу сзади).',
        'Притачайте пояс-резинку по низу с натяжением или подогните низ узким эластичным швом.',
        'Отутюжьте, проверьте посадку под грудью — при необходимости ушейте по бокам.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const r = bralette(ctx, {
        underbust: m.underbust,
        bust: m.bust,
        bustSpan: m.bustSpan,
        bandHeight: p.bandHeight,
        cupHeight: p.cupHeight,
        overlap: p.overlap,
        stretch: Number(p.stretch) || 0.92,
        strapLength: p.strapLength,
        elasticBand: p.elasticBand,
        dart: p.dart,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'underwear-men-family-side', name: 'Семейные трусы с застёжкой по бокам', category: 'underwear', audience: ['men', 'boys'], level: 2,
    summary: 'Трусы с разъёмными боками на кнопках, пуговицах, молнии или липучке — удобно надевать лежачему',
    measures: ['hip', 'waist', 'rise'], hem: 2,
    params: [
      { id: 'fastener', label: 'Застёжка по бокам', type: 'select', default: 'snaps', options: [
        { value: 'snaps', label: 'Кнопки' },
        { value: 'buttons', label: 'Пуговицы' },
        { value: 'velcro', label: 'Липучка' },
        { value: 'zipper', label: 'Молния' },
      ] },
      { id: 'overlap', label: 'Нахлёст под застёжку', type: 'number', unit: 'см', min: 1.5, max: 6, step: 0.5, default: 3, help: 'Для кнопок и пуговиц 3–4 см, для липучки 2,5–3 см. Для молнии не используется.' },
      { id: 'count', label: 'Количество застёжек на бок', type: 'number', unit: 'шт', min: 2, max: 6, step: 1, default: 4 },
      { id: 'ease', label: 'Свобода облегания', type: 'number', unit: 'см', min: 8, max: 26, step: 1, default: 14 },
      { id: 'legHeight', label: 'Высота штанины от талии', type: 'number', unit: 'см', min: 12, max: 30, step: 1, default: 17 },
      { id: 'fly', label: 'Гульфик (разрез спереди)', type: 'bool', default: false },
      { id: 'gusset', label: 'Ластовица', type: 'bool', default: true },
      { id: 'bandWidth', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 5, step: 0.5, default: 3.5 },
    ],
    info: {
      fabrics: 'Бязь, ситец, сатин, мягкий хлопковый трикотаж. Для лежачих лучше мягкие, не маркие и хорошо стирающиеся ткани.',
      notions: 'Застёжка на выбор: кнопки (4–6 пар на бок), пуговицы, лента-липучка 2,5–3 см или разъёмные молнии 20 см; резинка 3–4 см; нитки в тон.',
      steps: [
        'Продублируйте полоску под застёжку флизелином (для кнопок и пуговиц).',
        'Стачайте шаговый шов: переднюю половинку с задней, одновременно вшивая ластовицу.',
        'Обработайте низы штанин швом вподгибку или на оверлоке.',
        'Притачайте резинку отдельно к верхнему краю переда и к верхнему краю спинки (кулиска или настрочка).',
        'Установите застёжки по разметке: на переде — ответные части, на спинке — парные, либо наоборот, как удобнее.',
        'Проверьте, что бока расходятся полностью и изделие легко снимается.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const r = familyBriefs(ctx, {
        hip: m.hip,
        ease: p.ease,
        legHeight: p.legHeight,
        fly: p.fly,
        gusset: p.gusset,
        bandWidth: p.bandWidth,
        sideOpen: { type: p.fastener, overlap: p.overlap, count: p.count },
      });
      const label = { snaps: 'кнопки', buttons: 'пуговицы', velcro: 'липучка', zipper: 'молния' }[p.fastener] || p.fastener;
      return {
        pieces: r.pieces,
        matches: r.matches,
        checks: r.checks,
        notes: [
          ...r.notes,
          `Бока разъёмные: ${label}${p.fastener === 'zipper' ? '' : `, нахлёст ${p.overlap} см`}. Застёжки на каждом боку: ${p.fastener === 'zipper' ? 1 : p.count}.`,
        ],
      };
    },
  },
];

export default models;
