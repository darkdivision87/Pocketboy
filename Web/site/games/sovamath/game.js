// Sova's Math School: screens, flow, voice, sound and saved progress.
import { LESSONS, BANDS } from './lessons.js';

const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
};
const state = {
  lang: store.get('sova.lang', (navigator.language || '').startsWith('ru') ? 'ru' : 'en'),
  voice: store.get('sova.voice', true),
  band: store.get('sova.band', null),
  stars: store.get('sova.stars', {}),
};
const L = { t: (en, ruText) => (state.lang === 'ru' ? ruText : en) };
const ROUND = 6; // problems per lesson

// ---------- owl ----------
function owl(mood = 'happy') {
  const eye = mood === 'think' ? '<circle cx="0" cy="3" r="7"/>' : mood === 'wow' ? '<circle cx="0" cy="0" r="9"/>' : '<circle cx="0" cy="1" r="8"/>';
  const lid = mood === 'happy' ? '' : '';
  return `<svg class="owl ${mood}" viewBox="0 0 120 130" aria-hidden="true">
    <ellipse cx="60" cy="122" rx="34" ry="6" fill="rgba(0,0,0,.12)"/>
    <path d="M22 50 Q20 18 40 14 L46 30 L74 30 L80 14 Q100 18 98 50 Q104 108 60 116 Q16 108 22 50Z" fill="#7b61ff"/>
    <path d="M36 70 Q60 52 84 70 Q86 104 60 108 Q34 104 36 70Z" fill="#cbbfff"/>
    <path d="M44 80 q4 4 8 0 M56 88 q4 4 8 0 M68 80 q4 4 8 0 M50 96 q4 4 8 0 M62 96 q4 4 8 0" stroke="#9d8bff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M18 62 Q6 84 22 100 Q28 80 26 64Z M102 62 Q114 84 98 100 Q92 80 94 64Z" fill="#5f45e0" class="wings"/>
    <g transform="translate(43 50)"><circle r="16" fill="#fff"/><g fill="#2a2260">${eye}</g><circle cx="3" cy="-3" r="2.6" fill="#fff"/></g>
    <g transform="translate(77 50)"><circle r="16" fill="#fff"/><g fill="#2a2260">${eye}</g><circle cx="3" cy="-3" r="2.6" fill="#fff"/></g>
    ${lid}
    <path d="M54 62 L66 62 L60 74Z" fill="#ffb02e"/>
    <path d="M30 16 L60 4 L90 16 L60 28Z" fill="#2a2260"/><rect x="56" y="14" width="8" height="10" fill="#2a2260"/>
    <path d="M86 16 L88 34" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/><circle cx="88" cy="36" r="4" fill="#ffd23f"/>
    <path d="M48 116 l-4 6 M54 117 l0 6 M66 117 l0 6 M72 116 l4 6" stroke="#ffb02e" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

// ---------- sound and voice ----------
let ac = null;
function tone(freqs, dur = 0.12, type = 'sine', vol = 0.18) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    freqs.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * dur;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur * 1.6);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur * 1.8);
    });
  } catch (e) { /* no audio */ }
}
const sfx = {
  tap: () => tone([660], 0.05, 'triangle', 0.08),
  good: () => tone([660, 880, 1175], 0.09, 'triangle'),
  bad: () => tone([300, 240], 0.12, 'sine', 0.12),
  star: () => tone([523, 659, 784, 1047, 1319], 0.1, 'triangle'),
};
function plain(html) { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/−/g, ' minus ').replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/\s+/g, ' ').trim(); }
function speak(text, force) {
  if (!('speechSynthesis' in window) || (!state.voice && !force)) return;
  speechSynthesis.cancel();
  let t = plain(text);
  if (state.lang === 'ru') t = t.replace(/ minus /g, ' минус ').replace(/ times /g, ' умножить на ').replace(/ divided by /g, ' разделить на ');
  const u = new SpeechSynthesisUtterance(t);
  u.lang = state.lang === 'ru' ? 'ru-RU' : 'en-US';
  const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith(u.lang.slice(0, 2)));
  if (v) u.voice = v;
  u.rate = 0.92; u.pitch = 1.1;
  speechSynthesis.speak(u);
}

// ---------- screens ----------
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  window.scrollTo(0, 0);
}
function starStr(n, total = 3) { return '<span class="st">' + '★'.repeat(n) + '<i>' + '★'.repeat(total - n) + '</i></span>'; }
function applyLang() {
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-en]').forEach((el) => { el.textContent = state.lang === 'ru' ? el.dataset.ru : el.dataset.en; });
  document.querySelectorAll('.langbtn').forEach((b) => { b.textContent = state.lang === 'ru' ? 'EN' : 'RU'; b.setAttribute('aria-label', state.lang === 'ru' ? 'English' : 'Русский'); });
  document.querySelectorAll('.voicebtn').forEach((b) => b.classList.toggle('off', !state.voice));
}

function renderHome() {
  $('#homeOwl').innerHTML = owl('happy');
  $('#bands').innerHTML = BANDS.map((b) => {
    const ls = LESSONS.filter((l) => l.band === b.id);
    const got = ls.reduce((s, l) => s + (state.stars[l.id] || 0), 0);
    return `<button class="band" data-band="${b.id}" style="--c:${b.color}"><span class="ages">${b.ages}</span><b>${L.t(b.en, b.ru)}</b>` +
      `<span class="meta">${L.t('ages', 'лет')} ${b.ages} · ${got}/${ls.length * 3} ★</span></button>`;
  }).join('');
  show('home');
}

function renderMap() {
  const b = BANDS.find((x) => x.id === state.band);
  const ls = LESSONS.filter((l) => l.band === b.id);
  document.body.style.setProperty('--band', b.color);
  $('#mapTitle').textContent = L.t(b.en, b.ru);
  const got = ls.reduce((s, l) => s + (state.stars[l.id] || 0), 0);
  $('#mapStars').innerHTML = `${L.t('ages', 'лет')} ${b.ages} · <b>★ ${got}</b> / ${ls.length * 3}`;
  const next = ls.find((l) => !state.stars[l.id]) || ls.find((l) => state.stars[l.id] < 3);
  $('#lessons').innerHTML = ls.map((l, i) => `<button class="lesson ${next === l ? 'next' : ''}" data-id="${l.id}">` +
    `<span class="n">${i + 1}</span><span class="ic">${l.icon}</span><b>${L.t(l.en, l.ru)}</b>${starStr(state.stars[l.id] || 0)}` +
    `${next === l ? `<span class="tag">${L.t('Next', 'Дальше')}</span>` : ''}</button>`).join('');
  show('map');
}

// ----- instruction slides -----
let lesson = null, slides = [], slide = 0;
function startLesson(id) {
  lesson = LESSONS.find((l) => l.id === id);
  slides = lesson.teach(L);
  slide = 0;
  $('#teachTitle').textContent = L.t(lesson.en, lesson.ru);
  renderSlide();
  show('teach');
  speak(slides[0].text);
}
function renderSlide() {
  const s = slides[slide];
  $('#teachOwl').innerHTML = owl(slide === slides.length - 1 ? 'wow' : 'happy');
  $('#teachText').textContent = s.text;
  $('#teachVis').innerHTML = s.html;
  $('#teachDots').innerHTML = slides.map((_, i) => `<i class="${i === slide ? 'on' : ''}"></i>`).join('');
  $('#teachNext').textContent = slide < slides.length - 1 ? L.t('Next ›', 'Дальше ›') : L.t('Let\'s practice!', 'Попробуем!');
  $('#teachPrev').style.visibility = slide ? 'visible' : 'hidden';
}

// ----- practice -----
let round = null;
function startPractice() {
  round = { i: 0, mistakes: 0, tries: 0, p: null, typed: '' };
  show('practice');
  nextProblem();
}
function nextProblem() {
  const r = round;
  let p, guard = 0;
  do { p = lesson.gen(L); } while (r.p && p.html === r.p.html && p.say === r.p.say && guard++ < 10);
  r.p = p; r.tries = 0; r.typed = '';
  $('#progress').innerHTML = Array.from({ length: ROUND }, (_, i) => `<i class="${i < r.i ? 'done' : i === r.i ? 'on' : ''}"></i>`).join('');
  $('#pOwl').innerHTML = owl('happy');
  $('#pSay').textContent = p.say;
  $('#pVis').innerHTML = p.html;
  $('#pHint').innerHTML = ''; $('#pHint').hidden = true;
  const ans = $('#answers');
  ans.className = 'answers mode-' + p.input;
  if (p.input === 'choice') {
    ans.innerHTML = p.choices.map((c) => `<button class="choice" data-v="${c.v}">${c.label}</button>`).join('');
  } else {
    ans.innerHTML = `<div class="typed" id="typed"><span>&nbsp;</span></div><div class="pad">` +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button data-d="${d}">${d}</button>`).join('') +
      `<button data-d="del" class="del" aria-label="${L.t('Delete', 'Стереть')}">⌫</button><button data-d="0">0</button><button data-d="ok" class="ok">${L.t('Check', 'Проверить')}</button></div>`;
  }
  speak(p.say);
}
function updateTyped() { const t = $('#typed'); if (t) t.innerHTML = `<span>${round.typed || '&nbsp;'}</span>`; }
function check(v, btn) {
  const r = round, p = r.p;
  if (r.locked) return;
  if (String(v) === p.answer) {
    sfx.good();
    r.locked = true;
    if (btn) btn.classList.add('right');
    $('#pOwl').innerHTML = owl('wow');
    const praise = pick2([L.t('Great job!', 'Молодец!'), L.t('Super!', 'Отлично!'), L.t('You got it!', 'Правильно!'), L.t('Clever owl!', 'Умница!')]);
    feedback(true, praise, p.tries ? p.explain : '');
    speak(praise);
    setTimeout(() => { r.locked = false; r.i++; if (r.i >= ROUND) finish(); else nextProblem(); }, p.tries ? 2100 : 1100);
    return;
  }
  sfx.bad();
  r.tries++; r.mistakes++;
  if (btn) { btn.classList.add('wrong'); btn.disabled = true; }
  const box = $('#answers'); box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
  $('#pOwl').innerHTML = owl('think');
  if (r.tries === 1) {
    $('#pHint').hidden = false;
    $('#pHint').innerHTML = `<b>${L.t('Owl hint', 'Подсказка совы')}</b><div>${p.hint}</div>`;
    speak(p.hint);
    r.typed = ''; updateTyped();
    requestAnimationFrame(() => $('#answers').scrollIntoView({ block: 'end', behavior: 'smooth' }));
  } else {
    r.locked = true;
    feedback(false, L.t('Let\'s look together', 'Давай разберём'), p.explain + `<br><span class="ansis">${L.t('Answer', 'Ответ')}: ${labelFor(p)}</span>`);
    speak(L.t('The answer is ', 'Ответ: ') + plain(labelFor(p)));
    $('#fbGo').hidden = false;
  }
}
function labelFor(p) { const c = (p.choices || []).find((x) => x.v === p.answer); return c ? c.label : p.answer; }
function pick2(a) { return a[Math.floor(Math.random() * a.length)]; }
function feedback(ok, title, body) {
  const f = $('#feedback');
  f.className = 'feedback show ' + (ok ? 'ok' : 'no');
  $('#fbTitle').textContent = title;
  $('#fbBody').innerHTML = body;
  $('#fbGo').hidden = true;
  if (ok) { clearTimeout(f._t); f._t = setTimeout(() => { f.className = 'feedback'; }, 1900); }
}
function finish() {
  const m = round.mistakes;
  const stars = m <= 1 ? 3 : m <= 3 ? 2 : 1;
  const prev = state.stars[lesson.id] || 0;
  state.stars[lesson.id] = Math.max(prev, stars);
  store.set('sova.stars', state.stars);
  $('#doneOwl').innerHTML = owl('wow');
  $('#doneStars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < stars ? 'on' : ''}" style="animation-delay:${0.2 + i * 0.25}s">★</i>`).join('');
  $('#doneTitle').textContent = stars === 3 ? L.t('Amazing!', 'Великолепно!') : stars === 2 ? L.t('Well done!', 'Хорошо!') : L.t('Good try!', 'Неплохо!');
  $('#doneText').textContent = L.t(`You finished “${lesson.en}”.`, `Урок «${lesson.ru}» пройден.`) + (stars < 3 ? ' ' + L.t('Play again for 3 stars!', 'Сыграй ещё раз, чтобы получить 3 звезды!') : '');
  const ls = LESSONS.filter((l) => l.band === lesson.band);
  const nx = ls[ls.indexOf(lesson) + 1];
  $('#doneNext').hidden = !nx;
  $('#doneNext').dataset.id = nx ? nx.id : '';
  show('done');
  confetti();
  sfx.star();
  speak($('#doneTitle').textContent);
}
function confetti() {
  const box = $('#confetti');
  box.innerHTML = '';
  const cols = ['#ff9f43', '#2ec4b6', '#7b61ff', '#ff5d9e', '#ffd23f'];
  for (let i = 0; i < 60; i++) {
    const s = document.createElement('i');
    s.style.left = Math.random() * 100 + '%';
    s.style.background = cols[i % cols.length];
    s.style.animationDelay = Math.random() * 0.6 + 's';
    s.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
    s.style.transform = `rotate(${Math.random() * 360}deg)`;
    box.appendChild(s);
  }
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.matches('button')) sfx.tap();
  if (t.classList.contains('langbtn')) { state.lang = state.lang === 'ru' ? 'en' : 'ru'; store.set('sova.lang', state.lang); applyLang(); rerender(); return; }
  if (t.classList.contains('voicebtn')) { state.voice = !state.voice; store.set('sova.voice', state.voice); applyLang(); if (!state.voice && 'speechSynthesis' in window) speechSynthesis.cancel(); return; }
  if (t.dataset.band) { state.band = t.dataset.band; store.set('sova.band', state.band); renderMap(); return; }
  if (t.classList.contains('lesson')) { startLesson(t.dataset.id); return; }
  switch (t.id) {
    case 'mapBack': renderHome(); return;
    case 'teachBack': case 'pBack': case 'doneMap': renderMap(); return;
    case 'teachPrev': if (slide > 0) { slide--; renderSlide(); speak(slides[slide].text); } return;
    case 'teachNext': if (slide < slides.length - 1) { slide++; renderSlide(); speak(slides[slide].text); } else startPractice(); return;
    case 'teachSay': speak(slides[slide].text, true); return;
    case 'pSayBtn': speak(round.p.say, true); return;
    case 'skipTeach': startPractice(); return;
    case 'fbGo': $('#feedback').className = 'feedback'; round.locked = false; round.i++; if (round.i >= ROUND) finish(); else nextProblem(); return;
    case 'doneAgain': startPractice(); return;
    case 'doneNext': startLesson(t.dataset.id); return;
    case 'reviewBtn': startLesson(lesson.id); return;
    default:
  }
  if (t.classList.contains('choice')) { check(t.dataset.v, t); return; }
  const d = t.dataset.d;
  if (d !== undefined && round) {
    if (d === 'del') round.typed = round.typed.slice(0, -1);
    else if (d === 'ok') { if (round.typed) check(round.typed); return; }
    else if (round.typed.length < 4) round.typed = (round.typed === '0' ? '' : round.typed) + d;
    updateTyped();
  }
});
// Keyboard: digits, Backspace and Enter work on the number pad (iPad keyboards and computers).
document.addEventListener('keydown', (e) => {
  if (!$('#practice').classList.contains('on') || !round || round.locked) return;
  if ($('#answers').classList.contains('mode-pad')) {
    if (/^[0-9]$/.test(e.key) && round.typed.length < 4) { round.typed = (round.typed === '0' ? '' : round.typed) + e.key; updateTyped(); }
    else if (e.key === 'Backspace') { round.typed = round.typed.slice(0, -1); updateTyped(); }
    else if (e.key === 'Enter' && round.typed) check(round.typed);
  } else if (/^[1-4]$/.test(e.key)) { const b = document.querySelectorAll('#answers .choice')[Number(e.key) - 1]; if (b && !b.disabled) check(b.dataset.v, b); }
});
function rerender() {
  const on = document.querySelector('.screen.on');
  const id = on ? on.id : 'home';
  if (id === 'home') renderHome();
  else if (id === 'map') renderMap();
  else if (id === 'teach') { const s = slide; startLesson(lesson.id); slide = s; renderSlide(); }
  else if (id === 'practice') { round.locked = false; $('#feedback').className = 'feedback'; nextProblem(); }
  else if (id === 'done') renderMap();
}
if ('speechSynthesis' in window) speechSynthesis.getVoices();

applyLang();
if (state.band) renderMap(); else renderHome();
