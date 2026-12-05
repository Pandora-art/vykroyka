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
function bodyParams(m, sex /* 'female' | 'male' | 'child' */) {
  const male = sex === 'male';
  const child = sex === 'child';
  const bust = m.bust || (child ? 60 : male ? 100 : 92);
  const waist = m.waist || (child ? 54 : male ? 86 : 74);
  const hip = m.hip || (child ? 66 : male ? 104 : 100);
  const height = m.height || (child ? 128 : male ? 176 : 164);
  const shoulder = m.shoulder || (child ? 8.2 : male ? 14.8 : 12.2);
  const neck = m.neck || (child ? 27 : male ? 40 : 35);
  const upperArm = m.upperArm || (child ? 17 : male ? 31 : 28);
  const thigh = m.thigh || hip * 0.585;
  // Пропорции магазинного манекена: у ребёнка голова крупнее (1/6 роста), у взрослых 1/7,5
  const headH = height / (child ? 6.1 : 7.5);
  return {
    bust, waist, hip, height, shoulder, neck, upperArm, thigh, headH, child, male,
    // магазинные манекены: плечи чуть уже реальных, талия мягче — это «классическая» фигура
    shoulderW: child ? bust * 0.26 : male ? bust * 0.255 : bust * 0.225,
    neckR: neck / (2 * Math.PI),
    bustR: bust / (2 * Math.PI),
    waistR: waist / (2 * Math.PI),
    hipR: hip / (2 * Math.PI),
    armR: upperArm / (2 * Math.PI),
    thighR: thigh / (2 * Math.PI),
    bustDepth: child ? 1 : male ? 0.92 : 1.1,
    hipDepth: child ? 0.95 : male ? 0.9 : 1.02,
    sex,
  };
}

