// Верхняя одежда: жилет, жакет, пальто, кардиган-кимоно.
import { P, clamp } from '../core/geom.js';
import { bodiceBlock } from '../blocks/bodice.js';
import { mensBlock } from '../blocks/mens.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { chestEase } from '../blocks/ease.js';

const FABRIC_KIND = { woven: 'woven', stretch: 'stretch', knit: 'knit' };
const FABRICS = [
  { value: 'woven', label: 'Тканая (не тянется)' },
  { value: 'stretch', label: 'Тканая с эластаном' },
  { value: 'knit', label: 'Трикотаж (тянется)' },
];

/** Подборт — полоса по борту переда (обрабатывает край застёжки). */
function facingPiece(ctx, { id, name, length, width = 7 }) {
  const pc = ctx.rect({ id, name, qty: 2, schematic: length > 45, material: 'main', note: 'Продублировать клеевым флизелином' },
    width, length,
    { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'outer' }, right: { edge: 'inner' } });
  pc.grain(P(width * 0.5, 4), P(width * 0.5, length - 4));
  return pc;
}

function buildOuter(ctx, { kind, length, sleeve, darts, mens = false }) {
  const { m, p } = ctx;
  const fabric = FABRIC_KIND[p.fabric] || 'woven';
  const waistY = Math.max(30, m.backLength - 1);
  const belowWaist = Math.max(0, length - waistY);

  const block = mens
    ? mensBlock(ctx, { chestEase: chestEase(kind, p.fit, fabric), length, neckDepth: m.neck / 6 + 2 })
    : bodiceBlock(ctx, {
      chestEase: chestEase(kind, p.fit, fabric),
      darts,
      length: belowWaist,
      neckFront: m.neck / 6 + 3,
    });

  const pieces = [block.front];
  if (mens) pieces.push(block.back);
  else pieces.push(block.back);

  const matches = [...block.matches];
  const checks = [...block.checks];
  const notes = [];

  if (sleeve !== 'none') {
    const k = { short: 0.35, threequarter: 0.66, long: 1 }[sleeve] || 1;
    const sl = setInSleeve(ctx, {
      armBack: block.m.armBack, armFront: block.m.armFront,
      upperArm: m.upperArm, wrist: m.wrist,
      length: m.armLength * k, fabricKind: fabric,
      widthEase: kind === 'coat' ? 14 : 10,
    });
    pieces.push(sl.pc);
    matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 6, label: 'Окат в пройму' });
    checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
    notes.push(`Высота оката ${sl.capH.toFixed(1)} см.`);
  }

  // подборт по борту переда (для моделей с застёжкой)
  if (p.facing) {
    const bortLen = block.front.edgeLen('cf');
    const f = facingPiece(ctx, { id: 'facing', name: 'Подборт', length: bortLen });
    pieces.push(f);
    matches.push({ a: 'front.cf', b: 'facing.inner', tol: 1.5, label: 'Подборт ↔ борт переда' });
  }

  checks.push({ name: 'Длина изделия от плеча', got: length, want: p.length, tol: 2 });
  return { pieces, matches, checks, notes };
}

