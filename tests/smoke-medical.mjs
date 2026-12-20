// Браузерный смоук медицинского раздела (Edge/Chrome, без зависимостей).
//   node tools/build.mjs && node tests/smoke-medical.mjs
//
// Проверяет то, что не видят модульные тесты:
//   • в каталоге есть отдельный раздел «Медицинская одежда» и 6 карточек;
//   • у каждой модели есть галочка «Баска функциональная» (сначала выключена);
//   • во вкладке «Фото» сначала один пользовательский снимок;
//   • после включения галочки появляется второй снимок — баска без модели, его можно открыть;
//   • в «Деталях и крое» появляются детали баски, у модели с выключенной опцией их нет;
//   • после снятия галочки остаётся только исходное фото.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist', 'index.html');
if (!fs.existsSync(dist)) { console.error('Нет dist/index.html — сначала node tools/build.mjs'); process.exit(1); }
const candidates = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);
const chrome = candidates.find((p) => fs.existsSync(p));
if (!chrome) { console.log('Chrome/Edge не найден — смоук медицинского раздела пропущен'); process.exit(0); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9800 + Math.floor(Math.random() * 500);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'vyk-med-smoke-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--window-size=1440,960', '--no-first-run', '--no-sandbox', 'about:blank'], { stdio: 'ignore' });
const cleanup = () => { try { proc.kill(); } catch {} try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} };
process.on('exit', cleanup);

let tabs;
for (let i = 0; i < 80; i++) {
  try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.some((t) => t.type === 'page')) break; } catch {}
  await sleep(250);
}
if (!tabs) { console.error('Браузер не запустился'); process.exit(1); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = new Map();
const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error ' + m.params.args.map((a) => a.value || a.description).join(' '));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text || 'ошибка выполнения');
  return r.result.result.value;
};
await send('Runtime.enable');
await send('Page.enable');
await send('Page.navigate', { url: pathToFileURL(dist).href });
await sleep(2500);

const EXPECT = [
  ['med-dress-classic', 'med_classic'],
  ['med-dress-belted', 'med_belted'],
  ['med-dress-wrap', 'med_wrap_black'],
  ['med-dress-trim', 'med_wrap_trim'],
  ['med-dress-long', 'med_long_sleeve'],
  ['med-dress-wrap-collar', 'med_wrap_collar'],
];
const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };

const initial = await ev(`
  const b=[...document.querySelectorAll('#section-switch button')].find(x=>x.textContent.includes('Медицинская одежда'));
  if(!b) return {error:'нет кнопки раздела', buttons:[...document.querySelectorAll('#section-switch button')].map(x=>x.innerText)};
  b.click(); await new Promise(r=>setTimeout(r,350));
  return {heading:document.querySelector('#choose-title')?.textContent||'', cards:[...document.querySelectorAll('#model-grid .card-name')].map(x=>x.textContent), chips:[...document.querySelectorAll('#cat-chips .chip')].map(x=>x.innerText), audHidden:!!document.querySelector('#aud-switch')?.hidden};
`);
if (initial.error) {
  fails.push(initial.error + ': ' + (initial.buttons || []).join(' | '));
} else {
  ok(/Медицинская одежда/.test(initial.heading), `заголовок раздела: «${initial.heading}»`);
  ok(initial.cards.length === 6, `в медицинском разделе ${initial.cards.length} карточек вместо 6`);
  ok(initial.audHidden, 'в медицинском разделе не должен показываться переключатель «для кого»');
  ok(initial.chips.some((x) => /Платья и халаты/.test(x)), 'нет категории «Платья и халаты»');
}

