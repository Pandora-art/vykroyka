// АВТОГЕНЕРАЦИЯ: node tools/gen-new-models.mjs — не править вручную.
// Модели версии 1.5.0 (файлы src/models/x-*.js). Поле since помечает их для строгих тестов.
import x0 from './x-m1-b.js';
import x1 from './x-m1.js';
import x2 from './x-m2.js';
import x3 from './x-m3.js';
import x4 from './x-w1.js';
import x5 from './x-w2-b.js';
import x6 from './x-w2-c.js';
import x7 from './x-w2.js';
import x8 from './x-w3.js';

const list = [...x0, ...x1, ...x2, ...x3, ...x4, ...x5, ...x6, ...x7, ...x8];
export default list.map((m) => ({ since: '1.5.0', ...m }));
