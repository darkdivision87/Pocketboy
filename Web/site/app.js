import { loadEngine } from './engine.js';
import { BIG_GAMES, ADDED, NEW_DAYS } from './catalog.js';

const $ = (sel) => document.querySelector(sel);
const ASSET = document.body.dataset.assets || '';
const TINTS = ['Classic Green', 'Pocket Gray', 'Backlit Teal', 'Amber'];
const SHELLS = {
  classic: { name: 'Dust Gray', c1: '#ccc8be', c2: '#a9a59b', accent: '#9e1f5c', print: '#3a3a8c' },
  grape: { name: 'Grape', c1: '#6c45a8', c2: '#4e2f82', accent: '#f0d84a', print: 'rgba(255,255,255,.85)' },
  banana: { name: 'Banana', c1: '#ebcb2e', c2: '#c4a41a', accent: '#2a64a8', print: '#3a3a8c' },
  teal: { name: 'Lagoon', c1: '#2ba59c', c2: '#1d7f78', accent: '#e04a8c', print: 'rgba(255,255,255,.85)' },
  cherry: { name: 'Cherry', c1: '#c8283a', c2: '#9c1a2a', accent: '#f4efe2', print: 'rgba(255,255,255,.85)' },
  midnight: { name: 'Midnight', c1: '#2b2e3c', c2: '#1a1c27', accent: '#5cc8c8', print: 'rgba(255,255,255,.85)' },
};

function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? { ...fallback, ...JSON.parse(v) } : fallback; } catch (e) { return fallback; }
}
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ } }

const settings = load('pb.settings', { color: 1, tint: 0, grid: true, sound: true, shell: 'classic' });
const high = load('pb.high', {});
let engine = null;
let carts = [];
const view = load('pb.view', { sort: 'new', filter: 'ALL', genre: 'All' });
let filter = view.filter;
let genre = view.genre;
let query = '';
const recent = load('pb.recent', { list: [] });

const ERA_LABEL = { ALL: 'Everything', HD: 'HD', '64': 'Retro 3D', GBC: 'Color', GB: 'Classic' };
const ERA_ORDER = ['ALL', 'HD', '64', 'GBC', 'GB'];
// The library lists the HD games next to the cartridges, so search, the HD tab and genres find them too.
const libraryItems = () => BIG_GAMES.map((g) => Object.assign({ era: 'HD', hd: true }, g)).concat(carts);
const addedAt = (g) => Date.parse(g.added || ADDED[g.id] || '') || Date.now();
const isNew = (g) => Date.now() - addedAt(g) < NEW_DAYS * 864e5;
const newest = (a, b) => addedAt(b) - addedAt(a) || a.title.localeCompare(b.title);
const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
let current = null;
let menuOpen = false;
let highDirty = 0;
let saveTick = 0;

// ---------- input ----------
const held = { dpad: 0, buttons: 0, keys: 0, pad: 0, ext: 0 };
let latch = 0;
function setHeld(group, value) {
  const before = held.dpad | held.buttons | held.keys | held.pad | held.ext;
  held[group] = value;
  const after = held.dpad | held.buttons | held.keys | held.pad | held.ext;
  latch |= after & ~before;
}
const currentButtons = () => held.dpad | held.buttons | held.keys | held.pad | held.ext;
// Lets the iPad touch layer (ipad/ipad.js) feed the same input pipeline.
window.pb = { setExt: (bits) => setHeld('ext', bits), get current() { return current; }, get menuOpen() { return menuOpen; } };
const toGame = (e) => {
  const r = canvas.getBoundingClientRect();
  const w = engine.ex.pb_width(), h = engine.ex.pb_height();
  const x = Math.max(0, Math.min(w - 1, Math.floor((e.clientX - r.left) / r.width * w)));
  const y = Math.max(0, Math.min(h - 1, Math.floor((e.clientY - r.top) / r.height * h)));
  return { x, y };
};
window.pb.pointer = (e, down) => { if (!engine || !current) return; const p = toGame(e); engine.ex.pb_pointer(p.x, p.y, down ? 1 : 0); };
window.pb.pointerUp = () => { if (engine) engine.ex.pb_pointer(-1, -1, 0); };
Object.defineProperty(window.pb, 'wantsPointer', { get() { return !!(engine && current && engine.ex.pb_wants_pointer()); } });
const announce = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

