/* ===== Core: i18n, helpers, router, animation runner, quiz, modal ===== */
const App = {
  lang: localStorage.getItem('mem.lang') || 'en',
  speed: parseFloat(localStorage.getItem('mem.speed') || '1'),
  modules: {},
  current: null,
};

function t(key, params) {
  let s = (I18N[App.lang] && I18N[App.lang][key]);
  if (s === undefined) s = I18N.en[key];
  if (s === undefined) return key;
  if (params) for (const k in params) s = s.split('{' + k + '}').join(params[k]);
  return s;
}
function applyI18n(root) {
  (root || document).querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = t(el.dataset.i18n); });
  (root || document).querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
}
/* create DOM from html string */
function H(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstElementChild; }
const SVGNS = 'http://www.w3.org/2000/svg';
/* create SVG element */
function S(tag, attrs, parent, text) {
  const e = document.createElementNS(SVGNS, tag);
  if (attrs) for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, k) { return a + (b - a) * k; }
function ease(k) { return k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
function mixColor(c1, c2, k) {
  const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1), b = p(c2);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], k)).toString(16).padStart(2, '0')).join('');
}
/* voltage 0..1 -> colour: 0 blue, .5 grey, 1 red */
function vColor(v) { return v < .5 ? mixColor('#008ACF', '#9aa5b1', v * 2) : mixColor('#9aa5b1', '#D35D47', (v - .5) * 2); }
function fmtNum(n, d) {
  return n.toLocaleString(App.lang === 'ru' ? 'ru-RU' : 'en-US', { maximumFractionDigits: d === undefined ? 1 : d });
}
function fmtNs(ns) {
  if (ns < 1000) return fmtNum(ns, 2) + ' ' + t('u.ns');
  if (ns < 1e6) return fmtNum(ns / 1000, 1) + ' ' + t('u.us');
  if (ns < 1e9) return fmtNum(ns / 1e6, 1) + ' ' + t('u.ms');
  return fmtNum(ns / 1e9, 1) + ' ' + t('u.s');
}

/* ===== Animation runner: cancellable async sequences, speed, pause, step mode ===== */
const CANCEL = { cancelled: true };
class Runner {
  constructor() { this.token = 0; this.stepMode = false; this.paused = false; this._next = null; this.busy = false; this.onChange = null; }
  cancel() { this.token++; this.busy = false; if (this._next) { const r = this._next; this._next = null; r(); } this._emit(); }
  _emit() { if (this.onChange) this.onChange(this); }
  get waiting() { return !!this._next; }
  frame() { return new Promise(r => requestAnimationFrame(r)); }
  async wait(ms) {
    const tk = this.token; let left = ms; let last = performance.now();
    while (left > 0) {
      const now = await this.frame();
      if (tk !== this.token) throw CANCEL;
      const dt = Math.min(64, now - last); last = now;
      if (!this.paused) left -= dt * App.speed;
    }
  }
  /* fn(k) called with eased progress 0..1 */
  async tween(ms, fn, easing) {
    const tk = this.token; let el = 0; let last = performance.now(); const ef = easing || ease;
    fn(0);
    while (el < ms) {
      const now = await this.frame();
      if (tk !== this.token) throw CANCEL;
      const dt = Math.min(64, now - last); last = now;
      if (!this.paused) el += dt * App.speed;
      fn(ef(clamp(el / ms, 0, 1)));
    }
    fn(1);
  }
  /* pause point for step-by-step mode */
  async step() {
    if (!this.stepMode) return;
    const tk = this.token;
    await new Promise(r => { this._next = r; this._emit(); });
    this._emit();
    if (tk !== this.token) throw CANCEL;
  }
  next() { if (this._next) { const r = this._next; this._next = null; r(); this._emit(); } }
  /* run an async sequence exclusively */
  async run(fn) {
    this.cancel();
    const tk = this.token;
    this.busy = true; this._emit();
    try { await fn(); } catch (e) { if (e !== CANCEL) console.error(e); }
    if (tk === this.token) { this.busy = false; this._emit(); }
  }
}

