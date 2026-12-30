'use strict';
// «КройКрафт» — оболочка Electron: окно, меню по-русски, мост window.vykroyka, защита.
// Приложение полностью офлайн: любые http(s)/ws(s)/ftp-запросы блокируются здесь же.
//
// Переменные окружения (для проверок и отладки; обычному пользователю не нужны):
//   VYKROYKA_SMOKE_PNG=файл.png    — после загрузки + 1,5 с сделать снимок окна и выйти (рядом пишется файл.png.json с отчётом)
//   VYKROYKA_SMOKE_SAVE=файл       — вызвать из страницы window.vykroyka.saveFile (без диалога, запись в этот файл) и выйти
//   VYKROYKA_SMOKE_EVAL=файл.js    — выполнить в странице код из файла (тело async-функции; результат попадёт в отчёт)
//   VYKROYKA_SMOKE_SIZE=1200x800   — задать размер окна перед проверкой (для проверки «запоминания размера»)
//   VYKROYKA_USER_DATA=папка       — хранить данные (localStorage, размер окна) в этой папке
//   VYKROYKA_DEBUG=1               — разрешить инструменты разработчика (меню «Вид»)
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, session, screen, nativeImage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { fileURLToPath } = require('node:url');
const lib = require('./lib');

const { APP_NAME, APP_TITLE } = lib;
const APP_ID = 'ru.vykroyka.app';
const IS_MAC = process.platform === 'darwin';
const IS_WIN = process.platform === 'win32';
const DEBUG = process.env.VYKROYKA_DEBUG === '1';
const SMOKE_PNG = process.env.VYKROYKA_SMOKE_PNG || '';
const SMOKE_SAVE = process.env.VYKROYKA_SMOKE_SAVE || '';
const SMOKE_EVAL = process.env.VYKROYKA_SMOKE_EVAL || '';
const SMOKE_SIZE = /^(\d{3,5})x(\d{3,5})$/.exec(process.env.VYKROYKA_SMOKE_SIZE || '');
const SMOKE = !!(SMOKE_PNG || SMOKE_SAVE || SMOKE_EVAL);
const INDEX_PATH = path.join(__dirname, 'index.html');
const ICON_PATH = path.join(__dirname, 'icon.png');
const VERSION = app.getVersion();

// Данные программы (localStorage с мерками, размер окна) — в папке «Vykroyka» (латиницей, чтобы не мешали никакие системы).
if (process.env.VYKROYKA_USER_DATA) app.setPath('userData', path.resolve(process.env.VYKROYKA_USER_DATA));
else app.setPath('userData', path.join(app.getPath('appData'), 'Vykroyka'));
app.setAppUserModelId(APP_ID);
app.enableSandbox();

let mainWindow = null;
const blockedRequests = [];
const consoleErrors = [];
const savedPaths = new Set(); // что сохранили в этом сеансе (для showInFolder/openFile)
let state = {};

// ───────────────────────── Состояние окна ─────────────────────────
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    return s && typeof s === 'object' ? s : {};
  } catch {
    return {};
  }
}

function saveState() {
  try {
    const win = mainWindow;
    if (win && !win.isDestroyed()) {
      const full = win.isFullScreen();
      const b = win.isMaximized() || full ? win.getNormalBounds() : win.getBounds();
      state = { ...state, width: b.width, height: b.height, x: b.x, y: b.y, maximized: win.isMaximized(), zoom: win.webContents.getZoomFactor() };
    }
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), JSON.stringify(state));
  } catch {
    /* состояние не критично */
  }
}

let saveTimer = null;
const saveStateSoon = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveState, 600);
};

// ───────────────────────── Адреса и навигация ─────────────────────────
const nfc = (s) => String(s).normalize('NFC');

/** Это наша страница (index.html рядом с main.js)? Допускаются #якорь и ?запрос. */
function isOwnUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'file:') return false;
    const p = nfc(fileURLToPath(x));
    const mine = nfc(INDEX_PATH);
    return IS_WIN ? p.toLowerCase() === mine.toLowerCase() : p === mine;
  } catch {
    return false;
  }
}

