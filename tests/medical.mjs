// Проверка раздела «Медицинская одежда» (1.7.0).
//   node tests/medical.mjs
//
// Шесть моделей по присланным фото, у каждой:
//   • отдельный раздел каталога и своя фотография;
//   • галочка «Баска функциональная» (по умолчанию выключена);
//   • при включении добавляется съёмная баска на завязке: полотнище, пояс, две завязки и два
//     накладных кармана; срезы и контрольные числа сходятся на всех типовых размерах;
//   • отдельная иллюстрация баски без модели подключена к опции.

import '../tools/load-all.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS, CATEGORIES, getModel, paramSpecs, buildPattern, evaluateMatches, evaluateChecks } from '../src/registry.js';
import { SIZES, completeMeasures } from '../src/measures/catalog.js';
import { PHOTO_GALLERY, PHOTO_OPTIONS } from '../src/ui/photos.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PHOTOS = path.join(ROOT, 'assets', 'photos');
const MED_IDS = [
  'med-dress-classic',
  'med-dress-belted',
  'med-dress-wrap',
  'med-dress-trim',
  'med-dress-long',
  'med-dress-wrap-collar',
];
const PEPLUM_IDS = ['peplum-panel', 'peplum-pocket', 'peplum-band', 'peplum-tie'];
const MAX_PHOTO = 80 * 1024;

const fails = [];
let checks = 0;
const ok = (cond, msg) => {
  checks++;
  if (!cond) fails.push(msg);
};
const webpOk = (file) => {
  if (!fs.existsSync(file)) return false;
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(12);
  fs.readSync(fd, head, 0, 12, 0);
  fs.closeSync(fd);
  return head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP';
};

ok(SECTIONS.some((s) => s.id === 'medical' && /Медицинская одежда/.test(s.name)), 'нет отдельного раздела «Медицинская одежда»');
ok(CATEGORIES.some((c) => c.id === 'medical-dresses' && c.section === 'medical'), 'нет категории «Платья и халаты» в медицинском разделе');

const photoKeys = new Set();
const row = SIZES.women.find((r) => r.size === 46);
let peplumAdded = 0;

