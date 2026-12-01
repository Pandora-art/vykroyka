// Проверка вывода: PDF «целиком», PDF «на листах А4» и SVG-предпросмотр для модели.
// node tools/render-sample.mjs <id> [--aud=women] [--size=46] [--param=длина=60] [--m=мерка=значение] [--noSA] [--pw=страница]
import './load-all.mjs';
import { buildPattern, getModel, modelAudiences } from '../src/registry.js';
import { SIZES } from '../src/measures/catalog.js';
import * as out from '../src/output/index.js';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const opt = (n, d) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : d; };
const model = getModel(id);
const aud = opt('aud', modelAudiences(model)[0]);
const size = Number(opt('size', { women: 46, men: 50, girls: 128, boys: 128 }[aud]));
const row = SIZES[aud].find((r) => r.size === size) || SIZES[aud][0];
const measures = { height: row.height, bust: row.bust, waist: row.waist, hip: row.hip };
for (const a of args) { const m = /^--m=(\w+)=(.+)$/.exec(a); if (m) measures[m[1]] = Number(m[2]); }
const params = {};
for (const a of args) { const m = /^--param=(\w+)=(.+)$/.exec(a); if (m) params[m[1]] = isNaN(m[2]) ? m[2] : Number(m[2]); }
const withSA = !args.includes('--noSA');
const res = buildPattern(model, { audience: aud, measures, params });
const dir = '.cache/out';
fs.mkdirSync(dir, { recursive: true });
const base = path.join(dir, `${id}-${aud}${size}`);
const t0 = Date.now();
const pv = out.previewSvg(res, { withSA, screen: false, lineScale: 1.6, background: '#ffffff' });
fs.writeFileSync(`${base}.svg`, pv.svg);
const ti = out.tileInfo(res, { withSA });
const full = await out.makeFullPdf(res, { withSA, rollWidth: Number(opt('roll', 90)) });
fs.writeFileSync(`${base}-full.pdf`, full.bytes);
const til = await out.makeTiledPdf(res, { withSA });
fs.writeFileSync(`${base}-a4.pdf`, til.bytes);
const ms = Date.now() - t0;
console.log(`Модель: ${model.name} (размер ${size})`);
console.log(`  SVG ${(pv.svg.length / 1024).toFixed(0)} КБ, ${pv.width.toFixed(1)}×${pv.height.toFixed(1)} см`);
console.log(`  «Целиком»: ${full.widthCm.toFixed(0)}×${full.heightCm.toFixed(0)} см, ${(full.bytes.length / 1024).toFixed(0)} КБ${full.warnings.length ? ' ⚠ ' + full.warnings.join('; ') : ''}`);
console.log(`  «На А4»: ${til.pages} стр. (титул + ${til.sheetPages} листов), сетка ${til.cols}×${til.rows}, ${(til.bytes.length / 1024).toFixed(0)} КБ`);
console.log(`  tileInfo: ${ti.pages} листов; время ${ms} мс`);
console.log(`  файлы: ${base}.svg, ${base}-full.pdf, ${base}-a4.pdf`);
