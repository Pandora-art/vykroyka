#!/usr/bin/env node
// Собирает src/models/new-models.js из всех файлов src/models/x-*.js (модели версии 1.5.0).
// Для браузерной сборки нужны статические импорты, поэтому список файлов генерируется этим скриптом.
//   node tools/gen-new-models.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/models');
const files = fs.readdirSync(dir).filter((f) => /^x-.*\.js$/.test(f)).sort();
const names = files.map((f, i) => ({ f, v: `x${i}` }));
const code = `// АВТОГЕНЕРАЦИЯ: node tools/gen-new-models.mjs — не править вручную.
// Модели версии 1.5.0 (файлы src/models/x-*.js). Поле since помечает их для строгих тестов.
${names.map(({ f, v }) => `import ${v} from './${f}';`).join('\n')}

const list = [${names.map(({ v }) => `...${v}`).join(', ')}];
export default list.map((m) => ({ since: '1.5.0', ...m }));
`;
fs.writeFileSync(path.join(dir, 'new-models.js'), code);
console.log(`new-models.js: ${files.length} файлов (${files.join(', ')})`);
