// Безопасная загрузка моделей для тестов и инструментов: каждое семейство импортируется отдельно,
// поэтому ошибка в одном файле не мешает остальным. Дополнительные файлы моделей: EXTRA_MODELS=путь1,путь2
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { registerModels } from '../src/registry.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, '../src/models');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'index.js' && f !== 'new-models.js').sort();
const extra = (process.env.EXTRA_MODELS || '').split(',').map((s) => s.trim()).filter(Boolean).map((p) => path.resolve(p));
const all = [];
const failed = [];
for (const f of [...files.map((f) => path.join(dir, f)), ...extra]) {
  try {
    const mod = await import(pathToFileURL(f).href);
    const list = mod.default;
    const tag = /^x-.*\.js$/.test(path.basename(f)) ? { since: '1.5.0' } : {}; // как в new-models.js
    if (Array.isArray(list)) all.push(...list.map((m) => ({ ...tag, ...m })));
    else if (list) all.push({ ...tag, ...list });
  } catch (e) {
    failed.push(path.basename(f));
    console.error(`⚠ Не удалось загрузить ${path.basename(f)}: ${e.message}`);
  }
}
registerModels(all);
export const loadedModels = all;
export const failedFamilies = failed;
