/* ===== Model 3: How DRAM chips are organized: DIMM → rank → chip → bank → cell; bank access ===== */
App.modules.org = (() => {
  const LEVELS = ['dimm', 'rank', 'chip', 'bank', 'cell'];
  const ROWS = 16, COLS = 16;
  const T = { tRP: 5, tRCD: 5, CL: 5, tCK: 3 }; // DDR2-667 CL5-5-5 (label "PC2-5300S-555")
  let st, runner, narr, root, B = null;

  function newData(w) { return Array.from({ length: w }, () => Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => Math.random() < .5 ? 1 : 0))); }
  function mount(view) {
    st = st || { tab: 'zoom', level: 'dimm', width: 4, data: newData(4), open: null, row: 5, col: 9, wbits: '', cycles: 0, log: [] };
    runner = new Runner();
    root = H(`<div class="fade-in"><div class="title-row"><h1 data-i18n="nav.org"></h1><span class="tag" data-i18n="o.tag"></span></div></div>`);
    root.appendChild(makeSubtabs(
      [{ id: 'zoom', key: 'o.tab.zoom' }, { id: 'bank', key: 'o.tab.bank' }, { id: 'quiz', key: 'ui.quiz' }],
      st.tab, id => { st.tab = id; showTab(); },
      [{ key: 'o.figDimm', img: 'dimm', cap: 'o.capDimm' }, { key: 'o.figBank', img: 'bank', cap: 'o.capBank' }]));
    root.appendChild(H(`<div class="tabbody"></div>`));
    view.appendChild(root);
    showTab();
  }
  function unmount() { runner.cancel(); }
  function showTab() {
    runner.cancel(); runner.onChange = null; B = null;
    root.querySelectorAll('.subtabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === st.tab));
    const body = root.querySelector('.tabbody');
    body.innerHTML = '';
    if (st.tab === 'zoom') buildZoom(body);
    else if (st.tab === 'bank') buildBankTab(body);
    else renderQuiz(body, 'org');
    applyI18n(body);
  }

  /* ---------------- Zoom path ---------------- */
  function buildZoom(body) {
    const el = H(`<div class="grid2"><div><div class="crumbs"></div><div class="zstage card" style="padding:10px"></div></div>
      <div class="stack"><div class="card zinfo"></div></div></div>`);
    body.appendChild(el);
    renderCrumbs();
    renderLevel(null);
  }
  function renderCrumbs() {
    const c = root.querySelector('.crumbs'); if (!c) return;
    const idx = LEVELS.indexOf(st.level);
    c.innerHTML = '';
    LEVELS.forEach((l, i) => {
      if (i) c.appendChild(H(`<span class="sep">›</span>`));
      const b = H(`<button class="${i === idx ? 'active' : i < idx ? 'done' : ''}">${t('o.lv.' + l)}</button>`);
      b.onclick = () => zoomTo(l);
      c.appendChild(b);
    });
  }
  function zoomTo(level) {
    if (level === st.level) return;
    const deeper = LEVELS.indexOf(level) > LEVELS.indexOf(st.level);
    const stage = root.querySelector('.zstage');
    const old = stage.firstElementChild;
    runner.cancel();
    st.level = level; renderCrumbs();
    if (old) {
      old.classList.add('zlevel');
      requestAnimationFrame(() => { old.classList.add(deeper ? 'out' : 'pre'); });
      setTimeout(() => renderLevel(deeper), 380);
    } else renderLevel(deeper);
  }
  function renderLevel(deeper) {
    const stage = root.querySelector('.zstage'); if (!stage) return;
    stage.innerHTML = '';
    const lv = H(`<div class="zlevel ${deeper === null ? '' : deeper ? 'pre' : 'out'}"></div>`);
    stage.appendChild(lv);
    ({ dimm: lvDimm, rank: lvRank, chip: lvChip, bank: lvBank, cell: lvCell })[st.level](lv);
    applyI18n(lv);
    requestAnimationFrame(() => requestAnimationFrame(() => lv.classList.remove('pre', 'out')));
    renderZInfo();
  }
  function renderZInfo() {
    const box = root.querySelector('.zinfo'); if (!box) return;
    box.innerHTML = `<h2>${t('o.lv.' + st.level)}</h2><div style="line-height:1.5">${t('o.info.' + st.level)}</div>
      <div class="btns" style="margin-top:12px">${st.level !== 'cell' ? `<button class="btn cyan deeper">🔍 ${t('o.zoomIn')}</button>` : ''}
      ${st.level !== 'dimm' ? `<button class="btn alt up">↑ ${t('o.zoomOut')}</button>` : ''}</div>`;
    const i = LEVELS.indexOf(st.level);
    const d = box.querySelector('.deeper'); if (d) d.onclick = () => zoomTo(LEVELS[i + 1]);
    const u = box.querySelector('.up'); if (u) u.onclick = () => zoomTo(LEVELS[i - 1]);
  }

  // Level 0: DIMM photo from the slide with hotspots and decoded label
  const LABEL = ['1GB', '2R', 'x8', 'PC2', '5300', 'S', '555'];
  function lvDimm(lv) {
    lv.innerHTML = `<div class="dimmwrap"><img src="${IMAGES.dimm}" alt="DIMM">
      ${[[8.5, 23], [29, 43], [57, 72], [77, 91]].map((p, i) => `<div class="hot" data-i="${i}" style="left:${p[0]}%;width:${p[1] - p[0]}%;top:59%;height:26%" title="DRAM chip"></div>`).join('')}
      </div>
      <div class="muted fs-small" style="text-align:center" data-i18n="o.dimmHint"></div>
      <div class="labelbits">${LABEL.map(l => `<span data-l="${l}">${l}</span>`).join('')}</div>
      <div class="narr lblexp" style="max-width:560px;margin:6px auto 0"></div>`;
    const exp = lv.querySelector('.lblexp');
    const show = l => { exp.innerHTML = `<b>${l}</b> — ${t('o.lbl.' + l)}`; lv.querySelectorAll('.labelbits span').forEach(s => s.classList.toggle('on', s.dataset.l === l)); };
    lv.querySelectorAll('.labelbits span').forEach(s => { s.onmouseenter = () => show(s.dataset.l); s.onclick = () => show(s.dataset.l); });
    show('2R');
    lv.querySelectorAll('.hot').forEach(h => h.onclick = () => zoomTo('rank'));
  }
  // Level 1: ranks — 8 x8 chips form a 64-bit word
  function lvRank(lv) {
    lv.innerHTML = `<div class="btns" style="margin-bottom:6px"><button class="btn small cyan r0">▶ ${t('o.readRank', { r: 0 })}</button>
      <button class="btn small alt r1">▶ ${t('o.readRank', { r: 1 })}</button></div><div class="rsvg"></div><div class="narr" style="margin-top:8px"></div>`;
    const svg = S('svg', { viewBox: '0 0 900 400' }); lv.querySelector('.rsvg').appendChild(svg);
    const nr = new Narr(lv.querySelector('.narr')); nr.set('o.rankIdle'); narr = nr;
    const chips = [[], []];
    [0, 1].forEach(r => {
      const y = 20 + r * 120;
      S('text', { x: 10, y: y + 45, 'font-size': 15, 'font-weight': 700, fill: '#263852' }, svg, 'Rank ' + r);
      for (let i = 0; i < 8; i++) {
        const x = 90 + i * 100;
        const g = S('g', { style: 'cursor:pointer' }, svg);
        const rc = S('rect', { x, y, width: 84, height: 70, rx: 6, fill: '#2b2f36', stroke: '#111' }, g);
        S('text', { x: x + 42, y: y + 30, 'text-anchor': 'middle', fill: '#fff', 'font-size': 13 }, g, 'DRAM ' + i);
        S('text', { x: x + 42, y: y + 50, 'text-anchor': 'middle', fill: '#9fe3ef', 'font-size': 13 }, g, 'x8');
        const tx = S('text', { x: x + 42, y: y + 92, 'text-anchor': 'middle', 'font-size': 13, 'font-family': 'Consolas,monospace', fill: '#263852' }, svg, '');
        g.onclick = () => zoomTo('chip');
        chips[r].push({ rc, tx, x: x + 42, y: y + 70 });
      }
    });
    S('line', { x1: 90, y1: 300, x2: 874, y2: 300, stroke: '#9aa5b1', 'stroke-width': 10, class: 'bus' }, svg);
    S('text', { x: 482, y: 290, 'text-anchor': 'middle', 'font-size': 14, fill: '#263852', 'font-weight': 600 }, svg, t('o.bus64'));
    S('rect', { x: 352, y: 330, width: 260, height: 50, rx: 8, fill: '#263852' }, svg);
    S('text', { x: 482, y: 361, 'text-anchor': 'middle', 'font-size': 15, fill: '#fff' }, svg, t('o.mc'));
    const word = S('text', { x: 640, y: 362, 'font-size': 15, 'font-family': 'Consolas,monospace', 'font-weight': 700, fill: '#D35D47' }, svg, '');
    const csT = S('text', { x: 10, y: 362, 'font-size': 14, fill: '#5d6b7c' }, svg, '');
    const dots = [];
    const read = r => runner.run(async () => {
      chips.flat().forEach(c => { c.rc.setAttribute('fill', '#2b2f36'); c.tx.textContent = ''; });
      dots.forEach(d => d.remove()); dots.length = 0; word.textContent = '';
      csT.textContent = 'CS' + r + ' = active';
      nr.set('o.rankCs', { r });
      chips[r].forEach(c => c.rc.setAttribute('fill', '#008ACF'));
      await runner.wait(600);
      const bytes = chips[r].map(() => Math.floor(Math.random() * 256));
      nr.set('o.rankBytes');
      chips[r].forEach((c, i) => { c.tx.textContent = bytes[i].toString(2).padStart(8, '0'); });
      chips[r].forEach(c => { const d = S('rect', { x: c.x - 14, y: c.y, width: 28, height: 16, rx: 3, fill: '#f2a93b' }, svg); dots.push(d); });
      await runner.tween(900, k => dots.forEach((d, i) => d.setAttribute('y', lerp(chips[r][i].y + (r ? 0 : 0), 292, k))));
      await runner.tween(700, k => dots.forEach((d, i) => { d.setAttribute('x', lerp(chips[r][i].x - 14, 470, k)); d.setAttribute('y', lerp(292, 340, k)); }));
      dots.forEach(d => d.remove()); dots.length = 0;
      word.textContent = '0x' + bytes.map(b => b.toString(16).padStart(2, '0')).reverse().join('').toUpperCase();
      nr.set('o.rankDone', null, 'ok');
    });
    lv.querySelector('.r0').onclick = () => read(0);
    lv.querySelector('.r1').onclick = () => read(1);
  }
  // Level 2: chip with 8 independent banks
  function lvChip(lv) {
    lv.innerHTML = `<div class="btns" style="margin-bottom:6px"><button class="btn small cyan par">▶ <span data-i18n="o.parallel"></span></button></div>
      <div class="csvg"></div><div class="legend" style="margin-top:6px">
      <span><i style="background:#e9edf2"></i>IDLE</span><span><i style="background:#39C2D7"></i>ACTIVATE / READ</span>
      <span><i style="background:#D35D47"></i>WRITE</span><span><i style="background:#CEDB56"></i>REFRESH</span><span><i style="background:#f2a93b"></i>PRECHARGE</span></div>
      <div class="narr" style="margin-top:8px"></div>`;
    const svg = S('svg', { viewBox: '0 0 900 420' }); lv.querySelector('.csvg').appendChild(svg);
    const nr = new Narr(lv.querySelector('.narr')); nr.set('o.chipIdle'); narr = nr;
    S('rect', { x: 20, y: 10, width: 860, height: 400, rx: 16, fill: '#2b2f36' }, svg);
    for (let i = 0; i < 14; i++) { S('rect', { x: 50 + i * 60, y: 0, width: 16, height: 12, fill: '#c9b26a' }, svg); S('rect', { x: 50 + i * 60, y: 408, width: 16, height: 12, fill: '#c9b26a' }, svg); }
    const banks = [];
    for (let i = 0; i < 8; i++) {
      const x = 50 + (i % 4) * 205, y = 40 + Math.floor(i / 4) * 165;
      const g = S('g', { style: 'cursor:pointer' }, svg);
      const r = S('rect', { x, y, width: 185, height: 140, rx: 8, fill: '#e9edf2' }, g);
      for (let k = 0; k < 6; k++) S('line', { x1: x + 10, y1: y + 40 + k * 15, x2: x + 175, y2: y + 40 + k * 15, stroke: '#c6ced8' }, g);
      S('text', { x: x + 92, y: y + 26, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 700, fill: '#263852' }, g, 'Bank ' + i);
      const tx = S('text', { x: x + 92, y: y + 128, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, fill: '#263852' }, g, 'IDLE');
      g.onclick = () => zoomTo('bank');
      banks.push({ r, tx });
    }
    const COL = { IDLE: '#e9edf2', ACTIVATE: '#39C2D7', READ: '#39C2D7', WRITE: '#D35D47', REFRESH: '#CEDB56', PRECHARGE: '#f2a93b' };
    const set = (i, s) => { banks[i].r.setAttribute('fill', COL[s]); banks[i].tx.textContent = s; banks[i].tx.setAttribute('fill', s === 'WRITE' ? '#fff' : '#263852'); };
    lv.querySelector('.par').onclick = () => runner.run(async () => {
      for (let i = 0; i < 8; i++) set(i, 'IDLE');
      const plan = [[1, 'ACTIVATE'], [4, 'WRITE'], [6, 'REFRESH'], [1, 'READ'], [2, 'ACTIVATE'], [4, 'PRECHARGE'], [6, 'IDLE'], [2, 'READ'], [1, 'PRECHARGE'], [7, 'REFRESH'], [4, 'IDLE'], [2, 'WRITE'], [1, 'IDLE'], [7, 'IDLE'], [2, 'PRECHARGE'], [2, 'IDLE']];
      nr.set('o.chipPar');
      for (const [b, s] of plan) { set(b, s); await runner.wait(650); }
      nr.set('o.chipParDone', null, 'ok');
    });
  }
  // Level 3: bank (static drawing of the slide figure, with a link to the animated access)
  function lvBank(lv) {
    lv.innerHTML = `<div class="bsvg"></div><div class="btns" style="margin-top:6px"><button class="btn cyan anim">▶ <span data-i18n="o.toBankTab"></span></button></div>`;
    const bank = drawBank(lv.querySelector('.bsvg'), 8, st.data.length === 8 ? st.data : newData(8), null);
    bank.cellClick = () => zoomTo('cell');
    lv.querySelector('.anim').onclick = () => { st.tab = 'bank'; showTab(); };
  }
  // Level 4: cell
  function lvCell(lv) {
    lv.innerHTML = `<div class="cellsvg" style="max-width:520px;margin:0 auto"></div>
      <div class="btns" style="justify-content:center;margin-top:8px"><button class="btn cyan">▶ <span data-i18n="o.toCell"></span></button></div>`;
    const svg = S('svg', { viewBox: '0 0 520 300' }); lv.querySelector('.cellsvg').appendChild(svg);
    S('line', { x1: 20, y1: 70, x2: 500, y2: 70, stroke: '#CEDB56', 'stroke-width': 5 }, svg);
    S('text', { x: 20, y: 58, 'font-size': 16 }, svg, 'wordline');
    S('line', { x1: 400, y1: 20, x2: 400, y2: 290, stroke: '#263852', 'stroke-width': 5 }, svg);
    S('text', { x: 410, y: 30, 'font-size': 16 }, svg, 'bitline');
    S('path', { d: 'M240 70 V92 M205 94 H275 M200 106 H280 M205 106 V122 H150 V185 M275 106 V122 H400', stroke: '#222', 'stroke-width': 3.5, fill: 'none' }, svg);
    S('line', { x1: 105, y1: 185, x2: 195, y2: 185, stroke: '#D35D47', 'stroke-width': 5 }, svg);
    S('line', { x1: 105, y1: 203, x2: 195, y2: 203, stroke: '#222', 'stroke-width': 5 }, svg);
    S('text', { x: 108, y: 178, 'font-size': 16, fill: '#D35D47', 'font-weight': 700 }, svg, '+ + + + +');
    S('path', { d: 'M150 203 V250 M128 250 H172 M137 258 H163 M145 266 H155', stroke: '#222', 'stroke-width': 3, fill: 'none' }, svg);
    S('text', { x: 230, y: 200, 'font-size': 15, fill: '#263852' }, svg, '1 T + 1 C = 1 bit');
    lv.querySelector('button').onclick = () => go('cell');
  }

  /* ---------------- Bank drawing (based on the slide figure) ---------------- */
  function drawBank(wrap, width, data, cfg) {
    const svg = S('svg', { viewBox: '0 0 940 680' }); wrap.appendChild(svg);
    const ax = 220, ay = 250, aw = 690, ah = 410, cw = aw / COLS, ch = ah / ROWS;
    const layersShown = Math.min(width, 8) - 1, off = width > 4 ? 4 : 8;
    const api = { svg, cw, ch, ax, ay, cells: [], sa: [], cellClick: null };
    // column decoder
    S('rect', { x: ax, y: 20, width: aw, height: 58, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
    S('text', { x: ax + aw / 2, y: 59, 'text-anchor': 'middle', 'font-size': 30 }, svg, 'Column Decoder');
    for (let c = 0; c < COLS; c++) S('line', { x1: ax + c * cw + cw / 2, y1: 78, x2: ax + c * cw + cw / 2, y2: 125, stroke: '#222', 'stroke-width': 1.5 }, svg);
    // sense amps (stacked)
    for (let l = layersShown; l >= 1; l--) S('rect', { x: ax + l * off, y: 125 - l * off, width: aw, height: 70, fill: '#fff', stroke: '#222', 'stroke-width': 1.5 }, svg);
    api.saRect = S('rect', { x: ax, y: 125, width: aw, height: 70, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
    S('text', { x: ax + 10, y: 147, 'font-size': 16, fill: '#5d6b7c' }, svg, 'Sense Amplifiers (row buffer)');
    for (let c = 0; c < COLS; c++) api.sa.push(S('text', { x: ax + c * cw + cw / 2, y: 182, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, 'font-family': 'Consolas,monospace', fill: '#bbb' }, svg, '·'));
    // data buffers
    for (let l = Math.min(width, 4) - 1; l >= 1; l--) S('rect', { x: 20 + l * 7, y: 95 - l * 7, width: 140, height: 115, fill: '#fff', stroke: '#222', 'stroke-width': 1.5 }, svg);
    api.dbRect = S('rect', { x: 20, y: 95, width: 140, height: 115, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
    S('text', { x: 34, y: 130, 'font-size': 20 }, svg, 'Data');
    S('text', { x: 34, y: 158, 'font-size': 20 }, svg, 'Buffers');
    api.dbTxt = S('text', { x: 90, y: 196, 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, 'font-family': 'Consolas,monospace', fill: '#D35D47' }, svg, '');
    S('line', { x1: 160, y1: 160, x2: ax, y2: 160, stroke: '#222', 'stroke-width': 2.5, 'marker-end': '' }, svg);
    S('text', { x: 190, y: 152, 'text-anchor': 'middle', 'font-size': 18 }, svg, '⇄');
    api.width = S('text', { x: 90, y: 236, 'text-anchor': 'middle', 'font-size': 14, fill: '#5d6b7c' }, svg, 'x' + width + ' → ' + width + ' bit');
    // row decoder
    S('rect', { x: 20, y: ay, width: 140, height: ah, fill: '#fff', stroke: '#222', 'stroke-width': 2.5 }, svg);
    S('text', { x: 0, y: 0, transform: `translate(105,${ay + ah / 2}) rotate(-90)`, 'text-anchor': 'middle', 'font-size': 34 }, svg, 'Row Decoder');
    api.rowLines = [];
    for (let r = 0; r < ROWS; r++) api.rowLines.push(S('line', { x1: 160, y1: ay + r * ch + ch / 2, x2: ax, y2: ay + r * ch + ch / 2, stroke: '#888', 'stroke-width': 2 }, svg));
    // arrays (stacked)
    for (let l = layersShown; l >= 1; l--) S('rect', { x: ax + l * off, y: ay - l * off, width: aw, height: ah, fill: '#ececec', stroke: '#222', 'stroke-width': 1.5 }, svg);
    S('rect', { x: ax, y: ay, width: aw, height: ah, fill: '#ececec', stroke: '#222', 'stroke-width': 2.5 }, svg);
    for (let r = 0; r < ROWS; r++) {
      api.cells.push([]);
      for (let c = 0; c < COLS; c++) {
        const x = ax + c * cw, y = ay + r * ch;
        const g = S('g', { style: 'cursor:pointer' }, svg);
        const rc = S('rect', { x: x + 1, y: y + 1, width: cw - 2, height: ch - 2, fill: data[0][r][c] ? '#f7d9d2' : '#f4f4f4', stroke: '#8a8a8a', 'stroke-width': .8 }, g);
        const tx = S('text', { x: x + cw / 2, y: y + ch / 2 + 6, 'text-anchor': 'middle', 'font-size': 15, 'font-family': 'Consolas,monospace', fill: data[0][r][c] ? '#b23d26' : '#5b8fb0' }, g, data[0][r][c]);
        g.onclick = () => { if (api.cellClick) api.cellClick(r, c); };
        api.cells[r].push({ rc, tx });
      }
    }
    for (let c = 0; c < COLS; c++) S('text', { x: ax + c * cw + cw / 2, y: ay + ah + 16, 'text-anchor': 'middle', 'font-size': 11, fill: '#5d6b7c' }, svg, c);
    for (let r = 0; r < ROWS; r++) S('text', { x: ax - 8, y: ay + r * ch + ch / 2 + 4, 'text-anchor': 'end', 'font-size': 11, fill: '#5d6b7c' }, svg, r);
    // overlays
    api.rowHl = S('rect', { x: ax, y: ay, width: aw, height: ch, fill: '#39C2D7', opacity: 0, 'pointer-events': 'none' }, svg);
    api.colHl = S('rect', { x: ax, y: 78, width: cw, height: ah + 172, fill: '#f2a93b', opacity: 0, 'pointer-events': 'none' }, svg);
    api.band = S('rect', { x: ax, y: ay, width: aw, height: ch, fill: '#39C2D7', opacity: 0, 'pointer-events': 'none' }, svg);
    api.tag = S('g', { style: 'display:none' }, svg);
    S('rect', { x: -48, y: -17, width: 96, height: 34, rx: 17, fill: '#263852' }, api.tag);
    api.tagT = S('text', { y: 6, 'text-anchor': 'middle', fill: '#fff', 'font-size': 16, 'font-weight': 700 }, api.tag, '');
    api.bits = S('g', null, svg);
    return api;
  }
  function paintCell(r, c) {
    const v = st.data[0][r][c];
    const cell = B.cells[r][c];
    cell.rc.setAttribute('fill', v ? '#f7d9d2' : '#f4f4f4');
    cell.tx.textContent = v; cell.tx.setAttribute('fill', v ? '#b23d26' : '#5b8fb0');
  }

  /* ---------------- Bank access tab ---------------- */
  function buildBankTab(body) {
    const el = H(`<div class="grid2">
      <div class="card"><div class="bsvg"></div></div>
      <div class="stack">
        <div class="card">
          <div class="ctl"><span data-i18n="o.chipw"></span>
            <div class="seg wseg" style="background:#eef2f7"><button data-w="4" style="color:var(--navy)">x4</button><button data-w="8" style="color:var(--navy)">x8</button></div></div>
          <div class="ctl" style="margin-top:8px"><span data-i18n="o.row"></span> <input type="number" class="ir" min="0" max="15">
            <span data-i18n="o.col"></span> <input type="number" class="ic" min="0" max="15">
            <button class="btn small alt rnd">🎲</button></div>
          <div class="btns" style="margin-top:10px">
            <button class="btn cyan rd">▶ READ</button>
            <button class="btn red wr">✎ WRITE</button>
            <button class="btn alt nx"><span data-i18n="o.nextCol"></span></button>
            <button class="btn alt pre">PRECHARGE</button></div>
          <div class="ctl" style="margin-top:8px"><span data-i18n="o.wbits"></span> <input class="wb" style="width:110px;font-family:Consolas,monospace;font:inherit;padding:3px 6px;border:1px solid var(--line);border-radius:6px"></div>
          <div style="margin-top:10px" class="stepslot"></div>
          <div class="narr" style="margin-top:10px"></div>
        </div>
        <div class="card"><div class="stats"><div class="stat"><span class="v openr"></span><span class="l" data-i18n="o.openRow"></span></div>
          <div class="stat"><span class="v cyc"></span><span class="l" data-i18n="o.lastLat"></span></div></div>
          <div class="muted fs-small" style="margin:8px 0" data-i18n="o.timingNote"></div>
          <div class="log"></div></div>
      </div></div>`);
    body.appendChild(el);
    el.querySelector('.stepslot').appendChild(makeStepbar(runner));
    narr = new Narr(el.querySelector('.narr')); narr.set('o.bankIdle');
    const ir = el.querySelector('.ir'), ic = el.querySelector('.ic'), wb = el.querySelector('.wb');
    ir.value = st.row; ic.value = st.col;
    if (st.wbits.length !== st.data.length) st.wbits = '1'.repeat(st.data.length);
    wb.value = st.wbits;
    const rd = () => { st.row = clamp(parseInt(ir.value) || 0, 0, 15); st.col = clamp(parseInt(ic.value) || 0, 0, 15); ir.value = st.row; ic.value = st.col; };
    ir.onchange = ic.onchange = rd;
    wb.onchange = () => { st.wbits = (wb.value.replace(/[^01]/g, '') + '0'.repeat(8)).slice(0, st.data.length); wb.value = st.wbits; };
    el.querySelector('.rnd').onclick = () => { ir.value = Math.floor(Math.random() * 16); ic.value = Math.floor(Math.random() * 16); rd(); };
    el.querySelector('.rd').onclick = () => { rd(); runner.run(() => access(false)); };
    el.querySelector('.wr').onclick = () => { rd(); wb.onchange(); runner.run(() => access(true)); };
    el.querySelector('.nx').onclick = () => { if (st.open !== null) ir.value = st.open; ic.value = (st.col + 1) % 16; rd(); runner.run(() => access(false)); };
    el.querySelector('.pre').onclick = () => runner.run(async () => { await precharge(); narr.set('o.preDone', null, 'ok'); });
    el.querySelectorAll('.wseg button').forEach(b => {
      b.classList.toggle('on', +b.dataset.w === st.data.length);
      b.onclick = () => { const w = +b.dataset.w; if (w === st.data.length) return; st.data = newData(w); st.open = null; st.wbits = '1'.repeat(w); st.log = []; showTab(); };
    });
    B = drawBank(el.querySelector('.bsvg'), st.data.length, st.data, null);
    B.cellClick = (r, c) => { ir.value = r; ic.value = c; rd(); };
    restoreSA();
    renderLog(); updStats(null);
  }
  function restoreSA() {
    if (!B) return;
    if (st.open === null) { B.sa.forEach(s => { s.textContent = '·'; s.setAttribute('fill', '#bbb'); }); B.rowHl.setAttribute('opacity', 0); return; }
    B.sa.forEach((s, c) => { const v = st.data[0][st.open][c]; s.textContent = v; s.setAttribute('fill', v ? '#D35D47' : '#008ACF'); });
    B.rowHl.setAttribute('y', B.ay + st.open * B.ch); B.rowHl.setAttribute('opacity', .25);
  }
  function log(cls, txt) { st.log.push([cls, txt]); if (st.log.length > 60) st.log.shift(); renderLog(); }
  function renderLog() {
    const L = root.querySelector('.log'); if (!L) return;
    L.innerHTML = st.log.map(([c, x]) => `<div class="${c}">${x}</div>`).join('') || `<span style="opacity:.6">${t('o.logEmpty')}</span>`;
    L.scrollTop = L.scrollHeight;
  }
  function updStats(cyc) {
    const o = root.querySelector('.openr'), c = root.querySelector('.cyc');
    if (o) o.textContent = st.open === null ? '—' : st.open;
    if (c && cyc !== undefined) c.textContent = cyc === null ? '—' : `${cyc} ${t('o.cyc')} ≈ ${cyc * T.tCK} ${t('u.ns')}`;
  }
  async function showTag(txt, x0, y0, x1, y1) {
    B.tag.style.display = ''; B.tagT.textContent = txt;
    await runner.tween(600, k => B.tag.setAttribute('transform', `translate(${lerp(x0, x1, k)},${lerp(y0, y1, k)})`));
  }
  async function precharge() {
    if (st.open === null) { narr.set('o.preNone'); return 0; }
    const r = st.open;
    narr.set('o.pre1', { r }, '', 'o.stepPre');
    B.band.setAttribute('opacity', .55);
    await runner.tween(700, k => B.band.setAttribute('y', lerp(125, B.ay + r * B.ch, k)));
    for (let c = 0; c < COLS; c++) paintCell(r, c);
    B.band.setAttribute('opacity', 0);
    st.open = null; restoreSA(); updStats();
    log('c', `PRE   bank   (+tRP ${T.tRP})`);
    await runner.step();
    return T.tRP;
  }
  async function access(isWrite) {
    const r = st.row, c = st.col, w = st.data.length;
    B.colHl.setAttribute('opacity', 0); B.dbTxt.textContent = '';
    let cyc = 0;
    if (st.open !== null && st.open !== r) {
      narr.set('o.conflict', { o: st.open, r }, 'warn', 'o.stepMiss');
      log('m', t('o.logConflict', { r }));
      await runner.step(); await runner.wait(500);
      cyc += await precharge();
    }
    if (st.open === null) {
      narr.set('o.act1', { r }, '', 'o.stepAct');
      await showTag('Row ' + r, 90, B.ay - 30, 90, B.ay + r * B.ch + B.ch / 2);
      B.rowLines[r].setAttribute('stroke', '#39C2D7'); B.rowLines[r].setAttribute('stroke-width', 6);
      B.rowHl.setAttribute('y', B.ay + r * B.ch);
      await runner.tween(400, k => B.rowHl.setAttribute('opacity', .45 * k));
      await runner.step();
      narr.set('o.act2', { r, n: COLS * w }, '', 'o.stepAct');
      B.band.setAttribute('opacity', .55);
      await runner.tween(800, k => B.band.setAttribute('y', lerp(B.ay + r * B.ch, 125, k)));
      B.band.setAttribute('opacity', 0);
      for (let cc = 0; cc < COLS; cc++) { B.cells[r][cc].tx.textContent = '·'; B.cells[r][cc].rc.setAttribute('fill', '#e3f5f8'); }
      st.open = r; restoreSA(); updStats();
      B.rowLines[r].setAttribute('stroke', '#888'); B.rowLines[r].setAttribute('stroke-width', 2);
      cyc += T.tRCD;
      log('c', `ACT   row ${String(r).padStart(2)} (+tRCD ${T.tRCD})`);
      B.tag.style.display = 'none';
      await runner.step();
    } else {
      narr.set('o.hit', { r }, 'ok', 'o.stepHit');
      log('h', t('o.logHit', { r }));
      await runner.step(); await runner.wait(600);
    }
    // column access
    narr.set(isWrite ? 'o.wr1' : 'o.rd1', { c, w }, '', isWrite ? 'o.stepWr' : 'o.stepRd');
    await showTag('Col ' + c, B.ax + B.cw * c + B.cw / 2, 0, B.ax + B.cw * c + B.cw / 2, 48);
    B.colHl.setAttribute('x', B.ax + c * B.cw);
    await runner.tween(400, k => B.colHl.setAttribute('opacity', .35 * k));
    B.tag.style.display = 'none';
    await runner.step();
    const x0 = B.ax + c * B.cw + B.cw / 2;
    const bits = [];
    if (isWrite) {
      narr.set('o.wr2', { bits: st.wbits }, '', 'o.stepWr');
      B.dbTxt.textContent = st.wbits;
      const chip = S('text', { 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, 'font-family': 'Consolas,monospace', fill: '#D35D47' }, B.bits, st.wbits);
      await runner.tween(800, k => { chip.setAttribute('x', lerp(90, x0, k)); chip.setAttribute('y', lerp(196, 182, k)); });
      chip.remove();
      for (let l = 0; l < w; l++) st.data[l][r][c] = +st.wbits[l];
      restoreSA();
      B.sa[c].setAttribute('fill', '#f2a93b');
      cyc += T.CL;
      log('c', `WR    col ${String(c).padStart(2)} ← ${st.wbits} (+CWL)`);
      narr.set('o.wrDone', { r, c }, 'ok');
    } else {
      for (let l = 0; l < w; l++) bits.push(st.data[l][r][c]);
      B.sa[c].setAttribute('fill', '#f2a93b');
      const chip = S('text', { 'text-anchor': 'middle', 'font-size': 20, 'font-weight': 700, 'font-family': 'Consolas,monospace', fill: '#D35D47' }, B.bits, bits.join(''));
      await runner.tween(800, k => { chip.setAttribute('x', lerp(x0, 90, k)); chip.setAttribute('y', lerp(182, 196, k)); });
      chip.remove();
      B.dbTxt.textContent = bits.join('');
      cyc += T.CL;
      log('c', `RD    col ${String(c).padStart(2)} → ${bits.join('')} (+CL ${T.CL})`);
      narr.set('o.rdDone', { bits: bits.join(''), w, cyc, ns: cyc * T.tCK }, 'ok');
    }
    updStats(cyc);
  }

  function onLang() {
    if (narr) narr.render();
    if (st.tab === 'zoom') { renderCrumbs(); renderLevel(null); }
    if (st.tab === 'bank') { renderLog(); updStats(); }
    if (st.tab === 'quiz') renderQuiz(root.querySelector('.tabbody'), 'org');
  }
  function onKey(k) { return runnerKeys(runner, k); }
  return { mount, unmount, onLang, onKey };
})();
