// Группа M1 (часть A): мужской трикотаж и рубашки — худи, свитшот, хенли, майка, овершот, гавайка.
// Основа — src/blocks/m1-body.js, рукава — src/blocks/m1-sleeve.js, детали — src/blocks/m1-details.js.
import { P, clamp } from '../core/geom.js';
import { m1Body, m1TankBody } from '../blocks/m1-body.js';
import { m1Binding, m1Rib, m1Hood, m1PouchPocket, m1PatchPocket, m1Placket, m1Cuff, m1ShirtCollar, m1CampCollar, m1Flap, m1FacingStrip } from '../blocks/m1-details.js';
import {
  FIT_OPTIONS, FABRIC_OPTIONS, chestEase, M1_MEASURES, fabricKind, lengthParam, fitParam, fabricParam,
  addSetInSleeve, addDropSleeve, armholeRefs, backId, backBottomId, bodyPieces, r1,
} from '../blocks/m1-common.js';

const f1 = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

// ───────────────────────── Худи ─────────────────────────
const hoodie = {
  id: 'mens-hoodie', name: 'Мужское худи с капюшоном', category: 'knit', audience: ['men'], level: 2,
  summary: 'Толстовка из футера со спущенным плечом, капюшоном, карманом-кенгуру или молнией по всей длине, резинки по низу и на рукавах',
  measures: M1_MEASURES, hem: 3,
  params: [
    lengthParam(58, 90, 18, 'Худи обычно заканчивается на уровне бёдер. Длину считают без резинки — резинка пришивается снизу.'),
    fitParam('loose', FIT_OPTIONS, 'Для худи берут свободную посадку: футер не тянется так, как тонкий трикотаж.'),
    fabricParam('knit'),
    { id: 'closure', label: 'Застёжка', type: 'select', default: 'pullover', options: [{ value: 'pullover', label: 'Через голову, карман-кенгуру' }, { value: 'zip', label: 'На молнии по всей длине' }], help: 'На молнии перед делится на две полочки, карман-кенгуру заменяется двумя накладными.' },
    { id: 'dropSh', label: 'Спуск плеча', type: 'number', unit: 'см', min: 0, max: 5, step: 0.5, default: 3, help: '0 — плечевой шов на плече, 3–5 — «спущенное» плечо толстовки.' },
    { id: 'hoodH', label: 'Высота капюшона', type: 'number', unit: 'см', min: 30, max: 44, step: 1, default: 37, help: 'От горловины по затылку до макушки. Больше — свободнее капюшон.' },
    { id: 'ribH', label: 'Высота резинки по низу', type: 'number', unit: 'см', min: 4, max: 10, step: 0.5, default: 7 },
    { id: 'cuffH', label: 'Высота манжеты', type: 'number', unit: 'см', min: 4, max: 9, step: 0.5, default: 6.5 },
  ],
  info: {
    fabrics: 'Футер двух- или трёхнитка с начёсом или без, петельчатый футер, флис, плотный трикотаж 280–380 г/м². Резинка — кашкорсе или рибана с лайкрой, на 10–15 % плотнее основной ткани.',
    notions: 'Шнур для капюшона 130–150 см и 2 люверса 8 мм (по желанию); для модели на молнии — разъёмная молния 60–70 см; нитки в тон, игла для трикотажа №80–90, клеевая кромка-стабилизатор 1 см для плечевых швов.',
    steps: [
      'Раскроите детали. Переднюю и заднюю части — на сгибе (или две полочки при молнии), рукава и капюшон — по зеркальной паре. Резинку кроите вдоль по сгибу, по направлению петельного ряда поперёк изделия.',
      'Прикрепите на изнанку плечевых швов узкую кромку-стабилизатор, чтобы шов не растягивался.',
      'Стачайте плечевые швы эластичной строчкой или оверлоком, припуски отутюжьте на спинку.',
      'Для модели с карманом-кенгуру: подогните входы на 2,5 см и отстрочьте, края кармана подверните на 1,5 см и настрочите на перед по разметке.',
      'Стачайте две половинки капюшона по среднему шву (по темени и затылку). Лицевой срез подогните на 2,5 см и отстрочьте, оставив отверстие для шнура.',
      'Приметайте капюшон к горловине, совмещая надсечки середины спинки и концов, и втачайте. Припуск отутюжьте на спинку.',
      'Втачайте рукава со спущенным плечом в проймы, совмещая надсечки верха оката и подмышки. Окат равен длине проймы — посадки нет.',
      'Стачайте боковые швы и швы рукавов одной строчкой, совмещая линии проймы.',
      'Сложите манжеты и резинку по низу пополам, стачайте их в кольцо. Распределите четвертями и приметайте, слегка растягивая резинку; втачайте оверлоком.',
      'Для модели на молнии обработайте края полочек подгибкой и вшейте разъёмную молнию. Продёрните шнур в капюшон, при необходимости вставьте люверсы.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const zip = p.closure === 'zip';
    const block = m1Body(ctx, {
      chestEase: chestEase('sweat', p.fit, fk),
      length: p.length, armholeStyle: 'drop', shoulderExt: p.dropSh, armholeExtra: 1 + p.dropSh * 0.6,
      neckShape: 'scoop', neckFrontDepth: m.neck / 6 + 3, waistTaper: 0.6, hemSeam: true,
      frontOpen: zip, cfEdge: zip ? { edge: 'cf', hem: true, sa: 2 } : undefined,
    });
    const out = { pieces: [block.front, block.back], matches: [...block.matches], checks: [...block.checks], notes: [] };
    const hemLen = 2 * (block.front.edgeLen('hem') + block.back.edgeLen('hem'));
    const neckLen = 2 * (block.front.edgeLen('neck') + block.back.edgeLen('neck'));

    // капюшон
    const hood = m1Hood(ctx, { neckLen, height: p.hoodH });
    out.pieces.push(hood);
    out.matches.push({ a: ['front.neck', 'back.neck'], b: 'hood.neckline', tol: 0.6, label: 'Горловина ↔ нижний срез капюшона' });
    out.matches.push({ a: 'hood.cs', b: 'hood.cs', tol: 0.1, label: 'Средний шов капюшона (половинки зеркальны)' });

    // рукав со спущенным плечом + манжета
    const slLen = m.armLength - p.dropSh * 0.8 - p.cuffH + 1;
    const hemW = m.wrist + 8;
    const sl = addDropSleeve(ctx, block, out, { length: slLen, hemWidth: hemW, bicepEase: 11 });
    const cuff = m1Rib(ctx, { id: 'cuff', name: 'Манжета (резинка)', qty: 2, len: hemW * 0.8, height: p.cuffH });
    out.pieces.push(cuff);
    out.matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: 0.8, tol: 0.8, label: 'Низ рукава ↔ манжета (резинка тянется)' });

    // резинка по низу
    const ribLen = hemLen * 0.86;
    out.pieces.push(m1Rib(ctx, { id: 'rib-hem', name: 'Резинка по низу', qty: 1, len: ribLen, height: p.ribH }));
    out.matches.push({ a: ['front.hem', 'back.hem'], mulA: 2, b: 'rib-hem.top', ratio: 0.86, tol: 0.8, label: 'Низ изделия ↔ резинка (тянется)' });

    // карманы
    if (zip) {
      const pk = m1PatchPocket(ctx, { id: 'pocket', name: 'Карман накладной (к молнии)', w: 15, h: 17, qty: 2 });
      out.pieces.push(pk);
    } else {
      const w = clamp(block.m.frontW * 1.25, 28, 40);
      out.pieces.push(m1PouchPocket(ctx, { w, h: 20 }));
    }
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + chestEase('sweat', p.fit, fk))} см, длина от плеча ${p.length} см без резинки (с резинкой ${f1(p.length + p.ribH)} см).`,
      `Рукав: длина по внутреннему шву ≈ ${f1(slLen)} см без манжеты; манжета ${f1(hemW * 0.8)} × ${f1(p.cuffH)} см.`,
      `Кроить: перед ${zip ? '— 2 полочки' : '— 1 деталь на сгибе'}, спинка — 1 на сгибе, рукава — 2, капюшон — 2, манжеты — 2, резинка по низу — 1 (на сгибе).`,
    );
    return out;
  },
};

// ───────────────────────── Свитшот ─────────────────────────
const sweatshirt = {
  id: 'mens-sweatshirt', name: 'Мужской свитшот', category: 'knit', audience: ['men'], level: 1,
  summary: 'Свитшот с круглой горловиной на рибане, втачными рукавами, резинками по низу и на манжетах и (по желанию) кокеткой спинки',
  measures: M1_MEASURES, hem: 3,
  params: [
    lengthParam(58, 85, 16),
    fitParam('semi'),
    fabricParam('knit'),
    { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'long', label: 'Длинный (с манжетой)' }, { value: 'short', label: 'Короткий (без манжеты)' }] },
    { id: 'neckDepth', label: 'Глубина горловины спереди', type: 'number', unit: 'см', min: 5, max: 11, step: 0.5, default: 7.5, help: 'От линии плеча до низа горловины по середине переда.' },
    { id: 'bandW', label: 'Ширина горловой рибаны', type: 'number', unit: 'см', min: 2, max: 4.5, step: 0.5, default: 3 },
    { id: 'ribH', label: 'Высота резинки по низу', type: 'number', unit: 'см', min: 4, max: 9, step: 0.5, default: 6 },
    { id: 'yoke', label: 'Кокетка спинки', type: 'bool', default: false, help: 'Конструктивная кокетка на спинке: можно сделать из другого цвета.' },
  ],
  info: {
    fabrics: 'Футер с лайкрой, петельчатый футер, интерлок, тонкий флис 220–300 г/м². Резинка и горловая рибана — кашкорсе или рибана 1×1 с лайкрой.',
    notions: 'Нитки в тон, игла для трикотажа №80, кромка-стабилизатор для плечевых швов, при желании отделочная тесьма по горловине.',
    steps: [
      'Раскроите детали: перед и спинку на сгибе, рукава — зеркальной парой, горловую рибану и резинки — на сгибе по направлению петельного ряда.',
      'Для кокетки на спинке сначала стачайте кокетку со спинкой, припуски отутюжьте вниз и отстрочите.',
      'Стачайте плечевые швы эластичной строчкой, подложив кромку-стабилизатор.',
      'Сложите горловую рибану пополам, стачайте концы в кольцо. Разметьте четвертями рибану и горловину.',
      'Приметайте рибану к горловине (она короче горловины — слегка тяните) и втачайте оверлоком; припуск отутюжьте на спинку.',
      'Втачайте рукава, совмещая надсечки верха оката и подмышки. Посадка небольшая — окат на 1 см длиннее проймы.',
      'Стачайте боковые швы и швы рукавов одной строчкой от манжеты до низа.',
      'Сложите рибану низа и манжеты пополам, стачайте в кольцо и втачайте равномерно, слегка растягивая.',
      'Отутюжьте швы через влажную ткань, не растягивая трикотаж.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const short = p.sleeve === 'short';
    const block = m1Body(ctx, {
      chestEase: chestEase('sweat', p.fit, fk), length: p.length, yoke: p.yoke, yokeRatio: 0.45,
      neckShape: 'round', neckFrontDepth: p.neckDepth, neckBackDepth: 0.8, waistTaper: 1.2, hemSeam: true,
      armholeExtra: 0.5,
    });
    const out = { pieces: bodyPieces(block), matches: [...block.matches], checks: [...block.checks], notes: [] };
    const frontNeck = block.front.edgeLen('neck');
    const backNeck = block.yoke ? block.yoke.edgeLen('neck') : block.back.edgeLen('neck');
    const neckLen = 2 * (frontNeck + backNeck);
    const hemLen = 2 * (block.front.edgeLen('hem') + block.back.edgeLen('hem') + (block.lower ? 0 : 0));
    // горловая рибана
    const bandLen = neckLen * 0.86;
    out.pieces.push(m1Rib(ctx, { id: 'neckband', name: 'Рибана горловины', len: bandLen, height: p.bandW }));
    out.matches.push({ a: ['front.neck', `${backId(block)}.neck`], mulA: 2, b: 'neckband.top', ratio: 0.86, tol: 0.8, label: 'Горловина ↔ рибана (тянется)' });
    // рукав
    const slLen = short ? m.armLength * 0.3 : m.armLength - 5.5;
    const hemW = short ? m.upperArm + 2 : m.wrist + 7;
    addSetInSleeve(ctx, block, out, { length: slLen, hemWidth: hemW, fabricKind: fk, widthEase: 6 });
    if (!short) {
      out.pieces.push(m1Rib(ctx, { id: 'cuff', name: 'Манжета (резинка)', qty: 2, len: hemW * 0.8, height: 5.5 }));
      out.matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: 0.8, tol: 0.8, label: 'Низ рукава ↔ манжета (резинка тянется)' });
    }
    // резинка по низу
    out.pieces.push(m1Rib(ctx, { id: 'rib-hem', name: 'Резинка по низу', len: hemLen * 0.88, height: p.ribH }));
    out.matches.push({ a: [`${backBottomId(block)}.hem`, 'front.hem'], mulA: 2, b: 'rib-hem.top', ratio: 0.88, tol: 0.8, label: 'Низ изделия ↔ резинка (тянется)' });
    if (block.yoke) out.matches = out.matches.filter((x) => x);
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + chestEase('sweat', p.fit, fk))} см, длина от плеча ${p.length} см (резинка добавляет ${f1(p.ribH)} см).`,
      `Горловая рибана ${f1(bandLen)} × ${f1(p.bandW)} см; резинка по низу ${f1(hemLen * 0.88)} × ${f1(p.ribH)} см.`,
      `Кроить: перед — 1 на сгибе, спинка — ${block.yoke ? 'кокетка 1 + нижняя часть 1 (обе на сгибе)' : '1 на сгибе'}, рукава — 2, рибана горловины — 1, резинка низа — 1${short ? '' : ', манжеты — 2'}.`,
    );
    return out;
  },
};

