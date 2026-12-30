// Смоук-тест интерфейса в настоящем Chrome (по протоколу DevTools, без зависимостей).
// Открывает dist/index.html, обходит ВСЕ модели × аудитории и проверяет:
//   чертёж и список деталей построились, вкладка «Фото» показывает снимок (файл из dist/photos/),
//   в консоли нет ошибок; затем: скачивание PDF «целиком», PDF для А4, SVG, «База знаний»,
//   «Подбор ткани» (все модели), «О программе».
// В конце — проверка офлайн: сеть выключена, снимки всё равно открываются из dist/photos/,
// а dist/browser.html отдельным файлом (без папки photos/) показывает снимки из самого файла.
// Запуск: node tests/smoke-ui.mjs   (предварительно: node tools/build.mjs). Нет Chrome/Edge — тест пропускается.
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
if (!chrome) { console.log('Chrome/Edge не найден — смоук-тест интерфейса пропущен'); process.exit(0); }

const port = 9300 + Math.floor(Math.random() * 500);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'vyk-smoke-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--window-size=1400,900', '--no-first-run', '--no-sandbox', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cleanup = () => { try { proc.kill(); } catch {} try { fs.rmSync(prof, { recursive: true, force: true }); } catch {} };
process.on('exit', cleanup);

let tabs;
for (let i = 0; i < 60; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch {} await sleep(250); }
if (!tabs) { console.error('Chrome не запустился'); process.exit(1); }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = {}; const errors = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error ' + m.params.args.map((a) => a.value || a.description).join(' '));
};
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable'); await send('Page.enable');
await send('Page.navigate', { url: pathToFileURL(dist).href });
await sleep(3000);
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'ошибка выполнения');
  return r.result.result.value;
};

const sweep = `
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// снимок читается из файла (dist/photos/…) — ждём загрузку, а не фиксированные 50 мс
const waitImg=async(ms=2000)=>{const t=Date.now();for(;;){const i=document.querySelector('#photo-stage img');if(i&&i.naturalWidth>0)return i;if(Date.now()-t>ms)return i;await sleep(50);}};
const res={checked:0,bad:[],noOwnPhoto:0};
const nSec=document.querySelectorAll('#section-switch button').length;
for(let s=0;s<nSec;s++){
  document.querySelectorAll('#section-switch button')[s].click();await sleep(250);
  const nAud=document.querySelectorAll('#aud-switch button').length||1;
  for(let a=0;a<nAud;a++){
    const ab=document.querySelectorAll('#aud-switch button')[a]; if(ab&&ab.offsetParent!==null){ab.click();await sleep(200);}
    document.querySelectorAll('#cat-chips .chip')[0]?.click();await sleep(120);
    const n=document.querySelectorAll('#model-grid .card').length;
    for(let i=0;i<n;i++){
      const cards=document.querySelectorAll('#model-grid .card');if(!cards[i])break;
      const label=cards[i].innerText.replace(/\\s+/g,' ').slice(0,40);
      cards[i].click();await sleep(220);
      const name=document.getElementById('build-name')?.textContent;
      const svg=document.querySelector('#tab-view svg');
      const pieces=document.querySelectorAll('#pieces-list tr').length;
      document.querySelector('[data-tab="view3d"]').click();
      const img=await waitImg(2000);
      const imgOk=!!(img&&img.naturalWidth>0);
      const cap=document.querySelector('#photo-stage .photo-caption')?.innerText||'';
      if(!/Фото этой модели|Точное совпадение|Похожее/.test(cap)) res.noOwnPhoto++;
      document.querySelector('[data-tab="view"]').click();
      res.checked++;
      if(!name||!svg||pieces<2||!imgOk) res.bad.push({s,a,label,name,svg:!!svg,pieces,imgOk});
      document.getElementById('btn-back').click();await sleep(80);
    }
  }
}
return res;`;
const t0 = Date.now();
const r1 = await ev(sweep);
console.log(`Интерфейс: обойдено ${r1.checked} карточек (раздел × аудитория × модель) за ${((Date.now() - t0) / 1000).toFixed(0)} с; без своего фото модели: ${r1.noOwnPhoto}`);

const rest = await ev(`
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const out={};
const blobs=[];const orig=URL.createObjectURL;URL.createObjectURL=b=>{blobs.push(b);return orig.call(URL,b)};
document.querySelectorAll('#model-grid .card')[0].click();await sleep(1500);
document.getElementById('btn-full').click();await sleep(2500);
document.getElementById('btn-svg').click();await sleep(800);
[...document.querySelectorAll('button')].find(b=>/для печати на А4/.test(b.textContent))?.click();await sleep(4500);
out.blobs=[];
for(const b of blobs){const t=new Uint8Array(await b.arrayBuffer());out.blobs.push({type:b.type,size:b.size,head:new TextDecoder().decode(t.slice(0,5))});}
document.querySelector('[data-tab="view3d"]').click();await sleep(300);
out.bgs=document.querySelectorAll('.photo-bg').length;
document.querySelector('.photo-main img')?.click();await sleep(250);
out.zoomOpen=!!document.querySelector('.photo-full');document.querySelector('.photo-full')?.click();await sleep(150);
out.zoomClosed=!document.querySelector('.photo-full');
document.getElementById('btn-back').click();await sleep(200);
document.getElementById('nav-kb').click();await sleep(500);
out.kbCards=document.querySelectorAll('#kb-list > *').length;
document.getElementById('nav-online').click();await sleep(500);
const sel=document.getElementById('on-model');out.onModels=sel.options.length;
let bad=0;
for(let i=0;i<sel.options.length;i++){sel.selectedIndex=i;sel.dispatchEvent(new Event('change'));await sleep(40);
  const t=document.getElementById('on-result').innerText;if(!/м при ширине|Нужно|≈/.test(t))bad++;}
out.onBad=bad;
document.getElementById('btn-about').click();await sleep(300);
out.about=document.getElementById('modal-body').innerText.length;
return out;`);

