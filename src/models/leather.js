// Изделия из кожи. Блоки и разметка отверстий — src/blocks/leather.js.
import {
  phoneSleeve, badgeHolder, wallet, keyTag, tote, crossbody, bracelet, pendant, leatherToy, leatherPanel, markStitches,
} from '../blocks/leather.js';
import { P } from '../core/geom.js';

const FAB = 'Кожа растительного дубления 1,2–2 мм, шорно-седельная или краст. Нитки вощёные 0,6–0,8 мм или прочные 40 ЛЛ.';
const NOTIONS = 'Пробойник или шило, вощёная нить, две иглы, кромкорез, кнопки/карабины, при желании — станок для шнура.';
const BASE_STEPS = [
  'Перенесите детали на кожу, вырежьте ножом по линейке (по линии кроя).',
  'Намеченные точки пробейте пробойником или шилом — это отверстия под шов.',
  'Обработайте торцы кромкорезом и загладьте (по желанию — тонируйте).',
  'Сшейте седельным швом в две иглы; в местах нагрузки поставьте заклёпки.',
  'Отутюжьте через бумагу тёплым утюгом (не горячим!), дайте коже распрямиться.',
];

const models = [
  {
    id: 'leather-phone-case', name: 'Чехол для телефона из кожи', category: 'leather-small', audience: 'all', level: 2,
    summary: 'Два слоя кожи, седельный шов по периметру, петля под ремешок',
    measures: [], hem: 0.7, params: [
      { id: 'width', label: 'Ширина телефона', type: 'number', unit: 'см', min: 5, max: 12, step: 0.1, default: 7.5 },
      { id: 'height', label: 'Высота телефона', type: 'number', unit: 'см', min: 9, max: 19, step: 0.1, default: 15.5 },
    ],
    info: { fabrics: FAB, notions: NOTIONS, steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = phoneSleeve(ctx, { width: p.width + 0.6, height: p.height + 0.6, phoneW: p.width, phoneH: p.height });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-badge', name: 'Держатель для пропуска', category: 'leather-small', audience: 'all', level: 1,
    summary: 'Кармашек с окном и петлёй для клипсы — пропуск всегда на виду',
    measures: [], hem: 0.6, params: [
      { id: 'width', label: 'Ширина карты', type: 'number', unit: 'см', min: 4, max: 12, step: 0.1, default: 5.4 },
      { id: 'height', label: 'Высота карты', type: 'number', unit: 'см', min: 6, max: 16, step: 0.1, default: 8.6 },
    ],
    info: { fabrics: FAB, notions: NOTIONS + ' Прозрачная плёнка ПВХ 0,5 мм.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = badgeHolder(ctx, { width: p.width + 1.2, height: p.height + 1.4 });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-wallet', name: 'Кошелёк из кожи', category: 'leather-wallets', audience: 'all', level: 3,
    summary: 'Кошелёк-портмоне: карманы для карт, отделение для купюр, монетница на кнопке',
    measures: [], hem: 0.6, params: [
      { id: 'width', label: 'Ширина в сложенном виде', type: 'number', unit: 'см', min: 8, max: 16, step: 0.5, default: 11 },
      { id: 'height', label: 'Высота в сложенном виде', type: 'number', unit: 'см', min: 12, max: 26, step: 0.5, default: 19 },
      { id: 'cardSlots', label: 'Карманов для карт', type: 'number', unit: 'шт', min: 2, max: 8, step: 1, default: 4 },
    ],
    info: { fabrics: FAB, notions: NOTIONS + ' Кнопка 12–15 мм.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = wallet(ctx, { width: p.width, height: p.height, cardSlots: p.cardSlots });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-cardholder', name: 'Кардхолдер (мини-кошелёк)', category: 'leather-wallets', audience: 'all', level: 2,
    summary: 'Тонкий кардхолдер на 3–4 карты, без отделения для купюр',
    measures: [], hem: 0.6, params: [
      { id: 'width', label: 'Ширина', type: 'number', unit: 'см', min: 6, max: 12, step: 0.5, default: 9 },
      { id: 'height', label: 'Высота', type: 'number', unit: 'см', min: 6, max: 14, step: 0.5, default: 10 },
    ],
    info: { fabrics: FAB, notions: NOTIONS, steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = wallet(ctx, { width: p.width, height: p.height, cardSlots: 3 });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-keychain', name: 'Брелок из кожи', category: 'leather-small', audience: 'all', level: 1,
    summary: 'Ремешок с кольцом и фигурной биркой',
    measures: [], hem: 0.5, params: [
      { id: 'strapLen', label: 'Длина ремешка', type: 'number', unit: 'см', min: 6, max: 25, step: 1, default: 14 },
      { id: 'tagW', label: 'Ширина бирки', type: 'number', unit: 'см', min: 2.5, max: 8, step: 0.5, default: 4.5 },
    ],
    info: { fabrics: FAB, notions: 'Кольцо 25 мм, нитки, пробойник.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = keyTag(ctx, { strapLen: p.strapLen, tagW: p.tagW, tagH: p.tagW });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-tote', name: 'Сумка-шоппер из кожи', category: 'leather-bags', audience: 'all', level: 3,
    summary: 'Большая сумка с боковинами и ручками на заклёпках',
    measures: [], hem: 1, params: [
      { id: 'width', label: 'Ширина', type: 'number', unit: 'см', min: 18, max: 55, step: 1, default: 34 },
      { id: 'height', label: 'Высота', type: 'number', unit: 'см', min: 16, max: 50, step: 1, default: 32 },
      { id: 'depth', label: 'Глубина (ширина боковины)', type: 'number', unit: 'см', min: 0, max: 20, step: 1, default: 8 },
      { id: 'handleLen', label: 'Длина ручки', type: 'number', unit: 'см', min: 30, max: 90, step: 1, default: 58 },
    ],
    info: { fabrics: FAB, notions: NOTIONS + ' Заклёпки.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = tote(ctx, { width: p.width, height: p.height, depth: p.depth, handleLen: p.handleLen });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-crossbody', name: 'Сумка через плечо из кожи', category: 'leather-bags', audience: 'all', level: 3,
    summary: 'Компактная сумка с клапаном и регулируемым ремнём',
    measures: [], hem: 0.9, params: [
      { id: 'width', label: 'Ширина', type: 'number', unit: 'см', min: 12, max: 40, step: 1, default: 24 },
      { id: 'height', label: 'Высота', type: 'number', unit: 'см', min: 10, max: 32, step: 1, default: 20 },
      { id: 'depth', label: 'Глубина', type: 'number', unit: 'см', min: 0, max: 12, step: 1, default: 6 },
      { id: 'strapLen', label: 'Длина ремня', type: 'number', unit: 'см', min: 70, max: 160, step: 5, default: 120 },
    ],
    info: { fabrics: FAB, notions: NOTIONS + ' Магнитная кнопка, регулятор ремня.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = crossbody(ctx, { width: p.width, height: p.height, depth: p.depth, strapLen: p.strapLen });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-bracelet', name: 'Браслет из кожи', category: 'leather-jewelry', audience: 'all', level: 1,
    summary: 'Полоса с отверстиями и застёжкой — простой аксессуар на 20 минут',
    measures: [], hem: 0.5, params: [
      { id: 'wrist', label: 'Обхват запястья', type: 'number', unit: 'см', min: 12, max: 26, step: 0.5, default: 17 },
      { id: 'width', label: 'Ширина полосы', type: 'number', unit: 'см', min: 0.8, max: 6, step: 0.2, default: 2.5 },
    ],
    info: { fabrics: FAB, notions: 'Кнопка или пряжка 10–15 мм, пробойник 3 мм.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = bracelet(ctx, { wrist: p.wrist, width: p.width });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-pendant', name: 'Подвеска из кожи', category: 'leather-jewelry', audience: 'all', level: 1,
    summary: 'Фигурная подвеска (круг, капля, лист) на шнуре',
    measures: [], hem: 0.4, params: [
      { id: 'size', label: 'Размер подвески', type: 'number', unit: 'см', min: 1.5, max: 10, step: 0.5, default: 4 },
      { id: 'shape', label: 'Форма', type: 'select', default: 'drop', options: [{ value: 'circle', label: 'Круг' }, { value: 'drop', label: 'Капля' }, { value: 'leaf', label: 'Лист' }] },
    ],
    info: { fabrics: 'Кожа 1–1,5 мм, тонкая.', notions: 'Шнур или цепочка, кольцо 10 мм, вощёная нить.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = pendant(ctx, { size: p.size, shape: p.shape });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'leather-toy-charm', name: 'Игрушка-брелок из кожи', category: 'leather-jewelry', audience: 'all', level: 2,
    summary: 'Плоская игрушка (рыбка, звезда, круг) на кольце — 2 слоя с прошивкой',
    measures: [], hem: 0.5, params: [
      { id: 'size', label: 'Размер игрушки', type: 'number', unit: 'см', min: 4, max: 16, step: 1, default: 8 },
      { id: 'shape', label: 'Форма', type: 'select', default: 'fish', options: [{ value: 'fish', label: 'Рыбка' }, { value: 'star', label: 'Звезда' }, { value: 'circle', label: 'Круг' }] },
    ],
    info: { fabrics: FAB, notions: 'Кольцо 25 мм, вощёная нить.', steps: BASE_STEPS },
    build(ctx) {
      const { p } = ctx;
      const r = leatherToy(ctx, { size: p.size, shape: p.shape });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
];

export default models;
