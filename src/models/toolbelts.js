// Пояса для инструмента — 10 моделей на одном проверенном конструктиве (src/blocks/tool-belt.js).
import { toolBelt } from '../blocks/tool-belt.js';

/**
 * Фабрика модели пояса: у каждой — свой набор карманов и фурнитуры.
 * pockets: [{ name, w, h, flap, zip, division }]
 */
function beltModel({ id, name, summary, pockets, beltWidth = 5, loops = 3, dring = true, shoulder = false, buckle = true, info }) {
  return {
    id, name, category: 'toolbelts', audience: ['women', 'men'], level: 1, summary,
    measures: ['waist'],
    hem: 1,
    params: [
      { id: 'beltWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2.5, max: 10, step: 0.5, default: beltWidth },
      { id: 'overlap', label: 'Нахлёст под пряжку', type: 'number', unit: 'см', min: 6, max: 25, step: 1, default: 12 },
      { id: 'scale', label: 'Размер карманов', type: 'number', unit: '', min: 0.7, max: 1.4, step: 0.05, default: 1, help: 'Меньше 1 — компактнее, больше 1 — крупнее (под свой инструмент).' },
      ...(loops > 0 ? [{ id: 'loops', label: 'Петель для инструмента', type: 'number', unit: 'шт', min: 0, max: 6, step: 1, default: loops }] : []),
    ],
    info,
    build(ctx) {
      const { m, p } = ctx;
      const k = p.scale || 1;
      const scaled = pockets.map((pk) => ({
        ...pk,
        w: Math.round(pk.w * k * 10) / 10,
        h: Math.round(pk.h * k * 10) / 10,
      }));
      const r = toolBelt(ctx, {
        waist: m.waist,
        beltWidth: p.beltWidth,
        overlap: p.overlap,
        pockets: scaled,
        loops: p.loops !== undefined ? p.loops : loops,
        dring,
        shoulder,
        buckle,
      });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  };
}

const FABRICS = 'Плотная хлопковая ткань (канвас, джинса, брезент), кожзам, нейлон 600D. Подкладка — плотный хлопок.';
const NOTIONS = 'Пряжка-фастекс или ремень с пряжкой, кольцо-полукольцо, кнопки, нитки повышенной прочности (40–60 ЛЛ), при желании — заклёпки.';
const STEPS = [
  'Продублируйте все детали плотной тканью: карманы не должны растягиваться под весом инструмента.',
  'Обработайте верхний край каждого кармана швом вподгибку, пришейте перегородки и молнии.',
  'Разложите карманы на полотне, примерьте инструмент и только потом притачайте по разметке.',
  'Притачайте полотно к поясу, сложив лицевыми сторонами; отогните и отстрочите.',
  'Пришейте петли, кольцо и пряжку, закрепите заклёпками в местах нагрузки.',
  'Сложите пояс по краям, обработайте концы, отутюжьте.',
];

const models = [
  beltModel({
    id: 'belt-carpenter', name: 'Пояс плотника', beltWidth: 6, loops: 4, buckle: true,
    summary: 'Пояс с большим карманом под крепёж, петлями для стамесок и рулетки',
    pockets: [
      { name: 'под крепёж', w: 16, h: 15, flap: true, division: 2 },
      { name: 'под рулетку', w: 8, h: 10 },
      { name: 'под карандаш и нож', w: 6, h: 12, division: 2 },
    ],
    info: { fabrics: FABRICS, notions: NOTIONS, steps: STEPS },
  }),
  beltModel({
    id: 'belt-electrician', name: 'Пояс электрика', beltWidth: 5.5, loops: 3,
    summary: 'Пояс с карманами на молнии для мелочей и петлями для отвёрток',
    pockets: [
      { name: 'большой на молнии', w: 15, h: 13, zip: true },
      { name: 'под индикатор', w: 6, h: 11 },
      { name: 'под изоленту', w: 7, h: 9, division: 2 },
    ],
    info: { fabrics: FABRICS, notions: NOTIONS, steps: STEPS },
  }),
  beltModel({
    id: 'belt-gardener', name: 'Пояс садовника', beltWidth: 6, loops: 2,
    summary: 'Пояс с двумя большими карманами под перчатки, секатор и мелочи',
    pockets: [
      { name: 'под секатор', w: 12, h: 16 },
      { name: 'под мелочи', w: 12, h: 14, division: 2 },
    ],
    info: { fabrics: 'Плотный хлопок, брезент, нейлон — легко моется.', notions: NOTIONS, steps: STEPS },
  }),
  beltModel({
    id: 'belt-painter', name: 'Пояс маляра', beltWidth: 5, loops: 4,
    summary: 'Пояс с карманом под кисти и петлями, куда вставляются кисти ручкой вниз',
    pockets: [
      { name: 'под кисти', w: 14, h: 18, division: 3 },
      { name: 'под шпатель', w: 6, h: 14 },
    ],
    info: { fabrics: FABRICS, notions: NOTIONS, steps: STEPS },
  }),
  beltModel({
    id: 'belt-universal', name: 'Пояс для инструмента (универсальный)', beltWidth: 5, loops: 3,
    summary: 'Базовый пояс: два кармана и петли — подходит для дома и мелкого ремонта',
    pockets: [
      { name: 'средний', w: 12, h: 13 },
      { name: 'мелкий', w: 8, h: 10, division: 2 },
    ],
    info: { fabrics: FABRICS, notions: NOTIONS, steps: STEPS },
  }),
  beltModel({
    id: 'belt-sewing', name: 'Пояс швеи (для катушек)', beltWidth: 4, loops: 0,
    summary: 'Пояс с множеством отделений для катушек, ножниц и булавок',
    pockets: [
      { name: 'под катушки', w: 18, h: 8, division: 4 },
      { name: 'под ножницы', w: 6, h: 14 },
      { name: 'под мелочь', w: 8, h: 9, flap: true },
    ],
    info: {
      fabrics: 'Плотный хлопок, джинса, габардин.',
      notions: 'Кнопка, нитки, при желании — магнитная кнопка для булавок.',
      steps: STEPS,
    },
  }),
  beltModel({
    id: 'belt-cleaner', name: 'Пояс для уборки', beltWidth: 5, loops: 2,
    summary: 'Пояс с двумя объёмными карманами и петлёй под тряпку',
    pockets: [
      { name: 'объёмный', w: 16, h: 16, flap: true },
      { name: 'под мелочь', w: 9, h: 10 },
    ],
    info: { fabrics: 'Плащёвка, нейлон — легко протираются.', notions: NOTIONS, steps: STEPS },
  }),
  beltModel({
    id: 'belt-crossbody', name: 'Пояс-сумка через плечо', beltWidth: 4.5, loops: 2, shoulder: true,
    summary: 'Сумка на поясе и плечевом ремне — для работы на высоте и в неудобных местах',
    pockets: [
      { name: 'основной на молнии', w: 18, h: 16, zip: true },
      { name: 'фронтальный', w: 12, h: 10, flap: true },
    ],
    info: { fabrics: FABRICS, notions: 'Фастекс, регулятор длины ремня, молния, нитки.', steps: STEPS },
  }),
  beltModel({
    id: 'belt-wide', name: 'Широкий пояс-фартук для инструментов', beltWidth: 8, loops: 5,
    summary: 'Широкий пояс на всю талию с пятью петлями и тремя карманами',
    pockets: [
      { name: 'правый', w: 14, h: 16, flap: true },
      { name: 'центральный', w: 12, h: 12, division: 2 },
      { name: 'левый', w: 14, h: 16 },
    ],
    info: { fabrics: FABRICS, notions: NOTIONS, steps: STEPS },
  }),
  beltModel({
    id: 'belt-repair', name: 'Пояс для ремонта (с клапанами)', beltWidth: 6, loops: 3,
    summary: 'Пояс с карманами на клапанах — инструмент не выпадает при наклоне',
    pockets: [
      { name: 'большой с клапаном', w: 16, h: 15, flap: true },
      { name: 'средний с клапаном', w: 11, h: 12, flap: true },
      { name: 'под отвёртки', w: 7, h: 13, division: 2 },
    ],
    info: { fabrics: FABRICS, notions: NOTIONS, steps: STEPS },
  }),
];

export default models;
