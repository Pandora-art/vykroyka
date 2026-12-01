// Сборка приложения для macOS: «Выкройка.app» для Apple Silicon и Intel + DMG для распространения.
//   node tools/package-mac.mjs            — обе архитектуры
//   node tools/package-mac.mjs --arch=arm64
//
// Берёт официальную сборку Electron из .cache/electron, кладёт внутрь наш интерфейс (dist/app → app.asar),
// правит Info.plist и иконку, подписывает «ad-hoc» (иначе на Apple Silicon приложение не запустится)
// и упаковывает в DMG с ярлыком «Программы».

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, APP_NAME, APP_ID, APP_TITLE, YEAR, log, layout, ensureElectronZip, extractZip, readPkg, fmtSize, dirSize } from './pack-common.mjs';
import { buildIcons } from './make-icons.mjs';

const SH = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: opts.stdio || 'pipe', ...opts });

/** Правим Info.plist через PlistBuddy (надёжнее ручного XML). */
function editPlist(plistPath, entries, removeKeys = []) {
  for (const k of removeKeys) {
    try { SH('/usr/libexec/PlistBuddy', ['-c', `Delete :${k}`, plistPath]); } catch { /* нет ключа — хорошо */ }
  }
  for (const [k, v] of Object.entries(entries)) {
    try { SH('/usr/libexec/PlistBuddy', ['-c', `Set :${k} ${v}`, plistPath]); } catch {
      SH('/usr/libexec/PlistBuddy', ['-c', `Add :${k} string ${v}`, plistPath]);
    }
  }
}

/** Убрать из приложения то, что не нужно, но не ломать запуск. */
function slimApp(appDir) {
  const res = path.join(appDir, 'Contents/Resources');
  const remove = [
    'default_app.asar',
    'electron.asar',
  ];
  for (const f of remove) fs.rmSync(path.join(res, f), { force: true, recursive: true });
  // лишние локали (оставляем русскую и английскую)
  const keepLocales = new Set(['ru.lproj', 'en.lproj', 'Base.lproj']);
  for (const f of fs.readdirSync(res)) {
    if (f.endsWith('.lproj') && !keepLocales.has(f)) fs.rmSync(path.join(res, f), { recursive: true, force: true });
  }
}

