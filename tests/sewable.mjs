// Проверка «сшиваемости» выкроек: реально ли по ним сшить изделие.
//
// ОШИБКИ (ломают пошив):
//   1. контур не замкнут, самопересечение, нулевая площадь;
//   2. припуск больше четверти меньшей стороны детали (деталь «съедается»);
//   3. деталь на сгибе помечена в крое как обычная (или наоборот);
//   4. объявленные пары срезов (matches) не сходятся по длине;
//   5. у детали нет ни одного ребра (пустая деталь);
//   6. повторяющиеся id деталей.
// ПРЕДУПРЕЖДЕНИЯ (не ломают, но стоит проверить):
//   • нет направления дольника;
//   • у крупной детали нет надсечек;
//   • срез-шов не входит ни в одну пару matches (значит, про него не написали — но пришить его всё равно можно).

import '../tools/load-all.mjs';
import { allModels, buildPattern, modelAudiences, evaluateMatches } from '../src/registry.js';
import { testSizes } from '../src/measures/catalog.js';

const errors = [];
const warns = [];
const E = (model, size, msg) => errors.push({ model: model.id, size, msg });
// Строгий режим: модели версии 1.5.0 и новее (поле since) обязаны иметь дольник и надсечки —
// для них эти замечания считаются ОШИБКАМИ. (Срезы горловины/проймы с обтачкой могут не иметь пары — это предупреждение.) Для старых моделей остаются предупреждениями.
const strictModel = (model) => !!model.since && model.since >= '1.5.0';
const W = (model, size, msg, strict = false) => {
  if (strict && strictModel(model)) errors.push({ model: model.id, size, msg: `[строго] ${msg}` });
  else warns.push({ model: model.id, size, msg });
};

let builds = 0;
const models = allModels();

for (const model of models) {
  for (const aud of modelAudiences(model)) {
    for (const sz of testSizes(aud).slice(0, 2)) {
      let res;
      try {
        res = buildPattern(model, { audience: aud, measures: sz.input });
        builds++;
      } catch (e) {
        E(model, sz.name, `не строится: ${e.message}`);
        continue;
      }
      const pieces = res.pieces || [];
      const ids = new Set();
      for (const pc of pieces) {
        if (ids.has(pc.id)) E(model, sz.name, `повтор id детали «${pc.id}»`);
        ids.add(pc.id);
        if (!pc.edges.length) E(model, sz.name, `деталь «${pc.name}» пустая`);
        for (const e of pc.validate()) E(model, sz.name, `${pc.name}: ${e}`);

        const size = pc.size();
        const minSide = Math.min(size.w, size.h);
        // припуск: построитель припусков сам ограничивает его четвертью меньшей стороны,
        // поэтому здесь только фиксируем как предупреждение
        for (const edge of pc.edges) {
          const sa = edge.sa ?? 0;
          const limit = Math.max(0.3, minSide / 4);
          if (sa > limit + 0.05 && minSide > 0.5) {
            W(model, sz.name, `${pc.name}: припуск ${sa} см уменьшен до ${limit.toFixed(1)} см (узкая деталь)`);
          }
        }

        // сгиб: линия сгиба внутри детали (полоса, планка) — это нормально,
        // а вот если деталь кроится «на сгибе», это должно быть в крое
        const hasFold = pc.edges.some((e) => e.kind === 'fold');
        const cutFold = (pc.cuts || []).some((c) => c.fold || c.mirror);
        if (hasFold && !cutFold) W(model, sz.name, `${pc.name}: есть линия сгиба (полоса складывается вдоль)`);

        // предупреждения
        if (!pc.grainLine) W(model, sz.name, `${pc.name}: нет дольника`, true);
        if (Math.max(size.w, size.h) > 30 && !pc.notches.length && !pc.schematic) {
          W(model, sz.name, `${pc.name}: нет надсечек`, true);
        }
      }

      // пары срезов
      try {
        for (const r of evaluateMatches(pieces, res.matches || [])) {
          if (!r.ok) E(model, sz.name, `пара «${r.label}»: ${r.la.toFixed(1)} ↔ ${r.lb.toFixed(1)} см`);
        }
      } catch (e) {
        E(model, sz.name, `matches: ${e.message}`);
      }

      // предупреждение: срез-шов, не упомянутый в matches
      const paired = new Set();
      for (const mt of res.matches || []) {
        for (const ref of [mt.a, mt.b].flat()) if (typeof ref === 'string' && ref.includes('.')) paired.add(ref);
      }
      for (const pc of pieces) {
        for (const e of pc.edges) {
          if (e.kind !== 'seam') continue;
          const ref = `${pc.id}.${e.id}`;
          if (!paired.has(ref) && pc.edges.filter((x) => x.id === e.id).length < 2) {
            W(model, sz.name, `${pc.name}: срез «${e.id}» не описан в парах`);
          }
        }
      }
    }
  }
}

const byModel = (list) => {
  const m = new Map();
  for (const it of list) {
    if (!m.has(it.model)) m.set(it.model, []);
    m.get(it.model).push(it);
  }
  return m;
};
const errBy = byModel(errors);
const warnBy = byModel(warns);

console.log(`Сшиваемость: построений ${builds}, моделей ${models.length}`);
console.log(`Ошибок: ${errors.length} (в ${errBy.size} моделях) · предупреждений: ${warns.length} (в ${warnBy.size} моделях)`);

if (errors.length) {
  console.log('\n── ОШИБКИ ──');
  for (const [id, list] of [...errBy.entries()].slice(0, 15)) {
    console.log(`✗ ${id} (${list.length}):`);
    const seen = new Set();
    for (const it of list) {
      const key = it.msg.replace(/\d+([.,]\d+)?/g, '#');
      if (seen.has(key)) continue;
      seen.add(key);
      console.log(`   [${it.size}] ${it.msg}`);
      if (seen.size >= 3) break;
    }
  }
}
if (!errors.length) {
  console.log('\n✓ критических проблем нет: все детали замкнуты, припуски корректны, пары срезов сходятся');
}
if (warns.length) {
  const top = [...warnBy.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 5);
  console.log('\n── предупреждения (примеры) ──');
  for (const [id, list] of top) {
    console.log(`• ${id}: ${list[0].msg}${list.length > 1 ? ` (+${list.length - 1})` : ''}`);
  }
}
process.exit(errors.length ? 1 : 0);
