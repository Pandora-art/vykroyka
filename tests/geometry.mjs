// Геометрия правок этапа V2: воротники, косые карманы, кейп на ткань 140 см, втачной рукав кафтана.
// Запуск: node tests/geometry.mjs
//  • контуры правленых моделей замкнуты и без самопересечений на размерах 40/46/54/66 (жен.) и 46/52/58 (муж.);
//  • нижний срез воротника равен горловине ±0,5 см (по matches модели);
//  • подзор кармана замкнут, его вход совпадает с вырезом в контуре переда;
//  • самая широкая деталь кейпа не шире ткани (140 см) при любом размере и крайних параметрах;
//  • у кафтана втачной рукав: окат = пройма + посадка, контур рукава корректен.
import '../tools/load-all.mjs';
import { buildPattern, getModel, evaluateMatches } from '../src/registry.js';
import { SIZES } from '../src/measures/catalog.js';
import { selfIntersections } from '../src/core/poly.js';
import { polyLength } from '../src/core/poly.js';

const fails = [];
let checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) fails.push(msg); };
const r1 = (x) => Math.round(x * 10) / 10;

function measuresFor(aud, size) {
  const row = (SIZES[aud] || []).find((r) => r.size === size);
  if (!row) throw new Error(`нет размера ${aud}-${size}`);
  return { height: row.height, bust: row.bust, waist: row.waist, hip: row.hip };
}

function build(id, aud, size, params = {}) {
  return buildPattern(getModel(id), { audience: aud, measures: measuresFor(aud, size), params });
}

function checkContours(res, where) {
  ok(res.pieces.length > 0, `${where}: нет деталей`);
  const ids = new Set();
  for (const pc of res.pieces) {
    ok(!ids.has(pc.id), `${where}: повтор id «${pc.id}»`);
    ids.add(pc.id);
    ok(pc.closed, `${where}: «${pc.name}» (${pc.id}) не замкнут`);
    const errs = pc.validate();
    ok(errs.length === 0, `${where}: «${pc.name}» (${pc.id}): ${errs.join('; ')}`);
    const out = pc.outline();
    ok(out.length >= 3 && !selfIntersections(out, true).length, `${where}: «${pc.name}» самопересечение`);
  }
}

function collarCheck(res, where) {
  const mt = (res.matches || []).find((m) => /оротник/i.test(m.label || '') && /neckline/i.test(String(m.b)));
  ok(!!mt, `${where}: нет сверки воротника с горловиной в matches`);
  if (!mt) return;
  const ev = evaluateMatches(res.pieces, [mt])[0];
  ok(Math.abs(ev.lb - ev.want) <= 0.5, `${where}: воротник ${r1(ev.lb)} ↔ горловина ${r1(ev.want)} — больше 0,5 см`);
  const col = res.pieces.find((p) => p.hasEdge && p.hasEdge('neckline'));
  ok(!!col, `${where}: у воротника нет ребра neckline`);
}

// ───── воротники: пиджак, пальто, рабочая куртка ─────
for (const [id, aud] of [['mens-blazer', 'men'], ['mens-coat', 'men'], ['mens-chore-jacket', 'men']]) {
  for (const size of [46, 52, 58]) {
    const res = build(id, aud, size);
    const where = `${id}/${aud}-${size}`;
    checkContours(res, where);
    collarCheck(res, where);
    const col = res.pieces.find((p) => p.hasEdge && p.hasEdge('neckline'));
    ok(col && col.guides.some((g) => /перегиб/i.test(g.label || '')), `${where}: у воротника нет линии перегиба стойки`);
  }
}

// ───── воротник поло (мужской и платье) ─────
for (const [id, aud] of [['mens-polo', 'men'], ['dress-polo', 'women']]) {
  for (const size of aud === 'men' ? [46, 52, 58] : [40, 46, 54, 66]) {
    const res = build(id, aud, size);
    const where = `${id}/${aud}-${size}`;
    checkContours(res, where);
    collarCheck(res, where);
    const col = res.pieces.find((p) => p.hasEdge && p.hasEdge('neckline'));
    ok(col && col.guides.some((g) => /перегиб/i.test(g.label || '')), `${where}: у воротника поло нет линии перегиба`);
  }
}

