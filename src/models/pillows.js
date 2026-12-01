// Фигурные подушки-наволочки: животные и листья. Две детали по контуру + клапан для набивки.
import { shapedPillow } from '../blocks/interior.js';
import { P } from '../core/geom.js';

const circle = (cx, cy, r, n = 34) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return P(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
});
const ellipse = (cx, cy, rx, ry, n = 36) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return P(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
});

/** Модель фигурной подушки. */
function pillow({ id, name, summary, defSize, outline, overlays = [], info }) {
  // «накладки» из 2 точек — это прожилки: рисуем их линиями на лицевой детали, а не отдельными деталями
  const lineOverlays = overlays.filter((o) => (o.points || []).length === 2);
  const shapeOverlays = overlays.filter((o) => (o.points || []).length > 2);
  return {
    id, name, category: 'pillows', audience: 'all', level: 1, summary,
    measures: [], hem: 1,
    params: [
      { id: 'size', label: 'Размер подушки', type: 'number', unit: 'см', min: 20, max: 80, step: 1, default: defSize, help: 'Высота/диаметр фигуры по контуру.' },
    ],
    info: info || {
      fabrics: 'Хлопок, лён, велюр, флис, искусственный мех; для накладок — контрастные ткани.',
      notions: 'Наполнитель (синтепух, холлофайбер), нитки в тон, булавки.',
      steps: [
        'Выкроите лицевую и изнаночную детали по контуру.',
        'Нашейте накладные детали (мордочка, прожилки) на лицевую часть.',
        'Сложите детали лицевыми сторонами, стачайте по контуру, оставив отверстие 10–12 см.',
        'Выверните, плотно набейте наполнителем, распределяя по уголкам.',
        'Зашейте отверстие потайным швом.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = shapedPillow(ctx, { size: p.size, points: outline, overlays: shapeOverlays });
      // прожилки — линиями поверх лицевой детали
      const front = r.pieces[0];
      for (const ov of lineOverlays) {
        const [a, b] = ov.points;
        front.guide([P(a.x * p.size, a.y * p.size), P(b.x * p.size, b.y * p.size)], { style: 'dash', label: ov.name });
      }
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  };
}

// ───── контуры (0…1) ─────
const CAT = [
  P(0.30, 0.10), P(0.26, 0.26), P(0.18, 0.34), P(0.16, 0.50), P(0.10, 0.72), P(0.16, 0.93),
  P(0.50, 0.97), P(0.84, 0.93), P(0.90, 0.72), P(0.84, 0.50), P(0.82, 0.34), P(0.74, 0.26),
  P(0.70, 0.10), P(0.60, 0.21), P(0.50, 0.19), P(0.40, 0.21),
];
const BEAR = [
  P(0.28, 0.16), P(0.22, 0.30), P(0.16, 0.40), P(0.18, 0.56), P(0.12, 0.78), P(0.24, 0.95),
  P(0.50, 0.98), P(0.76, 0.95), P(0.88, 0.78), P(0.82, 0.56), P(0.84, 0.40), P(0.78, 0.30),
  P(0.72, 0.16), P(0.62, 0.24), P(0.50, 0.22), P(0.38, 0.24),
];
const BUNNY = [
  P(0.40, 0.02), P(0.44, 0.28), P(0.30, 0.32), P(0.27, 0.46), P(0.22, 0.70), P(0.30, 0.95),
  P(0.70, 0.95), P(0.78, 0.70), P(0.73, 0.46), P(0.70, 0.32), P(0.56, 0.28), P(0.60, 0.02),
  P(0.50, 0.11),
];

/** Лист монстеры (с вырезами упрощённо). */
const MONSTERA = Array.from({ length: 60 }, (_, i) => {
  const t = (i / 60) * Math.PI * 2;
  // сердцевидный лист с волнистым краем
  const r = 0.34 + 0.05 * Math.sin(t * 6);
  const x = 0.5 + Math.cos(t) * r;
  const y = 0.5 + Math.sin(t) * r * 1.15 - (Math.abs(Math.cos(t)) * 0.06);
  return P(x, y);
});

/** Лист дуба — с фестонами. */
const OAK = Array.from({ length: 64 }, (_, i) => {
  const t = (i / 64) * Math.PI * 2;
  const r = 0.3 + 0.09 * Math.abs(Math.cos(t * 4));
  return P(0.5 + Math.cos(t) * r, 0.5 + Math.sin(t) * r * 1.2);
});

/** Лист берёзы/тополя — вытянутый. */
const LEAF = Array.from({ length: 56 }, (_, i) => {
  const t = (i / 56) * Math.PI * 2;
  const r = 0.3 + 0.07 * Math.cos(t * 3);
  return P(0.5 + Math.cos(t) * r * 0.75, 0.5 + Math.sin(t) * r * 1.35);
});

const models = [
  pillow({
    id: 'pillow-cat', name: 'Подушка-котик', summary: 'Подушка в виде котика с мордочкой', defSize: 40, outline: CAT,
    overlays: [
      { name: 'Мордочка', points: ellipse(0.5, 0.36, 0.17, 0.12), qty: 1 },
      { name: 'Внутренние ушки', points: [P(0.28, 0.17), P(0.34, 0.24), P(0.25, 0.25)], qty: 2 },
    ],
  }),
  pillow({
    id: 'pillow-bear', name: 'Подушка-мишка', summary: 'Подушка-мишка с ушками и мордочкой', defSize: 40, outline: BEAR,
    overlays: [
      { name: 'Мордочка', points: ellipse(0.5, 0.36, 0.19, 0.14), qty: 1 },
      { name: 'Ушки', points: circle(0.28, 0.22, 0.06), qty: 2 },
    ],
  }),
  pillow({
    id: 'pillow-bunny', name: 'Подушка-зайчик', summary: 'Зайчик с длинными ушками', defSize: 45, outline: BUNNY,
    overlays: [
      { name: 'Мордочка', points: ellipse(0.5, 0.36, 0.16, 0.11), qty: 1 },
      { name: 'Ушки внутренние', points: ellipse(0.464, 0.13, 0.02, 0.06), qty: 2 },
    ],
  }),
  pillow({
    id: 'pillow-monstera', name: 'Подушка-лист монстеры', summary: 'Большой лист монстеры — модный акцент на диване', defSize: 50, outline: MONSTERA,
    overlays: [
      { name: 'Прожилки', points: [P(0.5, 0.15), P(0.5, 0.85), P(0.7, 0.5)], qty: 1 },
    ],
    info: {
      fabrics: 'Плотный хлопок, лён, велюр; для накладки прожилок — тёмная ткань или тесьма.',
      notions: 'Наполнитель, нитки в тон, при желании — тесьма для прожилок.',
      steps: [
        'Выкроите лицевую и изнаночную детали листа.',
        'Нашейте прожилки тесьмой или полоской ткани.',
        'Стачайте по контуру, оставив отверстие 10–12 см.',
        'Набейте, зашейте отверстие потайным швом.',
      ],
    },
  }),
  pillow({
    id: 'pillow-oak', name: 'Подушка-лист дуба', summary: 'Фигурный лист с фестонами', defSize: 45, outline: OAK,
    overlays: [{ name: 'Прожилка', points: [P(0.5, 0.2), P(0.5, 0.8)], qty: 1 }],
  }),
  pillow({
    id: 'pillow-leaf', name: 'Подушка-лист (вытянутый)', summary: 'Узкий лист — подходит для валика у спинки', defSize: 50, outline: LEAF,
    overlays: [{ name: 'Центральная прожилка', points: [P(0.5, 0.18), P(0.5, 0.82)], qty: 1 }],
  }),
  pillow({
    id: 'pillow-cloud', name: 'Подушка-облачко', summary: 'Мягкое облако — в детскую или на диван', defSize: 45,
    outline: [
      P(0.22, 0.60), P(0.14, 0.50), P(0.18, 0.36), P(0.32, 0.30), P(0.38, 0.18), P(0.54, 0.14),
      P(0.68, 0.22), P(0.82, 0.28), P(0.88, 0.42), P(0.82, 0.56), P(0.86, 0.70), P(0.72, 0.82),
      P(0.54, 0.86), P(0.36, 0.82), P(0.24, 0.74),
    ],
    overlays: [{ name: 'Щёчки', points: circle(0.5, 0.5, 0.06), qty: 2 }],
  }),
  pillow({
    id: 'pillow-star', name: 'Подушка-звезда', summary: 'Пятиконечная звезда — ёлочный декор и в детскую', defSize: 45,
    outline: Array.from({ length: 40 }, (_, i) => {
      const R = i % 2 === 0 ? 0.44 : 0.2;
      const a = -Math.PI / 2 + (i * Math.PI) / 20;
      return P(0.5 + Math.cos(a) * R, 0.52 + Math.sin(a) * R);
    }),
    overlays: [{ name: 'Серединка', points: circle(0.5, 0.52, 0.16), qty: 1 }],
  }),
  pillow({
    id: 'pillow-heart', name: 'Подушка-сердце', summary: 'Сердце — на 14 февраля или просто так', defSize: 45,
    outline: Array.from({ length: 56 }, (_, i) => {
      const t = (i / 56) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      return P(0.5 + (x / 16) * 0.45, 0.5 + (y / 16) * 0.45);
    }),
    overlays: [{ name: 'Кружево по центру', points: circle(0.5, 0.5, 0.12), qty: 1 }],
  }),
  pillow({
    id: 'pillow-fish', name: 'Подушка-рыбка', summary: 'Рыбка с плавниками — для детской', defSize: 50,
    outline: [
      P(0.10, 0.50), P(0.20, 0.31), P(0.42, 0.22), P(0.64, 0.22), P(0.82, 0.34), P(0.88, 0.50),
      P(0.82, 0.66), P(0.64, 0.78), P(0.42, 0.78), P(0.20, 0.69),
    ],
    overlays: [
      { name: 'Плавник', points: [P(0.42, 0.36), P(0.62, 0.36), P(0.52, 0.24)], qty: 1 },
      { name: 'Хвост', points: [P(0.04, 0.34), P(0.26, 0.5), P(0.04, 0.66)], qty: 1 },
    ],
  }),
];

export default models;
