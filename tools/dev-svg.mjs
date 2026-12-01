// Быстрый просмотр деталей в SVG (только для разработки; боевой вывод — в src/output).
import { offsetPoly, bbox, isClockwise } from '../src/core/poly.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function devSvg(pieces, opts = {}) {
  const { gap = 6, scale = 10, showSA = false, title = '' } = opts;
  // раскладка полками по ширине maxRow (см)
  const boxes = pieces.map((p) => p.bbox());
  const maxRow = opts.maxRow || 80;
  const pos = [];
  let cx = gap / 2, cy = gap / 2 + (title ? 4 : 0), rowH = 0, W = 0;
  boxes.forEach((b, i) => {
    if (cx > gap / 2 && cx + b.w + gap > maxRow) { cx = gap / 2; cy += rowH + gap + 3; rowH = 0; }
    pos.push({ x: cx - b.minX + 1, y: cy - b.minY + 2 });
    cx += b.w + gap; rowH = Math.max(rowH, b.h); W = Math.max(W, cx);
  });
  const H = cy + rowH + gap + 4;
  let g = '';
  pieces.forEach((pc, i) => {
    const b = boxes[i];
    const ox = pos[i].x, oy = pos[i].y;
    const T = (p) => `${((p.x + ox) * scale).toFixed(1)},${((p.y + oy) * scale).toFixed(1)}`;
    const poly = (pts, close) => `M${pts.map(T).join('L')}${close ? 'Z' : ''}`;
    const out = pc.outline();
    g += `<g>`;
    if (showSA) {
      const sa = pc.edges[0]?.sa ?? 1;
      const o = offsetPoly(out, isClockwise(out) ? -sa : sa, true);
      g += `<path d="${poly(o, true)}" fill="none" stroke="#c0392b" stroke-width="1"/>`;
    }
    g += `<path d="${poly(out, true)}" fill="#fbf1de" stroke="#111" stroke-width="1.2"/>`;
    // рёбра: подпись id в середине
    for (const e of pc.edges) {
      const m = e.pts[Math.floor(e.pts.length / 2)];
      g += `<text x="${T(m).split(',')[0]}" y="${T(m).split(',')[1]}" font-size="7" fill="#06c" text-anchor="middle">${esc(e.id)}</text>`;
    }
    for (const gd of pc.guides) {
      const dash = gd.style === 'dart' ? '' : gd.style === 'dot' ? 'stroke-dasharray="1 3"' : 'stroke-dasharray="6 4"';
      g += `<path d="${poly(gd.pts, false)}" fill="none" stroke="${gd.style === 'dart' ? '#d02' : '#555'}" stroke-width="0.8" ${dash}/>`;
    }
    for (const d of pc.dots) g += `<circle cx="${T(d.p).split(',')[0]}" cy="${T(d.p).split(',')[1]}" r="${d.r * scale}" fill="none" stroke="#111"/>`;
    for (const n of pc.notches) g += `<circle cx="${T(n.p).split(',')[0]}" cy="${T(n.p).split(',')[1]}" r="2.5" fill="#d02"/>`;
    for (const t of pc.texts) g += `<text x="${T(t.p).split(',')[0]}" y="${T(t.p).split(',')[1]}" font-size="${t.size * scale}" text-anchor="${t.anchor}" transform="rotate(${t.angle} ${T(t.p).replace(',', ' ')})">${esc(t.text)}</text>`;
    if (pc.grainLine) g += `<path d="${poly([pc.grainLine.a, pc.grainLine.b], false)}" stroke="#080" stroke-width="1.2" marker-end="url(#ar)" marker-start="url(#ar)"/>`;
    const cl = pc.cutLines().join('; ');
    g += `<text x="${((b.minX + ox) * scale).toFixed(1)}" y="${((b.maxY + oy + 1.6) * scale).toFixed(1)}" font-size="9" fill="#333">${esc(pc.name)} · ${esc(cl)} · ${b.w.toFixed(1)}×${b.h.toFixed(1)} см</text>`;
    g += `</g>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * scale}" height="${H * scale}" viewBox="0 0 ${W * scale} ${H * scale}"><defs><marker id="ar" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto"><path d="M0,0L6,3L0,6z" fill="#080"/></marker></defs><rect width="100%" height="100%" fill="#fff"/>${title ? `<text x="10" y="22" font-size="16" font-weight="bold">${esc(title)}</text>` : ''}${g}</svg>`;
}
