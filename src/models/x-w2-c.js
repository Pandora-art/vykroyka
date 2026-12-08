// Группа W2, часть 3: макси с юбкой-солнце, облегающее платье с рукавом, халтер, комбинезон.
import { P } from '../core/geom.js';
import { w2Torso, w2Tie, w2Facing, w2ArmholeDepth } from '../blocks/w2-torso.js';
import { w2AddSleeve, w2MarkSlit, w2Self, w2DartSum, w2ArmholeBinding, r1 } from '../blocks/w2-common.js';
import { circleSkirt } from '../blocks/skirt-shapes.js';
import { trouserLegs } from '../blocks/trousers.js';
import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase, waistEase, hipEase } from '../blocks/ease.js';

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

// ───────────────────────── 9. Платье макси с юбкой-солнце ─────────────────────────
const dressMaxiSun = {
  id: 'dress-maxi-sun', name: 'Платье макси с юбкой-солнце', category: 'dresses', audience: ['women'], level: 2,
  summary: 'Приталенный лиф с вытачками и длинная юбка-солнце из секторов, притачанная по талии',
  measures: [...TORSO_M, 'waistHeight'],
  hem: 1.5,
  params: [
    { id: 'length', label: 'Длина юбки от талии', type: 'number', unit: 'см', min: 55, max: 125, step: 1, default: (m) => Math.round(m.waistHeight - 8), help: 'От линии талии до низа. Макси — до щиколотки (рост × 0,58), миди — 70–80 см.' },
    { id: 'fraction', label: 'Крой юбки', type: 'select', options: [{ value: '1', label: 'Солнце (полный круг)' }, { value: '0.75', label: '¾ круга' }, { value: '0.5', label: 'Полусолнце' }], default: '1', help: 'Чем больше круг, тем пышнее юбка и больше расход ткани.' },
    { id: 'fit', label: 'Посадка лифа', type: 'select', options: FIT_OPTIONS.filter((o) => o.value !== 'loose'), default: 'fitted' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: 'woven' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'none' },
    { id: 'neck', label: 'Горловина', type: 'select', options: NECK, default: 'boat' },
    { id: 'darts', label: 'Вытачки лифа', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Вискоза, штапель, креп, шифон на подкладке, лёгкая шерсть, трикотаж-милано; юбка из летящей ткани с «весом».',
    notions: 'Потайная молния 40–45 см в левый боковой шов; клеевой флизелин для обтачки горловины; нитки в тон.',
    steps: [
      'Стачайте вытачки лифа, заутюжьте к центру.',
      'Стачайте плечевые швы, обметайте, разутюжьте.',
      'Обработайте горловину обтачкой, выверните, выметайте кант.',
      'Втачайте рукава (если выбраны), совмещая надсечки.',
      'Стачайте боковые швы лифа, оставив левый шов открытым на 20 см под молнию.',
      'Соедините сектора юбки: стачайте боковые срезы, оставив левый срез открытым под молнию; проверьте, что нити сектора по краю идут по косой — дайте юбке «отвисеться» сутки.',
      'Подровняйте низ юбки по лекалу окружности (равное расстояние от талии).',
      'Притачайте юбку к лифу, совместив боковые швы и надсечки; припуски обметайте, заутюжьте вверх.',
      'Вшейте потайную молнию в левый боковой шов от горловины вниз до юбки.',
      'Подогните низ узким рулевым швом 0,7 см (оверлоком или краем «зигзагом») — по косой срезу тянется.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const yNat = Math.max(30, m.backLength - 1);
    const wE = fabric === 'woven' ? 3 : 2;
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric),
      waistEase: wE,
      waistY: yNat - 2,
      length: yNat,
      bottom: 'seam',
      neckShape: p.neck,
      darts: p.darts,
      frontDarts: true,
    });
    const c = circleSkirt(ctx, { fraction: Number(p.fraction), length: p.length, waistEase: wE });
    const pieces = [t.back, t.front, ...c.pieces];
    const matches = [...t.matches, ...c.matches];
    const checks = [...t.checks, ...c.checks];
    const notes = [...t.notes];
    matches.push({ a: ['front.waist', 'back.waist'], mulA: 2, b: 'sector.waist', mulB: c.dims.sectors, tol: 0.8, label: 'Лиф ↔ верх юбки по линии талии' });

    const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
    pieces.push(w2Facing(ctx, { id: 'neck-facing', name: 'Обтачка горловины', length: neckLen, width: 3, note: 'Продублировать флизелином, кроить по косой' }));
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neck-facing.top', tol: 0.5, label: 'Обтачка ↔ горловина' });
    if (p.sleeve !== 'none') w2AddSleeve(ctx, t.m, p.sleeve, fabric, pieces, matches, checks, notes);
    else w2ArmholeBinding(ctx, ['back.armhole', 'back.armhole', 'front.armhole', 'front.armhole'], 2 * (t.back.edgeLen('armhole') + t.front.edgeLen('armhole')), pieces, matches);

    checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom + (c.dims.R - c.dims.r), want: yNat + p.length, tol: 0.5 });
    notes.push(`Юбка: радиус по талии ${r1(c.dims.r)} см, по низу ${r1(c.dims.R)} см, ширина низа по кругу ≈ ${r1(c.dims.hemLen)} см (раскладка сектора ${r1(c.dims.R)} × ${r1(c.dims.R * 1.42)} см).`);
    notes.push(`Секторов юбки: ${c.dims.sectors}. Расход ткани ориентировочно ${r1((c.dims.R * 2 + 6) / 100 * (c.dims.sectors > 2 ? 1.0 : 0.6) * 2 + 1)} м при ширине 150 см — раскладывайте на месте.`);
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 10. Платье облегающее с рукавом ─────────────────────────
const dressBodycon = {
  id: 'dress-bodycon-sleeve', name: 'Платье облегающее с рукавом', category: 'dresses', audience: ['women'], level: 2,
  summary: 'Облегающее трикотажное платье с зауженным низом, рукавом по руке и бейкой на горловине',
  measures: TORSO_M,
  hem: 2.5,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 70, max: 125, step: 1, default: (m) => Math.round(m.height * 0.58), help: 'От высшей точки плеча вниз до низа. 95 см — до колена, 110 — миди.' },
    { id: 'fit', label: 'Посадка', type: 'select', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }], default: 'fitted' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: [{ value: 'knit', label: 'Трикотаж (тянется от 40 %)' }, { value: 'stretch', label: 'Тканая с эластаном' }], default: 'knit' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES.filter((s) => s.value !== 'none'), default: 'long' },
    { id: 'neck', label: 'Горловина', type: 'select', options: NECK, default: 'round' },
    { id: 'taper', label: 'Сужение к низу', type: 'number', unit: 'см', min: 0, max: 5, step: 0.5, default: 2, help: 'На сколько сантиметров низ у каждой четверти уже обхвата бёдер. 0 — прямой силуэт, 4–5 — «карандаш» (нужен разрез).' },
    { id: 'slit', label: 'Боковые разрезы', type: 'number', unit: 'см', min: 0, max: 30, step: 1, default: 12, help: 'Обязательны при сильном сужении, чтобы можно было сделать шаг.' },
    { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: false, help: 'Для тканей с эластаном, не тянущихся по ширине, включите вытачки.' },
  ],
  info: {
    fabrics: 'Трикотаж: вискозный джерси, футер-интерлок, рибана-лапша, плотный трикотаж 40–60 % растяжения; тканая ткань с 3 % эластана.',
    notions: 'Трикотажные нитки и игла «джерси»; клеевая лента против растяжения для плечевых швов (1 см); трикотажная бейка на горловину (из той же ткани, 3 × 60 см).',
    steps: [
      'Заутюжьте вдоль плечевых срезов клеевую ленту против растяжения.',
      'Стачайте плечевые швы эластичной строчкой (зигзаг узкий или оверлок), разутюжьте припуски на спинку.',
      'Обработайте горловину бейкой из той же ткани: она короче горловины на 10 %, чтобы вырез не растягивался; притачайте, подогните, застрочьте.',
      'Втачайте рукава, совмещая надсечки: перед — одна, спинка — две.',
      'Стачайте боковые швы вместе со швами рукавов одной строчкой, не доходя до верха разреза.',
      'Оберните разрезы: подогните 1 см и застрочьте узкой строчкой (двойной иглой).',
      'Подогните низ рукавов и изделия на 2,5 см, застрочьте двойной иглой.',
      'Отутюжьте через влажную ткань, не растягивая.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'knit';
    const t = w2Torso(ctx, {
      chestEase: Math.max(0, chestEase('top', p.fit, fabric)),
      waistEase: waistEase(p.fit, fabric),
      hipEase: hipEase('dress', p.fit, fabric),
      length: p.length,
      neckShape: p.neck,
      darts: p.darts,
      flare: -p.taper,
    });
    const pieces = [t.back, t.front];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [...t.notes];

    const slit = Math.min(p.slit, Math.max(0, p.length - t.m.yWaist - 8));
    w2MarkSlit(t.back, 'side', slit);
    w2MarkSlit(t.front, 'side', slit);
    if (p.taper >= 3.5 && slit < 10) notes.push('Внимание: при сужении 3,5 см и больше сделайте разрезы не менее 10 см — иначе в платье трудно ходить.');

    const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
    const bind = w2Facing(ctx, { id: 'neck-binding', name: 'Бейка горловины (трикотаж)', length: neckLen * 0.9, width: 1.5, note: `Длина ${r1(neckLen * 0.9)} см — на 10 % короче горловины; кроить вдоль нити по самому растяжимому направлению` });
    bind.cuts[0].material = 'knit';
    pieces.push(bind);
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neck-binding.top', ratio: 0.9, tol: 0.6, label: 'Бейка ↔ горловина (на 10 % короче)' });

    w2AddSleeve(ctx, t.m, p.sleeve, fabric, pieces, matches, checks, notes);
    checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom, want: p.length, tol: 0.5 });
    notes.push(`Ширина по низу ${r1(4 * t.m.hemQ)} см (бёдра ${r1(t.m.hipGirth)} см, сужение ${p.taper} см × 4). Разрезы ${slit} см.`);
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 11. Платье халтер ─────────────────────────
const dressHalter = {
  id: 'dress-halter', name: 'Платье с американской проймой (халтер)', category: 'dresses', audience: ['women'], level: 2,
  summary: 'Платье с лямкой-«американкой» на шее, открытыми плечами и спиной, расклешённым низом',
  measures: TORSO_M,
  hem: 3,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 70, max: 135, step: 1, default: (m) => Math.round(m.height * 0.6), help: 'От основания шеи вниз до низа.' },
    { id: 'fit', label: 'Посадка', type: 'select', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }], default: 'fitted' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS.filter((o) => o.value !== 'knit'), default: 'stretch' },
    { id: 'neckDepth', label: 'Вырез спереди', type: 'number', unit: 'см', min: 8, max: (m) => Math.round(w2ArmholeDepth(m.bust) - 2), step: 1, default: (m) => Math.round(w2ArmholeDepth(m.bust) - 6), help: 'От основания шеи до верха переда по середине. Чем больше значение, тем ниже вырез.' },
    { id: 'strapWidth', label: 'Ширина лямки', type: 'number', unit: 'см', min: 3, max: 8, step: 0.5, default: 4.5, help: 'Ширина полосы у шеи; ниже она плавно расходится в пройму.' },
    { id: 'backTop', label: 'Высота спинки над линией груди', type: 'number', unit: 'см', min: 2.5, max: 12, step: 0.5, default: 6, help: '2,5 — спинка открыта до линии груди, 12 — закрыта выше лопаток.' },
    { id: 'flare', label: 'Расширение книзу', type: 'number', unit: 'см', min: 0, max: 12, step: 1, default: 5, help: 'Сколько добавляется к каждой четверти низа по сравнению с бёдрами.' },
    { id: 'tieLen', label: 'Длина завязок на шее', type: 'number', unit: 'см', min: 25, max: 90, step: 5, default: 50 },
    { id: 'darts', label: 'Вытачки на талии', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Тканая ткань с эластаном, крепдешин, сатин, вискоза, шифон на подкладке, лён.',
    notions: 'Потайная молния 40 см в левый боковой шов; клеевой флизелин (обтачка верха и пройм, 25 × 150 см); нитки в тон; крючок на горловине (по желанию).',
    steps: [
      'Продублируйте флизелином обтачку верха и пройм.',
      'Стачайте вытачки на переде и спинке, заутюжьте к центру.',
      'Стачайте завязки по длинным краям и по свободному концу, выверните, приутюжьте.',
      'Вшейте завязки между слоями в верх лямок переда.',
      'Притачайте обтачку к верху спинки, к вырезу и проймам переда; надсеките припуски по закруглениям, выверните и приутюжьте.',
      'Стачайте боковые швы, оставив левый шов открытым под молнию.',
      'Вшейте потайную молнию в левый боковой шов до линии пройм.',
      'Закрепите обтачку по боковым швам ручными стежками.',
      'Подогните низ на 3 см и подшейте потайным швом.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric) - 2,
      waistEase: waistEase(p.fit, fabric),
      hipEase: hipEase('dress', p.fit, fabric),
      length: p.length,
      top: 'halter',
      halterDepth: p.neckDepth,
      strapWidth: p.strapWidth,
      backTop: p.backTop,
      darts: p.darts,
      frontDarts: true,
      flare: p.flare,
    });
    const pieces = [t.back, t.front];
    const matches = [...t.matches];
    const checks = [...t.checks];
    const notes = [...t.notes];

    const faceLen = 2 * (t.front.edgeLen('neck') + t.front.edgeLen('armhole') + t.back.edgeLen('top'));
    pieces.push(w2Facing(ctx, { id: 'facing', name: 'Обтачка верха переда и спинки', length: faceLen, width: 3, note: 'Продублировать флизелином, кроить по косой' }));
    matches.push({ a: ['front.neck', 'front.armhole', 'back.top'], mulA: 2, b: 'facing.top', tol: 0.6, label: 'Обтачка ↔ верхний край (вырез, проймы, спинка)' });

    const sw = p.strapWidth;
    const tie = ctx.rect(
      { id: 'tie', name: 'Завязка на шее', qty: 4, schematic: true, note: '2 завязки по 2 слоя; концы закруглить или срезать наискосок' },
      p.tieLen, sw,
      { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'attach' }, right: { edge: 'end' } },
    );
    tie.grain(P(8, sw * 0.5), P(p.tieLen - 8, sw * 0.5));
    pieces.push(tie);
    matches.push({ a: 'front.strap', mulA: 2, b: 'tie.attach', mulB: 2, tol: 0.1, label: 'Завязки ↔ верх лямок' });
    matches.push({ a: 'tie.top', b: 'tie.bottom', tol: 0.05, label: 'Длинные края завязки' });
    matches.push(w2Self('tie.end', 'Свободный конец завязки'));

    checks.push({ name: 'Длина изделия от плеча', got: t.m.yBottom, want: p.length, tol: 0.5 });
    notes.push(`Лямка-«американка» шириной ${sw} см у шеи, вырез спереди ${p.neckDepth} см, спинка выше линии груди на ${p.backTop} см.`);
    notes.push('Молния — в левый боковой шов; без бюстгальтера вырез поддерживается вытачками и подкладкой по желанию.');
    return { pieces, matches, checks, notes };
  },
};

