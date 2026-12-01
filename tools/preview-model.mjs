// Просмотр модели: node tools/preview-model.mjs <id> [--aud=women] [--size=46] [--param имя=значение ...] [--sa] [--cols=3] [--w=1600]
// Пишет SVG и PNG в .cache/preview/ и печатает размеры деталей и результаты проверок.
import './load-all.mjs';
import { buildPattern, getModel, evaluateMatches, evaluateChecks, modelAudiences } from '../src/registry.js';
import { SIZES } from '../src/measures/catalog.js';
import { devSvg } from './dev-svg.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--') && !a.includes('='));
const opt = (n, d) => { const a = args.find((x) => x.startsWith(`--${n}=`)); return a ? a.split('=')[1] : d; };
const model = getModel(id);
const aud = opt('aud', modelAudiences(model)[0]);
const defSize = { women: 46, men: 50, girls: 128, boys: 128 }[aud];
const size = Number(opt('size', defSize));
const row = SIZES[aud].find((r) => r.size === size);
const params = {};
for (const a of args) { const m = /^--param=(\w+)=(.+)$/.exec(a); if (m) params[m[1]] = isNaN(m[2]) ? (m[2] === 'true' ? true : m[2] === 'false' ? false : m[2]) : Number(m[2]); }
const measures = { height: row.height, bust: row.bust, waist: row.waist, hip: row.hip };
for (const a of args) { const m = /^--m=(\w+)=(.+)$/.exec(a); if (m) measures[m[1]] = Number(m[2]); }
const res = buildPattern(model, { audience: aud, measures, params, sa: Number(opt('sa', 1)) });
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '../.cache/preview');
fs.mkdirSync(dir, { recursive: true });
const base = path.join(dir, `${id}-${aud}-${size}${args.includes('--tag') ? '-' + opt('tag') : ''}`);
fs.writeFileSync(`${base}.svg`, devSvg(res.pieces, { showSA: args.includes('--sa'), title: `${model.name} — ${aud}, размер ${size}`, scale: Number(opt('scale', 10)) }));
execFileSync('python3', [path.join(here, 'svg2png.py'), `${base}.svg`, `${base}.png`, opt('w', '1600')], { stdio: 'inherit' });
console.log('Параметры:', JSON.stringify(res.p));
for (const pc of res.pieces) { const s = pc.size(); console.log(`  ${pc.id.padEnd(14)} ${pc.name.padEnd(22)} ${s.w.toFixed(1)}×${s.h.toFixed(1)} см  ${pc.cutLines().join('; ')}  ошибки: ${pc.validate().join(', ') || '—'}`); }
for (const r of evaluateMatches(res.pieces, res.matches)) console.log(`  ${r.ok ? '✓' : '✗'} шов ${r.label}: ${r.la.toFixed(1)} ↔ ${r.lb.toFixed(1)} (ожид. ${r.want.toFixed(1)})`);
for (const c of evaluateChecks(res.checks)) console.log(`  ${c.ok ? '✓' : '✗'} ${c.name}: ${c.got.toFixed(1)} (ожид. ${c.want.toFixed(1)})`);
console.log(`PNG: ${base}.png`);
