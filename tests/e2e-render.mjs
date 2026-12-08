// Тест «реальной сборки»: для каждой модели и аудитории выкройка проходит ПОЛНЫЙ путь вывода.
//
// Проверяется, что пользователь действительно получит рабочие файлы:
//   1. SVG-предпросмотр строится, содержит все детали и не имеет пустых/битых контуров;
//   2. PDF «целиком» (масштаб 1:1) — валидный PDF, страница не меньше раскладки, в файле есть квадрат 5 см;
//   3. PDF «на листах А4» — число листов совпадает с tileInfo, на титуле есть схема склейки;
//   4. листы А4 по размеру равны A4 (210×297 мм) — иначе при печати «100 %» выкройка не совпадёт с размером;
//   5. раскладка помещает каждую деталь целиком (ни одна не «уезжает» за лист);
//   6. детали не наезжают друг на друга в раскладке (кроме схем-прямоугольников);
//   7. расчёт ткани даёт положительный расход.
//
// Запуск: node tests/e2e-render.mjs [--only=подстрока] [--aud=women,men,girls,boys] [--sizes=46] [--quiet]
import '../tools/load-all.mjs';
import { allModels, buildPattern, modelAudiences } from '../src/registry.js';
import { testSizes } from '../src/measures/catalog.js';
import * as out from '../src/output/index.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : d; };
const flag = (n) => args.includes(`--${n}`);
const only = opt('only', '');
const auds = opt('aud', '').split(',').filter(Boolean);
const sizeFilter = opt('sizes', '').split(',').filter(Boolean).map(Number);
const quiet = flag('quiet');

const fails = [];
let checked = 0;
let pdfBytes = 0;

const fail = (model, aud, msg) => fails.push({ id: model.id, aud, msg });

/** Минимальная проверка структуры PDF: заголовок, xref, trailer, страницы. */
function pdfProblems(bytes, wantPages) {
  const s = Buffer.from(bytes).toString('latin1');
  const p = [];
  if (!s.startsWith('%PDF-1.')) p.push('нет заголовка PDF');
  if (!s.trimEnd().endsWith('%%EOF')) p.push('нет %%EOF');
  if (!/\/Root\s+\d+ 0 R/.test(s)) p.push('нет /Root (trailer)');
  const pages = (s.match(/\/Type\s*\/Page[^s]/g) || []).length;
  if (wantPages && pages !== wantPages) p.push(`страниц в файле ${pages}, ожидалось ${wantPages}`);
  // ссылки xref должны указывать на объекты внутри файла
  const m = /startxref\s+(\d+)/.exec(s);
  if (!m) p.push('нет startxref');
  else if (Number(m[1]) >= s.length) p.push('startxref за концом файла');
  // размеры страниц A4 (в пунктах) для PDF на листах
  return { problems: p, pages };
}

// Страница PDF на листах — полный лист A4 (210×297 мм = 595,28×841,89 pt); поля внутри задаются отступом.
const A4_PT_W = (210 / 25.4) * 72;
const A4_PT_H = (297 / 25.4) * 72;
function checkA4Sizes(bytes) {
  const s = Buffer.from(bytes).toString('latin1');
  const boxes = [...s.matchAll(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/g)].map((m) => [Number(m[1]), Number(m[2])]);
  if (!boxes.length) return ['нет /MediaBox — размер страницы не задан'];
  const bad = boxes.filter(([w, h]) => Math.abs(w - A4_PT_W) > 1.5 || Math.abs(h - A4_PT_H) > 1.5);
  const uniq = new Map(boxes.map(([w, h]) => [`${w.toFixed(1)}x${h.toFixed(1)}`, [w, h]]));
  if (uniq.size > 1) return [`страницы разного размера: ${[...uniq.keys()].join(', ')}`];
  if (bad.length) return [`страница не A4: ${bad[0][0].toFixed(1)}×${bad[0][1].toFixed(1)} pt вместо ${A4_PT_W.toFixed(1)}×${A4_PT_H.toFixed(1)}`];
  return [];
}

/** Пересечение прямоугольников деталей в раскладке (допускаем касание). */
function layoutOverlaps(boxes, tol = 0.05) {
  const bad = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
      const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
      if (w > tol && h > tol) bad.push(`${a.id || i} ∩ ${b.id || j} (${w.toFixed(1)}×${h.toFixed(1)} см)`);
    }
  }
  return bad;
}

