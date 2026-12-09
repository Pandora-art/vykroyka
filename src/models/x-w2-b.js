// Группа W2, часть 2: туника, сарафан с грудкой, кафтан, поло.
import { P } from '../core/geom.js';
import { w2Torso, w2Tie, w2Facing, w2ArmholeDepth } from '../blocks/w2-torso.js';
import { w2Kaftan } from '../blocks/w2-kaftan.js';
import { w2AddSleeve, w2MarkSlit, w2PatchPocket, w2PocketMatches, w2Self, r1 } from '../blocks/w2-common.js';
import { fittedSkirt, waistband } from '../blocks/skirt.js';
import { poloCollar, cuff as mensCuff, placket } from '../blocks/mens.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase, waistEase, hipEase, BELT_EASE } from '../blocks/ease.js';

const SLEEVES = [
  { value: 'none', label: 'Без рукава' },
  { value: 'short', label: 'Короткий' },
  { value: 'threequarter', label: '3/4' },
  { value: 'long', label: 'Длинный' },
];
const NECK = [
  { value: 'round', label: 'Круглый' },
  { value: 'v', label: 'V-образный' },
  { value: 'square', label: 'Квадратный' },
  { value: 'boat', label: 'Лодочка' },
];
const TORSO_M = ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'];
const FABRIC_KIND = { woven: 'woven', stretch: 'stretch', knit: 'knit' };

