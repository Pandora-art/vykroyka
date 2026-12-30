// Сборка портативной версии для Windows (zip): папка с KroyKraft.exe, иконкой и нашим интерфейсом внутри.
//   node tools/package-win.mjs
//
// Использует официальную сборку Electron для win32-x64 из .cache/electron. Иконку и свойства файла
// (имя программы, версия, автор) правим через resedit — без Wine и без сторонних утилит.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import * as ResEdit from 'resedit';
import { ROOT, APP_NAME, APP_TITLE, YEAR, log, layout, ensureElectronZip, extractZip, readPkg, fmtSize, dirSize, isMain } from './pack-common.mjs';
import { buildIcons } from './make-icons.mjs';

const SH = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: opts.stdio || 'pipe', ...opts });

/** Правка иконки и свойств exe (без подписи — она всё равно невалидна после правки). */
function patchExe(exePath, icoPath, pkg) {
  const data = fs.readFileSync(exePath);
  const exe = ResEdit.NtExecutable.from(data, { ignoreCert: true });
  const res = ResEdit.NtExecutableResource.from(exe);

  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(icoPath));
  for (const lang of [1033, 1049]) {
    // 1033 — английский (США), 1049 — русский
    try {
      ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, lang, iconFile.icons.map((i) => i.data));
    } catch {
      /* группа иконок для этого языка могла отсутствовать */
    }
  }

  const [vi] = ResEdit.Resource.VersionInfo.fromEntries(res.entries);
  if (vi) {
    const v = String(pkg.version || '1.0.0').split('.').map((n) => parseInt(n, 10) || 0);
    for (const lang of [1033, 1049]) {
      const cp = vi.getAllLanguagesForStringValues ? null : null;
      try {
        vi.setStringValues({ lang, codepage: 1200 }, {
          ProductName: APP_NAME,
          FileDescription: APP_TITLE,
          CompanyName: APP_NAME,
          LegalCopyright: `© ${YEAR} ${APP_NAME}. Автор программы: Козлов Кирилл Витальевич. Только по разрешению правообладателя.`,
          OriginalFilename: 'KroyKraft.exe',
          InternalName: 'KroyKraft',
        });
      } catch {
        /* язык мог не поддерживаться таблицей строк */
      }
      try {
        vi.setFileVersion(v[0], v[1] || 0, v[2] || 0, v[3] || 0, lang);
        vi.setProductVersion(v[0], v[1] || 0, v[2] || 0, v[3] || 0, lang);
      } catch {
        /* версия выставляется для основного языка */
      }
    }
    try {
      vi.setFileVersion(v[0], v[1] || 0, v[2] || 0, v[3] || 0, 1033);
      vi.setProductVersion(v[0], v[1] || 0, v[2] || 0, v[3] || 0, 1033);
    } catch { /* не критично */ }
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
}

const README_WIN = `ВЫКРОЙКА — выкройки одежды по вашим меркам
============================================

Как запустить
-------------
1. Распакуйте архив ЦЕЛИКОМ в любую папку (например, на рабочий стол).
   Важно: не запускайте программу прямо из архива — она не сможет работать.
2. Откройте папку KroyKraft и запустите KroyKraft.exe.
3. Windows может показать синее окно «Система Windows защитила ваш компьютер».
   Нажмите «Подробнее» → «Выполнить в любом случае». Программа безопасна и работает без интернета.

Что внутри
----------
KroyKraft.exe           — сама программа «КройКрафт»
resources\\app.asar     — файлы программы (не удаляйте)
*.dll, locales и др.   — служебные файлы Electron (не удаляйте)

Как пользоваться
----------------
1. Выберите, для кого шьёте, и изделие.
2. Введите мерки (или выберите размер по таблице) — выкройка появится сразу.
3. Нажмите:
   «Скачать целиком (PDF)»       — один лист в масштабе 1:1, для печати в копицентре на плоттере;
   «Скачать для печати на А4»    — несколько листов А4, которые надо распечатать и склеить.

Печать: в окне печати обязательно выбирайте масштаб 100 % («Фактический размер»),
а не «По размеру страницы». На первом листе есть квадрат 5×5 см — проверьте его линейкой.

Автор программы: Козлов Кирилл Витальевич. Только по разрешению правообладателя. Все мерки хранятся только на вашем компьютере. Интернет не нужен.
`;