// ───────────────────────── Хенли ─────────────────────────
const henley = {
  id: 'mens-henley', name: 'Мужская футболка-хенли', category: 'knit', audience: ['men'], level: 2,
  summary: 'Трикотажная футболка с круглой горловиной на рибане и короткой планкой на пуговицах, рукав короткий, три четверти или длинный',
  measures: M1_MEASURES, hem: 2.5,
  params: [
    lengthParam(60, 88, 18),
    fitParam('semi'),
    fabricParam('knit'),
    { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'short', label: 'Короткий' }, { value: 'three', label: 'Три четверти' }, { value: 'long', label: 'Длинный (с манжетой)' }] },
    { id: 'placketLen', label: 'Длина планки', type: 'number', unit: 'см', min: 9, max: 22, step: 0.5, default: 14, help: 'От линии горловины до низа планки. Обычно 3 пуговицы при 14 см.' },
    { id: 'bandW', label: 'Ширина горловой рибаны', type: 'number', unit: 'см', min: 1.5, max: 3.5, step: 0.5, default: 2 },
    { id: 'hemCurve', label: 'Скругление низа (хвост)', type: 'number', unit: 'см', min: 0, max: 6, step: 0.5, default: 3, help: '0 — прямой низ; 3–5 — спинка длиннее бока, как у классического хенли.' },
  ],
  info: {
    fabrics: 'Тонкий трикотаж: джерси-кулирка, вафельное полотно (термо), слаб (ребристый хлопок), рубчик. Растяжимость от 30 %, лучше с 3–5 % эластана.',
    notions: 'Нитки в тон; 3 пуговицы 12–15 мм (кокосовые, перламутровые); флизелин-трикотажный тонкий 5×18 см для планки; игла для трикотажа №70; клеевая тесьма-«паутинка».',
    steps: [
      'Раскроите детали. Перед и спинку — на сгибе, рукава — зеркальной парой, рибану горловины — на сгибе вдоль петельного ряда.',
      'Разметьте прорезь планки по середине переда. Продублируйте место прорези флизелином.',
      'Обработайте планку: обе полосы сложите вдоль и отутюжьте. Нижнюю планку стачайте с краем прорези, верхнюю — с другим краем, нижний конец закрепите прямоугольником строчки.',
      'Сложите планку внахлёст, нижний уголок закрепите «квадратиком». Отстрочите планку по краям.',
      'Стачайте плечевые швы эластичной строчкой, подложив кромку.',
      'Втачайте рибану горловины в кольцо, слегка растягивая; концы рибаны заправьте под планку.',
      'Втачайте рукава, посадка на окате минимальная (до 1 см). Стачайте боковые швы и швы рукавов.',
      'Обработайте низ подгибкой с двойной иглой или зигзагом; низ рукавов — так же или манжетой.',
      'Разметьте и выметайте петли на верхней планке, пришейте пуговицы на нижнюю.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const block = m1Body(ctx, {
      chestEase: chestEase('tee', p.fit, fk) + (fk === 'woven' ? 2 : 0), length: p.length,
      neckShape: 'round', neckFrontDepth: m.neck / 6 + 1.6, neckBackDepth: 0.5, waistTaper: p.fit === 'fitted' ? 2.2 : 1.2,
      hemCurve: p.hemCurve,
    });
    const out = { pieces: [block.front, block.back], matches: [...block.matches], checks: [...block.checks], notes: [] };
    // планка: прорезь по середине переда
    const pl = p.placketLen;
    block.front.guide([P(0, block.m.neckFrontDepth), P(0, block.m.neckFrontDepth + pl)], { style: 'solid', label: 'прорезь планки' });
    const nb = Math.max(2, Math.round(pl / 5));
    for (let i = 0; i < nb; i++) block.front.button(P(0, block.m.neckFrontDepth + 2 + (pl - 4) * (nb === 1 ? 0 : i / (nb - 1))), { r: 0.6 });
    out.pieces.push(m1Placket(ctx, { id: 'placket', name: 'Планка верхняя (с петлями)', len: pl + 3, width: 6.4 }));
    out.pieces.push(m1Placket(ctx, { id: 'placket-under', name: 'Планка нижняя (с пуговицами)', len: pl + 3, width: 6.4 }));
    out.matches.push({ a: 'placket.inner', b: 'placket-under.inner', tol: 0.2, label: 'Планки: обе стачиваются с краями прорези' });
    // горловая рибана
    const neckLen = 2 * (block.front.edgeLen('neck') + block.back.edgeLen('neck'));
    out.pieces.push(m1Rib(ctx, { id: 'neckband', name: 'Рибана горловины', len: neckLen * 0.88, height: p.bandW }));
    out.matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'neckband.top', ratio: 0.88, tol: 0.8, label: 'Горловина ↔ рибана (тянется)' });
    // рукав
    const k = { short: 0.3, three: 0.7, long: 1 }[p.sleeve];
    const slLen = p.sleeve === 'long' ? m.armLength - 5.5 : m.armLength * k;
    const hemW = p.sleeve === 'long' ? m.wrist + 6 : p.sleeve === 'short' ? m.upperArm + 3 : m.upperArm * 0.85;
    addSetInSleeve(ctx, block, out, { length: slLen, hemWidth: hemW, fabricKind: fk, widthEase: 3 });
    if (p.sleeve === 'long') {
      out.pieces.push(m1Rib(ctx, { id: 'cuff', name: 'Манжета (резинка)', qty: 2, len: hemW * 0.82, height: 4.5 }));
      out.matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: 0.82, tol: 0.8, label: 'Низ рукава ↔ манжета (резинка тянется)' });
    }
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + chestEase('tee', p.fit, fk) + (fk === 'woven' ? 2 : 0))} см, длина по боку ${p.length} см, по середине спинки ≈ ${f1(p.length + p.hemCurve)} см.`,
      `Планки: 2 детали ${f1(pl + 3)} × 6,4 см (в готовом виде 3,2 см). Пуговиц ${nb}.`,
      `Кроить: перед и спинка — по 1 на сгибе, рукава — 2, планки — 2, рибана горловины ${f1(neckLen * 0.88)} см — 1${p.sleeve === 'long' ? ', манжеты — 2' : ''}.`,
    );
    return out;
  },
};

// ───────────────────────── Майка ─────────────────────────
const tank = {
  id: 'mens-tank', name: 'Мужская майка', category: 'knit', audience: ['men'], level: 1,
  summary: 'Майка-борцовка на широких бретелях с окантовкой горловины и проймы, V-образная или круглая горловина',
  measures: M1_MEASURES, hem: 2,
  params: [
    lengthParam(55, 80, 12),
    fitParam('semi', [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }]),
    fabricParam('knit'),
    { id: 'neckStyle', label: 'Горловина', type: 'select', default: 'round', options: [{ value: 'round', label: 'Круглая' }, { value: 'v', label: 'V-образная' }] },
    { id: 'neckDepth', label: 'Глубина горловины спереди', type: 'number', unit: 'см', min: 6, max: 18, step: 0.5, default: 10, help: 'От линии плеча по середине переда. V-образную можно делать глубже.' },
    { id: 'strapW', label: 'Ширина бретели у плеча', type: 'number', unit: 'см', min: 3, max: 9, step: 0.5, default: 5.5 },
    { id: 'armholeExtra', label: 'Дополнительное углубление проймы', type: 'number', unit: 'см', min: 0, max: 6, step: 0.5, default: 3, help: 'Чем глубже пройма, тем больше открыты плечи (как у борцовки).' },
    { id: 'bindW', label: 'Ширина окантовки (готовая)', type: 'number', unit: 'см', min: 0.8, max: 2, step: 0.2, default: 1.2 },
  ],
  info: {
    fabrics: 'Тонкий трикотаж с растяжимостью от 40 %: кулирка, джерси, рибана 1×1 или 2×2, футер лёгкий. Окантовка — из той же ткани, кроится вдоль петельного ряда.',
    notions: 'Нитки в тон, игла для трикотажа №70, оверлок или зигзаг; кромка-стабилизатор для плечевых швов.',
    steps: [
      'Раскроите перед и спинку на сгибе. Полоски окантовки кроите по долевой в трикотаже, шириной 4 × готовая ширина.',
      'Стачайте плечевые швы по бретелям эластичной строчкой.',
      'Разметьте четвертями горловину и окантовку горловины, приметайте окантовку к срезу лицевой стороной вниз, слегка растягивая.',
      'Стачайте, сверните окантовку на изнанку и закрепите строчкой с лицевой стороны; концы заправьте.',
      'Так же обработайте проймы: окантовка короче проймы примерно на 8 %, чтобы пройма не отвисала.',
      'Стачайте боковые швы от низа проймы к низу одной строчкой.',
      'Подогните низ на 2 см и отстрочьте двойной иглой или зигзагом. Отутюжьте через влажную ткань.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = ({ fitted: -4, semi: 4, loose: 12 })[p.fit] + (fk === 'woven' ? 8 : fk === 'stretch' ? 4 : 0);
    const block = m1TankBody(ctx, {
      chestEase: e, length: p.length, neckFrontDepth: p.neckDepth, strapWidth: p.strapW, armholeExtra: p.armholeExtra,
      neckStyle: p.neckStyle, waistTaper: p.fit === 'loose' ? 0.6 : 1.4,
    });
    const out = { pieces: [block.front, block.back], matches: [], checks: [...block.checks], notes: [] };
    out.matches.push({ a: 'front.strap', b: 'back.strap', tol: 0.3, label: 'Плечевые швы (бретели)' });
    out.matches.push({ a: 'front.side', b: 'back.side', tol: 0.9, label: 'Боковые швы' });
    // окантовка
    const neckLen = 2 * (block.front.edgeLen('neck') + block.back.edgeLen('neck'));
    out.pieces.push(m1Binding(ctx, { id: 'bind-neck', name: 'Окантовка горловины', len: neckLen * 0.92, finished: p.bindW }));
    out.matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'bind-neck.top', ratio: 0.92, tol: 0.8, label: 'Горловина ↔ окантовка' });
    const armLen = block.front.edgeLen('armhole') + block.back.edgeLen('armhole');
    out.pieces.push(m1Binding(ctx, { id: 'bind-arm', name: 'Окантовка проймы', qty: 2, len: armLen * 0.93, finished: p.bindW }));
    out.matches.push({ a: ['front.armhole', 'back.armhole'], b: 'bind-arm.top', ratio: 0.93, tol: 0.8, label: 'Пройма ↔ окантовка' });
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина от плеча ${p.length} см.`,
      `Окантовка горловины ${f1(neckLen * 0.92)} см, проймы — по ${f1(armLen * 0.93)} см; ширина в готовом виде ${f1(p.bindW)} см.`,
      'Кроить: перед и спинка — по 1 на сгибе; окантовка горловины — 1, проймы — 2 (по долевой в трикотаже).',
    );
    return out;
  },
};

