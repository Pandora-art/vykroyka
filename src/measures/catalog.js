// Каталог мерок: названия, подсказки «как измерять», допустимые границы и формулы
// «авто» — чем заменить мерку, если человек её не ввёл (по росту и обхватам груди/талии/бёдер).
//
// Все значения — в сантиметрах. Обхваты — полные (не половинки!), ширины — полные.
// Ключевые мерки (base) вводятся всегда: рост, обхват груди, талии, бёдер.

export const AUDIENCES = {
  women: { id: 'women', name: 'Женская', short: 'Женщина' },
  men: { id: 'men', name: 'Мужская', short: 'Мужчина' },
  girls: { id: 'girls', name: 'Для девочки', short: 'Девочка' },
  boys: { id: 'boys', name: 'Для мальчика', short: 'Мальчик' },
};

export const GROUPS = {
  base: 'Основные мерки',
  upper: 'Верхняя часть тела',
  lower: 'Нижняя часть тела',
  other: 'Прочие мерки',
};

// auto: (m, aud) => число. m — уже известные мерки (рост, ОГ, ОТ, ОБ и т.д.), aud — 'women' | 'men' | 'girls' | 'boys'
// Формулы подобраны по типовым фигурам (ГОСТ 31396-2009, ЕМКО СЭВ) и намеренно простые.
const isMan = (aud) => aud === 'men' || aud === 'boys';
const isKid = (aud) => aud === 'girls' || aud === 'boys';

