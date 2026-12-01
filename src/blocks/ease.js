// Общие прибавки на свободу (см) — чтобы все модели сидели по фигуре единообразно.
// Все значения относятся к ПОЛНОМУ обхвату (не к половинке!).
//
// Использование:
//   import { FIT_OPTIONS, FABRIC_OPTIONS, chestEase, waistEase, hipEase } from '../blocks/ease.js';
//   params: [{ id: 'fit', label: 'Посадка', type: 'select', options: FIT_OPTIONS, default: 'semi' }, ...]
//   const ease = chestEase('top', p.fit, p.fabric);

export const FIT_OPTIONS = [
  { value: 'fitted', label: 'Облегающая' },
  { value: 'semi', label: 'Полуприлегающая' },
  { value: 'loose', label: 'Свободная' },
];

export const FABRIC_OPTIONS = [
  { value: 'woven', label: 'Тканая (не тянется)' },
  { value: 'stretch', label: 'Тканая с эластаном' },
  { value: 'knit', label: 'Трикотаж (тянется)' },
];

// Прибавка по груди для тканых материалов: вид изделия × посадка
const CHEST = {
  top: { fitted: 6, semi: 10, loose: 16 }, // блузка, платье, топ
  shirt: { fitted: 8, semi: 12, loose: 18 }, // рубашка
  jacket: { fitted: 10, semi: 14, loose: 20 }, // жакет, пиджак, куртка
  coat: { fitted: 14, semi: 18, loose: 24 }, // пальто, плащ
  vest: { fitted: 6, semi: 10, loose: 14 }, // жилет
  tee: { fitted: 8, semi: 12, loose: 18 }, // футболка из тканого материала (редко); для трикотажа см. ниже
  sweat: { fitted: 12, semi: 18, loose: 26 }, // свитшот, худи
};

// Для трикотажа (растяжимость ≥ 30 %) прибавка сильно меньше или даже отрицательная
const CHEST_KNIT = {
  top: { fitted: -6, semi: 0, loose: 10 },
  shirt: { fitted: -2, semi: 4, loose: 12 },
  jacket: { fitted: 0, semi: 8, loose: 16 },
  coat: { fitted: 4, semi: 12, loose: 20 },
  vest: { fitted: -4, semi: 2, loose: 10 },
  tee: { fitted: -6, semi: 2, loose: 12 },
  sweat: { fitted: 6, semi: 14, loose: 22 },
};

/** Прибавка по линии груди (см, к полному обхвату). kind: top|shirt|jacket|coat|vest|tee|sweat. */
export function chestEase(kind, fit = 'semi', fabric = 'woven') {
  const t = fabric === 'knit' ? CHEST_KNIT : CHEST;
  const base = (t[kind] || t.top)[fit] ?? 10;
  return fabric === 'stretch' ? base - 3 : base;
}

/** Прибавка по талии (см, к полному обхвату) для приталенных изделий (платья, блузки, жакеты). */
export function waistEase(fit = 'semi', fabric = 'woven') {
  const t = { fitted: 3, semi: 6, loose: 12 }[fit] ?? 6;
  if (fabric === 'knit') return Math.max(0, t - 6); // по трикотажу отрицательную прибавку по талии не берём
  if (fabric === 'stretch') return t - 2;
  return t;
}

/** Прибавка по линии бёдер для изделий, облегающих бёдра. kind: skirt|trousers|dress. */
export function hipEase(kind = 'skirt', fit = 'semi', fabric = 'woven') {
  const t = {
    skirt: { fitted: 2, semi: 4, loose: 8 },
    trousers: { fitted: 3, semi: 7, loose: 12 },
    dress: { fitted: 4, semi: 6, loose: 12 },
  }[kind] || { fitted: 3, semi: 6, loose: 10 };
  const base = t[fit] ?? 4;
  if (fabric === 'knit') return Math.max(-8, base - 8);
  if (fabric === 'stretch') return base - 2;
  return base;
}

/** Прибавка по талии для юбок/брюк (см, к обхвату талии): на комфорт, чтобы пояс не давил. */
export const BELT_EASE = 1.5;