const results = [];
if (!initial.error) {
  for (let i = 0; i < EXPECT.length; i++) {
    const [id, photoKey] = EXPECT[i];
    const r = await ev(`
      const sleep=ms=>new Promise(r=>setTimeout(r,ms));
      const waitImg=async(key,ms=4000)=>{const t=Date.now();for(;;){const i=document.querySelector('#photo-stage .photo-main img');if(i&&i.naturalWidth>0&&String(i.getAttribute('src')||'').includes(key))return {ok:true,w:i.naturalWidth,src:i.getAttribute('src')};if(Date.now()-t>ms)return {ok:false,src:i?i.getAttribute('src'):null,reason:i?'no-width-or-wrong-key':'no-img'};await sleep(60);}};
      const out={};
      if(document.querySelector('#screen-build').hidden===false){document.getElementById('btn-back').click();await sleep(220);}
      const cards=[...document.querySelectorAll('#model-grid .card')];
      const card=cards.find(c=>(c.querySelector('.card-name')?.textContent||'').includes(${JSON.stringify(id === 'med-dress-classic' ? 'классическое' : id === 'med-dress-belted' ? 'с поясом' : id === 'med-dress-wrap' ? 'с запахом' : id === 'med-dress-trim' ? 'с отделкой' : id === 'med-dress-long' ? 'длинным рукавом' : 'с воротником')}));
      if(!card) return {error:'карточка не найдена', cards:cards.map(c=>c.querySelector('.card-name')?.textContent)};
      card.click(); await sleep(650);
      out.name=document.querySelector('#build-name')?.textContent||'';
      const switchFor=()=>{for(const f of document.querySelectorAll('#params-form .field')){if((f.textContent||'').includes('Баска функциональная')) return f.querySelector('label.switch');}return null;};
      const lab=switchFor();
      if(!lab) return {error:'нет галочки «Баска функциональная»', params:document.querySelector('#params-form')?.innerText};
      out.before={checked:lab.querySelector('input').checked,text:lab.textContent};
      document.querySelector('[data-tab="view3d"]').click();
      out.initialPhoto=await waitImg(${JSON.stringify(photoKey)});
      out.initial={thumbs:document.querySelectorAll('.photo-thumb').length,match:document.querySelector('.photo-match')?.textContent||'',note:document.querySelector('#photo-note')?.textContent||''};
      // Включаем баску, пока открыта вкладка «Фото»: галочка в левой панели остаётся доступна.
      switchFor().querySelector('input').click();
      await sleep(800);
      out.afterSwitch={checked:switchFor().querySelector('input').checked,text:switchFor().textContent};
      out.twoThumbs=document.querySelectorAll('.photo-thumb').length;
      const thumbs=document.querySelectorAll('.photo-thumb');
      if(thumbs[1]){thumbs[1].click();await sleep(180);}
      out.peplumPhoto=await waitImg('med_peplum_functional');
      out.peplum={thumbs:document.querySelectorAll('.photo-thumb').length,match:document.querySelector('.photo-match')?.textContent||'',caption:document.querySelector('.photo-caption')?.innerText||'',note:document.querySelector('#photo-note')?.textContent||''};
      document.querySelector('[data-tab="pieces"]').click(); await sleep(150);
      out.pieces=document.querySelector('#pieces-list')?.innerText||'';
      // Снимаем галочку — второй снимок и детали баски должны исчезнуть.
      document.querySelector('[data-tab="view3d"]').click(); await sleep(120);
      switchFor().querySelector('input').click(); await sleep(800);
      out.afterOff={checked:switchFor().querySelector('input').checked,text:switchFor().textContent};
      out.backPhoto=await waitImg(${JSON.stringify(photoKey)});
      out.afterOffThumbs=document.querySelectorAll('.photo-thumb').length;
      out.afterOffMatch=document.querySelector('.photo-match')?.textContent||'';
      document.querySelector('[data-tab="pieces"]').click(); await sleep(150);
      out.piecesOff=document.querySelector('#pieces-list')?.innerText||'';
      return out;
    `);
    results.push({ id, ...r });
    ok(!r.error, `${id}: ${r.error || ''} ${JSON.stringify(r.cards || r.params || '')}`.slice(0, 500));
    if (r.error) continue;
    ok(r.before && r.before.checked === false && /Нет/.test(r.before.text), `${id}: галочка должна быть выключена и показывать «Нет»`);
    ok(r.initialPhoto && r.initialPhoto.ok, `${id}: исходное фото не открылось (${JSON.stringify(r.initialPhoto)})`);
    ok(r.initial && r.initial.thumbs === 0, `${id}: до включения баски должен быть один снимок без миниатюр`);
    ok(r.initial && /Точное совпадение/.test(r.initial.match), `${id}: у исходного фото нет пометки точного совпадения: «${r.initial?.match}»`);
    ok(r.afterSwitch && r.afterSwitch.checked === true && /Да/.test(r.afterSwitch.text), `${id}: после клика галочка не включилась/не обновила подпись`);
    ok(r.twoThumbs === 2, `${id}: после включения баски миниатюр ${r.twoThumbs} вместо 2`);
    ok(r.peplumPhoto && r.peplumPhoto.ok, `${id}: фото баски не открылось (${JSON.stringify(r.peplumPhoto)})`);
    ok(r.peplum && /Иллюстрация выбранной опции/.test(r.peplum.match), `${id}: у фото баски нет пометки иллюстрации: «${r.peplum?.match}»`);
    ok(r.peplum && /Баска функциональная/.test(r.peplum.caption) && /без модели/.test(r.peplum.caption), `${id}: подпись фото баски не содержит названия/пометки «без модели»`);
    ok(r.peplum && /Снимков:\s*2/.test(r.peplum.note), `${id}: счётчик снимков после включения баски: «${r.peplum?.note}»`);
    ok(r.pieces && (r.pieces.match(/Баска функциональная/g) || []).length >= 4, `${id}: в деталях и крое нет всех деталей баски`);
    ok(r.afterOff && r.afterOff.checked === false && /Нет/.test(r.afterOff.text), `${id}: после снятия галочка не выключилась`);
    ok(r.backPhoto && r.backPhoto.ok, `${id}: после снятия галочки не вернулось исходное фото`);
    ok(r.afterOffThumbs === 0, `${id}: после снятия галочки остались миниатюры (${r.afterOffThumbs})`);
    ok(r.afterOffMatch && /Точное совпадение/.test(r.afterOffMatch), `${id}: после снятия галочки пропала пометка точного совпадения`);
    ok(r.piecesOff && !/Баска функциональная/.test(r.piecesOff), `${id}: после снятия галочки детали баски остались в списке`);
    console.log(`${id}: фото ${photoKey} → 1 снимок; с баской → 2 снимка (med_peplum_functional); детали +4; после снятия — снова 1`);
  }
}

const realErrors = errors.filter((e) => !/favicon/.test(e));
ok(realErrors.length === 0, `ошибки в консоли: ${realErrors.slice(0, 3).join(' | ')}`);
ws.close(); cleanup();
if (fails.length) {
  console.log(`✗ смоук медицинского раздела не пройден (${fails.length}):`);
  for (const f of fails.slice(0, 40)) console.log('  • ' + f);
  fs.writeFileSync(path.join(root, '.cache', 'smoke-medical-result.json'), JSON.stringify({ fails, results }, null, 2));
  process.exit(1);
}
console.log('✓ медицинский раздел: 6 карточек; галочка «Баска функциональная» добавляет 4 детали и второе фото без модели; после снятия остаётся исходное фото');
process.exit(0);
