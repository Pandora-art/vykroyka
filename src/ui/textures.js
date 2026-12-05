// Процедурные текстуры тканей для 3D-превью: рисуются на canvas и используются как заливка.
// Никаких картинок из интернета — всё генерируется в памяти.

/** Список текстур с человеческими названиями. */
export const TEXTURES = [
  { id: 'cotton', name: 'Хлопок (гладкий)' },
  { id: 'linen', name: 'Лён (фактура)' },
  { id: 'silk', name: 'Шёлк (блеск)' },
  { id: 'satin', name: 'Атлас (глянец)' },
  { id: 'wool', name: 'Шерсть (мягкая)' },
  { id: 'tweed', name: 'Твид (вкрапления)' },
  { id: 'knit', name: 'Трикотаж (петли)' },
  { id: 'fleece', name: 'Футер/флис (начес)' },
  { id: 'denim', name: 'Джинса (саржа)' },
  { id: 'leather', name: 'Кожа (мерея)' },
  { id: 'felt', name: 'Фетр (войлок)' },
  { id: 'lace', name: 'Кружево/сетка' },
  { id: 'plaid', name: 'Клетка' },
  { id: 'stripes', name: 'Полоска' },
  { id: 'raincoat', name: 'Плащёвка (гладкая)' },
  { id: 'fur', name: 'Мех' },
];

/** Какой текстуре соответствует ткань из базы знаний. */
export function textureForFabric(fabricId = '') {
  const id = String(fabricId);
  if (/linen|jute|canvas|tyk/.test(id)) return 'linen';
  if (/silk|chiffon|crepe|organza|taffeta/.test(id)) return 'silk';
  if (/satin|atlant/.test(id)) return 'satin';
  if (/wool|drape|loden|cashmere/.test(id)) return 'wool';
  if (/tweed/.test(id)) return 'tweed';
  if (/jersey|knit|rib|futer|interlock|biflex|supplex|kashkorse|modal|tencel|viscose/.test(id)) return 'knit';
  if (/fleece|futer-3|sweat/.test(id)) return 'fleece';
  if (/denim/.test(id)) return 'denim';
  if (/leather|suede|cork|faux-suede/.test(id)) return 'leather';
  if (/felt/.test(id)) return 'felt';
  if (/lace|tulle|mesh|net/.test(id)) return 'lace';
  if (/raincoat|nylon|membrane|oxford|tarp|softshell|neoprene/.test(id)) return 'raincoat';
  if (/fur/.test(id)) return 'fur';
  if (/patchwork/.test(id)) return 'plaid';
  return 'cotton';
}

// ───────────── рисование текстур ─────────────

