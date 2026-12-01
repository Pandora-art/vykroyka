// Одежда и лежанки для животных. Бандаж (пояс) для кобеля при недержании мочи.
//
// Конструкция: полоса, которая обхватывает тело в области живота и застёгивается сверху (на спине).
// Внутри — карман для сменной впитывающей вставки (ткань, вата, готовая прокладка).
// По верхнему краю с обоих концов — вырез под хвост: при нахлёсте вырезы совпадают и образуют отверстие.
//
// Параметры задаются в сантиметрах — измерьте собаку мягкой лентой.

import { petBed } from '../blocks/pets.js';

const models = [
  {
    id: 'pet-male-dog-band',
    name: 'Бандаж для кобеля при недержании',
    category: 'pets',
    audience: 'all',
    level: 1,
    summary: 'Пояс с карманом под сменную вставку, застёжка сверху, вырез вокруг хвоста',
    measures: [],
    hem: 1,
    params: [
      {
        id: 'girth', label: 'Обхват тела (по животу)', type: 'number', unit: 'см', min: 20, max: 120, step: 1, default: 45,
        help: 'Измерьте мягкой лентой вокруг корпуса: по животу (под петлей) и по спине, сразу за рёбрами. Лента должна лежать плотно, но не давить.',
      },
      {
        id: 'bandWidth', label: 'Высота бандажа', type: 'number', unit: 'см', min: 6, max: 20, step: 0.5, default: 11,
        help: 'Высота полосы по телу. Для мелких пород 7–9 см, для средних 10–12, для крупных 13–16.',
      },
      { id: 'overlap', label: 'Нахлёст под застёжку', type: 'number', unit: 'см', min: 4, max: 12, step: 0.5, default: 7, help: 'Сколько концы перекрывают друг друга на спине.' },
      {
        id: 'fastener', label: 'Застёжка', type: 'select', default: 'velcro',
        options: [{ value: 'velcro', label: 'Липучка (удобнее всего)' }, { value: 'snaps', label: 'Кнопки' }, { value: 'buttons', label: 'Пуговицы' }],
      },
      { id: 'tailW', label: 'Ширина выреза под хвост', type: 'number', unit: 'см', min: 4, max: 14, step: 0.5, default: 7, help: 'Ширина отверстия вокруг хвоста (обычно чуть больше толщины хвоста).' },
      { id: 'tailDepth', label: 'Глубина выреза под хвост', type: 'number', unit: 'см', min: 1.5, max: 8, step: 0.5, default: 4 },
      { id: 'padW', label: 'Ширина вставки', type: 'number', unit: 'см', min: 8, max: 24, step: 1, default: 14, help: 'Размер сменной впитывающей вставки.' },
      { id: 'padH', label: 'Высота вставки', type: 'number', unit: 'см', min: 5, max: 16, step: 1, default: 8 },
      { id: 'lining', label: 'Непромокаемая подкладка', type: 'bool', default: true, help: 'Добавляет деталь из плащёвки/мембраны — моча не проходит наружу.' },
    ],
    info: {
      fabrics: 'Внешний слой: плотный хлопок, флис, мягкая плащёвка. Внутренний (к телу): мягкий хлопок или флис. Непромокаемый слой: плащёвка, мембрана, клеёнка. Впитывающая вставка: фланель, байка, махра, вата, готовая урологическая прокладка.',
      notions: 'Липучка (велкро) 2–3 см шириной или кнопки/пуговицы; нитки; при желании — мягкая резинка по краю.',
      steps: [
        'Выкроите основную деталь из внешней ткани и такую же — из мягкой ткани к телу; при желании добавьте непромокаемый слой.',
        'Сложите слои лицом к лицу и стачайте по верхнему и нижнему краю (вырезы под хвост не зашивайте).',
        'Выверните, отутюжьте, проложите отделочную строчку по краям.',
        'Пришейте карман под вставку с внутренней стороны: проложите строчки по разметке, оставив вход с одной стороны (или притачайте клапан).',
        'Пришейте застёжку: липучку — на внешнюю сторону одного конца и внутреннюю другого; кнопки/пуговицы — по разметке.',
        'Вложите вставку в карман, наденьте бандаж, проверьте на собаке: он должен сидеть плотно, но не сдавливать, и не сползать при движении.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const girth = p.girth;
      const H = p.bandWidth;
      const overlap = p.overlap;
      const L = girth + overlap;
      const tw = Math.min(p.tailW, L * 0.3);
      const td = Math.min(p.tailDepth, H * 0.6);

      // Основная деталь: полоса с вырезом под хвост на обоих концах (при нахлёсте вырезы совпадают)
      const band = ctx.piece({
        id: 'band',
        name: 'Основная деталь (полоса)',
        qty: 1,
        note: `Готовая длина по обхвату ${girth} см + нахлёст ${overlap} см`,
      });
      band.start({ x: 0, y: td });
      // вырез под хвост (левый конец)
      band.curveTan({ x: tw / 2, y: 0 }, -80, 0, { edge: 'tailLeft' });
      // верхний край
      band.line({ x: L - tw / 2, y: 0 }, { edge: 'top' });
      // вырез под хвост (правый конец)
      band.curveTan({ x: L, y: td }, 0, 80, { edge: 'tailRight' });
      // правый конец вниз
      band.line({ x: L, y: H }, { edge: 'endRight' });
      // нижний край (сторона живота)
      band.line({ x: 0, y: H }, { edge: 'bottom' });
      // левый конец вверх
      band.close({ edge: 'endLeft' });
      band.grain({ x: L * 0.15, y: H * 0.5 }, { x: L * 0.15, y: H * 0.5 }); // заменим ниже
      band.grainLine = { a: { x: L * 0.12, y: H * 0.5 }, b: { x: L * 0.85, y: H * 0.5 } };

      // разметка кармана под вставку (по центру живота, у нижнего края)
      const pw = Math.min(p.padW + 2, L * 0.6);
      const ph = Math.min(p.padH + 2, H - 1.5);
      const px = L / 2 - pw / 2;
      const py = H - ph - 0.8;
      band.guide([{ x: px, y: py }, { x: px + pw, y: py }, { x: px + pw, y: H - 0.8 }, { x: px, y: H - 0.8 }, { x: px, y: py }], { style: 'dash', label: 'карман' });
      band.text({ x: px + pw / 2, y: py + ph * 0.55 }, 'карман для вставки', { size: 0.34 });
      // разметка концов под застёжку
      const fa = p.fastener === 'velcro' ? 'липучка' : p.fastener === 'snaps' ? 'кнопки' : 'пуговицы';
      band.guide([{ x: 0.6, y: 1.2 }, { x: overlap - 0.4, y: 1.2 }, { x: overlap - 0.4, y: H - 1.2 }, { x: 0.6, y: H - 1.2 }, { x: 0.6, y: 1.2 }], { style: 'dot', label: fa });
      band.guide([{ x: L - overlap + 0.4, y: 1.2 }, { x: L - 0.6, y: 1.2 }, { x: L - 0.6, y: H - 1.2 }, { x: L - overlap + 0.4, y: H - 1.2 }, { x: L - overlap + 0.4, y: 1.2 }], { style: 'dot', label: fa });
      band.text({ x: overlap / 2 + 0.2, y: H * 0.5 }, fa, { size: 0.3, angle: -90 });
      band.text({ x: L - overlap / 2 - 0.2, y: H * 0.5 }, fa, { size: 0.3, angle: -90 });
      band.text({ x: tw / 2 + 0.6, y: td + 1.2 }, 'вырез под хвост', { size: 0.3 });
      band.text({ x: L / 2 + 6, y: H * 0.35 }, 'сторона живота (низ)', { size: 0.28 });

      const pieces = [band];

      // подкладка (мягкая ткань к телу / непромокаемый слой) — та же форма
      const soft = ctx.piece({ id: 'soft', name: 'Подкладка (мягкая ткань к телу)', qty: 1, material: 'lining', note: 'Та же форма, что основная деталь' });
      soft.start({ x: 0, y: td });
      soft.curveTan({ x: tw / 2, y: 0 }, -80, 0, { edge: 'tailLeft' });
      soft.line({ x: L - tw / 2, y: 0 }, { edge: 'top' });
      soft.curveTan({ x: L, y: td }, 0, 80, { edge: 'tailRight' });
      soft.line({ x: L, y: H }, { edge: 'endRight' });
      soft.line({ x: 0, y: H }, { edge: 'bottom' });
      soft.close({ edge: 'endLeft' });
      soft.grainLine = { a: { x: L * 0.12, y: H * 0.5 }, b: { x: L * 0.85, y: H * 0.5 } };
      pieces.push(soft);

      // карман под вставку — прямоугольник, складывается по нижнему краю
      const pocket = ctx.rect(
        { id: 'pocket', name: 'Карман для вставки', qty: 1, schematic: pw > 30, note: `Вход с одной стороны, готовый размер ${pw.toFixed(0)} × ${ph.toFixed(0)} см` },
        pw, ph * 2,
        { top: { edge: 'entry' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'side' }, right: { edge: 'side' } },
      );
      pocket.guide([{ x: 0, y: ph }, { x: pw, y: ph }], { style: 'dashdot', label: 'сгиб' });
      pocket.grainLine = { a: { x: pw * 0.5, y: 1 }, b: { x: pw * 0.5, y: ph * 2 - 1 } };
      pieces.push(pocket);

      // выкройка вставки (меняется, вырезается из ткани или ваты)
      const pad = ctx.rect(
        { id: 'pad', name: 'Вставка (сменная)', qty: 1, schematic: p.padW > 22, material: 'main', note: 'Фланель, байка, махра или вата; менять по мере загрязнения' },
        Math.min(p.padW, L * 0.6), Math.min(p.padH, H - 1.5),
        { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } },
      );
      pad.grainLine = { a: { x: 2, y: Math.min(p.padH, H - 1.5) * 0.5 }, b: { x: Math.min(p.padW, L * 0.6) - 2, y: Math.min(p.padH, H - 1.5) * 0.5 } };
      pieces.push(pad);

      const checks = [
        { name: 'Готовый обхват (длина минус нахлёст)', got: L - overlap, want: girth, tol: 0.5 },
        { name: 'Вырез под хвост не шире полосы', got: tw, want: Math.min(tw, L * 0.3), tol: 0.01 },
      ];
      const matches = [
        { a: 'band.tailLeft', b: 'band.tailRight', tol: 0.2, label: 'Вырезы под хвост совпадают при нахлёсте' },
        { a: 'band.top', b: 'soft.top', tol: 0.2, label: 'Основная деталь ↔ подкладка (верх)' },
      ];
      const notes = [
        `Готовая длина бандажа ${girth} см, высота ${H} см, нахлёст ${overlap} см.`,
        `Вставка ${Math.min(p.padW, L * 0.6).toFixed(0)} × ${Math.min(p.padH, H - 1.5).toFixed(0)} см — удобны готовые урологические прокладки или сложенная в 3–4 слоя фланель/вата.`,
        'При нахлёсте концов вырезы под хвост совпадают — получается отверстие вокруг хвоста, а застёжка остаётся сверху.',
        'Меняйте вставку каждые 3–6 часов и сразу после загрязнения; при раздражении кожи — чаще и с мягким очищением.',
      ];
      return { pieces, checks, matches, notes };
    },
  },
  {
    id: 'pet-bed-waterproof', name: 'Лежанка-трансформер 100×80 (двусторонняя)', category: 'pets', audience: 'all', level: 2,
    summary: 'Двусторонняя водоотталкивающая лежанка со съёмными бортиками — для мелких, средних и крупных пород',
    measures: [], hem: 2,
    params: [
      { id: 'length', label: 'Длина лежанки', type: 'number', unit: 'см', min: 40, max: 160, step: 5, default: 100 },
      { id: 'width', label: 'Ширина лежанки', type: 'number', unit: 'см', min: 30, max: 140, step: 5, default: 80 },
      { id: 'sideH', label: 'Высота бортика', type: 'number', unit: 'см', min: 0, max: 35, step: 1, default: 15, help: '0 — плоский коврик без бортов.' },
      { id: 'waterproof', label: 'Водонепроницаемый слой', type: 'bool', default: true },
      { id: 'reversible', label: 'Двусторонняя (мягкая сторона снизу)', type: 'bool', default: true },
      { id: 'bolsterZip', label: 'Бортики на разъёмной молнии', type: 'bool', default: true, help: 'Снимаются — получается коврик или «софа».' },
      { id: 'handle', label: 'Ручка для переноски', type: 'bool', default: false },
    ],
    info: {
      fabrics: 'Верх: плащёвка, оксфорд 600D, ткань с водоотталкивающей пропиткой. Низ: плюш, флис, искусственный мех. Прокладка: поролон 2–3 см или синтепон 300 г/м². Водонепроницаемый слой: клеёнка, мембрана, плащёвка.',
      notions: 'Разъёмная молния по периметру (2 длины + 2 ширины), нитки, при желании — ручка-лямка и антискользящие наклейки снизу.',
      steps: [
        'Проложите прокладку между верхней панелью и водонепроницаемым слоем, сметайте по краю.',
        'Стачайте верхнюю панель с нижней по периметру, оставив отверстие 15 см для выворачивания.',
        'Выверните, расправьте поролон, зашейте отверстие потайным швом.',
        'Сшейте бортики: сложите каждый вдоль, стачайте торцы, набейте наполнителем.',
        'Втачайте разъёмную молнию — по одной части на борт и на панель, чтобы борта снимались.',
        'Проверьте: верх должен быть натянут без складок, борта держать форму.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      const r = petBed(ctx, {
        length: p.length, width: p.width, sideH: p.sideH,
        waterproof: p.waterproof, reversible: p.reversible, bolsterZip: p.bolsterZip, handle: p.handle,
      });
      return { pieces: r.pieces, checks: r.checks, matches: r.matches, notes: r.notes };
    },
  },
];

export default models;
