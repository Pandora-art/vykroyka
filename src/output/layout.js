// Раскладка деталей по ширине рулона (или по листам А4): «полочная» упаковка (shelf packing).
//
//   layoutBoxes(items, opts) → { width, height, cols, placements }
//     items: [{ id, w, h }] — ограничивающие прямоугольники деталей (см) ВМЕСТЕ с припусками, надсечками и подписями.
//     opts:
//       mode   'roll' (по умолчанию) | 'a4'
//       width  ширина рулона, см (mode 'roll'; по умолчанию 90)
//       cols   число столбцов листов А4 (mode 'a4'; ширина = cols × 19 см)
//       gap    зазор между деталями, см (по умолчанию 2)
//       margin поле вокруг раскладки, см (roll — 1; a4 — 0,5)
//       top    y, с которого начинается раскладка деталей (под заголовком); по умолчанию = margin
//     placements: [{ id, x, y, w, h, rot }] в порядке items; (w, h) — размеры ПОСЛЕ поворота (rot = true → на 90° по часовой).
//
// Правила: повороты на 90° — только если деталь не помещается в ширину рулона; если не помещается и так —
// рулон (или число столбцов А4) расширяется. Из нескольких порядков укладки берётся самый короткий.

export const A4_W = 19; // полезная ширина листа А4 (портрет, поля по 1 см), см
export const A4_H = 27;
export const DEFAULT_GAP = 2;

const EPS = 1e-9;

/** Параметры раскладки с умолчаниями. */
export function normalizeLayout(layout = {}) {
  const mode = layout.mode === 'a4' ? 'a4' : 'roll';
  const gap = Number.isFinite(layout.gap) ? layout.gap : DEFAULT_GAP;
  if (mode === 'a4') {
    const cols = Math.max(1, Math.round(layout.cols || 2));
    return { mode, cols, width: cols * A4_W, gap, margin: layout.margin ?? 0.5 };
  }
  const width = Number.isFinite(layout.width) && layout.width > 10 ? layout.width : 90;
  return { mode, cols: Math.ceil(width / A4_W), width, gap, margin: layout.margin ?? 1 };
}

// Первая подходящая полка (FFDH): детали по очереди, в каждую полку — слева направо.
function shelfPack(items, inner, gap, order) {
  const shelves = []; // { y, h, x }
  const pos = new Array(items.length);
  let bottom = 0;
  for (const i of order) {
    const it = items[i];
    let sh = null;
    for (const s of shelves) {
      if (s.x + it.w <= inner + EPS && it.h <= s.h + EPS) { sh = s; break; }
    }
    if (!sh) {
      // не влезла в высоту существующих полок — пробуем любую полку по ширине (она станет выше), иначе новая полка
      const y = shelves.length ? shelves[shelves.length - 1].y + shelves[shelves.length - 1].h + gap : 0;
      sh = { y, h: it.h, x: 0 };
      shelves.push(sh);
    }
    pos[i] = { x: sh.x, y: sh.y };
    sh.x += it.w + gap;
    bottom = Math.max(bottom, sh.y + it.h);
  }
  return { pos, bottom };
}

export function layoutBoxes(items, layout = {}) {
  const L = normalizeLayout(layout);
  const { gap, margin } = L;
  let W = L.width;
  let inner = W - 2 * margin;
  // сначала решаем, нужно ли расширять рулон: деталь не влезает ни прямо, ни повёрнутой
  let req = 0;
  for (const it of items) if (it.w > inner + EPS && it.h > inner + EPS) req = Math.max(req, Math.min(it.w, it.h));
  if (req > 0) {
    const need = req + 2 * margin;
    W = L.mode === 'a4' ? Math.ceil((need - EPS) / A4_W) * A4_W : Math.ceil(need * 10) / 10;
    inner = W - 2 * margin;
  }
  // поворот на 90° — только если деталь шире рулона
  const boxes = items.map((it) => ({ id: it.id, w: it.w, h: it.h, rot: false }));
  for (const b of boxes) {
    if (b.w > inner + EPS && b.h < b.w) {
      [b.w, b.h] = [b.h, b.w];
      b.rot = true;
    }
  }
  const idx = boxes.map((_, i) => i);
  const orders = [
    idx.slice().sort((a, b) => boxes[b].h - boxes[a].h || boxes[b].w - boxes[a].w || a - b),
    idx.slice().sort((a, b) => boxes[b].w - boxes[a].w || boxes[b].h - boxes[a].h || a - b),
    idx.slice().sort((a, b) => boxes[b].w * boxes[b].h - boxes[a].w * boxes[a].h || a - b),
    idx,
  ];
  let best = null;
  for (const o of orders) {
    const r = shelfPack(boxes, inner, gap, o);
    if (!best || r.bottom < best.bottom - 1e-6) best = r;
  }
  const y0 = L.top ?? layout.top ?? margin;
  const placements = boxes.map((b, i) => ({
    id: b.id,
    x: margin + best.pos[i].x,
    y: y0 + best.pos[i].y,
    w: b.w,
    h: b.h,
    rot: b.rot,
  }));
  const height = (boxes.length ? y0 + best.bottom : y0) + margin;
  return { width: W, height, cols: Math.ceil(W / A4_W - 1e-6), placements, margin, gap };
}

/**
 * Компактная раскладка для миниатюры: подбирает ширину так, чтобы общий прямоугольник был ближе к квадрату.
 * → { width, height, placements: [{ id, x, y, w, h }] } (без полей).
 */
export function compactLayout(items, gap) {
  if (!items.length) return { width: 1, height: 1, placements: [] };
  const maxW = Math.max(...items.map((i) => i.w));
  const area = items.reduce((s, i) => s + (i.w + gap) * (i.h + gap), 0);
  const side = Math.sqrt(area);
  const idx = items.map((_, i) => i).sort((a, b) => items[b].h - items[a].h || a - b);
  let best = null;
  for (const k of [0.8, 1, 1.2, 1.45, 1.8, 2.4]) {
    const W = Math.max(maxW, side * k);
    const r = shelfPack(items, W, gap, idx);
    let w = 0;
    items.forEach((it, i) => { w = Math.max(w, r.pos[i].x + it.w); });
    const h = r.bottom;
    const scale = 1 / Math.max(w, h);
    if (!best || scale > best.scale) best = { scale, r, w, h };
  }
  return {
    width: best.w,
    height: best.h,
    placements: items.map((it, i) => ({ id: it.id, x: best.r.pos[i].x, y: best.r.pos[i].y, w: it.w, h: it.h })),
  };
}
