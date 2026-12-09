// Автотесты выкроек: для каждой модели × аудитории × типовых размеров × вариантов параметров проверяем:
//  • построение без ошибок; детали замкнуты, без самопересечений, с названием и количеством;
//  • декларированные сопрягаемые швы (matches) совпадают по длине (с учётом посадки);
//  • контрольные числа (checks) укладываются в допуск;
//  • модель читает только объявленные в measures мерки;
//  • контур с припусками (если есть src/output/allowance.js) не самопересекается.
// Запуск: node tests/run.mjs [--only=подстрока_id] [--quick] [--verbose] [--stop]
import '../tools/load-all.mjs';
import { allModels, buildPattern, paramSpecs, modelAudiences, evaluateMatches, evaluateChecks } from '../src/registry.js';
import { testSizes, completeMeasures, MEASURES } from '../src/measures/catalog.js';
import { selfIntersections, pointInPoly, distToSeg } from '../src/core/poly.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n) => (args.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1];
const only = opt('only');
const quick = flag('quick');
const verbose = flag('verbose');
const stopFirst = flag('stop');

const here = path.dirname(fileURLToPath(import.meta.url));
let allowance = null;
const allowancePath = path.join(here, '../src/output/allowance.js');
if (fs.existsSync(allowancePath)) {
  try { allowance = await import(pathToFileURL(allowancePath).href); } catch (e) { console.log('⚠ allowance.js не загрузился:', e.message); }
}

function variants(model, m, aud) {
  const vs = [{ name: 'по умолчанию', params: {} }];
  if (quick) return vs;
  for (const s of paramSpecs(model, m, aud)) {
    if (s.type === 'number') {
      vs.push({ name: `${s.id}=min(${s.min})`, params: { [s.id]: s.min } });
      vs.push({ name: `${s.id}=max(${s.max})`, params: { [s.id]: s.max } });
    } else if (s.type === 'select') {
      for (const o of s.options) if (o.value !== s.default) vs.push({ name: `${s.id}=${o.value}`, params: { [s.id]: o.value } });
    } else if (s.type === 'bool') {
      vs.push({ name: `${s.id}=${!s.default}`, params: { [s.id]: !s.default } });
    }
  }
  return vs;
}

const fails = [];
let builds = 0;
const fail = (model, aud, size, variant, msg) => {
  fails.push({ id: model.id, where: `${aud}/${size}/${variant}`, msg });
  if (stopFirst) { report(); process.exit(1); }
};

function checkModel(model) {
  const declared = new Set(model.measures || []);
  let ok = true;
  for (const aud of modelAudiences(model)) {
    let sizes = testSizes(aud);
    if (quick) sizes = sizes.slice(1, 2);
    for (const sz of sizes) {
      const { m } = completeMeasures(aud, sz.input);
      for (const v of variants(model, m, aud)) {
        builds++;
        let res;
        try {
          res = buildPattern(model, { audience: aud, measures: sz.input, params: v.params });
        } catch (e) {
          fail(model, aud, sz.name, v.name, `исключение: ${e.stack?.split('\n').slice(0, 3).join(' | ')}`);
          ok = false;
          continue;
        }
        const here = (msg) => { fail(model, aud, sz.name, v.name, msg); ok = false; };
        if (!res.pieces.length) here('нет деталей');
        const ids = new Set();
        for (const pc of res.pieces) {
          if (ids.has(pc.id)) here(`повтор id детали «${pc.id}»`);
          ids.add(pc.id);
          if (!pc.name) here(`деталь ${pc.id} без названия`);
          if (!pc.cuts.length || pc.cuts.some((c) => !(c.qty >= 1))) here(`деталь ${pc.id}: некорректное количество`);
          for (const e of pc.validate()) here(`деталь «${pc.name}» (${pc.id}): ${e}`);
          // надсечка рукава должна лежать на контуре (или внутри детали) — иначе на превью
          // появляется «висящая» красная метка (ошибка этапа V3)
          if (pc.notches?.length && /рукав/i.test(pc.name)) {
            const out = pc.outline();
            const onOutline = (q) => {
              let d = Infinity;
              for (let i = 0; i < out.length; i++) d = Math.min(d, distToSeg(q, out[i], out[(i + 1) % out.length]));
              return d <= 0.05;
            };
            for (const nt of pc.notches) {
              if (!pointInPoly(nt.p, out) && !onOutline(nt.p)) here(`деталь «${pc.name}» (${pc.id}): надсечка вне контура (${nt.p.x.toFixed(1)}; ${nt.p.y.toFixed(1)})`);
            }
          }
          if (allowance?.cutOutline) {
            try {
              const r = allowance.cutOutline(pc, { enabled: true });
              const si = selfIntersections(r.cut, true);
              if (si.length) here(`деталь «${pc.name}»: припуск самопересекается (${si.length}) около (${si[0].p.x.toFixed(1)}; ${si[0].p.y.toFixed(1)})`);
            } catch (e) { here(`деталь «${pc.name}»: ошибка построения припусков: ${e.message}`); }
          }
        }
        try {
          for (const r of evaluateMatches(res.pieces, res.matches)) {
            if (!r.ok) here(`шов «${r.label}»: ${r.la.toFixed(1)} ↔ ${r.lb.toFixed(1)} см (ожидалось ${r.want.toFixed(1)} ± ${r.tol})`);
          }
        } catch (e) { here(`matches: ${e.message}`); }
        for (const c of evaluateChecks(res.checks)) {
          if (!c.ok) here(`проверка «${c.name}»: получено ${c.got.toFixed(1)}, ожидалось ${c.want.toFixed(1)} ± ${c.tol ?? 0.5}`);
        }
        const undeclared = res.usedMeasures.filter((k) => !declared.has(k));
        if (undeclared.length) here(`читает не объявленные в measures мерки: ${undeclared.join(', ')}`);
        for (const k of declared) if (!MEASURES[k]) here(`measures содержит неизвестную мерку «${k}»`);
      }
    }
  }
  return ok;
}

function report() {
  const byModel = new Map();
  for (const f of fails) {
    if (!byModel.has(f.id)) byModel.set(f.id, []);
    byModel.get(f.id).push(f);
  }
  for (const [id, list] of byModel) {
    console.log(`\n✗ ${id}: ${list.length} замечаний`);
    const uniq = new Map();
    for (const f of list) { const k = f.msg.replace(/\d+(\.\d+)?/g, '#'); if (!uniq.has(k)) uniq.set(k, f); }
    for (const f of [...uniq.values()].slice(0, verbose ? 50 : 6)) console.log(`   [${f.where}] ${f.msg}`);
  }
  console.log(`\nПостроений: ${builds}; моделей: ${allModels().length}; с замечаниями: ${byModel.size}`);
}

const models = allModels().filter((m) => !only || m.id.includes(only));
const idSeen = new Set();
let okModels = 0;
for (const model of models) {
  if (idSeen.has(model.id)) { console.log(`✗ повтор id модели ${model.id}`); fails.push({ id: model.id, where: '-', msg: 'повтор id модели' }); }
  idSeen.add(model.id);
  for (const k of ['name', 'category', 'audience', 'build']) if (!model[k]) fails.push({ id: model.id, where: '-', msg: `нет поля ${k}` });
  const ok = checkModel(model);
  if (ok) okModels++;
  if (verbose) console.log(`${ok ? '✓' : '✗'} ${model.id}`);
}
report();
console.log(`Моделей без замечаний: ${okModels} из ${models.length}`);
process.exit(fails.length ? 1 : 0);
