// PDF выкройки: одна страница «целиком» (масштаб 1:1) и разбивка на листы А4 для склейки.
//
//   await makeFullPdf(result, { withSA=true, rollWidth=90, title })  → Uint8Array  (1 страница размером с раскладку)
//   await makeTiledPdf(result, { withSA=true })                      → { bytes, pages, cols, rows }
//   tileInfo(result, { withSA=true })                                → { pages, cols, rows, widthCm, heightCm, scene, cells }
//
// Печать А4: лист 210×297 мм, поле 1 см, рабочая плитка 19×27 см; листы стыкуются встык.
// На каждом листе — метки реза по углам, ромбики совмещения на серединах сторон, подпись листа («B2»),
// подсказки соседей («→ B3») и номер листа. Первая страница — титул: что это, мерки, список деталей,
// схема сборки, квадрат 5×5 см для проверки масштаба и инструкция по склейке.
//
// Весь текст рисуется контурами букв (шрифты ОС не нужны), поэтому кириллица печатается одинаково на любом компьютере.

import { PdfWriter, A4_W_PT, A4_H_PT, PT_PER_CM, MAX_PAGE_PT, num } from './pdf-writer.js';
import { buildScene, fmt } from './scene.js';
import { textPaths, measureText, wrapText } from './font.js';
import { A4_W, A4_H } from './layout.js';
import { MEASURES } from '../measures/catalog.js';

const MARGIN = 1; // поле листа А4, см
const TILE_W = A4_W; // 19 см
const TILE_H = A4_H; // 27 см

const BLACK = '#000000';
const GRAY = '#6b6b6b';
const LIGHT = '#b9b9b9';

// ───────────── вспомогательное рисование ─────────────