/* step bar UI bound to runner */
function makeStepbar(runner, extra) {
  const el = H(`<div class="stepbar">
    <label class="switch"><input type="checkbox" class="sm"> <span data-i18n="ui.stepmode"></span></label>
    <button class="btn small cyan next" disabled><span data-i18n="ui.next"></span> ▶</button>
    <button class="btn small alt pause"><span data-i18n="ui.pause"></span></button>
    ${extra || ''}
  </div>`);
  const cb = el.querySelector('.sm'), nb = el.querySelector('.next'), pb = el.querySelector('.pause');
  cb.checked = runner.stepMode;
  cb.onchange = () => { runner.stepMode = cb.checked; if (!cb.checked) runner.next(); };
  nb.onclick = () => runner.next();
  pb.onclick = () => { runner.paused = !runner.paused; upd(); };
  function upd() {
    nb.disabled = !runner.waiting;
    nb.classList.toggle('next', runner.waiting);
    pb.querySelector('span').dataset.i18n = runner.paused ? 'ui.resume' : 'ui.pause';
    pb.querySelector('span').innerHTML = t(pb.querySelector('span').dataset.i18n);
  }
  const prev = runner.onChange;
  runner.onChange = r => { upd(); if (prev) prev(r); };
  upd();
  return el;
}

/* narration box that re-renders on language change */
class Narr {
  constructor(el) { this.el = el; this.key = null; this.params = null; this.kind = ''; this.stepKey = null; this.render(); }
  set(key, params, kind, stepKey) { this.key = key; this.params = params; this.kind = kind || ''; this.stepKey = stepKey || null; this.render(); }
  render() {
    this.el.className = 'narr ' + this.kind;
    const p = {};
    if (this.params) for (const k in this.params) p[k] = typeof this.params[k] === 'function' ? this.params[k]() : this.params[k];
    this.el.innerHTML = (this.stepKey ? `<div class="step">${t(this.stepKey)}</div>` : '') + (this.key ? t(this.key, p) : '');
  }
}

/* ===== Modal with original slide figure ===== */
function showFigure(imgKey, capKey) {
  const m = H(`<div class="modal"><div class="box"><button class="close">×</button><img src="${IMAGES[imgKey]}"><div class="cap">${t(capKey)}</div></div></div>`);
  const close = () => { m.remove(); document.removeEventListener('keydown', esc, true); };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  m.onclick = e => { if (e.target === m || e.target.classList.contains('close')) close(); };
  document.addEventListener('keydown', esc, true);
  document.body.appendChild(m);
}

/* ===== Sub-tabs helper ===== */
function makeSubtabs(tabs, active, onSelect, figs) {
  const el = H(`<div class="subtabs"></div>`);
  tabs.forEach(tb => {
    const b = H(`<button data-tab="${tb.id}"><span data-i18n="${tb.key}"></span></button>`);
    b.onclick = () => { el.querySelectorAll('[data-tab]').forEach(x => x.classList.toggle('active', x === b)); onSelect(tb.id); };
    if (tb.id === active) b.classList.add('active');
    el.appendChild(b);
  });
  el.appendChild(H(`<span class="spacer"></span>`));
  (figs || []).forEach(f => {
    const b = H(`<button class="figbtn">🖼 <span data-i18n="${f.key}"></span></button>`);
    b.onclick = () => showFigure(f.img, f.cap);
    el.appendChild(b);
  });
  return el;
}