const models = [
  {
    id: 'outer-vest', name: 'Жилет приталенный', category: 'outerwear', audience: ['women'], level: 2,
    summary: 'Жилет с вытачками и подбортом — носится поверх блузки',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 2,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 55, max: 95, step: 1, default: (m) => Math.round(m.backLength + 14) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'fitted', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRICS, default: 'woven' },
      { id: 'facing', label: 'Подборт (планка по борту)', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Костюмная ткань, шерсть, габардин, джинса, плотный лён.',
      notions: 'Клеевой флизелин для подборта и горловины; пуговицы или без застёжки; подкладка по желанию.',
      steps: [
        'Продублируйте подборта и обтачку горловины флизелином.',
        'Стачайте вытачки на переде и спинке.',
        'Стачайте плечевые швы, обработайте горловину и проймы обтачками.',
        'Стачайте боковые швы, обметайте, разутюжьте.',
        'Подогните низ, пришейте пуговицы или оставьте жилет без застёжки.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      return buildOuter(ctx, { kind: 'vest', length: p.length, sleeve: 'none', darts: true });
    },
  },
  {
    id: 'outer-jacket', name: 'Жакет', category: 'outerwear', audience: ['women'], level: 3,
    summary: 'Жакет с рукавом, вытачками и подбортом — универсальная вещь',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 58, max: 95, step: 1, default: (m) => Math.round(m.backLength + 18) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'semi', options: [{ value: 'fitted', label: 'Облегающая' }, { value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRICS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'threequarter', label: '3/4' }, { value: 'long', label: 'Длинный' }] },
      { id: 'facing', label: 'Подборт', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Костюмная шерсть, твид, габардин, плотный хлопок, жаккард.',
      notions: 'Флизелин для подборта, плечевые накладки, подкладка, пуговицы, нитки в тон.',
      steps: [
        'Продублируйте подборта, горловину и низ флизелином.',
        'Стачайте вытачки, затем плечевые швы.',
        'Втачайте рукава, совмещая надсечки.',
        'Стачайте боковые швы и швы рукавов.',
        'Обработайте борта подбортом, пришейте подкладку по горловине и проймам.',
        'Подогните низ, обработайте петли и пришейте пуговицы.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      return buildOuter(ctx, { kind: 'jacket', length: p.length, sleeve: p.sleeve, darts: true });
    },
  },
  {
    id: 'outer-coat', name: 'Пальто', category: 'outerwear', audience: ['women', 'men'], level: 3,
    summary: 'Прямое пальто с рукавом и подбортом — на прохладную погоду',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 4,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 75, max: 130, step: 1, default: (m) => Math.round(m.height * 0.55) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'loose', options: [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRICS, default: 'woven' },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'threequarter', label: '3/4' }, { value: 'long', label: 'Длинный' }] },
      { id: 'facing', label: 'Подборт', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Пальтовые ткани: шерсть, драп, кашемир, твид, плащёвка с утеплителем.',
      notions: 'Флизелин/дублерин, подкладка, плечевые накладки, пуговицы, нитки в тон.',
      steps: [
        'Продублируйте борта, горловину и низ.',
        'Стачайте плечевые швы и вытачки (если есть).',
        'Втачайте рукава.',
        'Стачайте боковые швы и швы рукавов.',
        'Обработайте борта подбортом, втачайте подкладку.',
        'Подогните низ, обработайте петли и пуговицы.',
      ],
    },
    build(ctx) {
      const { p } = ctx;
      return buildOuter(ctx, { kind: 'coat', length: p.length, sleeve: p.sleeve, darts: false });
    },
  },
  {
    id: 'outer-cardigan', name: 'Кардиган свободный', category: 'outerwear', audience: ['women', 'girls'], level: 2,
    summary: 'Прямой кардиган без рукава с планкой по борту и карманами',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 55, max: 115, step: 1, default: (m) => Math.round(m.height * 0.48) },
      { id: 'fit', label: 'Посадка', type: 'select', default: 'loose', options: [{ value: 'semi', label: 'Полуприлегающая' }, { value: 'loose', label: 'Свободная' }] },
      { id: 'fabric', label: 'Ткань', type: 'select', options: FABRICS, default: 'knit' },
      { id: 'pockets', label: 'Накладные карманы', type: 'bool', default: true },
      { id: 'facing', label: 'Планка по борту', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Трикотаж (футер, джерси), лёгкая шерсть, вискоза, плотный лён.',
      notions: 'Нитки в тон, клеевой флизелин для планки, пуговицы по желанию.',
      steps: [
        'Продублируйте планку по борту и обработайте ею передние края и горловину.',
        'Стачайте плечевые швы.',
        'Обработайте проймы обтачками (или окантуйте бейкой).',
        'Стачайте боковые швы, обметайте, разутюжьте.',
        'Пришейте карманы, подогните низ, пришейте пуговицы.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const fabric = p.fabric === 'knit' ? 'knit' : 'woven';
      const waistY = Math.max(30, m.backLength - 1);
      const block = bodiceBlock(ctx, {
        chestEase: chestEase('coat', p.fit, fabric) + 4,
        hipEase: 24, darts: false,
        length: Math.max(0, p.length - waistY),
        neckFront: m.neck / 6 + 4,
      });
      const pieces = [block.front, block.back];
      const matches = [...block.matches];
      const checks = [...block.checks];
      const notes = [];
      if (p.facing) {
        const bortLen = block.front.edgeLen('cf') + block.front.edgeLen('neck');
        const f = facingPiece(ctx, { id: 'facing', name: 'Планка по борту', length: bortLen, width: 8 });
        pieces.push(f);
        matches.push({ a: 'facing.inner', b: ['front.cf', 'front.neck'], tol: 3, label: 'Планка ↔ борт и горловина' });
        notes.push(`Длина планки ≈ ${bortLen.toFixed(0)} см (с припусками ${(bortLen + 2).toFixed(0)} см).`);
      }
      if (p.pockets) {
        const pocket = ctx.rect({ id: 'pocket', name: 'Карман накладной', qty: 2 }, 15, 16,
          { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
        pocket.grain(P(5, 2), P(5, 14));
        pieces.push(pocket);
      }
      return { pieces, matches, checks, notes };
    },
  },
];

export default models;
