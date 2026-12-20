// Одна команда — все готовые файлы: интерфейс, приложения macOS (Apple Silicon и Intel), Windows и HTML для браузера.
//   node tools/release.mjs                 — всё (на Windows — вместе с установщиком)
//   node tools/release.mjs --skip-mac --skip-win
//   node tools/release.mjs --skip-mac --skip-installer
//
// Результат в папке release/:
//   Выкройка.app                      — приложение для Mac с Apple Silicon (запускать сразу)
//   Выкройка.app (Intel)              — то же для Mac на Intel
//   Vykroyka-macOS-AppleSilicon.dmg   — для установки на Mac (перетащить в «Программы»)
//   Vykroyka-macOS-Intel.dmg          — то же для Intel
//   Vykroyka-Setup-<версия>-x64.exe   — установщик для Windows 10/11 x64 (собирается на Windows с Inno Setup 6)
//   Vykroyka-Windows-x64.zip          — портативная версия для Windows (распаковать и запустить Vykroyka.exe)
//   Vykroyka-Browser.html             — один файл для любого браузера (снимки внутри, работает офлайн)
//   ЧИТАЙ-МЕНЯ.txt                    — короткая инструкция для человека

import fs from 'node:fs';
import path from 'node:path';
import { ROOT, APP_NAME, APP_TITLE, YEAR, log, layout, readPkg, fmtSize, isMain } from './pack-common.mjs';