function openExternalSafe(url) {
  if (lib.isSafeExternalUrl(url)) shell.openExternal(url).catch(() => {});
}

function guardContents(contents) {
  const block = (event, url) => {
    if (isOwnUrl(url)) return;
    event.preventDefault();
    openExternalSafe(url);
  };
  contents.on('will-navigate', block);
  contents.on('will-frame-navigate', block);
  contents.on('will-redirect', block);
  contents.on('will-attach-webview', (event) => event.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafe(url);
    return { action: 'deny' };
  });
}

// ───────────────────────── Сообщения ─────────────────────────
const msgBox = (opts) => (mainWindow && !mainWindow.isDestroyed() ? dialog.showMessageBox(mainWindow, opts) : dialog.showMessageBox(opts));

function showPrintHelp() {
  return msgBox({ type: 'info', title: lib.PRINT_HELP_TITLE, message: lib.PRINT_HELP_TITLE, detail: lib.PRINT_HELP_TEXT, buttons: ['Понятно'], noLink: true });
}

function showAbout() {
  const icon = fs.existsSync(ICON_PATH) ? nativeImage.createFromPath(ICON_PATH) : undefined;
  return msgBox({ type: 'info', title: `О программе ${APP_NAME}`, message: APP_NAME, detail: lib.ABOUT_DETAIL(VERSION), buttons: ['Закрыть'], noLink: true, ...(icon && !icon.isEmpty() ? { icon } : {}) });
}