export const MEASURES = {
  // ───── основные ─────
  height: {
    group: 'base', code: 'Р', label: 'Рост',
    help: 'Встаньте прямо у стены без обуви, пятки вместе. Измерьте расстояние от пола до макушки.',
    min: 80, max: 215,
  },
  bust: {
    group: 'base', code: 'ОГ', label: 'Обхват груди',
    help: 'Лента проходит горизонтально по самым выступающим точкам груди и по лопаткам. Лента не должна давить.',
    min: 48, max: 160,
  },
  waist: {
    group: 'base', code: 'ОТ', label: 'Обхват талии',
    help: 'По самой узкой части туловища (чуть выше пупка), горизонтально. Живот не втягивайте.',
    min: 40, max: 150,
  },
  hip: {
    group: 'base', code: 'ОБ', label: 'Обхват бёдер',
    help: 'Горизонтально по самым выступающим точкам ягодиц (обычно на 18–22 см ниже талии), ноги вместе.',
    min: 50, max: 170,
  },

  // ───── верхняя часть ─────
  neck: {
    group: 'upper', code: 'ОШ', label: 'Обхват шеи',
    help: 'По основанию шеи: сзади через выступающий шейный позвонок, спереди — по яремной впадине. Лента свободна на палец.',
    min: 24, max: 56,
    auto: (m, aud) => (isMan(aud) ? 0.215 * m.bust + 18.5 : 23 + 0.14 * m.bust),
  },
  shoulder: {
    group: 'upper', code: 'Дпл', label: 'Длина плеча',
    help: 'От основания шеи до плечевой точки (края плеча — там, где плечо переходит в руку).',
    min: 8, max: 20,
    auto: (m, aud) => (isMan(aud) ? 14.3 + 0.03 * (m.bust - 100) : 11.8 + 0.035 * (m.bust - 80)),
  },
  backWidth: {
    group: 'upper', code: 'Шс', label: 'Ширина спины',
    help: 'По спине между задними складками подмышек, на уровне 10 см ниже основания шеи. Руки опущены.',
    min: 22, max: 56,
    auto: (m, aud) => (isMan(aud) ? 0.39 * m.bust : 12 + 0.255 * m.bust),
  },
  chestWidth: {
    group: 'upper', code: 'Шг', label: 'Ширина груди',
    help: 'По груди между передними складками подмышек, на уровне 8–10 см ниже ямки между ключицами.',
    min: 20, max: 56,
    auto: (m, aud) => (isMan(aud) ? 0.36 * m.bust : 8 + 0.27 * m.bust),
  },
  bustSpan: {
    group: 'upper', code: 'Цг', label: 'Расстояние между центрами груди',
    help: 'Между самыми выступающими точками груди по прямой.',
    min: 8, max: 32,
    auto: (m, aud) => (isMan(aud) ? 0.19 * m.bust : 3 + 0.168 * m.bust),
  },
  bustHeight: {
    group: 'upper', code: 'Вг', label: 'Высота груди',
    help: 'От основания шеи (у плеча) до самой выступающей точки груди.',
    min: 14, max: 40,
    auto: (m, aud) => (m.frontLength !== undefined ? m.frontLength : 0) - (18.5 + 0.04 * (m.bust - 92)),
  },
  underbust: {
    group: 'upper', code: 'ОПГ', label: 'Обхват под грудью',
    help: 'Горизонтально под грудью, там, где проходит нижний край бюстгальтера.',
    min: 40, max: 140,
    auto: (m) => 0.86 * m.bust,
  },
  backLength: {
    group: 'upper', code: 'ДТС', label: 'Длина спины до талии',
    help: 'От выступающего шейного позвонка вниз по позвоночнику до линии талии (повяжите шнурок на талии).',
    min: 25, max: 56,
    auto: (m, aud) => (isMan(aud) ? 0.26 * m.height + 0.03 * (m.bust - 100) : m.height / 4 + 0.5 + 0.03 * (m.bust - 92)),
  },
  frontLength: {
    group: 'upper', code: 'ДТП', label: 'Длина переда до талии',
    help: 'От основания шеи у плеча через самую выступающую точку груди вниз до линии талии.',
    min: 25, max: 60,
    auto: (m, aud) => (isMan(aud) ? m.backLength + 0.5 : m.backLength + 2.2 + 0.07 * (m.bust - 92)),
  },
  armLength: {
    group: 'upper', code: 'Др', label: 'Длина руки',
    help: 'От плечевой точки через слегка согнутый локоть до косточки запястья.',
    min: 30, max: 80,
    auto: (m, aud) => (isMan(aud) ? 0.368 * m.height : 0.355 * m.height),
  },
  upperArm: {
    group: 'upper', code: 'Оп', label: 'Обхват плеча',
    help: 'В самом широком месте руки, на 10–12 см ниже подмышки. Рука расслаблена.',
    min: 14, max: 52,
    auto: (m, aud) => (isMan(aud) ? 0.325 * m.bust : 17.5 + 0.12 * m.bust),
  },
  wrist: {
    group: 'upper', code: 'Озап', label: 'Обхват запястья',
    help: 'По косточке запястья.',
    min: 11, max: 25,
    auto: (m, aud) => (isMan(aud) ? 0.17 * m.bust : 14.5 + 0.02 * m.bust),
  },

  // ───── нижняя часть ─────
  waistToHip: {
    group: 'lower', code: 'ТБ', label: 'Расстояние от талии до бёдер',
    help: 'По боку от линии талии до самой выступающей части бёдер (обычно 18–22 см).',
    min: 8, max: 30,
    auto: (m, aud) => (isMan(aud) ? 0.115 * m.height : m.height / 8),
  },
  rise: {
    group: 'lower', code: 'Сид', label: 'Высота сидения (посадка)',
    help: 'Сядьте на жёсткий стул. Измерьте по боку от линии талии до поверхности стула.',
    min: 14, max: 40,
    auto: (m, aud) => (isMan(aud) ? 0.155 * m.height + 0.03 * (m.hip - 100) : 0.16 * m.height + 0.04 * (m.hip - 100)),
  },
  waistHeight: {
    group: 'lower', code: 'ВТ', label: 'Высота талии над полом',
    help: 'По боку от линии талии до пола (без обуви).',
    min: 45, max: 135,
    auto: (m, aud) => (isMan(aud) ? 0.605 * m.height : 0.62 * m.height),
  },
  inseam: {
    group: 'lower', code: 'Дш', label: 'Длина ноги по внутреннему шву',
    help: 'От паха по внутренней стороне ноги до пола (без обуви).',
    min: 30, max: 100,
    auto: (m, aud) => (isMan(aud) ? 0.455 * m.height : 0.45 * m.height),
  },
  thigh: {
    group: 'lower', code: 'Обд', label: 'Обхват бедра',
    help: 'В самой широкой части бедра, сразу под ягодичной складкой.',
    min: 30, max: 100,
    auto: (m) => 0.585 * m.hip,
  },
  knee: {
    group: 'lower', code: 'Ок', label: 'Обхват колена',
    help: 'По центру коленной чашечки, нога слегка согнута.',
    min: 25, max: 60,
    auto: (m) => 0.385 * m.hip,
  },
  ankle: {
    group: 'lower', code: 'Ощ', label: 'Обхват щиколотки',
    help: 'В самом узком месте над косточкой.',
    min: 16, max: 38,
    auto: (m) => 0.225 * m.hip,
  },

  // ───── прочие ─────
  head: {
    group: 'other', code: 'Огл', label: 'Обхват головы',
    help: 'По лбу над бровями, над ушами и по самой выступающей части затылка.',
    min: 44, max: 66,
    auto: (m, aud) => (aud === 'men' ? 58 : aud === 'women' ? 56 : aud === 'girls' ? 52 : 53),
  },
  palm: {
    group: 'other', code: 'Окл', label: 'Обхват ладони',
    help: 'По ладони вокруг костяшек пальцев, без большого пальца.',
    min: 11, max: 30,
    auto: (m, aud) => (aud === 'men' ? 22 : aud === 'women' ? 19.5 : 16),
  },
  palmLength: {
    group: 'other', code: 'Дкл', label: 'Длина ладони',
    help: 'От линии запястья до кончика среднего пальца.',
    min: 9, max: 24,
    auto: (m, aud) => (aud === 'men' ? 19.5 : aud === 'women' ? 17.5 : 14),
  },
};