/** Ограничивающий прямоугольник примитива сцены (по опорным точкам). */
export function primBox(p) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of p.d) {
    for (let i = 1; i < c.length; i += 2) {
      const x = c[i], y = c[i + 1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minX)) return null;
  const pad = (p.w || 0) / 2 + 0.05;
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

export const boxHit = (b, r) => !!b && b.maxX >= r.x0 && b.minX <= r.x1 && b.maxY >= r.y0 && b.minY <= r.y1;

/** Один примитив сцены → страница (единицы — см, Y вниз). */
export function drawPrim(page, p, dx = 0, dy = 0) {
  const hasStroke = !!p.stroke && p.w > 0;
  const hasFill = !!p.fill;
  if (!hasStroke && !hasFill) return;
  page.scenePath(p.d, dx, dy);
  if (hasFill) page.fillColor(p.fill);
  if (hasStroke) {
    page.strokeColor(p.stroke);
    page.lineWidth(p.w, 0.03); // не тоньше ~0,01 мм, иначе принтер «съедает» линию
    page.dash(p.dash || null);
    page.cap(p.cap || 'butt');
    page.join(p.join || 'miter');
  }
  if (hasFill && hasStroke) page.B();
  else if (hasFill) page.f();
  else page.S();
  page._gs.lw = ''; // после S состояние сохраняется, но пусть совпадёт по значению
}

/** Примитивы сцены, попавшие в прямоугольник (для постраничной печати). */
export function drawSceneInRect(page, scene, rect, dx = 0, dy = 0) {
  page.q();
  page.clipRect(rect.x0, rect.y0, rect.x1 - rect.x0, rect.y1 - rect.y0);
  for (const p of scene.prims) {
    const b = p._b || (p._b = primBox(p));
    if (!boxHit(b, { x0: rect.x0 - dx, x1: rect.x1 - dx, y0: rect.y0 - dy, y1: rect.y1 - dy })) continue;
    drawPrim(page, p, dx, dy);
  }
  page.Q();
}

/** Плоский контур шрифта (['M',x,y,'L',x,y,'Q',cx,cy,x,y,'Z']) → путь PDF. */
function flatPath(page, cmds) {
  let cx = 0, cy = 0;
  for (let k = 0; k < cmds.length; ) {
    const op = cmds[k++];
    if (op === 'M') { page.m(cmds[k], cmds[k + 1]); cx = cmds[k]; cy = cmds[k + 1]; k += 2; }
    else if (op === 'L') { page.l(cmds[k], cmds[k + 1]); cx = cmds[k]; cy = cmds[k + 1]; k += 2; }
    else if (op === 'Q') {
      const qx = cmds[k], qy = cmds[k + 1], ex = cmds[k + 2], ey = cmds[k + 3];
      const c1x = cx + (2 / 3) * (qx - cx), c1y = cy + (2 / 3) * (qy - cy);
      const c2x = ex + (2 / 3) * (qx - ex), c2y = ey + (2 / 3) * (qy - ey);
      page.c(c1x, c1y, c2x, c2y, ex, ey);
      cx = ex; cy = ey;
      k += 4;
    } else if (op === 'C') {
      page.c(cmds[k], cmds[k + 1], cmds[k + 2], cmds[k + 3], cmds[k + 4], cmds[k + 5]);
      cx = cmds[k + 4]; cy = cmds[k + 5];
      k += 6;
    } else if (op === 'Z') {
      page.h();
    } else {
      // неизвестный оператор — на всякий случай пропускаем один аргумент
      k += 1;
    }
  }
}

/** Текст контурами (единицы — см; y — базовая линия, растёт вниз). */
export function drawText(page, str, { x = 0, y = 0, size = 0.4, bold = false, anchor = 'start', angle = 0, color = BLACK } = {}) {
  if (str === undefined || str === null || str === '') return;
  const paths = textPaths(String(str), { size, bold, anchor, angle, x, y });
  if (!paths.length) return;
  page.fillColor(color);
  for (const c of paths) flatPath(page, c);
  page.f();
}

/** Строка текста с ограничением ширины: возвращает высоту блока (см). */
export function drawParagraph(page, str, { x, y, size = 0.36, bold = false, color = BLACK, maxWidth = 17, lineGap = 1.35 }) {
  const lines = wrapText(String(str ?? ''), size, bold, maxWidth);
  let yy = y;
  for (const l of lines) {
    if (l) drawText(page, l, { x, y: yy, size, bold, color });
    yy += size * lineGap;
  }
  return yy - y;
}

/** Горизонтальная линия (см). */
export function hline(page, x0, x1, y, color = LIGHT, w = 0.02, dash = null) {
  page.strokeColor(color);
  page.lineWidth(w);
  page.dash(dash);
  page.m(x0, y).l(x1, y).S();
}

/** Квадрат проверки масштаба 5×5 см с подписью. */
export function drawScaleSquare(page, x, y, cm = 5, label = '5 см — проверьте масштаб') {
  page.strokeColor(BLACK);
  page.lineWidth(0.03);
  page.dash(null);
  page.rect(x, y, cm, cm).S();
  drawText(page, label, { x: x + cm / 2, y: y + cm + 0.42, size: 0.3, anchor: 'middle', color: GRAY });
}

/** Линейка 10 см с делениями. */
export function drawRuler(page, x, y, len = 10, color = GRAY) {
  page.strokeColor(color);
  page.lineWidth(0.025);
  page.dash(null);
  page.m(x, y).l(x + len, y).S();
  for (let i = 0; i <= len; i++) {
    const h = i % 5 === 0 ? 0.35 : i % 1 === 0 ? 0.2 : 0.12;
    page.m(x + i, y).l(x + i, y - h).S();
  }
  for (let i = 0; i <= len; i += 5) drawText(page, String(i), { x: x + i, y: y + 0.34, size: 0.24, anchor: 'middle', color });
}

// ───────────── сетка листов ─────────────

/** Какие плитки сетки содержат хоть один примитив: cells[r][c] = true. */
function fillCells(scene, cols, rows) {
  const cells = Array.from({ length: rows }, () => new Array(cols).fill(false));
  for (const p of scene.prims) {
    const b = p._b || (p._b = primBox(p));
    if (!b) continue;
    const c0 = Math.max(0, Math.floor(b.minX / TILE_W)), c1 = Math.min(cols - 1, Math.floor(b.maxX / TILE_W));
    const r0 = Math.max(0, Math.floor(b.minY / TILE_H)), r1 = Math.min(rows - 1, Math.floor(b.maxY / TILE_H));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cells[r][c] = true;
  }
  return cells;
}

/**
 * Раскладка по листам А4: перебирает число столбцов 1..6 и выбирает вариант с наименьшим числом НЕПУСТЫХ листов.
 * Быстро: только раскладка, без PDF.
 */
export function tileInfo(result, opts = {}) {
  const withSA = opts.withSA !== false;
  const maxCols = opts.maxCols ?? 6;
  let best = null;
  for (let cols = 1; cols <= maxCols; cols++) {
    const scene = buildScene(result, { withSA, layout: { mode: 'a4', cols }, header: false, schematic: opts.schematic });
    const nCols = Math.max(1, Math.ceil(scene.width / TILE_W - 1e-6));
    const rows = Math.max(1, Math.ceil(scene.height / TILE_H - 1e-6));
    const cells = fillCells(scene, nCols, rows);
    const count = cells.reduce((s, row) => s + row.filter(Boolean).length, 0);
    if (!best || count < best.pages || (count === best.pages && nCols * rows < best.cols * best.rows)) {
      best = { pages: count, cols: nCols, rows, cells, scene, widthCm: scene.width, heightCm: scene.height };
    }
  }
  return best;
}

const letter = (i) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? String(Math.floor(i / 26)) : '');
const tileName = (r, c) => `${letter(c)}${r + 1}`;

