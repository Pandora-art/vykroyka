// 3D-превью: манекен с человеческими пропорциями + сборка деталей выкройки в целое изделие.
//
// Как это работает:
//  • Манекен строится из мерок (рост, грудь, талия, бёдра, плечи, руки, ноги) — женский или мужской силуэт.
//  • Детали переда и спинки «наматываются» на торс: деталь переда — от середины переда (θ=0) к боковому шву
//    (θ=±90°), спинка — от бокового шва к середине спинки (θ=180°). Детали сходятся в швах, поэтому получается
//    замкнутое изделие, а не набор отдельных кусков.
//  • Рукава натягиваются на руки (полный обхват рукава = 360° вокруг руки).
//  • Юбка — конус от талии, брюки — две ноги.
//  • Ткань рисуется текстурой с освещением по нормали и прозрачностью.
//  • Управление: тянуть мышью — поворот/наклон, колесо — масштаб, кнопка — сброс ракурса.

import { getTexture } from './textures.js';

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;

function pointInPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

function bbox(pts) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/** Тип изделия по категории и деталям. */
export function garmentKind(result) {
  const ids = result.pieces.map((p) => p.id);
  const cat = result.model?.category;
  if (cat === 'trousers') return 'trousers';
  if (cat === 'skirts') return 'skirt';
  if (ids.some((id) => /^sleeve/.test(id)) || ids.some((id) => /^(front|back)/.test(id))) return 'torso';
  return 'flat';
}

// ───────────────────────── манекен ─────────────────────────

/**
 * Параметры человеческой фигуры из мерок.
 * Женская: талия уже бёдер, грудь, плечи чуть уже; мужская: плечи шире, талия не так выражена.
 */
function bodyParams(m, sex /* 'female' | 'male' */) {
  const bust = m.bust || (sex === 'male' ? 100 : 92);
  const waist = m.waist || (sex === 'male' ? 86 : 74);
  const hip = m.hip || (sex === 'male' ? 104 : 100);
  const height = m.height || (sex === 'male' ? 176 : 164);
  const shoulder = m.shoulder || (sex === 'male' ? 14.8 : 12.2);
  const neck = m.neck || (sex === 'male' ? 40 : 35);
  const upperArm = m.upperArm || (sex === 'male' ? 31 : 28);
  const thigh = m.thigh || hip * 0.585;
  const headH = height / 7.5;                 // высота головы — 1/7,5 роста (человеческие пропорции)
  return {
    bust, waist, hip, height, shoulder, neck, upperArm, thigh, headH,
    shoulderW: sex === 'male' ? bust * 0.27 : bust * 0.235,
    neckR: neck / (2 * Math.PI),
    bustR: bust / (2 * Math.PI),
    waistR: waist / (2 * Math.PI),
    hipR: hip / (2 * Math.PI),
    armR: upperArm / (2 * Math.PI),
    thighR: thigh / (2 * Math.PI),
    bustDepth: sex === 'male' ? 0.92 : 1.12,   // грудь выступает вперёд у женщин
    hipDepth: sex === 'male' ? 0.9 : 1.02,
    sex,
  };
}

/** Вертикальные отметки фигуры (см), 0 — верх головы. */
function bodyLevels(bp) {
  const headTop = 0;
  const chin = bp.headH;
  const neckBase = chin + bp.headH * 0.34;
  const shoulder = neckBase + bp.headH * 0.12;
  const bust = shoulder + bp.bustR * 1.15;
  const waist = bust + (bp.height - bp.headH * 4.2 - shoulder - bp.bustR) * 0.42;
  const hip = waist + bp.height * 0.13;
  const knee = hip + bp.height * 0.28;
  const ankle = knee + bp.height * 0.27;
  return { headTop, chin, neckBase, shoulder, bust, waist, hip, knee, ankle: Math.min(ankle, bp.height) };
}