// Порядок вычисления (зависимости: bustHeight нужна frontLength, frontLength — backLength)
const ORDER = [
  'neck', 'shoulder', 'backWidth', 'chestWidth', 'bustSpan', 'underbust', 'backLength', 'frontLength', 'bustHeight',
  'armLength', 'upperArm', 'wrist', 'waistToHip', 'rise', 'waistHeight', 'inseam', 'thigh', 'knee', 'ankle',
  'head', 'palm', 'palmLength',
];

export const MEASURE_IDS = Object.keys(MEASURES);
export const BASE_IDS = MEASURE_IDS.filter((k) => MEASURES[k].group === 'base');

/**
 * Дополняет введённые мерки недостающими «автоматическими».
 * @param {string} aud women|men|girls|boys
 * @param {object} input введённые мерки (минимум height, bust, waist, hip); пустые/NaN игнорируются
 * @returns {{ m: object, auto: object }}  m — все мерки числами; auto[id]=true, если значение вычислено автоматически
 */
export function completeMeasures(aud, input) {
  const m = {};
  const auto = {};
  for (const [k, v] of Object.entries(input || {})) {
    const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v;
    if (Number.isFinite(n) && n > 0) m[k] = n;
  }
  for (const k of BASE_IDS) {
    if (m[k] === undefined) throw new Error(`Не задана основная мерка: ${MEASURES[k].label}`);
  }
  for (const k of ORDER) {
    if (m[k] === undefined) {
      // frontLength нужен для bustHeight: порядок ORDER это гарантирует
      m[k] = round1(MEASURES[k].auto(m, aud));
      auto[k] = true;
    }
  }
  return { m, auto };
}

const round1 = (x) => Math.round(x * 10) / 10;

/** Проверка введённых мерок: массив предупреждений для показа человеку (не мешает построению). */
export function checkMeasures(aud, m) {
  const warns = [];
  const lbl = (k) => MEASURES[k].label;
  for (const [k, v] of Object.entries(m)) {
    const d = MEASURES[k];
    if (!d) continue;
    if (v < d.min || v > d.max) warns.push(`«${lbl(k)}»: значение ${v} см выглядит необычно (обычно от ${d.min} до ${d.max} см)`);
  }
  if (m.waist !== undefined && m.bust !== undefined && m.waist > m.bust + 25) warns.push('Талия намного больше груди — проверьте мерки.');
  if (m.hip !== undefined && m.waist !== undefined && m.hip < m.waist - 5 && !isMan(aud)) warns.push('Бёдра меньше талии — проверьте мерки.');
  return warns;
}

