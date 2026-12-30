// SVG-вывод: сцена → строка SVG (экран и файл .svg), быстрая миниатюра для карточек.
//
//   sceneToSVG(scene, { background, units = true, screen = false, lineScale = 1, colors = 'role' | 'print' })
//       units — добавить width/height в сантиметрах (файл печатается 1:1); screen — линии постоянной толщины в пикселях
//       (vector-effect: non-scaling-stroke) — для экрана; lineScale — множитель толщин (для картинок-проверок);
//       colors: 'role' — цвета по назначению линий (#1f1f1f крой, #666 шов, #2a7a4b нить, #b3261e вытачки, #333 подписи),
//               'print' — как в сцене (чёрный).
//   previewSvg(result, { withSA, layout, header, schematic, background, screen = true, withScene }) → { svg, width, height, pieces }
//       единицы viewBox — сантиметры, фон прозрачный.
//   thumbnailSvg(result, { size = 160 }) → строка SVG: только контуры деталей, stroke="currentColor", без текста.

import { buildScene, ROLE_COLORS } from './scene.js';
import { compactLayout } from './layout.js';

const num = (v) => {
  const r = Math.round(v * 1000) / 1000;
  return String(Object.is(r, -0) ? 0 : r);
};

function dStr(d) {
  let s = '';
  for (const c of d) {
    s += c[0];
    for (let i = 1; i < c.length; i++) s += (i > 1 ? ' ' : '') + num(c[i]);
  }
  return s;
}

// толщины линий на экране (px) по назначению
const SCREEN_W = { cut: 1.6, stitch: 1, fold: 1.1, grain: 1.2, dart: 1, guide: 1, notch: 1.5, dot: 1.2, dim: 0.9, hdr: 1.2, label: 1 };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function sceneToSVG(scene, o = {}) {
  const { background = null, units = true, screen = false, lineScale = 1, colors = 'role', title = '' } = o;
  const k = Math.min(30, Math.max(4, 1100 / (scene.width || 100))); // условное число px на см — для штрихов на экране
  const color = (p, c) => (colors === 'role' ? ROLE_COLORS[p.role] || c : c);
  // группы: подряд идущие примитивы одной детали
  const groups = [];
  for (const p of scene.prims) {
    const key = p.pid ?? '';
    const g = groups[groups.length - 1];
    if (g && g.key === key) g.list.push(p);
    else groups.push({ key, list: [p] });
  }
  let body = '';
  for (const g of groups) {
    // внутри группы — по стилям (в порядке первого появления)
    const buckets = new Map();
    for (const p of g.list) {
      const key = `${p.role}|${p.stroke ? 1 : 0}|${p.fill ? 1 : 0}|${p.w}|${p.dash ? p.dash.join(',') : ''}|${p.cap}|${p.join}`;
      let b = buckets.get(key);
      if (!b) { b = { p, d: '' }; buckets.set(key, b); }
      b.d += dStr(p.d);
    }
    let inner = '';
    for (const { p, d } of buckets.values()) {
      let a = `d="${d}"`;
      if (p.fill) a += ` fill="${color(p, p.fill)}"`;
      else a += ' fill="none"';
      if (p.stroke) {
        const w = screen ? (SCREEN_W[p.role] ?? 1) * lineScale * Math.max(1, p.w / 0.02 > 1.5 ? 1.3 : 1) : p.w * lineScale;
        a += ` stroke="${color(p, p.stroke)}" stroke-width="${num(w)}"`;
        if (p.dash) a += ` stroke-dasharray="${p.dash.map((v) => num(screen ? Math.max(v * k, 0.6) : v)).join(' ')}"`;
        if (p.cap && p.cap !== 'butt') a += ` stroke-linecap="${p.cap}"`;
        if (p.join && p.join !== 'miter') a += ` stroke-linejoin="${p.join}"`;
        if (screen) a += ' vector-effect="non-scaling-stroke"';
      }
      inner += `<path ${a}/>`;
    }
    body += g.key ? `<g data-id="${esc(g.key)}">${inner}</g>` : `<g class="hdr">${inner}</g>`;
  }
  const W = num(scene.width), H = num(scene.height);
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"`;
  if (units) svg += ` width="${W}cm" height="${H}cm"`;
  svg += ' preserveAspectRatio="xMidYMin meet">';
  if (title) svg += `<title>${esc(title)}</title>`;
  svg += '<desc>Создано в программе «КройКрафт». Автор программы: Козлов Кирилл Витальевич.</desc>';
  if (background) svg += `<rect width="${W}" height="${H}" fill="${esc(background)}"/>`;
  return `${svg}${body}</svg>`;
}

/** SVG для экрана: единицы viewBox — см, фон прозрачный, линии постоянной толщины. */
export function previewSvg(result, opts = {}) {
  const { background = null, screen = true, units = false, lineScale = 1, colors = 'role', withScene = false, ...sceneOpts } = opts;
  const scene = buildScene(result, sceneOpts);
  const svg = sceneToSVG(scene, { background, screen, units, lineScale, colors, title: result.model?.name });
  const out = {
    svg,
    width: scene.width,
    height: scene.height,
    pieces: scene.pieces.map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, w: p.w, h: p.h, rot: p.rot, schematic: p.schematic })),
    warnings: scene.warnings,
  };
  if (withScene) out.scene = scene;
  return out;
}

/** Миниатюра: контуры деталей (по готовой линии шва) в компактной раскладке, без текста. */
export function thumbnailSvg(result, { size = 160, strokeWidth = 1.5, pad = 6 } = {}) {
  const polys = [];
  for (const pc of result.pieces || []) {
    let pts;
    try { pts = pc.outline(); } catch { continue; }
    if (!pts || pts.length < 3) continue;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    polys.push({ pts, minX, minY, w: maxX - minX, h: maxY - minY });
  }
  const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round">`;
  if (!polys.length) return `${head}</svg>`;
  const area = polys.reduce((s, p) => s + p.w * p.h, 0);
  const gap = Math.max(1.5, Math.sqrt(area) * 0.06);
  const L = compactLayout(polys.map((p, i) => ({ id: i, w: p.w, h: p.h })), gap);
  const sc = (size - 2 * pad) / Math.max(L.width, L.height, 1e-6);
  const ox = (size - L.width * sc) / 2, oy = (size - L.height * sc) / 2;
  let d = '';
  polys.forEach((p, i) => {
    const pl = L.placements[i];
    let last = null;
    let s = '';
    for (const q of p.pts) {
      const x = ox + (pl.x + q.x - p.minX) * sc, y = oy + (pl.y + q.y - p.minY) * sc;
      if (last && Math.abs(x - last[0]) + Math.abs(y - last[1]) < 0.6) continue;
      s += `${last ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      last = [x, y];
    }
    d += `${s}Z`;
  });
  return `${head}<path d="${d}" vector-effect="non-scaling-stroke"/></svg>`;
}