function bindControls() {
  const dpad = $('#dpad');
  const pointers = new Map();
  const updateDpad = (e) => {
    const r = dpad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const ax = Math.abs(dx), ay = Math.abs(dy);
    const dead = r.width * 0.1;
    let bits = 0;
    if (ax > dead || ay > dead) {
      if (ax > ay * 0.45) bits |= dx > 0 ? 8 : 4;
      if (ay > ax * 0.45) bits |= dy > 0 ? 2 : 1;
    }
    setHeld('dpad', bits);
    dpad.querySelectorAll('i').forEach((el) => {
      const bit = { u: 1, d: 2, l: 4, r: 8 }[el.className.split(' ')[0]];
      el.classList.toggle('on', (bits & bit) !== 0);
    });
  };
  dpad.addEventListener('pointerdown', (e) => { dpad.setPointerCapture(e.pointerId); pointers.set(e.pointerId, 1); updateDpad(e); e.preventDefault(); });
  dpad.addEventListener('pointermove', (e) => { if (pointers.has(e.pointerId)) updateDpad(e); });
  const endDpad = (e) => { pointers.delete(e.pointerId); setHeld('dpad', 0); dpad.querySelectorAll('i').forEach((el) => el.classList.remove('on')); };
  dpad.addEventListener('pointerup', endDpad);
  dpad.addEventListener('pointercancel', endDpad);

  const active = new Map(); // pointerId -> bit
  document.querySelectorAll('[data-btn]').forEach((el) => {
    const bit = Number(el.dataset.btn);
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      active.set(e.pointerId, bit);
      el.classList.add('down');
      let bits = 0; active.forEach((b) => { bits |= b; });
      setHeld('buttons', bits);
      e.preventDefault();
    });
    const up = (e) => {
      active.delete(e.pointerId);
      el.classList.remove('down');
      let bits = 0; active.forEach((b) => { bits |= b; });
      setHeld('buttons', bits);
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });

  const keyMap = { ArrowUp: 1, ArrowDown: 2, ArrowLeft: 4, ArrowRight: 8, w: 1, s: 2, a: 4, d: 8, x: 16, z: 32, ' ': 16, Enter: 64, Shift: 128 };
  let keyBits = 0;
  window.addEventListener('keydown', (e) => { const b = keyMap[e.key]; if (b) { keyBits |= b; setHeld('keys', keyBits); e.preventDefault(); } if (e.key === 'Escape' && current) toggleMenu(true); });
  window.addEventListener('keyup', (e) => { const b = keyMap[e.key]; if (b) { keyBits &= ~b; setHeld('keys', keyBits); } });
  window.addEventListener('blur', () => { keyBits = 0; setHeld('keys', 0); });

  // Hardware controllers (Bluetooth pads work on iOS Safari).
  window.addEventListener('gamepadconnected', () => {});
}

function pollGamepad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let bits = 0;
  for (const p of pads) {
    if (!p) continue;
    const b = p.buttons;
    const on = (i) => b[i] && b[i].pressed;
    if (on(12) || p.axes[1] < -0.5) bits |= 1;
    if (on(13) || p.axes[1] > 0.5) bits |= 2;
    if (on(14) || p.axes[0] < -0.5) bits |= 4;
    if (on(15) || p.axes[0] > 0.5) bits |= 8;
    if (on(1) || on(3)) bits |= 16;
    if (on(0) || on(2)) bits |= 32;
    if (on(9)) bits |= 64;
    if (on(8)) bits |= 128;
  }
  if (bits !== held.pad) setHeld('pad', bits);
}