// ───────────────────────── 5. Платье-туника ─────────────────────────
const dressTunic = {
  id: 'dress-tunic', name: 'Платье-туника', category: 'dresses', audience: ['women'], level: 1,
  summary: 'Свободная туника-платье с разрезом на горловине, боковыми разрезами и накладными карманами',
  measures: TORSO_M,
  hem: 2.5,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 62, max: 120, step: 1, default: (m) => Math.round(m.height * 0.5), help: 'От высшей точки плеча вниз до низа. 80–85 см — до середины бедра, 100 см — до колена.' },
    { id: 'fit', label: 'Посадка', type: 'select', options: [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }], default: 'loose' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'threequarter' },
    { id: 'neck', label: 'Горловина', type: 'select', options: NECK, default: 'round' },
    { id: 'flare', label: 'Расширение книзу', type: 'number', unit: 'см', min: 0, max: 10, step: 1, default: 4, help: 'Сколько добавляется к каждой четверти по низу — чем больше, тем шире «колокол».' },
    { id: 'slit', label: 'Боковые разрезы', type: 'number', unit: 'см', min: 0, max: 34, step: 1, default: 14, help: 'Высота разреза по боковому шву от низа. 0 — без разрезов.' },
    { id: 'neckSlit', label: 'Разрез на горловине спереди', type: 'bool', default: true },
    { id: 'slitDepth', label: 'Глубина разреза горловины', type: 'number', unit: 'см', min: 6, max: 18, step: 1, default: 11 },
    { id: 'pockets', label: 'Накладные карманы', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Лён, хлопок, поплин, штапель, вискоза, тенсел, лёгкая джинса.',
    notions: 'Клеевой флизелин (обтачка горловины и разреза, 20 × 90 см); пуговица или петля на разрезе (по желанию); нитки в тон.',
    steps: [
      'Приутюжьте на накладные карманы подгиб верха 2,5 см, застрочьте, подверните остальные срезы и приметайте на переде по разметке.',
      'Пристрочите карманы, закрепив концы строчки у входа в карман.',
      'Разрежьте перед по линии разреза горловины, продублируйте обтачку флизелином.',
      'Стачайте плечевые швы, обметайте, разутюжьте.',
      'Притачайте обтачку к горловине, вшивая в неё разрез; выверните, выметайте кант, заутюжьте.',
      'Втачайте рукава, совмещая надсечки (перед — одна, спинка — две).',
      'Стачайте боковые швы вместе со швами рукавов, не доходя до верха разреза; в конце строчки сделайте закрепку.',
      'Обработайте разрезы: подогните припуск 1 см + 1 см и застрочьте по краю до метки.',
      'Подогните низ на 2,5 см и подшейте или застрочьте.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric) + 2,
      waistEase: waistEase(p.fit, fabric) + 2,
      hipEase: hipEase('dress', p.fit, fabric),
      length: p.length,
      neckShape: p.neck,
      darts: false,
      flare: p.flare,
    });
    const pieces = [t.back, t.front];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [...t.notes];

    const slit = Math.min(p.slit, Math.max(0, p.length - t.m.yWaist - 6));
    w2MarkSlit(t.back, 'side', slit);
    w2MarkSlit(t.front, 'side', slit);

    const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
    pieces.push(w2Facing(ctx, { id: 'neck-facing', name: 'Обтачка горловины', length: neckLen, width: 3, note: 'Продублировать флизелином, кроить по косой' }));
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neck-facing.top', tol: 0.5, label: 'Обтачка ↔ горловина' });

    if (p.neckSlit) {
      const d0 = t.m.neckFrontDepth;
      t.front.guide([P(0, d0), P(0, d0 + p.slitDepth)], { style: 'dashdot', label: 'разрез' });
      t.front.text(P(1.1, d0 + p.slitDepth * 0.5), 'разрез горловины', { size: 0.3, angle: -90, anchor: 'middle' });
      t.front.notch(P(0, d0 + p.slitDepth));
      const sf = ctx.rect({ id: 'slit-facing', name: 'Обтачка разреза горловины', qty: 1, note: 'Продублировать флизелином' }, 6, p.slitDepth + 4, { top: { edge: 'top' }, right: { edge: 'right' }, bottom: { edge: 'bottom' }, left: { edge: 'left' } });
      sf.grain(P(3, 2), P(3, p.slitDepth + 2));
      sf.notch(P(3, 0));
      pieces.push(sf);
      matches.push({ a: 'slit-facing.left', b: 'slit-facing.right', tol: 0.05, label: 'Стороны обтачки разреза' });
      matches.push(w2Self('slit-facing.top', 'Верхний срез обтачки (по горловине)'));
      matches.push(w2Self('slit-facing.bottom', 'Нижний срез обтачки (подогнуть)'));
    }

    if (p.pockets) {
      pieces.push(w2PatchPocket(ctx, { width: 15, height: 17, qty: 2 }));
      matches.push(...w2PocketMatches('pocket'));
      matches.push(w2Self('pocket.right', 'Правая сторона кармана (подвернуть)'));
      notes.push('Карманы нашиваются на переде на 20–22 см ниже линии груди, у бокового шва на расстоянии 6–7 см от него.');
    }
    if (p.sleeve !== 'none') w2AddSleeve(ctx, t.m, p.sleeve, fabric, pieces, matches, checks, notes);

    checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom, want: p.length, tol: 0.5 });
    notes.push(`Готовый обхват по груди ${r1(m.bust + t.m.eChest)} см, по бёдрам ${r1(m.hip + t.m.eHip)} см, по низу ${r1(4 * t.m.hemQ)} см.`);
    notes.push(`Разрезы по бокам: ${slit} см. Кроить: спинка 1 на сгибе, перед 1 на сгибе, рукава 2 (зеркально).`);
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 6. Сарафан с фартучной грудкой ─────────────────────────
const dressPinafore = {
  id: 'dress-pinafore', name: 'Сарафан-платье с фартучной грудкой', category: 'dresses', audience: ['women'], level: 2,
  summary: 'Сарафан с прямой грудкой на широких бретелях и юбкой трапецией от пояса',
  measures: ['height', 'waist', 'hip', 'waistToHip', 'frontLength', 'backLength'],
  hem: 4,
  params: [
    { id: 'length', label: 'Длина юбки от талии', type: 'number', unit: 'см', min: (m) => Math.round(m.waistToHip + 22), max: 110, step: 1, default: (m) => Math.round(m.height * 0.4), help: 'От линии талии до низа. 55–60 см — выше колена, 70–75 см — миди.' },
    { id: 'fit', label: 'Посадка юбки по бёдрам', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'flare', label: 'Расширение низа юбки', type: 'number', unit: 'см', min: 0, max: 14, step: 0.5, default: 6, help: 'Сколько сантиметров добавляется у низа на каждом боковом шве. 0 — прямая юбка.' },
    { id: 'bibHeight', label: 'Высота грудки', type: 'number', unit: 'см', min: 14, max: 32, step: 1, default: 21, help: 'От линии талии до верхнего края грудки.' },
    { id: 'bibWidth', label: 'Ширина грудки по талии', type: 'number', unit: 'см', min: 16, max: (m) => Math.round(m.waist * 0.46), step: 1, default: (m) => Math.round(Math.min(m.waist * 0.4, 26)), help: 'Ширина грудки у линии талии (готовая).' },
    { id: 'bibTop', label: 'Ширина грудки по верху', type: 'number', unit: 'см', min: 14, max: 30, step: 1, default: 18 },
    { id: 'strapWidth', label: 'Ширина бретели', type: 'number', unit: 'см', min: 3, max: 7, step: 0.5, default: 4.5 },
    { id: 'crossed', label: 'Бретели крест-накрест на спине', type: 'bool', default: false },
    { id: 'bandWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 2.5, max: 6, step: 0.5, default: 3.5 },
    { id: 'pockets', label: 'Накладные карманы на юбке', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Джинса, вельвет, плотный хлопок, лён, костюмная ткань, твил, шерсть.',
    notions: 'Потайная молния 18–20 см в левый боковой шов; клеевой флизелин (грудка и пояс); 2 пуговицы 20–25 мм для бретелей (или металлические фурнитуры); нитки в тон.',
    steps: [
      'Продублируйте грудку и пояс флизелином; из подкладки (или основной ткани) выкроите вторую грудку.',
      'Сложите грудку лицом к лицу с подкладкой, стачайте по верху и боковым срезам, надсеките припуски по закруглениям, выверните, выметайте кант, приутюжьте.',
      'Стачайте бретели, выверните, приутюжьте, застрочьте по краю.',
      'Вшейте бретели в верхний срез грудки (концы между слоями), стачайте строчкой по верху.',
      'Нашейте накладные карманы на перед юбки.',
      'Стачайте вытачки юбки, заутюжьте к центру; стачайте шов середины спинки, оставьте открытым левый боковой шов под молнию.',
      'Стачайте боковые швы юбки, вшейте потайную молнию в левый боковой шов.',
      'Пришейте нижний срез грудки к поясу по середине переда, притачайте пояс к юбке (грудка оказывается между слоями пояса).',
      'Пришейте пуговицы на задний пояс, подогните низ юбки на 4 см и подшейте потайным швом.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const r = fittedSkirt(ctx, {
      length: p.length, hipEase: hipEase('skirt', p.fit, p.fabric), waistEase: BELT_EASE, waistDrop: 0, flare: p.flare,
    });
    const pieces = [...r.pieces];
    const matches = [...r.matches];
    const checks = [...r.checks];
    const belt = waistband(ctx, { length: r.dims.Cw, width: p.bandWidth, delta: r.dims.delta });
    pieces.push(belt);
    matches.push({ a: 'belt.top', b: 'belt.bottom', tol: 0.05, label: 'Половины пояса равны' }, { a: 'belt.left', b: 'belt.right', tol: 0.05, label: 'Концы пояса' }, w2Self('back.cb', 'Средний шов спинки юбки'));
    checks.push({ name: 'Длина пояса = обхват талии юбки', got: belt.edgeLen('top') - 3, want: r.dims.Cw, tol: 0.05 });
    const dartSum = (pc) => pc.guides.filter((g) => g.style === 'dart').reduce((a, g) => a + Math.hypot(g.pts[0].x - g.pts[2].x, g.pts[0].y - g.pts[2].y), 0);
    const darts = 2 * dartSum(pieces.find((x) => x.id === 'front')) + 2 * dartSum(pieces.find((x) => x.id === 'back'));
    matches.push({ a: ['front.waist', 'back.waist'], mulA: 2, b: 'belt.top', ease: 3 - darts, tol: 3.0, label: 'Пояс ↔ верх юбки (с учётом вытачек и нахлёста)' });

    // грудка: половинка на сгибе
    const sw = p.strapWidth;
    const H = p.bibHeight;
    const bw = p.bibWidth;
    const tw = Math.max(p.bibTop, 2 * sw + 6);
    const bib = ctx.piece({
      id: 'bib', name: 'Грудка',
      cuts: [{ qty: 1, fold: true, label: 'основная ткань' }, { qty: 1, fold: true, material: 'lining', label: 'подкладка (или основная ткань)' }],
      note: 'Продублировать основную деталь флизелином',
    });
    bib.start(P(0, 0));
    bib.line(P(tw / 2, 0), { edge: 'top' });
    bib.spline([P((tw + bw) / 4 - 0.5, H * 0.5), P(bw / 2, H)], { edge: 'side' });
    bib.line(P(0, H), { edge: 'waist' });
    bib.close({ edge: 'cf', fold: true });
    bib.notch(P(tw / 4, 0));
    bib.notch(P(bw / 4, H));
    bib.notch(P((tw + bw) / 4 - 0.6, H * 0.5));
    bib.grain(P(bw * 0.2, 4), P(bw * 0.2, H - 3));
    pieces.push(bib);
    matches.push(w2Self('bib.top', 'Верх грудки: основная деталь + подкладка'));
    matches.push(w2Self('bib.side', 'Бока грудки: основная деталь + подкладка'));
    matches.push(w2Self('bib.waist', 'Низ грудки: притачивается к поясу'));
    checks.push({ name: 'Ширина грудки по талии', got: 2 * bib.edgeLen('waist'), want: bw, tol: 0.01 });
    checks.push({ name: 'Грудка не шире половины обхвата талии', got: Math.min(bw, r.dims.Cw / 2), want: bw, tol: 0.01 });

    // бретели
    const strapLen = Math.round(m.frontLength - H + m.backLength + 6 + (p.crossed ? 8 : 0));
    const strap = ctx.rect(
      { id: 'strap', name: 'Бретель', qty: 2, schematic: true, note: `Длина ${strapLen} см, ширина ${sw} см в готовом виде; уточнить на примерке` },
      strapLen, sw * 2,
      { top: { edge: 'top' }, bottom: { edge: 'fold', fold: true }, left: { edge: 'end' }, right: { edge: 'end' } },
    );
    strap.guide([P(0, sw), P(strapLen, sw)], { style: 'dashdot', label: 'сгиб' });
    strap.grain(P(8, sw * 0.5), P(strapLen - 8, sw * 0.5));
    pieces.push(strap);
    matches.push(w2Self('strap.top', 'Длинный шов бретели'));
    matches.push({ a: 'strap.left', b: 'strap.right', tol: 0.01, label: 'Концы бретели' });
    checks.push({ name: 'Две бретели умещаются на верхнем срезе грудки', got: tw - 2 * sw, want: Math.max(6, tw - 2 * sw), tol: 0.01 });

    if (p.pockets) {
      pieces.push(w2PatchPocket(ctx, { width: 15, height: 17, qty: 2 }));
      matches.push(...w2PocketMatches('pocket'));
      matches.push(w2Self('pocket.right', 'Правая сторона кармана (подвернуть)'));
    }
    const notes = [
      `Готовый обхват талии ${r1(r.dims.Cw)} см, бёдер ${r1(r.dims.Ch)} см, ширина по низу ≈ ${r1(r.dims.Ch + 4 * p.flare)} см.`,
      `Грудка ${tw}×${H} см (верх ${tw} см, низ ${bw} см), бретели ${strapLen} × ${sw} см${p.crossed ? ', скрещиваются на спине' : ''}.`,
      'Молния — в левый боковой шов юбки и пояса; бретели пристёгиваются к заднему поясу пуговицами.',
    ];
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 7. Платье-кафтан ─────────────────────────
const SLEEVE_FRAC = { short: 0.4, threequarter: 0.7, long: 1 };
const dressKaftan = {
  id: 'dress-kaftan', name: 'Платье-кафтан', category: 'dresses', audience: ['women'], level: 1,
  summary: 'Прямой широкий кафтан с глубоким V-вырезом, широкими рукавами и боковыми разрезами',
  measures: ['height', 'bust', 'neck', 'upperArm', 'wrist', 'armLength'],
  hem: 3,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 70, max: 150, step: 1, default: (m) => Math.round(m.height * 0.68), help: '100–115 см — миди, 140 см — в пол.' },
    { id: 'ease', label: 'Свобода по груди', type: 'number', unit: 'см', min: 14, max: 46, step: 2, default: 30, help: 'Насколько готовый обхват больше обхвата груди. 14 см — мягко, 40 — «оверсайз».' },
    { id: 'sleeve', label: 'Длина рукава', type: 'select', options: SLEEVES.filter((s) => s.value !== 'none'), default: 'threequarter' },
    { id: 'sleeveType', label: 'Крой рукава', type: 'select', default: 'wing', options: [{ value: 'wing', label: 'Широкий «крыло» (без оката)' }, { value: 'setin', label: 'Втачной с окатом' }], help: '«Крыло» — исторический крой кафтана; втачной рукав садится по фигуре и повторяет пройму.' },
    { id: 'cuffWidth', label: 'Раствор рукава по низу', type: 'number', unit: 'см', min: 20, max: 50, step: 2, default: (m) => Math.round(m.wrist + 18), help: 'Полный обхват рукава по низу. Узкий — для манжет, широкий — «колокол».' },
    { id: 'neckDepth', label: 'Глубина выреза спереди', type: 'number', unit: 'см', min: 8, max: 34, step: 1, default: 20, help: 'От линии плеча у шеи вниз по середине переда.' },
    { id: 'slit', label: 'Боковые разрезы', type: 'number', unit: 'см', min: 0, max: 26, step: 1, default: 12 },
    { id: 'sash', label: 'Пояс-кушак', type: 'bool', default: false },
    { id: 'sashWidth', label: 'Ширина пояса', type: 'number', unit: 'см', min: 4, max: 14, step: 1, default: 8 },
  ],
  info: {
    fabrics: 'Вискоза, штапель, шифон в два слоя, лён, жаккард, шёлк. Для зимнего кафтана — плотный трикотаж, лёгкая шерсть.',
    notions: 'Клеевой флизелин для обтачки выреза (15 × 90 см); нитки в тон. Молнии и пуговицы не нужны.',
    steps: [
      'Продублируйте обтачки выреза и горловины спинки флизелином, обметайте наружные края.',
      'Стачайте плечевые швы полочек со спинкой, разутюжьте припуски.',
      'Стачайте полочки по середине переда от низа до начала выреза, разутюжьте.',
      'Соедините обтачки по плечевым швам, притачайте к горловине и вырезу, выверните, выметайте кант и приутюжьте; закрепите обтачку у плечевых швов ручными стежками.',
      'Сшейте по две половинки каждого рукава (верхний и нижний швы), оставив пройму открытой.',
      'Притачайте рукава к пройме (перед и спинка), совмещая надсечки по плечевой линии.',
      'Стачайте боковые швы от подмышки вниз до метки разреза, затем нижние швы рукавов; концы строчек закрепите.',
      'Обработайте разрезы по бокам: подогните 1 см + 1 см и застрочьте.',
      'Подогните низ кафтана и рукавов на 3 см, подшейте потайным швом, отутюжьте.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const r = w2Kaftan(ctx, {
      ease: p.ease, length: p.length, sleeveLen: Math.round(m.armLength * SLEEVE_FRAC[p.sleeve]), cuffWidth: p.cuffWidth,
      neckDepth: p.neckDepth, slit: p.slit, sash: p.sash, sashWidth: p.sashWidth, sleeveType: p.sleeveType,
    });
    return { pieces: r.pieces, matches: r.matches, checks: r.checks, notes: r.notes };
  },
};