// ───── косые карманы в контуре переда + подзор ─────
for (const id of ['mens-jeans', 'mens-chinos', 'mens-cargo-pants', 'mens-cargo-shorts']) {
  for (const size of [46, 52, 58]) {
    const res = build(id, 'men', size);
    const where = `${id}/men-${size}`;
    checkContours(res, where);
    const front = res.pieces.find((p) => p.id === 'front');
    ok(front && front.hasEdge('pocket'), `${where}: в контуре переда нет выреза входа в карман`);
    const stay = res.pieces.find((p) => p.id === 'pocket-stay');
    ok(!!stay, `${where}: нет подзора кармана`);
    if (front && stay) {
      ok(Math.abs(front.edgeLen('pocket') - stay.edgeLen('open')) <= 0.3, `${where}: вход в карман ${r1(front.edgeLen('pocket'))} ≠ подзор ${r1(stay.edgeLen('open'))}`);
    }
    const bag = res.pieces.find((p) => p.id === 'pocket-bag');
    ok(!!bag, `${where}: нет мешковины кармана`);
  }
}

// ───── кейп: раскладка на ткань 140 см ─────
{
  const FAB = 140;
  for (const size of [40, 46, 54, 66]) {
    for (const params of [{ length: 45, angle: 200 }, { length: 72, angle: 270 }, { length: 120, angle: 200 }, { length: 120, angle: 330 }]) {
      const res = build('outer-cape', 'women', size, { ...params, fabricWidth: FAB });
      const where = `outer-cape/women-${size}/${JSON.stringify(params)}`;
      checkContours(res, where);
      const cape = res.pieces.find((p) => p.id === 'cape');
      ok(!!cape, `${where}: нет детали накидки`);
      if (!cape) continue;
      const w = cape.size().w;
      const fold = cape.cuts[0].fold;
      const need = fold ? 2 * (w + 2) : w + 2;
      ok(w + 2 <= FAB, `${where}: деталь ${r1(w)} см шире ткани ${FAB} см`);
      ok(need <= FAB + 1e-6, `${where}: для раскладки нужно ${r1(need)} см, а ткань ${FAB} см (fold=${fold})`);
      ok(fold ? cape.cuts[0].qty === 1 : cape.cuts[0].qty === 2, `${where}: неверное число деталей при раскладке (fold=${fold})`);
    }
  }
}

// ───── кафтан: вариант втачного рукава ─────
for (const size of [40, 46, 54, 66]) {
  for (const sleeveType of ['wing', 'setin']) {
    const res = build('dress-kaftan', 'women', size, { sleeveType });
    const where = `dress-kaftan/women-${size}/${sleeveType}`;
    checkContours(res, where);
    const sleeve = res.pieces.find((p) => p.id === 'sleeve');
    ok(!!sleeve, `${where}: нет рукава`);
    const mt = (res.matches || []).find((m) => sleeveType === 'setin' ? /окат/i.test(m.label || '') : /Рукав ↔ пройма/i.test(m.label || ''));
    ok(!!mt, `${where}: нет сверки рукава с проймой`);
    if (mt) {
      const ev = evaluateMatches(res.pieces, [mt])[0];
      ok(Math.abs(ev.lb - ev.want) <= 1.2, `${where}: рукав ${r1(ev.lb)} ↔ пройма ${r1(ev.want)} — расхождение больше 1,2 см`);
    }
  }
}

if (fails.length) {
  console.log(`✗ геометрия: ${fails.length} замечаний из ${checks} проверок`);
  for (const f of fails.slice(0, 40)) console.log('  • ' + f);
  if (fails.length > 40) console.log(`  … ещё ${fails.length - 40}`);
  process.exit(1);
}
console.log(`✓ геометрия в порядке: ${checks} проверок (воротники, карманы, кейп, кафтан)`);