/** Метки реза и совмещения вокруг рабочей плитки (единицы — pt). */
function drawTileMarks(page, { left, top, right, bottom, label, neighbours, footerText }) {
  const L = 0.85 * PT_PER_CM; // длина метки
  const off = 0.12 * PT_PER_CM; // отступ от линии реза
  page.strokeColor(BLACK);
  page.lineWidth(0.35);
  page.dash(null);
  // уголки-«Г» снаружи каждого угла
  for (const [x, sx] of [[left, -1], [right, 1]]) {
    for (const [y, sy] of [[top, -1], [bottom, 1]]) {
      page.m(x + sx * off, y).l(x + sx * (off + L), y).S();
      page.m(x, y + sy * off).l(x, y + sy * (off + L)).S();
    }
  }
  // линия реза — тонкий пунктир по периметру (чтобы было видно, где отрезать)
  page.strokeColor(LIGHT);
  page.lineWidth(0.2);
  page.dash([3, 3]);
  page.rect(left, top, right - left, bottom - top).S();
  page.dash(null);
  // ромбики на серединах сторон — для совмещения с соседними листами
  const d = 0.22 * PT_PER_CM;
  const mid = (a, b) => (a + b) / 2;
  const diamond = (x, y) => {
    page.strokeColor(BLACK);
    page.lineWidth(0.4);
    page.m(x, y - d).l(x + d, y).l(x, y + d).l(x - d, y).h().S();
  };
  diamond(mid(left, right), top);
  diamond(mid(left, right), bottom);
  diamond(left, mid(top, bottom));
  diamond(right, mid(top, bottom));
  // подпись листа (крупно, в верхнем левом поле)
  drawText(page, label, { x: left, y: top - 0.42 * PT_PER_CM, size: 0.55 * PT_PER_CM, bold: true, color: BLACK });
  // подсказки соседей
  const s = 0.34 * PT_PER_CM;
  const cxs = mid(left, right);
  const cys = mid(top, bottom);
  if (neighbours.up) drawText(page, `↑ ${neighbours.up}`, { x: cxs, y: top - 0.16 * PT_PER_CM, size: s, anchor: 'middle', color: GRAY });
  if (neighbours.down) drawText(page, `↓ ${neighbours.down}`, { x: cxs, y: bottom + 0.5 * PT_PER_CM, size: s, anchor: 'middle', color: GRAY });
  if (neighbours.left) drawText(page, `← ${neighbours.left}`, { x: left - 0.16 * PT_PER_CM, y: cys, size: s, anchor: 'end', color: GRAY });
  if (neighbours.right) drawText(page, `${neighbours.right} →`, { x: right + 0.16 * PT_PER_CM, y: cys, size: s, anchor: 'start', color: GRAY });
  // нижняя строка
  if (footerText) drawText(page, footerText, { x: cxs, y: bottom + 0.78 * PT_PER_CM, size: 0.3 * PT_PER_CM, anchor: 'middle', color: GRAY });
}

