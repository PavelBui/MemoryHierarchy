/* ===== Model 2: DRAM 1T1C cell (write / destructive read / restore / leakage / refresh) + SRAM vs DRAM ===== */
App.modules.cell = (() => {
  const SIM_PER_MS = 0.01;      // 1 s on screen (speed 1x) = 10 ms of simulated time
  const REFRESH_MS = 64;        // standard DRAM refresh window
  const LEAK = { slow: 260, normal: 144, fast: 60 }; // time constant tau, simulated ms
  let st, runner, narr, root, raf = 0, last = 0;
  let E = {}; // svg element refs

  function fresh() {
    return { tab: 'dram', charge: 1, bitV: .5, wl: false, drv: false, intended: 1, lost: false, out: null,
      sim: 0, lastRef: 0, auto: true, leak: 'normal', flow: 0,
      s: { power: true, q: 1, d: 1, dIntended: 1, dLost: false, dRef: true, sim: 0, lastRef: 0, garbage: false } };
  }
  function mount(view) {
    st = st || fresh();
    runner = new Runner();
    root = H(`<div class="fade-in"><div class="title-row"><h1 data-i18n="nav.cell"></h1><span class="tag" data-i18n="c.tag"></span></div></div>`);
    root.appendChild(makeSubtabs(
      [{ id: 'dram', key: 'c.tab.dram' }, { id: 'sram', key: 'c.tab.sram' }, { id: 'quiz', key: 'ui.quiz' }],
      st.tab, id => { st.tab = id; showTab(); },
      [{ key: 'ui.slidefig', img: 'dram_cell', cap: 'c.figcap' }]));
    root.appendChild(H(`<div class="tabbody"></div>`));
    view.appendChild(root);
    showTab();
    last = performance.now();
    const loop = now => { const dt = Math.min(100, now - last); last = now; tick(dt); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
  }
  function unmount() { runner.cancel(); cancelAnimationFrame(raf); }
  function showTab() {
    runner.cancel(); runner.onChange = null;
    const body = root.querySelector('.tabbody');
    body.innerHTML = ''; E = {};
    if (st.tab === 'dram') buildDram(body);
    else if (st.tab === 'sram') buildSram(body);
    else renderQuiz(body, 'cell');
    applyI18n(body);
  }

  /* ---------------- DRAM cell ---------------- */
  function buildDram(body) {
    const el = H(`<div class="grid2">
      <div class="card"><div class="svgwrap"></div>
        <div class="legend"><span><i style="background:#D35D47"></i>${'<span data-i18n="c.lg.one"></span>'}</span>
        <span><i style="background:#9aa5b1"></i><span data-i18n="c.lg.half"></span></span>
        <span><i style="background:#008ACF"></i><span data-i18n="c.lg.zero"></span></span>
        <span><i style="background:#CEDB56"></i><span data-i18n="c.lg.wl"></span></span></div></div>
      <div class="stack">
        <div class="card">
          <div class="btns">
            <button class="btn red w1">✎ <span data-i18n="c.write1"></span></button>
            <button class="btn blue w0">✎ <span data-i18n="c.write0"></span></button>
            <button class="btn cyan rd">👁 <span data-i18n="c.read"></span></button>
            <button class="btn lime rf">⟳ <span data-i18n="c.refresh"></span></button>
          </div>
          <div style="margin-top:10px" class="stepslot"></div>
          <div class="narr" style="margin-top:10px"></div>
        </div>
        <div class="card">
          <div class="ctl"><label class="switch"><input type="checkbox" class="auto"> <span data-i18n="c.autoref"></span></label></div>
          <div class="ctl" style="margin-top:6px"><span data-i18n="c.leak"></span>
            <div class="seg leakseg" style="background:#eef2f7">${['slow', 'normal', 'fast'].map(k => `<button data-k="${k}" style="color:var(--navy)"><span data-i18n="c.leak.${k}"></span></button>`).join('')}</div></div>
          <div style="margin-top:10px"><div class="fs-small muted"><span data-i18n="c.sinceRef"></span>: <b class="since"></b></div>
            <div style="height:12px;background:#eef2f7;border-radius:6px;overflow:hidden;margin-top:4px;position:relative">
              <div class="refbar" style="height:100%;width:0;background:var(--lime)"></div>
              <div class="retmark" style="position:absolute;top:0;bottom:0;width:3px;background:var(--red)"></div></div>
            <div class="fs-small muted" style="margin-top:4px"><span data-i18n="c.retention"></span>: <b class="ret"></b> · <span data-i18n="c.timescale"></span></div>
          </div>
          <div class="stats" style="margin-top:10px">
            <div class="stat"><span class="v sWritten"></span><span class="l" data-i18n="c.st.written"></span></div>
            <div class="stat"><span class="v sCharge"></span><span class="l" data-i18n="c.st.charge"></span></div>
            <div class="stat"><span class="v sNow"></span><span class="l" data-i18n="c.st.now"></span></div>
            <div class="stat"><span class="v sSim"></span><span class="l" data-i18n="c.st.sim"></span></div>
          </div>
        </div>
      </div></div>`);
    body.appendChild(el);
    el.querySelector('.stepslot').appendChild(makeStepbar(runner));
    narr = new Narr(el.querySelector('.narr'));
    narr.set('c.idle');
    el.querySelector('.w1').onclick = () => runner.run(() => write(1));
    el.querySelector('.w0').onclick = () => runner.run(() => write(0));
    el.querySelector('.rd').onclick = () => runner.run(() => read(false, false));
    el.querySelector('.rf').onclick = () => runner.run(() => read(true, false));
    const au = el.querySelector('.auto'); au.checked = st.auto;
    au.onchange = () => { st.auto = au.checked; st.lastRef = st.sim; narr.set(st.auto ? 'c.autoOn' : 'c.autoOff', null, st.auto ? 'ok' : 'warn'); };
    el.querySelectorAll('.leakseg button').forEach(b => b.onclick = () => { st.leak = b.dataset.k; markLeak(); });
    markLeak();
    drawCell(el.querySelector('.svgwrap'));
    paint();
  }
  function markLeak() { root.querySelectorAll('.leakseg button').forEach(b => b.classList.toggle('on', b.dataset.k === st.leak)); }
  const retention = () => LEAK[st.leak] * Math.LN2;

  function drawCell(wrap) {
    const svg = S('svg', { viewBox: '0 0 600 540' }); wrap.appendChild(svg); E.svg = svg;
    const defs = S('defs', null, svg);
    const f = S('filter', { id: 'glow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    S('feGaussianBlur', { stdDeviation: 3, result: 'b' }, f);
    const m = S('feMerge', null, f); S('feMergeNode', { in: 'b' }, m); S('feMergeNode', { in: 'SourceGraphic' }, m);
    // wordline
    E.wl = S('line', { x1: 40, y1: 110, x2: 540, y2: 110, 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
    S('text', { x: 40, y: 96, 'font-size': 18, fill: '#222' }, svg, 'wordline');
    E.wlState = S('text', { x: 540, y: 96, 'font-size': 14, 'text-anchor': 'end', 'font-weight': 700 }, svg);
    // bitline
    E.bl = S('line', { x1: 420, y1: 40, x2: 420, y2: 405, 'stroke-width': 5, 'stroke-linecap': 'round' }, svg);
    S('text', { x: 420, y: 30, 'font-size': 18, 'text-anchor': 'middle', fill: '#222' }, svg, 'bitline');
    E.blV = S('text', { x: 432, y: 330, 'font-size': 14, 'font-weight': 700 }, svg);
    // transistor
    S('line', { x1: 250, y1: 110, x2: 250, y2: 133, stroke: '#222', 'stroke-width': 3 }, svg);
    E.gate = S('line', { x1: 212, y1: 135, x2: 288, y2: 135, stroke: '#222', 'stroke-width': 4 }, svg);
    E.chan = S('line', { x1: 207, y1: 147, x2: 293, y2: 147, stroke: '#222', 'stroke-width': 4 }, svg);
    const wire = 'M215 147 V165 H150 V250';
    E.wcap = S('path', { d: wire, fill: 'none', 'stroke-width': 3.5 }, svg);
    E.wbl = S('path', { d: 'M285 147 V165 H420', fill: 'none', 'stroke-width': 3.5 }, svg);
    S('text', { x: 250, y: 196, 'text-anchor': 'middle', 'font-size': 13, fill: '#5d6b7c', 'data-k': 'c.transistor' }, svg);
    E.tstate = S('text', { x: 250, y: 214, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700 }, svg);
    // flow particles
    E.flowA = S('path', { d: 'M150 250 V165 H215 V147 H285 V165 H420', fill: 'none', stroke: '#f2a93b', 'stroke-width': 5, class: 'flowdash', style: 'display:none' }, svg);
    E.flowB = S('path', { d: 'M420 165 H285 V147 H215 V165 H150 V250', fill: 'none', stroke: '#f2a93b', 'stroke-width': 5, class: 'flowdash', style: 'display:none' }, svg);
    // capacitor
    E.capTop = S('line', { x1: 105, y1: 250, x2: 195, y2: 250, stroke: '#222', 'stroke-width': 5 }, svg);
    S('line', { x1: 105, y1: 268, x2: 195, y2: 268, stroke: '#222', 'stroke-width': 5 }, svg);
    S('path', { d: 'M150 268 V330 M125 330 H175 M135 338 H165 M143 346 H157', stroke: '#222', 'stroke-width': 3, fill: 'none' }, svg);
    E.plus = []; E.minus = [];
    for (let i = 0; i < 8; i++) {
      E.plus.push(S('text', { x: 110 + i * 11, y: 243, 'font-size': 16, fill: '#D35D47', 'font-weight': 700 }, svg, '+'));
      E.minus.push(S('text', { x: 111 + i * 11, y: 287, 'font-size': 18, fill: '#008ACF', 'font-weight': 700 }, svg, '–'));
    }
    S('text', { x: 150, y: 372, 'text-anchor': 'middle', 'font-size': 13, fill: '#5d6b7c', 'data-k': 'c.capacitor' }, svg);
    E.bitLabel = S('text', { x: 205, y: 264, 'font-size': 17, 'font-weight': 700 }, svg);
    // charge gauge
    S('rect', { x: 30, y: 190, width: 36, height: 160, rx: 5, fill: '#eef2f7', stroke: '#9aa5b1' }, svg);
    E.gauge = S('rect', { x: 32, y: 192, width: 32, height: 0, rx: 3 }, svg);
    S('line', { x1: 24, y1: 270, x2: 72, y2: 270, stroke: '#263852', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
    S('text', { x: 48, y: 182, 'text-anchor': 'middle', 'font-size': 12, fill: '#5d6b7c', 'data-k': 'c.gauge' }, svg);
    S('text', { x: 76, y: 274, 'font-size': 11, fill: '#263852' }, svg, '½Vdd');
    E.gaugeTxt = S('text', { x: 48, y: 368, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#263852' }, svg);
    // write driver
    E.drv = S('rect', { x: 460, y: 220, width: 118, height: 50, rx: 8, fill: '#fff', stroke: '#9aa5b1', 'stroke-width': 2 }, svg);
    S('text', { x: 519, y: 250, 'text-anchor': 'middle', 'font-size': 14, 'data-k': 'c.driver' }, svg);
    E.drvLine = S('line', { x1: 420, y1: 245, x2: 460, y2: 245, stroke: '#9aa5b1', 'stroke-width': 3 }, svg);
    // sense amplifier
    E.sa = S('rect', { x: 340, y: 405, width: 200, height: 56, rx: 8, fill: '#fff', stroke: '#263852', 'stroke-width': 2 }, svg);
    S('polygon', { points: '355,418 355,448 380,433', fill: '#263852' }, svg);
    S('text', { x: 460, y: 430, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, 'data-k': 'c.sa' }, svg);
    S('text', { x: 460, y: 450, 'text-anchor': 'middle', 'font-size': 12, fill: '#5d6b7c' }, svg, 'Vref = ½Vdd');
    S('line', { x1: 440, y1: 461, x2: 440, y2: 482, stroke: '#263852', 'stroke-width': 3 }, svg);
    E.out = S('rect', { x: 360, y: 482, width: 160, height: 44, rx: 8, fill: '#f1f4f8', stroke: '#263852' }, svg);
    E.outTxt = S('text', { x: 440, y: 511, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700 }, svg);
    E.lost = S('g', { style: 'display:none' }, svg);
    S('rect', { x: 90, y: 395, width: 200, height: 44, rx: 8, fill: '#D35D47' }, E.lost);
    S('text', { x: 190, y: 423, 'text-anchor': 'middle', 'font-size': 17, 'font-weight': 700, fill: '#fff', class: 'blink', 'data-k': 'c.lostBadge' }, E.lost);
    cellText();
  }
  function cellText() { if (E.svg) E.svg.querySelectorAll('[data-k]').forEach(e => e.textContent = t(e.dataset.k)); }

  function paint() {
    if (!E.svg) return;
    const c = st.charge;
    E.wl.setAttribute('stroke', st.wl ? '#CEDB56' : '#555');
    E.wl.setAttribute('filter', st.wl ? 'url(#glow)' : '');
    E.wlState.textContent = st.wl ? 'HIGH' : 'LOW';
    E.wlState.setAttribute('fill', st.wl ? '#8a9a12' : '#5d6b7c');
    E.gate.setAttribute('stroke', st.wl ? '#a5b521' : '#222');
    E.chan.setAttribute('stroke', st.wl ? '#f2a93b' : '#222');
    E.tstate.textContent = t(st.wl ? 'c.on' : 'c.off');
    E.tstate.setAttribute('fill', st.wl ? '#d4870f' : '#5d6b7c');
    E.bl.setAttribute('stroke', vColor(st.bitV));
    E.wbl.setAttribute('stroke', vColor(st.wl ? st.bitV : .5));
    E.wcap.setAttribute('stroke', vColor(c));
    E.capTop.setAttribute('stroke', vColor(c));
    E.blV.textContent = fmtNum(st.bitV, 2) + ' Vdd';
    E.blV.setAttribute('fill', vColor(st.bitV));
    const n = Math.round(c * 8);
    E.plus.forEach((p, i) => p.style.opacity = i < n ? 1 : .07);
    E.minus.forEach((p, i) => p.style.opacity = i < n ? 1 : .07);
    const h = 156 * c;
    E.gauge.setAttribute('y', 192 + 156 - h); E.gauge.setAttribute('height', h);
    E.gauge.setAttribute('fill', vColor(c));
    E.gaugeTxt.textContent = Math.round(c * 100) + '%';
    const now = c >= .5 ? 1 : 0;
    E.bitLabel.textContent = `'${now}' ${t('c.bitStored')}`;
    E.bitLabel.setAttribute('fill', now ? '#D35D47' : '#008ACF');
    E.drv.setAttribute('stroke', st.drv ? '#f2a93b' : '#9aa5b1');
    E.drv.setAttribute('fill', st.drv ? '#fff4e0' : '#fff');
    E.drvLine.setAttribute('stroke', st.drv ? vColor(st.bitV) : '#9aa5b1');
    E.outTxt.textContent = st.out === null ? t('c.dataOut') + ': —' : t('c.dataOut') + ': ' + st.out;
    E.outTxt.setAttribute('fill', st.out === null ? '#5d6b7c' : (st.out ? '#D35D47' : '#008ACF'));
    E.flowA.style.display = st.flow > 0 ? '' : 'none';
    E.flowB.style.display = st.flow < 0 ? '' : 'none';
    E.lost.style.display = st.lost ? '' : 'none';
    // side panel
    const q = s => root.querySelector(s);
    if (!q('.sCharge')) return;
    q('.sWritten').textContent = st.intended;
    q('.sCharge').textContent = Math.round(c * 100) + '%';
    q('.sNow').textContent = now;
    q('.sNow').style.color = (st.intended !== now) ? 'var(--red)' : 'var(--green)';
    q('.sSim').textContent = fmtNum(st.sim, 0) + ' ' + t('u.ms');
    const since = st.sim - st.lastRef, scale = 160;
    q('.since').textContent = fmtNum(since, 0) + ' ' + t('u.ms') + (st.auto ? ' / ' + REFRESH_MS + ' ' + t('u.ms') : '');
    q('.refbar').style.width = clamp(since / scale * 100, 0, 100) + '%';
    q('.refbar').style.background = since > retention() ? 'var(--red)' : 'var(--lime)';
    q('.retmark').style.left = clamp(retention() / scale * 100, 0, 100) + '%';
    q('.ret').textContent = '≈ ' + fmtNum(retention(), 0) + ' ' + t('u.ms');
  }

  async function seqWl(on, ms) { st.wl = on; paint(); await runner.wait(ms); }
  async function tweenVals(ms, to, flowDir) {
    const from = { charge: st.charge, bitV: st.bitV };
    st.flow = flowDir || 0;
    await runner.tween(ms, k => { for (const key in to) st[key] = lerp(from[key], to[key], k); paint(); });
    st.flow = 0; paint();
  }
  const S_ = (auto) => auto ? Promise.resolve() : runner.step();

  async function write(v) {
    st.out = null;
    narr.set('c.w1', { v }, '', 'c.step.drive'); st.drv = true;
    await tweenVals(500, { bitV: v }); await S_();
    narr.set('c.w2', null, '', 'c.step.wlon');
    await seqWl(true, 500); await S_();
    narr.set(v ? 'c.w3a' : 'c.w3b', null, '', 'c.step.charge');
    await tweenVals(1100, { charge: v }, v > st.charge ? -1 : 1); await S_();
    narr.set('c.w4', null, '', 'c.step.wloff');
    await seqWl(false, 300); st.drv = false;
    await tweenVals(400, { bitV: .5 });
    st.intended = v; st.lost = false; st.lastRef = st.sim; paint();
    narr.set('c.wDone', { v }, 'ok');
  }

  async function read(isRefresh, auto) {
    const f = auto ? .45 : 1;
    st.drv = false;
    if (!isRefresh) st.out = null;
    const keys = isRefresh ? 'c.f' : 'c.r';
    narr.set(keys + '1', null, '', 'c.step.pre');
    await tweenVals(450 * f, { bitV: .5 }); await S_(auto);
    narr.set('c.r2', null, '', 'c.step.wlon');
    await seqWl(true, 400 * f); await S_(auto);
    const shared = .5 + (st.charge - .5) * .18;
    narr.set('c.r3', { pct: () => Math.round(st.charge * 100) }, '', 'c.step.share');
    await tweenVals(1000 * f, { bitV: shared, charge: shared }, st.charge > .5 ? 1 : -1); await S_(auto);
    const bit = shared > .5 ? 1 : 0;
    narr.set('c.r4', { bit, d: () => (shared >= .5 ? '+' : '') + fmtNum((shared - .5) * 100, 1) }, '', 'c.step.sense');
    await tweenVals(650 * f, { bitV: bit });
    if (!isRefresh) st.out = bit;
    paint(); await S_(auto);
    narr.set('c.r5', { bit }, '', 'c.step.restore');
    await tweenVals(800 * f, { charge: bit }, bit ? -1 : 1); await S_(auto);
    narr.set('c.r6', null, '', 'c.step.wloff');
    await seqWl(false, 300 * f);
    await tweenVals(400 * f, { bitV: .5 });
    st.lastRef = st.sim;
    if (st.intended === 1 && bit === 0) { st.lost = true; narr.set('c.rLost', null, 'warn'); }
    else if (isRefresh) narr.set(auto ? 'c.fAutoDone' : 'c.fDone', { bit }, 'ok');
    else narr.set('c.rDone', { bit }, 'ok');
    paint();
  }

  /* continuous simulation: leakage + auto refresh */
  function tick(dt) {
    if (st.tab === 'dram' && E.svg) {
      if (!runner.busy && !runner.paused) {
        const sdt = dt * App.speed * SIM_PER_MS;
        st.sim += sdt;
        st.charge *= Math.exp(-sdt / LEAK[st.leak]);
        if (st.intended === 1 && st.charge < .5 && !st.lost) { st.lost = true; narr.set('c.lostMsg', null, 'warn'); }
        if (st.auto && st.sim - st.lastRef >= REFRESH_MS) runner.run(() => read(true, true));
        paint();
      }
    } else if (st.tab === 'sram' && E.ssvg) sramTick(dt);
  }

  /* ---------------- SRAM vs DRAM ---------------- */
  function buildSram(body) {
    const s = st.s;
    const el = H(`<div class="stack">
      <div class="card"><div class="btns">
        <button class="btn power"></button>
        <label class="switch"><input type="checkbox" class="dref"> <span data-i18n="c.s.dref"></span></label>
        <span style="flex:1"></span>
        <button class="btn small red sw1"><span data-i18n="c.s.write1"></span></button>
        <button class="btn small blue sw0"><span data-i18n="c.s.write0"></span></button>
        <span class="muted fs-small"><span data-i18n="c.st.sim"></span>: <b class="ssim"></b></span></div>
        <div class="narr" style="margin-top:10px"></div></div>
      <div class="grid2 even">
        <div class="card"><h3>SRAM <span class="muted" style="font-weight:400" data-i18n="c.s.sramSub"></span></h3><div class="sram"></div></div>
        <div class="card"><h3>DRAM <span class="muted" style="font-weight:400" data-i18n="c.s.dramSub"></span></h3><div class="dram"></div></div>
      </div>
      <div class="grid2 even">
        <div class="card"><h3 data-i18n="c.s.areaTitle"></h3><div class="area"></div><div class="muted fs-small" data-i18n="c.s.areaNote"></div></div>
        <div class="card"><h3 data-i18n="c.s.tableTitle"></h3><div class="cmp"></div></div>
      </div></div>`);
    body.appendChild(el);
    narr = new Narr(el.querySelector('.narr'));
    narr.set('c.s.idle');
    const pw = el.querySelector('.power');
    const updPw = () => { pw.innerHTML = '⏻ ' + t(s.power ? 'c.s.powerOff' : 'c.s.powerOn'); pw.className = 'btn power ' + (s.power ? 'red' : 'lime'); };
    E.updPw = updPw;
    pw.onclick = () => {
      s.power = !s.power;
      if (s.power) { s.garbage = true; s.q = Math.random() < .5 ? 1 : 0; narr.set('c.s.pwOn', null, 'warn'); }
      else narr.set('c.s.pwOff', null, 'warn');
      updPw(); sPaint();
    };
    updPw();
    const dr = el.querySelector('.dref'); dr.checked = s.dRef;
    dr.onchange = () => { s.dRef = dr.checked; s.lastRef = s.sim; narr.set(s.dRef ? 'c.s.refOn' : 'c.s.refOff', null, s.dRef ? 'ok' : 'warn'); };
    const wr = v => { if (!s.power) { narr.set('c.s.noPower', null, 'warn'); return; } s.q = v; s.garbage = false; s.d = v; s.dIntended = v; s.dLost = false; s.lastRef = s.sim; narr.set('c.s.written', { v }, 'ok'); sPaint(); };
    el.querySelector('.sw1').onclick = () => wr(1);
    el.querySelector('.sw0').onclick = () => wr(0);
    drawSram(el.querySelector('.sram'));
    drawMiniDram(el.querySelector('.dram'));
    drawArea(el.querySelector('.area'));
    el.querySelector('.cmp').innerHTML = cmpTable();
    sPaint();
  }
  function cmpTable() {
    const rows = ['elem', 'tr', 'refresh', 'speed', 'density', 'cost', 'power', 'use', 'volatile'];
    return `<table class="data"><tr><th>${t('c.t.param')}</th><th>SRAM</th><th>DRAM</th></tr>` +
      rows.map(r => `<tr><td>${t('c.t.' + r)}</td><td>${t('c.t.' + r + '.s')}</td><td>${t('c.t.' + r + '.d')}</td></tr>`).join('') + '</table>';
  }
  function drawSram(wrap) {
    const svg = S('svg', { viewBox: '0 0 460 290' }); wrap.appendChild(svg); E.ssvg = svg;
    const defs = S('defs', null, svg);
    const f = S('filter', { id: 'glow2', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    S('feGaussianBlur', { stdDeviation: 3, result: 'b' }, f);
    const m = S('feMerge', null, f); S('feMergeNode', { in: 'b' }, m); S('feMergeNode', { in: 'SourceGraphic' }, m);
    // supply rail
    E.vdd = S('line', { x1: 120, y1: 50, x2: 340, y2: 50, 'stroke-width': 4 }, svg);
    E.vddT = S('text', { x: 230, y: 40, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700 }, svg);
    S('line', { x1: 40, y1: 20, x2: 40, y2: 280, stroke: '#263852', 'stroke-width': 4 }, svg);
    S('line', { x1: 420, y1: 20, x2: 420, y2: 280, stroke: '#263852', 'stroke-width': 4 }, svg);
    S('text', { x: 40, y: 15, 'text-anchor': 'middle', 'font-size': 14 }, svg, 'BL');
    S('text', { x: 420, y: 15, 'text-anchor': 'middle', 'font-size': 14 }, svg, 'BL̄');
    S('line', { x1: 20, y1: 255, x2: 440, y2: 255, stroke: '#888', 'stroke-width': 3 }, svg);
    S('text', { x: 230, y: 275, 'text-anchor': 'middle', 'font-size': 13, fill: '#555' }, svg, 'wordline');
    // loop path & inverters
    E.loop = S('path', { d: 'M150 110 H310 V200 H150 Z', fill: 'none', stroke: '#f2a93b', 'stroke-width': 4, class: 'flowdash' }, svg);
    S('path', { d: 'M150 110 H310 V200 H150 Z', fill: 'none', stroke: '#263852', 'stroke-width': 2.5, opacity: .35 }, svg);
    S('polygon', { points: '205,88 205,132 255,110', fill: '#fff', stroke: '#263852', 'stroke-width': 3 }, svg);
    S('circle', { cx: 261, cy: 110, r: 6, fill: '#fff', stroke: '#263852', 'stroke-width': 3 }, svg);
    S('polygon', { points: '255,178 255,222 205,200', fill: '#fff', stroke: '#263852', 'stroke-width': 3 }, svg);
    S('circle', { cx: 199, cy: 200, r: 6, fill: '#fff', stroke: '#263852', 'stroke-width': 3 }, svg);
    S('text', { x: 225, y: 150, 'text-anchor': 'middle', 'font-size': 11, fill: '#5d6b7c', 'data-k': 'c.s.inv' }, svg);
    S('text', { x: 225, y: 166, 'text-anchor': 'middle', 'font-size': 11, fill: '#5d6b7c' }, svg, '(4 T)');
    // supply drops to inverters
    S('line', { x1: 225, y1: 50, x2: 225, y2: 92, stroke: '#9aa5b1', 'stroke-width': 2, 'stroke-dasharray': '3 3' }, svg);
    // access transistors
    [[40, 150, 155], [310, 420, 155]].forEach(([a, b, y]) => {
      const x = a === 40 ? 80 : 350;
      S('line', { x1: a, y1: y, x2: b, y2: y, stroke: '#263852', 'stroke-width': 2.5 }, svg);
      S('rect', { x, y: y - 14, width: 30, height: 28, rx: 4, fill: '#fff', stroke: '#263852', 'stroke-width': 2.5 }, svg);
      S('line', { x1: x + 15, y1: y + 14, x2: x + 15, y2: 255, stroke: '#888', 'stroke-width': 2 }, svg);
    });
    // nodes
    E.qC = S('circle', { cx: 150, cy: 155, r: 22, stroke: '#fff', 'stroke-width': 3 }, svg);
    E.qT = S('text', { x: 150, y: 162, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff' }, svg);
    E.nqC = S('circle', { cx: 310, cy: 155, r: 22, stroke: '#fff', 'stroke-width': 3 }, svg);
    E.nqT = S('text', { x: 310, y: 162, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, fill: '#fff' }, svg);
    S('text', { x: 124, y: 128, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700 }, svg, 'Q');
    S('text', { x: 336, y: 128, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 700 }, svg, 'Q̄');
    E.sNote = S('text', { x: 230, y: 240, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600 }, svg);
  }
  function drawMiniDram(wrap) {
    const svg = S('svg', { viewBox: '0 0 460 290' }); wrap.appendChild(svg); E.dsvg = svg;
    S('line', { x1: 20, y1: 60, x2: 440, y2: 60, stroke: '#888', 'stroke-width': 3 }, svg);
    S('text', { x: 20, y: 50, 'font-size': 13, fill: '#555' }, svg, 'wordline');
    S('line', { x1: 360, y1: 20, x2: 360, y2: 280, stroke: '#263852', 'stroke-width': 4 }, svg);
    S('text', { x: 360, y: 15, 'text-anchor': 'middle', 'font-size': 14 }, svg, 'bitline');
    S('path', { d: 'M220 60 V80 M195 82 H245 M190 92 H250 M195 92 V105 H150 V160 M245 92 V105 H360', stroke: '#263852', 'stroke-width': 3, fill: 'none' }, svg);
    S('line', { x1: 110, y1: 160, x2: 190, y2: 160, stroke: '#263852', 'stroke-width': 5 }, svg);
    S('line', { x1: 110, y1: 176, x2: 190, y2: 176, stroke: '#263852', 'stroke-width': 5 }, svg);
    S('path', { d: 'M150 176 V225 M128 225 H172 M137 233 H163 M145 241 H155', stroke: '#263852', 'stroke-width': 3, fill: 'none' }, svg);
    S('rect', { x: 40, y: 110, width: 30, height: 130, rx: 4, fill: '#eef2f7', stroke: '#9aa5b1' }, svg);
    E.dG = S('rect', { x: 42, y: 112, width: 26, height: 0, rx: 3 }, svg);
    S('line', { x1: 34, y1: 175, x2: 76, y2: 175, stroke: '#263852', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
    E.dT = S('text', { x: 225, y: 172, 'font-size': 20, 'font-weight': 700 }, svg);
    E.dPct = S('text', { x: 55, y: 258, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700 }, svg);
    E.dNote = S('text', { x: 230, y: 272, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600 }, svg);
    E.dFlash = S('circle', { cx: 150, cy: 168, r: 40, fill: '#CEDB56', opacity: 0 }, svg);
  }
  function drawArea(wrap) {
    const svg = S('svg', { viewBox: '0 0 460 170' }); wrap.appendChild(svg); E.asvg = svg;
    const box = (x, label, n, cols, size, color) => {
      S('rect', { x, y: 25, width: 200, height: 120, rx: 6, fill: '#f7f9fb', stroke: '#9aa5b1', 'stroke-dasharray': '5 4' }, svg);
      S('text', { x: x + 100, y: 17, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700 }, svg, label);
      for (let i = 0; i < n; i++) {
        const r = S('rect', { x: x + 5 + (i % cols) * size, y: 30 + Math.floor(i / cols) * size, width: size - 3, height: size - 3, rx: 2, fill: color, opacity: 0 }, svg);
        r.style.transition = 'opacity .3s'; setTimeout(() => r.style.opacity = .85, 40 * i);
      }
    };
    box(10, 'SRAM ≈ 8 bit', 8, 4, 48, '#39C2D7');
    box(250, 'DRAM ≈ 72 bit', 72, 12, 16, '#D35D47');
    S('text', { x: 230, y: 165, 'text-anchor': 'middle', 'font-size': 12, fill: '#5d6b7c', 'data-k': 'c.s.sameArea' }, svg);
    E.asvg.querySelectorAll('[data-k]').forEach(e => e.textContent = t(e.dataset.k));
  }
  function sramTick(dt) {
    const s = st.s;
    const sdt = dt * App.speed * SIM_PER_MS;
    s.sim += sdt;
    const tau = s.power ? LEAK.normal : 3;
    s.d *= Math.exp(-sdt / tau);
    if (s.power && s.dRef && s.sim - s.lastRef >= REFRESH_MS) {
      s.lastRef = s.sim;
      s.d = s.d >= .5 ? 1 : 0;
      E.dFlash.style.transition = 'none'; E.dFlash.setAttribute('opacity', .8);
      requestAnimationFrame(() => { E.dFlash.style.transition = 'opacity .6s'; E.dFlash.setAttribute('opacity', 0); });
    }
    if (s.dIntended === 1 && s.d < .5 && !s.dLost) { s.dLost = true; narr.set(s.power ? 'c.s.dLost' : 'c.s.dLostPw', null, 'warn'); }
    sPaint();
  }
  function sPaint() {
    const s = st.s; if (!E.ssvg) return;
    const on = s.power;
    E.vdd.setAttribute('stroke', on ? '#D35D47' : '#bbb');
    E.vddT.textContent = on ? 'Vdd ⚡' : 'Vdd = 0';
    E.vddT.setAttribute('fill', on ? '#D35D47' : '#999');
    E.loop.style.display = on ? '' : 'none';
    const qv = on ? s.q : null;
    E.qC.setAttribute('fill', qv === null ? '#bbb' : qv ? '#D35D47' : '#008ACF');
    E.nqC.setAttribute('fill', qv === null ? '#bbb' : qv ? '#008ACF' : '#D35D47');
    E.qT.textContent = qv === null ? '?' : qv;
    E.nqT.textContent = qv === null ? '?' : 1 - qv;
    E.sNote.textContent = t(!on ? 'c.s.sOff' : s.garbage ? 'c.s.sGarbage' : 'c.s.sHold');
    E.sNote.setAttribute('fill', !on || s.garbage ? '#D35D47' : '#1f6b2f');
    const h = 126 * s.d;
    E.dG.setAttribute('y', 112 + 126 - h); E.dG.setAttribute('height', h); E.dG.setAttribute('fill', vColor(s.d));
    const now = s.d >= .5 ? 1 : 0;
    E.dT.textContent = `'${now}'`; E.dT.setAttribute('fill', now ? '#D35D47' : '#008ACF');
    E.dPct.textContent = Math.round(s.d * 100) + '%';
    E.dNote.textContent = t(s.dLost ? 'c.s.dNoteLost' : s.dRef && on ? 'c.s.dNoteRef' : 'c.s.dNoteLeak');
    E.dNote.setAttribute('fill', s.dLost ? '#D35D47' : '#263852');
    const ss = root.querySelector('.ssim'); if (ss) ss.textContent = fmtNum(s.sim, 0) + ' ' + t('u.ms');
  }

  function onLang() {
    if (narr) narr.render();
    if (st.tab === 'dram') { cellText(); paint(); }
    if (st.tab === 'sram') {
      [E.ssvg, E.dsvg, E.asvg].forEach(sv => sv && sv.querySelectorAll('[data-k]').forEach(e => e.textContent = t(e.dataset.k)));
      if (E.updPw) E.updPw(); sPaint(); root.querySelector('.cmp').innerHTML = cmpTable();
    }
    if (st.tab === 'quiz') renderQuiz(root.querySelector('.tabbody'), 'cell');
  }
  function onKey(k) { return runnerKeys(runner, k); }
  return { mount, unmount, onLang, onKey };
})();