// ───────────────────────── Окно ─────────────────────────
function createWindow() {
  const prim = screen.getPrimaryDisplay();
  const areas = [prim.workArea, ...screen.getAllDisplays().filter((d) => d.id !== prim.id).map((d) => d.workArea)];
  const b = lib.pickBounds(state, areas, { minWidth: 1100, minHeight: 720, defWidth: 1360, defHeight: 860 });
  if (SMOKE_SIZE) {
    b.width = Number(SMOKE_SIZE[1]);
    b.height = Number(SMOKE_SIZE[2]);
  }

  const win = new BrowserWindow({
    ...b,
    title: APP_TITLE,
    show: false,
    backgroundColor: '#faf3e8',
    autoHideMenuBar: IS_WIN, // в Windows меню скрыто; Alt показывает его
    ...(process.platform === 'linux' && fs.existsSync(ICON_PATH) ? { icon: ICON_PATH } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false, // проверка орфографии в Windows/Linux может скачивать словари из сети
      devTools: DEBUG,
      additionalArguments: [`--vykroyka-version=${VERSION}`],
    },
  });
  mainWindow = win;
  const wc = win.webContents;

  win.setTitle(APP_TITLE);
  win.on('page-title-updated', (e) => e.preventDefault()); // заголовок окна всегда один и тот же
  win.once('ready-to-show', () => {
    if (state.maximized && !SMOKE_SIZE) win.maximize();
    win.show();
  });
  win.on('resize', saveStateSoon);
  win.on('move', saveStateSoon);
  win.on('close', saveState);
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  // Масштаб страницы: запоминаем; Ctrl/Cmd+= (без Shift) — тоже «увеличить»
  wc.once('did-finish-load', () => {
    const z = Number(state.zoom);
    if (z >= 0.5 && z <= 2.5 && Math.abs(z - 1) > 0.01) wc.setZoomFactor(z);
  });
  wc.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && (IS_MAC ? input.meta : input.control) && !input.alt && !input.shift && input.key === '=') {
      event.preventDefault();
      wc.setZoomFactor(Math.min(3, wc.getZoomFactor() * 1.2));
    }
  });

  // Контекстное меню — только для полей ввода и выделенного текста
  wc.on('context-menu', (_e, p) => {
    const f = p.editFlags || {};
    const tpl = [];
    if (p.isEditable) {
      tpl.push(
        { label: 'Отменить', role: 'undo', enabled: !!f.canUndo },
        { label: 'Повторить', role: 'redo', enabled: !!f.canRedo },
        { type: 'separator' },
        { label: 'Вырезать', role: 'cut', enabled: !!f.canCut },
        { label: 'Копировать', role: 'copy', enabled: !!f.canCopy },
        { label: 'Вставить', role: 'paste', enabled: !!f.canPaste },
        { type: 'separator' },
        { label: 'Выделить всё', role: 'selectAll' },
      );
    } else if (p.selectionText) tpl.push({ label: 'Копировать', role: 'copy' });
    if (tpl.length) Menu.buildFromTemplate(tpl).popup({ window: win });
  });

  // Диагностика
  wc.on('console-message', (e) => {
    // Electron ≥ 35: параметры лежат в самом событии
    if (e.level === 'error') consoleErrors.push(`${e.message} (${path.basename(String(e.sourceId || ''))}:${e.lineNumber})`.slice(0, 400));
  });
  wc.on('preload-error', (_e, file, error) => consoleErrors.push(`preload-error: ${error && error.message}`));
  wc.on('render-process-gone', (_e, details) => {
    consoleErrors.push(`render-process-gone: ${details.reason}`);
    if (SMOKE) return finishSmoke(5, { rendererGone: details.reason });
    if (details.reason !== 'clean-exit' && mainWindow && !mainWindow.isDestroyed()) {
      dialog
        .showMessageBox(mainWindow, { type: 'error', title: APP_NAME, message: 'Окно программы перестало работать', detail: 'Нажмите «Перезапустить» — ваши мерки и профили сохранены.', buttons: ['Перезапустить', 'Закрыть программу'], defaultId: 0, cancelId: 1, noLink: true })
        .then((r) => (r.response === 0 ? mainWindow.reload() : app.quit()));
    }
  });
  wc.on('did-fail-load', (_e, code, desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3 — отменённая загрузка (например, при навигации)
    if (SMOKE) return finishSmoke(3, { loadError: `${desc} (${code}) ${url}` });
    dialog.showErrorBox(APP_NAME, `Не удалось загрузить окно программы (${desc}).\nПереустановите «Выкройку».`);
  });

  if (SMOKE) wc.once('did-finish-load', () => runSmoke(win));
  win.loadFile(INDEX_PATH).catch((err) => {
    if (SMOKE) finishSmoke(3, { loadError: String(err) });
  });
  if (DEBUG) wc.openDevTools({ mode: 'detach' });
  return win;
}

// ───────────────────────── Сеанс: офлайн и запреты ─────────────────────────
function setupSession() {
  const ses = session.defaultSession;
  // Ни одного запроса в сеть. Страница грузится из файла, всё остальное — внутри неё.
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*', 'ftp://*/*'] }, (details, cb) => {
    blockedRequests.push(`${details.method} ${details.url}`.slice(0, 300));
    cb({ cancel: true });
  });
  ses.setProxy({ mode: 'direct' }).catch(() => {}); // без автоопределения прокси (WPAD) — не нужен
  // Никаких разрешений (камера, геолокация, уведомления…), кроме копирования в буфер обмена и полного экрана.
  const allowed = new Set(['clipboard-sanitized-write', 'fullscreen']);
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.has(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));
  ses.setDevicePermissionHandler(() => false);
}

// ───────────────────────── Мост: сохранение файлов ─────────────────────────
const trusted = (event) => !!(event.senderFrame && isOwnUrl(event.senderFrame.url));

function defaultSaveDir() {
  const ok = (d) => {
    try {
      return !!d && fs.statSync(d).isDirectory();
    } catch {
      return false;
    }
  };
  if (ok(state.lastSaveDir)) return state.lastSaveDir;
  for (const key of ['downloads', 'documents', 'desktop', 'home']) {
    try {
      const d = app.getPath(key);
      if (ok(d)) return d;
    } catch {
      /* нет такой папки */
    }
  }
  return process.cwd();
}