// ── офлайн: сеть выключена, снимки должны читаться из файлов ──
await send('Network.enable');
await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
const openPhoto = `
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const waitImg=async(ms=3000)=>{const t=Date.now();for(;;){const i=document.querySelector('#photo-stage img');if(i&&i.naturalWidth>0)return {ok:true,w:i.naturalWidth,src:i.getAttribute('src')};if(Date.now()-t>ms)return {ok:false,src:i?i.getAttribute('src'):null};await sleep(50);}};
const cards=document.querySelectorAll('#model-grid .card');
if(!cards.length) return {ok:false,reason:'нет карточек моделей'};
cards[Math.floor(cards.length/2)].click();await sleep(300);
document.querySelector('[data-tab="view3d"]').click();
return await waitImg(3000);`;

await send('Page.navigate', { url: pathToFileURL(dist).href });
await sleep(2500);
const offApp = await ev(openPhoto);

let offBrowser = { ok: null, reason: 'нет dist/browser.html' };
const browserFile = path.join(root, 'dist', 'browser.html');
const solo = fs.mkdtempSync(path.join(os.tmpdir(), 'vyk-solo-'));
if (fs.existsSync(browserFile)) {
  const one = path.join(solo, 'KroyKraft-Browser.html');
  fs.copyFileSync(browserFile, one);
  await send('Page.navigate', { url: pathToFileURL(one).href });
  await sleep(2500);
  offBrowser = await ev(openPhoto);
}
fs.rmSync(solo, { recursive: true, force: true });

const fails = [];
if (r1.bad.length) fails.push(`${r1.bad.length} карточек без чертежа/деталей/фото: ${JSON.stringify(r1.bad.slice(0, 5))}`);
if (rest.blobs.length < 3 || rest.blobs.some((b) => !b.size)) fails.push(`скачивание: ${JSON.stringify(rest.blobs)}`);
else {
  const heads = rest.blobs.map((b) => b.head);
  if (heads.filter((h) => h.startsWith('%PDF')).length < 2 || !heads.some((h) => h.startsWith('<svg'))) fails.push(`скачивание: ожидались 2 PDF и SVG, получено ${heads.join(', ')}`);
}
if (!rest.zoomOpen || !rest.zoomClosed) fails.push('увеличение фото не открывается/не закрывается');
if (rest.bgs < 2) fails.push('нет переключателя фона на вкладке «Фото»');
if (rest.kbCards < 50) fails.push(`база знаний: ${rest.kbCards} карточек`);
if (rest.onBad) fails.push(`«Подбор ткани»: ${rest.onBad} моделей без расчёта из ${rest.onModels}`);
if (rest.about < 100) fails.push('«О программе» пустое');
if (!offApp.ok) fails.push(`офлайн: снимок из dist/photos не открылся (${offApp.src || offApp.reason || 'нет img'})`);
else if (!String(offApp.src || '').includes('photos/')) fails.push(`офлайн: снимок взят не из dist/photos (${offApp.src})`);
if (!offBrowser.ok) fails.push(`офлайн: dist/browser.html без папки photos не показал снимок (${offBrowser.src || offBrowser.reason})`);
else if (!String(offBrowser.src || '').startsWith('data:image/webp')) fails.push(`офлайн: dist/browser.html взял снимок не из самого файла (${String(offBrowser.src).slice(0, 40)}…)`);
const real = errors.filter((e) => !/favicon/.test(e));
if (real.length) fails.push(`ошибки в консоли: ${real.slice(0, 3).join(' | ')}`);
console.log(`Скачивание: ${rest.blobs.map((b) => `${b.head.trim()} ${(b.size / 1024).toFixed(0)} КБ`).join(', ')}; «Подбор ткани»: ${rest.onModels} моделей, без расчёта ${rest.onBad}`);
console.log(`Офлайн: dist/index.html — снимок ${offApp.ok ? 'открылся' : 'НЕ открылся'} (${String(offApp.src || '').slice(0, 24)}…); dist/browser.html без папки photos — ${offBrowser.ok ? 'открылся из самого файла' : 'НЕ открылся'}`);
ws.close(); cleanup();
if (fails.length) { console.log('✗ смоук-тест интерфейса НЕ пройден:\n  - ' + fails.join('\n  - ')); process.exit(1); }
console.log('✓ интерфейс работает: все модели открываются, фото показываются, PDF/SVG скачиваются, подбор ткани считает все модели');
process.exit(0);