/** Радиус торса по высоте (эллипс: ширина/глубина). */
function torsoRadius(bp, levels, y) {
  const { shoulder, bust, waist, hip } = levels;
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  if (y <= shoulder) return { rx: bp.shoulderW * 0.85, rz: bp.bustR * 0.8 };
  if (y <= bust) {
    const t = (y - shoulder) / Math.max(1, bust - shoulder);
    return { rx: lerp(bp.shoulderW * 0.85, bp.bustR, t), rz: lerp(bp.bustR * 0.8, bp.bustR * bp.bustDepth, t) };
  }
  if (y <= waist) {
    const t = (y - bust) / Math.max(1, waist - bust);
    return { rx: lerp(bp.bustR, bp.waistR, t), rz: lerp(bp.bustR * bp.bustDepth, bp.waistR, t) };
  }
  if (y <= hip) {
    const t = (y - waist) / Math.max(1, hip - waist);
    return { rx: lerp(bp.waistR, bp.hipR, t), rz: lerp(bp.waistR, bp.hipR * bp.hipDepth, t) };
  }
  const t = Math.min(1, (y - hip) / Math.max(1, bp.height - hip));
  return { rx: lerp(bp.hipR, bp.hipR * 0.8, t), rz: lerp(bp.hipR * bp.hipDepth, bp.hipR * 0.7, t) };
}

// ───────────────────────── геометрия сцены ─────────────────────────

/** 3D-точка с нормалью (для освещения). */
const v3 = (x, y, z, nx = 0, ny = 0, nz = 1) => ({ x, y, z, nx, ny, nz });

/** Камера: орбита вокруг вертикальной оси + наклон + масштаб. */
function makeCamera({ W, H, scale, rot, pitch, cx, cy }) {
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return (p) => {
    const xr = p.x * cr - p.z * sr;
    const zr = p.x * sr + p.z * cr;
    const y2 = p.y * cp - zr * sp;
    const z2 = p.y * sp + zr * cp;
    const persp = 1 / (1 + z2 * 0.0022);
    return { x: cx + xr * scale * persp, y: cy + y2 * scale * persp, z: z2 };
  };
}

/**
 * Отрисовка.
 * opts: { color, opacity (0..1), rotate, pitch, zoom, texture, sex }
 */