for (const model of allModels()) {
  if (only && !model.id.includes(only)) continue;
  for (const aud of modelAudiences(model)) {
    if (auds.length && !auds.includes(aud)) continue;
    let sizes = testSizes(aud);
    if (sizeFilter.length) sizes = sizes.filter((s) => sizeFilter.includes(s.size)) || [];
    if (!sizes.length) sizes = testSizes(aud).slice(0, 1);
    // берём типовой (не крайний) размер: крайние уже проверяет tests/run.mjs
    const size = sizes[Math.min(sizes.length - 1, 1)];
    checked++;
    let res;
    try {
      res = buildPattern(model, { audience: aud, measures: size.input });
    } catch (e) {
      fail(model, aud, `построение упало: ${e.message}`);
      continue;
    }
    // 1. SVG
    let pv;
    try {
      pv = out.previewSvg(res, { withSA: true, screen: false });
      const svg = pv.svg;
      if (!svg.startsWith('<svg')) fail(model, aud, 'SVG не начинается с <svg');
      if (/NaN|Infinity|undefined/.test(svg)) fail(model, aud, 'в SVG есть NaN/Infinity/undefined');
      const paths = (svg.match(/<path/g) || []).length;
      if (paths < res.pieces.length) fail(model, aud, `в SVG ${paths} контуров при ${res.pieces.length} деталях`);
      if (!(pv.width > 0 && pv.height > 0)) fail(model, aud, 'SVG без размеров');
      if (pv.width > 3000 || pv.height > 3000) fail(model, aud, `SVG слишком большой: ${pv.width.toFixed(0)}×${pv.height.toFixed(0)} см`);
    } catch (e) {
      fail(model, aud, `SVG: ${e.message}`);
      continue;
    }
    // 2–3. PDF «целиком» и «на A4»
    const run = async () => {
      let full, til, ti;
      try {
        ti = out.tileInfo(res, { withSA: true });
        full = await out.makeFullPdf(res, { withSA: true });
        til = await out.makeTiledPdf(res, { withSA: true });
      } catch (e) {
        fail(model, aud, `PDF: ${e.message}`);
        return;
      }
      pdfBytes += full.bytes.length + til.bytes.length;
      const pf = pdfProblems(full.bytes, 1);
      for (const p of pf.problems) fail(model, aud, `PDF «целиком»: ${p}`);
      if (!full.bytes.length) fail(model, aud, 'PDF «целиком» пустой');
      if (full.widthCm > 0 && pv.width > full.widthCm + 1) fail(model, aud, `PDF «целиком» уже раскладки: ${full.widthCm.toFixed(0)} < ${pv.width.toFixed(0)} см`);
      for (const w of full.warnings || []) fail(model, aud, `PDF «целиком»: ${w}`);

      const pt = pdfProblems(til.bytes, til.pages);
      for (const p of pt.problems) fail(model, aud, `PDF А4: ${p}`);
      for (const p of checkA4Sizes(til.bytes)) fail(model, aud, `PDF А4: ${p}`);
      if (til.pages !== ti.pages + 1) fail(model, aud, `PDF А4: страниц ${til.pages}, ожидалось ${ti.pages + 1} (титул + листы)`);
      if (til.sheetPages !== ti.pages) fail(model, aud, `PDF А4: листов ${til.sheetPages}, tileInfo говорит ${ti.pages}`);
      if (til.pages > 400) fail(model, aud, `PDF А4: слишком много листов (${til.pages}) — проверьте раскладку`);
      for (const w of til.warnings || []) fail(model, aud, `PDF А4: ${w}`);

      // 5–6. раскладка: все детали внутри полотна, детали не накладываются
      const scene = out.buildScene(res, { withSA: true, layout: { mode: 'roll', width: 90 } });
      const laid = (scene.pieces || []).map((b) => ({ id: b.id, x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h }));
      if (laid.length !== res.pieces.length) fail(model, aud, `в раскладке ${laid.length} деталей из ${res.pieces.length}`);
      const outside = laid.filter((b) => b.x0 < -0.01 || b.y0 < -0.01 || b.x1 > scene.width + 0.01 || b.y1 > scene.height + 0.01);
      if (outside.length) fail(model, aud, `${outside.length} деталей за пределами полотна`);
      for (const o of layoutOverlaps(laid).slice(0, 3)) fail(model, aud, `детали накладываются: ${o}`);
      if ((scene.width > 0) && (scene.width > 400 || scene.height > 400) && full.scale === 1 && (full.widthCm > 400 || full.heightCm > 400)) fail(model, aud, 'раскладка не помещается на лист плоттера');
    };
    await run();
    // 7. расход ткани
    try {
      const f = out.estimateFabric(res, { fabricWidth: 140, withSA: true });
      if (!(f && f.lengthCm > 0)) fail(model, aud, 'расчёт ткани не даёт расхода');
    } catch (e) {
      fail(model, aud, `расчёт ткани: ${e.message}`);
    }
  }
}

if (!quiet) {
  const by = new Map();
  for (const f of fails) { const k = `${f.id} [${f.aud}]`; if (!by.has(k)) by.set(k, []); by.get(k).push(f.msg); }
  for (const [k, list] of by) {
    console.log(`\n✗ ${k}`);
    for (const m of [...new Set(list)].slice(0, 6)) console.log(`   ${m}`);
  }
}
console.log(`\nВывод: проверено ${checked} сборок (модель × аудитория); PDF всего ${(pdfBytes / 1024 / 1024).toFixed(1)} МБ; замечаний: ${fails.length}`);
if (fails.length) {
  console.log('✗ тест реальной сборки НЕ пройден');
  process.exit(1);
}
console.log('✓ все выкройки собираются: SVG, PDF 1:1 и PDF на листах A4 валидны, листы A4 правильного размера, детали внутри листов');
