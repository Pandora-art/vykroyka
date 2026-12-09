// Группа M1 (часть B): мужская верхняя одежда — пиджак, рабочая куртка, пальто, ветровка, жилет, кардиган.
import { P, clamp } from '../core/geom.js';
import { m1Body, m1ArmholeDepth } from '../blocks/m1-body.js';
import { m1TwoSeamSleeve } from '../blocks/m1-sleeve.js';
import {
  m1Rib, m1Hood, m1StandCollar, m1LapelCollar, m1PatchPocket, m1Flap, m1Welt, m1Facing, m1Cuff, m1Strap, m1Placket,
} from '../blocks/m1-details.js';
import { m1LapelFacing, m1FrontLining, m1PocketBag } from '../blocks/m1-tailor.js';
import {
  FIT_OPTIONS, FABRIC_OPTIONS, chestEase, M1_MEASURES, fabricKind, lengthParam, fitParam, fabricParam,
  addSetInSleeve, addDropSleeve, armholeRefs, backId, backBottomId, bodyPieces, addBackLining,
} from '../blocks/m1-common.js';

const f1 = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

/** Положение линии перегиба лацкана по числу пуговиц. */
const breakYFor = (m, buttons) => {
  const yChest = m1ArmholeDepth(m.bust);
  const yWaist = Math.max(32, m.backLength);
  return { 1: yWaist + 2, 2: yWaist - 1, 3: yChest + (yWaist - yChest) * 0.5 }[buttons] ?? yWaist - 1;
};