// ---------- audio ----------
let audioCtx = null;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  try {
    audioCtx = new Ctx();
    engine.ex.pb_set_rate(Math.round(audioCtx.sampleRate));
    engine.ex.pb_set_muted(settings.sound && !menuOpen ? 0 : 1);
    const node = audioCtx.createScriptProcessor(2048, 0, 1);
    node.onaudioprocess = (e) => {
      const out = e.outputBuffer.getChannelData(0);
      out.set(engine.audio(out.length));
    };
    node.connect(audioCtx.destination);
    audioCtx.resume();
  } catch (err) { audioCtx = null; }
}
function applyMute() { if (engine) engine.ex.pb_set_muted(settings.sound && !menuOpen && current ? 0 : 1); }

// ---------- UI ----------
function applySettings() {
  const s = SHELLS[settings.shell] || SHELLS.classic;
  const root = document.documentElement.style;
  root.setProperty('--shell1', s.c1); root.setProperty('--shell2', s.c2);
  root.setProperty('--accent', s.accent); root.setProperty('--print', s.print);
  $('#lcdgrid').classList.toggle('on', !!settings.grid);
  if (engine) engine.ex.pb_set_mode(settings.color ? 1 : 0, settings.tint);
  applyMute();
  save('pb.settings', settings);
  document.querySelectorAll('#segColor button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === Number(settings.color)));
  document.querySelectorAll('#segTint button').forEach((b) => b.classList.toggle('on', Number(b.dataset.v) === settings.tint));
  $('#tintRow').hidden = !!settings.color;
  $('#optGrid').checked = !!settings.grid;
  $('#optSound').checked = !!settings.sound;
  document.querySelectorAll('#swatches i').forEach((el) => el.classList.toggle('on', el.dataset.k === settings.shell));
}

function cartHtml(c, large) {
  const best = high[c.id] ? String(high[c.id]) : '---';
  const art = ASSET + 'icons/' + encodeURIComponent(c.id) + '.png';
  return `<div class="cart ${large ? 'large' : ''}"><div class="meta"><span class="era">${c.era}</span><span>${c.genre.toUpperCase()}</span></div>` +
    `<div class="label" style="background-image:url('${art}'),linear-gradient(${c.top},${c.bottom})"><span class="t">${c.title}</span></div>` +
    `<div class="best">BEST ${best}</div></div>`;
}

function remember(kind, id) {
  recent.list = [{ kind, id }].concat(recent.list.filter((r) => !(r.kind === kind && r.id === id))).slice(0, 10);
  save('pb.recent', recent);
}

function bigHref(g) { return ASSET + 'games/' + g.id + '/'; }
function bigCard(g, i) {
  return `<a class="bigcard" href="${bigHref(g)}" data-big="${g.id}"><img src="${ASSET}games/${g.id}/${g.cover ? 'cover.jpg' : 'icon-512.png'}" alt="" ${i > 2 ? 'loading="lazy"' : ''} decoding="async">` +
    `${isNew(g) ? '<span class="new">New</span>' : ''}<span class="bc-text"><b>${esc(g.title)}</b><span>${esc(g.blurb)}</span></span></a>`;
}

function renderBig() { $('#bigRail').innerHTML = BIG_GAMES.slice().sort(newest).slice(0, 6).map(bigCard).join(''); }

function renderRecent() {
  const items = recent.list.map((r) => libraryItems().find((g) => g.id === r.id && !!g.hd === (r.kind === 'big'))).filter(Boolean).slice(0, 8);
  $('#recentSec').hidden = items.length === 0;
  $('#recent').innerHTML = items.map((g) => tile(g, 'mini')).join('');
}

function genreName(c) { return c.genre.replace(/\b\w/g, (m) => m.toUpperCase()); }

function renderGenres() {
  const box = $('#genres');
  if (!box) return;
  const pool = libraryItems().filter((c) => filter === 'ALL' || c.era === filter);
  const counts = {};
  pool.forEach((c) => { const g = genreName(c); counts[g] = (counts[g] || 0) + 1; });
  const names = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  if (genre !== 'All' && !counts[genre]) genre = 'All';
  box.innerHTML = [`<button data-g="All" aria-pressed="${genre === 'All'}">All genres</button>`]
    .concat(names.map((n) => `<button data-g="${esc(n)}" aria-pressed="${genre === n}">${esc(n)}<i>${counts[n]}</i></button>`)).join('');
}

const ART = (g) => (g.hd ? `<img src="${ASSET}games/${g.id}/icon-512.png" alt="" loading="lazy" decoding="async">` : `<img class="px" src="${ASSET}icons/${encodeURIComponent(g.id)}.png" alt="" loading="lazy" decoding="async" style="background:linear-gradient(${g.top},${g.bottom})">`);
function tile(g, kind) {
  const best = !g.hd && high[g.id] ? `Best ${Number(high[g.id]).toLocaleString()}` : ERA_LABEL[g.era];
  const inner = `<span class="art">${ART(g)}${kind !== 'mini' && isNew(g) ? '<span class="new">New</span>' : ''}</span><b>${esc(g.name || g.title)}</b>${kind === 'mini' ? '' : `<span class="sub">${esc(genreName(g))} <i></i> ${esc(best)}</span>`}`;
  return g.hd ? `<a class="tile ${kind || ''}" href="${bigHref(g)}" data-big="${g.id}">${inner}</a>` : `<button class="tile ${kind || ''}" type="button" data-cart="${g.id}">${inner}</button>`;
}

// Newest first is split by date so the list says when things arrived.
function groupName(g) {
  const d = new Date(addedAt(g)), now = new Date(), days = (now - d) / 864e5;
  if (days < NEW_DAYS) return 'New';
  return d.toLocaleDateString('en-US', d.getFullYear() === now.getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' });
}

function renderShelf() {
  const q = query.trim().toLowerCase(), all = libraryItems();
  const list = all.filter((c) => (filter === 'ALL' || c.era === filter) && (genre === 'All' || genreName(c) === genre) &&
    (!q || (c.title + ' ' + c.genre + ' ' + (c.blurb || '')).toLowerCase().includes(q)));
  const last = (g) => { const i = recent.list.findIndex((r) => r.id === g.id && !!g.hd === (r.kind === 'big')); return i < 0 ? 999 : i; };
  list.sort(view.sort === 'az' ? (a, b) => a.title.localeCompare(b.title) : view.sort === 'recent' ? (a, b) => last(a) - last(b) || newest(a, b) : newest);
  const groups = []; const label = (g) => (view.sort === 'new' ? groupName(g) : view.sort === 'recent' ? (last(g) < 999 ? 'Played on this device' : 'Not played yet') : '');
  for (const g of list) { const n = label(g); if (!groups.length || groups[groups.length - 1][0] !== n) groups.push([n, []]); groups[groups.length - 1][1].push(g); }
  $('#grid').innerHTML = groups.map(([n, gs]) => `${n ? `<h3>${n}</h3>` : ''}<div class="tiles">${gs.map((g) => tile(g)).join('')}</div>`).join('');
  $('#empty').hidden = list.length > 0;
  $('#count').textContent = list.length === all.length ? all.length + ' games' : list.length + ' of ' + all.length;
  view.filter = filter; view.genre = genre; save('pb.view', view);
  renderRecent();
}

function setEra(f) {
  filter = f;
  document.querySelectorAll('#chips button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
  renderGenres();
  renderShelf();
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
function go(where) {
  const how = calm.matches ? 'auto' : 'smooth';
  if (where === 'home') window.scrollTo({ top: 0, behavior: how });
  else if (where === 'settings') $('#settings').hidden = false;
  else { $('#cartSec').scrollIntoView({ behavior: where === 'search' ? 'auto' : how, block: 'start' }); if (where === 'search') $('#search').focus({ preventScroll: true }); }
}
const mark = () => { const at = $('#cartSec').getBoundingClientRect().top < innerHeight * .4 ? 'games' : 'home'; document.querySelectorAll('[data-go]').forEach((b) => { const on = b.dataset.go === at; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); };

function bindShelf() {
  const ERAS = ['ALL', 'HD', 'GB', 'GBC', '64']; if (!ERAS.includes(filter)) filter = 'ALL';
  $('#chips').innerHTML = ERA_ORDER.map((f) => `<button data-f="${f}">${ERA_LABEL[f]}</button>`).join('');
  $('#chips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setEra(b.dataset.f); });
  $('#genres').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    genre = b.dataset.g;
    $('#genres').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    renderShelf();
  });
  $('#sort').value = view.sort; if (!$('#sort').value) $('#sort').value = view.sort = 'new';
  $('#sort').addEventListener('change', (e) => { view.sort = e.target.value; renderShelf(); });
  const search = $('#search');
  search.addEventListener('input', () => { query = search.value; renderShelf(); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { search.value = ''; query = ''; renderShelf(); search.blur(); } });
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !current && document.activeElement !== search) { e.preventDefault(); go('search'); } });
  $('#clearFilters').addEventListener('click', () => { query = ''; genre = 'All'; search.value = ''; setEra('ALL'); });
  $('#shelf').addEventListener('click', (e) => {
    const a = e.target.closest('[data-big]'), c = e.target.closest('[data-cart]'), g = e.target.closest('[data-go], .brandmark');
    if (a) { remember('big', a.dataset.big); try { sessionStorage.setItem('pb.from', document.body.classList.contains('ipad') ? 'ipad' : ''); sessionStorage.setItem('pb.y', String(scrollY)); } catch (err) { /* private mode */ } }
    else if (c) { const cart = carts.find((x) => x.id === c.dataset.cart); if (c.classList.contains('mini')) play(cart); else openDetail(cart); }
    else if (g) { e.preventDefault(); go(g.dataset.go || 'home'); }
  });
  addEventListener('scroll', mark, { passive: true });
  renderBig();
  setEra(filter);
}
// Coming back from a big game puts you where you left off.
function restoreScroll() { try { const y = sessionStorage.getItem('pb.y'); if (y) { sessionStorage.removeItem('pb.y'); window.scrollTo(0, Number(y)); } } catch (e) { /* private mode */ } mark(); }

let detailCart = null;
function openDetail(c) {
  detailCart = c;
  $('#detailCart').innerHTML = cartHtml(c, true);
  $('#detailEra').textContent = genreName(c) + ', ' + ERA_LABEL[c.era];
  $('#detailBlurb').textContent = c.blurb;
  $('#detailControls').textContent = c.controls;
  $('#detail').hidden = false;
}

function toggleMenu(open) {
  menuOpen = open;
  announce('pb-menu', open);
  $('#menu').hidden = !open;
  if (open) { $('#menuTitle').textContent = current ? current.title : ''; $('#menuBest').textContent = current ? 'BEST ' + (high[current.id] || 0) : ''; }
  applyMute();
}

function loadSave(c) {
  try {
    const hex = localStorage.getItem('pb.save.' + c.id);
    if (!hex) return;
    const n = Math.floor(hex.length / 2);
    const buf = new Uint8Array(engine.memory.buffer, engine.ex.pb_save_buf(), 4096);
    for (let i = 0; i < n && i < 4000; i++) buf[i] = parseInt(hex.substr(i * 2, 2), 16);
    engine.ex.pb_save_set(c.index, Math.min(n, 4000));
  } catch (e) { /* storage unavailable */ }
}
function pollSaves() {
  let guard = 0;
  while (guard++ < 8) {
    const len = engine.ex.pb_save_poll();
    if (!len) return;
    const idx = engine.ex.pb_save_poll_index();
    const bytes = new Uint8Array(engine.memory.buffer, engine.ex.pb_save_buf(), len);
    let hex = '';
    for (let i = 0; i < len; i++) hex += bytes[i].toString(16).padStart(2, '0');
    try { localStorage.setItem('pb.save.' + carts[idx].id, hex); } catch (e) { /* ignore */ }
    engine.ex.pb_save_pop();
  }
}

let shelfY = 0;
function play(c) {
  ensureAudio();
  if (!current) { shelfY = scrollY; history.pushState({ playing: 1 }, ''); }
  current = c;
  remember('cart', c.id);
  detailCart = null;
  $('#detail').hidden = true;
  $('#shelf').hidden = true;
  $('#console').hidden = false;
  document.body.classList.add('playing');
  setHeld('dpad', 0); setHeld('buttons', 0);
  latch = 0;
  engine.ex.pb_set_mode(settings.color ? 1 : 0, settings.tint);
  loadSave(c);
  engine.ex.pb_insert(c.index);
  toggleMenu(false);
  applyMute();
  lastRender = -1;
  announce('pb-play', c);
}

function eject() {
  engine.ex.pb_eject();
  pollSaves();
  saveHigh(true);
  current = null;
  announce('pb-eject', null);
  toggleMenu(false);
  $('#console').hidden = true;
  document.body.classList.remove('playing');
  $('#shelf').hidden = false;
  renderShelf();
  window.scrollTo(0, shelfY);
  applyMute();
  if (history.state && history.state.playing) history.back();
}
// The phone's own Back gesture leaves the cartridge instead of the whole app.
window.addEventListener('popstate', () => { if (current) eject(); });

function saveHigh(force) {
  if (highDirty && (force || ++highDirty > 120)) { save('pb.high', high); highDirty = 0; }
}

// ---------- main loop ----------
const canvas = $('#screen');
const ctx2d = canvas.getContext('2d', { alpha: false });
let lastRender = -1;
let lastTime = 0;

function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(100, lastTime ? t - lastTime : 16.7);
  lastTime = t;
  if (!current || !engine) return;
  pollGamepad();
  if (!menuOpen) {
    engine.ex.pb_tick(dt, currentButtons() | latch);
    latch = 0;
    const s = engine.ex.pb_score();
    if (!engine.ex.pb_booting() && s > (high[current.id] || 0)) { high[current.id] = s; highDirty = highDirty || 1; }
    saveHigh(false);
    if (++saveTick >= 120) { saveTick = 0; pollSaves(); }
  }
  const rc = engine.ex.pb_render_count();
  if (rc !== lastRender) {
    lastRender = rc;
    const { w, h, data } = engine.frame();
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx2d.putImageData(new ImageData(data, w, h), 0, 0);
  }
}

