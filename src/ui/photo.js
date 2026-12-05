// Фотореалистичный рендер изделия: студийный «фото»-кадр на человеке.
//
// Это не 3D-геометрия, а рисованный реалистичный кадр: силуэт человека с мягким светом и кожей,
// поверх — изделие с текстурой ткани, складками, тенями и швами. Плюс студийный фон, тень на полу,
// лёгкая виньетка и зерно — как на фотографии.
//
//   renderPhoto(canvas, result, { color, texture, pose ('front'|'threeQuarter'|'side'), crop, opacity })

import { getTexture } from './textures.js';

const TAU = Math.PI * 2;

/** Размеры тела по меркам (см). */
function body(m, sex) {
  const male = sex === 'male';
  const child = sex === 'child';
  const bust = m.bust || (child ? 60 : male ? 100 : 92);
  const waist = m.waist || (child ? 54 : male ? 86 : 74);
  const hip = m.hip || (child ? 66 : male ? 104 : 100);
  const height = m.height || (child ? 128 : male ? 176 : 164);
  const headH = height / (child ? 6.1 : 7.6);
  const R = (g) => g / TAU; // радиус из обхвата
  return {
    male, child, height, headH,
    headW: headH * 0.72, neckW: headH * 0.28,
    shoulderW: (male ? 0.26 : 0.235) * bust,
    bustR: R(bust), waistR: R(waist), hipR: R(hip),
    armR: R(m.upperArm || (male ? 31 : 28)),
    thighR: R(m.thigh || hip * 0.585),
    levels: (() => {
      const chin = headH;
      const neck = chin + headH * 0.32;
      const shoulder = neck + headH * 0.08;
      const bustY = shoulder + (male ? 22 : 20);
      const waistY = bustY + (male ? 22 : 16);
      const hipY = waistY + (child ? 9 : 14);
      const kneeY = hipY + height * (child ? 0.2 : 0.26);
      const ankleY = kneeY + height * (child ? 0.19 : 0.24);
      return { chin, neck, shoulder, bustY, waistY, hipY, kneeY, ankleY };
    })(),
  };
}

/** Полуширина силуэта тела на высоте y. */
function bodyHalfWidth(b, y) {
  const L = b.levels;
  const lerp = (a, c, t) => a + (c - a) * Math.max(0, Math.min(1, t));
  if (y <= L.chin) return b.headW / 2;
  if (y <= L.neck) return b.neckW / 2;
  if (y <= L.shoulder) return lerp(b.neckW / 2, b.shoulderW / 2, (y - L.neck) / Math.max(1, L.shoulder - L.neck));
  if (y <= L.bustY) return lerp(b.shoulderW / 2, b.bustR, (y - L.shoulder) / Math.max(1, L.bustY - L.shoulder));
  if (y <= L.waistY) return lerp(b.bustR, b.waistR, (y - L.bustY) / Math.max(1, L.waistY - L.bustY));
  if (y <= L.hipY) return lerp(b.waistR, b.hipR, (y - L.waistY) / Math.max(1, L.hipY - L.waistY));
  if (y <= L.kneeY) return lerp(b.hipR, b.thighR * 0.86, (y - L.hipY) / Math.max(1, L.kneeY - L.hipY));
  return lerp(b.thighR * 0.86, b.thighR * 0.5, (y - L.kneeY) / Math.max(1, L.ankleY - L.kneeY));
}

const smooth = (ctx, pts, close = true) => {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const xc = (pts[i].x + pts[i + 1].x) / 2;
    const yc = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  if (close) ctx.closePath();
};

/** Тип изделия. */
export function garmentKind(result) {
  const ids = result.pieces.map((p) => p.id);
  const cat = result.model?.category;
  if (cat === 'trousers') return 'trousers';
  if (cat === 'skirts') return 'skirt';
  if (ids.some((id) => /^sleeve/.test(id)) || ids.some((id) => /^(front|back)/.test(id))) return 'torso';
  return 'flat';
}

/**
 * Отрисовка «фото».
 * opts: { color, texture, pose, opacity, sex }
 */
