// Готовый установщик «Выкройки» для Windows 10/11 x64 (Inno Setup 6).
//   node tools/package-win-installer.mjs            — собрать приложение и установщик
//   node tools/package-win-installer.mjs --reuse-app — не пересобирать приложение/zip, только exe
//
// Нужен установленный Inno Setup 6 (ISCC.exe). Скрипт ищет его в стандартных папках,
// в PATH или по переменной INNO_SETUP_COMPILER. Результат — release/Vykroyka-Setup-<версия>-x64.exe.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, log, layout, readPkg, readVersion, fmtSize, sha256File, run, runMain, BuildError, isMain } from './pack-common.mjs';
import { makeInstallerArt } from './make-installer-art.mjs';
import { packageWin } from './package-win.mjs';

const INSTRUCTIONS = (version) => `ВЫКРОЙКА ${version} — готовые выкройки по вашим меркам
=============================================================

Бесплатная программа. Работает без интернета. Мерки хранятся только на вашем компьютере.

КАК ЗАПУСКАТЬ
-------------
Откройте меню «Пуск» → «Выкройка» → «Выкройка».
Ярлык также создаётся на рабочем столе (его можно было отключить при установке).

Программа установлена в папку:
    %LOCALAPPDATA%\\Programs\\Vykroyka

КАК ПОЛЬЗОВАТЬСЯ
----------------
1. Выберите, для кого шьёте, и изделие.
2. Введите мерки — выкройка появится сразу. Можно выбрать размер по таблице
   и поправить отдельные мерки под себя.
3. Настройте модель: длина, посадка, рукав, карманы, припуски на швы.
4. Скачайте выкройку:
   «Скачать целиком (PDF)»    — один лист в масштабе 1:1 для плоттера или копицентра;
   «Скачать для печати на А4» — листы А4, которые надо распечатать и склеить по схеме.

МЕДИЦИНСКАЯ ОДЕЖДА
------------------
В отдельном разделе «Медицинская одежда» шесть платьев-халатов по фотографиям. У каждой модели есть
галочка «Баска функциональная»: она добавляет съёмную баску на завязке с поясом и двумя накладными
карманами. При включённой галочке во вкладке «Фото» показываются присланное фото и отдельная
иллюстрация баски без модели.

ПЕЧАТЬ
------
В окне печати выбирайте масштаб 100 % («Фактический размер»), а не «По размеру страницы».
На первом листе есть квадрат 5×5 см — проверьте его линейкой.

ГДЕ ХРАНЯТСЯ ДАННЫЕ
-------------------
Мерки, профили, настройки и размер окна хранятся в папке:
    %APPDATA%\\Vykroyka
(обычно C:\\Users\\<имя>\\AppData\\Roaming\\Vykroyka).

Программа не отправляет данные в интернет. Сетевые запросы в ней заблокированы.

КАК УДАЛИТЬ
-----------
«Параметры» → «Приложения» → «Установленные приложения» → «Выкройка» → «Удалить».
Или: «Пуск» → «Выкройка» → «Удалить Выкройку».

При удалении файлы программы и ярлыки удаляются, а мерки и настройки в %APPDATA%\\Vykroyka
остаются. Если они больше не нужны, удалите эту папку вручную после удаления программы.

ПОДРОБНЕЕ
---------
Полное описание и подсказки — в README.md проекта:
https://github.com/Pandora-art/vykroyka

© 2026 Выкройка. Программа распространяется по лицензии MIT (файл LICENSE.txt рядом).
`;

/** Находит ISCC.exe: явная переменная → стандартные папки установки → PATH. */
export function findInnoCompiler() {
  if (process.platform !== 'win32') {
    throw new BuildError('Установщик Windows собирается только на Windows: нужен Inno Setup 6 (ISCC.exe).');
  }

  const explicit = process.env.INNO_SETUP_COMPILER || process.env.ISCC;
  const candidates = [];
  if (explicit) candidates.push(explicit);

  const local = process.env.LOCALAPPDATA;
  const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const pf = process.env.ProgramFiles || 'C:\\Program Files';
  if (local) candidates.push(path.join(local, 'Programs', 'Inno Setup 6', 'ISCC.exe'));
  candidates.push(path.join(pf86, 'Inno Setup 6', 'ISCC.exe'));
  candidates.push(path.join(pf, 'Inno Setup 6', 'ISCC.exe'));

  for (const c of candidates) {
    if (!c) continue;
    const p = path.resolve(c);
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }

  const where = spawnSync('where.exe', ['ISCC.exe'], { encoding: 'utf8', windowsHide: true });
  if (where.status === 0) {
    for (const line of String(where.stdout || '').split(/\r?\n/)) {
      const p = line.trim();
      if (p && fs.existsSync(p)) return p;
    }
  }

  throw new BuildError(
    'Не найден компилятор Inno Setup 6 (ISCC.exe).\n' +
      '  Установите Inno Setup 6: https://jrsoftware.org/isdl.php\n' +
      '  Или укажите путь: set INNO_SETUP_COMPILER=C:\\путь\\к\\ISCC.exe',
  );
}

