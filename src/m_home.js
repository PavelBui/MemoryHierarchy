/* ===== Home page ===== */
App.modules.home = (() => {
  const ICONS = {
    hierarchy: `<svg viewBox="0 0 200 110"><polygon points="100,8 40,102 160,102" fill="#7ad57c"/><polygon points="100,8 84,33 116,33" fill="#a6ef9f"/><line x1="84" y1="33" x2="116" y2="33" stroke="#fff"/><line x1="74" y1="50" x2="126" y2="50" stroke="#fff"/><line x1="63" y1="67" x2="137" y2="67" stroke="#fff"/><line x1="52" y1="84" x2="148" y2="84" stroke="#fff"/><circle cx="100" cy="58" r="6" fill="#f2a93b"><animate attributeName="cy" values="20;95;20" dur="3s" repeatCount="indefinite"/></circle></svg>`,
    cell: `<svg viewBox="0 0 200 110"><line x1="20" y1="30" x2="180" y2="30" stroke="#CEDB56" stroke-width="4"/><line x1="140" y1="10" x2="140" y2="105" stroke="#263852" stroke-width="3"/><path d="M85 30 v10 M75 42 h20 M72 48 h26 M72 48 v8 h-20 v18 M98 48 v8 h42" stroke="#263852" stroke-width="3" fill="none"/><line x1="40" y1="74" x2="64" y2="74" stroke="#263852" stroke-width="3"/><line x1="40" y1="80" x2="64" y2="80" stroke="#263852" stroke-width="3"/><text x="44" y="70" fill="#D35D47" font-size="12" font-weight="700">+++<animate attributeName="opacity" values="1;.15;1" dur="3s" repeatCount="indefinite"/></text></svg>`,
    org: `<svg viewBox="0 0 200 110"><rect x="10" y="20" width="44" height="70" fill="none" stroke="#263852" stroke-width="2"/><text x="32" y="58" font-size="9" text-anchor="middle" fill="#263852">Row</text><rect x="62" y="8" width="128" height="14" fill="none" stroke="#263852" stroke-width="2"/><rect x="62" y="26" width="128" height="14" fill="#e7f7fa" stroke="#263852" stroke-width="2"/><g fill="#ddd">${Array.from({ length: 30 }, (_, i) => `<rect x="${64 + (i % 10) * 12.6}" y="${46 + Math.floor(i / 10) * 14}" width="11" height="12"/>`).join('')}</g><rect x="62" y="60" width="128" height="12" fill="#39C2D7" opacity=".7"><animate attributeName="y" values="46;60;74;60;46" dur="4s" repeatCount="indefinite"/></rect></svg>`,
    ddr: `<svg viewBox="0 0 200 110"><path d="M10 40 h20 v-25 h25 v25 h25 v-25 h25 v25 h25 v-25 h25 v25 h25" stroke="#263852" stroke-width="3" fill="none"/>${[30, 55, 80, 105, 130, 155, 180].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 15 : 40}" r="5" fill="${i % 2 ? '#008ACF' : '#D35D47'}"/>`).join('')}<g>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${22 + i * 27}" y="70" width="22" height="22" rx="4" fill="#CEDB56"><animate attributeName="opacity" values="0.2;1;0.2" dur="1.2s" begin="${i * 0.2}s" repeatCount="indefinite"/></rect>`).join('')}</g></svg>`,
  };
  function mount(view) {
    const el = H(`<div class="fade-in">
      <div class="hero"><h1 data-i18n="home.title"></h1><p data-i18n="home.lead"></p></div>
      <div class="cards"></div>
      <div class="card howto"><h3 data-i18n="home.howto"></h3><div data-i18n="home.howtoText"></div></div>
    </div>`);
    const cards = el.querySelector('.cards');
    ['hierarchy', 'cell', 'org', 'ddr'].forEach((r, i) => {
      const c = H(`<div class="mcard"><div class="ic">${ICONS[r]}</div>
        <h3>${i + 1}. <span data-i18n="nav.${r}"></span></h3><p data-i18n="home.${r}"></p>
        <div class="go"><span data-i18n="home.open"></span> →</div></div>`);
      c.onclick = () => go(r);
      cards.appendChild(c);
    });
    view.appendChild(el);
  }
  return { mount };
})();
