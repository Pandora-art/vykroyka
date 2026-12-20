// Реестр моделей и сборка выкройки по меркам.
//
// Модель — объект:
// {
//   id: 'skirt-straight',                 // латиница, уникален
//   name: 'Юбка прямая',
//   category: 'skirts',                   // см. CATEGORIES
//   audience: ['women'],                  // women | men | girls | boys | 'all'
//   summary: 'Классическая юбка с вытачками и молнией',
//   level: 1,                             // сложность шитья 1..3
//   measures: ['waist', 'hip', ...],      // какие мерки читает build (из каталога measures/catalog.js)
//   hem: 3,                               // припуск на подгиб по умолчанию, см (необязательно)
//   params: [ ...описания параметров... ],
//   info: { fabrics: '…', notions: '…', steps: ['…', …] },
//   build(ctx) → { pieces: Piece[], matches?: [...], checks?: [...], notes?: string[] }
// }
//
// Параметры (params):
//   { id, label, type: 'number', unit: 'см', min, max, step, default, help }
//   { id, label, type: 'select', options: [{ value, label }], default }
//   { id, label, type: 'bool', default }
// default/min/max могут быть функциями (m, aud, p) → значение (m — мерки; p — уже вычисленные параметры выше по списку).

import { Piece } from './core/piece.js';
import { MEASURES, BASE_IDS, completeMeasures, AUDIENCES } from './measures/catalog.js';

// Разделы каталога: одежда (с выбором «для кого»), медицинская одежда, аксессуары, игрушки, животные.
// У аксессуаров и игрушек — свои подкатегории, они не зависят от пола.
export const SECTIONS = [
  { id: 'clothing', name: 'Одежда', short: 'Одежда' },
  { id: 'medical', name: 'Медицинская одежда', short: 'Медицинская' },
  { id: 'accessories', name: 'Аксессуары', short: 'Аксессуары' },
  { id: 'interior', name: 'Мебель и интерьер', short: 'Интерьер' },
  { id: 'toys', name: 'Игрушки', short: 'Игрушки' },
  { id: 'leather', name: 'Кожа', short: 'Кожа' },
  { id: 'pets', name: 'Для животных', short: 'Животные' },
];

export const CATEGORIES = [
  { id: 'skirts', name: 'Юбки', section: 'clothing' },
  { id: 'trousers', name: 'Брюки и шорты', section: 'clothing' },
  { id: 'dresses', name: 'Платья и сарафаны', section: 'clothing' },
  { id: 'tops', name: 'Блузки и топы', section: 'clothing' },
  { id: 'knit', name: 'Футболки и трикотаж', section: 'clothing' },
  { id: 'shirts', name: 'Рубашки', section: 'clothing' },
  { id: 'outerwear', name: 'Жакеты, жилеты, пальто', section: 'clothing' },
  { id: 'home', name: 'Домашняя одежда', section: 'clothing' },
  { id: 'underwear', name: 'Нижнее бельё', section: 'clothing' },
  { id: 'medical-dresses', name: 'Платья и халаты', section: 'medical' },
  { id: 'bags', name: 'Сумки и чехлы', section: 'accessories' },
  { id: 'headwear', name: 'Шапки и шарфы', section: 'accessories' },
  { id: 'belts', name: 'Пояса и баски', section: 'accessories' },
  { id: 'small', name: 'Мелочи и косметички', section: 'accessories' },
  { id: 'toolbelts', name: 'Пояса для инструмента', section: 'accessories' },
  { id: 'pillows', name: 'Подушки и наволочки', section: 'interior' },
  { id: 'covers', name: 'Чехлы на мебель', section: 'interior' },
  { id: 'curtains', name: 'Шторы и полушторы', section: 'interior' },
  { id: 'radiator', name: 'Чехлы на батарею', section: 'interior' },
  { id: 'storage', name: 'Кофры и хранение', section: 'interior' },
  { id: 'lamps', name: 'Абажуры и торшеры', section: 'interior' },
  { id: 'patchwork', name: 'Пэчворк', section: 'interior' },
  { id: 'leather-small', name: 'Чехлы и держатели из кожи', section: 'leather' },
  { id: 'leather-wallets', name: 'Кошельки и кардхолдеры', section: 'leather' },
  { id: 'leather-bags', name: 'Сумки из кожи', section: 'leather' },
  { id: 'leather-jewelry', name: 'Брелоки и украшения', section: 'leather' },
  { id: 'toys', name: 'Игрушки из фетра', section: 'toys' },
  { id: 'pets', name: 'Для животных', section: 'pets' },
];

