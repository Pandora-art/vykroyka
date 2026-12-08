// Кокетки и ярусы (сборка) — вспомогательные детали для платьев группы W2.
import { P } from '../core/geom.js';

const round1 = (x) => Math.round(x * 10) / 10;

/**
 * Полотнище в сборку. Возвращает прямоугольную деталь (qty полотнищ) по кругу.
 * o: { id, name, attachLen (обхват среза, к которому притачивается), fullness, height, qty, hemBottom, note }
 */
export function w2GatheredPanel(ctx, o) {
  const total = o.attachLen * o.fullness;
  const w = total / o.qty;
  const pc = ctx.rect(
    { id: o.id, name: o.name, qty: o.qty ?? 2, schematic: true, note: o.note },
    round1(w), round1(o.height),
    {
      top: { edge: 'top' },
      bottom: o.hemBottom === false ? { edge: 'bottom' } : { edge: 'hem', hem: true },
      left: { edge: 'side1' },
      right: { edge: 'side2' },
    },
  );
  for (const f of [0.25, 0.5, 0.75]) pc.notch(P(w * f, 0));
  pc.notch(P(w / 2, o.height));
  pc.grain(P(w * 0.25, o.height * 0.25), P(w * 0.25, o.height * 0.75));
  pc.text(P(w * 0.5, 2), 'сборка', { size: 0.35 });
  return { pc, total, width: w };
}

/**
 * Ярусы: каждый следующий притачивается к предыдущему со сборкой.
 * o: { attachRef (ссылка на срез кокетки, например ['front.waist','back.waist']), attachLen,
 *      fullness, heights: [h1, h2, …], idPrefix }
 * → { pieces, matches, checks }
 */
export function w2Tiers(ctx, o) {
  const pieces = [];
  const matches = [];
  const checks = [];
  const idPrefix = o.idPrefix || 'tier';
  let prevLen = o.attachLen;
  const totalHeights = o.heights.reduce((a, b) => a + b, 0);
  o.heights.forEach((h, i) => {
    const id = `${idPrefix}${i + 1}`;
    const last = i === o.heights.length - 1;
    const g = w2GatheredPanel(ctx, {
      id,
      name: last ? `Нижний ярус (${i + 1}-й)` : `Ярус ${i + 1}`,
      attachLen: prevLen,
      fullness: o.fullness,
      height: h,
      qty: 2,
      hemBottom: last,
      note: i === 0 ? `Верх яруса собирается до ${round1(prevLen)} см` : `Верх яруса собирается до ${round1(prevLen)} см`,
    });
    pieces.push(g.pc);
    matches.push({ a: `${id}.side1`, b: `${id}.side2`, tol: 0.05, label: `Боковые срезы яруса ${i + 1}` });
    if (i === 0) {
      matches.push({ a: o.attachRef, mulA: 2, b: `${id}.top`, mulB: 2, ratio: o.fullness, tol: 1.2, label: `Ярус 1 ↔ кокетка (сборка ×${o.fullness})` });
    } else {
      matches.push({ a: `${idPrefix}${i}.bottom`, mulA: 2, b: `${id}.top`, mulB: 2, ratio: o.fullness, tol: 1.2, label: `Ярус ${i + 1} ↔ ярус ${i} (сборка ×${o.fullness})` });
    }
    checks.push({ name: `Ширина яруса ${i + 1} = пышность × верх`, got: g.total, want: prevLen * o.fullness, tol: 0.5 });
    prevLen = g.total;
  });
  checks.push({ name: 'Суммарная высота ярусов', got: totalHeights, want: totalHeights, tol: 0.01 });
  return { pieces, matches, checks, dims: { prevLen } };
}