const README_TEXT = `ВЫКРОЙКА — готовые выкройки по вашим меркам
===========================================

Бесплатная программа. Работает без интернета. Мерки хранятся только на вашем компьютере.

ЧТО ВЫБРАТЬ
----------
Для Mac (Apple Silicon — M1/M2/M3/M4, 2020 года и новее):
    Vykroyka-macOS-AppleSilicon.dmg
Для Mac на процессоре Intel (примерно до 2020 года):
    Vykroyka-macOS-Intel.dmg
Для Windows 10/11 (64-бит):
    Vykroyka-Setup-…-x64.exe — установщик (рекомендуется)
    Vykroyka-Windows-x64.zip — портативная версия без установки
Если не хочется ничего устанавливать:
    Vykroyka-Browser.html  (двойной щелчок — откроется в браузере, работает без интернета)

КАК УСТАНОВИТЬ НА MAC
---------------------
1. Откройте файл .dmg двойным щелчком.
2. Перетащите значок «Выкройка» в папку «Программы» (Applications).
3. Первый запуск: в «Программах» щёлкните по «Выкройке» ПРАВОЙ кнопкой мыши → «Открыть» → в появившемся окне ещё раз «Открыть».
   (Программа не подписана платным сертификатом Apple, поэтому обычный двойной щелчок macOS блокирует — это нормально.)
4. Если macOS пишет «приложение повреждено»: откройте «Терминал» и выполните одну команду:
       xattr -cr /Applications/Выкройка.app
   После этого запускайте как обычно.

КАК УСТАНОВИТЬ НА WINDOWS
-------------------------
Вариант 1 — установщик (рекомендуется):
1. Запустите Vykroyka-Setup-…-x64.exe.
2. Если появится окно «Система Windows защитила ваш компьютер»: «Подробнее» → «Выполнить в любом случае».
3. Следуйте шагам мастера. Права администратора не нужны: программа устанавливается в папку
   пользователя, ярлык появляется в меню «Пуск» (и на рабочем столе).
4. В конце мастера можно сразу запустить «Выкройку».
5. Удаление: «Параметры» → «Приложения» → «Установленные приложения» → «Выкройка» → «Удалить».
   Или: «Пуск» → «Выкройка» → «Удалить Выкройку».
   Мерки и настройки в %APPDATA%\\Vykroyka при удалении сохраняются.

Вариант 2 — портативная версия:
1. Распакуйте архив Vykroyka-Windows-x64.zip ЦЕЛИКОМ в папку (например, на рабочий стол).
   Не запускайте из архива.
2. Откройте папку Vykroyka и запустите Vykroyka.exe.
3. Если появится окно «Система Windows защитила ваш компьютер»: «Подробнее» → «Выполнить в любом случае».

КАК ПОЛЬЗОВАТЬСЯ
----------------
1. Выберите, для кого шьёте (женская / мужская / для девочки / для мальчика), и изделие.
2. Введите мерки. Можно сначала выбрать размер по таблице и потом поправить отдельные мерки под себя.
   У каждой мерки есть подсказка «ⓘ» — как её правильно снять.
3. Настройте модель: длина, посадка, рукав, карманы, припуски на швы.
4. Скачайте выкройку:
   «Скачать целиком (PDF)»    — один лист в натуральную величину (масштаб 1:1). Удобно печатать в копицентре на плоттере
                                или на обычном принтере по частям.
   «Скачать для печати на А4» — несколько листов А4: распечатать дома и склеить по схеме.
5. Распечатайте и проверьте масштаб: на первом листе есть квадрат 5×5 см. Линейкой проверьте, что он ровно 5 см.
   В окне печати выбирайте масштаб 100 % («Фактический размер»), НЕ «По размеру страницы».

МЕДИЦИНСКАЯ ОДЕЖДА
------------------
В отдельном разделе «Медицинская одежда» шесть платьев-халатов по фотографиям. У каждой модели есть
галочка «Баска функциональная»: она добавляет съёмную баску на завязке с поясом и двумя накладными
карманами. При включённой галочке во вкладке «Фото» показываются присланное фото и отдельная
иллюстрация баски без модели.

ЧТО ОБОЗНАЧЕНО НА ВЫКРОЙКЕ
--------------------------
  Сплошная линия   — линия кроя (по ней режете ткань; припуски на швы уже включены)
  Пунктир          — линия готового шва (удобно сметывать)
  Чёрточки         — надсечки: надрежьте 2–3 мм и совместите с надсечкой парной детали
  Стрелка «нить»   — направление долевой нити (важно для посадки изделия)
  «СГИБ»           — край детали на сгибе ткани, припуска нет
  Вытачка          — тонкие линии в форме «галочки»
  Название детали  — и сколько вырезать (например «2 детали (зеркально)» или «1 деталь на сгибе»)

СОВЕТЫ
------
* Перед раскроем дорогой ткани сшейте пробник из недорогой ткани — так проверяется посадка. Особенно для платьев, брюк и жакетов.
* Мерки снимайте в белье, не втягивая живот; талию повяжите шнурком и измеряйте по нему.
* Ткань для трикотажных моделей должна тянуться. Для тканых моделей берите ткань без эластана.
* Рекомендуемый расход ткани показан в разделе «Как шить».

ЛИЦЕНЗИИ
--------
Программа бесплатная (MIT). Внутри используется Electron (MIT/BSD) и шрифт Roboto (Apache 2.0).
Подробности — в файле THIRD-PARTY-LICENSES.txt рядом.

© ${YEAR} ${APP_NAME}
`;

const LICENSES = `«Выкройка» — компоненты и лицензии
=====================================

Electron (включая Chromium и Node.js)
  Лицензия: MIT (Electron), BSD-3-Clause и другие открытые лицензии (Chromium, Node.js)
  Сайт: https://www.electronjs.org/
  Исходный код: https://github.com/electron/electron

Roboto (шрифт интерфейса выкройки; в PDF/SVG буквы встроены контурами)
  Лицензия: Apache License 2.0
  Сайт: https://fonts.google.com/specimen/Roboto
  Файл лицензии: assets/fonts/LICENSE-Roboto-OFL.txt

esbuild (только для сборки, в готовую программу не входит)
  Лицензия: MIT

resedit, @electron/asar (только для сборки)
  Лицензия: MIT

Исходный код «Выкройки» распространяется по лицензии MIT — используйте, изучайте и меняйте свободно.
`;

