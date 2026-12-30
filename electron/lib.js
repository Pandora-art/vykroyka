'use strict';
// Чистые функции оболочки «Выкройки»: не зависят от Electron (поэтому их можно проверять обычным node).
// Подключается из main.js.
const path = require('node:path');

const APP_NAME = 'КройКрафт';
const APP_TITLE = 'КройКрафт — выкройки по вашим меркам';
const MAX_SAVE_BYTES = 1024 * 1024 * 1024; // 1 ГБ — с большим запасом (PDF обычно до 50 МБ)

// ───────────────────────── Имена и расширения файлов ─────────────────────────
const MIME_EXT = {
  'application/pdf': 'pdf',
  'image/svg+xml': 'svg',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'application/json': 'json',
  'text/plain': 'txt',
  'text/html': 'html',
  'text/csv': 'csv',
  'application/zip': 'zip',
};
const FILTER_NAMES = {
  pdf: 'Документ PDF',
  svg: 'Рисунок SVG',
  png: 'Изображение PNG',
  jpg: 'Изображение JPEG',
  json: 'Файл данных JSON',
  txt: 'Текстовый файл',
  html: 'Веб-страница',
  csv: 'Таблица CSV',
  zip: 'Архив ZIP',
};
/** Расширения, которые можно открывать системной программой (openFile): остальные — только «показать в папке». */
const OPENABLE_EXT = new Set(['pdf', 'svg', 'png', 'jpg', 'txt', 'json', 'csv']);

/** Безопасное имя файла: без запрещённых символов Windows/macOS, без точек и пробелов по краям, до 120 знаков. */
function sanitizeFileName(name, fallback = APP_NAME) {
  let s = String(name == null ? '' : name).normalize('NFC');
  // eslint-disable-next-line no-control-regex
  s = s.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '-').replace(/-{2,}/g, '-').replace(/\s+/g, ' ').trim();
  s = s.replace(/^[.\s-]+/, '').replace(/[.\s]+$/, '');
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(s)) s = '_' + s;
  if (s.length > 120) {
    const ext = path.extname(s).slice(0, 12);
    s = s.slice(0, 120 - ext.length).trimEnd() + ext;
  }
  return s || fallback;
}

/** Расширение (без точки, строчными): из имени, иначе из MIME-типа. */
function extOf(name, mime) {
  const e = path.extname(String(name || '')).slice(1).toLowerCase();
  if (e && /^[a-z0-9]{1,8}$/.test(e)) return e;
  const m = String(mime || '').split(';')[0].trim().toLowerCase();
  return MIME_EXT[m] || '';
}

/** Если у выбранного пути нет расширения — добавляем ожидаемое. */
function ensureExtension(filePath, ext) {
  return ext && path.extname(filePath) === '' ? `${filePath}.${ext}` : filePath;
}

/** Параметры окна «Сохранить как…». */
function saveDialogOptions({ name, mime, dir }) {
  const ext = extOf(name, mime);
  const file = sanitizeFileName(name);
  const withExt = ext && path.extname(file) === '' ? `${file}.${ext}` : file;
  const filters = ext ? [{ name: FILTER_NAMES[ext] || `Файл .${ext}`, extensions: [ext] }, { name: 'Все файлы', extensions: ['*'] }] : [{ name: 'Все файлы', extensions: ['*'] }];
  return {
    title: 'Сохранить как…',
    defaultPath: path.join(dir, withExt),
    buttonLabel: 'Сохранить',
    nameFieldLabel: 'Имя файла:',
    filters,
    properties: ['createDirectory', 'showOverwriteConfirmation'],
  };
}

/** Что пришло из страницы → Buffer. */
function toBuffer(bytes) {
  if (Buffer.isBuffer(bytes)) return bytes;
  if (bytes instanceof ArrayBuffer) return Buffer.from(bytes);
  if (ArrayBuffer.isView(bytes)) return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (Array.isArray(bytes)) return Buffer.from(bytes);
  throw new TypeError('Данные для сохранения должны быть Uint8Array');
}

/** Понятное сообщение об ошибке записи. */
function friendlyWriteError(e) {
  const code = e && e.code;
  if (code === 'EACCES' || code === 'EPERM') return 'Нет прав на запись в эту папку. Выберите другую папку, например «Документы».';
  if (code === 'ENOSPC') return 'На диске не хватает места.';
  if (code === 'EROFS') return 'Эта папка доступна только для чтения. Выберите другую.';
  if (code === 'EBUSY') return 'Файл занят другой программой. Закройте его и повторите.';
  if (code === 'ENOENT') return 'Такой папки не существует. Выберите другую.';
  if (code === 'ENAMETOOLONG') return 'Слишком длинное имя файла.';
  return `Не удалось записать файл: ${(e && e.message) || e}`;
}

// ───────────────────────── Адреса ─────────────────────────
/** Системным браузером открываем только обычные веб-ссылки. */
function isSafeExternalUrl(u) {
  try {
    const x = new URL(String(u));
    return (x.protocol === 'http:' || x.protocol === 'https:') && !!x.hostname;
  } catch {
    return false;
  }
}

// ───────────────────────── Размер и положение окна ─────────────────────────
/**
 * Возвращает безопасные размеры/положение окна по сохранённому состоянию.
 * @param {object} state  { width, height, x, y }
 * @param {Array<{x,y,width,height}>} areas  рабочие области экранов (первая — основная)
 */