// ───────────────────────── 12. Комбинезон женский ─────────────────────────
const jumpsuit = {
  id: 'jumpsuit-women', name: 'Комбинезон женский', category: 'trousers', audience: ['women'], level: 3,
  summary: 'Комбинезон с приталенным лифом, широкими брюками, боковыми карманами и поясом-завязкой',
  measures: [...TORSO_M, 'rise', 'thigh', 'knee', 'inseam', 'waistHeight'],
  hem: 3,
  params: [
    { id: 'length', label: 'Длина брюк по боку', type: 'number', unit: 'см', min: (m) => Math.max(60, Math.round(m.rise + m.inseam * 0.55)), max: (m) => Math.round(m.waistHeight + 4), step: 1, default: (m) => Math.round(m.waistHeight - 3), help: 'От линии талии до низа по боковому шву. Полная длина — примерно на 2–3 см выше пола.' },
    { id: 'fit', label: 'Посадка', type: 'select', options: [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }], default: 'semi' },
    { id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS.filter((o) => o.value !== 'knit'), default: 'woven' },
    { id: 'sleeve', label: 'Рукав', type: 'select', options: SLEEVES, default: 'short' },
    { id: 'neck', label: 'Горловина', type: 'select', options: NECK, default: 'v' },
    { id: 'kneeC', label: 'Ширина штанины на колене (обхват)', type: 'number', unit: 'см', min: 32, max: 110, step: 1, default: (m) => Math.round(m.knee + 16) },
    { id: 'hemC', label: 'Ширина штанины по низу (обхват)', type: 'number', unit: 'см', min: 30, max: 110, step: 1, default: (m) => Math.round(m.knee + 20), help: 'Обхват одной штанины по низу: 40 см — прямые, 60+ — широкие.' },
    { id: 'bodyEase', label: 'Прибавка по длине корпуса', type: 'number', unit: 'см', min: 1.5, max: 6, step: 0.5, default: 3, help: 'Запас на сидение и наклоны: в комбинезоне посадка должна быть длиннее, чем у брюк на поясе.' },
    { id: 'belt', label: 'Пояс-завязка', type: 'bool', default: true },
    { id: 'pockets', label: 'Карманы в боковых швах', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Креп, вискоза, тенсел, лён с вискозой, костюмная ткань, плотный трикотаж-кади; ткань с эластаном 2–3 %.',
    notions: 'Потайная молния 50 см в левый боковой шов (от груди до бедра); клеевой флизелин для обтачки горловины (20 × 80 см); 1 крючок на горловине; нитки в тон.',
    steps: [
      'Стачайте вытачки на лифе и на брюках, заутюжьте к центру.',
      'Стачайте плечевые швы лифа, обработайте горловину обтачкой.',
      'Втачайте рукава (если выбраны), совмещая надсечки.',
      'Соедините мешковину кармана с боковыми срезами брюк, обработайте входы карманов.',
      'Стачайте боковые швы брюк и шаговые швы, затем средний шов (шаговые кривые) от низа переда до низа спинки.',
      'Стачайте боковые швы лифа, оставив левый шов открытым на 50 см под молнию.',
      'Притачайте брюки к лифу по линии талии, совмещая надсечки и боковые швы; припуски обметайте и обложите в сторону лифа.',
      'Вшейте потайную молнию в левый боковой шов от горловины до бедра, пришейте крючок.',
      'Сложите пояс-завязку вдоль, стачайте, выверните; пояс пропустите в шлёвки или завяжите свободно.',
      'Подогните низ брюк на 3 см, подшейте потайным швом, отутюжьте стрелки.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fabric = FABRIC_KIND[p.fabric] || 'woven';
    const yNat = Math.max(30, m.backLength - 1);
    const wE = fabric === 'woven' ? 4 : 3;
    const t = w2Torso(ctx, {
      chestEase: chestEase('top', p.fit, fabric) + 2,
      waistEase: wE,
      waistY: yNat - 2,
      length: yNat,
      bottom: 'seam',
      neckShape: p.neck,
      darts: true,
      frontDarts: true,
    });
    const r = trouserLegs(ctx, {
      length: p.length,
      hipEase: hipEase('trousers', p.fit, fabric) + 2,
      fit: p.fit,
      kneeC: p.kneeC,
      hemC: p.hemC,
      depthEase: p.bodyEase + 1,
      waistDrop: 0,
      widthEase: 0,
      waistEase: wE,
    });
    const legF = r.front;
    const legB = r.back;
    legF.id = 'leg-front'; legF.name = 'Перед брюк';
    legB.id = 'leg-back'; legB.name = 'Спинка брюк';

    const pieces = [t.back, t.front, legF, legB];
    const matches = [...t.matches];
    const checks = [...t.checks, ...r.checks.map((c) => ({ ...c, tol: /бёдер/.test(c.name) ? Math.max(c.tol ?? 0.5, 1.2) : c.tol }))];
    const notes = [...t.notes];
    matches.push(
      { a: 'leg-front.side', b: 'leg-back.side', tol: 0.4, label: 'Боковые срезы брюк' },
      { a: 'leg-front.inseam', b: 'leg-back.inseam', tol: 0.6, label: 'Шаговые срезы брюк' },
      w2Self('leg-front.rise', 'Средний шов переда: левая ↔ правая штанина'),
      w2Self('leg-back.rise', 'Средний шов спинки: левая ↔ правая штанина'),
    );
    // линия талии: брюки ↔ низ лифа; вытачки брюк уменьшают длину на их ширину
    const darts = 2 * (w2DartSum(legF) + w2DartSum(legB));
    matches.push({
      a: ['leg-front.waist', 'leg-back.waist'], mulA: 2,
      b: ['front.waist', 'back.waist'], mulB: 2,
      ease: -darts, tol: Math.max(2.5, 0.03 * m.waist), label: 'Брюки ↔ лиф по линии талии (с учётом вытачек)',
    });

    const neckLen = 2 * (t.front.edgeLen('neck') + t.back.edgeLen('neck'));
    pieces.push(w2Facing(ctx, { id: 'neck-facing', name: 'Обтачка горловины', length: neckLen, width: 3, note: 'Продублировать флизелином, кроить по косой' }));
    matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neck-facing.top', tol: 0.5, label: 'Обтачка ↔ горловина' });
    if (p.sleeve !== 'none') w2AddSleeve(ctx, t.m, p.sleeve, fabric, pieces, matches, checks, notes);

    if (p.pockets) {
      const bag = ctx.rect(
        { id: 'pocket-bag', name: 'Мешковина кармана', qty: 4, material: 'lining', note: 'Выкроить из подкладочной или основной ткани; 2 пары' },
        17, 20,
        { top: { edge: 'mouth' }, right: { edge: 'right' }, bottom: { edge: 'bottom' }, left: { edge: 'left' } },
      );
      bag.grain(P(8, 3), P(8, 17));
      bag.notch(P(0, 4));
      bag.notch(P(0, 16));
      pieces.push(bag);
      matches.push(
        { a: 'pocket-bag.mouth', b: 'pocket-bag.bottom', tol: 0.05, label: 'Вход и дно кармана' },
        { a: 'pocket-bag.left', b: 'pocket-bag.right', tol: 0.05, label: 'Стороны мешковины' },
      );
    }
    if (p.belt) {
      const tie = w2Tie(ctx, { length: m.waist + 80, width: 4, name: 'Пояс-завязка' });
      pieces.push(tie);
      matches.push(w2Self('tie.top', 'Длинный шов пояса'));
      matches.push({ a: 'tie.end', b: 'tie.end', tol: 0.01, label: 'Концы пояса' });
    }
    checks.push({ name: 'Длина изделия от плеча (лиф + брюки)', got: t.m.yBottom + p.length, want: yNat + p.length, tol: 0.5 });
    notes.push(`Готовый обхват талии ${r1(m.waist + wE)} см, по бёдрам ${r1(r.dims.Ch)} см; штанина по низу ${p.hemC} см.`);
    notes.push(`Кроить: спинка лифа 1 на сгибе, перед лифа 1 на сгибе, перед брюк 2 (зеркально), спинка брюк 2 (зеркально)${p.pockets ? ', мешковина кармана 4' : ''}.`);
    return { pieces, matches, checks, notes };
  },
};

export default [dressMaxiSun, dressBodycon, dressHalter, jumpsuit];