export async function packageWin({ quiet = false } = {}) {
  const pkg = readPkg();
  const L = layout();
  const work = path.join(L.work, 'win-x64');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });

  // Иконки лежат в репозитории. Перерисовывать их (нужен Python/PyMuPDF) при обычной
  // упаковке не нужно — только если .ico ещё нет.
  const icoPath = path.join(ROOT, 'assets', 'icons', 'icon.ico');
  const icons = fs.existsSync(icoPath) ? { ico: icoPath } : buildIcons({ quiet: true });
  log.step('Electron win32-x64: распаковка');
  const zip = ensureElectronZip('win32-x64');
  extractZip(zip, work);

  // Electron кладёт файлы прямо в корень архива
  const exeOld = path.join(work, 'electron.exe');
  if (!fs.existsSync(exeOld)) throw new Error('В архиве нет electron.exe');
  const exeNew = path.join(work, 'KroyKraft.exe');
  fs.renameSync(exeOld, exeNew);

  // наше приложение
  const asarCli = path.join(ROOT, 'node_modules/@electron/asar/bin/asar.mjs');
  const appAsar = path.join(work, 'resources', 'app.asar');
  fs.mkdirSync(path.join(work, 'resources'), { recursive: true });
  fs.rmSync(appAsar, { force: true });
  SH(process.execPath, [asarCli, 'pack', path.join(L.dist, 'app'), appAsar]);

  // иконка и свойства exe
  log.step('Иконка и версия KroyKraft.exe');
  patchExe(exeNew, icons.ico, pkg);

  // лишние языки
  const locDir = path.join(work, 'locales');
  if (fs.existsSync(locDir)) {
    for (const f of fs.readdirSync(locDir)) {
      if (!['ru.pak', 'en-US.pak'].includes(f)) fs.rmSync(path.join(locDir, f), { force: true });
    }
  }

  // инструкция
  fs.writeFileSync(path.join(work, 'CHITAY-MENYA.txt'), '\ufeff' + README_WIN, 'utf8');

  // убираем служебное приложение Electron (не нужно, экономит 100 КБ и путаницу)
  fs.rmSync(path.join(work, 'resources', 'default_app.asar'), { force: true, recursive: true });

  // упаковка в zip: внутри архива одна папка Vykroyka (латиницей — без «кракозябр» в Windows)
  const zipOut = path.join(L.release, 'KroyKraft-Windows-x64.zip');
  fs.rmSync(zipOut, { force: true });
  fs.mkdirSync(L.release, { recursive: true });
  log.step('Упаковка zip');
  const stage = path.join(L.work, 'win-stage');
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  fs.cpSync(work, path.join(stage, 'KroyKraft'), { recursive: true });
  if (process.platform === 'win32') {
    // В Windows 10/11 есть bsdtar: ключ -a выбирает формат zip по расширению файла.
    SH('tar.exe', ['-a', '-cf', zipOut, '-C', stage, 'KroyKraft']);
  } else {
    SH('zip', ['-r', '-X', '-q', zipOut, 'KroyKraft'], { cwd: stage });
  }

  // рядом кладём папку для локальной проверки структуры
  const checkDir = path.join(L.release, 'KroyKraft');
  fs.rmSync(checkDir, { recursive: true, force: true });
  fs.cpSync(work, checkDir, { recursive: true });

  const size = fs.statSync(zipOut).size;
  if (!quiet) log.ok(`${path.basename(zipOut)} — ${fmtSize(size)}, внутри ${dirSize(work) > 0 ? fmtSize(dirSize(work)) : ''}`);
  return { zip: zipOut, dir: checkDir, size };
}

if (isMain(import.meta.url)) {
  packageWin().catch((e) => {
    log.err(e.stack || e.message);
    process.exit(1);
  });
}
