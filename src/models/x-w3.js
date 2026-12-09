// W3: женские топы, блузки, трикотаж (свитшот, худи) и верхняя одежда (болеро, пончо, кейп, стёганый жилет).
// Модели: top-tunic, top-wrap, top-kimono-blouse, top-shell, top-bardot, top-tank-knit,
//         knit-sweatshirt-women, knit-hoodie-women, outer-bolero, outer-poncho, outer-cape, outer-quilted-vest.
// Блоки: src/blocks/w3-body.js, w3-sleeve.js, w3-tops.js, w3-parts.js, w3-outer.js.
import { P, clamp } from '../core/geom.js';
import { w3Bodice } from '../blocks/w3-body.js';
import { wrapTop, kimonoBlouse, bardotTop, w3Sleeve } from '../blocks/w3-tops.js';
import { neckFacing, ribBand, strip, hood, kangarooPocket, slashPocketBag, quiltLines, layered } from '../blocks/w3-parts.js';
import { bolero, poncho, cape } from '../blocks/w3-outer.js';
import { standCollar } from '../blocks/mens.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase, waistEase, hipEase } from '../blocks/ease.js';

const FABRIC_KIND = { woven: 'woven', stretch: 'stretch', knit: 'knit' };
const MEAS_W = ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'];

const SLEEVES = [
  { value: 'none', label: 'Без рукава' },
  { value: 'short', label: 'Короткий' },
  { value: 'elbow', label: 'До локтя' },
  { value: 'threequarter', label: '3/4' },
  { value: 'long', label: 'Длинный' },
];

/** Накладной карман — прямоугольник с подгибом по верхнему краю. */
function patchPocket(ctx, { id = 'pocket', name = 'Карман накладной', w, h }) {
  const pc = ctx.rect(
    { id, name, qty: 2, note: 'Верхний край подогнуть, боковые срезы подогнуть и настрочить' },
    w, h,
    { top: { edge: 'top', kind: 'hem', sa: 3 }, bottom: { edge: 'bottom', kind: 'hem', sa: 1 }, left: { edge: 'side', kind: 'hem', sa: 1 }, right: { edge: 'side', kind: 'hem', sa: 1 } },
  );
  pc.guide([P(0, h - 1), P(w, h - 1)], { style: 'dot' });
  pc.grain(P(w * 0.5, 4), P(w * 0.5, h - 4));
  pc.notch(P(w * 0.5, 0));
  return pc;
}



const SW_SLEEVES = [
  { value: 'short', label: 'Короткий' },
  { value: 'threequarter', label: '3/4' },
  { value: 'long', label: 'Длинный' },
];

/** Прибавки для прямого силуэта: талия и бёдра равны обхвату груди, чтобы боковой шов шёл прямо. */
const straight = (m, eChest) => ({ eWaist: m.bust + eChest - m.waist, eHip: m.bust + eChest - m.hip });

/** Общая сборка свитшота и худи: тело + рукав + резинки. */
function buildSweat(ctx, { hooded }) {
  const { m, p } = ctx;
  const fabric = FABRIC_KIND[p.fabric] || 'knit';
  const eChest = chestEase('sweat', p.fit, fabric) + (p.drop > 4 ? 2 : 0);
  const zip = hooded && p.closure === 'zip';
  const ribH = p.ribH;
  const ribOn = p.ribHem;
  const bodyEnd = ribOn ? p.length - ribH : p.length;
  const r = w3Bodice(ctx, {
    eChest,
    ...straight(m, eChest),
    hemY: bodyEnd,
    darts: false,
    sideAt: 0.5,
    dropShoulder: p.drop,
    underDrop: Math.max(0, p.drop * 0.75),
    neckFront: m.neck / 6 + (hooded ? 5.5 : 4),
    neckHalfAdd: hooded ? 1 : 0.6,
    frontMode: zip ? 'pair' : 'fold',
    cfSA: 1.5,
  });
  const pieces = [r.back, ...r.fronts];
  const matches = [...r.matches];
  const checks = [...r.checks];
  const notes = [...r.notes];
  const front = r.fronts[0];
  const d = r.dims;

  // рукав и манжета
  const cuffH = p.cuffH;
  const hemFlat = Math.max(12, (m.wrist + 13) / 2);
  const sl = w3Sleeve(ctx, {
    armBack: d.armBack, armFront: d.armFront,
    kind: p.sleeve, fabric: 'knit',
    upperArm: m.upperArm, wrist: m.wrist, armLength: m.armLength,
    widthEase: 9, hemWidth: p.cuffs ? hemFlat : undefined,
    lengthAdj: p.cuffs ? -cuffH : 0,
    capEase: 1.2,
  });
  pieces.push(sl.piece);
  matches.push(...sl.matches);
  checks.push(...sl.checks);
  notes.push(...sl.notes);
  const RATIO = 0.8;
  if (p.cuffs) {
    const circ = sl.dims.hemW * 2;
    const cuff = ribBand(ctx, { id: 'cuff', name: 'Манжета-рибана', len: circ * RATIO, h: cuffH, qty: 2 });
    pieces.push(cuff);
    matches.push({ a: 'sleeve.hem', mulA: 2, b: 'cuff.top', ratio: RATIO, tol: 1.5, label: 'Манжета ↔ низ рукава (с растяжением)' });
    notes.push(`Манжета: ${(circ * RATIO).toFixed(1)} × ${cuffH * 2} см (в готовом виде ${cuffH} см), кроить 2 шт.`);
  }

  // резинка по низу
  if (ribOn) {
    const hemCirc = zip
      ? 2 * (r.back.edgeLen('hem') + front.edgeLen('hem'))
      : 2 * (r.back.edgeLen('hem') + front.edgeLen('hem'));
    const band = ribBand(ctx, { id: 'hemband', name: 'Пояс-рибана по низу', len: hemCirc * RATIO, h: ribH, qty: 1 });
    pieces.push(band);
    matches.push({ a: ['front.hem', 'back.hem'], mulA: 2, b: 'hemband.top', ratio: RATIO, tol: 2, label: 'Пояс-рибана ↔ низ изделия (с растяжением)' });
    notes.push(`Пояс-рибана: ${(hemCirc * RATIO).toFixed(0)} × ${ribH * 2} см (в готовом виде ${ribH} см).`);
  }

  // горловина: резинка (свитшот) или капюшон (худи)
  const neckLen = front.edgeLen('neck') + r.back.edgeLen('neck');
  if (!hooded) {
    const nb = ribBand(ctx, { id: 'neckband', name: 'Горловина-рибана', len: neckLen * 2 * RATIO, h: p.neckBand, qty: 1 });
    pieces.push(nb);
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neckband.top', ratio: RATIO, tol: 1.5, label: 'Горловина-рибана ↔ вырез (с растяжением)' });
    notes.push(`Горловина-рибана: ${(neckLen * 2 * RATIO).toFixed(0)} × ${p.neckBand * 2} см.`);
  }
  return { r, pieces, matches, checks, notes, neckLen, zip, RATIO, d, front, eChest };
}


