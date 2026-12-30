// Свой писатель PDF 1.4 без библиотек (чистый JS: Node, браузер, Electron — никаких Node-API).
//
//   const w = new PdfWriter({ title, creator, author, subject });
//   const pg = w.addPage(widthPt, heightPt);          // страницы могут быть разных размеров
//   pg.setView(PT_PER_CM, 0, 0);                      // единицы чертежа → pt, ось Y вниз от левого верхнего угла страницы
//   pg.lineWidth(0.02); pg.strokeColor('#000'); pg.m(1, 1); pg.l(5, 1); pg.S();
//   const bytes = await w.finish();                   // Uint8Array; потоки сжимаются Flate (CompressionStream), если он есть
//
// Все числа в потоке округляются до 0,01 pt. Весь текст рисуется контурами (шрифты в PDF не встраиваются).

export const PT_PER_CM = 72 / 2.54; // 28,3465 pt в сантиметре
export const PT_PER_MM = PT_PER_CM / 10;
export const A4_W_PT = (210 / 25.4) * 72; // 595,2756
export const A4_H_PT = (297 / 25.4) * 72; // 841,8898
export const MAX_PAGE_PT = 14400; // лимит PDF 1.x: 200 дюймов = 508 см

const enc = new TextEncoder();

/** Число для потока: округление до 0,01 (без экспоненты). */
export function num(v) {
  const r = Math.round(v * 100) / 100;
  return r === 0 ? '0' : String(r);
}
const num3 = (v) => String(Math.round(v * 1000) / 1000 || 0);

/** Цвет → компоненты 0..1: '#rgb' | '#rrggbb' | [r,g,b] (0..1) | число (серый 0..1). */
export function parseColor(c) {
  if (c == null) return null;
  if (typeof c === 'number') return [c, c, c];
  if (Array.isArray(c)) return c;
  let s = String(c).trim();
  if (s[0] === '#') {
    s = s.slice(1);
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const v = parseInt(s.slice(0, 6), 16);
    if (Number.isFinite(v)) return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  }
  const names = { black: [0, 0, 0], white: [1, 1, 1], red: [1, 0, 0], gray: [0.5, 0.5, 0.5], grey: [0.5, 0.5, 0.5] };
  return names[s.toLowerCase()] || [0, 0, 0];
}
function colorOps(rgb, stroke) {
  const [r, g, b] = rgb;
  if (r === g && g === b) return `${num3(r)} ${stroke ? 'G' : 'g'}`;
  return `${num3(r)} ${num3(g)} ${num3(b)} ${stroke ? 'RG' : 'rg'}`;
}

const CAPS = { butt: 0, round: 1, square: 2, projecting: 2 };
const JOINS = { miter: 0, round: 1, bevel: 2 };