// ───────────────────────── 8. Платье-поло ─────────────────────────
const dressPolo = {
  id: 'dress-polo', name: 'Платье-поло', category: 'dresses', audience: ['women'], level: 2,
  summary: 'Трикотажное платье с отложным воротником, планкой на пуговицах и рукавом с манжетой-рибаной',
  measures: TORSO_M,
  hem: 2.5,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 62, max: 120, step: 1, default: (m) => Math.round(m.height * 0.56), help: 'От высшей точки плеча вниз до низа. Около 90 см — выше колена.' },
    { id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: [{ value: 'knit', label: 'Трикотаж (пике, джерси)' }, { value: 'stretch', label: 'Тканая с эластаном' }], default: 'knit' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES.filter((s) => s.value !== 'none'), default: 'short' },
    { id: 'cuff', label: 'Манжета-рибана на рукаве', type: 'bool', default: true },
    { id: 'cuffHeight', label: 'Высота манжеты', type: 'number', unit: 'см', min: 3, max: 7, step: 0.5, default: 4 },
    { id: 'collarHeight', label: 'Высота воротника', type: 'number', unit: 'см', min: 5, max: 9, step: 0.5, default: 7 },
    { id: 'placketLen', label: 'Длина планки', type: 'number', unit: 'см', min: 10, max: 24, step: 1, default: 15 },
    { id: 'flare', label: 'Расширение книзу', type: 'number', unit: 'см', min: 0, max: 8, step: 1, default: 2 },
    { id: 'slit', label: 'Боковые разрезы', type: 'number', unit: 'см', min: 0, max: 20, step: 1, default: 8 },
    { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: false },
  ],
  info: {
    fabrics: 'Трикотаж пике, хлопковый джерси, футер-лёгкий, вискозный трикотаж; тканая ткань с эластаном.',
    notions: 'Клеевой флизелин (воротник, планка, 15 × 30 см); 3–4 пуговицы 12–14 мм; рибана для манжет (по необходимости); нитки для трикотажа, игла для трикотажа.',
    steps: [
      'Продублируйте флизелином планку и подворотник; вырежьте воротник из верхней и нижней ткани.',
      'Разрежьте перед по середине на длину планки, обработайте разрез планкой: притачайте полосу, подогните, застрочьте.',
      'Стачайте плечевые швы, обметайте, не растягивая шов, разутюжьте.',
      'Соедините верхний и нижний воротник по наружному краю, выверните, выметайте кант, приутюжьте.',
      'Втачайте воротник в горловину, концы воротника доведите до краёв планки; закрепите шов обтачкой или обмётыванием.',
      'Втачайте рукава, совмещая надсечки (перед — одна, спинка — две).',
      'Сшейте манжеты-рибану в кольцо, сложите вдвое, притачайте к низу рукава (манжета меньше рукава — слегка растяните при притачивании).',
      'Стачайте боковые швы и швы рукавов одной строчкой от манжеты до метки разреза.',
      'Подогните низ и разрезы по бокам на 2,5 см, застрочьте двойной иглой или зигзагом.',
      'Разметьте и прорежьте петли на планке, пришейте пуговицы.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'knit';
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric) + (p.fit === 'loose' ? 0 : 2),
      waistEase: waistEase(p.fit, fabric) + (p.darts ? 0 : 4),
      hipEase: hipEase('dress', p.fit, fabric),
      length: p.length,
      neckShape: 'round',
      neckFrontDepth: m.neck / 6 + 0.5 + 2.5,
      darts: p.darts,
      flare: p.flare,
    });
    const pieces = [t.back, t.front];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [...t.notes];

    const slit = Math.min(p.slit, Math.max(0, p.length - t.m.yWaist - 6));
    w2MarkSlit(t.back, 'side', slit);
    w2MarkSlit(t.front, 'side', slit);

    // разрез планки
    const d0 = t.m.neckFrontDepth;
    t.front.guide([P(0, d0), P(0, p.placketLen)], { style: 'dashdot', label: 'разрез' });
    t.front.text(P(1.1, (d0 + p.placketLen) / 2), 'разрез под планку', { size: 0.3, angle: -90 });
    t.front.notch(P(0, p.placketLen));
    const pl = placket(ctx, { id: 'placket', name: 'Планка поло', length: p.placketLen + 4, width: 7 });
    pl.cuts[0].qty = 2;
    pieces.push(pl);
    matches.push(w2Self('placket.top', 'Продольный срез планки (подвернуть)'));
    matches.push(w2Self('placket.bottom', 'Продольный срез планки (подвернуть)'));
    matches.push({ a: 'placket.left', b: 'placket.right', tol: 0.05, label: 'Концы планки' });

    // воротник
    const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
    const stand = r1(p.collarHeight * 0.42);
    const fall = r1(p.collarHeight - stand);
    const collar = poloCollar(ctx, { id: 'collar', name: 'Воротник-поло', neckLen, stand, fall, frontGap: 1.5 });
    collar.note = 'Кроить 2 детали: верхний и нижний воротник; верхний продублировать флизелином. Линия перегиба стойки — на детали';
    pieces.push(collar);
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar.neckline', ease: -3, tol: 0.5, label: 'Воротник поло ↔ горловина' });
    matches.push(w2Self('collar.top', 'Наружный край воротника: верхний + нижний воротник'));
    matches.push(w2Self('collar.end', 'Концы воротника: верхний + нижний воротник'));

    if (p.sleeve !== 'none') {
      const sl = w2AddSleeve(ctx, t.m, p.sleeve, fabric, pieces, matches, checks, notes);
      if (p.cuff) {
        const hemE = sl.pc.edges.find((e) => e.id === 'hem');
        hemE.kind = 'seam';
        hemE.sa = ctx.sa;
        const cuffLen = r1(sl.hemW * 0.9);
        const cf = mensCuff(ctx, { id: 'cuff', name: 'Манжета-рибана', length: cuffLen, height: p.cuffHeight });
        cf.cuts[0].material = 'rib';
        pieces.push(cf);
        matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: 0.9, tol: 0.5, label: 'Манжета ↔ низ рукава (манжета меньше на 10 %)' });
        matches.push({ a: 'cuff.top', b: 'cuff.bottom', tol: 0.05, label: 'Половины манжеты равны' });
        matches.push({ a: 'cuff.left', b: 'cuff.right', tol: 0.05, label: 'Шов манжеты в кольцо' });
        notes.push(`Манжета ${cuffLen} × ${p.cuffHeight * 2} см (в сложенном виде высота ${p.cuffHeight} см), кроить 2 шт. из рибаны.`);
      }
    }
    checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom, want: p.length, tol: 0.5 });
    notes.push(`Разрез планки ${p.placketLen} см, воротник ${r1(collar.edgeLen('neckline'))} см по горловине, высота ${p.collarHeight} см.`);
    return { pieces, matches, checks, notes };
  },
};

export default [dressTunic, dressPinafore, dressKaftan, dressPolo];