// ───────────────────────── Рубашка-овершот (фланель) ─────────────────────────
const flannel = {
  id: 'mens-shirt-flannel', name: 'Мужская рубашка-овершот из фланели', category: 'shirts', audience: ['men'], level: 3,
  summary: 'Свободная фланелевая рубашка-куртка с кокеткой, отложным воротником на стойке, двумя нагрудными карманами с клапанами и манжетами',
  measures: M1_MEASURES, hem: 2,
  params: [
    lengthParam(66, 95, 24),
    fitParam('loose', [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }], 'Овершот носят поверх футболки или тонкого свитера, поэтому посадка свободная.'),
    fabricParam('woven'),
    { id: 'dropSh', label: 'Спуск плеча', type: 'number', unit: 'см', min: 0, max: 3, step: 0.5, default: 1.5, help: '0 — классическое плечо, 1,5–3 — слегка спущенное плечо.' },
    { id: 'pockets', label: 'Нагрудные карманы', type: 'select', default: 'two', options: [{ value: 'none', label: 'Без карманов' }, { value: 'one', label: 'Один карман' }, { value: 'two', label: 'Два кармана с клапанами' }] },
    { id: 'hemCurve', label: 'Скругление низа', type: 'number', unit: 'см', min: 0, max: 7, step: 0.5, default: 4, help: '0 — прямой низ; 4–6 — «хвост» (спинка длиннее бока).' },
    { id: 'collarFall', label: 'Ширина отлёта воротника', type: 'number', unit: 'см', min: 3.5, max: 6.5, step: 0.5, default: 5 },
    { id: 'cuffH', label: 'Высота манжеты', type: 'number', unit: 'см', min: 4.5, max: 8, step: 0.5, default: 6.5 },
  ],
  info: {
    fabrics: 'Хлопковая фланель или шотландка плотностью 150–220 г/м², тонкая шерстяная рубашечная, вельвет-пинвейл. Перед раскроем ткань декатируйте (отпарьте или простирайте).',
    notions: 'Флизелин для воротника, стойки, манжет и планок; 7–8 пуговиц 15 мм, 2 пуговицы 11 мм для клапанов, по 2 пуговицы на манжетах; нитки в тон.',
    steps: [
      'Декатируйте ткань. Раскроите детали; клетку на левой и правой полочках, клапанах и карманах совмещайте по узору.',
      'Обработайте карманы: подогните верх на 3 см и отстрочьте, остальные края подверните на 1,5 см; настрочите на полочки по разметке.',
      'Сострочите клапаны парами, вывернуть и отутюжить. Притачайте клапаны выше карманов и отстрочите.',
      'Притачайте полочки к кокетке спинки (способом «рулет»): спинку зажмите между верхней и нижней частью кокетки.',
      'Обработайте планки застёжки: притачайте их к срезам полочек и отстрочите, сложив вдвое.',
      'Сострочите воротник и стойку, выверните, отутюжьте; втачайте воротник между верхней и нижней стойкой по горловине.',
      'Втачайте рукава. Окат длиннее проймы на 2,5 см — посадите ровно, без складок.',
      'Стачайте боковые швы и швы рукавов одной строчкой, обработайте припуски обмётыванием или французским швом.',
      'Обработайте разрез рукава косой бейкой, соберите рукав в складки к манжете и притачайте манжету.',
      'Подогните низ узким швом, выметайте петли и пришейте пуговицы.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = chestEase('shirt', p.fit, fk) + 4;
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, yoke: true, yokeRatio: 0.46, shoulderExt: p.dropSh, armholeExtra: 0.8 + p.dropSh * 0.5,
      neckShape: 'round', neckFrontDepth: m.neck / 6 + 1.4, frontOpen: true, waistTaper: p.fit === 'semi' ? 1.6 : 0.6,
      hemCurve: p.hemCurve, cfEdge: { edge: 'cf' }, yokeQty: 2,
    });
    const out = { pieces: bodyPieces(block), matches: [...block.matches], checks: [...block.checks], notes: [] };
    // планка застёжки
    const cfLen = block.front.edgeLen('cf');
    out.pieces.push(m1Placket(ctx, { id: 'placket', name: 'Планка застёжки', qty: 2, len: cfLen, width: 7 }));
    out.matches.push({ a: 'front.cf', b: 'placket.inner', tol: 0.4, label: 'Борт полочки ↔ планка' });
    // воротник с отрезной стойкой
    const neckLen = 2 * (block.front.edgeLen('neck') + block.yoke.edgeLen('neck'));
    const cl = m1ShirtCollar(ctx, { neckLen, standHeight: 3.2, fall: p.collarFall, gap: 0.6, id: 'collar' });
    out.pieces.push(cl.stand, cl.collar);
    out.matches.push({ a: ['front.neck', 'yoke.neck'], mulA: 2, b: 'collar-stand.neckline', ease: -1.2, tol: 0.8, label: 'Горловина ↔ стойка воротника' });
    out.matches.push({ a: 'collar-stand.top', b: 'collar-fall.attach', tol: 0.6, label: 'Стойка ↔ отлёт воротника' });
    out.matches.push({ a: 'collar-stand.top', b: 'collar-stand.top', tol: 0.1, label: 'Стойка: верхняя и нижняя детали' });
    out.matches.push({ a: 'collar-fall.fall', b: 'collar-fall.fall', tol: 0.1, label: 'Отлёт: верхняя и нижняя детали' });
    // рукав
    const cuffLen = m.wrist + 6.5;
    const hemW = cuffLen + 9; // собирается в складки
    addSetInSleeve(ctx, block, out, { length: m.armLength - p.cuffH + 1 - p.dropSh * 0.6, hemWidth: hemW, fabricKind: fk, widthEase: 7, vent: true, ventLength: 11 });
    out.pieces.push(m1Cuff(ctx, { id: 'cuff', name: 'Манжета', len: cuffLen, height: p.cuffH, qty: 2 }));
    out.matches.push({ a: 'sleeve.hem', b: 'cuff.top', ratio: cuffLen / hemW, tol: 0.8, label: 'Низ рукава (в складки) ↔ манжета' });
    // карманы
    const nPk = { none: 0, one: 1, two: 2 }[p.pockets];
    if (nPk) {
      out.pieces.push(m1PatchPocket(ctx, { id: 'pocket', name: 'Карман нагрудный', w: 14.5, h: 16.5, qty: nPk }));
      out.pieces.push(m1Flap(ctx, { id: 'flap', name: 'Клапан кармана', w: 14.5, h: 5.5, qty: nPk * 2 }));
    }
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина по боку ${p.length} см, по середине спинки ≈ ${f1(p.length + p.hemCurve)} см.`,
      `Манжета ${f1(cuffLen)} × ${f1(p.cuffH)} см в готовом виде; воротник: стойка ${f1(cl.stand.edgeLen('neckline'))} см.`,
      `Кроить: полочки — 2, кокетка — 2 (на сгибе, верх и подкладка), спинка — 1 на сгибе, рукава — 2, манжеты — 4 слоя (2 детали + флизелин), планки — 2, воротник и стойка — по 2${nPk ? `, карманы — ${nPk}, клапаны — ${nPk * 2}` : ''}.`,
    );
    return out;
  },
};

// ───────────────────────── Гавайка ─────────────────────────
const camp = {
  id: 'mens-shirt-camp', name: 'Мужская рубашка с отложным воротником (гавайка)', category: 'shirts', audience: ['men'], level: 2,
  summary: 'Свободная летняя рубашка с коротким рукавом, цельнокроеным отложным воротником без стойки, обтачкой борта и боковыми разрезами',
  measures: M1_MEASURES, hem: 1.5,
  params: [
    lengthParam(60, 85, 16),
    fitParam('loose', [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }]),
    fabricParam('woven'),
    { id: 'collarW', label: 'Ширина воротника (отлёт)', type: 'number', unit: 'см', min: 4, max: 8, step: 0.5, default: 6, help: 'Воротник «гавайка» ложится плоско на плечи, поэтому он шире обычного.' },
    { id: 'sleeveLen', label: 'Длина рукава', type: 'number', unit: 'см', min: 14, max: 36, step: 1, default: (m) => Math.round(m.armLength * 0.36), help: 'Классическая гавайка — до середины плеча-локтя.' },
    { id: 'pocket', label: 'Нагрудный карман', type: 'bool', default: true },
    { id: 'hemCurve', label: 'Скругление низа', type: 'number', unit: 'см', min: 0, max: 6, step: 0.5, default: 2.5 },
    { id: 'drop', label: 'Спуск плеча', type: 'number', unit: 'см', min: 0, max: 4, step: 0.5, default: 2 },
  ],
  info: {
    fabrics: 'Вискоза с принтом, лёгкий хлопок, лён, шёлковые и атласные ткани, поплин. Для объёмных принтов подбирайте совпадение рисунка по бортам.',
    notions: 'Флизелин-паутинка для воротника и обтачки; 6–7 пуговиц 12–15 мм (кокос, перламутр); нитки в тон.',
    steps: [
      'Раскроите детали; рисунок на полочках совместите по борту. Воротник кроите из двух деталей — верхний и нижний.',
      'Обработайте борта: подогните край полочки на 3,5 см на изнанку и отстрочите — получится обтачка борта.',
      'Продублируйте воротник флизелином. Сострочите верхний и нижний воротник по внешнему срезу и концам, выверните и отутюжьте.',
      'Стачайте плечевые швы, припуски отутюжьте на спинку.',
      'Притачайте воротник к горловине, начиная от середины спинки, совместите надсечки и края бортов.',
      'Закрепите нижний воротник на изнанке по горловине вручную потайными стежками или машинной строчкой «в шов».',
      'Втачайте рукава, стачайте боковые швы и швы рукавов. Нижние 8–10 см боковых швов оставьте незастроченными — это боковые разрезы.',
      'Подогните низ и разрезы узким швом (2 × 0,7 см). Подогните и отстрочите низ рукавов.',
      'Обработайте нагрудный карман: подогните верх, остальные края подверните, настрочите. Сделайте петли и пришейте пуговицы.',
    ],
  },
  build(ctx) {
    const { m, p } = ctx;
    const fk = fabricKind(p);
    const e = chestEase('shirt', p.fit, fk) + 6;
    const ov = 1.7;
    const block = m1Body(ctx, {
      chestEase: e, length: p.length, shoulderExt: p.drop, armholeExtra: 0.8 + p.drop * 0.5,
      neckShape: 'round', neckFrontDepth: m.neck / 6 + 2.5, frontOpen: true, overlap: ov,
      cfEdge: { edge: 'cf', hem: true, sa: 3.5 }, waistTaper: 0.2, hemCurve: p.hemCurve, hemFlare: 0.4,
    });
    const out = { pieces: [block.front, block.back], matches: [...block.matches], checks: [...block.checks], notes: [] };
    const neckLen = 2 * (block.front.edgeLen('neck') + block.back.edgeLen('neck'));
    const col = m1CampCollar(ctx, { neckLen, width: p.collarW, extend: 0 });
    out.pieces.push(col);
    out.matches.push({ a: ['front.neck', 'back.neck'], mulA: 2, b: 'collar.neckline', tol: 1.0, label: 'Горловина ↔ воротник' });
    out.matches.push({ a: 'collar.fall', b: 'collar.fall', tol: 0.1, label: 'Воротник: верхняя и нижняя детали' });
    addSetInSleeve(ctx, block, out, { length: p.sleeveLen, hemWidth: m.upperArm + 2, fabricKind: fk, widthEase: 9, capEase: 1.8 });
    if (p.pocket) out.pieces.push(m1PatchPocket(ctx, { id: 'pocket', name: 'Карман нагрудный', w: 13.5, h: 14.5, qty: 1 }));
    out.notes.push(
      `Готовый обхват по груди ${f1(m.bust + e)} см, длина по боку ${p.length} см, по середине спинки ≈ ${f1(p.length + p.hemCurve)} см.`,
      `Рукав ${p.sleeveLen} см по внутреннему шву, воротник ${f1(neckLen)} × ${f1(p.collarW)} см.`,
      `Кроить: полочки — 2, спинка — 1 на сгибе, рукава — 2, воротник — 2 (верх и низ)${p.pocket ? ', карман — 1' : ''}.`,
    );
    return out;
  },
};

export default [hoodie, sweatshirt, henley, tank, flannel, camp];
