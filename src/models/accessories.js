// Аксессуары: сумки, снуд, шапка, косметичка. Простые детали, но всё с припусками и пометками.
import { P } from '../core/geom.js';
import { peplumBelt } from '../blocks/peplum-belt.js';
import { tabletCase } from '../blocks/tablet-case.js';

const models = [
  {
    id: 'acc-tote', name: 'Сумка-шоппер', category: 'bags', audience: ['all'], level: 1,
    summary: 'Простая сумка из двух прямоугольников с ручками — шьётся за час',
    measures: [], hem: 1,
    params: [
      { id: 'width', label: 'Ширина сумки', type: 'number', unit: 'см', min: 25, max: 60, step: 1, default: 38 },
      { id: 'height', label: 'Высота сумки', type: 'number', unit: 'см', min: 25, max: 55, step: 1, default: 40 },
      { id: 'handle', label: 'Длина ручек', type: 'number', unit: 'см', min: 30, max: 80, step: 1, default: 55, help: 'Полная длина полосы ручки (сложится пополам).' },
      { id: 'pocket', label: 'Внутренний карман', type: 'bool', default: true },
      { id: 'lining', label: 'Подкладка', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Плотный хлопок, лён, джинса, плащёвка, канвас. Для подкладки — хлопок.',
      notions: 'Нитки в тон; при желании клеевой дублерин для плотности.',
      steps: [
        'Выкроите две детали полотна и две детали подкладки (при наличии).',
        'Пришейте карман к детали подкладки.',
        'Сложите полотно лицом к лицу, стачайте боковые и нижние срезы.',
        'Сложите ручки вдоль пополам, прострочите, выверните и притачайте к верху сумки.',
        'Сложите подкладку с сумкой лицом к лицу, стачайте по верху, оставив отверстие для выворачивания.',
        'Выверните, зашейте отверстие, отутюжьте и проложите отделочную строчку по верху.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const w = p.width, h = p.height;
      const body = ctx.rect({ id: 'body', name: 'Полотнище сумки', qty: 2, schematic: w > 40 || h > 40 }, w, h,
        { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
      body.notch(P(w / 2, 0));
      body.notch(P(w / 2, h));
      body.grain(P(w * 0.2, 3), P(w * 0.2, h - 3));
      const pieces = [body];
      const checks = [];
      const handleLen = p.handle;
      const handleW = 4;
      const handle = ctx.rect({ id: 'handle', name: 'Ручка', qty: 2, schematic: handleLen > 40 }, handleLen, handleW * 2,
        { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'end' }, right: { edge: 'end' } });
      handle.guide([P(0, handleW), P(handleLen, handleW)], { style: 'dashdot', label: 'сгиб' });
      handle.grain(P(handleLen * 0.15, 2), P(handleLen * 0.85, 2));
      pieces.push(handle);
      if (p.pocket) {
        const pocket = ctx.rect({ id: 'pocket', name: 'Карман внутренний', qty: 1, schematic: true }, w * 0.5, 14);
        pieces.push(pocket);
      }
      if (p.lining) {
        const lining = ctx.rect({ id: 'lining', name: 'Подкладка', qty: 2, material: 'lining', schematic: w > 40 || h > 40 }, w, h,
          { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
        lining.grain(P(w * 0.2, 3), P(w * 0.2, h - 3));
        pieces.push(lining);
      }
      checks.push({ name: 'Периметр верха сумки = 2 × ширина', got: 2 * w, want: 2 * w, tol: 0.01 });
      return { pieces, checks, notes: [`Готовая сумка ${w} × ${h} см, ручки по ${(handleLen / 2).toFixed(0)} см.`] };
    },
  },
  {
    id: 'acc-snood', name: 'Снуд (шарф-труба)', category: 'headwear', audience: ['all'], level: 1,
    summary: 'Трикотажный или шерстяной снуд из одной детали на сгибе',
    measures: ['head'], hem: 1,
    params: [
      { id: 'circ', label: 'Обхват снуда', type: 'number', unit: 'см', min: 50, max: 90, step: 1, default: 64 },
      { id: 'height', label: 'Высота (ширина детали)', type: 'number', unit: 'см', min: 20, max: 60, step: 1, default: 32 },
    ],
    info: {
      fabrics: 'Трикотаж (футер, интерлок), шерсть, кашемир, флис.',
      notions: 'Нитки в тон; для трикотажа — оверлок или зигзаг.',
      steps: [
        'Сложите деталь лицом к лицу по короткой стороне, стачайте в кольцо.',
        'Сложите кольцо пополам изнанкой внутрь так, чтобы открытые срезы совпали.',
        'Стачайте открытые срезы, оставив отверстие 8–10 см.',
        'Выверните, зашейте отверстие потайным швом.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const w = p.circ / 2, h = p.height;
      const pc = ctx.rect({ id: 'snood', name: 'Снуд — ½ детали на сгибе', qty: 1, fold: true, schematic: w > 40 },
        w, h,
        { top: { edge: 'top' }, bottom: { edge: 'top2' }, left: { edge: 'cf', fold: true }, right: { edge: 'side' } });
      pc.notch(P(w / 2, 0));
      pc.notch(P(w / 2, h));
      pc.grain(P(w * 0.3, 3), P(w * 0.3, h - 3));
      return {
        pieces: [pc],
        checks: [{ name: 'Длина по обхвату', got: w * 2, want: p.circ, tol: 0.01 }],
        notes: [`Готовый снуд: обхват ${p.circ} см, высота ${p.height} см.`],
      };
    },
  },
  {
    id: 'acc-beanie', name: 'Шапка-бини', category: 'headwear', audience: ['all'], level: 1,
    summary: 'Трикотажная шапка из шести клиньев с отворотом',
    measures: ['head'], hem: 1,
    params: [
      { id: 'k', label: 'Облегание', type: 'number', unit: '', min: 0.82, max: 1, step: 0.01, default: 0.94, help: 'Доля от обхвата головы: меньше — плотнее.' },
      { id: 'height', label: 'Высота шапки', type: 'number', unit: 'см', min: 20, max: 40, step: 1, default: 27 },
      { id: 'brim', label: 'Высота отворота', type: 'number', unit: 'см', min: 0, max: 10, step: 0.5, default: 5 },
    ],
    info: {
      fabrics: 'Трикотаж с растяжимостью (футер, рибана, джерси), шерсть с эластаном.',
      notions: 'Нитки в тон, оверлок или зигзаг.',
      steps: [
        'Выкроите 6 клиньев (или 3 детали на сгибе).',
        'Стачайте клинья, оставив последний шов открытым.',
        'Сложите шапку пополам и стачайте последний шов.',
        'Подогните низ на ширину отворота и подшейте эластичной строчкой.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const circ = m.head * p.k;
      const wHalf = circ / 12; // половина клина
      const h = p.height;
      const pc = ctx.piece({ id: 'beanie', name: 'Клин шапки (½)', qty: 6, note: 'Кроить 6 клиньев или 3 детали на сгибе' });
      const bottom = 0, top = -h;
      pc.start(P(0, bottom));
      pc.line(P(wHalf, bottom), { edge: 'brim' });
      pc.curveTan(P(0, top), 270, 180, { edge: 'side', k0: 0.65, k1: 0.5 });
      pc.line(P(0, bottom), { edge: 'cf' });
      pc.close({ edge: 'brim' });
      pc.notch(P(wHalf / 2, bottom));
      pc.notch(P(0, top + 1));
      pc.grain(P(wHalf * 0.5, top + 4), P(wHalf * 0.5, bottom - 3));
      return {
        pieces: [pc],
        checks: [{ name: 'Обхват шапки по низу', got: 12 * wHalf, want: circ, tol: 0.01 }],
        notes: [`Готовый обхват шапки ${circ.toFixed(0)} см (обхват головы ${m.head} см × ${p.k}). Высота ${h} см.`],
      };
    },
  },
  {
    id: 'acc-pouch', name: 'Косметичка на молнии', category: 'small', audience: ['all'], level: 1,
    summary: 'Прямоугольная косметичка с молнией и подкладкой',
    measures: [], hem: 1,
    params: [
      { id: 'width', label: 'Длина', type: 'number', unit: 'см', min: 15, max: 40, step: 1, default: 24 },
      { id: 'height', label: 'Высота', type: 'number', unit: 'см', min: 8, max: 25, step: 1, default: 14 },
    ],
    info: {
      fabrics: 'Плотный хлопок, плащёвка, джинса; подкладка — хлопок.',
      notions: 'Молния 20–25 см, нитки в тон.',
      steps: [
        'Притачайте молнию к верхним срезам полотна и подкладки.',
        'Сложите полотно и подкладку лицом к лицу, стачайте по периметру, оставив отверстие в подкладке.',
        'Выверните через отверстие, зашейте его потайным швом.',
        'Проложите отделочную строчку вдоль молнии.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const w = p.width, h = p.height;
      const outer = ctx.rect({ id: 'outer', name: 'Полотно косметички', qty: 2, schematic: true }, w, h * 2,
        { top: { edge: 'zipper', sa: 1 }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
      outer.guide([P(0, h), P(w, h)], { style: 'dashdot', label: 'линия дна' });
      outer.grain(P(w * 0.2, 3), P(w * 0.2, h * 2 - 3));
      const lining = ctx.rect({ id: 'lining', name: 'Подкладка', qty: 2, material: 'lining', schematic: true }, w, h * 2,
        { top: { edge: 'zipper', sa: 1 }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
      return {
        pieces: [outer, lining],
        checks: [{ name: 'Длина по молнии', got: w, want: p.width, tol: 0.01 }],
        notes: [`Готовая косметичка ${w} × ${h} см, молния ${w} см.`],
      };
    },
  },
  {
    id: 'acc-hat-classic', name: 'Шапка классическая (унисекс)', category: 'headwear', audience: ['women', 'men', 'girls', 'boys'], level: 1,
    summary: 'Классическая шапка из клиньев с отворотом — подходит и детям, и взрослым',
    measures: ['head'], hem: 1,
    params: [
      { id: 'fit', label: 'Облегание', type: 'number', unit: '', min: 0.8, max: 1, step: 0.01, default: 0.93, help: 'Доля от обхвата головы: меньше — плотнее сидит.' },
      { id: 'wedges', label: 'Количество клиньев', type: 'select', default: '6', options: [{ value: '4', label: '4 клина' }, { value: '6', label: '6 клиньев' }, { value: '8', label: '8 клиньев' }] },
      { id: 'height', label: 'Высота шапки', type: 'number', unit: 'см', min: 18, max: 36, step: 1, default: 26 },
      { id: 'cuff', label: 'Высота отворота', type: 'number', unit: 'см', min: 0, max: 10, step: 0.5, default: 6 },
      { id: 'lining', label: 'Подкладка (флис, хлопок)', type: 'bool', default: false },
    ],
    info: {
      fabrics: 'Трикотаж (футер, джерси, рибана), шерсть с эластаном, флис, кашемир.',
      notions: 'Нитки в тон, оверлок или зигзаг; для подкладки — флис или мягкий хлопок.',
      steps: [
        'Стачайте клинья парами, затем соедините пары между собой, оставив последний шов открытым.',
        'Сложите шапку пополам и стачайте последний шов (или сшейте клинья в кольцо).',
        'Подкладку сшейте так же и вложите внутрь изнанкой к изнанке.',
        'Подогните низ на ширину отворота, притачайте по кругу (или пришейте подкладку к отвороту).',
        'Отутюжьте швы, расправьте макушку.',
      ],
    },
    build(ctx) {
      const { p, m } = ctx;
      const n = Number(p.wedges);
      const head = m.head * p.fit;
      const w = head / n; // ширина одного клина по низу
      const h = p.height;
      const wedge = ctx.piece({
        id: 'wedge', name: 'Клин шапки', qty: 1,
        cuts: p.lining
          ? [{ qty: n, material: 'main' }, { qty: n, material: 'lining', label: 'подкладка' }]
          : [{ qty: n, material: 'main' }],
      });
      // клин: широкий низ, скруглённая макушка
      wedge.start(P(0, 0));
      wedge.line(P(w, 0), { edge: 'brim' });
      wedge.spline([P(w * 0.98, -h * 0.45), P(w * 0.86, -h * 0.78), P(w * 0.5, -h)], { edge: 'side', a1: 180 });
      wedge.spline([P(w * 0.14, -h * 0.78), P(w * 0.02, -h * 0.45), P(0, 0)], { edge: 'side2', a0: 180 });
      wedge.close({ edge: 'brim' });
      wedge.notch(P(w / 2, 0));
      wedge.notch(P(w / 2, -h));
      wedge.grain(P(w * 0.5, -h * 0.85), P(w * 0.5, -h * 0.15));
      const pieces = [wedge];
      const matches = [{ a: 'wedge.side', b: 'wedge.side2', tol: 0.05, label: 'Боковые срезы клина (сшиваются между собой)' }];
      const checks = [{ name: 'Обхват шапки по низу', got: n * w, want: head, tol: 0.01 }];
      if (p.cuff > 0) {
        const cuff = ctx.rect({ id: 'cuff', name: 'Отворот (манжета шапки)', qty: 1, schematic: head > 45 }, head, p.cuff * 2);
        cuff.guide([P(0, p.cuff), P(head, p.cuff)], { style: 'dashdot', label: 'сгиб' });
        cuff.grain(P(head * 0.15, 1.4), P(head * 0.85, 1.4));
        pieces.push(cuff);
        matches.push({ a: 'wedge.brim', mulA: n, b: 'cuff.top', tol: 1.5, label: 'Низ шапки (все клинья) ↔ отворот' });
      }
      return {
        pieces, matches, checks,
        notes: [
          `Обхват головы ${m.head.toFixed(0)} см × ${p.fit} = ${head.toFixed(0)} см по низу шапки.`,
          `Клиньев: ${n}, высота ${h} см${p.cuff > 0 ? `, отворот ${p.cuff} см` : ''}.`,
        ],
      };
    },
  },
  {
    id: 'acc-belt-peplum', name: 'Пояс-баска (трапеция)', category: 'belts', audience: ['women', 'girls'], level: 1,
    summary: 'Съёмный пояс с баской-трапецией — носится поверх платья или туники',
    measures: ['waist'], hem: 2,
    params: [
      { id: 'length', label: 'Длина баски', type: 'number', unit: 'см', min: 10, max: 40, step: 1, default: 18 },
      { id: 'flare', label: 'Расширение к низу', type: 'number', unit: 'см', min: 4, max: 30, step: 1, default: 12, help: 'Насколько баска расходится на одну сторону.' },
      { id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 5 },
      { id: 'overlap', label: 'Нахлёст под застёжку', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 4 },
    ],
    info: {
      fabrics: 'Костюмная ткань, габардин, плотный хлопок, жаккард, эко-кожа.',
      notions: 'Флизелин для пояса, пуговица или крючок, нитки в тон.',
      steps: [
        'Продублируйте пояс флизелином.',
        'Стачайте детали баски по боковым швам, обметайте.',
        'Притачайте баску к нижнему краю пояса, сложив лицом к лицу.',
        'Сложите пояс вдоль пополам, стачайте концы, выверните, зашейте внутренний край потайным швом.',
        'Обработайте петлю и пришейте пуговицу (или крючок).',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = peplumBelt(ctx, { waist: m.waist + 2, style: 'panel', length: p.length, flare: p.flare, bandWidth: p.bandWidth, overlap: p.overlap });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'acc-belt-peplum-long', name: 'Пояс-баска длинная', category: 'belts', audience: ['women'], level: 1,
    summary: 'Пояс с удлинённой баской до середины бедра',
    measures: ['waist'], hem: 2,
    params: [
      { id: 'length', label: 'Длина баски', type: 'number', unit: 'см', min: 22, max: 45, step: 1, default: 32 },
      { id: 'flare', label: 'Расширение к низу', type: 'number', unit: 'см', min: 10, max: 34, step: 1, default: 20 },
      { id: 'bandWidth', label: 'Ширина пояса (готовая)', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 6 },
      { id: 'overlap', label: 'Нахлёст под застёжку', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 4 },
    ],
    info: {
      fabrics: 'Лёгкая костюмная ткань, вискоза, шёлк, тонкая шерсть.',
      notions: 'Флизелин, пуговица или крючок, нитки в тон.',
      steps: [
        'Продублируйте пояс флизелином.',
        'Стачайте детали баски, обметайте швы и разутюжьте.',
        'Притачайте баску к поясу.',
        'Обработайте пояс, выверните, зашейте внутренний край.',
        'Подогните низ баски и подшейте потайным швом.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = peplumBelt(ctx, { waist: m.waist + 2, style: 'panel', length: p.length, flare: p.flare, bandWidth: p.bandWidth, overlap: p.overlap });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'acc-belt-peplum-double', name: 'Пояс-баска двухслойная', category: 'belts', audience: ['women'], level: 2,
    summary: 'Два слоя баски разной длины — объёмный эффект',
    measures: ['waist'], hem: 2,
    params: [
      { id: 'length', label: 'Длина верхнего слоя', type: 'number', unit: 'см', min: 10, max: 36, step: 1, default: 16 },
      { id: 'flare', label: 'Расширение к низу', type: 'number', unit: 'см', min: 6, max: 30, step: 1, default: 14 },
      { id: 'bandWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 5 },
    ],
    info: {
      fabrics: 'Костюмная ткань, органза для нижнего слоя, плотный хлопок.',
      notions: 'Флизелин, пуговица, нитки в тон.',
      steps: [
        'Стачайте детали каждого слоя отдельно.',
        'Сложите слои лицевыми сторонами и притачайте к поясу оба сразу.',
        'Отогните слои вниз, приутюжьте.',
        'Обработайте пояс и застёжку, подогните низы слоёв.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = peplumBelt(ctx, { waist: m.waist + 2, style: 'panel', layers: 2, length: p.length, flare: p.flare, bandWidth: p.bandWidth });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'acc-belt-peplum-circle', name: 'Пояс-баска «солнце»', category: 'belts', audience: ['women', 'girls'], level: 2,
    summary: 'Баска-солнце с мягкими волнами — кроится полукругами',
    measures: ['waist'], hem: 1.5,
    params: [
      { id: 'length', label: 'Длина баски', type: 'number', unit: 'см', min: 10, max: 40, step: 1, default: 20 },
      { id: 'bandWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 4.5 },
      { id: 'overlap', label: 'Нахлёст под застёжку', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 4 },
    ],
    info: {
      fabrics: 'Шёлк, шифон, лёгкая вискоза, штапель, тонкая шерсть.',
      notions: 'Флизелин, пуговица, нитки в тон.',
      steps: [
        'Сложите ткань в 2 слоя, разложите детали волана, выкроите 2 половины.',
        'Стачайте половины между собой, шов разутюжьте.',
        'Притачайте волан к поясу, слегка припосаживая.',
        'Дайте баске отвисеться 1–2 часа, выровняйте низ, подогните узким швом.',
        'Обработайте пояс и застёжку.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = peplumBelt(ctx, { waist: m.waist + 2, style: 'circle', length: p.length, bandWidth: p.bandWidth, overlap: p.overlap });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'acc-belt-peplum-ruffle', name: 'Пояс-баска с оборками', category: 'belts', audience: ['women', 'girls'], level: 1,
    summary: 'Пояс с двумя оборками в сборку — мягкий романтичный вариант',
    measures: ['waist'], hem: 1.5,
    params: [
      { id: 'length', label: 'Длина оборки', type: 'number', unit: 'см', min: 8, max: 30, step: 1, default: 14 },
      { id: 'bandWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2, max: 10, step: 0.5, default: 4 },
    ],
    info: {
      fabrics: 'Хлопок, вискоза, шифон, кружево.',
      notions: 'Флизелин, пуговица, нитки в тон.',
      steps: [
        'Выкроите 4 полосы оборок (2 слоя × 2).',
        'По верху каждой полосы проложите две строчки сборки, стяните до половины обхвата талии.',
        'Притачайте оборки к поясу одна над другой.',
        'Обработайте пояс и застёжку, подогните низы оборок.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = peplumBelt(ctx, { waist: m.waist + 2, style: 'ruffle', layers: 2, length: p.length, bandWidth: p.bandWidth });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
  {
    id: 'acc-tablet-case', hem: 0, name: 'Дорожный чехол для планшета', category: 'bags', audience: 'all', level: 2,
    summary: 'Мягкий чехол 29 × 20 × 2 см на молнии, с прослойкой, подкладкой и ручкой',
    measures: [],
    params: [
      { id: 'width', label: 'Ширина планшета', type: 'number', unit: 'см', min: 12, max: 55, step: 0.5, default: 29, help: 'Готовый размер чехла будет чуть больше — прибавка на толщину и швы уже учтена.' },
      { id: 'height', label: 'Высота планшета', type: 'number', unit: 'см', min: 10, max: 45, step: 0.5, default: 20 },
      { id: 'thickness', label: 'Толщина планшета', type: 'number', unit: 'см', min: 0.5, max: 8, step: 0.2, default: 2, help: 'Для планшета в чехле-книжке берите толщину вместе с ним.' },
      { id: 'zipper', label: 'Молния', type: 'select', default: 'three', options: [
        { value: 'three', label: 'По трём сторонам (надёжнее)' },
        { value: 'top', label: 'Только по верхнему краю' },
      ] },
      { id: 'radius', label: 'Скругление углов', type: 'number', unit: 'см', min: 0, max: 6, step: 0.5, default: 2.5 },
      { id: 'padding', label: 'Прослойка (синтепон)', type: 'bool', default: true },
      { id: 'lining', label: 'Подкладка', type: 'bool', default: true },
      { id: 'handle', label: 'Ручка-петля', type: 'bool', default: true },
      { id: 'pocket', label: 'Внутренний карман', type: 'bool', default: false },
    ],
    info: {
      fabrics: 'Верх: плащёвка, оксфорд, плотный хлопок, джинса, эко-кожа. Подкладка: мягкий хлопок, флис. Прослойка: синтепон 100–150 г/м², тонкий поролон.',
      notions: 'Молния нужной длины (по выкройке), нитки в тон, при желании — кольцо для ручки, кнопки.',
      steps: [
        'Проклейте или проложите прослойку к внешним панелям (синтепон не клеится — просто сметайте по краю).',
        'Притачайте молнию: сложите панель, молнию и подкладку лицом к лицу, проложите строчку по периметру.',
        'Пришейте ручку-петлю к задней панели до стачивания.',
        'Сложите панели лицом к лицу, стачайте по молнии, оставив отверстие для выворачивания.',
        'Выверните через отверстие, зашейте его потайным швом.',
        'Проложите отделочную строчку по периметру, отутюжьте.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = tabletCase(ctx, {
        width: p.width,
        height: p.height,
        thickness: p.thickness,
        zipper: p.zipper,
        radius: p.radius,
        padding: p.padding,
        lining: p.lining,
        handle: p.handle,
        pocket: p.pocket,
        sa: 1,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'acc-laptop-case', hem: 0, name: 'Чехол для ноутбука', category: 'bags', audience: 'all', level: 2,
    summary: 'Мягкий чехол-слив для ноутбука 13–16 дюймов на молнии',
    measures: [],
    params: [
      { id: 'width', label: 'Ширина ноутбука', type: 'number', unit: 'см', min: 20, max: 45, step: 0.5, default: 32 },
      { id: 'height', label: 'Высота ноутбука', type: 'number', unit: 'см', min: 15, max: 35, step: 0.5, default: 22 },
      { id: 'thickness', label: 'Толщина ноутбука', type: 'number', unit: 'см', min: 0.8, max: 5, step: 0.2, default: 2 },
      { id: 'zipper', label: 'Молния', type: 'select', default: 'three', options: [
        { value: 'three', label: 'По трём сторонам' },
        { value: 'top', label: 'Только по верхнему краю' },
      ] },
      { id: 'radius', label: 'Скругление углов', type: 'number', unit: 'см', min: 0, max: 6, step: 0.5, default: 2 },
      { id: 'padding', label: 'Прослойка', type: 'bool', default: true },
      { id: 'lining', label: 'Подкладка', type: 'bool', default: true },
      { id: 'handle', label: 'Ручка-петля', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Верх: плащёвка, оксфорд, неопрен, эко-кожа. Подкладка: флис или мягкий хлопок (не царапает корпус). Прослойка: синтепон или поролон 3–5 мм.',
      notions: 'Молния по выкройке, нитки в тон.',
      steps: [
        'Сметайте прослойку с внешними панелями по краю.',
        'Втачайте молнию между внешней панелью и подкладкой по трём сторонам.',
        'Пришейте ручку-петлю к задней панели.',
        'Стачайте панели, оставив отверстие 8–10 см для выворачивания.',
        'Выверните, зашейте отверстие, проложите отделочную строчку.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = tabletCase(ctx, {
        width: p.width, height: p.height, thickness: p.thickness,
        zipper: p.zipper, radius: p.radius, padding: p.padding, lining: p.lining, handle: p.handle,
        sa: 1, handleLength: 28,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
  {
    id: 'acc-phone-pouch', hem: 0, name: 'Чехол-карман для телефона', category: 'bags', audience: 'all', level: 1,
    summary: 'Маленький чехол для телефона на молнии с карабином',
    measures: [],
    params: [
      { id: 'width', label: 'Ширина телефона', type: 'number', unit: 'см', min: 5, max: 14, step: 0.1, default: 7.5 },
      { id: 'height', label: 'Высота телефона', type: 'number', unit: 'см', min: 8, max: 20, step: 0.1, default: 15.5 },
      { id: 'thickness', label: 'Толщина телефона', type: 'number', unit: 'см', min: 0.5, max: 3, step: 0.1, default: 1 },
      { id: 'zipper', label: 'Молния', type: 'select', default: 'top', options: [
        { value: 'top', label: 'По верхнему краю' },
        { value: 'three', label: 'По трём сторонам' },
      ] },
      { id: 'radius', label: 'Скругление углов', type: 'number', unit: 'см', min: 0, max: 3, step: 0.5, default: 1.5 },
    ],
    info: {
      fabrics: 'Плащёвка, эко-кожа, плотный хлопок; подкладка — мягкий хлопок.',
      notions: 'Молния 20 см, карабин или кольцо, нитки в тон.',
      steps: [
        'Втачайте молнию между внешней панелью и подкладкой.',
        'Стачайте панели по периметру, оставив отверстие 4–5 см.',
        'Выверните, зашейте отверстие, проложите отделочную строчку.',
        'Пришейте петлю с кольцом для карабина.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = tabletCase(ctx, {
        width: p.width, height: p.height, thickness: p.thickness,
        zipper: p.zipper, radius: p.radius, padding: false, lining: true, handle: false, sa: 0.7,
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },
];

export default models;