// ───────────────────────── Пиджак ─────────────────────────
const blazer = {
  id: 'mens-blazer', name: 'Мужской пиджак', category: 'outerwear', audience: ['men'], level: 3,
  summary: 'Однобортный пиджак с лацканами-«ступенькой», бочком, шлицей на спинке, двухшовным рукавом и тремя карманами',
  measures: M1_MEASURES, hem: 3.5,
  params: [
    lengthParam(66, 90, 29, 'Классический пиджак закрывает ягодицы: примерно до середины ладони опущенной руки.'),
    fitParam('semi', [{ value: 'fitted', label: 'Приталенный' }, { value: 'semi', label: 'Полуприлегающий' }, { value: 'loose', label: 'Свободный' }]),
    fabricParam('woven'),
    { id: 'buttons', label: 'Число пуговиц', type: 'select', default: '2', options: [{ value: '1', label: 'Одна пуговица' }, { value: '2', label: 'Две пуговицы' }, { value: '3', label: 'Три (верхняя на перегибе)' }], help: 'От этого зависит, где начинается линия перегиба лацкана.' },
    { id: 'lapelW', label: 'Ширина лацкана', type: 'number', unit: 'см', min: 6.5, max: 11, step: 0.5, default: 8.5, help: 'Современный пиджак — 7–8,5 см, классический — 9–10 см.' },
    { id: 'vent', label: 'Шлица на спинке', type: 'number', unit: 'см', min: 0, max: 30, step: 1, default: 22, help: '0 — без шлицы; 20–25 см — стандартная центральная шлица.' },
    { id: 'chestPocket', label: 'Нагрудный карман-листочка', type: 'bool', default: true },
    { id: 'flapPockets', label: 'Боковые карманы с клапанами', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Костюмная шерсть, шерсть с шёлком, твид, лёгкое сукно, габардин. Подкладка — вискоза или купро. Для нижнего воротника — сукно или фетр на косую.',
    notions: 'Клеевой флизелин или полотняный дублерин для полочек, подбортов, воротника и клапанов (около 1,5 м); плечевые накладки 8–10 мм (пара); пуговицы 25 мм на борт (2 шт.) и 18 мм на рукава (6–8 шт.); подкладка 1,6 м; нитки в тон.',
    steps: [
      'Раскроите детали с припусками: основные, подкладку и дублерин. Все детали полочек продублируйте, лацкан дополнительно укрепите прокладкой по линии перегиба.',
      'Обработайте нагрудный карман-листочку и боковые карманы с клапанами: клапаны сострочите и выверните, прорези обработайте, мешки пришейте.',
      'Стачайте полочки с бочками по рельефным швам, припуски разутюжьте. Вытачку на нижних концах карманов закрепите.',
      'Стачайте спинку по среднему шву (оставьте незастроченной шлицу), припуски шлицы подогните и закрепите.',
      'Стачайте плечевые швы и боковые швы, припуски разутюжьте. Верхний воротник стачайте с нижним по внешнему срезу.',
      'Притачайте подборта к бортам и лацканам, вывернув на лицевую сторону; воротник вшейте в горловину между полочками и подбортами.',
      'Сострочите двухшовный рукав: верх и низ по переднему и локтевому швам. Разутюжьте. Подготовьте низ рукава и пришейте подкладку.',
      'Втачайте рукава, проверьте посадку оката (2,2 см); пришейте плечевые накладки.',
      'Пришейте подкладку по подбортам и проймам, стачайте подкладку спинки со шлицей; низ подогните на 3,5 см и прошейте вручную.',
      'Выметайте петли, пришейте пуговицы. Тщательно отутюжьте через влажную ткань и пропаровочную прокладку.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = chestEase('jacket', p.fit, fk);
    const ov = 2.2;
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, frontOpen: true, overlap: ov, backSeam: true,
      neckShape: 'round', neckFrontDepth: m.neck / 6 + 2, neckBackDepth: 0, waistTaper: p.fit === 'fitted' ? 3.4 : p.fit === 'semi' ? 2.4 : 1.4,
      lapel: { width: p.lapelW, breakY: breakYFor(m, p.buttons), gorge: 6.5 },
      relief: { from: 0.5, hemX: 14.5 }, shoulderExt: 0.5, backNeckAdjust: -0.6,
      cfEdge: { edge: 'cf' },
    });
    const out = { pieces: [block.front, block.frontSide, block.back], matches: [...block.matches], checks: [...block.checks], notes: [] };
    // убираем «бочок» из списка, если рельефа нет
    out.pieces = out.pieces.filter(Boolean);
    const L = block.m.lapel;
    // подборт
    const fc = m1LapelFacing(ctx, block, { width: 8.5 });
    out.pieces.push(fc.pc);
    out.matches.push({ a: ['front.lapel'], b: 'facing.lapel', tol: 0.4, label: 'Лацкан полочки ↔ подборт' });
    out.matches.push({ a: 'front.cf', b: 'facing.cf', tol: 0.4, label: 'Борт полочки ↔ подборт' });
    out.matches.push({ a: 'front.gorge', b: 'facing.gorge', tol: 0.3, label: 'Вырез воротника: полочка ↔ подборт' });
    out.matches.push({ a: 'front.shoulder', b: 'facing.shoulder', ratio: fc.shoulderRatio / block.front.edgeLen('shoulder'), tol: 0.4, label: 'Подборт по плечевому шву' });
    // воротник
    const collarLen = 2 * (block.back.edgeLen('neck') + block.front.edgeLen('gorge'));
    const col = m1LapelCollar(ctx, { len: collarLen + 0.4, stand: 2.6, fall: 4.2 });
    out.pieces.push(col);
    out.matches.push({ a: ['back.neck', 'front.gorge'], mulA: 2, b: 'collar.neckline', ease: 0.4, tol: 0.45, label: 'Горловина ↔ воротник (посадка 0,4 см)' });
    out.matches.push({ a: 'collar.fall', b: 'collar.fall', tol: 0.1, label: 'Воротник: внешний срез' });
    // средний шов спинки
    out.matches.push({ a: 'back.cb', b: 'back.cb', tol: 0.1, label: 'Средний шов спинки (половинки зеркальны)' });
    // подкладка спинки
    addBackLining(block, out, {});
    out.matches.push({ a: 'back.cb', b: 'back-lining.cb', tol: 0.3, label: 'Спинка ↔ подкладка по среднему шву' });
    for (const id of ['neck', 'shoulder', 'armhole', 'side']) out.matches.push({ a: `back.${id}`, b: `back-lining.${id}`, tol: 0.3, label: `Спинка ↔ подкладка: ${id === 'neck' ? 'горловина' : id === 'shoulder' ? 'плечо' : id === 'armhole' ? 'пройма' : 'бок'}` });
    // рукав
    const sl = m1TwoSeamSleeve(ctx, { armBack: block.m.armBack, armFront: block.m.armFront, upperArm: m.upperArm, wrist: m.wrist, length: m.armLength - 1, widthEase: 8, capEase: 2.2, hemWidth: m.wrist + 9 });
    out.pieces.push(sl.upper, sl.under);
    out.matches.push(...sl.matches);
    out.matches.push({ a: armholeRefs(block), b: ['sleeve-upper.cap', 'sleeve-under.cap'], ease: sl.targetCap - (block.m.armBack + block.m.armFront), tol: 1.2, label: 'Пройма ↔ окат (верхний и нижний)' });
    out.checks.push({ name: 'Окат = пройма + посадка', got: sl.capLen, want: sl.targetCap, tol: 1.0 });
    // карманы
    const nb = { 1: 1, 2: 2, 3: 3 }[p.buttons];
    const frontW = block.m.frontW;
    const yW = block.m.yWaist;
    if (p.chestPocket) {
      const y = block.m.yChest - 2.5;
      block.front.guide([P(frontW * 0.5, y), P(frontW * 0.5 + 10.5, y - 1.2)], { style: 'solid', label: 'листочка' });
      out.pieces.push(m1Welt(ctx, { id: 'welt', name: 'Листочка нагрудного кармана', len: 11.5, height: 2, qty: 1 }));
    }
    if (p.flapPockets) {
      const y = yW + 11;
      block.front.guide([P(frontW * 0.35, y), P(frontW * 0.35 + 15.5, y - 0.8)], { style: 'solid', label: 'вход кармана' });
      out.pieces.push(m1Flap(ctx, { id: 'flap', name: 'Клапан бокового кармана', w: 16.5, h: 5.5, qty: 4 }));
    }
    if (p.chestPocket || p.flapPockets) out.pieces.push(m1PocketBag(ctx, { w: 17, h: 19, qty: (p.flapPockets ? 4 : 0) + (p.chestPocket ? 2 : 0) }));
    // пуговицы
    const by = L.B.y;
    const offs = { 1: [0], 2: [0, 11], 3: [-9, 0, 9] }[p.buttons];
    for (const d of offs) block.front.button(P(0, by + d), { r: 0.6 });
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина по боку ${p.length} см.`,
      `Рукав ${f1(m.armLength - 1)} см; шлица ${p.vent ? p.vent + ' см' : 'нет'}; пуговиц на борту ${nb}.`,
      `Кроить (основная ткань): полочки — 2, бочки — 2, спинка — 2 (по среднему шву), подборта — 2, верхний воротник — 1, рукав: верх — 2, низ — 2; клапаны — ${p.flapPockets ? 4 : 0}, листочка — ${p.chestPocket ? 1 : 0}. Подкладка: спинка — 2 на сгибе по шву, полочки и бочки — по лекалам без подбортов, рукава — 4, карманы-мешки.`,
    );
    return out;
  },
};

// ───────────────────────── Рабочая куртка (шорт-жакет) ─────────────────────────
const chore = {
  id: 'mens-chore-jacket', name: 'Мужская рабочая куртка (шорт-жакет)', category: 'outerwear', audience: ['men'], level: 2,
  summary: 'Короткая прямая куртка из плотной хлопковой ткани: кокетка, отложной воротник, застёжка на пуговицы, накладные карманы и боковые хлястики',
  measures: M1_MEASURES, hem: 3,
  params: [
    lengthParam(58, 82, 17, 'Рабочая куртка короткая — по линию бёдер.'),
    fitParam('loose', [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }], 'Под куртку нужно пространство для свитера, поэтому посадка свободная.'),
    fabricParam('woven'),
    { id: 'pockets', label: 'Накладные карманы', type: 'select', default: 'three', options: [{ value: 'two', label: 'Два нижних' }, { value: 'three', label: 'Два нижних и нагрудный' }, { value: 'none', label: 'Без карманов' }] },
    { id: 'cuffBand', label: 'Манжеты на пуговице', type: 'bool', default: true, help: 'Без манжет низ рукава подгибается.' },
    { id: 'tabs', label: 'Боковые хлястики на талии', type: 'bool', default: true, help: 'Регулируют ширину по низу. Пришиваются к боковым швам на уровне талии.' },
    { id: 'collarFall', label: 'Ширина отлёта воротника', type: 'number', unit: 'см', min: 3.5, max: 7, step: 0.5, default: 5 },
    { id: 'dropSh', label: 'Спуск плеча', type: 'number', unit: 'см', min: 0, max: 3, step: 0.5, default: 1.5 },
  ],
  info: {
    fabrics: 'Плотный хлопок: кэнвас, молескин, деним 8–12 унций, вощёный хлопок, твил. Для подкладки воротника можно использовать ту же ткань. Ткань обязательно декатируйте.',
    notions: 'Пуговицы 20 мм (или металлические кнопки) на борт — 5 шт., на карманы — по 1, на манжеты — по 1–2, на хлястики — по 1; флизелин для воротника, подбортов и манжет; нитки в тон (для отстрочки — потолще, №30–40).',
    steps: [
      'Декатируйте и раскроите ткань. Продублируйте подборта, воротник и манжеты флизелином.',
      'Обработайте карманы: подогните верх на 3 см и дважды отстрочите; остальные края подверните на 1,5 см. Настрочите карманы на полочки по разметке, концы входов закрепите строчкой.',
      'Стачайте кокетку со спинкой, припуски оберните накладным швом и отстрочите.',
      'Стачайте плечевые швы (со спинкой и кокеткой), припуски обметайте и отутюжьте.',
      'Сострочите воротник: верхний и нижний — по внешнему срезу, выверните, отутюжьте, отстрочите по краю.',
      'Обработайте борта подбортами, при этом воротник окажется внутри борта; вырез горловины обтачайте.',
      'Втачайте рукава, затем стачайте боковые швы и швы рукавов; припуски обметайте или обработайте накладным швом.',
      'Притачайте манжеты (или подогните низ рукавов), выметайте петли, пришейте пуговицы.',
      'Сострочите хлястики, выверните, отстрочите и пришейте к боковым швам на уровне талии; подогните низ куртки на 3 см.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = chestEase('jacket', p.fit, fk) + 2;
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, yoke: true, yokeRatio: 0.5, yokeQty: 2, shoulderExt: p.dropSh, armholeExtra: 0.8 + p.dropSh * 0.5,
      neckShape: 'round', neckFrontDepth: m.neck / 6 + 1.6, frontOpen: true, overlap: 2, waistTaper: 0.8, cfEdge: { edge: 'cf' },
    });
    const out = { pieces: bodyPieces(block), matches: [...block.matches], checks: [...block.checks], notes: [] };
    // подборт-планка
    const cfLen = block.front.edgeLen('cf');
    out.pieces.push(m1Facing(ctx, { id: 'facing', name: 'Подборт-планка', len: cfLen, width: 7.5, qty: 2 }));
    out.matches.push({ a: 'front.cf', b: 'facing.inner', tol: 0.4, label: 'Борт полочки ↔ подборт' });
    // воротник
    const collarLen = 2 * (block.front.edgeLen('neck') + block.yoke.edgeLen('neck'));
    const col = m1LapelCollar(ctx, { len: collarLen + 0.4, stand: 2.2, fall: p.collarFall, id: 'collar', name: 'Воротник' });
    out.pieces.push(col);
    out.matches.push({ a: ['front.neck', 'yoke.neck'], mulA: 2, b: 'collar.neckline', ease: 0.4, tol: 0.45, label: 'Горловина ↔ воротник (посадка 0,4 см)' });
    out.matches.push({ a: 'collar.fall', b: 'collar.fall', tol: 0.1, label: 'Воротник: верхняя и нижняя детали' });
    // рукав
    const cuffL = m.wrist + 7;
    const hemW = p.cuffBand ? cuffL + 6 : m.wrist + 11;
    addSetInSleeve(ctx, block, out, { length: m.armLength - (p.cuffBand ? 5 : 0) + 0.5 - p.dropSh * 0.6, hemWidth: hemW, fabricKind: fk, widthEase: 10, capEase: 2.4, vent: p.cuffBand, ventLength: 8 });
    if (p.cuffBand) {
      out.pieces.push(m1Cuff(ctx, { id: 'cuff', name: 'Манжета', len: cuffL, height: 5, qty: 2 }));
      out.matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: cuffL / hemW, tol: 0.8, label: 'Низ рукава (в складку) ↔ манжета' });
    }
    // карманы и хлястики
    if (p.pockets !== 'none') out.pieces.push(m1PatchPocket(ctx, { id: 'pocket', name: 'Карман нижний накладной', w: 17, h: 19, qty: 2 }));
    if (p.pockets === 'three') out.pieces.push(m1PatchPocket(ctx, { id: 'pocket-chest', name: 'Карман нагрудный накладной', w: 12.5, h: 14, qty: 1 }));
    if (p.tabs) out.pieces.push(m1Strap(ctx, { id: 'tab', name: 'Хлястик боковой', len: 13, width: 5, qty: 4 }));
    for (let i = 0; i < 5; i++) block.front.button(P(0, block.m.yChest - 14 + i * ((block.m.yBottom - block.m.yChest + 12) / 4.6)), { r: 0.6 });
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина от плеча ${p.length} см, рукав ${f1(m.armLength - (p.cuffBand ? 5 : 0))} см.`,
      `Кроить: полочки — 2, подборта — 2, кокетка — 2, спинка — 1 на сгибе, рукава — 2, воротник — 2 (верх и низ)${p.cuffBand ? ', манжеты — 2 (4 слоя)' : ''}${p.pockets !== 'none' ? ', карманы нижние — 2' : ''}${p.pockets === 'three' ? ', нагрудный — 1' : ''}${p.tabs ? ', хлястики — 4' : ''}.`,
    );
    return out;
  },
};