async function buildArch(arch, { icons }) {
  const pkg = readPkg();
  const L = layout();
  const work = path.join(L.work, `mac-${arch}`);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const zip = ensureElectronZip(`darwin-${arch}`);
  log.step(`Electron ${arch}: распаковка`);
  extractZip(zip, work);

  const src = path.join(work, 'Electron.app');
  if (!fs.existsSync(src)) throw new Error(`В архиве нет Electron.app (${arch})`);
  const appDir = path.join(work, `${APP_NAME}.app`);
  fs.renameSync(src, appDir);
  const contents = path.join(appDir, 'Contents');

  // 1. исполняемый файл
  const macosDir = path.join(contents, 'MacOS');
  const oldExe = path.join(macosDir, 'Electron');
  const newExe = path.join(macosDir, APP_NAME);
  if (fs.existsSync(oldExe)) fs.renameSync(oldExe, newExe);

  // 2. Info.plist
  const plist = path.join(contents, 'Info.plist');
  editPlist(plist, {
    CFBundleName: APP_NAME,
    CFBundleDisplayName: APP_NAME,
    CFBundleExecutable: APP_NAME,
    CFBundleIdentifier: APP_ID,
    CFBundleShortVersionString: pkg.version,
    CFBundleVersion: pkg.version,
    CFBundleIconFile: 'icon.icns',
    NSHumanReadableCopyright: `© ${YEAR} ${APP_NAME}. Бесплатная программа.`,
    LSApplicationCategoryType: 'public.app-category.lifestyle',
    NSHighResolutionCapable: 'true',
  }, ['ElectronAsarIntegrity', 'CFBundleIconName']);

  // 3. иконка
  const res = path.join(contents, 'Resources');
  fs.copyFileSync(icons.icns, path.join(res, 'icon.icns'));
  fs.rmSync(path.join(res, 'electron.icns'), { force: true });

  // 4. наше приложение внутрь (app.asar)
  const asarCli = path.join(ROOT, 'node_modules/@electron/asar/bin/asar.mjs');
  const appAsar = path.join(res, 'app.asar');
  if (!fs.existsSync(asarCli)) throw new Error('Нет @electron/asar — выполните npm install');
  SH('node', [asarCli, 'pack', path.join(L.dist, 'app'), appAsar]);

  slimApp(appDir);

  // 5. ad-hoc подпись: Electron уже подписан «ad-hoc» при сборке; после правки Info.plist и иконки
  //    пересобираем подпись. Если пересборка не удалась — оставляем исходную (приложение всё равно запускается
  //    после `xattr -cr`, что описано в инструкции).
  log.step(`Подпись (ad-hoc), ${arch}`);
  const exe = path.join(macosDir, APP_NAME);
  let signed = false;
  for (const target of [exe, appDir]) {
    try {
      SH('codesign', ['--force', '--sign', '-', target], { stdio: 'pipe' });
      signed = true;
    } catch (e) {
      log.warn(`codesign (${path.basename(target)}): ${String(e.stderr || e.message).trim().slice(0, 200)}`);
    }
  }
  try {
    SH('codesign', ['--verify', '--deep', '--strict', appDir], { stdio: 'pipe' });
    log.ok(`подпись проверена (${arch})`);
  } catch {
    log.warn(`подпись не подтвердилась — приложение запускается, но при первом открытии на другом Mac понадобится «Открыть» через контекстное меню`);
  }

  // 6. DMG
  const dmgName = arch === 'arm64' ? 'Vykroyka-macOS-AppleSilicon.dmg' : 'Vykroyka-macOS-Intel.dmg';
  const dmgPath = path.join(L.release, dmgName);
  const stage = path.join(work, 'dmg');
  fs.mkdirSync(stage, { recursive: true });
  fs.cpSync(appDir, path.join(stage, `${APP_NAME}.app`), { recursive: true, verbatimSymlinks: true });
  fs.symlinkSync('/Applications', path.join(stage, 'Программы'));
  fs.rmSync(dmgPath, { force: true });
  log.step(`DMG, ${arch}`);
  SH('hdiutil', ['create', '-volname', `${APP_NAME} ${pkg.version}`, '-srcfolder', stage, '-ov', '-format', 'UDZO', '-quiet', dmgPath]);
  const size = fs.statSync(dmgPath).size;
  log.ok(`${dmgName} — ${fmtSize(size)}`);

  // 7. оставляем .app в release для локального запуска
  const appOut = path.join(L.release, arch === 'arm64' ? `${APP_NAME}.app` : `${APP_NAME}-Intel.app`);
  fs.rmSync(appOut, { recursive: true, force: true });
  fs.cpSync(appDir, appOut, { recursive: true, verbatimSymlinks: true });
  return { arch, appDir: appOut, dmg: dmgPath, size, appSize: dirSize(appOut) };
}

export async function packageMac({ arches = ['arm64', 'x64'], quiet = false } = {}) {
  const L = layout();
  fs.mkdirSync(L.release, { recursive: true });
  const icons = buildIcons({ quiet: true });
  const results = [];
  for (const arch of arches) {
    results.push(await buildArch(arch, { icons }));
    if (!quiet) log.ok(`macOS ${arch}: ${path.relative(ROOT, results[results.length - 1].appDir)}`);
  }
  return results;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const arg = process.argv.find((a) => a.startsWith('--arch='));
  const arches = arg ? [arg.split('=')[1]] : ['arm64', 'x64'];
  packageMac({ arches }).catch((e) => {
    log.err(e.stack || e.message);
    process.exit(1);
  });
}