// ───── Типовые размеры (российская сетка, размер = ОГ/2) ─────
// ОГ / ОТ / ОБ — полные обхваты, см. Рост по умолчанию — типовой для размера.
export const SIZES = {
  women: [
    { size: 38, bust: 76, waist: 58, hip: 84, height: 164 },
    { size: 40, bust: 80, waist: 62, hip: 88, height: 164 },
    { size: 42, bust: 84, waist: 66, hip: 92, height: 164 },
    { size: 44, bust: 88, waist: 70, hip: 96, height: 164 },
    { size: 46, bust: 92, waist: 74, hip: 100, height: 164 },
    { size: 48, bust: 96, waist: 78, hip: 104, height: 164 },
    { size: 50, bust: 100, waist: 82, hip: 108, height: 168 },
    { size: 52, bust: 104, waist: 86, hip: 112, height: 168 },
    { size: 54, bust: 108, waist: 90, hip: 116, height: 168 },
    { size: 56, bust: 112, waist: 94, hip: 120, height: 170 },
    { size: 58, bust: 116, waist: 98, hip: 124, height: 170 },
    { size: 60, bust: 120, waist: 102, hip: 128, height: 170 },
    { size: 62, bust: 124, waist: 106, hip: 132, height: 170 },
    { size: 64, bust: 128, waist: 110, hip: 136, height: 170 },
    { size: 66, bust: 132, waist: 114, hip: 140, height: 170 },
  ],
  men: [
    { size: 44, bust: 88, waist: 74, hip: 92, height: 170 },
    { size: 46, bust: 92, waist: 78, hip: 96, height: 176 },
    { size: 48, bust: 96, waist: 82, hip: 100, height: 176 },
    { size: 50, bust: 100, waist: 86, hip: 104, height: 176 },
    { size: 52, bust: 104, waist: 90, hip: 108, height: 182 },
    { size: 54, bust: 108, waist: 94, hip: 112, height: 182 },
    { size: 56, bust: 112, waist: 98, hip: 116, height: 182 },
    { size: 58, bust: 116, waist: 102, hip: 120, height: 182 },
    { size: 60, bust: 120, waist: 106, hip: 124, height: 182 },
    { size: 62, bust: 124, waist: 110, hip: 128, height: 182 },
  ],
  // детские: по росту (грудь, талия, бёдра — типовые для роста)
  girls: [
    { size: 92, bust: 52, waist: 50, hip: 54, height: 92 },
    { size: 98, bust: 54, waist: 51, hip: 56, height: 98 },
    { size: 104, bust: 56, waist: 52, hip: 58, height: 104 },
    { size: 110, bust: 58, waist: 53, hip: 61, height: 110 },
    { size: 116, bust: 60, waist: 54, hip: 64, height: 116 },
    { size: 122, bust: 63, waist: 55, hip: 67, height: 122 },
    { size: 128, bust: 66, waist: 57, hip: 70, height: 128 },
    { size: 134, bust: 69, waist: 59, hip: 74, height: 134 },
    { size: 140, bust: 72, waist: 61, hip: 78, height: 140 },
    { size: 146, bust: 76, waist: 63, hip: 82, height: 146 },
    { size: 152, bust: 80, waist: 65, hip: 86, height: 152 },
    { size: 158, bust: 84, waist: 67, hip: 90, height: 158 },
  ],
  boys: [
    { size: 92, bust: 54, waist: 52, hip: 55, height: 92 },
    { size: 98, bust: 56, waist: 53, hip: 57, height: 98 },
    { size: 104, bust: 58, waist: 54, hip: 59, height: 104 },
    { size: 110, bust: 60, waist: 55, hip: 62, height: 110 },
    { size: 116, bust: 62, waist: 56, hip: 64, height: 116 },
    { size: 122, bust: 64, waist: 57, hip: 67, height: 122 },
    { size: 128, bust: 66, waist: 58, hip: 69, height: 128 },
    { size: 134, bust: 69, waist: 60, hip: 72, height: 134 },
    { size: 140, bust: 72, waist: 62, hip: 75, height: 140 },
    { size: 146, bust: 75, waist: 64, hip: 78, height: 146 },
    { size: 152, bust: 78, waist: 66, hip: 82, height: 152 },
    { size: 158, bust: 82, waist: 68, hip: 86, height: 158 },
    { size: 164, bust: 86, waist: 70, hip: 90, height: 164 },
    { size: 170, bust: 90, waist: 72, hip: 94, height: 170 },
  ],
};

/** Типовые мерки для размера (для кнопки «подставить размер по таблице»). */
export function sizePreset(aud, size) {
  const row = (SIZES[aud] || []).find((r) => r.size === size);
  return row ? { height: row.height, bust: row.bust, waist: row.waist, hip: row.hip } : null;
}

/** Набор типовых мерок для автотестов: [{ name, aud, input }] — разные размеры и пропорции. */
export function testSizes(aud) {
  const pick = (sizes) => (SIZES[aud] || []).filter((r) => sizes.includes(r.size));
  const sel = aud === 'women' ? pick([40, 46, 52, 58]) : aud === 'men' ? pick([46, 52, 58]) : aud === 'girls' ? pick([98, 128, 152]) : pick([98, 128, 164]);
  return sel.map((r) => ({ name: `${aud}-${r.size}`, aud, input: { height: r.height, bust: r.bust, waist: r.waist, hip: r.hip } }));
}