/** Один лист с частью раскладки. */
function drawTilePage(page, scene, r, c, info, ctx) {
  const tileX = c * TILE_W;
  const tileY = r * TILE_H;
  page.setView(PT_PER_CM, (MARGIN - tileX) * PT_PER_CM, (MARGIN - tileY) * PT_PER_CM);
  drawSceneInRect(page, scene, { x0: tileX, y0: tileY, x1: tileX + TILE_W, y1: tileY + TILE_H });
  page.setView(1, 0, 0);
  const left = MARGIN * PT_PER_CM;
  const top = MARGIN * PT_PER_CM;
  const right = (MARGIN + TILE_W) * PT_PER_CM;
  const bottom = (MARGIN + TILE_H) * PT_PER_CM;
  const nb = {};
  if (r > 0 && info.cells[r - 1][c]) nb.up = tileName(r - 1, c);
  if (r + 1 < info.rows && info.cells[r + 1][c]) nb.down = tileName(r + 1, c);
  if (c > 0 && info.cells[r][c - 1]) nb.left = tileName(r, c - 1);
  if (c + 1 < info.cols && info.cells[r][c + 1]) nb.right = tileName(r, c + 1);
  drawTileMarks(page, {
    left, top, right, bottom,
    label: tileName(r, c),
    neighbours: nb,
    footerText: `Лист ${ctx.pageNo} из ${ctx.total} · ${ctx.title}`,
  });
}

// ───────────── титульная страница ─────────────

const AUD_NAMES = { women: 'женская модель', men: 'мужская модель', girls: 'для девочки', boys: 'для мальчика' };

/** Список строк «мерка: значение» для титула. */
function measureLines(result) {
  const mm = MEASURES || {};
  const ids = [
    ['height', 'Рост'], ['bust', 'Обхват груди'], ['waist', 'Обхват талии'], ['hip', 'Обхват бёдер'],
    ['neck', 'Обхват шеи'], ['shoulder', 'Длина плеча'], ['backLength', 'Длина спины до талии'],
    ['frontLength', 'Длина переда до талии'], ['armLength', 'Длина руки'], ['rise', 'Высота сидения'],
    ['waistToHip', 'Талия — бёдра'], ['inseam', 'Длина ноги по внутр. шву'],
  ];
  const need = new Set(result.model?.measures || []);
  const out = [];
  for (const [id, fallback] of ids) {
    if (!need.has(id)) continue;
    const v = result.m?.[id];
    if (!Number.isFinite(v)) continue;
    const label = mm[id]?.label || fallback;
    out.push(`${label}: ${fmt(v, 1)} см${result.auto?.[id] ? ' (авто)' : ''}`);
  }
  return out;
}

function paramLines(result) {
  const out = [];
  for (const d of result.model?.params || []) {
    const v = result.p?.[d.id];
    if (v === undefined) continue;
    if (d.type === 'select') {
      const o = (d.options || []).find((x) => String(x.value) === String(v));
      out.push(`${d.label}: ${o ? o.label : v}`);
    } else if (d.type === 'bool') {
      out.push(`${d.label}: ${v ? 'да' : 'нет'}`);
    } else {
      out.push(`${d.label}: ${fmt(Number(v), 1)}${d.unit === 'см' ? ' см' : d.unit ? ' ' + d.unit : ''}`);
    }
  }
  return out;
}

/** Схема сборки: сетка листов в уменьшенном виде с силуэтами деталей. */
function drawAssemblyMap(page, info, x, y, maxW, maxH) {
  const s = Math.min(maxW / info.widthCm, maxH / info.heightCm);
  const w = info.widthCm * s;
  const h = info.heightCm * s;
  // фон листов
  for (let r = 0; r < info.rows; r++) {
    for (let c = 0; c < info.cols; c++) {
      const empty = !info.cells[r][c];
      page.fillColor(empty ? '#f2f2f2' : '#ffffff');
      page.rect(x + c * TILE_W * s, y + r * TILE_H * s, TILE_W * s, TILE_H * s).f();
      page.strokeColor(empty ? '#c9c9c9' : '#8a8a8a');
      page.lineWidth(0.02);
      page.dash(empty ? [0.08, 0.08] : null);
      page.rect(x + c * TILE_W * s, y + r * TILE_H * s, TILE_W * s, TILE_H * s).S();
      page.dash(null);
      if (!empty && TILE_W * s > 1.1) {
        drawText(page, tileName(r, c), {
          x: x + c * TILE_W * s + 0.14, y: y + r * TILE_H * s + 0.42, size: Math.min(0.3, 0.22 / s * 0.6 + 0.12), color: '#555555',
        });
      }
    }
  }
  // силуэты деталей
  page.strokeColor('#3355aa');
  page.lineWidth(0.02);
  page.dash(null);
  for (const p of info.scene.pieces) {
    page.rect(x + p.x * s, y + p.y * s, p.w * s, p.h * s).S();
  }
  return { w, h: info.rows * TILE_H * s };
}