function hexToRgb(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbs({ r, g, b }, k = 1, a = 1) {
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgba(${c(r)},${c(g)},${c(b)},${a})`;
}
function psrand(seed) {
  let s = seed || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Создать canvas-текстуру ткани нужного цвета.
 * @returns {HTMLCanvasElement} тайл (используется как pattern)
 */
export function fabricTile(kind, color, size = 96) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d');
  const rgb = hexToRgb(color);
  c.fillStyle = rgbs(rgb, 1);
  c.fillRect(0, 0, size, size);

  const rnd = psrand(kind.length * 7919 + (rgb.r + rgb.g * 3 + rgb.b * 7));

  switch (kind) {
    case 'linen': {
      // утолщения нитей
      c.globalAlpha = 0.16;
      for (let i = 0; i < size; i += 4) {
        c.fillStyle = rgbs(rgb, i % 8 === 0 ? 0.86 : 1.08);
        c.fillRect(0, i, size, 1.4);
        c.fillStyle = rgbs(rgb, i % 8 === 0 ? 1.1 : 0.92);
        c.fillRect(i, 0, 1.4, size);
      }
      break;
    }
    case 'silk': {
      const g = c.createLinearGradient(0, 0, 0, size);
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        g.addColorStop(t, rgbs(rgb, 0.9 + 0.24 * Math.sin(t * Math.PI * 2)));
      }
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
      break;
    }
    case 'satin': {
      const g = c.createLinearGradient(0, 0, size, size);
      g.addColorStop(0, rgbs(rgb, 1.22));
      g.addColorStop(0.45, rgbs(rgb, 0.92));
      g.addColorStop(0.6, rgbs(rgb, 1.28));
      g.addColorStop(1, rgbs(rgb, 0.95));
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
      break;
    }
    case 'wool': {
      c.globalAlpha = 0.18;
      for (let i = 0; i < 2600; i++) {
        c.fillStyle = rgbs(rgb, rnd() > 0.5 ? 1.14 : 0.86);
        c.fillRect(rnd() * size, rnd() * size, 1.6, 1.6);
      }
      break;
    }
    case 'tweed': {
      c.globalAlpha = 0.22;
      for (let i = 0; i < 900; i++) {
        c.fillStyle = rnd() > 0.6 ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.35)';
        c.fillRect(rnd() * size, rnd() * size, 2.2, 1.6);
      }
      c.globalAlpha = 0.12;
      for (let i = 0; i < size; i += 6) {
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(0, i, size, 1);
      }
      break;
    }
    case 'knit': {
      c.globalAlpha = 0.22;
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.lineWidth = 1.3;
      const s = 8;
      for (let y = 0; y < size + s; y += s) {
        for (let x = 0; x < size + s; x += s) {
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + s / 2, y + s * 0.8);
          c.lineTo(x + s, y);
          c.stroke();
        }
      }
      break;
    }
    case 'fleece': {
      c.globalAlpha = 0.2;
      for (let i = 0; i < 1800; i++) {
        c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.22)';
        const x = rnd() * size, y = rnd() * size, r = 1 + rnd() * 2.4;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      break;
    }
    case 'denim': {
      c.globalAlpha = 0.2;
      c.strokeStyle = 'rgba(255,255,255,0.5)';
      c.lineWidth = 1;
      for (let i = -size; i < size * 2; i += 4) {
        c.beginPath();
        c.moveTo(i, 0);
        c.lineTo(i + size, size);
        c.stroke();
      }
      c.globalAlpha = 0.1;
      for (let i = 0; i < 900; i++) {
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.fillRect(rnd() * size, rnd() * size, 1.5, 1.5);
      }
      break;
    }
    case 'leather': {
      c.globalAlpha = 0.16;
      for (let i = 0; i < 3200; i++) {
        c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.3)';
        c.fillRect(rnd() * size, rnd() * size, 1.2, 1.2);
      }
      break;
    }
    case 'felt': {
      c.globalAlpha = 0.22;
      for (let i = 0; i < 2400; i++) {
        c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.22)';
        c.fillRect(rnd() * size, rnd() * size, 2, 2);
      }
      break;
    }
    case 'lace': {
      c.globalAlpha = 0.35;
      for (let y = 0; y < size; y += 10) {
        for (let x = 0; x < size; x += 10) {
          c.fillStyle = 'rgba(255,255,255,0.65)';
          c.beginPath();
          c.arc(x + 5, y + 5, 2.6, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(0,0,0,0.25)';
          c.beginPath();
          c.arc(x + 5, y + 5, 1.1, 0, Math.PI * 2);
          c.fill();
        }
      }
      break;
    }
    case 'plaid': {
      c.globalAlpha = 0.25;
      c.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < size; i += 24) {
        c.fillRect(i, 0, 8, size);
        c.fillRect(0, i, size, 8);
      }
      c.globalAlpha = 0.18;
      c.fillStyle = 'rgba(0,0,0,0.6)';
      for (let i = 12; i < size; i += 24) {
        c.fillRect(i, 0, 2, size);
        c.fillRect(0, i, size, 2);
      }
      break;
    }
    case 'stripes': {
      c.globalAlpha = 0.22;
      c.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < size; i += 16) c.fillRect(i, 0, 7, size);
      break;
    }
    case 'raincoat': {
      const g = c.createLinearGradient(0, 0, size * 0.6, size);
      g.addColorStop(0, rgbs(rgb, 1.16));
      g.addColorStop(0.5, rgbs(rgb, 0.97));
      g.addColorStop(1, rgbs(rgb, 1.1));
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
      break;
    }
    case 'fur': {
      c.globalAlpha = 0.24;
      c.strokeStyle = 'rgba(255,255,255,0.6)';
      c.lineWidth = 1.2;
      for (let i = 0; i < 260; i++) {
        const x = rnd() * size, y = rnd() * size, l = 6 + rnd() * 9, a = -0.5 + rnd();
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
      break;
    }
    default: {
      // cotton: мелкая сетка
      c.globalAlpha = 0.12;
      for (let i = 0; i < size; i += 3) {
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.fillRect(0, i, size, 1);
        c.fillRect(i, 0, 1, size);
      }
    }
  }
  c.globalAlpha = 1;
  return cv;
}

/** Кэш текстур: ключ = вид + цвет. */
const cache = new Map();
export function getTexture(kind, color) {
  const key = `${kind}|${color}`;
  if (cache.has(key)) return cache.get(key);
  const tile = fabricTile(kind, color, 96);
  cache.set(key, tile);
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  return tile;
}