// ───────────────────────── Пальто ─────────────────────────
const coat = {
  id: 'mens-coat', name: 'Мужское пальто', category: 'outerwear', audience: ['men'], level: 3,
  summary: 'Однобортное прямое пальто с лацканами, бочками, центральной шлицей, двухшовным рукавом и прорезными карманами с клапанами',
  measures: M1_MEASURES, hem: 4,
  params: [
    { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 85, max: 125, step: 1, default: (m) => Math.round(m.height * 0.58), help: 'Классическое пальто — до колена (около 100–105 см), короткое — до середины бедра (85–90).' },
    fitParam('semi', [{ value: 'semi', label: 'Полуприлегающее' }, { value: 'loose', label: 'Свободное' }]),
    fabricParam('woven'),
    { id: 'lapelW', label: 'Ширина лацкана', type: 'number', unit: 'см', min: 7, max: 12, step: 0.5, default: 9.5 },
    { id: 'vent', label: 'Центральная шлица', type: 'number', unit: 'см', min: 0, max: 45, step: 1, default: 32, help: '0 — без шлицы. Стандарт для пальто — 30–35 см.' },
    { id: 'sidePanel', label: 'Бочки полочки', type: 'bool', default: true, help: 'С бочками пальто лучше сидит по фигуре; без них — прямое полочка целиком.' },
    { id: 'beltBack', label: 'Полупояс на спинке', type: 'bool', default: false, help: 'Декоративный полупояс на уровне талии.' },
    { id: 'pockets', label: 'Карманы', type: 'select', default: 'flap', options: [{ value: 'flap', label: 'Прорезные с клапанами' }, { value: 'welt', label: 'Прорезные без клапанов (в рамку)' }] },
  ],
  info: {
    fabrics: 'Пальтовая шерсть, драп, кашемир, твид, мелтон 400–600 г/м². Подкладка — вискоза или купро; нижний воротник — фетр или сукно. Обязательно потребуются дублерин и ватин на плечи.',
    notions: 'Дублерин на полочки, лацканы, подборта, воротник, клапаны (около 2 м); плечевые накладки 12–15 мм (пара); пуговицы 28 мм на борт (3–4 шт.), 22 мм на рукава (по 3–4); подкладочная ткань 2,2 м; нитки в тон; шёлковая тесьма на подгибку.',
    steps: [
      'Раскроите детали, продублируйте полочки, бочки (по желанию), лацканы, подборта, воротник и клапаны.',
      'Обработайте прорезные карманы: настрочите листочки и клапаны, пришейте мешки, отутюжьте.',
      'Стачайте спинку по среднему шву (шлицу оставьте незастроченной), подогните припуски шлицы.',
      'Стачайте полочки с бочками по рельефным швам, плечевые и боковые швы; припуски разутюжьте.',
      'Стачайте воротник, втачайте его в горловину; притачайте подборта к бортам и лацканам.',
      'Сострочите двухшовные рукава, втачайте их в проймы с посадкой 2,4 см; пришейте плечевые накладки.',
      'Притачайте подкладку к подбортам и проймам, закрепите по низу и по шлице, оставив припуск «на движение» 1–2 см.',
      'Подогните низ пальто на 4 см, обработайте и закрепите потайными стежками.',
      'Выметайте петли, пришейте пуговицы. Отутюжьте через влажную ткань с пропаровкой.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = chestEase('coat', p.fit, fk);
    const yChest = m1ArmholeDepth(m.bust);
    const yWaist = Math.max(32, m.backLength);
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, frontOpen: true, overlap: 3, backSeam: true,
      neckShape: 'round', neckFrontDepth: m.neck / 6 + 2, waistTaper: 2.6, hemFlare: 1.6, shoulderExt: 0.8, backNeckAdjust: -0.6,
      armholeExtra: 1.2,
      lapel: { width: p.lapelW, breakY: yChest + (yWaist - yChest) * 0.62, gorge: 7 },
      relief: p.sidePanel ? { from: 0.5, hemX: 14 } : undefined, cfEdge: { edge: 'cf' },
    });
    const out = { pieces: [block.front, ...(block.frontSide ? [block.frontSide] : []), block.back], matches: [...block.matches], checks: [...block.checks], notes: [] };
    const fc = m1LapelFacing(ctx, block, { width: 10 });
    out.pieces.push(fc.pc);
    out.matches.push({ a: 'front.lapel', b: 'facing.lapel', tol: 0.4, label: 'Лацкан полочки ↔ подборт' });
    out.matches.push({ a: 'front.cf', b: 'facing.cf', tol: 0.4, label: 'Борт полочки ↔ подборт' });
    out.matches.push({ a: 'front.gorge', b: 'facing.gorge', tol: 0.3, label: 'Вырез воротника: полочка ↔ подборт' });
    out.matches.push({ a: 'front.shoulder', b: 'facing.shoulder', ratio: fc.shoulderRatio / block.front.edgeLen('shoulder'), tol: 0.4, label: 'Подборт по плечевому шву' });
    const collarLen = 2 * (block.back.edgeLen('neck') + block.front.edgeLen('gorge'));
    out.pieces.push(m1LapelCollar(ctx, { len: collarLen + 0.4, stand: 3, fall: 5, id: 'collar' }));
    out.matches.push({ a: ['back.neck', 'front.gorge'], mulA: 2, b: 'collar.neckline', ease: 0.4, tol: 0.45, label: 'Горловина ↔ воротник (посадка 0,4 см)' });
    out.matches.push({ a: 'collar.fall', b: 'collar.fall', tol: 0.1, label: 'Воротник: внешний срез' });
    out.matches.push({ a: 'back.cb', b: 'back.cb', tol: 0.1, label: 'Средний шов спинки (половинки зеркальны)' });
    addBackLining(block, out, {});
    out.matches.push({ a: 'back.cb', b: 'back-lining.cb', tol: 0.3, label: 'Спинка ↔ подкладка по среднему шву' });
    for (const id of ['neck', 'shoulder', 'armhole', 'side']) out.matches.push({ a: `back.${id}`, b: `back-lining.${id}`, tol: 0.3, label: `Спинка ↔ подкладка: ${id === 'neck' ? 'горловина' : id === 'shoulder' ? 'плечо' : id === 'armhole' ? 'пройма' : 'бок'}` });
    const sl = m1TwoSeamSleeve(ctx, { armBack: block.m.armBack, armFront: block.m.armFront, upperArm: m.upperArm, wrist: m.wrist, length: m.armLength + 0.5, widthEase: 13, capEase: 2.4, hemWidth: m.wrist + 14 });
    out.pieces.push(sl.upper, sl.under);
    out.matches.push(...sl.matches);
    out.matches.push({ a: armholeRefs(block), b: ['sleeve-upper.cap', 'sleeve-under.cap'], ease: sl.targetCap - (block.m.armBack + block.m.armFront), tol: 1.2, label: 'Пройма ↔ окат (верхний и нижний)' });
    out.checks.push({ name: 'Окат = пройма + посадка', got: sl.capLen, want: sl.targetCap, tol: 1.0 });
    // карманы
    const yp = yWaist + 16;
    block.front.guide([P(block.m.frontW * 0.38, yp), P(block.m.frontW * 0.38 + 17, yp - 1)], { style: 'solid', label: 'вход кармана' });
    if (p.pockets === 'flap') out.pieces.push(m1Flap(ctx, { id: 'flap', name: 'Клапан кармана', w: 18, h: 6, qty: 4 }));
    else out.pieces.push(m1Welt(ctx, { id: 'welt', name: 'Рамка кармана (обтачка)', len: 18, height: 2.2, qty: 4 }));
    out.pieces.push(m1PocketBag(ctx, { w: 19, h: 22, qty: 4 }));
    if (p.beltBack) out.pieces.push(m1Strap(ctx, { id: 'back-belt', name: 'Полупояс на спинке', len: 36, width: 6, qty: 2 }));
    const ventY = block.m.yBottom - p.vent;
    if (p.vent > 0) block.back.guide([P(0, ventY), P(0, block.m.yBottom)], { style: 'solid', label: 'шлица' });
    block.front.button(P(0, block.m.lapel.B.y), { r: 0.7 });
    block.front.button(P(0, block.m.lapel.B.y + 13), { r: 0.7 });
    block.front.button(P(0, block.m.lapel.B.y + 26), { r: 0.7 });
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина от плеча ${p.length} см (по низу с расширением ${f1(2 * (block.m.xSide + block.m.frontW) + 6)} см).`,
      `Шлица ${p.vent || 'нет'} см; рукав ${f1(m.armLength + 0.5)} см по внутреннему шву.`,
      `Кроить (основная ткань): полочки — 2, ${block.frontSide ? 'бочки — 2, ' : ''}спинка — 2 (по среднему шву), подборта — 2, воротник — 1+1 (верх и низ по косой), рукава: верх — 2, низ — 2, клапаны — ${p.pockets === 'flap' ? 4 : 0}. Подкладка: спинка — 2, полочки и рукава — по тем же лекалам без подбортов.`,
    );
    return out;
  },
};

// ───────────────────────── Ветровка ─────────────────────────
const windbreaker = {
  id: 'mens-windbreaker', name: 'Мужская ветровка', category: 'outerwear', audience: ['men'], level: 2,
  summary: 'Лёгкая куртка из плащёвки на молнии с капюшоном или стойкой, кокеткой, ветрозащитной планкой и карманами на молнии',
  measures: M1_MEASURES, hem: 3.5,
  params: [
    lengthParam(60, 85, 20),
    fitParam('loose', [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }]),
    fabricParam('woven'),
    { id: 'collar', label: 'Воротник', type: 'select', default: 'hood', options: [{ value: 'hood', label: 'Капюшон со шнуром' }, { value: 'stand', label: 'Стойка' }] },
    { id: 'hoodH', label: 'Высота капюшона', type: 'number', unit: 'см', min: 32, max: 44, step: 1, default: 38, help: 'Используется только для капюшона.' },
    { id: 'standH', label: 'Высота стойки', type: 'number', unit: 'см', min: 4, max: 8, step: 0.5, default: 5.5, help: 'Используется только для воротника-стойки.' },
    { id: 'zipPockets', label: 'Карманы на молнии', type: 'bool', default: true },
    { id: 'cuffElastic', label: 'Резинка на рукавах', type: 'bool', default: true, help: 'Низ рукава собран резинкой в кулиске; иначе подгибается.' },
  ],
  info: {
    fabrics: 'Плащёвка, нейлон ripstop, тонкий поплин с водоотталкивающей пропиткой, микрофибра. Плотность 60–120 г/м². Для карманов-мешков — подкладочная или сетчатая ткань.',
    notions: 'Разъёмная молния 60–70 см (металл или спираль 5 мм); две молнии 15–18 см для карманов; шнур 140–150 см и два фиксатора; резинка 1 см для рукавов (обхват запястья + 6 см); клеевой флизелин на стойку и планки; люверсы 2 шт. 5 мм.',
    steps: [
      'Раскроите детали; плащёвку при работе лучше фиксировать зажимами, а не булавками. Края обметайте сразу.',
      'Обработайте прорезные карманы на молнии: вшейте молнию в прорезь, приточите мешки.',
      'Притачайте кокетку к спинке и стачайте плечевые швы; швы отутюжьте тёплым утюгом через ткань.',
      'Стачайте капюшон по среднему шву, обработайте лицевой край кулиской под шнур; для стойки сострочите две детали.',
      'Притачайте капюшон (или стойку) к горловине, совмещая надсечки.',
      'Подогните края бортов на 2,5 см и вшейте разъёмную молнию; сверху закройте молнию ветрозащитной планкой.',
      'Втачайте рукава, стачайте боковые швы и швы рукавов одной строчкой.',
      'Подогните низ рукавов и низ куртки с кулиской 3,5 см; продёрните резинку и шнур.',
      'Закрепите концы шнура, при необходимости вставьте люверсы. Отутюжьте через проутюжильник.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const hood = p.collar === 'hood';
    const e = chestEase('jacket', p.fit, fk) + 3;
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, yoke: true, yokeRatio: 0.45, shoulderExt: 1, armholeExtra: 1,
      neckShape: 'round', neckFrontDepth: m.neck / 6 + (hood ? 2.2 : 1.2), frontOpen: true, overlap: 0,
      waistTaper: 0.4, cfEdge: { edge: 'cf', hem: true, sa: 2.5 }, hemFlare: 0.3,
    });
    const out = { pieces: bodyPieces(block), matches: [...block.matches], checks: [...block.checks], notes: [] };
    const neckLen = 2 * (block.front.edgeLen('neck') + block.yoke.edgeLen('neck'));
    if (hood) {
      out.pieces.push(m1Hood(ctx, { neckLen, height: p.hoodH }));
      out.matches.push({ a: ['front.neck', 'yoke.neck'], b: 'hood.neckline', tol: 0.8, label: 'Горловина ↔ нижний срез капюшона' });
      out.matches.push({ a: 'hood.cs', b: 'hood.cs', tol: 0.1, label: 'Средний шов капюшона (половинки зеркальны)' });
    } else {
      out.pieces.push(m1StandCollar(ctx, { neckLen, height: p.standH, frontGap: 0.4, id: 'collar' }));
      out.matches.push({ a: ['front.neck', 'yoke.neck'], mulA: 2, b: 'collar.neckline', ease: -0.8, tol: 0.9, label: 'Горловина ↔ стойка' });
      out.matches.push({ a: 'collar.top', b: 'collar.top', tol: 0.1, label: 'Стойка: верхняя и нижняя детали' });
    }
    out.pieces.push(m1Strap(ctx, { id: 'storm-flap', name: 'Ветрозащитная планка', len: block.front.edgeLen('cf'), width: 8, qty: 1 }));
    addSetInSleeve(ctx, block, out, { length: m.armLength - 0.5, hemWidth: p.cuffElastic ? m.wrist + 14 : m.wrist + 10, fabricKind: fk, widthEase: 11, capEase: 2.2 });
    if (p.zipPockets) {
      const yp = block.m.yWaist + 4;
      block.front.guide([P(block.m.frontW * 0.5, yp), P(block.m.frontW * 0.5 + 2.5, yp + 17)], { style: 'solid', label: 'карман на молнии' });
      out.pieces.push(m1PocketBag(ctx, { id: 'pocket-bag', name: 'Мешок кармана на молнии', w: 16, h: 21, qty: 4 }));
    }
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина от плеча ${p.length} см; молния по борту ≈ ${f1(block.front.edgeLen('cf'))} см.`,
      `${hood ? `Капюшон высотой ${p.hoodH} см со шнуром.` : `Стойка высотой ${f1(p.standH)} см.`} Резинка в рукавах: ${f1(m.wrist + 2)} см (в растянутом).`,
      `Кроить: полочки — 2, кокетка — 2 (на сгибе, верх и подкладка), спинка — 1 на сгибе, рукава — 2, ${hood ? 'капюшон — 2' : 'стойка — 2'}, планка — 1${p.zipPockets ? ', мешки карманов — 4' : ''}.`,
    );
    return out;
  },
};