/** Первая страница PDF-выкройки: что это, мерки, детали, схема склейки, инструкция. */
export function drawTitlePage(page, result, info, opts = {}) {
  page.setView(PT_PER_CM, MARGIN * PT_PER_CM, MARGIN * PT_PER_CM);
  const W = TILE_W;
  const model = result.model || {};
  let y = 0.8;
  drawText(page, model.name || 'КройКрафт', { x: 0, y, size: 0.62, bold: true });
  y += 0.62;
  const sub = `${AUD_NAMES[result.aud] || 'выкройка'} · распечатайте и склейте листы А4 · всего листов: ${info.pages + 1}`;
  drawText(page, sub, { x: 0, y, size: 0.3, color: GRAY });
  y += 0.5;
  if (model.summary) {
    y += drawParagraph(page, model.summary, { x: 0, y, size: 0.3, color: GRAY, maxWidth: W });
    y += 0.15;
  }
  hline(page, 0, W, y);
  y += 0.45;

  // мерки и параметры в две колонки
  const mLines = measureLines(result);
  const pLines = paramLines(result);
  const y0 = y;
  drawText(page, 'Мерки', { x: 0, y, size: 0.34, bold: true });
  y += 0.42;
  for (const l of mLines.slice(0, 10)) {
    drawText(page, l, { x: 0, y, size: 0.29, color: '#222222' });
    y += 0.34;
  }
  let y2 = y0 + 0.42;
  drawText(page, 'Параметры модели', { x: W / 2, y: y0, size: 0.34, bold: true });
  for (const l of pLines.slice(0, 10)) {
    drawText(page, l, { x: W / 2, y: y2, size: 0.29, color: '#222222' });
    y2 += 0.34;
  }
  y = Math.max(y, y2) + 0.15;
  hline(page, 0, W, y);
  y += 0.45;

  // детали кроя
  drawText(page, 'Детали кроя', { x: 0, y, size: 0.34, bold: true });
  y += 0.42;
  for (const pc of result.pieces || []) {
    const size = pc.size();
    const cut = pc.cutLines().join('; ');
    drawText(page, pc.name, { x: 0, y, size: 0.3, bold: true });
    drawText(page, `${cut} · ${fmt(size.w, 1)} × ${fmt(size.h, 1)} см`, { x: W * 0.44, y, size: 0.28, color: '#333333' });
    y += 0.36;
    if (y > 16.5) break;
  }
  y += 0.1;
  hline(page, 0, W, y);
  y += 0.45;

  // схема сборки
  drawText(page, 'Схема сборки листов', { x: 0, y, size: 0.34, bold: true });
  y += 0.42;
  const mapH = Math.min(7.2, 27 - y - 6.2);
  const maxW = Math.min(W, 17);
  let mapBottom = y;
  if (info.pages > 1) {
    const m = drawAssemblyMap(page, info, 0.2, y, maxW, Math.max(2, mapH));
    mapBottom = y + m.h;
    drawText(page, 'Буква — столбец, цифра — ряд. Пустые листы (серые) печатать не нужно.', {
      x: 0.2, y: mapBottom + 0.42, size: 0.26, color: GRAY,
    });
    mapBottom += 0.6;
  } else {
    drawText(page, 'Выкройка целиком помещается на одном листе — склеивать не нужно.', { x: 0.2, y: y + 0.1, size: 0.28, color: GRAY });
    mapBottom = y + 0.5;
  }
  y = mapBottom + 0.25;

  // квадрат масштаба и инструкция
  hline(page, 0, W, y);
  y += 0.5;
  drawScaleSquare(page, 0.2, y, 5, '5 см — проверьте масштаб');
  const ix = 6.2;
  let iy = y + 0.05;
  const instr = [
    '1. В окне печати выберите масштаб 100 % («Фактический размер»), не «По размеру страницы».',
    '2. Проверьте квадрат: его сторона должна быть ровно 5 см (измерьте линейкой).',
    '3. Обрежьте поля по меткам-уголкам и пунктирным линиям реза.',
    '4. Склейте листы встык по схеме, совмещая ромбики на серединах сторон.',
    '5. Линия кроя — сплошная (по ней режем ткань). Пунктир — линия шва. Чёрточки — надсечки.',
  ];
  for (const l of instr) {
    iy += drawParagraph(page, l, { x: ix, y: iy, size: 0.28, color: '#222222', maxWidth: W - ix }) + 0.1;
  }
  y = Math.max(y + 5.6, iy) + 0.3;

  // как шить
  const info2 = model.info || {};
  if (y < 25.2 && (info2.fabrics || info2.notions || (info2.steps || []).length)) {
    hline(page, 0, W, y);
    y += 0.45;
    drawText(page, 'Как шить', { x: 0, y, size: 0.34, bold: true });
    y += 0.4;
    if (info2.fabrics) y += drawParagraph(page, `Ткани: ${info2.fabrics}`, { x: 0, y, size: 0.27, maxWidth: W }) + 0.12;
    if (info2.notions) y += drawParagraph(page, `Нужно: ${info2.notions}`, { x: 0, y, size: 0.27, maxWidth: W }) + 0.12;
    const steps = info2.steps || [];
    for (let i = 0; i < steps.length && y < 26.4; i++) {
      y += drawParagraph(page, `${i + 1}. ${steps[i]}`, { x: 0, y, size: 0.27, maxWidth: W }) + 0.1;
    }
  }
  return y;
}