/** Вертикальные отметки фигуры (см), 0 — верх головы. */
function bodyLevels(bp) {
  const headTop = 0;
  const chin = bp.headH;
  const neckBase = chin + bp.headH * 0.34;
  const shoulder = neckBase + bp.headH * 0.1;
  const bust = shoulder + bp.bustR * (bp.child ? 1.0 : 1.15);
  // торс: у ребёнка он короче, ноги — тоже
  const torsoShare = bp.child ? 0.34 : 0.4;
  const waist = bust + (bp.height - bp.headH * 3.6 - shoulder - bp.bustR) * torsoShare * 0.5;
  const hip = waist + bp.height * (bp.child ? 0.1 : 0.13);
  const knee = hip + bp.height * (bp.child ? 0.24 : 0.28);
  const ankle = knee + bp.height * (bp.child ? 0.23 : 0.27);
  return { headTop, chin, neckBase, shoulder, bust, waist, hip, knee, ankle: Math.min(ankle, bp.height * 0.99) };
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
  // классическая фигура манекена: женщина / мужчина / ребёнок
  const sex = opts.sex || (
    audienceList.includes('girls') || audienceList.includes('boys') ? 'child'
      : audienceList.includes('men') ? 'male' : 'female'
  );

  const bp = bodyParams(m, sex);
  const levels = bodyLevels(bp);

  // кадр: фигура целиком по высоте
  const figH = bp.height * 1.06;
  const scale = Math.min((H * 0.8) / figH, (W * 0.55) / (bp.hipR * 4)) * zoom;
  const cx = W / 2;
  const cy = H * 0.47 - (bp.height * 0.5) * scale;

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

  // ───── манекен: классическая глянцевая фигура (как в магазине) ─────
  // Тело строится «токарным» способом: набор горизонтальных сечений с радиусами rx/rz,
  // соединённых в гладкую поверхность. Материал — матово-белый глянец.

  const bodyBatches = []; // { quads, shadeFn }
  const pushBody = (corners, nrm) => {
    const p = corners.map((c) => camera(c));
    const z = p.reduce((sum, v) => sum + v.z, 0) / p.length;
    body.push({ pts: p, z, shade: 1, nrm });
  };

  /** Сечение тела на высоте y: { rx, rz } с плавными радиусами. */
  const section = (y) => torsoRadius(bp, levels, y);

  /** Построить часть тела как «токарную» поверхность между двумя высотами. */
  const lathe = (y0, y1, prof, segs = 26, steps = 0) => {
    const n = steps || Math.max(6, Math.round(Math.abs(y1 - y0) / 1.6));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const ya = y0 + (y1 - y0) * t0, yb = y0 + (y1 - y0) * t1;
      const pa = prof(ya), pb = prof(yb);
      for (let k = 0; k < segs; k++) {
        const a0 = (k / segs) * TAU, a1 = ((k + 1) / segs) * TAU;
        const q = (a, y, pr) => ({ x: pr.cx + Math.sin(a) * pr.rx, y, z: pr.cz + Math.cos(a) * pr.rz });
        pushBody([q(a0, ya, pa), q(a1, ya, pa), q(a1, yb, pb), q(a0, yb, pb)],
          { a: (a0 + a1) / 2, ax: 'y' });
      }
    }
  };

  const EASE_BODY = 1 / 1.01; // манекен на 1 % меньше изделия

  // торс: бёдра → талия → грудь → плечи (единая гладкая поверхность)
  lathe(levels.hip - 2, levels.shoulder, (y) => {
    const r = section(y);
    return { cx: 0, cz: 0, rx: r.rx * EASE_BODY, rz: r.rz * EASE_BODY };
  }, 28);

  // шея и голова
  lathe(levels.shoulder, levels.neckBase, (y) => {
    const t = Math.max(0, Math.min(1, (y - levels.shoulder) / Math.max(1, levels.neckBase - levels.shoulder)));
    const r = bp.neckR * (1.05 - 0.1 * t) * EASE_BODY;
    return { cx: 0, cz: 0, rx: r, rz: r * 1.02 };
  }, 18, 5);

  {
    const headR = bp.headH * 0.36;
    const top = levels.chin - bp.headH * 0.78;
    const cyH = levels.chin - bp.headH * 0.5;
    lathe(top, levels.chin + bp.headH * 0.06, (y) => {
      const t = Math.max(0, Math.min(1, (y - top) / Math.max(1, (levels.chin + bp.headH * 0.06) - top)));
      // яйцевидная голова манекена
      const rr = headR * Math.sin(Math.PI * (0.16 + 0.72 * t));
      return { cx: 0, cz: 0, rx: rr, ry: 1, rz: rr * 0.96 };
    }, 20, 12);
  }

  // ноги: бедро → колено → икра → щиколотка, слегка расставлены
  for (const side of [-1, 1]) {
    const baseX = side * bp.hipR * 0.48;
    lathe(levels.hip, levels.ankle, (y) => {
      const t = Math.max(0, Math.min(1, (y - levels.hip) / Math.max(1, levels.ankle - levels.hip)));
      const thigh = bp.thighR * 1.02;
      const knee = bp.thighR * 0.62;
      const calf = bp.thighR * 0.72;
      const ankle = bp.thighR * 0.33;
      let r;
      if (t < 0.45) r = thigh + (knee - thigh) * (t / 0.45);
      else if (t < 0.62) r = knee + (calf - knee) * ((t - 0.45) / 0.17);
      else r = calf + (ankle - calf) * ((t - 0.62) / 0.38);
      const x = baseX + side * t * 1.6;
      return { cx: x, cz: 0, rx: r * EASE_BODY, rz: r * 0.94 * EASE_BODY };
    }, 20);
    // ступня
    lathe(levels.ankle, levels.ankle + bp.headH * 0.14, (y) => {
      const t = Math.max(0, Math.min(1, (y - levels.ankle) / (bp.headH * 0.14)));
      const r = bp.thighR * (0.32 - 0.06 * t);
      return { cx: baseX + side * 1.6, cz: bp.headH * (0.05 + 0.12 * t), rx: r * 1.15, rz: r * 1.9 };
    }, 14, 4);
  }

  // руки: плечо → локоть → запястье, «А-поза»
  for (const side of [-1, 1]) {
    const shX = side * (bp.shoulderW * 0.86 + bp.armR * 0.5);
    const elbowY = levels.waist + (levels.hip - levels.waist) * 0.18;
    const wristY = levels.hip + (levels.knee - levels.hip) * 0.46;
    const armX = (y) => {
      const t = Math.max(0, Math.min(1, (y - levels.shoulder) / Math.max(1, wristY - levels.shoulder)));
      return shX + side * (0.8 + t * 3.4);
    };
    lathe(levels.shoulder + 1, wristY, (y) => {
      const t = Math.max(0, Math.min(1, (y - levels.shoulder) / Math.max(1, wristY - levels.shoulder)));
      const r = bp.armR * (1.0 - 0.42 * t) * EASE_BODY;
      return { cx: armX(y), cz: 0, rx: r, rz: r * 0.96 };
    }, 16);
    // кисть
    lathe(wristY, wristY + bp.headH * 0.2, (y) => {
      const t = Math.max(0, Math.min(1, (y - wristY) / (bp.headH * 0.2)));
      const r = bp.armR * (0.58 - 0.16 * t) * EASE_BODY;
      return { cx: armX(y) + side * 0.5, cz: 0, rx: r * 0.8, rz: r * 1.5 };
    }, 12, 4);
  }

  // ───── изделие ─────
  const info = { kind };

  if (kind === 'torso' || kind === 'skirt' || kind === 'trousers') {
    // манекен на 1 % меньше изделия: одежда = тело × 1,01
    const ONE_PERCENT = 1.01;
    const rOf = (y) => {
      const { rx, rz } = torsoRadius(bp, levels, y);
      // ниже бёдер — мягкое расширение (платье, пальто, халат)
      const extra = y > levels.hip ? (y - levels.hip) * 0.075 : 0;
      return { rx: rx * ONE_PERCENT + extra, rz: rz * ONE_PERCENT + extra };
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

      // рукава: два разных типа
      //  • втачной (высота > ширины): ширина = обхват рукава, высота = длина по руке;
      //  • кимоно (ширина > высоты): ширина = длина рукава вдоль руки, высота = свисание.
      // Масштаб 1:1 с выкройкой в обоих случаях.
      for (const sl of sleeves) {
        const side = /1|left/.test(sl.id) ? -1 : 1;
        const shX = side * (bp.shoulderW * 0.86 + bp.armR * 0.55);
        const sizeW = sl.size().w;
        const sizeH = sl.size().h;
        const kimono = sizeW > sizeH * 1.15;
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
              if (kimono) {
                // кимоно: рукав свисает вдоль руки — длина рукава уходит ВНИЗ, ширина — НАРУЖУ.
                // так он висит «содэ», как в настоящем кимоно, в масштабе 1:1 с выкройкой
                const along = q.x;                       // 0…длина рукава (см, 1:1) → вниз
                const width = q.y;                       // 0…ширина рукава (см, 1:1) → наружу
                const yy = levels.shoulder + 1 + along;
                const wx = shX + side * width * 0.92;
                // мягкая округлость: панель чуть выгнута вокруг руки
                const t = Math.min(1, width / Math.max(1, sizeH));
                const zz = -bp.armR * 0.5 * Math.sin(Math.PI * t);
                return v3(wx, yy, zz, Math.sin(Math.PI * t) * side, 0, Math.cos(Math.PI * t));
              }
              // втачной: обхват вокруг руки
              const tt = Math.max(0, Math.min(1, q.y / Math.max(1, sizeH)));
              const th = (q.x / Math.max(1, sizeW)) * TAU;
              const r = bp.armR * (1 - 0.34 * tt) * 1.01;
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
      // полотнища юбки: всё, кроме пояса/карманов
      const panels = result.pieces.filter((pc) => !/band|belt|pocket|facing|strap|pocket-bag/i.test(pc.id));
      const isSector = (pc) => {
        const sz = pc.size();
        return sz.w > bp.hipR * 1.6 && sz.h > bp.hipR * 1.6;
      };
      const L = Math.max(...result.pieces.map((p) => p.size().h), 30);
      const rTop = bp.waistR * ONE_PERCENT;
      const rBot = bp.hipR * ONE_PERCENT + L * 0.10;
      const rad = (y) => {
        const t = Math.max(0, Math.min(1, y / Math.max(1, L)));
        const r = rTop + (rBot - rTop) * t;
        return { rx: r, rz: r * 0.92 };
      };
      const skirtPanels = panels.length ? panels : [front, back].filter(Boolean);
      for (const pc of skirtPanels) {
        for (const sign of [1, -1]) {
        const wid = pc.size().w;
        if (isSector(pc)) {
          // юбка-солнце: деталь — сектор; радиус точки берём из расстояния до вершины сектора
          let pts2;
          try { pts2 = pc.outline(); } catch { continue; }
          const b2 = bbox(pts2);
          const step2 = Math.max(0.8, Math.min(2, Math.max(b2.w, b2.h) / 70));
          // вершина сектора — точка с минимальным расстоянием до центра габаритов
          const cx0 = (b2.minX + b2.maxX) / 2, cy0 = (b2.minY + b2.maxY) / 2;
          let rMin = Infinity, rMax = 0;
          for (const q of pts2) {
            const d = Math.hypot(q.x - cx0, q.y - cy0);
            rMin = Math.min(rMin, d); rMax = Math.max(rMax, d);
          }
          // сколько копий сектора нужно, чтобы собрать полный круг
          const qty = Math.max(1, Math.round((pc.cuts && pc.cuts[0] && pc.cuts[0].qty) || 1));
          // угловой размах сектора
          let aMin = Infinity, aMax = -Infinity;
          for (const q of pts2) {
            const a = Math.atan2(q.y - cy0, q.x - cx0);
            aMin = Math.min(aMin, a); aMax = Math.max(aMax, a);
          }
          const span = Math.max(0.2, (aMax - aMin));
          for (let copy = 0; copy < qty; copy++) {
            const off = copy * span;
            for (let y = b2.minY; y < b2.maxY; y += step2) {
              for (let x = b2.minX; x < b2.maxX; x += step2) {
                if (!pointInPoly(x + step2 / 2, y + step2 / 2, pts2)) continue;
                const corners = [
                  { x, y }, { x: x + step2, y }, { x: x + step2, y: y + step2 }, { x, y: y + step2 },
                ].map((q) => {
                  const d = Math.max(rMin, Math.min(rMax, Math.hypot(q.x - cx0, q.y - cy0)));
                  const t = (d - rMin) / Math.max(0.001, rMax - rMin);   // 0 — талия, 1 — подол
                  const R = rTop + (rBot - rTop) * t;
                  const ang = Math.atan2(q.y - cy0, q.x - cx0) + off;    // угол сектора + смещение копии
                  const yy = levels.waist + L * t;                        // высота = доля длины юбки
                  return v3(Math.sin(ang) * R, yy, Math.cos(ang) * R, Math.sin(ang), 0, Math.cos(ang));
                });
                addQuad(garment, corners);
              }
            }
          }
          continue;
        }
        mapPiece(pc, {
          thetaOf: (x) => {
            const t = Math.max(0, Math.min(1, x / Math.max(1, wid)));
            if (sign > 0) return { th: t * (Math.PI / 2) };
            return { th: -(Math.PI / 2) - t * (Math.PI / 2) };
          },
          radiusOf: rad,
          yOf: (y) => levels.waist + y,
        }, garment);
        }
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
                const r = bp.thighR * (1 - 0.3 * t) * ONE_PERCENT;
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
  // фото-режим: тело как у живого человека (кожа, волосы, лёгкая тень на лице)
  const photo = !!opts.photo;
  const skin = photo ? '#e8c3a3' : '#d8c6b1';
  const skinDark = photo ? '#d2a986' : '#c9b7a3';

  const paint = (buf, { baseColor, isBody }) => {
    buf.sort((a, b) => a.z - b.z);
    for (const q of buf) {
      const p = q.pts;
      const sh = q.shade;
      if (isBody) {
        ctx.globalAlpha = 1;
        // кожа: кремовый тон с затенением по нормали
        const base = photo ? [232, 195, 163] : [216, 198, 177];
        const dark = photo ? [206, 165, 133] : [198, 181, 163];
        const mix = Math.max(0, Math.min(1, (sh - 0.8) / 0.6));
        const r = dark[0] + (base[0] - dark[0]) * mix;
        const g = dark[1] + (base[1] - dark[1]) * mix;
        const b = dark[2] + (base[2] - dark[2]) * mix;
        ctx.fillStyle = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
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
  // подставка: диск и стойка
  {
    const base = camera(v3(0, bp.height, 0));
    const rPx = Math.max(24, bp.hipR * scale * 1.55);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#cfc2b0';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, rPx, rPx * 0.30, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#bdb09d';
    ctx.beginPath();
    ctx.ellipse(base.x, base.y - rPx * 0.05, rPx * 0.92, rPx * 0.26, 0, 0, TAU);
    ctx.fill();
    // стойка
    const rodTop = camera(v3(0, levels.knee, -bp.hipR * 0.55));
    ctx.strokeStyle = '#9a8d7c';
    ctx.lineWidth = Math.max(2, rPx * 0.055);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - rPx * 0.05);
    ctx.lineTo(rodTop.x, rodTop.y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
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
