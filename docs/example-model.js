// УЧЕБНЫЙ ПРИМЕР модели. Скопируйте как образец оформления (в models/ он не подключён).
// Проверка: EXTRA_MODELS=docs/example-model.js node tests/run.mjs --only=example --verbose
//          EXTRA_MODELS=docs/example-model.js node tools/preview-model.mjs example-gathered-skirt

import { P } from '../src/core/geom.js';

export default {
  id: 'example-gathered-skirt',
  name: 'Юбка в сборку (пример)',
  category: 'skirts',
  audience: ['women'],
  summary: 'Простая юбка из двух прямоугольных полотнищ, собранных на пояс.',
  level: 1,
  measures: ['height', 'waist'], // ровно те мерки, которые читает build
  hem: 4,

  params: [
    {
      id: 'length', label: 'Длина юбки (с поясом)', type: 'number', unit: 'см', min: 30, max: 110, step: 1,
      default: (m) => Math.round(m.height * 0.38),
      help: 'От линии талии до низа готовой юбки.',
    },
    {
      id: 'fullness', label: 'Пышность', type: 'select', default: '1.5',
      options: [{ value: '1.3', label: 'Лёгкая (×1,3)' }, { value: '1.5', label: 'Умеренная (×1,5)' }, { value: '2', label: 'Пышная (×2)' }],
    },
    { id: 'band', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 4 },
  ],

  info: {
    fabrics: 'Хлопок, лён, штапель, вискоза, тонкая шерсть.',
    notions: 'Молния потайная 18 см или резинка шириной 3 см; клеевой флизелин для пояса.',
    steps: [
      'Сложите два полотнища лицом к лицу, сметайте и стачайте боковые срезы (оставьте 18 см сверху для молнии).',
      'Обработайте срезы швов зигзагом или оверлоком, разутюжьте.',
      'По верхнему срезу проложите две строчки сборки (длинный стежок), стяните до длины пояса.',
      'Пояс сложите пополам, приклейте флизелин, втачайте в юбку, застрочите внутреннюю сторону.',
      'Вшейте молнию, подогните низ на 4 см и подшейте.',
    ],
  },

  build(ctx) {
    const { m, p, sa } = ctx;
    const k = Number(p.fullness);
    const waistLen = m.waist + 2; // готовая длина пояса без нахлёста
    const overlap = 3; // нахлёст на пуговицу/крючок
    const totalW = waistLen * k; // ширина юбки по верху (со сборкой)
    const panelW = totalW / 2; // каждое из двух полотнищ
    const bodyH = p.length - p.band; // высота юбки до пояса

    // Полотнище: прямоугольник. Рёбра: top, right, bottom, left — свойства задаём опциями (hem: true — припуск на подгиб).
    const panel = ctx.rect(
      { id: 'panel', name: 'Полотнище юбки', qty: 2 },
      panelW, bodyH,
      { top: { edge: 'top' }, bottom: { edge: 'hem', hem: true }, left: { edge: 'side' }, right: { edge: 'side2' } },
    );
    panel.notch(P(panelW / 2, 0)); // середина — для равномерной сборки
    panel.guide([P(0, 1.5), P(panelW, 1.5)], { style: 'dot' }); // линия сборки
    panel.text(P(panelW / 2, 2.6), 'линия сборки', { size: 0.35 });
    panel.grain(P(panelW * 0.25, bodyH * 0.25), P(panelW * 0.25, bodyH * 0.75));

    // Пояс: полоса, сложенная пополам вдоль (линия сгиба — направляющая посередине)
    const beltL = waistLen + overlap;
    const belt = ctx.rect({ id: 'belt', name: 'Пояс', qty: 1 }, beltL, p.band * 2);
    belt.guide([P(0, p.band), P(beltL, p.band)], { style: 'dashdot', label: 'сгиб' });
    belt.grain(P(beltL * 0.2, p.band * 0.5), P(beltL * 0.8, p.band * 0.5));

    return {
      pieces: [panel, belt],
      checks: [
        { name: 'Сборка: ширина юбки / длина пояса', got: (2 * panelW) / waistLen, want: k, tol: 0.01 },
        { name: 'Длина пояса', got: belt.edgeLen('top') - overlap, want: waistLen, tol: 0.01 },
      ],
      notes: [`Верх каждого полотнища (${panelW.toFixed(1)} см) нужно собрать до ${(waistLen / 2).toFixed(1)} см.`],
    };
  },
};
