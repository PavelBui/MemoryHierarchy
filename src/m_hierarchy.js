/* ===== Model 1: Memory hierarchy pyramid + access simulator + cache/locality ===== */
App.modules.hierarchy = (() => {
  /* levels as on the slide figure; ns = typical access time (slide 9 table, extended for optical/tape) */
  const LV = [
    { id: 'reg', lvl: 0, y0: 80, y1: 180, c: '#9be895', ns: 0.5, sim: true },
    { id: 'cache', lvl: 1, y0: 180, y1: 240, c: '#86da84', ns: 10, sim: true },
    { id: 'ram', lvl: 2, y0: 240, y1: 300, c: '#6cc471', ns: 100, sim: true },
    { id: 'disk', lvl: 3, y0: 300, y1: 360, c: '#57ad5f', ns: 1e6, sim: true },
    { id: 'optical', lvl: 4, y0: 360, y1: 398, c: '#41864a', ns: 1e8 },
    { id: 'tape', lvl: 4, y0: 398, y1: 460, c: '#4d9a55', ns: 1e10 },
  ];
  const AX = 380, AY = 80, BY = 460, HALF = 270;
  const hw = y => (y - AY) / (BY - AY) * HALF;
  let st, runner, runner2, narr, narr2, root;

  function mount(view) {
    st = st || { tab: 'pyr', sel: 'cache', target: 'ram', elapsed: 0, loc: null, pattern: 'loop4' };
    runner = new Runner(); runner2 = new Runner();
    root = H(`<div class="fade-in"><div class="title-row"><h1 data-i18n="nav.hierarchy"></h1><span class="tag" data-i18n="h.tag"></span></div></div>`);
    root.appendChild(makeSubtabs(
      [{ id: 'pyr', key: 'h.tab.pyr' }, { id: 'loc', key: 'h.tab.loc' }, { id: 'quiz', key: 'ui.quiz' }],
      st.tab, id => { st.tab = id; showTab(); },
      [{ key: 'ui.slidefig', img: 'pyramid', cap: 'h.figcap' }]));
    root.appendChild(H(`<div class="tabbody"></div>`));
    view.appendChild(root);
    showTab();
  }
  function unmount() { runner.cancel(); runner2.cancel(); }
  function showTab() {
    runner.cancel(); runner2.cancel(); runner.onChange = runner2.onChange = null;
    const body = root.querySelector('.tabbody');
    body.innerHTML = '';
    if (st.tab === 'pyr') buildPyr(body);
    else if (st.tab === 'loc') buildLoc(body);
    else renderQuiz(body, 'hierarchy');
    applyI18n(body);
  }

  /* ---------- Pyramid + access simulation ---------- */
  let svg, gBands = {}, dot, cpuTxt;
  function buildPyr(body) {
    const el = H(`<div class="grid2">
      <div class="card"><div class="svgwrap"></div>
        <div class="legend" style="margin-top:4px"><span data-i18n="h.clickhint"></span></div></div>
      <div class="stack">
        <div class="card info"></div>
        <div class="card"><h3 data-i18n="h.simTitle"></h3>
          <div class="muted fs-small" data-i18n="h.simLead" style="margin-bottom:8px"></div>
          <div class="btns targets"></div>
          <div class="btns" style="margin-top:8px"><button class="btn cyan run">▶ <span data-i18n="h.run"></span></button></div>
          <div style="margin-top:10px" class="stepslot"></div>
          <div class="narr" style="margin-top:10px"></div>
          <div class="stats" style="margin-top:10px">
            <div class="stat"><span class="v tReal">0</span><span class="l" data-i18n="h.realTime"></span></div>
          </div>
        </div>
      </div></div>`);
    body.appendChild(el);
    el.querySelector('.stepslot').appendChild(makeStepbar(runner));
    narr = new Narr(el.querySelector('.narr'));
    narr.set('h.simIdle');
    const tg = el.querySelector('.targets');
    LV.filter(l => l.sim).forEach(l => {
      const b = H(`<button class="btn small alt" data-t="${l.id}"><span data-i18n="h.lv.${l.id}"></span></button>`);
      b.onclick = () => { st.target = l.id; markTargets(); };
      tg.appendChild(b);
    });
    const rb = H(`<button class="btn small alt" data-t="rand">🎲 <span data-i18n="h.random"></span></button>`);
    rb.onclick = () => { st.target = 'rand'; markTargets(); };
    tg.appendChild(rb);
    markTargets();
    el.querySelector('.run').onclick = () => runner.run(simulate);
    drawPyramid(el.querySelector('.svgwrap'));
    renderInfo();
    updTime(0);
  }
  function markTargets() { root.querySelectorAll('.targets button').forEach(b => b.classList.toggle('sel', b.dataset.t === st.target)); }

  function drawPyramid(wrap) {
    svg = S('svg', { viewBox: '0 0 760 500' });
    wrap.appendChild(svg);
    const defs = S('defs', null, svg);
    const mk = S('marker', { id: 'arr', viewBox: '0 0 10 10', refX: 5, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
    S('path', { d: 'M0,0 L10,5 L0,10 z', fill: '#333' }, mk);
    // side arrows
    S('line', { x1: 40, y1: 462, x2: 40, y2: 84, stroke: '#333', 'stroke-width': 2.5, 'marker-end': 'url(#arr)' }, svg);
    S('line', { x1: 78, y1: 84, x2: 78, y2: 462, stroke: '#333', 'stroke-width': 2.5, 'marker-end': 'url(#arr)' }, svg);
    S('text', { x: 0, y: 0, transform: 'translate(30,272) rotate(-90)', 'text-anchor': 'middle', 'font-size': 15, 'data-k': 'h.costArrow' }, svg);
    S('text', { x: 0, y: 0, transform: 'translate(68,272) rotate(-90)', 'text-anchor': 'middle', 'font-size': 15, 'data-k': 'h.capArrow' }, svg);
    LV.forEach((l, i) => {
      const g = S('g', { class: 'band', style: 'cursor:pointer;opacity:0' }, svg);
      const xr0 = AX + hw(l.y0), xr1 = AX + hw(l.y1);
      // right "Level" band (as on the slide figure)
      S('polygon', { points: `${xr0 + 4},${l.y0} 750,${l.y0} 750,${l.y1} ${xr1 + 4},${l.y1}`, fill: mixColor(l.c, '#ffffff', .25), class: 'side' }, g);
      S('text', { x: 700, y: (l.y0 + l.y1) / 2 + 6, 'text-anchor': 'middle', fill: '#fff', 'font-size': 17, 'font-weight': 600 }, g, '');
      const poly = l.y0 === AY ? `${AX},${AY} ${xr1},${l.y1} ${AX - hw(l.y1)},${l.y1}` : `${AX - hw(l.y0)},${l.y0} ${xr0},${l.y0} ${xr1},${l.y1} ${AX - hw(l.y1)},${l.y1}`;
      const p = S('polygon', { points: poly, fill: l.c, stroke: '#fff', 'stroke-width': 1.5, class: 'body' }, g);
      const cy = l.id === 'reg' ? 150 : (l.y0 + l.y1) / 2;
      const small = (l.y1 - l.y0) < 45;
      S('text', { x: AX, y: small ? cy + 6 : cy - 3, 'text-anchor': 'middle', 'font-size': small ? 16 : 17, fill: '#16301b', 'font-weight': 600, class: 'n1' }, g);
      if (!small) S('text', { x: AX, y: cy + 18, 'text-anchor': 'middle', 'font-size': 15, fill: '#16301b', class: 'n2' }, g);
      // status mark (✓ / ✗ / ?)
      S('text', { x: AX + hw(l.y1) - 30, y: cy + 8, 'text-anchor': 'middle', 'font-size': 24, 'font-weight': 700, class: 'mark' }, g);
      g.onclick = () => { st.sel = l.id; renderInfo(); hl(); };
      gBands[l.id] = { g, p, l, cy };
      // entrance animation
      setTimeout(() => { g.style.transition = 'opacity .5s'; g.style.opacity = 1; }, 120 * i);
    });
    // CPU box
    const cpu = S('g', null, svg);
    S('rect', { x: AX - 52, y: 8, width: 104, height: 46, rx: 8, fill: '#263852' }, cpu);
    for (let i = 0; i < 6; i++) { S('line', { x1: AX - 40 + i * 16, y1: 2, x2: AX - 40 + i * 16, y2: 8, stroke: '#263852', 'stroke-width': 3 }, cpu); }
    cpuTxt = S('text', { x: AX, y: 37, 'text-anchor': 'middle', fill: '#fff', 'font-size': 18, 'font-weight': 700 }, cpu, 'CPU');
    dot = S('g', { style: 'display:none' }, svg);
    S('circle', { r: 11, fill: '#f2a93b', stroke: '#fff', 'stroke-width': 2 }, dot);
    S('text', { y: 5, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#fff' }, dot, '?');
    svgText(); hl();
  }
  function svgText() {
    if (!svg) return;
    svg.querySelectorAll('[data-k]').forEach(e => e.textContent = t(e.dataset.k));
    LV.forEach(l => {
      const b = gBands[l.id]; if (!b) return;
      const nm = t('h.lv.' + l.id), sub = t('h.sub.' + l.id);
      const n2 = b.g.querySelector('.n2');
      if (n2) { b.g.querySelector('.n1').textContent = nm; n2.textContent = sub; }
      else b.g.querySelector('.n1').textContent = nm + (sub ? ' ' + sub : '');
      b.g.querySelectorAll('text')[0].textContent = t('h.level') + ' ' + l.lvl;
    });
  }
  function hl() {
    LV.forEach(l => {
      const b = gBands[l.id]; if (!b) return;
      const on = l.id === st.sel;
      b.p.setAttribute('stroke', on ? '#263852' : '#fff');
      b.p.setAttribute('stroke-width', on ? 4 : 1.5);
    });
  }
  function flash(id, color, mark) {
    const b = gBands[id];
    b.p.setAttribute('fill', color || b.l.c);
    const m = b.g.querySelector('.mark');
    m.textContent = mark || '';
    m.setAttribute('fill', mark === '✓' ? '#1f6b2f' : mark === '✗' ? '#a32b17' : '#263852');
  }
  function resetBands() { LV.forEach(l => flash(l.id)); }

  function renderInfo() {
    const box = root && root.querySelector('.info'); if (!box) return;
    const l = LV.find(x => x.id === st.sel);
    box.innerHTML = `<div class="fade-in"><h2>${t('h.level')} ${l.lvl}: ${t('h.lv.' + l.id)} <span class="muted" style="font-weight:400">${t('h.sub.' + l.id)}</span></h2>
      <p style="margin:4px 0 10px;line-height:1.45">${t('h.desc.' + l.id)}</p>
      <dl class="kv">
        <dt>${t('h.k.time')}</dt><dd>${t('h.t.' + l.id)}</dd>
        <dt>${t('h.k.cap')}</dt><dd>${t('h.cap.' + l.id)}</dd>
        <dt>${t('h.k.impl')}</dt><dd>${t('h.impl.' + l.id)}</dd>
        <dt>${t('h.k.managed')}</dt><dd>${t('h.man.' + l.id)}</dd>
        <dt>${t('h.k.backing')}</dt><dd>${t('h.back.' + l.id)}</dd>
      </dl></div>`;
  }
  function updTime(ns) {
    st.elapsed = ns;
    const r = root.querySelector('.tReal');
    if (r) r.textContent = fmtNs(ns);
  }
  function moveDot(y) { dot.setAttribute('transform', `translate(${AX},${y})`); }

  async function simulate() {
    const sims = LV.filter(l => l.sim);
    const target = st.target === 'rand' ? sims[Math.floor(Math.random() * sims.length)].id : st.target;
    const ti = sims.findIndex(l => l.id === target);
    resetBands(); updTime(0);
    dot.style.display = ''; dot.querySelector('text').textContent = '?';
    dot.querySelector('circle').setAttribute('fill', '#f2a93b');
    moveDot(54);
    narr.set('h.s.start', null, '', 'h.s.stepReq');
    await runner.step(); await runner.wait(500);
    let y = 54, total = 0;
    for (let i = 0; i <= ti; i++) {
      const l = sims[i], b = gBands[l.id];
      const y0 = y, y1 = b.cy;
      await runner.tween(500, k => moveDot(lerp(y0, y1, k)));
      y = y1;
      flash(l.id, '#ffe27a', '?');
      narr.set('h.s.check', { lv: () => t('h.lv.' + l.id), tm: () => t('h.t.' + l.id) }, '', 'h.s.stepCheck');
      const dur = 350 + 330 * Math.log10(l.ns * 10 + 1);
      const from = total; total += l.ns;
      await runner.tween(dur, k => updTime(from + (total - from) * k), x => x);
      if (i < ti) {
        flash(l.id, '#f4a593', '✗');
        narr.set('h.s.miss', { lv: () => t('h.lv.' + l.id) }, 'warn', 'h.s.stepMiss');
        await runner.step(); await runner.wait(600);
      } else {
        flash(l.id, '#7be08f', '✓');
        dot.querySelector('text').textContent = 'D';
        dot.querySelector('circle').setAttribute('fill', '#3fae5a');
        narr.set('h.s.hit', { lv: () => t('h.lv.' + l.id) }, 'ok', 'h.s.stepHit');
        await runner.step(); await runner.wait(700);
      }
    }
    // return path: data copied into faster levels
    for (let i = ti - 1; i >= 0; i--) {
      const b = gBands[sims[i].id], y0 = y;
      await runner.tween(450, k => moveDot(lerp(y0, b.cy, k)));
      y = b.cy;
      flash(sims[i].id, '#9fe3ef', '⇧');
      narr.set('h.s.copy', { lv: () => t('h.lv.' + sims[i].id) }, '', 'h.s.stepCopy');
      await runner.wait(350);
    }
    const y0 = y;
    await runner.tween(450, k => moveDot(lerp(y0, 40, k)));
    dot.style.display = 'none';
    cpuTxt.textContent = 'CPU ✓';
    narr.set('h.s.done', { real: () => fmtNs(total), lv: () => t('h.lv.' + target) }, 'ok', 'h.s.stepDone');
    await runner.wait(1200);
    cpuTxt.textContent = 'CPU';
  }

  /* ---------- Cache & locality ---------- */
  const ADDR = 'ABCDEFGHIJKL'.split('');
  const CACHE_NS = 5, RAM_NS = 100, NSLOT = 4;
  const PATTERNS = {
    loop4: () => Array.from({ length: 16 }, (_, i) => ADDR[i % 4]),
    loop6: () => Array.from({ length: 18 }, (_, i) => ADDR[i % 6]),
    scan: () => ADDR.slice().concat(ADDR.slice(0, 4)),
    rand: () => Array.from({ length: 16 }, () => ADDR[Math.floor(Math.random() * 12)]),
  };
  let lsvg, slots = [], ramCells = {}, ldot;
  function newLoc() {
    st.loc = { cache: Array(NSLOT).fill(null), age: Array(NSLOT).fill(0), seq: PATTERNS[st.pattern](), pos: -1, hits: 0, miss: 0, time: 0 };
  }
  function buildLoc(body) {
    if (!st.loc) newLoc();
    const el = H(`<div class="stack">
      <div class="card"><div class="muted" data-i18n="h.locLead" style="margin-bottom:8px;line-height:1.45"></div>
        <div class="btns pats"></div>
        <div class="seq" style="display:flex;gap:4px;flex-wrap:wrap;margin:10px 0 4px;font-family:Consolas,monospace"></div>
      </div>
      <div class="grid2">
        <div class="card"><div class="lsvg"></div></div>
        <div class="stack">
          <div class="card">
            <div class="btns"><button class="btn cyan run">▶ <span data-i18n="h.locRun"></span></button>
              <button class="btn alt one">+1 <span data-i18n="h.locOne"></span></button>
              <button class="btn alt reset">↺ <span data-i18n="ui.reset"></span></button></div>
            <div style="margin-top:10px" class="stepslot"></div>
            <div class="narr" style="margin-top:10px"></div>
          </div>
          <div class="card"><div class="stats lstats"></div>
            <div class="muted fs-small" style="margin-top:8px" data-i18n="h.amatNote"></div></div>
        </div>
      </div></div>`);
    body.appendChild(el);
    el.querySelector('.stepslot').appendChild(makeStepbar(runner2));
    narr2 = new Narr(el.querySelector('.narr'));
    narr2.set('h.locIdle');
    const pats = el.querySelector('.pats');
    Object.keys(PATTERNS).forEach(p => {
      const b = H(`<button class="btn small alt" data-p="${p}"><span data-i18n="h.pat.${p}"></span></button>`);
      b.onclick = () => { runner2.cancel(); st.pattern = p; newLoc(); drawLoc(); };
      pats.appendChild(b);
    });
    el.querySelector('.run').onclick = () => runner2.run(async () => { if (st.loc.pos >= st.loc.seq.length - 1) { newLoc(); drawLoc(); } while (st.loc.pos < st.loc.seq.length - 1) await access(); narr2.set('h.locEnd', { hr: () => hitRate() }, 'ok'); });
    el.querySelector('.one').onclick = () => runner2.run(async () => { if (st.loc.pos >= st.loc.seq.length - 1) { newLoc(); drawLoc(); } await access(); });
    el.querySelector('.reset').onclick = () => { runner2.cancel(); newLoc(); drawLoc(); narr2.set('h.locIdle'); };
    lsvg = S('svg', { viewBox: '0 0 760 360' });
    el.querySelector('.lsvg').appendChild(lsvg);
    drawLoc();
  }
  function hitRate() { const n = st.loc.hits + st.loc.miss; return n ? Math.round(st.loc.hits / n * 100) + '%' : '—'; }
  function drawLoc() {
    const L = st.loc;
    root.querySelectorAll('.pats button').forEach(b => b.classList.toggle('sel', b.dataset.p === st.pattern));
    const seq = root.querySelector('.seq');
    seq.innerHTML = L.seq.map((a, i) => `<span data-i="${i}" style="padding:3px 7px;border-radius:5px;border:1.5px solid var(--line);background:#fff">${a}</span>`).join('');
    lsvg.innerHTML = '';
    // CPU
    S('rect', { x: 20, y: 30, width: 110, height: 70, rx: 10, fill: '#263852' }, lsvg);
    S('text', { x: 75, y: 72, 'text-anchor': 'middle', fill: '#fff', 'font-size': 20, 'font-weight': 700 }, lsvg, 'CPU');
    // cache
    S('text', { x: 200, y: 22, 'font-size': 15, 'font-weight': 600, fill: '#263852', class: 'lbl', 'data-k': 'h.cacheLbl' }, lsvg);
    slots = [];
    for (let i = 0; i < NSLOT; i++) {
      const g = S('g', { transform: `translate(${200 + i * 95},35)` }, lsvg);
      const r = S('rect', { width: 82, height: 60, rx: 8, fill: '#eaf8fb', stroke: '#39C2D7', 'stroke-width': 2 }, g);
      const tx = S('text', { x: 41, y: 40, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 700, fill: '#263852' }, g, L.cache[i] || '·');
      const lru = S('text', { x: 41, y: 78, 'text-anchor': 'middle', 'font-size': 11, fill: '#D35D47', 'font-weight': 700 }, g, '');
      slots.push({ g, r, tx, lru, x: 200 + i * 95 + 41, y: 65 });
    }
    // bus line
    S('line', { x1: 130, y1: 65, x2: 195, y2: 65, stroke: '#9aa5b1', 'stroke-width': 3 }, lsvg);
    S('path', { d: 'M75 100 V 270 H 140', stroke: '#9aa5b1', 'stroke-width': 3, fill: 'none', 'stroke-dasharray': '6 5' }, lsvg);
    // RAM
    S('text', { x: 150, y: 222, 'font-size': 15, 'font-weight': 600, fill: '#263852', 'data-k': 'h.ramLbl' }, lsvg);
    ramCells = {};
    ADDR.forEach((a, i) => {
      const x = 150 + i * 50;
      const r = S('rect', { x, y: 240, width: 44, height: 56, rx: 6, fill: '#f1f4f8', stroke: '#9aa5b1' }, lsvg);
      S('text', { x: x + 22, y: 276, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#263852' }, lsvg, a);
      ramCells[a] = { r, x: x + 22, y: 268 };
    });
    ldot = S('g', { style: 'display:none' }, lsvg);
    S('rect', { x: -18, y: -18, width: 36, height: 36, rx: 6, fill: '#f2a93b' }, ldot);
    S('text', { y: 8, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff' }, ldot, '');
    locText(); locStats(); markLru();
  }
  function locText() { if (lsvg) lsvg.querySelectorAll('[data-k]').forEach(e => e.textContent = t(e.dataset.k, { ns: CACHE_NS, rns: RAM_NS })); }
  function locStats() {
    const L = st.loc, n = L.hits + L.miss;
    const box = root.querySelector('.lstats'); if (!box) return;
    box.innerHTML = `<div class="stat"><span class="v">${n}</span><span class="l">${t('h.st.acc')}</span></div>
      <div class="stat"><span class="v" style="color:var(--green)">${L.hits}</span><span class="l">${t('h.st.hits')}</span></div>
      <div class="stat"><span class="v" style="color:var(--red)">${L.miss}</span><span class="l">${t('h.st.miss')}</span></div>
      <div class="stat"><span class="v">${hitRate()}</span><span class="l">${t('h.st.hr')}</span></div>
      <div class="stat"><span class="v">${n ? fmtNum(L.time / n, 1) + ' ' + t('u.ns') : '—'}</span><span class="l">${t('h.st.amat')}</span></div>
      <div class="stat"><span class="v">${RAM_NS} ${t('u.ns')}</span><span class="l">${t('h.st.nocache')}</span></div>`;
  }
  function markLru() {
    const L = st.loc;
    const full = L.cache.every(c => c);
    let v = -1;
    if (full) { let m = Infinity; L.age.forEach((a, i) => { if (a < m) { m = a; v = i; } }); }
    slots.forEach((s, i) => s.lru.textContent = i === v ? 'LRU' : '');
  }
  function moveL(x, y) { ldot.setAttribute('transform', `translate(${x},${y})`); }
  async function fly(x0, y0, x1, y1, ms) { await runner2.tween(ms, k => moveL(lerp(x0, x1, k), lerp(y0, y1, k))); }
  async function access() {
    const L = st.loc;
    L.pos++;
    const a = L.seq[L.pos];
    root.querySelectorAll('.seq span').forEach((s, i) => {
      s.style.background = i === L.pos ? '#ffe27a' : (i < L.pos ? '#eef2f7' : '#fff');
      s.style.borderColor = i === L.pos ? '#f2a93b' : 'var(--line)';
    });
    slots.forEach(s => s.r.setAttribute('fill', '#eaf8fb'));
    Object.values(ramCells).forEach(c => c.r.setAttribute('fill', '#f1f4f8'));
    narr2.set('h.loc.req', { a }, '', 'h.loc.stepReq');
    ldot.style.display = ''; ldot.querySelector('text').textContent = a; ldot.querySelector('rect').setAttribute('fill', '#f2a93b');
    await fly(130, 65, 180, 65, 250);
    const idx = L.cache.indexOf(a);
    const tick = Date.now();
    if (idx >= 0) {
      L.hits++; L.time += CACHE_NS; L.age[idx] = tick;
      slots[idx].r.setAttribute('fill', '#7be08f');
      narr2.set('h.loc.hit', { a, ns: CACHE_NS }, 'ok', 'h.loc.stepHit');
      ldot.querySelector('rect').setAttribute('fill', '#3fae5a');
      await fly(180, 65, slots[idx].x, slots[idx].y, 300);
      await runner2.step();
      await fly(slots[idx].x, slots[idx].y, 75, 65, 400);
    } else {
      L.miss++; L.time += CACHE_NS + RAM_NS;
      slots.forEach(s => s.r.setAttribute('fill', '#f8c9bf'));
      narr2.set('h.loc.miss', { a, ns: CACHE_NS + RAM_NS }, 'warn', 'h.loc.stepMiss');
      await runner2.wait(450);
      await runner2.step();
      const c = ramCells[a];
      c.r.setAttribute('fill', '#ffe27a');
      await fly(180, 65, c.x, c.y, 500);
      // choose slot: empty or LRU
      let v = L.cache.indexOf(null);
      if (v < 0) { let m = Infinity; L.age.forEach((g, i) => { if (g < m) { m = g; v = i; } }); }
      const old = L.cache[v];
      narr2.set(old ? 'h.loc.evict' : 'h.loc.fill', { a, old }, '', 'h.loc.stepFill');
      ldot.querySelector('rect').setAttribute('fill', '#3fae5a');
      await fly(c.x, c.y, slots[v].x, slots[v].y, 600);
      L.cache[v] = a; L.age[v] = tick; slots[v].tx.textContent = a;
      slots.forEach(s => s.r.setAttribute('fill', '#eaf8fb'));
      slots[v].r.setAttribute('fill', '#9fe3ef');
      await runner2.step();
      await fly(slots[v].x, slots[v].y, 75, 65, 400);
    }
    ldot.style.display = 'none';
    root.querySelector(`.seq span[data-i="${L.pos}"]`).style.background = idx >= 0 ? '#c9f0d2' : '#f8d3ca';
    markLru(); locStats();
    await runner2.wait(250);
  }

  function onLang() {
    svgText(); renderInfo(); if (narr) narr.render(); if (narr2) narr2.render();
    if (st.tab === 'quiz') renderQuiz(root.querySelector('.tabbody'), 'hierarchy');
    if (st.tab === 'pyr') updTime(st.elapsed);
    if (st.tab === 'loc') { locText(); locStats(); }
  }
  function onKey(k) { return runnerKeys(st.tab === 'loc' ? runner2 : runner, k); }
  return { mount, unmount, onLang, onKey };
})();