// ───────────── публичные функции ─────────────

const pdfMeta = (result) => ({
  title: `${result.model?.name || 'КройКрафт'} — выкройка по меркам`,
  creator: 'КройКрафт — автор программы: Козлов Кирилл Витальевич',
  producer: 'КройКрафт',
  subject: 'Выкройка в масштабе 1:1',
  keywords: 'выкройка, шитьё, мерки, PDF',
});

/**
 * PDF «на листах А4»: титул + листы с метками склейки.
 * opts: { withSA, title }
 */
export async function makeTiledPdf(result, opts = {}) {
  const info = tileInfo(result, opts);
  const w = new PdfWriter(pdfMeta(result));
  const total = info.pages + 1;
  const title = result.model?.name || 'КройКрафт';
  const p0 = w.addPage(A4_W_PT, A4_H_PT);
  drawTitlePage(p0, result, info, opts);
  // нижняя строка на титуле
  p0.setView(PT_PER_CM, MARGIN * PT_PER_CM, MARGIN * PT_PER_CM);
  let pageNo = 2;
  for (let r = 0; r < info.rows; r++) {
    for (let c = 0; c < info.cols; c++) {
      if (!info.cells[r][c]) continue;
      const pg = w.addPage(A4_W_PT, A4_H_PT);
      drawTilePage(pg, info.scene, r, c, info, { pageNo, total, title });
      pageNo++;
    }
  }
  const bytes = await w.finish();
  return { bytes, pages: total, cols: info.cols, rows: info.rows, sheetPages: info.pages };
}

/**
 * PDF «целиком»: одна страница размером с раскладку, масштаб 1:1 (для плоттера/копицентра).
 * opts: { withSA, rollWidth=90 }
 */
export async function makeFullPdf(result, opts = {}) {
  const withSA = opts.withSA !== false;
  const maxCm = MAX_PAGE_PT / PT_PER_CM - 1; // 507 см с небольшим запасом
  let rollWidth = Math.max(40, Math.min(200, opts.rollWidth ?? 90));
  let scene = buildScene(result, { withSA, layout: { mode: 'roll', width: rollWidth }, header: opts.header !== false, schematic: opts.schematic });
  // если страница больше допустимого — расширяем рулон (детали встанут в несколько столбцов), масштаб не меняем
  for (let i = 0; i < 6 && (scene.width > maxCm || scene.height > maxCm); i++) {
    rollWidth = Math.min(400, rollWidth * 1.35);
    scene = buildScene(result, { withSA, layout: { mode: 'roll', width: rollWidth }, header: opts.header !== false, schematic: opts.schematic });
  }
  const warnings = [];
  let scale = 1;
  if (scene.width > maxCm || scene.height > maxCm) {
    scale = Math.min(maxCm / scene.width, maxCm / scene.height);
    warnings.push(`Раскладка больше лимита PDF — уменьшена до ${Math.round(scale * 100)} % (масштаб 1:1 не сохраняется).`);
  }
  const wPt = scene.width * PT_PER_CM * scale;
  const hPt = scene.height * PT_PER_CM * scale;
  const w = new PdfWriter(pdfMeta(result));
  const page = w.addPage(wPt, hPt);
  page.setView(PT_PER_CM * scale, 0, 0);
  drawSceneInRect(page, scene, { x0: 0, y0: 0, x1: scene.width, y1: scene.height });
  const bytes = await w.finish();
  return { bytes, widthCm: scene.width * scale, heightCm: scene.height * scale, scale, warnings };
}