export class PdfPage {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.ops = [];
    this.scale = 1; // pt на единицу чертежа
    this.ox = 0; // смещение начала чертежа от левого края, pt
    this.oy = 0; // смещение начала чертежа от ВЕРХНЕГО края, pt (ось Y вниз)
    this._gs = { fill: '', stroke: '', lw: '', dash: '', cap: '', join: '' };
    this._stack = [];
  }

  /** Единицы чертежа: X = ox + x·scale (pt вправо), Y — вниз от верхнего края страницы. */
  setView(scale = 1, ox = 0, oy = 0) {
    this.scale = scale;
    this.ox = ox;
    this.oy = oy;
    return this;
  }
  X(x) { return this.ox + x * this.scale; }
  Y(y) { return this.height - (this.oy + y * this.scale); }

  raw(s) { this.ops.push(s); return this; }
  q() { this.ops.push('q'); this._stack.push({ ...this._gs }); return this; }
  Q() {
    this.ops.push('Q');
    if (this._stack.length) this._gs = this._stack.pop();
    return this;
  }

  // ───── состояние графики (дублирующие операторы не пишутся) ─────
  lineWidth(w, min = 0) {
    const v = num(Math.max(w * this.scale, min));
    if (this._gs.lw !== v) { this._gs.lw = v; this.ops.push(`${v} w`); }
    return this;
  }
  dash(arr, phase = 0) {
    const a = arr && arr.length ? `[${arr.map((x) => num(x * this.scale)).join(' ')}] ${num(phase * this.scale)} d` : '[] 0 d';
    if (this._gs.dash !== a) { this._gs.dash = a; this.ops.push(a); }
    return this;
  }
  cap(c) {
    const v = typeof c === 'number' ? c : CAPS[c] ?? 0;
    if (this._gs.cap !== v) { this._gs.cap = v; this.ops.push(`${v} J`); }
    return this;
  }
  join(j) {
    const v = typeof j === 'number' ? j : JOINS[j] ?? 0;
    if (this._gs.join !== v) { this._gs.join = v; this.ops.push(`${v} j`); }
    return this;
  }
  fillColor(c) {
    const o = colorOps(parseColor(c) || [0, 0, 0], false);
    if (this._gs.fill !== o) { this._gs.fill = o; this.ops.push(o); }
    return this;
  }
  strokeColor(c) {
    const o = colorOps(parseColor(c) || [0, 0, 0], true);
    if (this._gs.stroke !== o) { this._gs.stroke = o; this.ops.push(o); }
    return this;
  }

  // ───── построение пути (координаты чертежа) ─────
  m(x, y) { this.ops.push(`${num(this.X(x))} ${num(this.Y(y))} m`); return this; }
  l(x, y) { this.ops.push(`${num(this.X(x))} ${num(this.Y(y))} l`); return this; }
  c(x1, y1, x2, y2, x, y) {
    this.ops.push(`${num(this.X(x1))} ${num(this.Y(y1))} ${num(this.X(x2))} ${num(this.Y(y2))} ${num(this.X(x))} ${num(this.Y(y))} c`);
    return this;
  }
  h() { this.ops.push('h'); return this; }
  /** Прямоугольник (x, y — левый верхний угол в единицах чертежа; w, h > 0 — вправо и вниз). */
  rect(x, y, w, h) {
    this.ops.push(`${num(this.X(x))} ${num(this.Y(y + h))} ${num(w * this.scale)} ${num(h * this.scale)} re`);
    return this;
  }

  // ───── рисование пути ─────
  S() { this.ops.push('S'); return this; } // обводка
  s() { this.ops.push('s'); return this; } // замкнуть и обвести
  f() { this.ops.push('f'); return this; } // заливка (nonzero)
  fEO() { this.ops.push('f*'); return this; } // заливка (even-odd)
  B() { this.ops.push('B'); return this; } // заливка + обводка
  n() { this.ops.push('n'); return this; } // конец пути без рисования
  clip() { this.ops.push('W n'); return this; } // отсечение по построенному пути
  clipRect(x, y, w, h) { return this.rect(x, y, w, h).clip(); }

  // ───── рисование сцены (примитивы формата Scene) ─────
  /** Команды пути Scene ([['M',x,y], ['L',…], ['C',…], ['Q',…], ['Z']]) → путь PDF; квадратичные кривые переводятся в кубические. */
  scenePath(cmds, dx = 0, dy = 0) {
    let cx = 0, cy = 0; // текущая точка (для Q)
    let started = false;
    for (const c of cmds) {
      const op = c[0];
      if (op === 'M') {
        this.m(c[1] + dx, c[2] + dy);
        cx = c[1]; cy = c[2];
        started = true;
      } else if (op === 'L') {
        if (!started) { this.m(c[1] + dx, c[2] + dy); started = true; }
        else this.l(c[1] + dx, c[2] + dy);
        cx = c[1]; cy = c[2];
      } else if (op === 'C') {
        this.c(c[1] + dx, c[2] + dy, c[3] + dx, c[4] + dy, c[5] + dx, c[6] + dy);
        cx = c[5]; cy = c[6];
      } else if (op === 'Q') {
        // кубический эквивалент квадратичной кривой Безье
        const c1x = cx + (2 / 3) * (c[1] - cx), c1y = cy + (2 / 3) * (c[2] - cy);
        const c2x = c[3] + (2 / 3) * (c[1] - c[3]), c2y = c[4] + (2 / 3) * (c[2] - c[4]);
        this.c(c1x + dx, c1y + dy, c2x + dx, c2y + dy, c[3] + dx, c[4] + dy);
        cx = c[3]; cy = c[4];
      } else if (op === 'Z') {
        this.h();
      }
    }
    return this;
  }
}