async function handleSaveFile(event, payload) {
  if (!trusted(event)) return { saved: false, error: 'Запрос из неизвестного источника' };
  const p = payload && typeof payload === 'object' ? payload : {};
  let data;
  try {
    data = lib.toBuffer(p.bytes);
  } catch {
    return { saved: false, error: 'Нет данных для сохранения' };
  }
  if (!data.length) return { saved: false, error: 'Файл пустой — нечего сохранять' };
  if (data.length > lib.MAX_SAVE_BYTES) return { saved: false, error: 'Файл слишком большой' };

  const name = lib.sanitizeFileName(p.name);
  const ext = lib.extOf(name, p.mime);
  let target;
  if (SMOKE_SAVE) {
    target = path.resolve(SMOKE_SAVE); // проверка моста: без окна диалога
    fs.mkdirSync(path.dirname(target), { recursive: true });
  } else {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow || undefined;
    const opts = lib.saveDialogOptions({ name, mime: p.mime, dir: defaultSaveDir() });
    const r = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
    if (r.canceled || !r.filePath) return { saved: false };
    target = lib.ensureExtension(r.filePath, ext);
  }
  try {
    await fs.promises.writeFile(target, data);
  } catch (e) {
    const error = lib.friendlyWriteError(e);
    if (!SMOKE) dialog.showErrorBox('Не удалось сохранить файл', error);
    return { saved: false, error };
  }
  savedPaths.add(path.resolve(target));
  state.lastSaveDir = path.dirname(target);
  saveStateSoon();
  return { saved: true, path: target, size: data.length };
}

function registerIpc() {
  ipcMain.handle('vykroyka:save-file', handleSaveFile);
  ipcMain.handle('vykroyka:show-in-folder', (event, p) => {
    if (!trusted(event) || typeof p !== 'string' || !path.isAbsolute(p) || !fs.existsSync(p)) return false;
    shell.showItemInFolder(p);
    return true;
  });
  ipcMain.handle('vykroyka:open-file', async (event, p) => {
    // открываем только то, что программа сама сохранила в этом сеансе, и только безопасные типы файлов
    if (!trusted(event) || typeof p !== 'string' || !path.isAbsolute(p)) return false;
    const abs = path.resolve(p);
    if (!savedPaths.has(abs) || !lib.OPENABLE_EXT.has(lib.extOf(abs)) || !fs.existsSync(abs)) return false;
    return (await shell.openPath(abs)) === '';
  });
}

// ───────────────────────── Проверочный режим ─────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let smokeDone = false;

async function finishSmoke(code, extra = {}) {
  if (smokeDone) return;
  smokeDone = true;
  const report = {
    smoke: true,
    exitCode: code,
    app: APP_NAME,
    version: VERSION,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    platform: process.platform,
    arch: process.arch,
    packaged: app.isPackaged,
    userData: app.getPath('userData'),
    blockedRequests,
    consoleErrors,
    ...extra,
  };
  const out = (SMOKE_PNG || SMOKE_SAVE || SMOKE_EVAL) + '.json';
  try {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(report, null, 2));
  } catch (e) {
    console.error('не удалось записать отчёт:', e.message);
  }
  console.log('VYKROYKA_SMOKE ' + JSON.stringify({ exitCode: code, blocked: blockedRequests.length, errors: consoleErrors.length, ...(extra.error ? { error: extra.error } : {}) }));
  try {
    await session.defaultSession.flushStorageData(); // чтобы localStorage точно записался на диск
  } catch {
    /* ничего */
  }
  saveState();
  app.exit(code);
}