// ---------- boot ----------
function showError(err) {
  const el = $('#error');
  el.hidden = false;
  el.textContent = 'Something went wrong: ' + (err && err.message ? err.message : err);
  $('#loading').hidden = true;
}

// If an old saved copy of the app ever gets out of sync with the site, clear it once and start fresh.
async function healAndReload() {
  try {
    if (sessionStorage.getItem('pb.healed')) return false;
    sessionStorage.setItem('pb.healed', '1');
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    location.reload();
    return true;
  } catch (e) { return false; }
}

async function boot() {
  try {
    const resp = await fetch(ASSET + 'pocketweb.wasm');
    if (!resp.ok && await healAndReload()) return;
    if (!resp.ok) throw new Error('could not load pocketweb.wasm (' + resp.status + ')');
    engine = await loadEngine(await resp.arrayBuffer());
    engine.ex.pb_init(44100);
    carts = engine.cartridges();
    carts.forEach((c) => { c.name = c.title.toLowerCase().replace(/(^|[\s-])\w/g, (m) => m.toUpperCase()); });
    $('#segTint').innerHTML = TINTS.map((n, i) => `<button data-v="${i}">${n}</button>`).join('');
    $('#swatches').innerHTML = Object.keys(SHELLS).map((k) => `<i data-k="${k}" style="background:${SHELLS[k].c1};--dot:${SHELLS[k].accent}" title="${SHELLS[k].name}"></i>`).join('');
    bindControls();
    bindUi();
    applySettings();
    bindShelf();
    $('#loading').hidden = true;
    $('#shelf').hidden = false;
    restoreScroll();
    requestAnimationFrame(frame);
  } catch (err) { showError(err); }
}