const modelsA = [
  // ─────────────────────────────── туника ───────────────────────────────
  {
    id: 'top-tunic', name: 'Туника', category: 'tops', audience: ['women'], level: 2,
    summary: 'Свободная туника до середины бедра: V-вырез, боковые разрезы, накладные карманы, рукав 3/4',
    measures: MEAS_W, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 68, max: 108, step: 1, default: (m) => Math.round(m.backLength + 34), help: 'Туника обычно прикрывает бёдра: от плеча вниз 75–90 см.' },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'threequarter' },
      { id: 'neckDepth', label: 'Глубина V-выреза', type: 'number', unit: 'см', min: 3, max: 20, step: 0.5, default: 11, help: 'От линии основания шеи вниз по середине переда.' },
      { id: 'slit', label: 'Боковой разрез', type: 'number', unit: 'см', min: 0, max: 32, step: 1, default: 16, help: 'Высота разреза от низа по боковому шву — для свободы шага.' },
      { id: 'pockets', label: 'Накладные карманы', type: 'bool', default: true },
      { id: 'belt', label: 'Пояс-кушак', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Лён, хлопок, вискоза, штапель, лёгкая костюмная ткань, рогожка. Для струящейся туники — вискоза и тенсел.',
      notions: 'Нитки в тон, клеевой флизелин для обтачки горловины, 2 пуговицы 12 мм (по желанию, для разреза по низу спинки).',
      steps: [
        'Продублируйте обтачку горловины флизелином, выкроите косую бейку для V-выреза.',
        'Стачайте плечевые швы, обметайте, разутюжьте.',
        'Обработайте V-вырез обтачкой или косой бейкой, уголок выреза надсеките у вершины.',
        'Втачайте рукава в проймы, совмещая надсечки (1 — перед, 2 — спинка), припосаживая окат.',
        'Стачайте боковые швы и швы рукавов одной строчкой, оставив ниже метки незашитый разрез.',
        'Обметайте срезы разреза и подшейте их потайным швом на 1 см.',
        'Настрочите карманы: подогните верхний край, заметайте, настрочите по трём сторонам.',
        'Подогните низ изделия и низ рукавов, прострочите, приутюжьте.',
        'Из остатка ткани сшейте пояс-кушак: сложите вдоль, стачайте, выверните, заутюжьте.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = FABRIC_KIND[p.fabric] || 'woven';
      const r = w3Bodice(ctx, {
        eChest: chestEase('top', p.fit, fabric) + 2,
        eWaist: waistEase(p.fit, fabric) + 4,
        eHip: hipEase('dress', p.fit, fabric) + 2,
        hemY: p.length,
        darts: p.fit !== 'loose',
        neckFront: p.neckDepth,
        neckV: true,
        sideSlit: p.slit,
      });
      const pieces = [r.back, ...r.fronts];
      const matches = [...r.matches];
      const checks = [...r.checks];
      const notes = [...r.notes];

      {
        const nf = neckFacing(ctx, { refs: ['front.neck', 'back.neck'], len: 2 * (r.fronts[0].edgeLen('neck') + r.back.edgeLen('neck')) });
        pieces.push(nf.piece);
        matches.push(nf.match);
      }
      if (p.sleeve !== 'none') {
        const sl = w3Sleeve(ctx, {
          armBack: r.dims.armBack, armFront: r.dims.armFront,
          kind: p.sleeve, fabric,
          upperArm: m.upperArm, wrist: m.wrist, armLength: m.armLength,
        });
        pieces.push(sl.piece);
        matches.push(...sl.matches);
        checks.push(...sl.checks);
        notes.push(...sl.notes);
      }
      if (p.pockets) {
        pieces.push(patchPocket(ctx, { w: 17, h: 19 }));
        notes.push('Карманы накладные 17×19 см, настрачиваются на 10 см ниже линии груди, на 8 см от бокового шва.');
      }
      if (p.belt) {
        const len = Math.round(m.waist + 90);
        const belt = ctx.rect(
          { id: 'belt', name: 'Пояс-кушак', qty: 1, schematic: true, note: `Длина ${len} см, ширина 8 см` },
          len, 8,
          { top: { edge: 'top', kind: 'hem', sa: 1 }, bottom: { edge: 'bottom', kind: 'hem', sa: 1 }, left: { edge: 'end', kind: 'hem', sa: 1 }, right: { edge: 'end', kind: 'hem', sa: 1 } },
        );
        belt.grain(P(len * 0.2, 4), P(len * 0.8, 4));
        pieces.push(belt);
        notes.push(`Пояс-кушак: ${len}×8 см, края подогнуты на 1 см.`);
      }
      notes.push(`Готовый обхват по груди ${(m.bust + chestEase('top', p.fit, fabric) + 2).toFixed(0)} см, длина от плеча ${p.length} см.`);
      return { pieces, matches, checks, notes };
    },
  },

  // ───────────────────────────── топ с запахом ─────────────────────────────
  {
    id: 'top-wrap', name: 'Топ с запахом', category: 'tops', audience: ['women'], level: 2,
    summary: 'Прилегающий топ с запахом и кушаком: полы заходят одна на другую, V-вырез',
    measures: MEAS_W, hem: 1.5,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 40, max: 75, step: 1, default: (m) => Math.round(m.backLength + 16), help: 'До линии бёдер или чуть ниже.' },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'fitted', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'short' },
      { id: 'vDepth', label: 'Глубина запаха', type: 'number', unit: 'см', min: 6, max: 26, step: 0.5, default: 15, help: 'На какой глубине от линии шеи полы перекрещиваются посередине переда. Меньше — закрытее.' },
      { id: 'sashWidth', label: 'Ширина кушака', type: 'number', unit: 'см', min: 4, max: 14, step: 0.5, default: 9 },
      { id: 'sash', label: 'Кушак в комплекте', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Вискоза, шёлк, тонкий трикотаж, креп, лён с вискозой — ткань должна мягко драпироваться.',
      notions: 'Нитки в тон, клеевой флизелин для обтачки горловины спинки, косая бейка для края запаха.',
      steps: [
        'Продублируйте обтачку горловины спинки, стачайте плечевые швы полочек со спинкой.',
        'Обработайте горловину спинки обтачкой, выверните, приутюжьте.',
        'Втачайте рукава (если есть), совместив надсечки оката с проймой.',
        'Стачайте боковые швы и швы рукавов, обметайте, разутюжьте.',
        'Обработайте край запаха косой бейкой или узким подгибом с прокладкой — край должен держать форму.',
        'Сметайте полы внахлёст, примерьте, уточните глубину выреза.',
        'Подогните низ топа, проложите потайной шов или зигзаг.',
        'Сшейте кушак: сложите вдоль лицом внутрь, стачайте длинные срезы и один короткий, выверните, заутюжьте.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = FABRIC_KIND[p.fabric] || 'woven';
      const r = wrapTop(ctx, {
        eChest: chestEase('top', p.fit, fabric),
        eWaist: waistEase(p.fit, fabric),
        eHip: hipEase('dress', p.fit, fabric),
        hemY: p.length,
        darts: true,
        vDepth: p.vDepth,
        sash: p.sash,
        sashWidth: p.sashWidth,
      });
      const pieces = [...r.pieces];
      const matches = [...r.matches];
      const checks = [...r.checks];
      const notes = [...r.notes];
      {
        const back = r.pieces.find((x) => x.id === 'back');
        const nf = neckFacing(ctx, { refs: ['back.neck'], len: 2 * back.edgeLen('neck'), id: 'neckfacing', name: 'Косая обтачка горловины спинки' });
        pieces.push(nf.piece);
        matches.push(nf.match);
      }
      if (p.sleeve !== 'none') {
        const sl = w3Sleeve(ctx, {
          armBack: r.dims.armBack, armFront: r.dims.armFront,
          kind: p.sleeve, fabric,
          upperArm: m.upperArm, wrist: m.wrist, armLength: m.armLength,
        });
        pieces.push(sl.piece);
        matches.push(...sl.matches);
        checks.push(...sl.checks);
        notes.push(...sl.notes);
      }
      return { pieces, matches, checks, notes };
    },
  },

  // ───────────────────────── блузка-кимоно ─────────────────────────
  {
    id: 'top-kimono-blouse', name: 'Блузка-кимоно', category: 'tops', audience: ['women'], level: 2,
    summary: 'Блузка с цельнокроеным рукавом-кимоно: плечо переходит в рукав, шов только снизу',
    measures: MEAS_W, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 52, max: 88, step: 1, default: (m) => Math.round(m.backLength + 14) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'loose', options: [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'neckDepth', label: 'Глубина выреза переда', type: 'number', unit: 'см', min: 8, max: 24, step: 0.5, default: 16, help: 'Меньше 13 см — голова не пройдёт, потребуется разрез.' },
      { id: 'sleeveOut', label: 'Длина рукава от плеча', type: 'number', unit: 'см', min: 16, max: 46, step: 1, default: (m) => Math.round(m.armLength * 0.6), help: 'Кимоно-рукав короткий и широкий: до локтя или чуть ниже.' },
      { id: 'sleeveHeight', label: 'Высота рукава (устье)', type: 'number', unit: 'см', min: 14, max: 30, step: 1, default: 20, help: 'Глубина рукава: чем больше, тем шире и свободнее рукав.' },
      { id: 'sleeveSlope', label: 'Наклон рукава', type: 'number', unit: 'градусы', min: 0, max: 22, step: 1, default: 9, help: '0 — рукав строго горизонтально (как в кимоно), больше — рукав опущен вниз.' },
      { id: 'sash', label: 'Пояс-кушак', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Лён, хлопок, вискоза, шёлк-сырец, тонкая шерсть, крепдешин. Ткань не должна быть слишком плотной — рукав мягкий.',
      notions: 'Нитки в тон, косая бейка для обработки устья рукава и горловины, клеевой флизелин для обтачки горловины.',
      steps: [
        'Продублируйте обтачку горловины, стачайте плечевые швы — они переходят в верх рукава.',
        'Стачайте шов рукава снизу: от подмышки к устью, не доходя 1 см до устья (оставьте разрез).',
        'Стачайте боковые швы от подмышки до низа.',
        'Обработайте горловину обтачкой или косой бейкой, надсеките припуски в уголках.',
        'Обработайте устье рукава косой бейкой или узким швом вподгибку с закрытым срезом.',
        'Подогните низ изделия на 2 см, прострочите, приутюжьте.',
        'Отстрочите шов рукава и боковой шов отделочной строчкой по желанию.',
        'Сшейте пояс-кушак и отутюжьте изделие через влажную ткань.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = FABRIC_KIND[p.fabric] || 'woven';
      const r = kimonoBlouse(ctx, {
        eChest: chestEase('top', p.fit, fabric) + 6,
        hemY: p.length,
        neckFront: p.neckDepth,
        sleeveOut: p.sleeveOut,
        sleeveHeight: p.sleeveHeight,
        sleeveSlope: p.sleeveSlope,
        sash: p.sash,
      });
      const notes = [...r.notes, `Обхват изделия по линии груди ${(m.bust + chestEase('top', p.fit, fabric) + 6).toFixed(0)} см, длина ${p.length} см.`];
      const nf = neckFacing(ctx, { refs: ['front.neck', 'back.neck'], len: 2 * (r.pieces[1].edgeLen('neck') + r.pieces[0].edgeLen('neck')) });
      return { pieces: [...r.pieces, nf.piece], matches: [...r.matches, nf.match], checks: r.checks, notes };
    },
  },

  // ───────────────────────── блузка без рукавов ─────────────────────────
  {
    id: 'top-shell', name: 'Блузка без рукавов', category: 'tops', audience: ['women'], level: 2,
    summary: 'Блузка-безрукавка со стойкой, вытачками и боковыми разрезами',
    measures: MEAS_W, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 52, max: 82, step: 1, default: (m) => Math.round(m.backLength + 20) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'semi', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'collarHeight', label: 'Высота стойки', type: 'number', unit: 'см', min: 2.5, max: 6, step: 0.5, default: 3.5 },
      { id: 'slit', label: 'Боковой разрез', type: 'number', unit: 'см', min: 0, max: 20, step: 1, default: 8 },
      { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: true },
      { id: 'backSlit', label: 'Разрез по спинке под пуговицу', type: 'bool', default: true, help: 'Разрез 12 см по середине спинки от горловины — чтобы пройти голове под стойку.' },
    ],
    info: {
      fabrics: 'Плотный хлопок, лён, вискоза, костюмная ткань, тонкая шерсть.',
      notions: 'Нитки в тон, клеевой флизелин для стойки и обтачек, 1 пуговица 10 мм и петля для разреза спинки.',
      steps: [
        'Продублируйте стойку и обтачки пройм флизелином.',
        'Стачайте вытачки на переде и спинке, заутюжьте к середине.',
        'Стачайте плечевые швы, разутюжьте.',
        'Обработайте проймы обтачками, надсеките припуски в закруглениях, отстрочите.',
        'Обработайте разрез спинки обтачкой, обметайте, сделайте петлю.',
        'Втачайте стойку: нижний срез вметайте в горловину, стачайте, отогните, проложите отделочную строчку.',
        'Стачайте боковые швы до метки разреза, обметайте, разутюжьте.',
        'Подшейте срезы боковых разрезов, подогните низ, пришейте пуговицу.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = FABRIC_KIND[p.fabric] || 'woven';
      const r = w3Bodice(ctx, {
        eChest: chestEase('top', p.fit, fabric),
        eWaist: waistEase(p.fit, fabric),
        eHip: hipEase('dress', p.fit, fabric),
        hemY: p.length,
        darts: p.darts,
        neckFront: m.neck / 6 + 4,
        shoulderInset: 1.2,
        underDrop: 1.5,
        sideSlit: p.slit,
      });
      const pieces = [r.back, ...r.fronts];
      const matches = [...r.matches];
      const checks = [...r.checks];
      const notes = [...r.notes];

      // обтачки пройм
      const armLen = r.dims.armFront + r.dims.armBack;
      const armFacing = ctx.rect(
        { id: 'armfacing', name: 'Косая обтачка проймы', qty: 2, schematic: true, material: 'main', note: `Длина ${Math.round(armLen)} см, ширина 5 см; кроить по косой, продублировать флизелином` },
        Math.round(armLen), 5,
        { top: { edge: 'top' }, bottom: { edge: 'bottom', kind: 'hem', sa: 1 }, left: { edge: 'end', kind: 'hem', sa: 1 }, right: { edge: 'end', kind: 'hem', sa: 1 } },
      );
      armFacing.grain(P(8, 0.5), P(12, 4.5)); // по косой: нить под 45° к полосе
      pieces.push(armFacing);
      matches.push({ a: ['front.armhole', 'back.armhole'], b: 'armfacing.top', tol: 1.6, label: 'Обтачка проймы ↔ пройма' });

      // стойка
      const front = r.fronts[0];
      const neckLen = (front.edgeLen('neck') + r.back.edgeLen('neck')) * 2;
      const col = standCollar(ctx, { neckLen, height: p.collarHeight, frontGap: 1, id: 'collar', name: 'Воротник-стойка' });
      pieces.push(col);
      matches.push({ a: 'collar.neckline', b: ['front.neck', 'back.neck'], mulB: 2, ease: 3, tol: 3, label: 'Стойка ↔ горловина' });
      matches.push({ a: 'collar.neckline', b: 'collar.top', tol: 4, label: 'Стойка: нижний ↔ верхний срез' });
      notes.push(`Стойка: длина по нижнему срезу ${Math.round(neckLen)} см, высота ${p.collarHeight} см.`);

      if (p.backSlit) {
        const slitLen = 13;
        r.back.guide([P(0, 0), P(0, slitLen)], { style: 'dashdot', label: 'разрез 13 см' });
        const facing = ctx.rect(
          { id: 'neckfacing', name: 'Обтачка разреза спинки', qty: 1, schematic: true, note: 'Продублировать флизелином; притачать к разрезу и вывернуть' },
          5, slitLen + 2,
          { top: { kind: 'hem', sa: 1 }, bottom: { kind: 'hem', sa: 1 }, left: { kind: 'hem', sa: 1 }, right: { kind: 'hem', sa: 1 } },
        );
        facing.grain(P(2.5, 3), P(2.5, slitLen - 1));
        pieces.push(facing);
        notes.push('Разрез по середине спинки 13 см от горловины вырезается после кроя; обрабатывается обтачкой и закрывается на пуговицу.');
      }
      notes.push(`Готовый обхват по груди ${(m.bust + chestEase('top', p.fit, fabric)).toFixed(0)} см, по талии — по вытачкам.`);
      return { pieces, matches, checks, notes };
    },
  },

  // ───────────────────── топ с открытыми плечами ─────────────────────
  {
    id: 'top-bardot', name: 'Топ с открытыми плечами', category: 'tops', audience: ['women'], level: 2,
    summary: 'Топ бандо с открытыми плечами: кулиска с резинкой по верху и волан',
    measures: MEAS_W, hem: 1.5,
    params: [
      { id: 'length', label: 'Длина от верхнего края', type: 'number', unit: 'см', min: 22, max: 62, step: 1, default: (m) => Math.round(m.backLength - 6), help: 'От линии резинки до низа: 22–30 см — короткий топ, 40–55 см — до бёдер.' },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'semi', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'casing', label: 'Ширина кулиски', type: 'number', unit: 'см', min: 1.5, max: 4.5, step: 0.5, default: 2.5, help: 'Кулиска по верхнему краю под резинку.' },
      { id: 'frill', label: 'Волан по верху', type: 'bool', default: true },
      { id: 'frillHeight', label: 'Высота волана', type: 'number', unit: 'см', min: 5, max: 22, step: 1, default: 11 },
      { id: 'gather', label: 'Посадка волана', type: 'number', unit: '×', min: 1.15, max: 2.4, step: 0.05, default: 1.6, help: 'Во сколько раз ткань волана длиннее верхнего края.' },
    ],
    info: {
      fabrics: 'Хлопок с эластаном, вискоза, шёлк, лёгкий лён, трикотаж средней плотности.',
      notions: 'Резинка 1–2 см шириной (длина — обхват груди минус 4–6 см), нитки в тон, косая бейка для волана.',
      steps: [
        'Стачайте боковые швы, обметайте, разутюжьте.',
        'Обработайте верхний край: подогните на ширину кулиски плюс 1 см, проложите строчку, оставив отверстие.',
        'Вденьте резинку, отрегулируйте посадку, зашейте отверстие.',
        'Соберите волан двумя строчками по верхнему срезу до длины верхнего края.',
        'Притачайте волан к верхнему краю поверх кулиски, отогните вверх, отстрочите.',
        'Обработайте нижний край узким подгибом или косой бейкой.',
        'Отутюжьте изделие, расправьте складки волана.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = FABRIC_KIND[p.fabric] || 'woven';
      const eChest = chestEase('top', p.fit, fabric);
      const r = bardotTop(ctx, {
        eChest,
        eWaist: waistEase(p.fit, fabric),
        eHip: hipEase('dress', p.fit, fabric),
        length: p.length,
        casing: p.casing,
        frill: p.frill,
        frillHeight: p.frillHeight,
        gather: p.gather,
      });
      const notes = [...r.notes, `Длина топа от верхнего края ${p.length} см; обхват по груди ${(m.bust + eChest).toFixed(0)} см.`];
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes };
    },
  },

  // ─────────────────────── трикотажная майка ───────────────────────
  {
    id: 'top-tank-knit', name: 'Майка трикотажная', category: 'knit', audience: ['women'], level: 1,
    summary: 'Облегающая трикотажная майка с глубокими проймами и бейками по горловине и проймам',
    measures: MEAS_W, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 38, max: 78, step: 1, default: (m) => Math.round(m.backLength + 12), help: 'До линии бёдер — примерно талия–бёдра плюс 6 см.' },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'fitted', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'knit' },
      { id: 'neckDepth', label: 'Глубина выреза переда', type: 'number', unit: 'см', min: 3, max: 16, step: 0.5, default: 8 },
      { id: 'armholeDrop', label: 'Углубление проймы', type: 'number', unit: 'см', min: 0, max: 6, step: 0.5, default: 2.5, help: 'Насколько пройма опущена ниже обычной — для майки берут 2–4 см.' },
      { id: 'strapW', label: 'Ширина плечевой лямки', type: 'number', unit: 'см', min: 3, max: 10, step: 0.5, default: 6, help: 'Ширина майки на плече: 4–5 см — «борцовка», 8–10 см — широкая лямка.' },
      { id: 'bindings', label: 'Бейки по горловине и проймам', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Трикотаж с эластаном: кулирка, рибана, джерси, интерлок. Растяжимость не меньше 40 %.',
      notions: 'Нитки в тон, игла для трикотажа (стрейч), клеевая лента для стабилизации плеч, при желании — эластичная тесьма.',
      steps: [
        'Продублируйте клеевой лентой плечевые срезы, чтобы они не растягивались.',
        'Стачайте плечевые швы эластичной строчкой (оверлок или узкий зигзаг).',
        'Сшейте бейки в кольцо, сложите вдоль пополам, притачайте к горловине с натяжением.',
        'Притачайте бейки к проймам, совмещая надсечки и слегка натягивая бейку.',
        'Стачайте боковые швы одной строчкой, обметайте, заутюжьте на спинку.',
        'Подогните низ двойной иглой или эластичной строчкой.',
        'Отутюжьте через влажную ткань, не растягивая полотно.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = FABRIC_KIND[p.fabric] || 'knit';
      const eChest = chestEase('top', p.fit, fabric);
      const r = w3Bodice(ctx, {
        eChest,
        eWaist: waistEase(p.fit, fabric),
        eHip: hipEase('dress', p.fit, fabric),
        hemY: p.length,
        darts: false,
        neckFront: p.neckDepth,
        strapW: p.strapW,
        neckHalfAdd: 1.2,
        underDrop: p.armholeDrop,
      });
      const pieces = [r.back, ...r.fronts];
      const matches = [...r.matches];
      const checks = [...r.checks];
      const notes = [...r.notes];

      if (p.bindings) {
        const front = r.fronts[0];
        const neckLen = (front.edgeLen('neck') + r.back.edgeLen('neck')) * 2;
        const bandK = 0.9; // трикотажная бейка короче среза на 10 %
        const neckBand = ctx.rect(
          { id: 'neckband', name: 'Бейка горловины', qty: 1, schematic: true, material: 'knit', note: `Длина ${Math.round(neckLen * bandK)} см, ширина 5 см (сложить вдоль)` },
          Math.round(neckLen * bandK), 5,
          { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
        );
        neckBand.guide([P(0, 2.5), P(Math.round(neckLen * bandK), 2.5)], { style: 'dashdot', label: 'сгиб' });
        neckBand.grain(P(8, 1.2), P(Math.round(neckLen * bandK) - 8, 1.2));
        pieces.push(neckBand);
        matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neckband.top', ratio: bandK, tol: 1.5, label: 'Бейка горловины ↔ горловина (с натяжением)' });

        const armLen = (r.dims.armFront + r.dims.armBack) * bandK;
        const armBand = ctx.rect(
          { id: 'armband', name: 'Бейка проймы', qty: 2, schematic: true, material: 'knit', note: `Длина ${Math.round(armLen)} см, ширина 4 см (сложить вдоль)` },
          Math.round(armLen), 4,
          { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
        );
        armBand.guide([P(0, 2), P(Math.round(armLen), 2)], { style: 'dashdot', label: 'сгиб' });
        armBand.grain(P(6, 1), P(Math.round(armLen) - 6, 1));
        pieces.push(armBand);
        matches.push({ a: ['front.armhole', 'back.armhole'], b: 'armband.top', ratio: bandK, tol: 1.5, label: 'Бейка проймы ↔ пройма (с натяжением)' });
        notes.push(`Бейки кроятся короче срезов на 10 %: горловина ${Math.round(neckLen)} см → бейка ${Math.round(neckLen * bandK)} см, пройма ${Math.round(r.dims.armFront + r.dims.armBack)} см → бейка ${Math.round(armLen)} см.`);
      }
      notes.push(`Готовый обхват по груди ${(m.bust + eChest).toFixed(0)} см — трикотаж должен растягиваться не меньше чем на 30 %.`);
      return { pieces, matches, checks, notes };
    },
  },
];



const modelsB = [
  // ─────────────────────────────── свитшот ───────────────────────────────
  {
    id: 'knit-sweatshirt-women', name: 'Свитшот женский', category: 'knit', audience: ['women'], level: 2,
    summary: 'Свободный свитшот из футера: спущенное плечо, круглая горловина-рибана, манжеты и пояс-резинка',
    measures: MEAS_W, hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча (с поясом)', type: 'number', unit: 'см', min: 50, max: 85, step: 1, default: (m) => Math.round(m.backLength + m.waistToHip * 0.9), help: 'До линии бёдер: примерно длина спинки до талии плюс 18 см.' },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS.filter((o) => o.value !== 'woven'), default: 'knit' },
      { id: 'drop', label: 'Спуск плечевого шва', type: 'number', unit: 'см', min: 0, max: 7, step: 0.5, default: 3, help: '0 — классическое плечо; 3–5 см — свободный силуэт со спущенным плечом.' },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SW_SLEEVES, default: 'long' },
      { id: 'ribHem', label: 'Пояс-рибана по низу', type: 'bool', default: true, help: 'Без пояса низ подгибается на 3 см.' },
      { id: 'ribH', label: 'Высота пояса', type: 'number', unit: 'см', min: 4, max: 12, step: 0.5, default: 7 },
      { id: 'cuffs', label: 'Манжеты-рибана', type: 'bool', default: true },
      { id: 'cuffH', label: 'Высота манжеты', type: 'number', unit: 'см', min: 4, max: 10, step: 0.5, default: 6 },
      { id: 'neckBand', label: 'Ширина горловины-рибаны', type: 'number', unit: 'см', min: 2, max: 4, step: 0.5, default: 2.5 },
    ],
    info: {
      fabrics: 'Футер двух- и трёхнитка (с начёсом или петлёй), кулирка с лайкрой, флис; для резинок — рибана 1×1 или 2×2 с лайкрой.',
      notions: 'Рибана (около 50 см при ширине 100 см на пояс, манжеты и горловину), нитки для трикотажа, игла стрейч или двойная игла, клеевая лента для плеч.',
      steps: [
        'Стачайте плечевые швы эластичной строчкой (оверлок), вложив в шов клеевую ленту, чтобы плечо не растягивалось.',
        'Сложите рибану горловины вдоль пополам, замкните в кольцо, наметьте на 4 равные части и пристачайте к горловине, равномерно растягивая рибану.',
        'Втачайте рукава в проймы: совместите верх оката с плечевым швом, надсечки с боковым швом.',
        'Стачайте боковые швы и швы рукавов одной строчкой от манжеты до низа.',
        'Сшейте манжеты кольцом, сложите вдоль и притачайте к низу рукавов с равномерным растяжением рибаны.',
        'Пристачайте пояс-рибану к низу изделия так же, растягивая рибану по всей длине.',
        'Если без пояса — подогните низ на 3 см и прострочите двойной иглой.',
        'Отпарьте через влажную ткань, не растягивая полотно; швы отутюжьте на спинку.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const b = buildSweat(ctx, { hooded: false });
      const notes = [...b.notes, `Готовый обхват по линии груди ${(m.bust + b.eChest).toFixed(0)} см, длина от плеча ${p.length} см (с поясом).`];
      return { pieces: b.pieces, matches: b.matches, checks: b.checks, notes };
    },
  },

  // ─────────────────────────────── худи ───────────────────────────────
  {
    id: 'knit-hoodie-women', name: 'Худи женское', category: 'knit', audience: ['women'], level: 3,
    summary: 'Худи из футера: капюшон из двух половинок, карман-кенгуру или молния, резинки',
    measures: MEAS_W, hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча (с поясом)', type: 'number', unit: 'см', min: 50, max: 90, step: 1, default: (m) => Math.round(m.backLength + m.waistToHip * 0.9 + 2) },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'loose' },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS.filter((o) => o.value !== 'woven'), default: 'knit' },
      { id: 'closure', label: 'Застёжка', type: 'select', default: 'pullover', options: [{ value: 'pullover', label: 'Без застёжки (кенгуру)' }, { value: 'zip', label: 'На молнии по всей длине' }] },
      { id: 'drop', label: 'Спуск плечевого шва', type: 'number', unit: 'см', min: 0, max: 7, step: 0.5, default: 3 },
      { id: 'sleeve', label: 'Рукав', type: 'select', options: SW_SLEEVES, default: 'long' },
      { id: 'hoodHeight', label: 'Высота капюшона', type: 'number', unit: 'см', min: 30, max: 44, step: 1, default: 36, help: 'От горловины до макушки. Больше — глубже капюшон.' },
      { id: 'hoodDepth', label: 'Ширина капюшона', type: 'number', unit: 'см', min: 24, max: 34, step: 1, default: 28, help: 'От лица до затылка в самом широком месте.' },
      { id: 'hoodLined', label: 'Капюшон в два слоя', type: 'bool', default: true },
      { id: 'drawstring', label: 'Шнур по краю капюшона', type: 'bool', default: true },
      { id: 'pockets', label: 'Карманы', type: 'bool', default: true },
      { id: 'ribHem', label: 'Пояс-рибана по низу', type: 'bool', default: true },
      { id: 'ribH', label: 'Высота пояса', type: 'number', unit: 'см', min: 4, max: 12, step: 0.5, default: 8 },
      { id: 'cuffs', label: 'Манжеты-рибана', type: 'bool', default: true },
      { id: 'cuffH', label: 'Высота манжеты', type: 'number', unit: 'см', min: 4, max: 10, step: 0.5, default: 7 },
    ],
    info: {
      fabrics: 'Футер трёхнитка с начёсом, плотный футер двухнитка, флис; для капюшона — та же ткань, подкладка по желанию — кулирка.',
      notions: 'Рибана на пояс и манжеты (50–60 см при ширине 100 см), шнур 1,3–1,5 м, 2 металлических люверса 8 мм (для варианта без молнии), разъёмная молния 60–65 см (для варианта на молнии), клеевая лента для плеч и горловины, нитки для трикотажа.',
      steps: [
        'Продублируйте клеевой лентой плечевые срезы и край горловины (чтобы они не растягивались).',
        'Сшейте две половинки капюшона по шву головы (центральная дуга); если капюшон двойной — сшейте так же подкладку и сложите слои лицом к лицу.',
        'Обработайте край лица: подогните кулиску ширины шнура, прострочите, оставьте отверстия под люверсы.',
        'Стачайте плечевые швы эластичной строчкой.',
        'Притачайте капюшон к горловине, совместив надсечки: середина капюшона — с серединой спинки, края лица — с серединой переда.',
        'Для варианта на молнии: прострочите молнию в борта, срез горловины обработайте подбортом.',
        'Притачайте карман-кенгуру (или мешковины прорезных карманов), настрочите.',
        'Втачайте рукава, стачайте боковые швы и швы рукавов одной строчкой.',
        'Притачайте манжеты и пояс-рибану, равномерно растягивая рибану.',
        'Вденьте шнур в кулиску капюшона; отпарьте изделие через влажную ткань.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const b = buildSweat(ctx, { hooded: true });
      const { r, pieces, matches, checks, notes, neckLen, zip, d, front, eChest } = b;
      const h = hood(ctx, {
        neckLen, height: p.hoodHeight, depth: p.hoodDepth,
        casing: p.drawstring ? 3 : 0, lined: p.hoodLined,
      });
      pieces.push(h.pc);
      matches.push({ a: ['front.neck', 'back.neck'], b: 'hood.neck', tol: 1.0, label: 'Капюшон ↔ горловина (половина)' });
      matches.push({ a: 'hood.crown', b: 'hood.crown', tol: 0.01, label: 'Шов головы капюшона (две половинки)' });
      notes.push(`Капюшон: высота ${p.hoodHeight} см, ширина ${p.hoodDepth} см; нижний срез ${neckLen.toFixed(1)} см на половинку.`);

      if (zip) {
        const cfLen = front.edgeLen('cf');
        const fac = strip(ctx, {
          id: 'zipfacing', name: 'Подборт под молнию', len: cfLen, h: 5, qty: 2,
          note: 'Продублировать клеевой лентой; притачать к борту, молнию вшить между подбортом и бортом',
          edges: { top: { edge: 'outer', kind: 'hem', sa: 1 }, bottom: { edge: 'inner' }, left: { edge: 'end' }, right: { edge: 'end' } },
        });
        pieces.push(fac);
        matches.push({ a: 'front.cf', b: 'zipfacing.inner', tol: 0.3, label: 'Подборт ↔ борт' });
        notes.push(`Разъёмная молния ${Math.round(cfLen - (p.ribHem ? 0 : 3))} см вшивается по борту.`);
      }
      if (p.pockets) {
        if (!zip) {
          pieces.push(kangarooPocket(ctx, { w: 34, h: 19 }));
          matches.push({ a: 'pocket.top', b: 'pocket.top', tol: 0.01, label: 'Карман: верх притачивается к переду по меткам' });
          matches.push({ a: 'pocket.bottom', b: 'pocket.bottom', tol: 0.01, label: 'Карман: низ притачивается к переду по меткам' });
          notes.push('Карман-кенгуру 34×19 см: верх и низ притачать к переду, боковые скосы — вход для рук (отделать резинкой).');
        } else {
          pieces.push(slashPocketBag(ctx, { w: 15, h: 20, qty: 4 }));
          front.guide([P(d.frontHipX - 0.5, d.yBottom - 26), P(d.frontHipX - 7, d.yBottom - 12)], { style: 'dash', label: 'вход в карман' });
          notes.push('Прорезные карманы по боковым срезам: линия входа показана на полочке; мешковина кроится 4 шт.');
        }
      }
      if (p.drawstring) {
        notes.push('Шнур 1,4 м: кулиска по краю капюшона, люверсы — в местах выхода шнура у середины переда.');
      }
      return { pieces, matches, checks, notes: [...notes, `Готовый обхват по линии груди ${(m.bust + eChest).toFixed(0)} см.`] };
    },
  },

  // ─────────────────────────────── болеро ───────────────────────────────
  {
    id: 'outer-bolero', name: 'Болеро', category: 'outerwear', audience: ['women'], level: 2,
    summary: 'Короткий жакет-болеро без застёжки: закруглённые борта, короткий рукав, подкладка',
    measures: MEAS_W, hem: 1,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 28, max: 50, step: 1, default: (m) => Math.round(0.2 * m.bust + 2.5 + 8), help: 'Обычно до линии под грудью: ниже линии груди на 6–10 см.' },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'semi', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'short', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'elbow', label: 'До локтя' }, { value: 'threequarter', label: '3/4' }] },
      { id: 'gap', label: 'Расстояние между бортами', type: 'number', unit: 'см', min: 0, max: 24, step: 1, default: 8, help: 'На линии груди. 0 — борта почти встречаются, больше — глубже открытая грудь.' },
      { id: 'round', label: 'Скругление борта', type: 'number', unit: 'см', min: 0, max: 14, step: 1, default: 7 },
      { id: 'rise', label: 'Подъём низа к боковому шву', type: 'number', unit: 'см', min: 0, max: 5, step: 0.5, default: 2 },
      { id: 'lined', label: 'Подкладка', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Бархат, парча, атлас, шерсть, трикотаж, кружево на подкладке; ткань с драпировкой не подойдёт — болеро должно держать форму.',
      notions: 'Подкладочная ткань (по расходу основной), клеевой флизелин для бортов и горловины, при желании — плечевые накладки, нитки в тон, потайной шов для подшивки.',
      steps: [
        'Продублируйте флизелином борта и низ полочек, горловину спинки.',
        'Стачайте плечевые швы основы и подкладки, разутюжьте.',
        'Соберите рукава: проложите две строчки по окату, стяните до длины проймы, втачайте в проймы основы.',
        'Стачайте боковые швы и швы рукавов основы; то же самое — для подкладки.',
        'Сложите основу с подкладкой лицом к лицу и стачайте по бортам, низу и горловине спинки; оставьте отверстие в нижней части спинки.',
        'Надсеките припуски в закруглениях, срежьте уголки и выверните изделие на лицо.',
        'Подкладку рукавов притачайте к основе по низу рукавов, вывернув через отверстие.',
        'Заутюжьте края бортов, проложите отделочную строчку, зашейте отверстие потайным швом.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = FABRIC_KIND[p.fabric] || 'woven';
      const eChest = chestEase('jacket', p.fit, fabric) - 4;
      const r = bolero(ctx, { eChest, hemY: p.length, gap: p.gap, round: p.round, rise: p.rise });
      const pieces = [...r.pieces];
      const matches = [...r.matches];
      const checks = [...r.checks];
      const notes = [...r.notes];
      matches.push({ a: 'back.neck', b: 'back.neck', tol: 0.01, label: 'Горловина спинки: основа ↔ подкладка (одинаковые)' });
      if (p.sleeve !== 'none') {
        const sl = w3Sleeve(ctx, {
          armBack: r.dims.armBack, armFront: r.dims.armFront,
          kind: p.sleeve, fabric, upperArm: m.upperArm, wrist: m.wrist, armLength: m.armLength, widthEase: 5,
        });
        pieces.push(sl.piece);
        matches.push(...sl.matches);
        checks.push(...sl.checks);
        notes.push(...sl.notes);
      }
      if (p.lined) {
        for (const pc of pieces) {
          const base = pc.cuts[0];
          pc.cuts = [
            { ...base, material: 'main', label: 'основная ткань' },
            { ...base, material: 'lining', label: 'подкладка' },
          ];
        }
        matches.push({ a: 'front.edge', b: 'front.edge', tol: 0.01, label: 'Борт: основа ↔ подкладка (одинаковые)' });
        notes.push('Подкладка кроится по тем же лекалам (все детали по 1 комплекту из подкладки).');
      }
      notes.push(`Готовый обхват по линии груди ${(m.bust + eChest).toFixed(0)} см.`);
      return { pieces, matches, checks, notes };
    },
  },

  // ─────────────────────────────── пончо ───────────────────────────────
  {
    id: 'outer-poncho', name: 'Пончо', category: 'outerwear', audience: ['women', 'men'], level: 1,
    summary: 'Пончо из двух одинаковых прямоугольников: вырез по верхнему краю, уголок или скруглённые углы',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'head'], hem: 2,
    params: [
      { id: 'width', label: 'Ширина полотнища', type: 'number', unit: 'см', min: 60, max: 130, step: 1, default: (m, aud) => Math.round(m.bust * 0.5 + (aud === 'men' ? 40 : 36)), help: 'Расстояние от края до края (ширина по плечам и рукам). Больше — свободнее и ниже падает на рукав.' },
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 45, max: 110, step: 1, default: (m, aud) => Math.round(m.height * (aud === 'men' ? 0.4 : 0.38)) },
      { id: 'hem', label: 'Форма низа', type: 'select', default: 'point', options: [{ value: 'straight', label: 'Прямой' }, { value: 'point', label: 'Уголок посередине' }, { value: 'round', label: 'Скруглённые углы' }] },
      { id: 'peak', label: 'Глубина уголка', type: 'number', unit: 'см', min: 5, max: 30, step: 1, default: 14, help: 'Используется при форме «Уголок посередине».' },
      { id: 'neckWidth', label: 'Ширина выреза', type: 'number', unit: 'см', min: 16, max: 26, step: 1, default: 20, help: 'Глубина выреза подбирается сама, чтобы пройти голове.' },
      { id: 'collar', label: 'Воротник-хомут', type: 'select', default: 'none', options: [{ value: 'none', label: 'Без воротника (обтачка)' }, { value: 'low', label: 'Низкий (6 см)' }, { value: 'high', label: 'Высокий (12 см)' }] },
      { id: 'sewn', label: 'Сшить боковые края снизу', type: 'bool', default: false, help: 'Тогда пончо получается закрытее; сверху остаётся проём для рук.' },
      { id: 'armOpening', label: 'Проём для рук (от плеча)', type: 'number', unit: 'см', min: 25, max: 60, step: 1, default: 40 },
    ],
    info: {
      fabrics: 'Плотный трикотаж, шерсть, флис, пальтовая ткань, плед, фланель, вязаное полотно, утеплённая плащёвка.',
      notions: 'Нитки в тон, флизелин для обтачки выреза (если без воротника), при желании — бахрома или помпоны по низу.',
      steps: [
        'Выкроите две одинаковые детали; перед и спинка различаются только глубиной выреза, если хотите — вырез переда углубите на 2–3 см.',
        'Стачайте плечевые швы по двум сторонам выреза, разутюжьте припуски.',
        'Обработайте вырез косой обтачкой или притачайте воротник-хомут, предварительно сшив его кольцом.',
        'Если боковые края сшиваются — стачайте их от низа вверх до отметки проёма для рук.',
        'Обработайте боковые срезы проёмов подгибом и прострочите.',
        'Подогните низ на 2 см (уголок и скруглённые углы подгибайте плавно, надсечками по припуску) и прострочите.',
        'Отутюжьте изделие, добавьте бахрому или помпоны по желанию.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = poncho(ctx, {
        width: p.width, length: p.length, neckWidth: p.neckWidth,
        peak: p.hem === 'point' ? p.peak : 0,
        corner: p.hem === 'round' ? 14 : 0,
        armOpening: p.sewn ? p.armOpening : p.length,
        collar: { none: 0, low: 6, high: 12 }[p.collar],
      });
      return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
    },
  },

  // ─────────────────────────────── кейп ───────────────────────────────
  {
    id: 'outer-cape', name: 'Накидка-кейп', category: 'outerwear', audience: ['women'], level: 2,
    summary: 'Накидка из сектора круга: воротник-стойка, борта с подбортом, прорези для рук и капюшон по желанию',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder'], hem: 2,
    params: [
      { id: 'length', label: 'Длина по спинке', type: 'number', unit: 'см', min: 45, max: 120, step: 1, default: (m) => Math.round(m.height * 0.42), help: 'От горловины до низа. До колена — примерно 0,42 роста.' },
      { id: 'angle', label: 'Угол раствора круга', type: 'number', unit: 'град.', min: 200, max: 330, step: 5, default: 270, help: '360° — полный круг; чем меньше угол, тем меньше волн по низу и тем больше открытый перед.' },
      { id: 'band', label: 'Воротник-стойка', type: 'number', unit: 'см', min: 0, max: 8, step: 1, default: 4, help: 'Высота стойки в готовом виде; 0 — без воротника.' },
      { id: 'facing', label: 'Ширина подборта', type: 'number', unit: 'см', min: 4, max: 10, step: 0.5, default: 6 },
      { id: 'armSlits', label: 'Прорези для рук', type: 'bool', default: true },
      { id: 'armSlit', label: 'Длина прорези', type: 'number', unit: 'см', min: 16, max: 32, step: 1, default: 22 },
      { id: 'hood', label: 'Капюшон', type: 'bool', default: false },
      { id: 'hoodHeight', label: 'Высота капюшона', type: 'number', unit: 'см', min: 30, max: 44, step: 1, default: 36 },
      { id: 'fabricWidth', label: 'Ширина ткани', type: 'number', unit: 'см', min: 90, max: 160, step: 10, default: 140, help: 'От неё зависит раскладка: на сгибе нужно две ширины детали, иначе кроим двумя половинами со швом по середине спинки.' },
    ],
    info: {
      fabrics: 'Пальтовая шерсть, драп, кашемир, плотный трикотаж, бархат, джинса; для лёгкой накидки — габардин, лён с подкладом.',
      notions: 'Флизелин для подборта и стойки, крючок-застёжка или пуговица на стойку (по желанию — кнопки по борту), подкладка по расходу основной ткани, нитки в тон.',
      steps: [
        'Продублируйте флизелином подборта, стойку и места под прорези для рук.',
        'Сложите ткань вдвое по долевой и разложите деталь, совместив сгиб со срединой спинки.',
        'Наметьте и прорежьте прорези для рук, обработайте косой бейкой или обтачкой.',
        'Притачайте подборта к бортам, выверните, заутюжьте.',
        'Если есть капюшон: сшейте половинки по шву головы, притачайте к горловине, совместив надсечки.',
        'Притачайте стойку к горловине, обработайте края, пришейте крючок или пуговицу.',
        'Дайте накидке повисеть сутки и выровняйте низ: круглая форма вытягивается по косой нити.',
        'Подогните низ и прострочите потайной строчкой; отутюжьте.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const r = cape(ctx, {
        length: p.length, angle: p.angle, band: p.band, facing: p.facing,
        armSlit: p.armSlits ? p.armSlit : 0, fabricWidth: p.fabricWidth,
      });
      const pieces = [...r.pieces];
      const matches = [...r.matches];
      const notes = [...r.notes];
      if (p.hood) {
        const hh = hood(ctx, { neckLen: r.dims.neckLen, height: p.hoodHeight, depth: Math.round(p.hoodHeight * 0.78), casing: 0, lined: true });
        pieces.push(hh.pc);
        matches.push({ a: 'cape.neck', b: 'hood.neck', tol: 1.0, label: 'Капюшон ↔ горловина (половина)' });
        matches.push({ a: 'hood.crown', b: 'hood.crown', tol: 0.01, label: 'Шов головы капюшона' });
        notes.push(`Капюшон из двух слоёв: высота ${p.hoodHeight} см.`);
      }
      return { pieces, matches, checks: r.checks, notes };
    },
  },

  // ─────────────────────────────── стёганый жилет ───────────────────────────────
  {
    id: 'outer-quilted-vest', name: 'Стёганый жилет', category: 'outerwear', audience: ['women', 'men'], level: 3,
    summary: 'Стёганый жилет с утеплителем: ромбы или каналы, воротник-стойка, карманы, окантовка',
    measures: MEAS_W, hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 52, max: 95, step: 1, default: (m) => Math.round(m.backLength + m.waistToHip * 0.9 + 4), help: 'До линии бёдер; удлинённый — до середины бедра.' },
      { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi', help: 'Прибавка уже включает толщину утеплителя.' },
      { id: 'closure', label: 'Застёжка', type: 'select', default: 'zip', options: [{ value: 'zip', label: 'Молния' }, { value: 'buttons', label: 'Кнопки' }] },
      { id: 'collar', label: 'Воротник', type: 'select', default: 'stand', options: [{ value: 'stand', label: 'Стойка' }, { value: 'round', label: 'Круглый вырез с окантовкой' }, { value: 'v', label: 'V-образный вырез' }] },
      { id: 'quilt', label: 'Стёжка', type: 'select', default: 'diamond', options: [{ value: 'diamond', label: 'Ромбы' }, { value: 'channel', label: 'Горизонтальные каналы' }, { value: 'vertical', label: 'Вертикальные каналы' }, { value: 'square', label: 'Квадраты' }, { value: 'none', label: 'Без стёжки (уже стёганая ткань)' }] },
      { id: 'step', label: 'Шаг стёжки', type: 'number', unit: 'см', min: 3, max: 12, step: 0.5, default: 6, help: 'Расстояние между строчками. Для плотного утеплителя — 6–10 см.' },
      { id: 'pockets', label: 'Карманы', type: 'select', default: 'patch', options: [{ value: 'none', label: 'Без карманов' }, { value: 'patch', label: 'Накладные' }, { value: 'slash', label: 'Прорезные в боковых швах' }] },
      { id: 'binding', label: 'Окантовка косой бейкой', type: 'bool', default: true },
      { id: 'lined', label: 'Подкладка', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Плащёвка, нейлон, микрофибра, плотный хлопок, джинса, вельвет; для лёгкого — стёганая подкладочная ткань.',
      notions: 'Утеплитель (синтепон, холлофайбер) 100–150 г/м², подкладка, разъёмная молния длиной по борту (или 5–6 кнопок), косая бейка для окантовки, нитки для стёжки, флизелин для стойки.',
      steps: [
        'Выкройте детали из основной ткани, подкладки и утеплителя (утеплитель — без припусков на швах).',
        'Сложите слои: подкладка лицом вниз, утеплитель, основная ткань лицом вверх; закрепите булавками или клеевым спреем.',
        'Нанесите линии стёжки мелом и простегайте ромбы (каналы) по всей детали; начинайте от центра, чтобы слои не сдвигались.',
        'Снова подрежьте детали по контуру лекала — стёжка садит ткань.',
        'Стачайте плечевые швы основы и подкладки одной строчкой, разутюжьте.',
        'Вшейте молнию или обработайте борта под кнопки; наметьте и настрочите карманы до сшивания боков.',
        'Стачайте боковые швы всех слоёв сразу и заутюжьте припуски на спинку.',
        'Окантуйте косой бейкой горловину, проймы, борта и низ: притачайте на лицо, подверните, заутюжьте, пристрочите.',
        'Пришейте кнопки или закрепите молнию; отпарьте изделие.',
      ],
    },
    build(ctx) {
      const { m, p, aud } = ctx;
      const man = aud === 'men';
      const eChest = chestEase('vest', p.fit, 'woven') + 6;
      const zip = p.closure === 'zip';
      const lap = zip ? 0 : 2.2;
      const r = w3Bodice(ctx, {
        eChest,
        ...straight(m, eChest),
        hemY: p.length,
        darts: false,
        sideAt: man ? 0.51 : 0.5,
        underDrop: 1.5,
        shoulderInset: 1.0,
        neckFront: p.collar === 'v' ? m.neck / 6 + 9 : m.neck / 6 + (p.collar === 'stand' ? 3 : 4.5),
        neckV: p.collar === 'v',
        neckHalfAdd: p.collar === 'stand' ? 0 : 0.5,
        frontMode: 'pair',
        lap,
        cfSA: 1.5,
      });
      const pieces = [r.back, ...r.fronts];
      const matches = [...r.matches];
      const checks = [...r.checks];
      const notes = [...r.notes];
      const front = r.fronts[0];
      const back = r.back;
      const d = r.dims;

      // линии стёжки на основных деталях
      let nlines = 0;
      for (const pc of [back, front]) {
        nlines += quiltLines(pc, { style: p.quilt, step: p.step, origin: P(0, d.yChest) });
      }
      // слои
      for (const pc of [back, front]) layered(pc, { lining: p.lined, batting: true });

      // воротник-стойка
      const neckLen = (front.edgeLen('neck') + back.edgeLen('neck')) * 2 - (lap > 0 ? lap * 2 : 0);
      if (p.collar === 'stand') {
        const col = standCollar(ctx, { neckLen: Math.max(24, neckLen), height: 4.5, frontGap: 0.5, id: 'collar', name: 'Воротник-стойка' });
        pieces.push(col);
        matches.push({ a: 'collar.neckline', b: ['front.neck', 'back.neck'], mulB: 2, ease: 1 + (lap > 0 ? lap * 2 : 0), tol: 1.5, label: 'Стойка ↔ горловина' });
        matches.push({ a: 'collar.neckline', b: 'collar.top', tol: 4, label: 'Стойка: нижний ↔ верхний срез' });
      }

      // окантовка
      if (p.binding) {
        const per = 2 * (front.edgeLen('armhole') + back.edgeLen('armhole'))
          + 2 * (front.edgeLen('hem') + back.edgeLen('hem'))
          + (p.collar === 'stand' ? 0 : 2 * (front.edgeLen('neck') + back.edgeLen('neck')))
          + (zip ? 0 : 2 * front.edgeLen('cf'));
        const len = Math.round(per);
        const bnd = strip(ctx, {
          id: 'binding', name: 'Косая бейка для окантовки', len, h: 4, qty: 1, bias: true,
          note: `Суммарная длина ${len} см, ширина 4 см; кроить косые полосы и стачать концы под 45°`,
        });
        pieces.push(bnd);
        notes.push(`Окантовка: ${len} см косой бейки шириной 4 см (в готовом виде 1 см).`);
        checks.push({ name: 'Длина окантовки = периметр краёв', got: len, want: Math.round(per), tol: 1 });
        const refs = ['front.armhole', 'back.armhole', 'front.hem', 'back.hem'];
        if (p.collar !== 'stand') refs.push('front.neck', 'back.neck');
        if (!zip) refs.push('front.cf');
        matches.push({ a: refs, mulA: 2, b: 'binding.top', tol: 1.5, label: 'Бейка ↔ периметр окантованных краёв' });
      }

      // карманы
      if (p.pockets === 'patch') {
        const pk = ctx.piece({ id: 'pocket', name: 'Карман накладной', qty: 2, note: 'Верх подогнуть на 3 см; остальные срезы подогнуть на 1 см и настрочить' });
        pk.start(P(0, 0));
        pk.line(P(15, 0), { edge: 'top', hem: true, sa: 3 });
        pk.line(P(15, 15), { edge: 'side', hem: true, sa: 1 });
        pk.curveTan(P(7.5, 18), 90, 180, { edge: 'bottom', hem: true, sa: 1 });
        pk.curveTan(P(0, 15), 180, -90, { edge: 'bottom', hem: true, sa: 1 });
        pk.close({ edge: 'side', hem: true, sa: 1 });
        pk.notch(P(7.5, 0));
        pk.grain(P(7.5, 3), P(7.5, 13));
        pieces.push(pk);
        notes.push('Накладные карманы 15×18 см: настрочить на 12 см выше низа и 7 см от бокового шва.');
      } else if (p.pockets === 'slash') {
        pieces.push(slashPocketBag(ctx, { w: 16, h: 20, qty: 4 }));
        front.guide([P(d.frontHipX - 0.5, d.yBottom - 28), P(d.frontHipX - 6, d.yBottom - 14)], { style: 'dash', label: 'вход в карман' });
        notes.push('Прорезные карманы в боковых швах: вход отмечен на полочке, мешковина кроится 4 шт. (2 пары).');
      }

      if (!zip) {
        const n = Math.max(4, Math.round((d.yBottom - d.neckFrontDepth) / 11));
        const step = (d.yBottom - d.neckFrontDepth - 6) / (n - 1);
        for (let i = 0; i < n; i++) front.button(P(0, d.neckFrontDepth + 3 + step * i), { r: 0.6 });
        notes.push(`Застёжка на ${n} кнопок: линия середины — борт заходит на 2,2 см; петли (для пуговиц) на правой полочке.`);
      }
      notes.push(`Стёжка: ${p.quilt === 'none' ? 'не нужна — берётся готовая стёганая ткань' : `${p.step} см шаг, ~${nlines} линий на деталях`}.`);
      notes.push(`Готовый обхват по груди ${(m.bust + eChest).toFixed(0)} см, длина от плеча ${p.length} см.`);
      void man;
      return { pieces, matches, checks, notes };
    },
  },
];



export default [...modelsA, ...modelsB];