export function renderPhoto(canvas, result, opts = {}) {
  const color = opts.color || '#a98b74';
  const texture = opts.texture || 'cotton';
  const pose = opts.pose || 'front';
  const m = result.m || {};
  const aud = result.aud || result.model?.audience;
  const list = Array.isArray(aud) ? aud : aud ? [aud] : [];
  const sex = opts.sex || (list.includes('girls') || list.includes('boys') ? 'child' : list.includes('men') ? 'male' : 'female');
  const b = body(m, sex);
  const kind = opts.kind || garmentKind(result);

  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);

  // ── студийный фон ──
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.32, W * 0.05, W * 0.5, H * 0.55, W * 0.95);
  bg.addColorStop(0, '#fbf7f1');
  bg.addColorStop(0.55, '#efe7db');
  bg.addColorStop(1, '#d9cdbd');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // масштаб: фигура целиком
  const figH = b.height * 1.04;
  const scale = Math.min((H * 0.9) / figH, (W * 0.62) / (b.hipR * 4));
  const cx = W / 2;
  const baseY = H * 0.93;
  const X = (cm) => cx + cm * scale;                 // горизонталь
  const Y = (ycm) => baseY - (b.height - ycm) * scale; // вертикаль: ycm от макушки

  // поза: сжатие по ширине и сдвиг
  const poseK = pose === 'side' ? 0.52 : pose === 'threeQuarter' ? 0.8 : 1;
  const poseShift = pose === 'side' ? 0.16 : pose === 'threeQuarter' ? 0.07 : 0;
  const px = (cm, ycm) => X(cm * poseK + (ycm / b.height) * poseShift * b.hipR * 1.2);

  // ── тень на полу ──
  const gShadow = ctx.createRadialGradient(cx, baseY, 2, cx, baseY, b.hipR * scale * 3.2);
  gShadow.addColorStop(0, 'rgba(72,52,36,0.30)');
  gShadow.addColorStop(1, 'rgba(72,52,36,0)');
  ctx.fillStyle = gShadow;
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 4, b.hipR * scale * 2.6, b.hipR * scale * 0.5, 0, 0, TAU);
  ctx.fill();

  // ── фигура: кожа с мягким светом ──
  const skin = ctx.createLinearGradient(cx - b.hipR * scale * 1.6, 0, cx + b.hipR * scale * 1.6, 0);
  skin.addColorStop(0, '#e6c0a0');
  skin.addColorStop(0.45, '#f2d3b6');
  skin.addColorStop(1, '#ceac8d');

  const drawBodyPart = (halfWidthAt, yFrom, yTo, fill) => {
    const leftPts = [], rightPts = [];
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const y = yFrom + (yTo - yFrom) * (i / steps);
      const hw = halfWidthAt(y);
      leftPts.push({ x: px(-hw, y), y: Y(y) });
      rightPts.push({ x: px(hw, y), y: Y(y) });
    }
    const poly = leftPts.concat(rightPts.reverse());
    smooth(ctx, poly);
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const L = b.levels;
  // ноги
  for (const side of [-1, 1]) {
    const legHalf = (y) => {
      const t = (y - L.hipY) / Math.max(1, L.ankleY - L.hipY);
      return b.thighR * (1 - 0.55 * t) * 0.85;
    };
    const leftPts = [], rightPts = [];
    for (let i = 0; i <= 24; i++) {
      const y = L.hipY + (L.ankleY - L.hipY) * (i / 24);
      const hw = legHalf(y);
      const offset = side * b.hipR * 0.42;
      leftPts.push({ x: px(offset - hw, y), y: Y(y) });
      rightPts.push({ x: px(offset + hw, y), y: Y(y) });
    }
    smooth(ctx, leftPts.concat(rightPts.reverse()));
    ctx.fillStyle = skin;
    ctx.fill();
  }
  // стопы
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(px(side * b.hipR * 0.42, L.ankleY), Y(L.ankleY) + b.headH * scale * 0.1, b.thighR * scale * 0.5, b.headH * scale * 0.12, 0, 0, TAU);
    ctx.fillStyle = skin;
    ctx.fill();
  }
  // торс
  drawBodyPart((y) => bodyHalfWidth(b, y), L.neck + 0.1, L.hipY, skin);
  // руки
  for (const side of [-1, 1]) {
    const leftPts = [], rightPts = [];
    for (let i = 0; i <= 20; i++) {
      const y = L.shoulder + (L.hipY + (L.kneeY - L.hipY) * 0.35 - L.shoulder) * (i / 20);
      const t = i / 20;
      const r = b.armR * (1 - 0.42 * t);
      const off = side * (b.shoulderW * 0.5 + r * 0.2 + t * 2.4);
      leftPts.push({ x: px(off - r, y), y: Y(y) });
      rightPts.push({ x: px(off + r, y), y: Y(y) });
    }
    smooth(ctx, leftPts.concat(rightPts.reverse()));
    ctx.fillStyle = skin;
    ctx.fill();
  }
  // шея
  drawBodyPart(() => b.neckW * 0.52, L.chin - b.headH * 0.08, L.neck + 0.2, skin);
  // голова
  const hx = px(0, L.chin - b.headH * 0.5), hy = Y(L.chin - b.headH * 0.55);
  ctx.beginPath();
  ctx.ellipse(hx, hy, b.headW * scale * 0.5, b.headH * scale * 0.52, 0, 0, TAU);
  ctx.fillStyle = skin;
  ctx.fill();
  // волосы
  ctx.beginPath();
  ctx.ellipse(hx, hy - b.headH * scale * 0.07, b.headW * scale * 0.53, b.headH * scale * 0.46, 0, Math.PI * 0.98, Math.PI * 2.02);
  const hair = ctx.createLinearGradient(hx - 20, hy - 30, hx + 20, hy + 10);
  hair.addColorStop(0, '#5a4534');
  hair.addColorStop(1, '#3a2c21');
  ctx.fillStyle = hair;
  ctx.fill();
  // черты лица (едва)
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#7a5a44';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(hx + s * b.headW * scale * 0.16, hy + b.headH * scale * 0.02, b.headW * scale * 0.055, b.headH * scale * 0.035, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ── изделие ──
  const tile = getTexture(texture, color);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern && pattern.setTransform && typeof DOMMatrix !== 'undefined') {
    try { pattern.setTransform(new DOMMatrix().scale(1.15, 1.15)); } catch { /* ok */ }
  }

  // длина изделия из деталей
  const maxPieceH = Math.max(...result.pieces.map((p) => p.size().h), 40);
  const topY = kind === 'skirt' ? L.waistY : L.shoulder + 1;
  // низ изделия: не ниже щиколотки (иначе кадр «обрезает» вещь)
  const bottomY = Math.min(L.ankleY - 2, topY + Math.min(maxPieceH, b.height - topY - 4));

  // силуэт изделия
  const garHalf = (y) => {
    const base = bodyHalfWidth(b, y) + 1.1;
    if (y <= L.waistY) return base * 1.02;
    if (y <= L.hipY) return base * 1.04;
    const t = (y - L.hipY) / Math.max(1, bottomY - L.hipY);
    return base * (1.04 + 0.55 * t);   // мягкое расширение к низу
  };

  const leftPts = [], rightPts = [];
  const segs = 40;
  for (let i = 0; i <= segs; i++) {
    const y = topY + (bottomY - topY) * (i / segs);
    const hw = garHalf(y) * (kind === 'trousers' ? 1 : 1);
    leftPts.push({ x: px(-hw, y), y: Y(y) });
    rightPts.push({ x: px(hw, y), y: Y(y) });
  }
  smooth(ctx, leftPts.concat(rightPts.reverse()));

  // заливка тканью + свет
  ctx.save();
  ctx.clip();
  ctx.fillStyle = pattern || color;
  ctx.fill();
  const light = ctx.createLinearGradient(px(-b.hipR, topY), 0, px(b.hipR, topY), 0);
  light.addColorStop(0, 'rgba(0,0,0,0.22)');
  light.addColorStop(0.35, 'rgba(255,255,255,0.18)');
  light.addColorStop(0.62, 'rgba(255,255,255,0.05)');
  light.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = light;
  ctx.fill();
  // вертикальные складки-драпировки
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7;
    const x = px(-b.hipR * 0.9 + t * b.hipR * 1.8, topY);
    const foldW = b.hipR * scale * (0.10 + 0.05 * Math.sin(i));
    const gFold = ctx.createLinearGradient(x - foldW, 0, x + foldW, 0);
    gFold.addColorStop(0, 'rgba(0,0,0,0)');
    gFold.addColorStop(0.45, 'rgba(255,255,255,0.13)');
    gFold.addColorStop(0.55, 'rgba(0,0,0,0.13)');
    gFold.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gFold;
    ctx.fillRect(x - foldW, Y(topY), foldW * 2, Y(bottomY) - Y(topY));
  }
  // тень у подола (внутри силуэта)
  const hemY = Y(bottomY);
  const hemShadowH = Math.min(b.hipR * scale * 0.7, 40);
  const gHem = ctx.createLinearGradient(0, hemY - hemShadowH, 0, hemY);
  gHem.addColorStop(0, 'rgba(0,0,0,0)');
  gHem.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = gHem;
  ctx.fillRect(0, hemY - hemShadowH, W, hemShadowH);
  ctx.restore();

  // швы: боковые и центральный
  ctx.strokeStyle = 'rgba(40,28,18,0.28)';
  ctx.lineWidth = Math.max(0.8, scale * 0.12);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const y = topY + (bottomY - topY) * (i / segs);
      const hw = garHalf(y);
      const p = { x: px(side * hw, y), y: Y(y) };
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  // контур изделия
  smooth(ctx, leftPts.concat(rightPts.reverse()));
  ctx.strokeStyle = 'rgba(35,25,16,0.45)';
  ctx.lineWidth = Math.max(1, scale * 0.16);
  ctx.stroke();

  // кисти и предплечья поверх изделия — как в жизни
  for (const side of [-1, 1]) {
    const leftPts = [], rightPts = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      const y = L.hipY - 4 + t * (b.headH * 1.5);
      const r = b.armR * (0.62 - 0.18 * t);
      const off = side * (b.shoulderW * 0.52 + 3.4 + t * 1.2);
      leftPts.push({ x: px(off - r, y), y: Y(y) });
      rightPts.push({ x: px(off + r, y), y: Y(y) });
    }
    smooth(ctx, leftPts.concat(rightPts.reverse()));
    ctx.fillStyle = skin;
    ctx.fill();
  }

  // ── фотографичность: виньетка и зерно ──
  const vig = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(40,30,22,0.20)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  return { kind };
}
