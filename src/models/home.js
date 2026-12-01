// Домашняя одежда: халат, фартук, пижамные брюки.
import { P, angleOf, clamp } from '../core/geom.js';
import { spline, tangentCurve } from '../core/curves.js';
import { bodiceBlock } from '../blocks/bodice.js';
import { setInSleeve } from '../blocks/sleeve.js';
import { trouserLegs } from '../blocks/trousers.js';
import { chestEase } from '../blocks/ease.js';

const models = [
  {
    id: 'home-robe', name: 'Халат с запахом', category: 'home', audience: ['women', 'men'], level: 2,
    summary: 'Свободный халат с запахом, поясом, карманами и рукавом',
    measures: ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist', 'waistToHip'],
    hem: 3,
    params: [
      { id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min: 70, max: 125, step: 1, default: (m) => Math.round(m.height * 0.55), help: 'Обычно до колена или чуть ниже.' },
      { id: 'wrap', label: 'Запах (нахлёст)', type: 'number', unit: 'см', min: 6, max: 20, step: 1, default: 12 },
      { id: 'sleeve', label: 'Рукав', type: 'select', default: 'long', options: [{ value: 'none', label: 'Без рукава' }, { value: 'short', label: 'Короткий' }, { value: 'threequarter', label: '3/4' }, { value: 'long', label: 'Длинный' }] },
      { id: 'pockets', label: 'Накладные карманы', type: 'bool', default: true },
      { id: 'belt', label: 'Пояс', type: 'bool', default: true },
    ],
    info: {
      fabrics: 'Хлопок, батист, лён, махра, фланель, вискоза.',
      notions: 'Нитки в тон, клеевой флизелин для планки (при желании), 2 пуговицы или завязки.',
      steps: [
        'Стачайте плечевые швы спинки и полочек.',
        'Обработайте борта и горловину косой бейкой или подкройной обтачкой по всей длине запаха.',
        'Втачайте рукава в открытые проймы.',
        'Стачайте боковые швы и швы рукавов одной строчкой.',
        'Пришейте накладные карманы, обработайте низ.',
        'Сшейте пояс: сложите вдоль, стачайте, выверните и отутюжьте.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const block = bodiceBlock(ctx, {
        chestEase: chestEase('coat', 'loose', 'woven'),
        darts: false,
        length: Math.max(0, p.length - Math.max(30, m.backLength - 1)),
        neckFront: m.neck / 6 + 3,
      });
      const { frontW, xSide, yChest, yWaist, yBottom, neckHalf, armBack, armFront } = block.m;
      const wrap = p.wrap;
      // борт запаха: диагональ от горловины к талии, затем вертикально вниз
      const frontSide = (() => {
        const pc = ctx.piece({ id: 'front', name: 'Полочка с запахом', qty: 2, mirror: true, note: `Запах ${wrap} см` });
        const shPt = block.m.shPtFront;
        const frontWaistX = xSide + (frontW - xSide) * 0.45;
        pc.start(P(neckHalf, -0.5));
        // борт запаха: от горловины по диагонали к талии, затем вертикально вниз
        pc.line(P(-wrap, yWaist + 6), { edge: 'wrap' });
        pc.line(P(-wrap, yBottom), { edge: 'wrap' });
        pc.line(P(frontW, yBottom), { edge: 'hem', hem: true });
        pc.line(P(frontWaistX, yWaist), { edge: 'side' });
        pc.line(P(frontW, yChest), { edge: 'side' });
        // пройма: от подмышки вверх к плечевой точке
        pc.spline([P(frontW - 1.2, yChest * 0.82), P(shPt.x + 0.6, yChest * 0.5), shPt], { edge: 'armhole', a0: 145, a1: 262 });
        pc.close({ edge: 'shoulder' });
        pc.notch(P(frontW, yChest), 1);
        pc.grain(P(frontW * 0.4, yChest + 6), P(frontW * 0.4, yBottom - 5));
        return pc;
      })();
      const pieces = [block.back, frontSide];
      const matches = [{ a: 'front.side', b: 'back.side', tol: 2.5, label: 'Боковые швы' }];
      const checks = [...block.checks];
      const notes = [`Запах ${wrap} см: полочки перекрываются на эту величину.`];

      if (p.sleeve !== 'none') {
        const k = { short: 0.32, threequarter: 0.65, long: 1 }[p.sleeve] || 1;
        const sl = setInSleeve(ctx, {
          armBack, armFront, upperArm: m.upperArm, wrist: m.wrist,
          length: m.armLength * k, fabricKind: 'woven', widthEase: 10,
        });
        pieces.push(sl.pc);
        matches.push({ a: 'sleeve.cap', b: ['front.armhole', 'back.armhole'], tol: 8, label: 'Окат в пройму' });
        checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
      }
      if (p.pockets) {
        const pocket = ctx.rect({ id: 'pocket', name: 'Карман накладной', qty: 2, schematic: false }, 16, 17,
          { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
        pocket.grain(P(5, 2), P(5, 15));
        pieces.push(pocket);
      }
      if (p.belt) {
        const beltLen = m.waist + 70;
        const belt = ctx.rect({ id: 'belt', name: 'Пояс', qty: 1, schematic: true }, beltLen, 4,
          { top: { edge: 'top' }, bottom: { edge: 'top2' }, left: { edge: 'end' }, right: { edge: 'end' } });
        belt.grain(P(beltLen * 0.15, 2), P(beltLen * 0.85, 2));
        pieces.push(belt);
        notes.push(`Пояс готовой длиной ${beltLen} см (обхват талии + 70 см на завязку).`);
      }
      return { pieces, matches, checks, notes };
    },
  },
  {
    id: 'home-apron', name: 'Фартук', category: 'home', audience: ['all'], level: 1,
    summary: 'Фартук с нагрудником, карманом и завязками',
    measures: ['height', 'waist', 'hip'], hem: 2,
    params: [
      { id: 'bib', label: 'Нагрудник', type: 'bool', default: true },
      { id: 'pocket', label: 'Карман', type: 'bool', default: true },
      { id: 'length', label: 'Длина фартука', type: 'number', unit: 'см', min: 45, max: 100, step: 1, default: 80 },
    ],
    info: {
      fabrics: 'Плотный хлопок, лён, джинса, плащёвка.',
      notions: 'Нитки в тон; тесьма или завязки.',
      steps: [
        'Обработайте все срезы швом вподгибку с закрытым срезом или косой бейкой.',
        'Пришейте карман, проложив отделочную строчку по верху.',
        'Пришейте завязки для шеи и пояса.',
        'Отутюжьте готовый фартук.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const wBottom = m.hip * 0.55;
      const wTop = p.bib ? m.waist * 0.34 : wBottom;
      const hTop = p.bib ? 30 : 0;
      const hLow = p.length - hTop;
      // нижняя часть (трапеция)
      const body = ctx.piece({ id: 'body', name: 'Нижняя часть фартука', qty: 1 });
      body.start(P(-wTop / 2, hTop));
      body.line(P(wBottom / 2, p.length), { edge: 'side' });
      body.line(P(wBottom / 2, p.length), { edge: 'side' });
      body.line(P(-wBottom / 2, p.length), { edge: 'bottom' });
      body.line(P(-wTop / 2, hTop), { edge: 'side' });
      body.close({ edge: 'top' });
      body.grain(P(0, hTop + 5), P(0, p.length - 5));
      const pieces = [body];
      if (p.bib) {
        const bib = ctx.rect({ id: 'bib', name: 'Нагрудник', qty: 1, schematic: false }, m.waist * 0.32, hTop,
          { top: { edge: 'top' }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
        bib.grain(P(m.waist * 0.1, 4), P(m.waist * 0.1, hTop - 4));
        pieces.push(bib);
      }
      if (p.pocket) {
        const pk = ctx.rect({ id: 'pocket', name: 'Карман', qty: 1, schematic: false }, wBottom * 0.45, 14,
          { top: { edge: 'top', hem: true }, bottom: { edge: 'bottom' }, left: { edge: 'side' }, right: { edge: 'side' } });
        pk.grain(P(4, 2), P(4, 12));
        pieces.push(pk);
      }
      const tieLen = m.waist + 80;
      const tie = ctx.rect({ id: 'tie', name: 'Пояс-завязка', qty: 1, schematic: true }, tieLen, 4);
      tie.grain(P(tieLen * 0.15, 2), P(tieLen * 0.85, 2));
      pieces.push(tie);
      const neckTie = ctx.rect({ id: 'neck-tie', name: 'Завязка на шею', qty: 2, schematic: true }, 60, 3);
      neckTie.grain(P(9, 1.5), P(51, 1.5));
      pieces.push(neckTie);
      return { pieces, checks: [], notes: [`Готовая ширина внизу ${wBottom.toFixed(0)} см, длина ${p.length} см.`] };
    },
  },
  {
    id: 'home-pajama-pants', name: 'Пижамные брюки', category: 'home', audience: ['women', 'men', 'girls', 'boys'], level: 1,
    summary: 'Свободные брюки на резинке — удобно и быстро',
    measures: ['height', 'waist', 'hip', 'rise', 'thigh', 'knee', 'inseam', 'waistToHip'], hem: 4,
    params: [
      { id: 'length', label: 'Длина по боковому шву', type: 'number', unit: 'см', min: 70, max: 120, step: 1, default: (m) => Math.round(m.waistHeight - 6) },
      { id: 'elasticW', label: 'Ширина резинки', type: 'number', unit: 'см', min: 2, max: 6, step: 0.5, default: 3 },
      { id: 'hemC', label: 'Ширина по низу (обхват)', type: 'number', unit: 'см', min: 26, max: 80, step: 1, default: (m) => Math.round(m.knee + 18) },
    ],
    info: {
      fabrics: 'Хлопок, батист, фланель, мягкий трикотаж, пижамные ткани.',
      notions: 'Резинка шириной по выбору, нитки в тон.',
      steps: [
        'Стачайте шаговые и боковые швы.',
        'Соедините перед и спинку по среднему шву одним швом.',
        'Подогните верх на ширину резинки + 1 см, проложите кулиску, продёрните резинку.',
        'Подогните низ брюк и подшейте.',
      ],
    },
    build(ctx) {
      const { m, p } = ctx;
      const Ch = m.hip + 12;
      const r = trouserLegs(ctx, {
        length: p.length, hipEase: 12, fit: 'loose', kneeC: p.hemC + 6, hemC: p.hemC,
        elasticWaist: true, waistEase: Math.max(1.5, Ch - m.waist - 2), topSA: p.elasticW + 2,
      });
      return {
        pieces: [r.front, r.back],
        matches: r.matches,
        checks: r.checks.filter((c) => !/талии/.test(c.name)),
        notes: [`Резинка: длина ≈ ${(m.waist - 2).toFixed(0)} см, ширина ${p.elasticW} см.`],
      };
    },
  },
];

export default models;