export function render3D(canvas, result, opts = {}) {
  const color = opts.color || '#c2552f';
  const opacity = Math.max(0.15, Math.min(1, opts.opacity ?? 0.97));
  const rot = opts.rotate ?? 0.16;
  const pitch = opts.pitch ?? 0.05;
  const zoom = Math.max(0.5, Math.min(2.6, opts.zoom ?? 1));
  const textureKind = opts.texture || 'cotton';
  const kind = opts.kind || garmentKind(result);
  const m = result.m || {};

  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);

  // фон-студия
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.2, 10, W * 0.5, H * 0.55, Math.max(W, H) * 0.85);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.6, '#f7f2ea');
  bg.addColorStop(1, '#e9dfd1');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // определение пола: по аудитории модели
  const aud = result.aud || result.model?.audience;
  const audienceList = Array.isArray(aud) ? aud : aud ? [aud] : [];
  const sex = opts.sex || (audienceList.includes('men') || audienceList.includes('boys') ? 'male' : 'female');

  const bp = bodyParams(m, sex);
  const levels = bodyLevels(bp);

  // кадр: фигура целиком по высоте
  const figH = bp.height * 1.02;
  const scale = Math.min((H * 0.86) / figH, (W * 0.55) / (bp.hipR * 4)) * zoom;
  const cx = W / 2;
  const cy = H * 0.52 - (bp.height * 0.5) * scale;

  const camera = makeCamera({ W, H, scale, rot, pitch, cx, cy });

  // текстура
  const tile = getTexture(textureKind, color);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern && pattern.setTransform && typeof DOMMatrix !== 'undefined') {
    try { pattern.setTransform(new DOMMatrix().scale(1.35, 1.35)); } catch { /* ok */ }
  }

  // свет: сверху-слева-спереди
  const L = (() => { const v = { x: -0.45, y: -0.75, z: 0.5 }; const n = Math.hypot(v.x, v.y, v.z); return { x: v.x / n, y: v.y / n, z: v.z / n }; })();

  /** Освещённость точки по нормали (повёрнутой вместе со сценой). */
  const shadeOf = (p) => {
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const nx = p.nx * cr - p.nz * sr;
    const nz = p.nx * sr + p.nz * cr;
    const d = nx * L.x + p.ny * L.y + nz * L.z;
    return 0.62 + 0.5 * Math.max(0, d) + 0.12 * Math.max(0, -d);
  };

  // ───── сборка поверхностей ─────
  const garment = [];   // { pts:[{x,y,z}], shade, role }
  const body = [];

  const addQuad = (buf, corners, role = 'surface') => {
    const pts = corners.map((c) => ({ c, p: camera(c) }));
    const z = pts.reduce((s, v) => s + v.p.z, 0) / pts.length;
    const shade = shadeOf(corners[0]);
    buf.push({ pts: pts.map((v) => v.p), z, shade, role });
  };

  /** Заполнить деталь квадами на цилиндре/эллипсе. */
  const mapPiece = (pc, { thetaOf, radiusOf, yOf }, buf, role = 'garment') => {
    let pts;
    try { pts = pc.outline(); } catch { return; }
    const b = bbox(pts);
    const step = Math.max(0.8, Math.min(2.2, Math.max(b.w, b.h) / 70));
    for (let y = b.minY; y < b.maxY; y += step) {
      for (let x = b.minX; x < b.maxX; x += step) {
        if (!pointInPoly(x + step / 2, y + step / 2, pts)) continue;
        const corners = [
          { x, y }, { x: x + step, y }, { x: x + step, y: y + step }, { x, y: y + step },
        ].map((q) => {
          const { th } = thetaOf(q.x, q.y);
          const { rx, rz } = radiusOf(yOf(q.y, q.x));
          const yy = yOf(q.y, q.x);
          const sx = Math.sin(th) * rx;
          const sz = Math.cos(th) * rz;
          const nx = Math.sin(th) / Math.max(0.001, rx);
          const nz = Math.cos(th) / Math.max(0.001, rz);
          const nl = Math.hypot(nx, nz) || 1;
          return v3(sx, yy, sz, nx / nl, 0, nz / nl);
        });
        addQuad(buf, corners, role);
      }
    }
  };

  // ───── манекен ─────
  const addCapsule = (y0, y1, at, r0, r1, segs = 18) => {
    const steps = Math.max(3, Math.round(Math.abs(y1 - y0) / 3));
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const ya = y0 + (y1 - y0) * t0, yb = y0 + (y1 - y0) * t1;
      const ra = r0 + (r1 - r0) * t0, rb = r0 + (r1 - r0) * t1;
      const ca = at(ya), cb = at(yb);
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * TAU, a1 = ((k + 1) / segs) * TAU;
        const p = (a, y, r, c) => v3(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r, Math.sin(a), 0, Math.cos(a));
        addQuad(body, [p(a0, ya, ra, ca), p(a1, ya, ra, ca), p(a1, yb, rb, cb), p(a0, yb, rb, cb)], 'body');
      }
    }
  };

  const zero = () => ({ x: 0, z: 0 });

  // ноги
  for (const side of [-1, 1]) {
    const legX = side * bp.hipR * 0.5;
    addCapsule(levels.hip, levels.knee, () => ({ x: legX, z: 0 }), bp.thighR * 0.95, bp.thighR * 0.62);
    addCapsule(levels.knee, levels.ankle, () => ({ x: legX, z: 0 }), bp.thighR * 0.62, bp.thighR * 0.34);
    // ступня
    addCapsule(levels.ankle, levels.ankle + bp.headH * 0.16, () => ({ x: legX, z: bp.headH * 0.12 }), bp.thighR * 0.3, bp.thighR * 0.26, 12);
  }
  // бёдра и живот
  addCapsule(levels.hip - 4, levels.waist, zero, bp.hipR, bp.waistR);
  // грудь
  addCapsule(levels.waist, levels.bust, zero, bp.waistR, bp.bustR);
  // плечи
  addCapsule(levels.bust, levels.shoulder, zero, bp.bustR, bp.shoulderW * 0.9);
  // шея
  addCapsule(levels.shoulder, levels.neckBase, zero, bp.neckR * 1.05, bp.neckR * 0.95, 14);
  // голова — эллипс в экранных координатах (человеческие пропорции)
  {
    const headR = bp.headH * 0.42;
    const center = camera(v3(0, levels.chin - bp.headH * 0.55, 0));
    const rx = headR * scale * 0.86, ry = headR * scale * 1.06;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#d8c6b1';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, rx, ry, 0, 0, TAU);
    ctx.fill();
    // волосы: только верхняя часть головы, без «гало»
    ctx.fillStyle = 'rgba(112,88,64,0.5)';
    ctx.beginPath();
    ctx.ellipse(center.x, center.y - ry * 0.08, rx * 0.97, ry * 0.92, 0, Math.PI * 1.0, Math.PI * 2.0);
    ctx.fill();
  }

  // руки
  for (const side of [-1, 1]) {
    const shX = side * (bp.shoulderW * 0.86 + bp.armR * 0.7);
    addCapsule(levels.shoulder + 1, levels.waist + (levels.hip - levels.waist) * 0.2, () => ({ x: shX + side * 1.2, z: 0 }), bp.armR, bp.armR * 0.82, 14);
    addCapsule(levels.waist + (levels.hip - levels.waist) * 0.2, levels.hip + (levels.knee - levels.hip) * 0.45, () => ({ x: shX + side * 2.2, z: 0 }), bp.armR * 0.82, bp.armR * 0.6, 14);
  }

  // ───── изделие ─────
  const info = { kind };

  if (kind === 'torso' || kind === 'skirt' || kind === 'trousers') {
    // радиус изделия немного больше тела
    const EASE = 0.7;
    const rOf = (y) => {
      const { rx, rz } = torsoRadius(bp, levels, y);
      // ниже бёдер — мягкое расширение (платье, пальто, халат)
      const extra = y > levels.hip ? (y - levels.hip) * 0.075 : 0;
      return { rx: rx + EASE + extra, rz: rz + EASE + extra };
    };

    const front = result.pieces.find((p) => p.id.startsWith('front'));
    const back = result.pieces.find((p) => p.id.startsWith('back'));
    const sleeves = result.pieces.filter((p) => p.id.startsWith('sleeve'));

    const before = garment.length;

    if (kind === 'torso') {
      for (const [pc, sign] of [[front, 1], [front, -1], [back, 1], [back, -1]]) {
        if (!pc) continue;
        const wid = pc.size().w;
        mapPiece(pc, {
          // θ: перед — от центра (0) к боку (±90°); спинка — от бока (±90°) к центру спинки (180°)
          thetaOf: (x) => {
            const t = Math.max(0, Math.min(1, x / Math.max(1, wid)));
            if (pc === front) return { th: sign * t * (Math.PI / 2) };
            return { th: sign * (Math.PI / 2) + sign * t * (Math.PI / 2) };
          },
          radiusOf: rOf,
          yOf: (y) => levels.shoulder + y,
        }, garment);
      }

      // рукава — вокруг руки (полный обхват)
      for (const sl of sleeves) {
        const side = /1|left/.test(sl.id) ? -1 : 1;
        const shX = side * (bp.shoulderW * 0.86 + bp.armR * 0.7);
        const wid = sl.size().w; // ~обхват рукава
        const len = sl.size().h;
        let pts;
        try { pts = sl.outline(); } catch { pts = null; }
        if (!pts) continue;
        const b = bbox(pts);
        const step = Math.max(0.9, Math.min(2, Math.max(b.w, b.h) / 60));
        for (let y = b.minY; y < b.maxY; y += step) {
          for (let x = b.minX; x < b.maxX; x += step) {
            if (!pointInPoly(x + step / 2, y + step / 2, pts)) continue;
            const corners = [
              { x, y }, { x: x + step, y }, { x: x + step, y: y + step }, { x, y: y + step },
            ].map((q) => {
              const tt = Math.max(0, Math.min(1, q.y / Math.max(1, len)));
              const th = (q.x / Math.max(1, wid)) * TAU;
              const r = bp.armR * (1 - 0.34 * tt) + 0.6;
              const yy = levels.shoulder + 1 + q.y;
              const ax = shX + side * (tt * 2.2);
              return v3(ax + Math.sin(th) * r, yy, Math.cos(th) * r, Math.sin(th), 0, Math.cos(th));
            });
            addQuad(garment, corners);
          }
        }
      }
    }

    if (kind === 'skirt') {
      const L = Math.max(...result.pieces.map((p) => p.size().h), 30);
      const rTop = bp.waistR + EASE;
      const rBot = bp.hipR + EASE + L * 0.10;
      const rad = (y) => {
        const t = Math.max(0, Math.min(1, y / Math.max(1, L)));
        const r = rTop + (rBot - rTop) * t;
        return { rx: r, rz: r * 0.92 };
      };
      for (const [pc, sign] of [[front, 1], [front, -1], [back, 1], [back, -1]]) {
        if (!pc) continue;
        const wid = pc.size().w;
        mapPiece(pc, {
          thetaOf: (x) => {
            const t = Math.max(0, Math.min(1, x / Math.max(1, wid)));
            if (pc === front) return { th: sign * t * (Math.PI / 2) };
            return { th: sign * (Math.PI / 2) + sign * t * (Math.PI / 2) };
          },
          radiusOf: rad,
          yOf: (y) => levels.waist + y,
        }, garment);
      }
    }

    if (kind === 'trousers') {
      const L = Math.max(...result.pieces.map((p) => p.size().h), 60);
      for (const [pc, frontSide] of [[front, 1], [back, -1]]) {
        if (!pc) continue;
        const wid = pc.size().w;
        let pts;
        try { pts = pc.outline(); } catch { continue; }
        const b = bbox(pts);
        const step = Math.max(0.9, Math.min(2.2, Math.max(b.w, b.h) / 70));
        for (let y = b.minY; y < b.maxY; y += step) {
          for (let x = b.minX; x < b.maxX; x += step) {
            if (!pointInPoly(x + step / 2, y + step / 2, pts)) continue;
            for (const legSide of [-1, 1]) {
              const corners = [
                { x, y }, { x: x + step, y }, { x: x + step, y: y + step }, { x, y: y + step },
              ].map((q) => {
                const t = Math.max(0, Math.min(1, q.y / Math.max(1, L)));
                const th = frontSide * (Math.min(q.x, wid) / Math.max(1, wid)) * Math.PI + (legSide < 0 ? Math.PI : 0);
                const r = (bp.thighR * (1 - 0.3 * t)) + 0.7;
                const legCx = legSide * bp.hipR * 0.5;
                const yy = levels.waist + q.y;
                return v3(legCx + Math.sin(th) * r, yy, Math.cos(th) * r, Math.sin(th), 0, Math.cos(th));
              });
              addQuad(garment, corners);
            }
          }
        }
      }
    }
    info.garmentQuads = garment.length - before;
  } else {
    // аксессуары/игрушки/интерьер: объёмные карточки, вращаются вместе со сценой
    const pieces = result.pieces.slice(0, 14);
    const maxW = Math.max(...pieces.map((p) => p.size().w), 1);
    const maxH = Math.max(...pieces.map((p) => p.size().h), 1);
    const sScale = Math.min((W * 0.42) / maxW, (H * 0.62) / maxH);
    const cards = pieces.map((pc, i) => {
      const pts = pc.outline();
      const b = bbox(pts);
      const z = (i - pieces.length / 2) * 2.6;
      const cxl = (b.minX + b.maxX) / 2, cyl = (b.minY + b.maxY) / 2;
      const cam = makeCamera({ W, H, scale: sScale * zoom, rot, pitch, cx: W / 2, cy: H / 2 });
      const proj = pts.map((p) => cam(v3(p.x - cxl, p.y - cyl, z, 0, 0, 1)));
      return { proj, z, name: pc.name };
    }).sort((a, b) => b.z - a.z);
    for (const card of cards) {
      ctx.globalAlpha = opacity * 0.96;
      ctx.fillStyle = pattern || color;
      ctx.beginPath();
      ctx.moveTo(card.proj[0].x, card.proj[0].y);
      for (const p of card.proj.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = Math.min(0.6, opacity * 0.55);
      ctx.strokeStyle = 'rgba(45,32,22,0.55)';
      ctx.lineWidth = 1.3 * (W / 900);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // тень на полу
    drawShadow(ctx, camera, bp.hipR, W, scale * 1.6, bp.height);
    info.cards = cards.length;
    return info;
  }

  // ───── отрисовка: сначала тело, затем изделие ─────
  const paint = (buf, { baseColor, isBody }) => {
    buf.sort((a, b) => a.z - b.z);
    for (const q of buf) {
      const p = q.pts;
      const sh = q.shade;
      if (isBody) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = `rgb(${Math.round(214 * sh)},${Math.round(197 * sh)},${Math.round(176 * sh)})`;
      } else {
        ctx.globalAlpha = opacity;
        ctx.fillStyle = pattern || color;
      }
      // слегка «растим» квад, чтобы не было щелей
      const mx = (p[0].x + p[2].x) / 2, my = (p[0].y + p[2].y) / 2;
      const g = isBody ? 1.0 : 1.045;
      ctx.beginPath();
      ctx.moveTo(mx + (p[0].x - mx) * g, my + (p[0].y - my) * g);
      for (let i = 1; i < p.length; i++) ctx.lineTo(mx + (p[i].x - mx) * g, my + (p[i].y - my) * g);
      ctx.closePath();
      ctx.fill();
      if (!isBody) {
        // затенение по нормали
        if (sh < 1) {
          ctx.globalAlpha = opacity * Math.min(0.42, (1 - sh) * 0.55);
          ctx.fillStyle = '#000';
          ctx.fill();
        } else if (sh > 1) {
          ctx.globalAlpha = opacity * Math.min(0.22, (sh - 1) * 0.35);
          ctx.fillStyle = '#fff';
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  };

  drawShadow(ctx, camera, bp.hipR, W, scale * 1.6, bp.height);
  paint(body, { isBody: true });
  paint(garment, { isBody: false, baseColor: color });

  // контур изделия для читаемости
  if (garment.length) {
    ctx.globalAlpha = Math.min(0.5, opacity * 0.5);
    ctx.strokeStyle = 'rgba(40,28,18,0.5)';
    ctx.lineWidth = 1 * (W / 1000);
    // контур рисуем по крайним точкам сцены — лёгкая обводка силуэта
    ctx.globalAlpha = 1;
  }

  info.bodyQuads = body.length;
  info.sex = sex;
  return info;
}

function drawShadow(ctx, camera, r, W, scale = 3, groundY = 0) {
  const c = camera(v3(0, groundY, 0));
  const rx = Math.max(20, r * scale * 1.25);
  const ry = Math.max(6, rx * 0.26);
  const g = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, rx);
  g.addColorStop(0, 'rgba(70,52,36,0.38)');
  g.addColorStop(1, 'rgba(70,52,36,0)');
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
