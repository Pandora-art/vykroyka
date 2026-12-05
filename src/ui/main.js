// «Выкройка» — логика интерфейса.
// Работает полностью офлайн: все модели и построения — в этом же файле после сборки.

import '../all-models.js';
import {
  listModels, getModel, paramSpecs, buildPattern, CATEGORIES, modelAudiences, SECTIONS, sectionOf,
  evaluateMatches, evaluateChecks,
} from '../registry.js';
import {
  AUDIENCES, MEASURES, GROUPS, BASE_IDS, SIZES, sizePreset, completeMeasures, checkMeasures,
} from '../measures/catalog.js';
import { pluralRu } from '../core/piece.js';
import * as out from '../output/index.js';
import { renderPhoto, garmentKind } from './photo.js';
import { TEXTURES, textureForFabric } from './textures.js';
import { PHOTO_SAMPLES, PHOTO_CREDITS } from './photos.js';
import { FABRICS, FABRIC_GROUPS } from '../kb/fabrics.js';
import { NOTIONS, TOOLS } from '../kb/notions.js';
import { SEAMS, SEAM_GROUPS } from '../kb/seams.js';
import { FEET, FEET_GROUPS } from '../kb/feet.js';
import { FEET_PHOTOS, FEET_PHOTO_CREDITS } from '../kb/feet-photos.js';
import { footSvg } from './foot-svg.js';

const LS_KEY = 'vykroyka.v1';
const AUD_ORDER = ['women', 'men', 'girls', 'boys'];
const GROUP_ORDER = ['base', 'upper', 'lower', 'other'];

const state = {
  aud: 'women',
  section: 'clothing', // раздел каталога: одежда / аксессуары / игрушки / животные
  modelId: null,
  category: null,
  query: '',
  measures: {}, // { women: { height, bust, … }, men: {…}, … }
  params: {},   // { modelId: { paramId: value } }
  sa: 1,
  hem: null,
  nav: 'catalog',     // catalog | kb | online
  v3: { color: '#c2552f', opacity: 92, rotate: 0.14, pitch: 0.06, texture: 'cotton' },
  kbTab: 'fabrics',
  kbQuery: '',
  online: { modelId: null, width: 140, piece: 100, fabric: 'cotton-linen', color: '' },
  fabricWidth: 140,   // ширина ткани для расчёта расхода, см
  pieceLength: 100,   // длина отреза, если ткань продаётся кусками (0 — покупаю метражом)

  withSA: true,
  profiles: [],
  zoom: null,   // px на см; null — «вписать»
};

let current = null;   // результат buildPattern
let currentModel = null;
let rebuildTimer = 0;
const thumbCache = new Map();
const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
};

// ───────────── сохранение состояния ─────────────

function load() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (s.aud && AUD_ORDER.includes(s.aud)) state.aud = s.aud;
    if (s.section && SECTIONS.some((x) => x.id === s.section)) state.section = s.section;
    if (s.modelId) state.modelId = s.modelId;
    if (s.measures) state.measures = s.measures;
    if (s.params) state.params = s.params;
    if (Number.isFinite(s.sa)) state.sa = s.sa;
    if (s.hem !== undefined) state.hem = s.hem;
    if (Number.isFinite(s.fabricWidth)) state.fabricWidth = s.fabricWidth;
    if (Number.isFinite(s.pieceLength)) state.pieceLength = s.pieceLength;
    if (s.v3) state.v3 = { ...state.v3, ...s.v3 };
    if (s.online) state.online = { ...state.online, ...s.online };
    if (typeof s.withSA === 'boolean') state.withSA = s.withSA;
    if (Array.isArray(s.profiles)) state.profiles = s.profiles;
  } catch {
    /* повреждённые данные не мешают работе */
  }
}
function save() {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({
      aud: state.aud, section: state.section, modelId: state.modelId, measures: state.measures, params: state.params,
      sa: state.sa, hem: state.hem, withSA: state.withSA, profiles: state.profiles,
      fabricWidth: state.fabricWidth, pieceLength: state.pieceLength,
      v3: state.v3, online: state.online,
    }));
  } catch {
    /* переполнение хранилища — не критично */
  }
}

const audMeasures = () => (state.measures[state.aud] = state.measures[state.aud] || {});
const modelParams = (id) => (state.params[id] = state.params[id] || {});

// ───────────── утилиты ─────────────