for (const id of MED_IDS) {
  const model = getModel(id);
  ok(model.category === 'medical-dresses', `${id}: неверная категория`);
  ok(Array.isArray(model.audience) && model.audience.includes('women'), `${id}: модель должна быть женской`);
  ok((model.optionPhotos || []).includes('functionalPeplum'), `${id}: не подключено фото опции functionalPeplum`);

  // Галочка «Баска функциональная»: есть, булева, по умолчанию выключена.
  const { m } = completeMeasures('women', row);
  const specs = paramSpecs(model, m, 'women');
  const ps = specs.find((s) => s.id === 'functionalPeplum');
  ok(!!ps, `${id}: нет параметра functionalPeplum`);
  if (ps) {
    ok(ps.type === 'bool', `${id}: functionalPeplum должен быть галочкой`);
    ok(ps.label === 'Баска функциональная', `${id}: подпись «${ps.label}» вместо «Баска функциональная»`);
    ok(ps.default === false, `${id}: баска должна быть выключена по умолчанию`);
    ok(String(ps.help || '').length > 20, `${id}: нет пояснения к баске`);
  }

  // Пуговицы медицинской планки должны лежать на детали, а не за её контуром.
  if (id === 'med-dress-classic' || id === 'med-dress-belted') {
    const shirt = buildPattern(model, { audience: 'women', measures: row, params: {} });
    const placket = shirt.pieces.find((p) => p.id === 'placket');
    ok(!!placket, `${id}: нет детали планки застёжки`);
    if (placket) {
      ok(placket.dots.length === 7, `${id}: ожидалось 7 отметок пуговиц, получено ${placket.dots.length}`);
      const bounds = placket.bbox();
      for (const d of placket.dots) {
        ok(
          d.p.x >= bounds.minX && d.p.x <= bounds.maxX && d.p.y >= bounds.minY && d.p.y <= bounds.maxY,
          `${id}: отметка пуговицы (${d.p.x.toFixed(1)}, ${d.p.y.toFixed(1)}) лежит за контуром планки ${bounds.w.toFixed(1)}×${bounds.h.toFixed(1)} см`,
        );
      }
    }
  }

  // Выкройка без баски и с баской на всех типовых размерах.
  for (const sz of SIZES.women.filter((r) => [40, 46, 52, 58].includes(r.size))) {
    const measures = { height: sz.height, bust: sz.bust, waist: sz.waist, hip: sz.hip };
    const off = buildPattern(model, { audience: 'women', measures, params: { functionalPeplum: false } });
    const on = buildPattern(model, { audience: 'women', measures, params: { functionalPeplum: true } });
    const offIds = new Set(off.pieces.map((p) => p.id));
    const onIds = new Set(on.pieces.map((p) => p.id));
    for (const pid of PEPLUM_IDS) {
      ok(!offIds.has(pid), `${id}, ${sz.size}: при выключенной баске появилась деталь ${pid}`);
      ok(onIds.has(pid), `${id}, ${sz.size}: при включённой баске нет детали ${pid}`);
    }
    ok(!off.pieces.some((p) => /^Баска функциональная/.test(p.name)), `${id}, ${sz.size}: баска есть в выкройке без галочки`);
    ok(on.pieces.filter((p) => /^Баска функциональная/.test(p.name)).length === 4, `${id}, ${sz.size}: у баски должно быть 4 вида деталей`);
    const pocket = on.pieces.find((p) => p.id === 'peplum-pocket');
    const tie = on.pieces.find((p) => p.id === 'peplum-tie');
    const panel = on.pieces.find((p) => p.id === 'peplum-panel');
    ok(pocket && pocket.cuts.length === 1 && pocket.cuts[0].qty === 2, `${id}, ${sz.size}: у баски должно быть 2 накладных кармана`);
    ok(tie && tie.cuts.length === 1 && tie.cuts[0].qty === 2, `${id}, ${sz.size}: у баски должно быть 2 завязки`);
    ok(panel && panel.cuts.some((c) => c.fold), `${id}, ${sz.size}: полотнище баски должно кроиться на сгибе`);
    ok(on.pieces.length === off.pieces.length + 4, `${id}, ${sz.size}: баска должна добавлять ровно 4 вида деталей`);
    const peplumMatches = on.matches.filter((x) => /баск|завязк|пояса/i.test(String(x.label || '')));
    ok(peplumMatches.some((x) => /Верх баски ↔ пояс/.test(x.label)), `${id}, ${sz.size}: нет проверки соединения полотнища с поясом`);
    ok(peplumMatches.some((x) => /Концы пояса ↔ завязки/.test(x.label)), `${id}, ${sz.size}: нет проверки соединения пояса с завязками`);
    ok(on.matches.length > off.matches.length, `${id}, ${sz.size}: у баски нет проверяемых соединений`);
    ok(evaluateMatches(on.pieces, on.matches).every((x) => x.ok), `${id}, ${sz.size}: не сходятся швы в варианте с баской`);
    ok(evaluateChecks(on.checks).every((x) => x.ok), `${id}, ${sz.size}: не прошли контрольные числа в варианте с баской`);
    ok(
      on.pieces.filter((p) => /^Баска функциональная/.test(p.name)).every((p) => p.grainLine && (p.notches.length > 0 || p.schematic)),
      `${id}, ${sz.size}: у деталей баски нет дольника/надсечек`,
    );
    if (onIds.size === on.pieces.length) peplumAdded++;
  }

  // Фото пользователя: одно на модель, WebP ≤ 80 КБ, «точное совпадение», подпись есть.
  const gal = PHOTO_GALLERY[id] || [];
  ok(gal.length === 1, `${id}: ожидалось одно пользовательское фото`);
  for (const p of gal) {
    const file = path.join(PHOTOS, `${p.image}.webp`);
    ok(!photoKeys.has(p.image), `${id}: ключ фото ${p.image} повторяется`);
    photoKeys.add(p.image);
    ok(fs.existsSync(file), `${id}: нет файла photos/${p.image}.webp`);
    if (fs.existsSync(file)) ok(fs.statSync(file).size <= MAX_PHOTO, `${id}: фото ${p.image}.webp больше 80 КБ`);
    ok(webpOk(file), `${id}: фото ${p.image}.webp не WebP`);
    ok(p.match === 'exact', `${id}: фото должно быть помечено exact`);
    ok(String(p.title || '').length > 10, `${id}: у фото нет названия`);
    ok(String(p.credit || '').length > 0, `${id}: у фото нет подписи-атрибуции`);
  }
}

ok(MED_IDS.length === 6 && peplumAdded > 0, 'новые модели не проверены');
ok(photoKeys.size === MED_IDS.length, 'у каждой медицинской модели должно быть своё фото');

// Отдельное фото баски без модели привязано к галочке и лежит отдельным WebP.
const opt = PHOTO_OPTIONS.functionalPeplum;
ok(!!opt, 'в PHOTO_OPTIONS нет functionalPeplum');
if (opt) {
  ok(opt.param === 'functionalPeplum' && opt.value === true, 'фото баски должно показываться при functionalPeplum=true');
  const file = path.join(PHOTOS, `${opt.photo.image}.webp`);
  ok(fs.existsSync(file), 'нет отдельного фото баски med_peplum_functional.webp');
  if (fs.existsSync(file)) ok(fs.statSync(file).size <= MAX_PHOTO, 'фото баски больше 80 КБ');
  ok(webpOk(file), 'фото баски не WebP');
  ok(opt.photo.match === 'option', 'у фото баски должен быть match=option');
  ok(String(opt.photo.matchNote || '').includes('Иллюстрация'), 'фото баски должно быть честно подписано как иллюстрация');
  ok(/без модели/i.test(opt.photo.title), 'в названии фото баски должно быть указано «без модели»');
  ok(String(opt.photo.credit || '').length > 0, 'у фото баски нет подписи-атрибуции');
  ok(!photoKeys.has(opt.photo.image), 'фото баски не должно совпадать с фото модели');
}

if (fails.length) {
  console.log(`✗ медицинская одежда: ${fails.length} замечаний из ${checks} проверок`);
  for (const f of fails.slice(0, 50)) console.log('  • ' + f);
  process.exit(1);
}
console.log(`✓ медицинская одежда: 6 моделей, ${checks} проверок; фото — 6 пользовательских + отдельная иллюстрация баски; выкройки с баской и без неё сходятся`);