function bindUi() {
  // Direct touch on the game screen (the iPhone page; the iPad page has its own full-screen touch layer).
  const surface = document.getElementById('touchlayer') ? null : document.querySelector('.screen-wrap');
  if (surface) {
    let pid = null;
    surface.addEventListener('pointerdown', (e) => {
      if (!window.pb.wantsPointer || menuOpen || pid !== null) return;
      pid = e.pointerId;
      try { surface.setPointerCapture(pid); } catch (err) { /* ignore */ }
      window.pb.pointer(e, true);
      e.preventDefault();
    });
    surface.addEventListener('pointermove', (e) => { if (e.pointerId === pid) window.pb.pointer(e, true); });
    const end = (e) => { if (e.pointerId === pid) { window.pb.pointer(e, false); pid = null; } };
    surface.addEventListener('pointerup', end);
    surface.addEventListener('pointercancel', end);
  }
  const banner = document.getElementById('ipadBanner');
  if (banner && !(window.innerWidth >= 700 && navigator.maxTouchPoints > 1)) banner.hidden = true;
  $('#playBtn').addEventListener('click', () => { if (detailCart) play(detailCart); });
  $('#detailClose').addEventListener('click', () => { $('#detail').hidden = true; });
  $('#detail').addEventListener('click', (e) => { if (e.target.id === 'detail') $('#detail').hidden = true; });
  $('#menuBtn').addEventListener('click', () => toggleMenu(true));
  $('#resumeBtn').addEventListener('click', () => toggleMenu(false));
  $('#restartBtn').addEventListener('click', () => { const c = current; if (c) { loadSave(c); engine.ex.pb_insert(c.index); lastRender = -1; toggleMenu(false); } });
  $('#ejectBtn').addEventListener('click', eject);
  $('#homeBtn').addEventListener('click', eject);
  $('#settingsBtn').addEventListener('click', () => { $('#settings').hidden = false; });
  $('#shelfSettings').addEventListener('click', () => { $('#settings').hidden = false; });
  $('#settingsClose').addEventListener('click', () => { $('#settings').hidden = true; });
  $('#settings').addEventListener('click', (e) => { if (e.target.id === 'settings') $('#settings').hidden = true; });
  $('#segColor').addEventListener('click', (e) => { const v = e.target.dataset && e.target.dataset.v; if (v !== undefined) { settings.color = Number(v); applySettings(); lastRender = -1; } });
  $('#segTint').addEventListener('click', (e) => { const v = e.target.dataset && e.target.dataset.v; if (v !== undefined) { settings.tint = Number(v); applySettings(); lastRender = -1; } });
  $('#optGrid').addEventListener('change', (e) => { settings.grid = e.target.checked; applySettings(); });
  $('#optSound').addEventListener('change', (e) => { settings.sound = e.target.checked; if (settings.sound) ensureAudio(); applySettings(); });
  $('#swatches').addEventListener('click', (e) => { const k = e.target.dataset && e.target.dataset.k; if (k) { settings.shell = k; applySettings(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden && current) { engine.ex.pb_flush_save(); pollSaves(); toggleMenu(true); } });
  // iOS Safari: stop pinch/double-tap zoom and rubber-banding while playing.
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((n) => document.addEventListener(n, (e) => e.preventDefault()));
  // Double-tap zoom: swallow the second tap of a quick pair while a game is on screen.
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (current && now - lastTouchEnd < 400 && !e.target.closest('#menu, #settings')) e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });
  document.addEventListener('dblclick', (e) => { if (current) e.preventDefault(); }, { passive: false });
  document.addEventListener('contextmenu', (e) => { if (current) e.preventDefault(); });
  document.addEventListener('selectstart', (e) => { if (current) e.preventDefault(); });
  document.addEventListener('touchmove', (e) => { if (current && !menuOpen) e.preventDefault(); }, { passive: false });
}

boot();

// Offline support: after the first visit the whole game works without a connection.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register(ASSET + 'sw.js').catch(() => {}); });
}