let toastTimer = 0;
function toast(msg, isErr = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast${isErr ? ' err' : ''}`;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
}

function modal(title, html) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  $('#modal').hidden = false;
}
const closeModal = () => { $('#modal').hidden = true; };

const fmt = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '—');

const slug = (s) => String(s).replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').slice(0, 60);

/** Мерки для построения: только те, что человек ввёл (пустые значения уходят). */
function measuresFor(model) {
  const src = audMeasures();
  const m = {};
  for (const [k, v] of Object.entries(src)) {
    const n = typeof v === 'string' ? parseFloat(String(v).replace(',', '.')) : v;
    if (Number.isFinite(n) && n > 0) m[k] = n;
  }
  return m;
}

/** Значения «авто» для подсказок в полях мерок. */
function autoPreview() {
  try {
    const { m, auto } = completeMeasures(state.aud, measuresFor(currentModel || { measures: [] }));
    return { m, auto };
  } catch {
    return { m: {}, auto: {} };
  }
}

// ───────────── экран выбора ─────────────

/** Переключатель разделов каталога: Одежда / Аксессуары / Игрушки / Для животных. */
function renderSectionSwitch() {
  const box = $('#section-switch');
  if (!box) return;
  box.innerHTML = '';
  for (const sec of SECTIONS) {
    const count = listModels({ section: sec.id }).length;
    if (!count) continue;
    const b = el('button');
    b.type = 'button';
    b.innerHTML = `${escapeHtml(sec.name)}<span class="count">${count}</span>`;
    b.className = sec.id === state.section ? 'active' : '';
    b.setAttribute('role', 'tab');
    b.onclick = () => {
      state.section = sec.id;
      state.category = null;
      save();
      renderCatalog();
    };
    box.appendChild(b);
  }
}

function renderAudSwitch() {
  const box = $('#aud-switch');
  box.innerHTML = '';
  // выбор «для кого» нужен только в разделе одежды
  box.hidden = state.section !== 'clothing';
  if (state.section !== 'clothing') return;
  for (const a of AUD_ORDER) {
    const models = listModels({ audience: a, section: 'clothing' });
    if (!models.length) continue;
    const b = el('button');
    b.type = 'button';
    b.textContent = AUDIENCES[a].short;
    b.className = a === state.aud ? 'active' : '';
    b.setAttribute('role', 'tab');
    b.onclick = () => {
      state.aud = a;
      state.category = null;
      save();
      renderCatalog();
    };
    box.appendChild(b);
  }
}

function renderChips() {
  const box = $('#cat-chips');
  box.innerHTML = '';
  const all = listModels({ audience: state.aud, section: state.section });
  const chip = (id, name, count) => {
    const b = el('button', `chip${state.category === id ? ' active' : ''}`);
    b.type = 'button';
    b.innerHTML = `${name}<span class="count">${count}</span>`;
    b.onclick = () => { state.category = id; renderChips(); renderGrid(); };
    return b;
  };
  box.appendChild(chip(null, 'Все', all.length));
  for (const c of CATEGORIES) {
    if ((c.section || 'clothing') !== state.section) continue;
    const n = all.filter((m) => m.category === c.id).length;
    if (n) box.appendChild(chip(c.id, c.name, n));
  }
}

function thumbFor(model) {
  const key = `${state.aud}|${model.id}`;
  if (thumbCache.has(key)) return thumbCache.get(key);
  let svg = '';
  try {
    const size = { women: 46, men: 50, girls: 128, boys: 128 }[state.aud];
    const row = (SIZES[state.aud] || []).find((r) => r.size === size) || (SIZES[state.aud] || [])[0];
    const res = buildPattern(model, {
      audience: state.aud,
      measures: row ? { height: row.height, bust: row.bust, waist: row.waist, hip: row.hip } : {},
    });
    svg = out.thumbnailSvg(res, { size: 200 });
  } catch {
    svg = '';
  }
  thumbCache.set(key, svg);
  return svg;
}

function renderGrid() {
  const grid = $('#model-grid');
  grid.innerHTML = '';
  const models = listModels({ audience: state.aud, section: state.section, category: state.category || undefined, query: state.query });
  $('#grid-empty').hidden = models.length > 0;
  for (const model of models) {
    const card = el('button', 'card');
    card.type = 'button';
    const thumb = el('div', 'card-thumb');
    const holder = el('div');
    holder.style.cssText = 'width:100%;height:100%;display:flex;align-items:center;justify-content:center';
    holder.innerHTML = `<span class="ph">✂</span>`;
    thumb.appendChild(holder);
    const body = el('div', 'card-body');
    const level = Math.max(1, Math.min(3, model.level || 1));
    body.innerHTML = `
      <div class="card-name">${escapeHtml(model.name)}</div>
      <div class="card-sum">${escapeHtml(model.summary || '')}</div>
      <div class="card-meta">
        <span class="level">${[1, 2, 3].map((i) => `<i class="${i <= level ? 'on' : ''}"></i>`).join('')} ${['Лёгкая', 'Средняя', 'Сложная'][level - 1]}</span>
      </div>`;
    card.append(thumb, body);
    card.onclick = () => openModel(model.id);
    grid.appendChild(card);
    // мини-эскиз считаем лениво (когда карточка видна)
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.disconnect();
        const svg = thumbFor(model);
        if (svg) holder.innerHTML = svg;
      }
    }, { rootMargin: '200px' });
    io.observe(card);
  }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderCatalog() {
  renderSectionSwitch();
  renderAudSwitch();
  renderChips();
  renderGrid();
  const h = $('#choose-title');
  if (h) h.textContent = state.section === 'clothing' ? 'Что будем шить?' : state.section === 'accessories' ? 'Аксессуары: что сошьём?' : state.section === 'toys' ? 'Игрушки из фетра' : 'Для животных';
}

// ───────────── конструктор ─────────────

function openModel(id) {
  currentModel = getModel(id);
  state.modelId = id;
  state.zoom = null;
  if (!modelAudiences(currentModel).includes(state.aud)) state.aud = modelAudiences(currentModel)[0];
  // при первом открытии подставим типовой размер — сразу видно выкройку, дальше человек правит цифры под себя
  const hasAny = Object.keys(audMeasures()).length > 0;
  if (!hasAny) {
    const preset = sizePreset(state.aud, { women: 46, men: 50, girls: 128, boys: 128 }[state.aud]);
    if (preset) Object.assign(audMeasures(), preset);
  }
  save();
  showScreen('build');
  renderSidebar();
  $('#build-name').textContent = currentModel.name;
  $('#build-summary').textContent = currentModel.summary || '';
  current = null;
  renderSizeSelect();
  renderMeasures();
  renderParams();
  renderAllowances();
  renderProfiles();
  rebuild();
}

function renderSizeSelect() {
  const sel = $('#size-select');
  sel.innerHTML = '';
  const list = SIZES[state.aud] || [];
  const isKids = state.aud === 'girls' || state.aud === 'boys';
  const first = el('option');
  first.value = '';
  first.textContent = isKids ? '— выбрать рост —' : '— выбрать размер —';
  sel.appendChild(first);
  for (const row of list) {
    const o = el('option');
    o.value = String(row.size);
    o.textContent = isKids
      ? `${row.size} см (ОГ ${row.bust}, ОТ ${row.waist}, ОБ ${row.hip})`
      : `${row.size} (ОГ ${row.bust}, ОТ ${row.waist}, ОБ ${row.hip})`;
    sel.appendChild(o);
  }
  sel.onchange = () => {
    const preset = sizePreset(state.aud, Number(sel.value));
    if (!preset) return;
    const m = audMeasures();
    for (const [k, v] of Object.entries(preset)) m[k] = v;
    save();
    renderMeasures();
    renderParams();
    rebuild();
  };
}

/** Порядок мерок для формы: сначала основные, затем остальные по группам. */
function measuresOfModel() {
  const need = new Set(currentModel.measures || []);
  const out = [];
  for (const g of GROUP_ORDER) {
    const ids = [...need].filter((id) => MEASURES[id] && MEASURES[id].group === g);
    if (ids.length) out.push([g, ids]);
  }
  return out;
}

function renderMeasures() {
  const box = $('#measures-form');
  box.innerHTML = '';
  const { m: autoM, auto } = autoPreview();
  for (const [group, ids] of measuresOfModel()) {
    if (ids.length > BASE_IDS.filter((b) => ids.includes(b)).length) {
      box.appendChild(el('div', 'mgroup-title', GROUPS[group]));
    }
    for (const id of ids) {
      const d = MEASURES[id];
      const v = audMeasures()[id];
      const field = el('div', `field${v === undefined || v === '' ? ' auto' : ''}`);
      const label = el('span');
      label.innerHTML = `${escapeHtml(d.label)} <span class="code">${escapeHtml(d.code || '')}</span>`;
      const help = el('button', 'reset');
      help.type = 'button';
      help.textContent = 'ⓘ';
      help.title = d.help || '';
      help.onclick = (e) => {
        e.preventDefault();
        modal(d.label, `<p>${escapeHtml(d.help || '')}</p><p style="color:#8b8279;font-size:13px">Обычные значения: ${d.min}–${d.max} см.</p>`);
      };
      label.appendChild(help);
      const row = el('div', 'row');
      const inp = el('input');
      inp.type = 'number';
      inp.step = '0.5';
      inp.inputMode = 'decimal';
      inp.value = v === undefined || v === '' ? '' : String(v).replace('.', ',');
      inp.placeholder = auto[id] && Number.isFinite(autoM[id]) ? `авто ${fmt(autoM[id])}` : '—';
      inp.oninput = () => {
        const t = inp.value.trim();
        const n = parseFloat(t.replace(',', '.'));
        const mm = audMeasures();
        if (!t) delete mm[id];
        else if (Number.isFinite(n)) mm[id] = n;
        field.classList.toggle('auto', !t);
        save();
        scheduleRebuild();
      };
      row.appendChild(inp);
      row.appendChild(el('span', 'unit', 'см'));
      field.append(label, row);
      box.appendChild(field);
    }
  }
  $('#btn-measures-clear').onclick = () => {
    state.measures[state.aud] = {};
    save();
    renderMeasures();
    renderParams();
    rebuild();
  };
}

function renderParams() {
  const box = $('#params-form');
  box.innerHTML = '';
  const { m } = autoPreview();
  const user = modelParams(currentModel.id);
  let specs = [];
  try {
    specs = paramSpecs(currentModel, m, state.aud);
  } catch (e) {
    box.appendChild(el('p', 'hint', 'Параметры станут доступны, когда будут введены мерки.'));
    return;
  }
  for (const s of specs) {
    const field = el('div', 'field');
    const label = el('span');
    label.textContent = s.label + (s.unit ? `, ${s.unit}` : '');
    if (s.help) {
      const h = el('button', 'reset');
      h.type = 'button';
      h.textContent = 'ⓘ';
      h.onclick = (e) => { e.preventDefault(); modal(s.label, `<p>${escapeHtml(s.help)}</p>`); };
      label.appendChild(h);
    }
    field.appendChild(label);
    if (s.type === 'number') {
      const row = el('div', 'row');
      const inp = el('input');
      inp.type = 'number';
      inp.step = String(s.step ?? 1);
      inp.min = String(s.min);
      inp.max = String(s.max);
      const cur = user[s.id] !== undefined ? user[s.id] : s.default;
      inp.value = String(Math.round(Number(cur) * 10) / 10).replace('.', ',');
      inp.oninput = () => {
        const n = parseFloat(inp.value.replace(',', '.'));
        if (Number.isFinite(n)) user[s.id] = n;
        else delete user[s.id];
        save();
        scheduleRebuild();
      };
      row.appendChild(inp);
      row.appendChild(el('span', 'unit', s.unit || ''));
      field.appendChild(row);
      field.appendChild(el('div', 'hint', `${fmt(s.min)} … ${fmt(s.max)}`));
    } else if (s.type === 'select') {
      const seg = el('div', 'seg');
      const cur = user[s.id] !== undefined ? user[s.id] : s.default;
      for (const o of s.options) {
        const b = el('button', String(o.value) === String(cur) ? 'active' : '');
        b.type = 'button';
        b.textContent = o.label;
        b.onclick = () => {
          user[s.id] = o.value;
          save();
          renderParams();
          rebuild();
        };
        seg.appendChild(b);
      }
      field.appendChild(seg);
    } else if (s.type === 'bool') {
      const lab = el('label', 'switch');
      const inp = el('input');
      inp.type = 'checkbox';
      inp.checked = user[s.id] !== undefined ? !!user[s.id] : !!s.default;
      inp.onchange = () => { user[s.id] = inp.checked; save(); scheduleRebuild(); };
      lab.append(inp, el('span', null, inp.checked ? 'Да' : 'Нет'));
      field.appendChild(lab);
    }
    box.appendChild(field);
  }
  $('#btn-params-reset').onclick = () => {
    delete state.params[currentModel.id];
    save();
    renderParams();
    rebuild();
  };
}

function renderAllowances() {
  const withSA = $('#with-sa');
  const saV = $('#sa-value');
  const hemV = $('#hem-value');
  withSA.checked = state.withSA;
  saV.value = String(state.sa).replace('.', ',');
  hemV.value = String(state.hem ?? currentModel?.hem ?? 3).replace('.', ',');
  const sync = () => { $('#sa-fields').style.opacity = withSA.checked ? '1' : '.45'; };
  sync();
  withSA.onchange = () => { state.withSA = withSA.checked; sync(); save(); rebuild(); };
  saV.onchange = () => {
    const n = parseFloat(saV.value.replace(',', '.'));
    if (Number.isFinite(n) && n >= 0 && n <= 5) { state.sa = n; save(); rebuild(); }
  };
  hemV.onchange = () => {
    const n = parseFloat(hemV.value.replace(',', '.'));
    if (Number.isFinite(n) && n >= 0 && n <= 15) { state.hem = n; save(); rebuild(); }
  };
}

function renderProfiles() {
  const sel = $('#profile-select');
  sel.innerHTML = '';
  const first = el('option');
  first.value = '';
  first.textContent = state.profiles.length ? '— профиль мерок —' : '— нет сохранённых —';
  sel.appendChild(first);
  state.profiles.forEach((p, i) => {
    const o = el('option');
    o.value = String(i);
    const cnt = p.measures ? Object.keys(p.measures).length : 0;
    o.textContent = `${p.name} — ${AUDIENCES[p.aud]?.short || p.aud}, ${cnt} ${pluralRu(cnt, 'мерка', 'мерки', 'мерок')}`;
    sel.appendChild(o);
  });
  $('#btn-profile-save').onclick = () => {
    // prompt() в Electron не работает — делаем свой диалог: имя + для кого
    const hasMeasures = Object.keys(audMeasures()).length > 0;
    if (!hasMeasures) {
      toast('Сначала введите хотя бы основные мерки', true);
      return;
    }
    const audOptions = AUD_ORDER.filter((a) => AUDIENCES[a]).map((a) => `<option value="${a}"${a === state.aud ? ' selected' : ''}>${AUDIENCES[a].short}</option>`).join('');
    modal('Сохранить мерки', `
      <p style="margin-top:0">Мерки сохранятся в этом браузере/программе и не отправляются в интернет.</p>
      <label class="field" style="margin-bottom:14px">
        <span>Название профиля</span>
        <input type="text" id="profile-name-input" placeholder="Например: Я, Мама, Сын" value="${state.profiles.length ? '' : 'Я'}" maxlength="40" autocomplete="off">
      </label>
      <label class="field" style="margin-bottom:16px">
        <span>Для кого мерки</span>
        <select id="profile-aud-select">${audOptions}</select>
      </label>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn btn-ghost btn-small" id="profile-cancel">Отмена</button>
        <button class="btn btn-primary btn-small" id="profile-ok"><span>Сохранить</span></button>
      </div>`);
    const inp = $('#profile-name-input');
    inp.focus();
    inp.select();
    const doSave = () => {
      const nm = (inp.value || '').trim() || `Профиль ${state.profiles.length + 1}`;
      const aud = $('#profile-aud-select').value;
      const measures = { ...audMeasures() };
      // профиль с тем же именем и тем же «для кого» — обновляем, а не дублируем
      const same = state.profiles.findIndex((p) => p.name.toLowerCase() === nm.toLowerCase() && p.aud === aud);
      if (same >= 0) state.profiles[same] = { name: nm.slice(0, 40), aud, measures };
      else state.profiles.push({ name: nm.slice(0, 40), aud, measures });
      save();
      closeModal();
      renderProfiles();
      toast(`Мерки сохранены: ${nm} (${AUDIENCES[aud]?.short || aud})`);
    };
    $('#profile-ok').onclick = doSave;
    $('#profile-cancel').onclick = closeModal;
    inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); doSave(); } };
  };
  $('#btn-profile-load').onclick = () => {
    const i = Number(sel.value);
    if (!Number.isFinite(i) || !state.profiles[i]) return toast('Выберите профиль', true);
    const p = state.profiles[i];
    state.aud = p.aud;
    state.measures[p.aud] = { ...p.measures };
    save();
    renderSizeSelect();
    renderMeasures();
    renderParams();
    rebuild();
    toast(`Мерки загружены: ${p.name}`);
  };
  $('#btn-profile-del').onclick = () => {
    const i = Number(sel.value);
    if (!Number.isFinite(i) || !state.profiles[i]) return toast('Выберите профиль', true);
    state.profiles.splice(i, 1);
    save();
    renderProfiles();
  };
}

function scheduleRebuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(rebuild, 160);
}

/** Пересчёт выкройки и обновление всех блоков. */
function rebuild() {
  if (!currentModel) return;
  $('#build-badges').innerHTML = '';
  const msg = $('#stage-msg');
  msg.hidden = true;
  let result = null;
  try {
    result = buildPattern(currentModel, {
      audience: state.aud,
      measures: measuresFor(currentModel),
      params: modelParams(currentModel.id),
      sa: state.sa,
      hem: state.hem ?? undefined,
    });
  } catch (e) {
    current = null;
    const msgText = String(e.message || e);
    if (/Не задана (основная )?мерка/.test(msgText)) {
      showStageMessage('Введите мерки', `${msgText}. Заполните поля слева — выкройка появится сразу.`);
    } else {
      showStageMessage('Не удалось построить выкройку', msgText);
    }
    $('#dl-info').textContent = 'Проверьте мерки';
    return;
  }
  current = result;
  const warns = checkMeasures(state.aud, result.m).filter((w) => !result.auto[Object.keys(MEASURES).find((k) => w.includes(MEASURES[k].label)) || '']);
  // у некоторых моделей (игрушки из фетра) детали кроятся без припусков — показываем это честно
  const hasSA = result.pieces.some((pc) => (pc.edges || []).some((e) => (e.sa || 0) > 0.001));
  $('#build-badges').innerHTML = `
    <span class="badge">${result.pieces.length} ${pluralRu(result.pieces.length, 'деталь', 'детали', 'деталей')}</span>
    <span class="badge">${AUDIENCES[state.aud].short}</span>
    ${!hasSA ? '<span class="badge">без припусков</span>' : state.withSA ? '<span class="badge ok">с припусками</span>' : '<span class="badge">без припусков</span>'}`;
  renderPreview();
  renderPieces();
  renderHow();
  updateDownloads();
  if (!$('#tab-view3d')?.hidden) requestAnimationFrame(render3DView);
  if (warns.length) showStageMessage('Проверьте мерки', warns.join('. '), true);
}

function showStageMessage(title, text, soft = false) {
  const msg = $('#stage-msg');
  msg.hidden = false;
  msg.innerHTML = `<b>${escapeHtml(title)}</b>${escapeHtml(text)}`;
  if (!soft) $('#sheet').innerHTML = '';
}


/**
 * Добавляет в SVG-предпросмотр линейку по верхнему и левому краю (единицы — сантиметры,
 * поэтому она масштабируется вместе с выкройкой). Штрихи через 1 см, длинные — через 5, подписи — через 10 см.
 */
function withRuler(svg, w, h) {
  if (!svg || !Number.isFinite(w) || !Number.isFinite(h)) return svg;
  const lines = [];
  const labels = [];
  const step = 1;
  const tickLen = (v) => (v % 10 === 0 ? 0.75 : v % 5 === 0 ? 0.55 : 0.32);
  for (let x = 0; x <= w; x += step) {
    lines.push(`M${x.toFixed(2)} 0V${tickLen(x).toFixed(2)}`);
    if (x % 10 === 0 && x > 0) labels.push(`<text x="${x.toFixed(2)}" y="1.15" text-anchor="middle">${x}</text>`);
  }
  for (let y = 0; y <= h; y += step) {
    lines.push(`M0 ${y.toFixed(2)}H${tickLen(y).toFixed(2)}`);
    if (y % 10 === 0 && y > 0) labels.push(`<text x="0.35" y="${(y - 0.55).toFixed(2)}" text-anchor="start">${y}</text>`);
  }
  // 10 см заштрихованная шкала для ориентира
  const ruler = `<g class="ruler" pointer-events="none">
    <path d="${lines.join('')}" fill="none" stroke="#c2b6a6" stroke-width="0.04"/>
    <g fill="#8b8279" font-family="-apple-system, Segoe UI, Roboto, sans-serif" font-size="0.62" stroke="none">${labels.join('')}</g>
    <text x="${(w / 2).toFixed(2)}" y="0.95" text-anchor="middle" fill="#b3a795" font-family="-apple-system, Segoe UI, Roboto, sans-serif" font-size="0.0" stroke="none">см</text>
  </g>`;
  return svg.replace(/<\/svg>\s*$/, ruler + '</svg>');
}

function renderPreview() {
  if (!current) return;
  const sheet = $('#sheet');
  let pv;
  try {
    pv = out.previewSvg(current, { withSA: state.withSA, screen: true });
  } catch (e) {
    showStageMessage('Не удалось нарисовать выкройку', String(e.message || e));
    return;
  }
  sheet.innerHTML = withRuler(pv.svg, pv.width, pv.height);
  sheet._pv = pv;
  $('#stage-info').textContent = `раскладка ${fmt(pv.width, 0)} × ${fmt(pv.height, 0)} см`;
  applyZoom();
}

function applyZoom() {
  const sheet = $('#sheet');
  const pv = sheet._pv;
  if (!pv) return;
  const stage = $('#stage');
  const svg = sheet.querySelector('svg');
  if (!svg) return;
  let px;
  if (state.zoom == null) {
    // «вписать» — по ширине: высокие раскладки удобнее прокручивать вниз
    const cw = stage.clientWidth - 44;
    px = Math.max(0.8, Math.min(cw / pv.width, 9));
  } else {
    px = state.zoom;
  }
  svg.style.width = `${pv.width * px}px`;
  svg.style.height = `${pv.height * px}px`;
  svg.style.maxWidth = 'none';
  sheet.style.width = `${pv.width * px}px`;
  $('#zoom-label').textContent = `${Math.max(10, Math.round(px * 2.646))} %`; // 100 % ≈ 37,8 px на см (96 dpi)
}

function renderPieces() {
  const box = $('#pieces-list');
  if (!current) { box.innerHTML = ''; return; }
  const rows = current.pieces.map((pc) => {
    const size = pc.size();
    return `<tr>
      <td class="name">${escapeHtml(pc.name)}${pc.note ? `<div style="font-weight:400;color:#8b8279;font-size:12px">${escapeHtml(pc.note)}</div>` : ''}</td>
      <td class="cut">${pc.cutLines().map(escapeHtml).join('<br>')}</td>
      <td class="size">${fmt(size.w)} × ${fmt(size.h)} см</td>
    </tr>`;
  }).join('');
  const matches = evaluateMatches(current.pieces, current.matches);
  const checks = evaluateChecks(current.checks);
  const bad = matches.filter((m) => !m.ok).length + checks.filter((c) => !c.ok).length;
  const matchList = matches.map((m) => `<div>${m.ok ? '✓' : '✗'} ${escapeHtml(m.label)}: ${fmt(m.la)} ↔ ${fmt(m.lb)} см</div>`).join('');
  const checkList = checks.map((c) => `<div>${c.ok ? '✓' : '✗'} ${escapeHtml(c.name)}: ${fmt(c.got)}${c.ok ? '' : ` (ожидалось ${fmt(c.want)})`}</div>`).join('');
  box.innerHTML = `
    <table>
      <thead><tr><th>Деталь</th><th>Сколько вырезать</th><th>Размер</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    ${bad ? `<div class="warn">Проверьте мерки: не сходятся ${bad} ${pluralRu(bad, 'проверка', 'проверки', 'проверок')}.</div>` : ''}
    <div class="checks">${checkList}${matchList}</div>`;
}

function renderHow() {
  const box = $('#how');
  if (!current) { box.innerHTML = ''; return; }
  const info = current.model.info || {};
  const steps = (info.steps || []).map((s) => `<li>${escapeHtml(s)}</li>`).join('');
  const widthOpts = ''; // ширина ткани вводится вручную
  box.innerHTML = `
    <div class="card2">
      <h4>${escapeHtml(current.model.name)}</h4>
      ${current.model.summary ? `<p style="color:#5b544c;margin:0 0 12px">${escapeHtml(current.model.summary)}</p>` : ''}
      <div class="kv"><b>Мерки:</b><span>${Object.keys(current.m).filter((k) => (current.model.measures || []).includes(k)).map((k) => `${escapeHtml(MEASURES[k].label)} ${fmt(current.m[k])}${current.auto[k] ? ' (авто)' : ''}`).join(', ') || '—'}</span></div>
      ${info.fabrics ? `<div class="kv"><b>Ткани:</b><span>${escapeHtml(info.fabrics)}</span></div>` : ''}
      ${info.notions ? `<div class="kv"><b>Нужно:</b><span>${escapeHtml(info.notions)}</span></div>` : ''}
    </div>

    <div class="card2">
      <h4>Сколько нужно ткани</h4>
      <div class="fabric-controls">
        <label class="field" style="margin:0">
          <span>Ширина ткани</span>
          <div class="row"><input type="number" id="fabric-width" min="20" max="400" step="1" value="${state.fabricWidth}" inputmode="decimal"><span class="unit">см</span></div>
        </label>
        <label class="field" style="margin:0">
          <span>Ткань продаётся кусками?</span>
          <select id="fabric-mode">
            <option value="cut"${state.pieceLength > 0 ? ' selected' : ''}>Да, длиной отреза</option>
            <option value="meter"${state.pieceLength > 0 ? '' : ' selected'}>Нет, беру метражом</option>
          </select>
        </label>
        <label class="field" style="margin:0" id="fabric-piece-field"${state.pieceLength > 0 ? '' : ' hidden'}>
          <span>Длина отреза</span>
          <div class="row"><input type="number" id="fabric-piece" min="20" max="500" step="5" value="${state.pieceLength || 100}" inputmode="decimal"><span class="unit">см</span></div>
        </label>
      </div>
      <p class="fabric-result" id="fabric-result"></p>
      <div id="fabric-warn"></div>
      <p class="hint">Расчёт ориентировочный: детали укладываются прямоугольниками с зазором, запас 10 %. Для ткани с рисунком в полоску или клетку берите на 1 отрез больше.</p>
    </div>

    ${steps ? `<div class="card2"><h4>Как шить</h4><ol>${steps}</ol></div>` : ''}
    ${(current.notes || []).length ? `<div class="card2"><h4>Заметки к выкройке</h4>${current.notes.map((n) => `<p style="margin:0 0 8px">${escapeHtml(n)}</p>`).join('')}</div>` : ''}`;

  const upd = () => {
    const res = $('#fabric-result');
    if (!res || !current) return;
    try {
      const f = out.estimateFabric(current, {
        fabricWidth: state.fabricWidth,
        pieceLength: state.pieceLength,
        withSA: state.withSA,
      });
      // «Нужно N отрезов…» покажем отдельной жирной строкой — уберём из основного текста
      let text = String(f.text).split(' Нужно ')[0];
      if (f.extras && f.extras.length) {
        text += '<br><span style="color:#8b8279">' + f.extras.map((e) => escapeHtml(e.text)).join('<br>') + '</span>';
      }
      if (state.pieceLength > 0 && f.cuts > 0) {
        text += `<br><b>Итого: ${f.cuts} ${f.cuts % 10 === 1 && f.cuts % 100 !== 11 ? 'отрез' : (f.cuts % 10 >= 2 && f.cuts % 10 <= 4 && (f.cuts % 100 < 10 || f.cuts % 100 >= 20)) ? 'отреза' : 'отрезов'} по ${state.pieceLength} см.</b>`;
      }
      res.innerHTML = text;
      const warnBox = $('#fabric-warn');
      if (warnBox) {
        warnBox.innerHTML = f.fitWarnings && f.fitWarnings.length
          ? `<div class="fabric-warn"><b>Не помещается в ткань:</b><ul>${f.fitWarnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul></div>`
          : '';
      }
    } catch (e) {
      res.textContent = 'Не удалось рассчитать: ' + (e.message || e);
      const warnBox = $('#fabric-warn');
      if (warnBox) warnBox.innerHTML = '';
    }
  };
  const setWidth = () => {
    const inp = $('#fabric-width');
    if (!inp) return;
    const n = parseFloat(String(inp.value).replace(',', '.'));
    state.fabricWidth = Number.isFinite(n) && n >= 20 ? Math.round(n) : 140;
    save(); upd();
  };
  $('#fabric-width').onchange = setWidth;
  $('#fabric-width').oninput = setWidth;
  $('#fabric-mode').onchange = (e) => {
    const isCut = e.target.value === 'cut';
    if (!isCut) state.pieceLength = 0;
    else if (!state.pieceLength) state.pieceLength = 100;
    $('#fabric-piece-field').hidden = !isCut;
    save(); upd();
  };
  const pieceInput = $('#fabric-piece');
  if (pieceInput) pieceInput.oninput = () => {
    const n = parseFloat(String(pieceInput.value).replace(',', '.'));
    state.pieceLength = Number.isFinite(n) && n > 0 ? n : 0;
    save(); upd();
  };
  upd();
}

function updateDownloads() {
  const info = $('#dl-info');
  if (!current) { $('#a4-sub').textContent = 'листы для склейки'; return; }
  try {
    const ti = out.tileInfo(current, { withSA: state.withSA });
    const total = ti.pages + 1;
    $('#a4-sub').textContent = `${total} ${pluralRu(total, 'лист', 'листа', 'листов')} — распечатайте и склейте`;
    $('#full-sub').textContent = '1 лист, масштаб 1:1';
    info.textContent = `${current.model.name} · ${current.pieces.length} ${pluralRu(current.pieces.length, 'деталь', 'детали', 'деталей')} · мерки сохранены только у вас на компьютере`;
  } catch (e) {
    $('#a4-sub').textContent = 'листы для склейки';
    info.textContent = 'Ошибка подготовки PDF: ' + (e.message || e);
  }
}


// ───────────── боковое меню и экраны ─────────────

function renderSidebar() {
  const box = $('#side-sections');
  if (!box) return;
  box.innerHTML = '';
  for (const sec of SECTIONS) {
    const n = listModels({ section: sec.id }).length;
    if (!n) continue;
    const b = el('button', `side-item${state.nav === 'catalog' && state.section === sec.id ? ' active' : ''}`);
    b.type = 'button';
    b.innerHTML = `<span>${escapeHtml(sec.name)}</span><span class="count">${n}</span>`;
    b.onclick = () => {
      state.nav = 'catalog';
      state.section = sec.id;
      state.category = null;
      save();
      showScreen('choose');
      renderCatalog();
      renderSidebar();
    };
    box.appendChild(b);
  }
  $('#nav-kb')?.classList.toggle('active', state.nav === 'kb');
  $('#nav-online')?.classList.toggle('active', state.nav === 'online');
}

function showScreen(name) {
  const map = { choose: '#screen-choose', build: '#screen-build', kb: '#screen-kb', online: '#screen-online' };
  for (const [key, sel] of Object.entries(map)) {
    const node = $(sel);
    if (node) node.hidden = key !== name;
  }
  if (name === 'kb') renderKb();
  if (name === 'online') renderOnline();
}

// ───────────── база знаний ─────────────

const KB_TABS = [
  { id: 'fabrics', name: 'Ткани' },
  { id: 'seams', name: 'Швы' },
  { id: 'feet', name: 'Лапки' },
  { id: 'notions', name: 'Фурнитура и приёмы' },
  { id: 'tools', name: 'Инструменты' },
];

function renderKb() {
  const tabs = $('#kb-tabs');
  tabs.innerHTML = '';
  for (const t of KB_TABS) {
    const b = el('button', t.id === state.kbTab ? 'active' : '');
    b.type = 'button';
    b.textContent = t.name;
    b.onclick = () => { state.kbTab = t.id; renderKb(); };
    tabs.appendChild(b);
  }
  const q = state.kbQuery.trim().toLowerCase();
  const hit = (...parts) => !q || parts.join(' ').toLowerCase().includes(q);
  const list = $('#kb-list');
  list.innerHTML = '';
  let count = 0;

  if (state.kbTab === 'fabrics') {
    for (const g of FABRIC_GROUPS) {
      for (const f of FABRICS.filter((x) => x.group === g.id)) {
        if (!hit(f.name, (f.aliases || []).join(' '), f.feel, (f.best || []).join(' '), f.notes)) continue;
        count++;
        const card = el('div', 'kb-card');
        card.innerHTML = `
          <div class="kb-group">${escapeHtml(g.name)}</div>
          <h4>${escapeHtml(f.name)}</h4>
          <p><b>Как выглядит:</b> ${escapeHtml(f.feel)}</p>
          <p><b>Хорошо для:</b> ${(f.best || []).map(escapeHtml).join(', ')}</p>
          <p><b>Как шить:</b> ${escapeHtml(f.sewing)}</p>
          <p><b>Уход:</b> ${escapeHtml(f.care)}</p>
          <p><b>Совет:</b> ${escapeHtml(f.notes)}</p>`;
        list.appendChild(card);
      }
    }
  } else if (state.kbTab === 'seams') {
    for (const g of SEAM_GROUPS) {
      for (const sm of SEAMS.filter((x) => x.group === g.id)) {
        if (!hit(sm.name, sm.what, sm.use, sm.notFor, sm.tip, sm.settings)) continue;
        count++;
        const card = el('div', 'kb-card');
        card.innerHTML = `
          <div class="kb-group">${escapeHtml(g.name)}</div>
          <h4>${escapeHtml(sm.name)}</h4>
          <p><b>Что это:</b> ${escapeHtml(sm.what)}</p>
          <p><b>Настройки:</b> ${escapeHtml(sm.settings)}</p>
          <p><b>Хорошо для:</b> ${escapeHtml(sm.use)}</p>
          <p><b>Не использовать для:</b> ${escapeHtml(sm.notFor)}</p>
          <p><b>Совет:</b> ${escapeHtml(sm.tip)}</p>
          <p class="kb-badges"><span>прочность: ${escapeHtml(sm.strength)}</span><span>тянется: ${escapeHtml(sm.stretch)}</span></p>`;
        list.appendChild(card);
      }
    }
  } else if (state.kbTab === 'feet') {
    for (const g of FEET_GROUPS) {
      for (const ft of FEET.filter((x) => x.group === g.id)) {
        if (!hit(ft.name, ft.what, ft.use, ft.how, ft.notFor, ft.tip)) continue;
        count++;
        const card = el('div', 'kb-card kb-card-foot');
        const img = el('img', 'kb-foot-img');
        img.alt = ft.name;
        img.src = (ft.photo && FEET_PHOTOS[ft.photo]) || footSvg(ft.scheme, 'схема');
        const body = el('div', 'kb-foot-body');
        body.innerHTML = `
          <div class="kb-group">${escapeHtml(g.name)}</div>
          <h4>${escapeHtml(ft.name)}</h4>
          <p><b>Что это:</b> ${escapeHtml(ft.what)}</p>
          <p><b>Для чего:</b> ${escapeHtml(ft.use)}</p>
          <p><b>Как пользоваться:</b> ${escapeHtml(ft.how)}</p>
          <p><b>Не использовать для:</b> ${escapeHtml(ft.notFor)}</p>
          <p><b>Совет:</b> ${escapeHtml(ft.tip)}</p>`;
        card.append(img, body);
        list.appendChild(card);
      }
    }
  } else if (state.kbTab === 'notions') {
    for (const n of NOTIONS) {
      if (!hit(n.name, n.what, n.how, n.pick, n.mistakes)) continue;
      count++;
      const card = el('div', 'kb-card');
      card.innerHTML = `
        <div class="kb-group">${escapeHtml(n.group || '')}</div>
        <h4>${escapeHtml(n.name)}</h4>
        <p><b>Что это:</b> ${escapeHtml(n.what)}</p>
        <p><b>Как делать:</b> ${escapeHtml(n.how)}</p>
        <p><b>Частые ошибки:</b> ${escapeHtml(n.mistakes)}</p>
        <p><b>Что выбрать:</b> ${escapeHtml(n.pick)}</p>`;
      list.appendChild(card);
    }
  } else {
    for (const t of TOOLS) {
      if (!hit(t.name, t.text)) continue;
      count++;
      const card = el('div', 'kb-card');
      card.innerHTML = `<h4>${escapeHtml(t.name)}</h4><p>${escapeHtml(t.text)}</p>`;
      list.appendChild(card);
    }
  }
  if (!count) list.appendChild(el('div', 'kb-empty', 'Ничего не нашлось — попробуйте другое слово.'));
}

// ───────────── подбор ткани (Ozon) ─────────────

function ozonUrl(query) {
  return `https://www.ozon.ru/search/?text=${encodeURIComponent(query)}`;
}

function renderOnline() {
  const sel = $('#on-model');
  if (!sel) return;
  // список моделей: только «швейные» разделы
  const models = listModels({}).filter((m) => ['clothing', 'accessories', 'leather'].includes(sectionOf(m)));
  if (!sel.options.length) {
    sel.innerHTML = models.map((m) => `<option value="${m.id}">${escapeHtml(m.name)}</option>`).join('');
  }
  if (state.online.modelId) sel.value = state.online.modelId;
  else state.online.modelId = sel.value;

  const fabSel = $('#on-fabric');
  if (fabSel && !fabSel.options.length) {
    fabSel.innerHTML = FABRIC_GROUPS.map((g) => {
      const items = FABRICS.filter((f) => f.group === g.id).map((f) => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('');
      return `<optgroup label="${escapeHtml(g.name)}">${items}</optgroup>`;
    }).join('');
    fabSel.value = state.online.fabric;
  }

  const upd = () => {
    const model = getModel(state.online.modelId);
    const res = (() => {
      try {
        return buildPattern(model, {
          audience: modelAudiences(model)[0],
          measures: measuresFor(model),
          params: modelParams(model.id),
          sa: state.sa,
          hem: state.hem ?? undefined,
        });
      } catch { return null; }
    })();
    const resultEl = $('#on-result');
    const warn = $('#on-warn');
    if (!res) {
      resultEl.textContent = 'Сначала задайте мерки на вкладке модели — тогда расчёт станет точным.';
      warn.innerHTML = '';
      return;
    }
    try {
      const f = out.estimateFabric ? out.estimateFabric(res, { fabricWidth: state.online.width, pieceLength: state.online.piece, withSA: state.withSA }) : null;
      resultEl.textContent = f ? String(f.text).split(' Нужно ')[0] : '';
      warn.innerHTML = f && f.fitWarnings && f.fitWarnings.length
        ? `<div class="fabric-warn"><b>Не помещается в ткань:</b><ul>${f.fitWarnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul></div>`
        : '';
      // что ещё нужно
      const info = model.info || {};
      $('#on-extra').innerHTML = `
        <p>${escapeHtml(info.notions || 'Фурнитура указана в разделе «Как шить» модели.')}</p>
        <p class="hint">Модель: ${escapeHtml(model.name)} · деталей: ${res.pieces.length}.</p>`;
    } catch (e) {
      resultEl.textContent = 'Не удалось рассчитать: ' + (e.message || e);
    }
  };

  sel.onchange = () => { state.online.modelId = sel.value; save(); upd(); };
  $('#on-width').oninput = (e) => { state.online.width = Number(e.target.value) || 140; save(); upd(); };
  $('#on-piece').oninput = (e) => { state.online.piece = Number(e.target.value) || 0; save(); upd(); };
  if (fabSel) fabSel.onchange = () => { state.online.fabric = fabSel.value; save(); };
  $('#on-color').oninput = (e) => { state.online.color = e.target.value; save(); };

  const makeQuery = () => {
    const f = FABRICS.find((x) => x.id === (fabSel ? fabSel.value : state.online.fabric));
    const parts = ['ткань', f ? f.name.toLowerCase() : '', state.online.color.trim()].filter(Boolean);
    return parts.join(' ');
  };
  const refreshLink = () => {
    const url = ozonUrl(makeQuery());
    $('#on-link').textContent = url;
    return url;
  };
  $('#on-go').onclick = () => {
    const url = refreshLink();
    try {
      if (window.vykroyka) window.open(url, '_blank');
      else window.open(url, '_blank', 'noopener');
    } catch { /* браузер сам откроет */ }
  };
  $('#on-copy').onclick = async () => {
    const url = refreshLink();
    try { await navigator.clipboard.writeText(url); toast('Ссылка скопирована'); }
    catch { window.open(url, '_blank'); }
  };
  refreshLink();
  upd();
}

// ───────────── 3D-вид ─────────────

/** Приятные приглушённые цвета для пререндеров. */
const MUTED = ['#a98b74', '#8b9a80', '#9c8a9b', '#8492a3'];
/** Позы: спереди, три четверти, сбоку — чтобы увидеть изделие целиком. */
const POSES = [
  { pose: 'front', name: 'спереди' },
  { pose: 'threeQuarter', name: 'три четверти' },
  { pose: 'side', name: 'сбоку' },
];

/**
 * «Фото» готовой вещи на живом человеке: несколько поз и эталонные размеры.
 * Женские модели — 54 и 64, мужские — 52, детские — 128.
 */
/** Реальная фотография готового изделия (если есть в библиотеке). */
/** Слово для поиска похожих карточек товара. */
function ozonPhotoQuery(model) {
  const cat = model.category;
  const name = String(model.name || '').toLowerCase();
  const words = name
    .replace(/[()]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !/^(для|из|на|с|и|женская|женский|мужская|мужской|детская|детский|больших|размеров)$/.test(w));
  const base = words.slice(0, 2).join(' ') || cat;
  return `${base} фото`;
}

function renderPhotoSample() {
  const box = $('#v3-sample');
  if (!box || !currentModel) return;
  const sample = PHOTO_SAMPLES[currentModel.id];
  box.hidden = false;
  box.innerHTML = '';
  // ссылка на реальные карточки товара — всегда
  const linkBlock = el('div', 'v3-sample-text');
  const q = ozonPhotoQuery(currentModel);
  const a = el('a', 'btn btn-small btn-ghost');
  a.href = `https://www.ozon.ru/search/?text=${encodeURIComponent(q)}`;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = 'Смотреть похожие на Ozon';
  linkBlock.innerHTML = '<b>Как это выглядит в жизни.</b><br>Откройте реальные карточки товаров с фото — программа найдёт похожие изделия на Ozon.';
  linkBlock.appendChild(a);
  if (!sample) {
    box.append(linkBlock);
    return;
  }
  box.hidden = false;
  box.innerHTML = '';
  const img = el('img');
  img.src = sample.dataUrl;          // встроенное фото (data URL), интернет не нужен
  img.alt = sample.title;
  const text = el('div', 'v3-sample-text');
  text.innerHTML = '<b>Фото готового изделия.</b><br>' + escapeHtml(sample.title) +
    '<br><span style="opacity:.75">Так вещь выглядит в жизни — сравнивайте с рисованным видом.</span>';
  box.append(img, text, linkBlock);
}

function renderPreviews() {
  const box = $('#v3-previews');
  if (!box || !current) return;
  const aud = modelAudiences(currentModel)[0];
  const wanted = aud === 'men' ? [52] : aud === 'boys' || aud === 'girls' ? [128] : [54, 64];
  const sizes = (SIZES[aud] || []).filter((r) => wanted.includes(r.size));
  box.innerHTML = '';
  sizes.forEach((row, idx) => {
    const card = el('div', 'v3-preview');
    const rowBox = el('div', 'v3-pose-row');
    const caption = el('span', null, `${AUDIENCES[aud].short} · размер ${row.size}`);
    card.append(rowBox, caption);
    box.appendChild(card);
    try {
      const res = buildPattern(currentModel, {
        audience: aud,
        measures: { height: row.height, bust: row.bust, waist: row.waist, hip: row.hip },
        params: modelParams(currentModel.id),
        sa: state.sa,
        hem: state.hem ?? undefined,
      });
      for (const pose of POSES) {
        const cv = el('canvas');
        cv.width = 150; cv.height = 210;
        cv.title = pose.name;
        rowBox.appendChild(cv);
        renderPhoto(cv, res, {
          color: MUTED[idx % MUTED.length],
          texture: state.v3.texture,
          pose: pose.pose,
        });
      }
    } catch { /* размер не подошёл */ }
  });
}

function render3DView() {
  const canvas = $('#v3-canvas');
  if (!canvas || !current) return;
  const stage = canvas.parentElement;
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(320, Math.floor(rect.width - 40));
  const h = Math.max(300, Math.floor(rect.height - 30));
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  try {
    const r = renderPhoto(canvas, current, {
      color: state.v3.color,
      texture: state.v3.texture,
      pose: state.v3.pose,
    });
    $('#v3-kind').textContent = r && r.kind === 'torso' ? 'на человеке: верх'
      : r && r.kind === 'skirt' ? 'на человеке: юбка'
      : r && r.kind === 'trousers' ? 'на человеке: брюки'
      : 'изделие отдельно';
  } catch (e) {
    $('#v3-kind').textContent = 'не удалось построить: ' + (e.message || e);
  }
}

// ───────────── скачивание ─────────────

async function saveBytes(bytes, name, mime) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (window.vykroyka?.saveFile) {
    const r = await window.vykroyka.saveFile({ name, bytes: data, mime });
    if (r?.saved) {
      toast(`Сохранено: ${r.path || name}`);
      return r.path;
    }
    if (r && r.saved === false) toast('Сохранение отменено');
    return null;
  }
  const blob = new Blob([data], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast(`Файл сохранён: ${name}`);
  return name;
}

function fileName(kind) {
  const sz = state.aud === 'girls' || state.aud === 'boys' ? '' : `_${AUDIENCES[state.aud].short}`;
  const tag = { full: '_целиком', a4: '_А4', svg: '' }[kind];
  return `Выкройка_${slug(current.model.name)}${sz}${tag}.${kind === 'svg' ? 'svg' : 'pdf'}`;
}

async function doFull() {
  if (!current) return;
  const btn = $('#btn-full');
  const old = btn.querySelector('span').textContent;
  btn.disabled = true;
  btn.querySelector('span').textContent = 'Готовлю PDF…';
  try {
    const r = await out.makeFullPdf(current, { withSA: state.withSA });
    await saveBytes(r.bytes, fileName('full'), 'application/pdf');
  } catch (e) {
    toast('Не удалось сделать PDF: ' + (e.message || e), true);
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = old;
  }
}

async function doA4() {
  if (!current) return;
  const btn = $('#btn-a4');
  const old = btn.querySelector('span').textContent;
  btn.disabled = true;
  btn.querySelector('span').textContent = 'Готовлю PDF…';
  try {
    const r = await out.makeTiledPdf(current, { withSA: state.withSA });
    await saveBytes(r.bytes, fileName('a4'), 'application/pdf');
  } catch (e) {
    toast('Не удалось сделать PDF: ' + (e.message || e), true);
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = old;
  }
}

function doSvg() {
  if (!current) return;
  const pv = out.previewSvg(current, { withSA: state.withSA, screen: false, units: true, lineScale: 1, colors: 'print' });
  const blob = new Blob([pv.svg], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName('svg');
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Файл SVG сохранён');
}

// ───────────── события ─────────────

function bindEvents() {
  $('#search').oninput = (e) => { state.query = e.target.value; renderGrid(); };
  $('#btn-back').onclick = () => {
    $('#screen-build').hidden = true;
    $('#screen-choose').hidden = false;
    state.modelId = null;
    // при возврате показываем раздел той модели, которую открывали
    if (currentModel) state.section = sectionOf(currentModel);
    state.nav = 'catalog';
    save();
    showScreen('choose');
    renderCatalog();
    renderSidebar();
  };
  // 3D-вид: цвет, прозрачность, поворот
  const texSel = $('#v3-texture');
  if (texSel) {
    texSel.innerHTML = TEXTURES.map((t) => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
    texSel.value = state.v3.texture || 'cotton';
    texSel.onchange = () => { state.v3.texture = texSel.value; save(); render3DView(); };
  }
  const colorInput = $('#v3-color');
  if (colorInput) {
    colorInput.oninput = () => { state.v3.color = colorInput.value; save(); render3DView(); };
  }

  // фото-вид: поза
  const poseSel = $('#v3-pose');
  if (poseSel) {
    poseSel.value = state.v3.pose || 'front';
    poseSel.onchange = () => { state.v3.pose = poseSel.value; save(); render3DView(); };
  }

  $('#btn-full').onclick = doFull;
  $('#btn-a4').onclick = doA4;
  $('#btn-svg').onclick = doSvg;
  $('#nav-kb').onclick = () => {
    state.nav = 'kb';
    save();
    showScreen('kb');
    renderSidebar();
  };
  $('#nav-online').onclick = () => {
    state.nav = 'online';
    save();
    showScreen('online');
    renderSidebar();
  };
  $('#kb-search').oninput = (e) => { state.kbQuery = e.target.value; renderKb(); };

  const creditsHtml = (PHOTO_CREDITS && PHOTO_CREDITS.length)
    ? `<p style="font-size:12px;opacity:.75"><b>Фотографии похожих изделий</b> взяты из открытых источников со свободными лицензиями:<br>${PHOTO_CREDITS.map(escapeHtml).join('<br>')}</p>`
    : '';
  $('#btn-about').onclick = () => modal('О программе', `
    <p><b>Выкройка</b> — бесплатная программа для построения выкроек по вашим меркам.</p>
    <p>Работает без интернета. Мерки и профили хранятся только на вашем компьютере.</p>
    <p>Выкройка печатается в масштабе 1:1 двумя способами: целиком одним листом (для копицентра на плоттере) или на листах А4 с метками для склейки.</p>
    <p style="color:#8b8279;font-size:13px">Совет: перед раскроем дорогой ткани сшейте пробник из недорогой ткани — так вы проверите посадку.</p>
    <p style="color:#8b8279;font-size:13px">Версия 1.0</p>`);
  $('#modal-close').onclick = closeModal;
  $('#modal').onclick = (e) => { if (e.target === $('#modal')) closeModal(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  $('#btn-help-print').onclick = () => modal('Как распечатать и склеить', `
    <ol>
      <li><b>Скачайте «для печати на А4»</b> — откроется PDF из нескольких листов, первый лист — схема.</li>
      <li><b>При печати выберите масштаб 100 %</b> («Фактический размер», «Actual size»), не «По размеру страницы».</li>
      <li><b>Проверьте масштаб:</b> на первом листе есть квадрат 5×5 см. Измерьте его линейкой — должно быть ровно 5 см.</li>
      <li><b>Обрежьте поля</b> по меткам-уголкам и пунктирным линиям реза.</li>
      <li><b>Склейте листы</b> встык по схеме сборки, совмещая ромбики на серединах сторон. Сначала склейте листы в один ряд, потом соедините ряды.</li>
    </ol>
    <p><b>Обозначения на выкройке:</b></p>
    <ul>
      <li><b>Сплошная линия</b> — линия кроя (по ней режете ткань, припуски уже внутри).</li>
      <li><b>Пунктир</b> — линия готового шва (по ней удобно сметывать).</li>
      <li><b>Чёрточки</b> — надсечки: сделайте надрез 2–3 мм и совместите с надсечкой парной детали.</li>
      <li><b>Линия со стрелками «нить»</b> — направление долевой нити.</li>
      <li><b>«СГИБ»</b> — край на сгибе ткани, припуска нет.</li>
    </ul>`);

  $('#zoom-in').onclick = () => { const pv = $('#sheet')._pv; if (!pv) return; const cur = state.zoom ?? ($('#sheet').clientWidth / pv.width); state.zoom = Math.min(20, cur * 1.25); applyZoom(); };
  $('#zoom-out').onclick = () => { const pv = $('#sheet')._pv; if (!pv) return; const cur = state.zoom ?? ($('#sheet').clientWidth / pv.width); state.zoom = Math.max(0.4, cur / 1.25); applyZoom(); };
  $('#zoom-fit').onclick = () => { state.zoom = null; applyZoom(); };
  $('#stage').addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const pv = $('#sheet')._pv;
    if (!pv) return;
    const cur = state.zoom ?? ($('#sheet').clientWidth / pv.width);
    state.zoom = Math.min(20, Math.max(0.4, cur * (e.deltaY < 0 ? 1.12 : 0.89)));
    applyZoom();
  }, { passive: false });

  for (const tab of document.querySelectorAll('.tab')) {
    tab.onclick = () => {
      for (const t of document.querySelectorAll('.tab')) t.classList.toggle('active', t === tab);
      for (const id of ['view', 'view3d', 'pieces', 'how']) $(`#tab-${id}`).hidden = tab.dataset.tab !== id;
      if (tab.dataset.tab === 'view') requestAnimationFrame(applyZoom);
      if (tab.dataset.tab === 'view3d') requestAnimationFrame(() => { renderPhotoSample(); render3DView(); renderPreviews(); });
    };
  }
  window.addEventListener('resize', () => { if (!$('#screen-build').hidden) applyZoom(); });
}

// ───────────── запуск ─────────────

function main() {
  load();
  bindEvents();
  if ($('#v3-color')) $('#v3-color').value = state.v3.color;
  if ($('#v3-texture')) {
    $('#v3-texture').innerHTML = TEXTURES.map((t) => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
    $('#v3-texture').value = state.v3.texture || 'cotton';
  }
  if ($('#v3-pose')) $('#v3-pose').value = state.v3.pose || 'front';
  renderSidebar();
  renderCatalog();
  if (state.nav === 'kb') { showScreen('kb'); renderSidebar(); return; }
  if (state.nav === 'online') { showScreen('online'); renderSidebar(); return; }
  if (state.modelId) {
    try {
      openModel(state.modelId);
      return;
    } catch {
      state.modelId = null;
    }
  }
  // выбираем первую доступную категорию для текущей аудитории
  if (!listModels({ audience: state.aud }).length) state.aud = listModels({}).length ? modelAudiences(listModels({})[0])[0] : 'women';
  renderCatalog();
}

main();