const MIT = `MIT License

Copyright (c) ${YEAR} Выкройка

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;

export async function release({ mac = true, win = true, installer = win && process.platform === 'win32', quiet = false } = {}) {
  const L = layout();
  fs.mkdirSync(L.release, { recursive: true });
  // Лицензии нужны уже установщику, поэтому пишем их до сборки приложений.
  fs.writeFileSync(path.join(L.release, 'THIRD-PARTY-LICENSES.txt'), LICENSES, 'utf8');
  const t0 = Date.now();
  const done = [];

  log.step('1/6 Интерфейс (один файл)');
  const { build } = await import('./build.mjs');
  await build({ quiet: true });

  log.step('2/6 Иконки');
  try {
    const { buildIcons } = await import('./make-icons.mjs');
    buildIcons({ quiet: true });
  } catch (e) {
    // В Windows без Python/PyMuPDF перерисовать PNG/ICNS нельзя. Если готовые иконки уже
    // лежат в репозитории, упаковке они подходят — предупреждаем и продолжаем.
    const required = ['icon.icns', 'icon.ico', 'icon-256.png'].map((f) => path.join(ROOT, 'assets', 'icons', f));
    if (!required.every((f) => fs.existsSync(f))) throw e;
    log.warn(`иконки уже готовы, перерисовка пропущена: ${String(e?.message || e).split('\n')[0]}`);
  }

  if (mac) {
    log.step('3/6 Приложения macOS (Apple Silicon + Intel)');
    const { packageMac } = await import('./package-mac.mjs');
    const macs = await packageMac({ arches: ['arm64', 'x64'], quiet: true });
    for (const m of macs) {
      done.push(`Выкройка${m.arch === 'x64' ? ' (Intel)' : ''}.app`, path.basename(m.dmg));
    }
  }

  if (win) {
    log.step('4/6 Приложение Windows (портативный zip)');
    const { packageWin } = await import('./package-win.mjs');
    const w = await packageWin({ quiet: true });
    done.push(path.basename(w.zip));
    if (installer) {
      log.step('5/6 Установщик Windows (Inno Setup)');
      const { packageWinInstaller } = await import('./package-win-installer.mjs');
      const inst = await packageWinInstaller({ quiet: true, buildPortable: false });
      done.push(path.basename(inst.installer));
    } else {
      log.info('Установщик Windows пропущен (--skip-installer или сборка не на Windows).');
    }
  }

  log.step('6/6 HTML для браузера и инструкции');
  // Для браузера — отдельная сборка dist/browser.html: снимки встроены, файл самодостаточный
  // (dist/index.html читает снимки из папки photos/ и без неё работать не будет).
  const htmlSrc = L.distBrowser;
  if (!fs.existsSync(htmlSrc)) throw new Error('Нет dist/browser.html — сборка интерфейса не удалась');
  const browser = path.join(L.release, 'Vykroyka-Browser.html');
  fs.copyFileSync(htmlSrc, browser);
  fs.writeFileSync(path.join(L.release, 'ЧИТАЙ-МЕНЯ.txt'), '\ufeff' + README_TEXT, 'utf8');
  fs.writeFileSync(path.join(L.release, 'THIRD-PARTY-LICENSES.txt'), LICENSES, 'utf8');
  fs.writeFileSync(path.join(ROOT, 'LICENSE'), MIT, 'utf8');
  done.push('Vykroyka-Browser.html', 'ЧИТАЙ-МЕНЯ.txt', 'THIRD-PARTY-LICENSES.txt');

  if (!quiet) {
    log.ok(`готово за ${((Date.now() - t0) / 1000).toFixed(0)} с`);
    for (const f of fs.readdirSync(L.release).sort()) {
      const p = path.join(L.release, f);
      const st = fs.statSync(p);
      log.info(`  ${f}${st.isDirectory() ? '/' : ` — ${fmtSize(st.size)}`}`);
    }
  }
  return done;
}

if (isMain(import.meta.url)) {
  const argv = process.argv.slice(2);
  release({
    mac: !argv.includes('--skip-mac'),
    win: !argv.includes('--skip-win'),
    installer: !argv.includes('--skip-installer') && process.platform === 'win32',
  }).catch((e) => {
    log.err(e.stack || e.message);
    process.exit(1);
  });
}