function pickBounds(state, areas, { minWidth, minHeight, defWidth, defHeight }) {
  const primary = areas[0] || { x: 0, y: 0, width: defWidth, height: defHeight };
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : NaN);
  let width = num(state && state.width);
  let height = num(state && state.height);
  if (!(width > 0)) width = defWidth;
  if (!(height > 0)) height = defHeight;
  const min = { w: Math.min(minWidth, primary.width), h: Math.min(minHeight, primary.height) };
  width = Math.max(min.w, Math.round(width));
  height = Math.max(min.h, Math.round(height));
  let x = num(state && state.x);
  let y = num(state && state.y);
  let area = primary;
  if (Number.isFinite(x) && Number.isFinite(y)) {
    // окно должно хотя бы заметно пересекаться с каким-то экраном
    const hit = areas.find((a) => x + 120 < a.x + a.width && x + width - 120 > a.x && y + 40 < a.y + a.height && y + 40 > a.y - 10);
    if (hit) area = hit;
    else x = y = NaN;
  } else x = y = NaN;
  width = Math.min(width, area.width);
  height = Math.min(height, area.height);
  const out = { width, height, minWidth: Math.min(minWidth, area.width), minHeight: Math.min(minHeight, area.height) };
  if (Number.isFinite(x) && Number.isFinite(y)) {
    out.x = Math.round(Math.min(Math.max(x, area.x), area.x + area.width - Math.min(width, 200)));
    out.y = Math.round(Math.min(Math.max(y, area.y), area.y + area.height - 80));
  } else {
    out.x = Math.round(primary.x + (primary.width - width) / 2);
    out.y = Math.round(primary.y + (primary.height - height) / 2);
  }
  return out;
}

// ───────────────────────── Тексты ─────────────────────────
const PRINT_HELP_TITLE = 'Как печатать выкройку';
const PRINT_HELP_TEXT = [
  '1. Сохраните выкройку в PDF и откройте файл в программе для просмотра PDF.',
  '2. В окне печати выберите масштаб «100 %» или «Фактический размер». Пункты «Подогнать под размер страницы», «Уместить», «По размеру листа» (Fit / Shrink) должны быть ВЫКЛЮЧЕНЫ.',
  '3. Бумага — А4, книжная ориентация. Распечатайте первый лист и проверьте квадрат 5 × 5 см линейкой: если сторона не 5 см, масштаб выбран неверно.',
  '4. Обрежьте поля по меткам, совместите листы по буквам и цифрам (например, B2 рядом с B3) и склейте.',
  '5. «PDF целиком» — для печати в копицентре на большом листе в масштабе 1:1.',
].join('\n\n');

const ABOUT_DETAIL = (version) =>
  [
    `Версия ${version}`,
    '',
    'Бесплатная программа для построения выкроек одежды по вашим меркам.',
    'Работает без интернета. Мерки и настройки хранятся только на этом компьютере.',
    '',
    '© 2026 Козлов Кирилл Витальевич. Все права защищены.',
  ].join('\n');

// ───────────────────────── Меню ─────────────────────────
/**
 * Шаблон меню приложения (по-русски).
 * @param {{platform:string, debug?:boolean, onAbout:Function, onPrintHelp:Function}} o
 */
function buildMenuTemplate({ platform, debug = false, onAbout, onPrintHelp }) {
  const mac = platform === 'darwin';
  const edit = {
    label: 'Правка',
    submenu: [
      { label: 'Отменить', role: 'undo' },
      { label: 'Повторить', role: 'redo' },
      { type: 'separator' },
      { label: 'Вырезать', role: 'cut' },
      { label: 'Копировать', role: 'copy' },
      { label: 'Вставить', role: 'paste' },
      { label: 'Выделить всё', role: 'selectAll' },
    ],
  };
  const view = {
    label: 'Вид',
    submenu: [
      { label: 'Увеличить масштаб', role: 'zoomIn' }, // Ctrl/Cmd+= (без Shift) обрабатывает main.js
      { label: 'Уменьшить масштаб', role: 'zoomOut' },
      { label: 'Реальный размер', role: 'resetZoom' },
      { type: 'separator' },
      { label: 'Во весь экран', role: 'togglefullscreen' },
      ...(debug ? [{ type: 'separator' }, { label: 'Инструменты разработчика', role: 'toggleDevTools' }] : []),
    ],
  };
  const help = {
    label: 'Справка',
    role: 'help',
    submenu: [{ label: 'Как печатать выкройку…', click: onPrintHelp }, ...(mac ? [] : [{ type: 'separator' }, { label: `О программе ${APP_NAME}`, click: onAbout }])],
  };
  if (mac) {
    return [
      {
        label: APP_NAME,
        submenu: [
          { label: `О программе ${APP_NAME}`, role: 'about' },
          { type: 'separator' },
          { label: 'Скрыть Выкройку', role: 'hide' },
          { label: 'Скрыть остальные', role: 'hideOthers' },
          { label: 'Показать все', role: 'unhide' },
          { type: 'separator' },
          { label: 'Выйти из Выкройки', role: 'quit' },
        ],
      },
      edit,
      view,
      {
        label: 'Окно',
        role: 'window',
        submenu: [
          { label: 'Свернуть', role: 'minimize' },
          { label: 'Масштаб', role: 'zoom' },
          { type: 'separator' },
          { label: 'Закрыть окно', role: 'close' },
          { type: 'separator' },
          { label: 'Все окна — на передний план', role: 'front' },
        ],
      },
      help,
    ];
  }
  return [{ label: 'Файл', submenu: [{ label: 'Выход', role: 'quit' }] }, edit, view, help];
}

module.exports = {
  APP_NAME,
  APP_TITLE,
  MAX_SAVE_BYTES,
  OPENABLE_EXT,
  PRINT_HELP_TITLE,
  PRINT_HELP_TEXT,
  ABOUT_DETAIL,
  sanitizeFileName,
  extOf,
  ensureExtension,
  saveDialogOptions,
  toBuffer,
  friendlyWriteError,
  isSafeExternalUrl,
  pickBounds,
  buildMenuTemplate,
};