/** Инструкция и лицензии для установленной версии (кладутся рядом с программой). */
function makeDocs(docsDir, version, L) {
  fs.rmSync(docsDir, { recursive: true, force: true });
  fs.mkdirSync(docsDir, { recursive: true });
  const text = INSTRUCTIONS(version).replace(/\r?\n/g, '\r\n');
  fs.writeFileSync(path.join(docsDir, 'ЧИТАЙ-МЕНЯ.txt'), '\ufeff' + text, 'utf8');
  fs.copyFileSync(path.join(ROOT, 'LICENSE'), path.join(docsDir, 'LICENSE.txt'));
  const thirdParty = path.join(L.release, 'THIRD-PARTY-LICENSES.txt');
  if (fs.existsSync(thirdParty)) fs.copyFileSync(thirdParty, path.join(docsDir, 'THIRD-PARTY-LICENSES.txt'));
}

export async function packageWinInstaller({ quiet = false, buildPortable = true } = {}) {
  if (process.platform !== 'win32') {
    throw new BuildError('Установщик Windows собирается только на Windows: нужен Inno Setup 6 (ISCC.exe).');
  }

  const pkg = readPkg();
  const version = readVersion() || pkg.version;
  if (!/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(version)) {
    throw new BuildError(`Версия «${version}» не подходит для установщика: нужна числовая версия вида 1.6.1.`);
  }
  pkg.version = version;

  const L = layout();
  fs.mkdirSync(L.release, { recursive: true });

  if (buildPortable) {
    log.step('Приложение Windows x64');
    await packageWin({ quiet: true });
  }

  const work = path.join(L.work, 'win-x64');
  if (!fs.existsSync(path.join(work, 'Vykroyka.exe'))) {
    throw new BuildError('Нет собранного приложения .cache/build/win-x64. Сначала запустите сборку без --reuse-app.');
  }

  const iscc = findInnoCompiler();
  const assetsDir = path.join(L.work, 'installer');
  const docsDir = path.join(assetsDir, 'docs');
  makeInstallerArt(assetsDir);
  makeDocs(docsDir, version, L);

  const installerPath = path.join(L.release, `Vykroyka-Setup-${version}-x64.exe`);
  fs.rmSync(installerPath, { force: true });

  log.step('Inno Setup: установщик Windows');
  // ISCC ждёт UTF-8 с BOM (иначе русские строки зависят от кодовой страницы системы).
  // Собираем копию скрипта в .cache и гарантированно ставим BOM, чтобы правки исходника
  // из редакторов без BOM не ломали установщик.
  const scriptSource = path.join(ROOT, 'installer', 'vykroyka.iss');
  const script = path.join(assetsDir, 'vykroyka.iss');
  const source = fs.readFileSync(scriptSource, 'utf8').replace(/^\ufeff/, '');
  fs.writeFileSync(script, '\ufeff' + source.replace(/\r?\n/g, '\r\n'), 'utf8');
  run(
    iscc,
    [
      `/DAppVersion=${version}`,
      `/DSourceDir=${work}`,
      `/DOutputDir=${L.release}`,
      `/DAssetsDir=${assetsDir}`,
      `/DDocsDir=${docsDir}`,
      `/DIconFile=${path.join(ROOT, 'assets', 'icons', 'icon.ico')}`,
      '/Qp',
      script,
    ],
    { label: 'Inno Setup (ISCC.exe)' },
  );

  if (!fs.existsSync(installerPath)) throw new BuildError(`ISCC завершился без ошибки, но файл не появился: ${installerPath}`);
  const size = fs.statSync(installerPath).size;
  const sha256 = sha256File(installerPath);
  if (!quiet) log.ok(`${path.basename(installerPath)} — ${fmtSize(size)}`);
  return { installer: installerPath, size, sha256 };
}

if (isMain(import.meta.url)) {
  const reuseApp = process.argv.includes('--reuse-app');
  runMain(async () => {
    await packageWinInstaller({ buildPortable: !reuseApp });
  });
}