// ───────────────────────── Костюмный жилет ─────────────────────────
const waistcoat = {
  id: 'mens-waistcoat', name: 'Мужской костюмный жилет', category: 'outerwear', audience: ['men'], level: 3,
  summary: 'Приталенный жилет из костюмной ткани на пуговицах: глубокий V-вырез, мыс по низу, прорезные карманы, спинка из подкладки с хлястиком',
  measures: M1_MEASURES, hem: 1.5,
  params: [
    lengthParam(52, 72, 12, 'Жилет закрывает пояс брюк: примерно на 4–5 см ниже линии талии.'),
    fitParam('fitted', [{ value: 'fitted', label: 'Приталенный' }, { value: 'semi', label: 'Полуприлегающий' }]),
    fabricParam('woven'),
    { id: 'vDepth', label: 'Глубина V-выреза', type: 'number', unit: 'см', min: 16, max: 36, step: 1, default: 26, help: 'От линии плеча по борту до верхней пуговицы. Для трёхпредметного костюма — 24–28 см.' },
    { id: 'point', label: 'Мыс по низу', type: 'number', unit: 'см', min: 0, max: 9, step: 0.5, default: 5, help: '0 — прямой низ.' },
    { id: 'buttons', label: 'Число пуговиц', type: 'number', unit: 'шт', min: 4, max: 8, step: 1, default: 6 },
    { id: 'welts', label: 'Прорезные карманы', type: 'select', default: 'two', options: [{ value: 'none', label: 'Без карманов' }, { value: 'two', label: 'Два нижних' }, { value: 'three', label: 'Два нижних и нагрудный' }] },
    { id: 'strap', label: 'Хлястик на спинке с пряжкой', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Костюмная шерсть, твид, бархат, лён; спинка и подкладка — вискоза, купро или шёлк. Для жилета из одной ткани спинку можно сделать из основной.',
    notions: 'Клеевой флизелин на полочки и листочки; подкладочная ткань 0,8 м; пряжка для хлястика и 2 люверса; пуговицы 15–18 мм (4–8 шт.); нитки в тон.',
    steps: [
      'Раскроите полочки и листочки из основной ткани, подкладку полочек и спинку — из подкладочной. Продублируйте полочки и листочки.',
      'Обработайте прорезные карманы в рамку: листочки, мешки из подкладки.',
      'Стачайте спинку по сгибу (при наличии хлястика — вшейте его в боковые швы).',
      'Совместите полочку с подкладкой полочки лицевыми сторонами и стачайте по борту, V-вырезу, проймам и низу, оставив плечи и боковые швы открытыми.',
      'Надсеките припуски по закруглениям и углам, выверните полочки через плечевой шов.',
      'Выверните и отутюжьте, настрочите отделочную строчку по краю.',
      'Сложите спинку и полочки лицевыми сторонами, стачайте плечевые швы по основной ткани и по подкладке отдельно; боковые швы — тем же способом.',
      'Подогните припуски открытых швов и застрочите потайными стежками.',
      'Выметайте петли, пришейте пуговицы, вставьте пряжку хлястика.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = chestEase('vest', p.fit, fk);
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, frontOpen: true, overlap: 1.8, neckShape: 'v', neckFrontDepth: p.vDepth,
      waistTaper: p.fit === 'fitted' ? 3.2 : 2.2, armholeStyle: 'tank', shoulderExt: -0.5, armholeExtra: 1.6,
      hemPoint: p.point, hemSeamFront: true, backMaterial: 'lining', cfEdge: { edge: 'cf' },
    });
    // у спинки из подкладки проймы и горловина подгибаются
    block.back.edges = block.back.edges.map((ed) => (ed.id === 'neck' || ed.id === 'armhole' ? { ...ed, kind: 'hem', sa: 1 } : ed));
    const lin = m1FrontLining(block, { id: 'front-lining', name: 'Полочка — подкладка' });
    const out = { pieces: [block.front, lin, block.back], matches: [], checks: [...block.checks], notes: [] };
    out.matches.push(
      { a: 'front.shoulder', b: 'back.shoulder', tol: 1.2, label: 'Плечевые швы' },
      { a: 'front.side', b: 'back.side', tol: 0.9, label: 'Боковые швы' },
      { a: 'front-lining.shoulder', b: 'back.shoulder', tol: 1.2, label: 'Плечи подкладки ↔ спинка' },
      { a: 'front-lining.side', b: 'back.side', tol: 0.9, label: 'Боковые швы подкладки ↔ спинка' },
      { a: 'front.cf', b: 'front-lining.cf', tol: 0.2, label: 'Борт полочки ↔ подкладка' },
      { a: 'front.neck', b: 'front-lining.neck', tol: 0.2, label: 'V-вырез полочки ↔ подкладка' },
      { a: 'front.armhole', b: 'front-lining.armhole', tol: 0.2, label: 'Пройма полочки ↔ подкладка' },
      { a: 'front.hem', b: 'front-lining.hem', tol: 0.2, label: 'Низ полочки ↔ подкладка' },
    );
    // карманы
    const frontW = block.m.frontW;
    const yw = block.m.yWaist;
    const nW = { none: 0, two: 2, three: 3 }[p.welts];
    if (nW) {
      block.front.guide([P(frontW * 0.38, yw + 6), P(frontW * 0.38 + 11.5, yw + 5.4)], { style: 'solid', label: 'прорезной карман' });
      out.pieces.push(m1Welt(ctx, { id: 'welt', name: 'Листочка кармана', len: 13, height: 2, qty: 2 }));
      out.pieces.push(m1PocketBag(ctx, { w: 14, h: 16, qty: 4 }));
    }
    if (nW === 3) {
      block.front.guide([P(frontW * 0.45, block.m.yChest - 2), P(frontW * 0.45 + 9, block.m.yChest - 2.6)], { style: 'solid', label: 'нагрудный карман' });
      out.pieces.push(m1Welt(ctx, { id: 'welt-chest', name: 'Листочка нагрудного кармана', len: 10.5, height: 1.8, qty: 1 }));
    }
    if (p.strap) out.pieces.push(m1Strap(ctx, { id: 'back-strap', name: 'Хлястик на спинке', len: 19, width: 4, qty: 2 }));
    // пуговицы
    const y0 = p.vDepth;
    const stepY = (block.m.yBottom - 2 - y0) / (p.buttons - 1);
    for (let i = 0; i < p.buttons; i++) block.front.button(P(0, y0 + i * stepY), { r: 0.5 });
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина по боку ${p.length} см, по мысу ${f1(p.length + p.point)} см.`,
      `Пуговиц ${p.buttons}, шаг ≈ ${f1(stepY)} см; V-вырез до ${p.vDepth} см от линии плеча.`,
      'Кроить: полочки — 2 (основная ткань), подкладка полочек — 2, спинка — 1 на сгибе (подкладочная ткань)' + (nW ? `, листочки — ${nW === 3 ? 3 : 2}` : '') + (p.strap ? ', хлястик — 2' : '') + '.',
    );
    return out;
  },
};

// ───────────────────────── Кардиган ─────────────────────────
const cardigan = {
  id: 'mens-cardigan', name: 'Мужской кардиган', category: 'outerwear', audience: ['men'], level: 2,
  summary: 'Трикотажный кардиган с V-образным вырезом, планкой-шалью по борту и горловине, накладными карманами, резинками по низу и на рукавах',
  measures: M1_MEASURES, hem: 2,
  params: [
    lengthParam(58, 90, 22),
    fitParam('semi', [{ value: 'semi', label: 'Полуприлегающий' }, { value: 'loose', label: 'Свободный' }]),
    fabricParam('knit'),
    { id: 'vDepth', label: 'Глубина V-выреза', type: 'number', unit: 'см', min: 14, max: 34, step: 1, default: 22, help: 'От линии плеча по борту до линии начала V-выреза.' },
    { id: 'bandW', label: 'Ширина планки / шали', type: 'number', unit: 'см', min: 3, max: 10, step: 0.5, default: 4.5, help: '3–5 см — узкая планка на пуговицах, 7–10 см — шалевый воротник.' },
    { id: 'ribH', label: 'Высота резинки по низу', type: 'number', unit: 'см', min: 4, max: 9, step: 0.5, default: 6 },
    { id: 'dropSh', label: 'Спуск плеча', type: 'number', unit: 'см', min: 0, max: 4, step: 0.5, default: 2 },
    { id: 'pockets', label: 'Накладные карманы', type: 'bool', default: true },
  ],
  info: {
    fabrics: 'Плотный трикотаж: футер, кулирка пенье, вязаное полотно, лёгкая шерстяная вязка, милано, двунитка. Растяжимость 20–40 %. Планка и резинки — из трикотажа-рибаны или того же полотна.',
    notions: 'Пуговицы 20–22 мм (5–6 шт.) или кнопки; клеевая кромка-стабилизатор для плечевых швов и борта; нитки в тон, игла для трикотажа №80.',
    steps: [
      'Раскроите детали. Спинку — на сгибе, полочки — зеркальной парой, планку — по долевой одной длинной полосой.',
      'Приклейте стабилизатор на плечевые швы. Стачайте плечевые швы эластичным швом.',
      'Настрочите накладные карманы на полочки (края подверните на 1,5 см, верх — на 3 см).',
      'Втачайте рукава со спущенным плечом в проймы без посадки.',
      'Стачайте боковые швы и швы рукавов одной строчкой.',
      'Сложите резинку и манжеты пополам. Притачайте резинки к низу кардигана и рукавов, растягивая равномерно.',
      'Сложите планку-шаль вдоль. Притачайте её к бортам и V-вырезу, затем вокруг горловины спинки; концы стачайте на середине спинки.',
      'Выметайте петли на левой полочке (для мужской застёжки) и пришейте пуговицы.',
      'Отутюжьте швы через влажную ткань, не растягивая трикотаж.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = chestEase('sweat', p.fit, fk) - 2;
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, frontOpen: true, overlap: 0, neckShape: 'v', neckFrontDepth: p.vDepth,
      shoulderExt: p.dropSh, armholeStyle: p.dropSh > 0.9 ? 'drop' : 'set-in', armholeExtra: 0.5 + p.dropSh * 0.5,
      waistTaper: 0.8, hemSeam: true, cfEdge: { edge: 'cf' },
    });
    const out = { pieces: [block.front, block.back], matches: [...block.matches], checks: [...block.checks], notes: [] };
    // планка
    const bandSum = 2 * (block.front.edgeLen('cf') + block.front.edgeLen('neck') + block.back.edgeLen('neck'));
    out.pieces.push(m1Rib(ctx, { id: 'band', name: 'Планка-шаль (борт и горловина)', len: bandSum * 0.9, height: p.bandW }));
    out.matches.push({ a: ['front.cf', 'front.neck', 'back.neck'], mulA: 2, b: 'band.top', ratio: 0.9, tol: 1.2, label: 'Борта, V-вырез и горловина ↔ планка' });
    // низ
    const hemLen = 2 * (block.front.edgeLen('hem') + block.back.edgeLen('hem'));
    out.pieces.push(m1Rib(ctx, { id: 'rib-hem', name: 'Резинка по низу', len: hemLen * 0.88, height: p.ribH }));
    out.matches.push({ a: ['front.hem', 'back.hem'], mulA: 2, b: 'rib-hem.top', ratio: 0.88, tol: 0.8, label: 'Низ изделия ↔ резинка (тянется)' });
    // рукав
    const hemW = m.wrist + 8;
    const slLen = m.armLength - p.dropSh * 0.8 - 6 + 1;
    if (p.dropSh > 0.9) addDropSleeve(ctx, block, out, { length: slLen, hemWidth: hemW, bicepEase: 9 });
    else addSetInSleeve(ctx, block, out, { length: slLen, hemWidth: hemW, fabricKind: fk, widthEase: 6 });
    out.pieces.push(m1Rib(ctx, { id: 'cuff', name: 'Манжета (резинка)', qty: 2, len: hemW * 0.82, height: 5.5 }));
    out.matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: 0.82, tol: 0.8, label: 'Низ рукава ↔ манжета (резинка тянется)' });
    if (p.pockets) out.pieces.push(m1PatchPocket(ctx, { id: 'pocket', name: 'Карман накладной', w: 15, h: 17, qty: 2 }));
    const nb = 5;
    const y0 = p.vDepth + 2;
    const stepY = (block.m.yBottom - 3 - y0) / (nb - 1);
    for (let i = 0; i < nb; i++) block.front.button(P(0, y0 + i * stepY), { r: 0.6 });
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина от плеча ${p.length} см без резинки (с резинкой ${f1(p.length + p.ribH)} см).`,
      `Планка-шаль: полоса ${f1(bandSum * 0.9)} × ${f1(p.bandW)} см (в готовом виде); резинка по низу ${f1(hemLen * 0.88)} см.`,
      `Кроить: полочки — 2, спинка — 1 на сгибе, рукава — 2, планка — 1 (на сгибе), резинка низа — 1, манжеты — 2${p.pockets ? ', карманы — 2' : ''}.`,
    );
    return out;
  },
};

export default [blazer, chore, coat, windbreaker, waistcoat, cardigan];
