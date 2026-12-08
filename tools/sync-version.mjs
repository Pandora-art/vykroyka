#!/usr/bin/env node
// Приводит package.json к версии из файла VERSION (единый источник правды).
//   node tools/sync-version.mjs          — записать
//   node tools/sync-version.mjs --check  — только проверить (для CI), код 1 при расхождении
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readVersion } from './pack-common.mjs';

const v = readVersion();
if (!v || !/^\d+\.\d+\.\d+$/.test(v)) { console.error(`VERSION: ожидается X.Y.Z, найдено «${v}»`); process.exit(1); }
const file = path.join(ROOT, 'package.json');
const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
let bad = 0;
if (pkg.version !== v) {
  if (process.argv.includes('--check')) { console.error(`package.json ${pkg.version} ≠ VERSION ${v}`); bad++; }
  else { pkg.version = v; fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n'); console.log(`package.json → ${v}`); }
}
const lock = path.join(ROOT, 'package-lock.json');
if (fs.existsSync(lock)) {
  const l = JSON.parse(fs.readFileSync(lock, 'utf8'));
  if (l.version !== v || (l.packages?.[''] && l.packages[''].version !== v)) {
    if (process.argv.includes('--check')) { console.error(`package-lock.json не совпадает с VERSION ${v}`); bad++; }
    else { l.version = v; if (l.packages?.['']) l.packages[''].version = v; fs.writeFileSync(lock, JSON.stringify(l, null, 2) + '\n'); console.log(`package-lock.json → ${v}`); }
  }
}
const cl = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
if (!cl.includes(`## ${v} `) && !cl.includes(`## ${v}\n`)) { console.error(`CHANGELOG.md: нет записи про версию ${v}`); bad++; }
process.exit(bad ? 1 : 0);
