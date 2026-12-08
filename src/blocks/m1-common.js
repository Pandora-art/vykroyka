// Общие мелочи для моделей группы M1: список мерок, варианты параметров, сборка рукава,
// копия спинки из подкладочной ткани и проверки.

import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase } from './ease.js';
import { m1SetInSleeve, m1DropSleeve } from './m1-sleeve.js';

export { FIT_OPTIONS, FABRIC_OPTIONS, chestEase };

export const M1_MEASURES = ['height', 'bust', 'waist', 'hip', 'neck', 'shoulder', 'backWidth', 'chestWidth', 'backLength', 'armLength', 'upperArm', 'wrist'];

export const fabricKind = (p) => (p.fabric === 'knit' ? 'knit' : p.fabric === 'stretch' ? 'stretch' : 'woven');

/** Параметр «Длина от плеча» по умолчанию от длины спины. */
export const lengthParam = (min, max, add, help) => ({
  id: 'length', label: 'Длина от плеча', type: 'number', unit: 'см', min, max, step: 1,
  default: (m) => Math.round(m.backLength + add), help: help || 'Измеряется от высшей точки плеча у горловины вниз.',
});

export const fitParam = (def = 'semi', options = FIT_OPTIONS, help) => ({ id: 'fit', label: 'Посадка', type: 'select', options, default: def, help });
export const fabricParam = (def = 'woven') => ({ id: 'fabric', label: 'Ткань', type: 'select', options: FABRIC_OPTIONS, default: def });

export const r1 = (x) => Math.round(x * 10) / 10;
export const r0 = (x) => Math.round(x);

/** Имена деталей спинки в зависимости от кокетки. */
export const backId = (block) => (block.yoke ? 'yoke' : 'back');
export const backBottomId = (block) => (block.yoke ? 'back-lower' : 'back');

/** Все детали, входящие в основу верха. */
export const bodyPieces = (block) => {
  const list = [block.front];
  if (block.frontSide) list.push(block.frontSide);
  if (block.yoke) list.push(block.yoke, block.lower);
  else list.push(block.back);
  return list;
};

/** Ссылки на пройму: полочка (+бочок) и спинка (+кокетка, если она доходит до проймы). */
export const armholeRefs = (block) => {
  const refs = ['front.armhole'];
  if (block.frontSide) refs.push('front-side.armhole');
  refs.push(`${backId(block)}.armhole`);
  if (block.yoke) refs.push('back-lower.armhole');
  return refs;
};

/** Sleeve cap ↔ armhole: окат длиннее проймы на посадку. */
export function sleeveMatch(refs, sleeveId, ease, label = 'Пройма ↔ окат рукава') {
  return { a: refs, b: `${sleeveId}.cap`, ease, tol: 0.9, label };
}

/** Втачной рукав: добавляет деталь, пару срезов и проверку длины оката. */
export function addSetInSleeve(ctx, block, out, o = {}) {
  const { m } = ctx;
  const sl = m1SetInSleeve(ctx, {
    armBack: block.m.armBack, armFront: block.m.armFront,
    upperArm: m.upperArm, wrist: m.wrist,
    length: o.length, fabricKind: o.fabricKind || 'woven',
    widthEase: o.widthEase, hemWidth: o.hemWidth, capEase: o.capEase,
    elbowDart: o.elbowDart, vent: o.vent, ventLength: o.ventLength, elbowFull: o.elbowFull,
    id: o.id, name: o.name,
  });
  out.pieces.push(sl.pc);
  const ease = sl.targetCap - (block.m.armBack + block.m.armFront);
  out.matches.push(sleeveMatch(o.armRefs || armholeRefs(block), sl.pc.id, ease));
  out.checks.push({ name: 'Длина оката = проймы + посадка', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
  return sl;
}

/** Рукав со спущенным плечом (трикотаж). */
export function addDropSleeve(ctx, block, out, o = {}) {
  const { m } = ctx;
  const armLen = block.m.armBack + block.m.armFront;
  const sl = m1DropSleeve(ctx, {
    armLen, upperArm: m.upperArm, wrist: m.wrist, length: o.length, hemWidth: o.hemWidth,
    bicepEase: o.bicepEase, capEase: o.capEase ?? 0, id: o.id, name: o.name,
  });
  out.pieces.push(sl.pc);
  out.matches.push({ a: o.armRefs || armholeRefs(block), b: `${sl.pc.id}.cap`, ease: -(o.capEase ?? 0), tol: 0.9, label: 'Пройма ↔ окат рукава со спущенным плечом' });
  out.checks.push({ name: 'Длина оката = проймы', got: sl.capLen, want: sl.targetCap, tol: Math.max(0.8, sl.targetCap * 0.02) });
  return sl;
}

/**
 * Спинка из подкладочной ткани (жилет, пиджак, пальто): копия детали с тем же контуром,
 * но со своим id — её срезы тоже объявляются в парах.
 */
export function addBackLining(block, out, o = {}) {
  const src = block.yoke ? block.lower : block.back;
  const id = o.id || 'back-lining';
  const mc = src.clone({
    id,
    name: o.name || 'Спинка — подкладка',
    note: o.note || 'Кроить из подкладочной ткани; по низу — припуск на подгиб',
  });
  mc.cuts = [{ qty: src.cuts[0].fold ? 1 : 2, fold: src.cuts[0].fold, mirror: !src.cuts[0].fold, material: 'lining' }];
  mc.edges = mc.edges.map((e) => (e.id === 'hem' ? { ...e, kind: 'hem', sa: mc.hemSA, hem: true } : e));
  out.pieces.push(mc);
  return mc;
}
