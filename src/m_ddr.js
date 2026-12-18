/* ===== Model 4: DDR — both clock edges, prefetch, generations ===== */
App.modules.ddr = (() => {
  const GENS = {
    DDR1: { n: 2, core: [100, 200], def: 200, v: 2.5, banks: '4', dens: '128 Mb – 1 Gb', rates: '200 – 400', year: '1998 / 2000' },
    DDR2: { n: 4, core: [100, 266], def: 200, v: 1.8, banks: '4 – 8', dens: '256 Mb – 4 Gb', rates: '400 – 1066', year: '2003' },
    DDR3: { n: 8, core: [100, 266], def: 200, v: 1.5, banks: '8', dens: '512 Mb – 8 Gb', rates: '800 – 2133', year: '2007' },
    DDR4: { n: 8, core: [200, 400], def: 400, v: 1.2, banks: '16 (4 BG × 4)', dens: '2 – 16 Gb', rates: '1600 – 3200', year: '2014' },
    DDR5: { n: 16, core: [200, 400], def: 400, v: 1.1, banks: '32 (8 BG × 4)', dens: '8 – 64 Gb', rates: '3200 – 6400+', year: '2020 / 2021' },
  };
  let st, root, raf = 0, last = 0, E = {};

  function mount(view) {
    st = st || { tab: 'edges', playing: true, f: 200, gen: 'DDR3', core: 200, ph: 0, sdr: 0, ddr: 0 };
    root = H(`<div class="fade-in"><div class="title-row"><h1 data-i18n="nav.ddr"></h1><span class="tag" data-i18n="d.tag"></span></div></div>`);
    root.appendChild(makeSubtabs(
      [{ id: 'edges', key: 'd.tab.edges' }, { id: 'pref', key: 'd.tab.pref' }, { id: 'gens', key: 'd.tab.gens' }, { id: 'quiz', key: 'ui.quiz' }],
      st.tab, id => { st.tab = id; showTab(); }));
    root.appendChild(H(`<div class="tabbody"></div>`));
    view.appendChild(root);
    showTab();
    last = performance.now();
    const loop = now => { const dt = Math.min(64, now - last); last = now; if (st.playing) tick(dt * App.speed); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  function unmount() { cancelAnimationFrame(raf); }
  function showTab() {
    const body = root.querySelector('.tabbody');
    body.innerHTML = ''; E = {};
    if (st.tab === 'edges') buildEdges(body);
    else if (st.tab === 'pref') buildPref(body);
    else if (st.tab === 'gens') buildGens(body);
    else renderQuiz(body, 'ddr');
    applyI18n(body);
  }
  function playBtn() {
    const b = H(`<button class="btn small alt play"></button>`);
    const upd = () => b.innerHTML = st.playing ? '❚❚ ' + t('ui.pause') : '▶ ' + t('ui.play');
    b.onclick = () => { st.playing = !st.playing; upd(); };
    upd(); E.updPlay = upd;
    return b;
  }

  /* ---------------- SDR vs DDR edges ---------------- */
  const P = 100, X0 = 110, NP = 7.6; // clock period in px, start x, periods shown
  function buildEdges(body) {
    const el = H(`<div class="stack">
      <div class="card"><div class="btns ctlrow"></div><div class="esvg" style="margin-top:6px"></div></div>
      <div class="grid2 even">
        <div class="card"><div class="ctl"><span data-i18n="d.clock"></span> <input type="range" class="fr" min="100" max="200" step="1"> <b class="fv"></b></div>
          <div class="stats" style="margin-top:10px"><div class="stat"><span class="v r1"></span><span class="l">SDR SDRAM</span></div>
          <div class="stat"><span class="v r2" style="color:var(--red)"></span><span class="l">DDR SDRAM</span></div></div>
          <div class="muted fs-small" style="margin-top:8px" data-i18n="d.bwNote"></div></div>
        <div class="card narr" data-i18n="d.edgesText"></div>
      </div></div>`);
    body.appendChild(el);
    const cr = el.querySelector('.ctlrow');
    cr.appendChild(playBtn());
    const rs = H(`<button class="btn small alt">↺ <span data-i18n="ui.reset"></span></button>`);
    rs.onclick = () => { st.ph = 0; st.sdr = 0; st.ddr = 0; };
    cr.appendChild(rs);
    cr.appendChild(H(`<span class="muted fs-small" data-i18n="d.edgesHint"></span>`));
    const fr = el.querySelector('.fr'); fr.value = st.f;
    fr.oninput = () => { st.f = +fr.value; edgeStats(); };
    const svg = S('svg', { viewBox: '0 0 920 350' }); el.querySelector('.esvg').appendChild(svg); E.svg = svg;
    const W = X0 + NP * P;
    S('text', { x: 10, y: 92, 'font-size': 18, 'font-weight': 700, fill: '#263852' }, svg, 'CLK');
    S('text', { x: 10, y: 190, 'font-size': 18, 'font-weight': 700, fill: '#263852' }, svg, 'SDR');
    S('text', { x: 10, y: 290, 'font-size': 18, 'font-weight': 700, fill: '#D35D47' }, svg, 'DDR');
    let d = `M${X0} 110`;
    for (let i = 0; i < NP; i++) { const x = X0 + i * P; d += ` L${x} 60 L${x + P / 2} 60 L${x + P / 2} 110 L${Math.min(x + P, W)} 110`; }
    S('path', { d, stroke: '#263852', 'stroke-width': 3, fill: 'none' }, svg);
    E.edges = []; E.sdrEyes = []; E.ddrEyes = [];
    const eye = (x0, x1, y, lbl, col) => {
      const g = S('g', null, svg), m = 6;
      const p = S('polygon', { points: `${x0},${y} ${x0 + m},${y - 20} ${x1 - m},${y - 20} ${x1},${y} ${x1 - m},${y + 20} ${x0 + m},${y + 20}`, fill: '#f1f4f8', stroke: col, 'stroke-width': 2 }, g);
      S('text', { x: (x0 + x1) / 2, y: y + 6, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, fill: '#263852' }, g, lbl);
      return { g, p, col };
    };
    for (let i = 0; i < Math.floor(NP); i++) {
      const x = X0 + i * P;
      E.sdrEyes.push(eye(x + 2, x + P - 2, 185, 'D' + i, '#263852'));
      E.ddrEyes.push(eye(x + 2, x + P / 2 - 2, 285, 'D' + (2 * i), '#D35D47'));
      E.ddrEyes.push(eye(x + P / 2 + 2, x + P - 2, 285, 'D' + (2 * i + 1), '#008ACF'));
      E.edges.push({ x, up: true, mk: S('text', { x, y: 50, 'text-anchor': 'middle', 'font-size': 20, fill: '#D35D47', 'font-weight': 700 }, svg, '↑') });
      E.edges.push({ x: x + P / 2, up: false, mk: S('text', { x: x + P / 2, y: 50, 'text-anchor': 'middle', 'font-size': 20, fill: '#008ACF', 'font-weight': 700 }, svg, '↓') });
      S('line', { x1: x, y1: 112, x2: x, y2: 320, stroke: '#D35D47', 'stroke-width': 1, 'stroke-dasharray': '3 4', opacity: .6 }, svg);
      S('line', { x1: x + P / 2, y1: 112, x2: x + P / 2, y2: 320, stroke: '#008ACF', 'stroke-width': 1, 'stroke-dasharray': '3 4', opacity: .6 }, svg);
    }
    E.cursor = S('line', { x1: X0, y1: 30, x2: X0, y2: 330, stroke: '#f2a93b', 'stroke-width': 3 }, svg);
    E.cnt = S('text', { x: 910, y: 340, 'text-anchor': 'end', 'font-size': 15, 'font-weight': 600, fill: '#263852' }, svg);
    edgeStats(); edgePaint();
  }
  function edgeStats() {
    const q = s => root.querySelector(s); if (!q('.fv')) return;
    q('.fv').textContent = st.f + ' ' + t('u.mhz');
    q('.r1').textContent = st.f + ' MT/s';
    q('.r2').textContent = 2 * st.f + ' MT/s';
  }
  function edgePaint() {
    if (!E.cursor) return;
    const x = X0 + st.ph;
    E.cursor.setAttribute('x1', x); E.cursor.setAttribute('x2', x);
    const passed = Math.floor(st.ph / (P / 2) + 1e-6); // edges passed
    E.edges.forEach((e, i) => e.mk.setAttribute('font-size', i === passed - 1 ? 30 : 20));
    E.sdrEyes.forEach((e, i) => e.p.setAttribute('fill', i * 2 < passed ? '#dfe6ef' : '#f9fafb'));
    E.sdrEyes.forEach((e, i) => e.p.setAttribute('stroke-width', i * 2 === passed - 1 || i * 2 === passed - 2 ? 4 : 2));
    E.ddrEyes.forEach((e, i) => e.p.setAttribute('fill', i < passed ? (i % 2 ? '#d4ecf8' : '#f8ddd6') : '#f9fafb'));
    E.cnt.textContent = t('d.counter', { s: st.sdr, d: st.ddr });
  }
  function edgeTick(dt) {
    const v = 0.06; // px per ms (one period ≈ 1.7 s at 1×)
    const before = Math.floor(st.ph / (P / 2) + 1e-6);
    st.ph += v * dt;
    if (st.ph >= Math.floor(NP) * P) { st.ph = 0; }
    const after = Math.floor(st.ph / (P / 2) + 1e-6);
    if (after > before) for (let e = before; e < after; e++) { st.ddr++; if (e % 2 === 0) st.sdr++; }
    if (after === 0 && before > 0) { st.ddr++; st.sdr++; }
    edgePaint();
  }

  /* ---------------- Prefetch ---------------- */
  const TC = 2600;  // on-screen ms per core clock tick at 1×
  function buildPref(body) {
    const el = H(`<div class="stack">
      <div class="card"><div class="btns gbtns"></div>
        <div class="ctl" style="margin-top:10px"><span data-i18n="d.core"></span> <input type="range" class="cr"> <b class="cv"></b></div>
        <div class="psvg" style="margin-top:6px"></div></div>
      <div class="grid2 even">
        <div class="card"><div class="stats pstats"></div><div class="muted fs-small" style="margin-top:8px" data-i18n="d.formula"></div></div>
        <div class="card narr pnote"></div>
      </div></div>`);
    body.appendChild(el);
    const gb = el.querySelector('.gbtns');
    gb.appendChild(playBtn());
    Object.keys(GENS).forEach(g => {
      const b = H(`<button class="btn small alt" data-g="${g}">${g}</button>`);
      b.onclick = () => { st.gen = g; st.core = GENS[g].def; prefSetup(); };
      gb.appendChild(b);
    });
    const cr = el.querySelector('.cr');
    cr.oninput = () => { st.core = +cr.value; prefStats(); };
    const svg = S('svg', { viewBox: '0 55 920 255' }); el.querySelector('.psvg').appendChild(svg); E.psvg = svg;
    prefSetup();
  }
  function prefSetup() {
    const g = GENS[st.gen], svg = E.psvg; if (!svg) return;
    root.querySelectorAll('.gbtns [data-g]').forEach(b => b.classList.toggle('sel', b.dataset.g === st.gen));
    const cr = root.querySelector('.cr'); cr.min = g.core[0]; cr.max = g.core[1]; cr.value = st.core;
    svg.innerHTML = '';
    // core
    E.coreBox = S('rect', { x: 20, y: 70, width: 190, height: 200, rx: 10, fill: '#eef2f7', stroke: '#263852', 'stroke-width': 2 }, svg);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) S('rect', { x: 38 + c * 20, y: 100 + r * 18, width: 15, height: 13, rx: 2, fill: (r + c) % 3 ? '#cfd8e3' : '#f2c0b4' }, svg);
    S('text', { x: 115, y: 92, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600, fill: '#263852', 'data-k': 'd.array' }, svg);
    E.coreClk = S('text', { x: 115, y: 295, 'text-anchor': 'middle', 'font-size': 14, fill: '#263852' }, svg);
    E.pulse = S('circle', { cx: 195, cy: 84, r: 8, fill: '#CEDB56', opacity: .2 }, svg);
    // prefetch buffer
    const n = g.n, bx = 260, bw = 340, sw = bw / n;
    S('text', { x: bx + bw / 2, y: 132, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600, fill: '#263852', 'data-k': 'd.buffer', 'data-n': n }, svg);
    E.slots = [];
    for (let i = 0; i < n; i++) E.slots.push(S('rect', { x: bx + i * sw + 1, y: 145, width: sw - 2, height: 50, rx: 3, fill: '#fff', stroke: '#9aa5b1' }, svg));
    S('line', { x1: 210, y1: 170, x2: bx, y2: 170, stroke: '#9aa5b1', 'stroke-width': 3 }, svg);
    S('text', { x: 235, y: 225, 'text-anchor': 'middle', 'font-size': 12, fill: '#5d6b7c' }, svg, n + ' bit');
    // I/O bus
    E.busX0 = 640; E.busX1 = 910;
    S('line', { x1: bx + bw, y1: 170, x2: E.busX1, y2: 170, stroke: '#263852', 'stroke-width': 3 }, svg);
    S('text', { x: 775, y: 132, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 600, fill: '#263852', 'data-k': 'd.bus' }, svg);
    E.ioClk = S('path', { stroke: '#008ACF', 'stroke-width': 2, fill: 'none' }, svg);
    S('text', { x: 640, y: 276, 'font-size': 13, fill: '#008ACF', 'data-k': 'd.ioclk' }, svg);
    S('rect', { x: E.busX0 - 30, y: 60, width: 0, height: 0 }, svg);
    E.bitLayer = S('g', null, svg);
    st.bits = []; st.buf = []; st.coreT = TC * .8; st.emitT = 0; st.io = 0;
    E.svgText = () => svg.querySelectorAll('[data-k]').forEach(e => e.textContent = t(e.dataset.k, { n: e.dataset.n }));
    E.svgText();
    prefStats();
  }
  function prefStats() {
    const g = GENS[st.gen];
    const q = s => root.querySelector(s); if (!q('.cv')) return;
    q('.cv').textContent = st.core + ' ' + t('u.mhz');
    const rate = st.core * g.n, io = st.core * g.n / 2, bw = rate * 8 / 1000;
    q('.pstats').innerHTML = `<div class="stat"><span class="v">${st.core} ${t('u.mhz')}</span><span class="l">${t('d.s.core')}</span></div>
      <div class="stat"><span class="v">${g.n}n</span><span class="l">${t('d.s.pref')}</span></div>
      <div class="stat"><span class="v">${fmtNum(io, 0)} ${t('u.mhz')}</span><span class="l">${t('d.s.io')}</span></div>
      <div class="stat"><span class="v" style="color:var(--red)">${fmtNum(rate, 0)} MT/s</span><span class="l">${t('d.s.rate')}</span></div>
      <div class="stat"><span class="v">${fmtNum(bw, 1)} ${t('u.gbs')}</span><span class="l">${t('d.s.bw')}</span></div>
      <div class="stat"><span class="v">${fmtNum(g.v)} ${t('u.v')}</span><span class="l">${t('d.s.v')}</span></div>`;
    q('.pnote').innerHTML = `<div class="step">${st.gen}</div>` + t('d.note.' + st.gen);
    E.coreClk.textContent = t('d.coreClk', { f: st.core });
  }
  function prefTick(dt) {
    const g = GENS[st.gen], n = g.n; if (!E.psvg) return;
    const sp = (E.busX1 - E.busX0 + 100) / TC * 1.0; // px/ms so that one core tick spans the visible bus
    const spacing = sp * TC / n;
    st.coreT += dt;
    if (st.coreT >= TC) {
      st.coreT -= TC;
      // new core tick: fetch n bits into prefetch buffer
      st.buf = Array.from({ length: n }, () => Math.random() < .5 ? 1 : 0);
      st.emitT = 0; st.emitted = 0;
      E.pulse.setAttribute('opacity', 1);
    }
    E.pulse.setAttribute('opacity', Math.max(.2, +E.pulse.getAttribute('opacity') - dt / 400));
    // emit bits serially at interval TC/n
    if (st.buf.length) {
      st.emitT += dt;
      while (st.buf.length && st.emitT >= (st.emitted) * TC / n) {
        const v = st.buf.shift(); st.emitted++;
        const r = S('rect', { x: 600, y: 160, width: Math.max(6, Math.min(26, spacing - 4)), height: 20, rx: 3, fill: v ? '#D35D47' : '#008ACF' }, E.bitLayer);
        st.bits.push({ x: 600, r });
      }
    }
    E.slots.forEach((s, i) => {
      const k = i - (n - st.buf.length);
      const full = i >= n - st.buf.length;
      s.setAttribute('fill', full ? (st.buf[k] ? '#f7c7bb' : '#bfe1f3') : '#fff');
    });
    st.bits.forEach(b => { b.x += sp * dt; b.r.setAttribute('x', b.x); });
    st.bits = st.bits.filter(b => { if (b.x > E.busX1) { b.r.remove(); return false; } return true; });
    // I/O clock waveform: one I/O clock period carries 2 bits (DDR)
    st.io = (st.io + sp * dt) % (2 * spacing);
    const per = 2 * spacing; let d = '';
    for (let x = E.busX0 - per + st.io; x < E.busX1; x += per) {
      const a = Math.max(x, E.busX0), b = Math.min(x + per / 2, E.busX1), c = Math.min(x + per, E.busX1);
      if (b > E.busX0) d += `M${a} 230 H${b} V250 `; else d += '';
      if (c > E.busX0 && b < E.busX1) d += `M${Math.max(b, E.busX0)} 250 H${c} V230 `;
    }
    E.ioClk.setAttribute('d', d);
  }

  /* ---------------- Generations ---------------- */
  function buildGens(body) {
    const el = H(`<div class="stack"><div class="card"><div class="btns gbtns"></div></div>
      <div class="grid2"><div class="card"><h3 data-i18n="d.chartTitle"></h3><div class="chart"></div></div>
      <div class="card narr gnote"></div></div>
      <div class="card"><h3 data-i18n="d.tableTitle"></h3><div class="gtable" style="overflow:auto"></div>
        <div class="muted fs-small" style="margin-top:6px" data-i18n="d.fixNote"></div></div></div>`);
    body.appendChild(el);
    const gb = el.querySelector('.gbtns');
    Object.keys(GENS).forEach(g => {
      const b = H(`<button class="btn small alt" data-g="${g}">${g}</button>`);
      b.onclick = () => { st.gen = g; st.core = GENS[g].def; gensPaint(false); };
      gb.appendChild(b);
    });
    gensPaint(true);
  }
  function gensPaint(anim) {
    root.querySelectorAll('.gbtns [data-g]').forEach(b => b.classList.toggle('sel', b.dataset.g === st.gen));
    const names = Object.keys(GENS);
    const fix = k => `<span class="fix" title="${t('d.fix.' + k)}">fix</span>`;
    const row = (lbl, f) => `<tr><th>${lbl}</th>${names.map(n => `<td class="${n === st.gen ? 'hl' : ''}">${f(GENS[n], n)}</td>`).join('')}</tr>`;
    root.querySelector('.gtable').innerHTML = `<table class="data"><tr><th></th>${names.map(n => `<th class="${n === st.gen ? 'hl' : ''}" style="cursor:pointer" data-g="${n}">${n}${n !== 'DDR1' ? fix('name') : ''}</th>`).join('')}</tr>
      ${row(t('d.r.v'), g => fmtNum(g.v) + ' ' + t('u.v'))}
      ${row(t('d.r.pref'), g => g.n + 'n')}
      ${row(t('d.r.core'), (g, n) => g.core[0] + ' – ' + g.core[1] + ' ' + t('u.mhz') + (n === 'DDR4' || n === 'DDR5' || n === 'DDR2' ? fix('core') : ''))}
      ${row(t('d.r.rate'), (g, n) => g.rates + (n === 'DDR2' ? fix('553') : ''))}
      ${row(t('d.r.bw'), g => fmtNum(parseInt(g.rates.split('–')[1]) * 8 / 1000, 1) + ' ' + t('u.gbs'))}
      ${row(t('d.r.banks'), (g, n) => g.banks + (n === 'DDR5' ? fix('banks') : ''))}
      ${row(t('d.r.dens'), g => g.dens)}
      ${row(t('d.r.year'), (g, n) => g.year + (n === 'DDR5' ? fix('year') : ''))}
      ${row(t('d.r.feat'), (g, n) => t('d.feat.' + n))}</table>`;
    root.querySelectorAll('.gtable th[data-g]').forEach(th => th.onclick = () => { st.gen = th.dataset.g; gensPaint(false); });
    root.querySelector('.gnote').innerHTML = `<div class="step">${st.gen}</div>` + t('d.note.' + st.gen);
    // chart: max data rate bars + voltage
    const box = root.querySelector('.chart'); box.innerHTML = '';
    const svg = S('svg', { viewBox: '0 0 640 300' }); box.appendChild(svg);
    const max = 6400, H0 = 240, Hh = 200;
    [0, 1600, 3200, 4800, 6400].forEach(v => {
      const y = H0 - v / max * Hh;
      S('line', { x1: 60, y1: y, x2: 630, y2: y, stroke: '#e3e8ee' }, svg);
      S('text', { x: 54, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#5d6b7c' }, svg, v);
    });
    S('text', { x: 10, y: 20, 'font-size': 12, fill: '#5d6b7c' }, svg, 'MT/s');
    names.forEach((n, i) => {
      const g = GENS[n], mx = parseInt(g.rates.split('–')[1]), mn = parseInt(g.rates);
      const x = 85 + i * 110, w = 70, on = n === st.gen;
      const bar = S('rect', { x, y: H0, width: w, height: 0, rx: 4, fill: on ? '#D35D47' : '#39C2D7', style: 'cursor:pointer' }, svg);
      const lo = S('rect', { x, y: H0, width: w, height: 0, fill: '#000', opacity: .12 }, svg);
      S('text', { x: x + w / 2, y: H0 + 18, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#263852' }, svg, n);
      S('text', { x: x + w / 2, y: H0 + 36, 'text-anchor': 'middle', 'font-size': 12, fill: '#5d6b7c' }, svg, fmtNum(g.v) + ' ' + t('u.v') + ' · ' + g.n + 'n');
      const lab = S('text', { x: x + w / 2, y: H0 - mx / max * Hh - 6, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: '#263852', opacity: 0 }, svg, mn + '–' + mx);
      bar.onclick = () => { st.gen = n; gensPaint(false); };
      const h = mx / max * Hh, hl = mn / max * Hh;
      const set = k => { bar.setAttribute('y', H0 - h * k); bar.setAttribute('height', h * k); lo.setAttribute('y', H0 - hl * k); lo.setAttribute('height', hl * k); lab.setAttribute('opacity', k); };
      if (anim) { set(0); const t0 = performance.now() + i * 150; const f = now => { const k = clamp((now - t0) / 700, 0, 1); set(ease(k)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
      else set(1);
    });
    S('text', { x: 630, y: 292, 'text-anchor': 'end', 'font-size': 11, fill: '#5d6b7c', 'data-k': 'd.chartNote' }, svg, t('d.chartNote'));
  }

  function tick(dt) {
    if (st.tab === 'edges') edgeTick(dt);
    else if (st.tab === 'pref') prefTick(dt);
  }
  function onLang() {
    if (E.updPlay) E.updPlay();
    if (st.tab === 'edges') { edgeStats(); edgePaint(); }
    if (st.tab === 'pref') { E.svgText(); prefStats(); }
    if (st.tab === 'gens') gensPaint(false);
    if (st.tab === 'quiz') renderQuiz(root.querySelector('.tabbody'), 'ddr');
  }
  function onKey(k) { if (k === ' ') { st.playing = !st.playing; if (E.updPlay) E.updPlay(); return true; } return false; }
  return { mount, unmount, onLang, onKey };
})();