export const categorySection = (categoryId) => CATEGORIES.find((c) => c.id === categoryId)?.section || 'clothing';

/** Раздел модели — по её категории. */
export const sectionOf = (model) => categorySection(model.category);

let ALL = [];

/** Регистрация моделей (вызывается из all-models.js для приложения и из tools/load-all.mjs для тестов). */
export function registerModels(list) {
  ALL = list;
}

export const allModels = () => ALL;

export function getModel(id) {
  const m = ALL.find((x) => x.id === id);
  if (!m) throw new Error(`Нет модели «${id}»`);
  return m;
}

export const modelAudiences = (model) => (model.audience === 'all' || (model.audience || []).includes('all') ? Object.keys(AUDIENCES) : model.audience);

/** Список моделей для выбранной аудитории (и, при желании, категории / строки поиска). */
/**
 * Список моделей с фильтрами.
 * section — 'clothing' | 'accessories' | 'toys' | 'pets'. Для аксессуаров и игрушек фильтр «для кого» не применяется
 * (они универсальные), для одежды — применяется.
 */
export function listModels({ audience, category, query, section } = {}) {
  const q = (query || '').trim().toLowerCase();
  return ALL.filter((m) => {
    const sec = sectionOf(m);
    if (section && sec !== section) return false;
    // фильтр по полу применяем только внутри одежды
    if (audience && sec === 'clothing' && !modelAudiences(m).includes(audience)) return false;
    if (category && m.category !== category) return false;
    if (q && !`${m.name} ${m.summary || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

const val = (x, ...args) => (typeof x === 'function' ? x(...args) : x);
const clampN = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

/** Описание параметров модели с вычисленными по меркам умолчаниями и границами — для формы в интерфейсе. */
export function paramSpecs(model, m, aud) {
  const p = {};
  const specs = [];
  for (const d of model.params || []) {
    const spec = { ...d };
    if (d.type === 'number') {
      spec.min = val(d.min, m, aud, p);
      spec.max = val(d.max, m, aud, p);
      spec.default = Math.round(val(d.default, m, aud, p) * 10) / 10;
      spec.step = d.step ?? 1;
    } else {
      spec.default = val(d.default, m, aud, p);
    }
    spec.options = d.options;
    p[d.id] = spec.default;
    specs.push(spec);
  }
  return specs;
}

/** Подставляет умолчания, ограничивает значения допустимыми диапазонами. */
export function resolveParams(model, m, aud, user = {}, warnings = []) {
  const p = {};
  for (const d of model.params || []) {
    let v = user[d.id];
    const empty = v === undefined || v === null || v === '' || (typeof v === 'number' && !Number.isFinite(v));
    if (d.type === 'number') {
      const def = val(d.default, m, aud, p);
      let n = empty ? def : Number(String(v).replace(',', '.'));
      if (!Number.isFinite(n)) n = def;
      const lo = val(d.min, m, aud, p);
      const hi = val(d.max, m, aud, p);
      const c = clampN(n, lo ?? -Infinity, hi ?? Infinity);
      if (c !== n) warnings.push(`«${d.label}»: значение ${n} вне допустимых пределов, взято ${c}`);
      p[d.id] = c;
    } else if (d.type === 'select') {
      const opts = d.options.map((o) => o.value);
      const def = val(d.default, m, aud, p);
      p[d.id] = empty || !opts.includes(v) ? def : v;
    } else if (d.type === 'bool') {
      p[d.id] = empty ? !!val(d.default, m, aud, p) : v === true || v === 'true' || v === 1;
    } else {
      throw new Error(`Модель ${model.id}: неизвестный тип параметра «${d.type}»`);
    }
  }
  return p;
}

// Если модели не нужна часть основных мерок (например, юбке — обхват груди), подставим правдоподобные значения.
function fillMissingBase(aud, input, model) {
  const need = new Set(model.measures || []);
  const m = { ...input };
  const has = (k) => Number.isFinite(parseFloat(m[k])) && parseFloat(m[k]) > 0;
  const n = (k) => parseFloat(m[k]);
  const man = aud === 'men' || aud === 'boys';
  for (const k of BASE_IDS) {
    if (has(k)) continue;
    if (need.has(k)) throw new Error(`Не задана мерка «${MEASURES[k].label}»`);
  }
  if (!has('height')) m.height = man ? 176 : 164;
  if (!has('hip') && has('waist')) m.hip = n('waist') + (man ? 18 : 26);
  if (!has('hip') && has('bust')) m.hip = n('bust') + (man ? 4 : 8);
  if (!has('waist') && has('hip')) m.waist = n('hip') - (man ? 18 : 26);
  if (!has('waist') && has('bust')) m.waist = n('bust') - (man ? 14 : 18);
  if (!has('bust') && has('hip')) m.bust = n('hip') - (man ? 4 : 8);
  if (!has('bust') && has('waist')) m.bust = n('waist') + (man ? 14 : 18);
  return m;
}

function trackReads(m) {
  const reads = new Set();
  const proxy = new Proxy(m, {
    get(t, k) {
      if (typeof k === 'string' && Object.prototype.hasOwnProperty.call(t, k)) reads.add(k);
      return t[k];
    },
  });
  return { proxy, reads };
}

/**
 * Строит выкройку.
 * @param {string} modelId
 * @param {object} o { audience, measures: {height,bust,waist,hip,...}, params: {...}, sa: 1, hem: undefined }
 * @returns {{ model, aud, m, auto, p, sa, hem, pieces, matches, checks, notes, warnings, usedMeasures }}
 */
export function buildPattern(modelId, o = {}) {
  const model = typeof modelId === 'string' ? getModel(modelId) : modelId;
  const aud = o.audience || modelAudiences(model)[0];
  if (!modelAudiences(model).includes(aud)) throw new Error(`Модель «${model.name}» не предназначена для категории «${aud}»`);
  const warnings = [];
  const filled = fillMissingBase(aud, o.measures || {}, model);
  const { m, auto } = completeMeasures(aud, filled);
  const p = resolveParams(model, m, aud, o.params, warnings);
  const sa = o.sa ?? 1;
  const hem = o.hem ?? model.hem ?? 3;
  const { proxy, reads } = trackReads(m);
  const ctx = {
    m: proxy,
    auto,
    p,
    aud,
    sa,
    hem,
    model,
    piece: (po) => new Piece({ sa, hemSA: hem, ...po }),
    rect: (po, w, h, edges, x0, y0) => Piece.rect({ sa, hemSA: hem, ...po }, w, h, edges, x0, y0),
  };
  const res = model.build(ctx) || {};
  const pieces = res.pieces || [];
  return {
    model,
    aud,
    m,
    auto,
    p,
    sa,
    hem,
    pieces,
    matches: res.matches || [],
    checks: res.checks || [],
    notes: res.notes || [],
    warnings,
    usedMeasures: [...reads],
  };
}

/** Длина «ссылки на ребро»: 'front.side' или массив ссылок (суммируется). */
export function refLength(pieces, ref) {
  const refs = Array.isArray(ref) ? ref : [ref];
  let total = 0;
  for (const r of refs) {
    const [pid, eid] = r.split('.');
    const pc = pieces.find((x) => x.id === pid);
    if (!pc) throw new Error(`нет детали «${pid}»`);
    total += pc.edgeLen(eid);
  }
  return total;
}

/** Проверка пар сопрягаемых швов. Возвращает массив результатов { label, ok, la, lb, want, got, tol }. */
export function evaluateMatches(pieces, matches) {
  return (matches || []).map((mt) => {
    const la = refLength(pieces, mt.a) * (mt.mulA ?? 1);
    const lb = refLength(pieces, mt.b) * (mt.mulB ?? 1);
    const tol = mt.tol ?? 0.5;
    let ok, want;
    if (mt.ratio !== undefined) {
      want = la * mt.ratio;
      ok = Math.abs(lb - want) <= tol + 0.02 * want;
    } else {
      want = la + (mt.ease ?? 0);
      ok = Math.abs(lb - want) <= tol;
    }
    return { label: mt.label || `${mt.a} ↔ ${mt.b}`, ok, la, lb, want, got: lb, tol };
  });
}

/** Проверка контрольных чисел (checks: [{ name, got, want, tol }]). */
export function evaluateChecks(checks) {
  return (checks || []).map((c) => ({ ...c, ok: Math.abs(c.got - c.want) <= (c.tol ?? 0.5) }));
}