async function runSmoke(win) {
  const extra = {};
  let code = 0;
  try {
    await sleep(1500);
    const wc = win.webContents;
    extra.window = { bounds: win.getBounds(), content: win.getContentSize(), minimumSize: win.getMinimumSize(), title: win.getTitle(), zoom: wc.getZoomFactor() };
    extra.page = await wc.executeJavaScript(`(() => {
      try {
        const ls = {};
        try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls[k] = String(localStorage.getItem(k)).slice(0, 80); } } catch (e) { ls.error = String(e); }
        return {
          title: document.title, readyState: document.readyState, url: location.href,
          bridge: typeof window.vykroyka,
          bridgeKeys: window.vykroyka ? Object.keys(window.vykroyka).sort() : [],
          bridgeVersion: window.vykroyka && window.vykroyka.version,
          bridgePlatform: window.vykroyka && window.vykroyka.platform,
          isolation: [typeof require, typeof process, typeof module, typeof Buffer].join(','),
          innerWidth, innerHeight, dpr: devicePixelRatio,
          text: ((document.body && document.body.innerText) || '').replace(/\\s+/g, ' ').slice(0, 300),
          localStorage: ls,
        };
      } catch (e) { return { error: String(e) }; }
    })()`);
    if (SMOKE_EVAL) {
      const src = fs.readFileSync(SMOKE_EVAL, 'utf8');
      extra.eval = await Promise.race([wc.executeJavaScript(`(async () => {\n${src}\n})()`, true), sleep(90000).then(() => ({ error: 'таймаут 90 с' }))]);
      await sleep(300);
    }
    if (SMOKE_PNG) {
      const img = await wc.capturePage();
      const png = img.toPNG();
      fs.mkdirSync(path.dirname(path.resolve(SMOKE_PNG)), { recursive: true });
      fs.writeFileSync(SMOKE_PNG, png);
      extra.png = { path: SMOKE_PNG, ...img.getSize(), bytes: png.length };
    }
    if (SMOKE_SAVE && !SMOKE_EVAL) {
      const text = 'КройКрафт — проверка моста сохранения ✂\nСтрока 2: 0123456789 «»\n';
      const res = await wc.executeJavaScript(
        `window.vykroyka.saveFile({ name: 'Выкройка-проверка.txt', bytes: new TextEncoder().encode(${JSON.stringify(text)}), mime: 'text/plain' })`,
      );
      extra.save = res;
      extra.saveContentOk = fs.existsSync(SMOKE_SAVE) && fs.readFileSync(SMOKE_SAVE, 'utf8') === text;
      if (!res || !res.saved || !extra.saveContentOk) code = 4;
    }
  } catch (e) {
    extra.error = String((e && e.stack) || e);
    code = 2;
  }
  await finishSmoke(code, extra);
}

// ───────────────────────── Запуск ─────────────────────────
function start() {
  app.on('web-contents-created', (_e, contents) => guardContents(contents));

  app.on('second-instance', () => {
    if (!mainWindow) return createWindow();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  app.on('window-all-closed', () => {
    if (!IS_MAC) app.quit();
  });
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) createWindow();
  });
  process.on('uncaughtException', (err) => {
    if (SMOKE) {
      console.error(err);
      finishSmoke(1, { error: String((err && err.stack) || err) });
    } else dialog.showErrorBox(APP_NAME, `Произошла непредвиденная ошибка.\n\n${(err && err.message) || err}`);
  });

  app.whenReady().then(() => {
    if (SMOKE) setTimeout(() => finishSmoke(9, { error: 'таймаут проверки (80 с)' }), 80000).unref();
    state = loadState();
    setupSession();
    registerIpc();
    Menu.setApplicationMenu(Menu.buildFromTemplate(lib.buildMenuTemplate({ platform: process.platform, debug: DEBUG, onAbout: showAbout, onPrintHelp: showPrintHelp })));
    app.setAboutPanelOptions({
      applicationName: APP_NAME,
      applicationVersion: VERSION,
      copyright: '© 2026 Козлов Кирилл Витальевич. Все права защищены.',
      credits: 'Бесплатная программа для построения выкроек одежды по вашим меркам.\nРаботает без интернета.',
    });
    if (IS_MAC && !app.isPackaged && fs.existsSync(ICON_PATH)) app.dock.setIcon(ICON_PATH);
    createWindow();
  });
}

if (SMOKE ? true : app.requestSingleInstanceLock()) start();
else app.quit();