/* ===== Quiz ===== */
const quizState = {};
function renderQuiz(container, id) {
  const qs = QUIZ[id];
  const st = quizState[id] || (quizState[id] = { ans: {} });
  container.innerHTML = '';
  const wrap = H(`<div class="quiz fade-in"></div>`);
  const answered = Object.keys(st.ans).length;
  const correct = Object.keys(st.ans).filter(i => st.ans[i] === qs[i].a).length;
  wrap.appendChild(H(`<div class="score card"><div class="big">${correct} / ${qs.length}</div>
     <div class="muted">${t('quiz.progress', { a: answered, n: qs.length })}</div>
     <span style="flex:1"></span><button class="btn small alt reset">${t('quiz.reset')}</button></div>`));
  wrap.querySelector('.reset').onclick = () => { quizState[id] = { ans: {} }; renderQuiz(container, id); };
  qs.forEach((q, i) => {
    const L = q[App.lang] || q.en;
    const card = H(`<div class="q card"><div class="qt">${i + 1}. ${L.q}</div><div class="opts"></div></div>`);
    const opts = card.querySelector('.opts');
    L.o.forEach((o, j) => {
      const b = H(`<button class="opt">${String.fromCharCode(65 + j)}. ${o}</button>`);
      if (st.ans[i] !== undefined) {
        b.disabled = true;
        if (j === q.a) b.classList.add('right');
        else if (j === st.ans[i]) b.classList.add('wrong');
      } else b.onclick = () => { st.ans[i] = j; renderQuiz(container, id); };
      opts.appendChild(b);
    });
    if (st.ans[i] !== undefined) {
      const ok = st.ans[i] === q.a;
      card.appendChild(H(`<div class="exp"><b style="color:${ok ? 'var(--green)' : 'var(--red)'}">${ok ? t('quiz.right') : t('quiz.wrong')}</b> ${L.e}</div>`));
    }
    wrap.appendChild(card);
  });
  container.appendChild(wrap);
}

/* ===== Router & shell ===== */
const ROUTES = ['home', 'hierarchy', 'cell', 'org', 'ddr'];
function buildNav() {
  const nav = document.getElementById('nav');
  nav.innerHTML = '';
  ROUTES.forEach((r, i) => {
    const b = H(`<button data-route="${r}">${i ? `<span class="num">${i}</span>` : '⌂'} <span data-i18n="nav.${r}"></span></button>`);
    b.onclick = () => go(r);
    nav.appendChild(b);
  });
}
function go(route) { if (location.hash !== '#' + route) location.hash = route; else render(); }
function render() {
  const route = ROUTES.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  if (App.current && App.current.unmount) App.current.unmount();
  const view = document.getElementById('view');
  view.innerHTML = '';
  App.current = App.modules[route];
  App.current.mount(view);
  applyI18n(view);
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.route === route));
  window.scrollTo(0, 0);
}
function setLang(l) {
  App.lang = l; localStorage.setItem('mem.lang', l);
  document.documentElement.lang = l;
  document.querySelectorAll('.langseg button').forEach(b => b.classList.toggle('on', b.dataset.l === l));
  applyI18n(document);
  document.title = t('app.title');
  if (App.current && App.current.onLang) App.current.onLang();
}
function initShell() {
  buildNav();
  document.querySelectorAll('.langseg button').forEach(b => b.onclick = () => setLang(b.dataset.l));
  const sp = document.getElementById('speed');
  sp.value = String(App.speed);
  sp.onchange = () => { App.speed = parseFloat(sp.value); localStorage.setItem('mem.speed', sp.value); };
  document.getElementById('fs').onclick = toggleFs;
  document.querySelector('.brand').onclick = () => go('home');
  window.addEventListener('hashchange', render);
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    if (k >= '0' && k <= '4') { go(ROUTES[+k]); e.preventDefault(); return; }
    if (k === 'l' || k === 'L' || k === 'д' || k === 'Д') { setLang(App.lang === 'en' ? 'ru' : 'en'); return; }
    if (k === 'f' || k === 'F' || k === 'а' || k === 'А') { toggleFs(); return; }
    if (App.current && App.current.onKey) {
      if (App.current.onKey(k) === true) e.preventDefault();
    }
  });
  setLang(App.lang);
  render();
}
function toggleFs() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
  else document.exitFullscreen();
}
/* shared key handling for modules with a runner */
function runnerKeys(runner, k) {
  if (k === 'ArrowRight' || k === 'Enter') { runner.next(); return true; }
  if (k === ' ') { runner.paused = !runner.paused; runner._emit(); return true; }
  return false;
}