// ───────────── сжатие и сборка файла ─────────────

/** Flate-сжатие средствами платформы (zlib-формат, как ждёт /FlateDecode). null — если недоступно. */
async function flate(bytes) {
  if (typeof CompressionStream === 'undefined' || typeof Blob === 'undefined' || typeof Response === 'undefined') return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

const pdfString = (s) => `(${String(s ?? '').replace(/[\\()]/g, (m) => '\\' + m).replace(/[\r\n]+/g, ' ')})`;
// метаданные в PDF записываются как UTF-16BE с BOM — так кириллица читается любым просмотрщиком
function textString(s) {
  const bytes = [0xfe, 0xff];
  for (const ch of String(s ?? '')) {
    const c = ch.codePointAt(0);
    if (c < 0x10000) bytes.push((c >> 8) & 255, c & 255);
    else {
      const v = c - 0x10000;
      const hi = 0xd800 + (v >> 10), lo = 0xdc00 + (v & 1023);
      bytes.push((hi >> 8) & 255, hi & 255, (lo >> 8) & 255, lo & 255);
    }
  }
  return `<${bytes.map((b) => b.toString(16).padStart(2, '0')).join('')}>`;
}

export class PdfWriter {
  /** meta: { title, creator, subject, keywords, producer } */
  constructor(meta = {}) {
    this.meta = meta;
    this.pages = [];
  }

  /** Новая страница; w, h — в pt. */
  addPage(w, h) {
    const p = new PdfPage(w, h);
    this.pages.push(p);
    return p;
  }

  async finish() {
    const bodies = [null]; // bodies[i] для объекта i (с 1)
    const reserve = () => {
      bodies.push(null);
      return bodies.length - 1;
    };
    const set = (n, v) => {
      bodies[n] = v;
    };
    const enc = new TextEncoder();
    const nCat = reserve();
    const nPages = reserve();
    const nInfo = reserve();
    const kids = [];
    for (const p of this.pages) {
      const raw = enc.encode(p.ops.join('\n'));
      const z = await flate(raw);
      const data = z || raw;
      const nCont = reserve();
      set(nCont, { dict: `/Length ${data.length}${z ? ' /Filter /FlateDecode' : ''}`, data });
      const nPage = reserve();
      set(nPage, `<< /Type /Page /Parent ${nPages} 0 R /MediaBox [0 0 ${num(p.width)} ${num(p.height)}] /Contents ${nCont} 0 R /Resources << /ProcSet [/PDF] /ExtGState << >> >> >>`);
      kids.push(`${nPage} 0 R`);
    }
    set(nCat, `<< /Type /Catalog /Pages ${nPages} 0 R >>`);
    set(nPages, `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`);
    const m = this.meta;
    set(
      nInfo,
      `<< /Title ${textString(m.title)} /Creator ${textString(m.creator || 'КройКрафт')} /Producer ${textString(m.producer || 'КройКрафт')}` +
        `${m.subject ? ` /Subject ${textString(m.subject)}` : ''}${m.keywords ? ` /Keywords ${textString(m.keywords)}` : ''} >>`,
    );

    const chunks = [];
    let len = 0;
    const add = (data) => {
      const b = typeof data === 'string' ? enc.encode(data) : data;
      chunks.push(b);
      len += b.length;
    };
    add(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // %PDF-1.4 + бинарный маркер
    const offsets = new Array(bodies.length).fill(0);
    for (let i = 1; i < bodies.length; i++) {
      offsets[i] = len;
      add(`${i} 0 obj\n`);
      const body = bodies[i];
      if (body && typeof body === 'object' && body.data) {
        add(`<< ${body.dict} >>\nstream\n`);
        add(body.data);
        add('\nendstream');
      } else {
        add(body == null ? '<< >>' : String(body));
      }
      add('\nendobj\n');
    }
    const xrefPos = len;
    let xref = `xref\n0 ${bodies.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < bodies.length; i++) xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    add(xref);
    add(`trailer\n<< /Size ${bodies.length} /Root ${nCat} 0 R /Info ${nInfo} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`);
    const out = new Uint8Array(len);
    let o = 0;
    for (const c of chunks) {
      out.set(c, o);
      o += c.length;
    }
    return out;
  }
}

export { pdfString, textString };
