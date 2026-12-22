/* Hearth Ironwork, the ONE shell (shell pass, Dec 21). Rules: shell.css head comment and MATERIALS.md "The shell".
   Include once, after materials.css:
     <script src="shell.js" data-active="inventory" data-place="Havora" data-sub="By the hearth" data-left="10 h"
             data-purse="18,240" data-plate="town" data-roster="early" data-view="maela" data-chat="early"></script>
   Attributes
     data-active   top menu item lit: hunts | inventory | character | work | town | social | book | menu (or none)
     data-place    place banner name;  data-mode = town (default) | hunt
     town mode:    data-sub (what the party is doing there), data-left (hunting left today)
     hunt mode:    data-risk, data-depth="held,deepest[,dropped from]", data-left (hunting left in this hunt)
     data-purse    gold, written as shown
     data-plate    hunt | town | rail | none   (full plate on the bare world or beside a docked window, rail beside a wide
                   window, none while Party or Heroes is open)
     data-roster   early | advanced: the preset rows (real heroes, content-pack levels)
     data-view     the hero on screen (aldric | brannoc | maela | tamsin)
     data-chat     early | advanced | none: the dock's preset lines (shown only with the full plate)
     data-dot      comma list of menu ids carrying a news pip (e.g. "character")
   A page with live rows (a hunt state) sets window.SHELL before DOMContentLoaded:
     { plateHead: {title, meta, right}, plateRows: [ {hero, lv, hp:[a,b], mp:[a,b], rt, st, sup, cls, warn} | {group, meta}
       | {hero, away:true, lv, doing, st, warn, badge, show} ], plateFoot: html, chat: html, place: {...attribute overrides},
       plateHtml: the whole plate inside (R-hunt-data.js RH.seat writes the same sh-seat rows), railRows, unread } */
(function () {
  const me = document.currentScript;
  const A = Object.assign({}, me ? me.dataset : {});
  if (!document.querySelector('link[href$="shell.css"]')) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = (me ? me.src.replace(/shell\.js.*$/, '') : '') + 'shell.css';
    document.head.appendChild(l);
  }

  /* the top menu, from src/data/shell-windows.js: the named windows in table order, each group's icon where its first
     member stands. Keys are the live game's (window rows' `key`). Groups have no key; Menu is Esc (Settings). */
  const MENU = [
    { id: 'hunts', label: 'Hunts', ic: 'ic-map', k: 'H' },
    { id: 'inventory', label: 'Inventory', ic: 'ic-bag', k: 'B' },
    { id: 'character', label: 'Character', ic: 'ic-hero', k: 'C' },
    { id: 'work', label: 'Work', ic: 'ic-work', k: 'G' },
    { id: 'town', label: 'Town', ic: 'ic-town' },
    { id: 'social', label: 'Social', ic: 'ic-party' },
    { id: 'book', label: 'Book', ic: 'ic-book', k: '/' },
    { id: 'menu', label: 'Menu', ic: 'ic-menu', k: 'Esc' },
  ];
  const HEROES = {
    aldric: { name: 'Aldric', role: 'Melee' }, brannoc: { name: 'Brannoc', role: 'Melee (shield)' },
    maela: { name: 'Maela', role: 'Healer' }, tamsin: { name: 'Tamsin', role: 'Ranger' },
  };
  const ORDER = ['aldric', 'brannoc', 'maela', 'tamsin'];
  const ROSTER = {
    early: { lv: [6, 6, 6, 6], hp: [218, 236, 198, 190], mp: [150, 150, 162, 150] },
    advanced: { lv: [61, 60, 60, 60], hp: [808, 774, 740, 740], mp: [690, 690, 730, 690] },
  };
  /* THE CHAT BOX (lane/chat-redesign, Tyler 2026-12-20): bare, no title band. The tab strip is its top edge (glyph, tabs, x), All first
     and gathering every channel, each line marked with its channel's word in that channel's ink (Global goes unmarked). No Global tab.
     The field's channel button sits left of it (/g /t /p /c move it). No Send on desktop: Enter sends. The plate is see-through at rest.
     Words from src/data/chat-channels.js (CHAT_TABS, CHANNEL_MARK) and src/data/text/social.js. Lines are placeholders. */
  const CHAT = {
    early: { to: 'party', ph: 'Message the party\u2026', lines: [['party', '14:02', 'Tamsin', 'pulling them toward the brook'], ['global', '14:03', 'Wren', 'anyone for The Sewer after this?'],
      ['trade', '14:05', 'Corra', 'selling 40 Gray Dewclaws, 25 each'], ['system', '14:06', null, 'Maela found a Rare pair of Apprentice Slippers.']] },
    advanced: { to: 'party', ph: 'Message the party\u2026', clan: true, lines: [['party', '21:40', 'Brannoc', 'holding at 14, pikes are thick'], ['trade', '21:41', 'Isolde', 'buying Mithril Bars, up to 900 each'],
      ['clan', '21:44', 'Garrow', 'Barrows run at 9, bring Fire'], ['global', '21:45', 'Petra', 'who sells Ash Wolf pelts?']] },
  };
  const MARK = { global: '', trade: 'Trade', party: 'Party', clan: 'Clan', system: 'System', whisper: 'Whisper' };
  /* the box as a function, so a page that writes its own lines (R-hunt) can call window.shChat(lines, {tab, to, ph, clan}) */
  function chatBox(lines, o) {
    o = o || {};
    const tabs = ['All', 'Trade', 'Party'].concat(o.clan ? ['Clan'] : []).concat(['System', 'Combat']);
    const on = o.tab || 'All';
    const to = o.to || 'party';
    return `<div class="sh-cbar"><i class="sh-cglyph"></i><span class="sh-ctabs">${tabs.map((t) => t === on ? `<b>${t}</b>` : `<span>${t}</span>`).join('')}</span><span class="sh-cx">\u00d7</span></div>
      <div class="sh-clog">${lines.map(([ch, tm, who, t]) => `<p class="${ch === 'system' ? 'sys' : ''}"><time>${tm}</time> ${MARK[ch] ? `<span class="sh-ch c-${ch}">${MARK[ch]}</span> ` : ''}${who ? `<span class="sh-who">${who}:</span> ` : ''}${t}</p>`).join('')}</div>
      <div class="sh-cfield"><span class="sh-cto c-${to}">${MARK[to] || 'Global'}</span><span class="sh-cin">${o.ph || 'Message the party\u2026'}</span></div>
      <i class="sh-grip t"></i><i class="sh-grip r"></i><i class="sh-grip tr"></i>`;
  }
  window.shChat = chatBox;

  let S = {}, plate = 'none', roster = 'early', view = 'aldric';
  function settle() {
    S = Object.assign({}, window.SHELL || {});
    if (S.place) Object.assign(A, S.place);
    plate = A.plate || 'none'; roster = ROSTER[A.roster] ? A.roster : 'early'; view = A.view || 'aldric';
  }
  const esc = (s) => String(s == null ? '' : s);
  const face = (h) => `<div class="sh-well"><div class="sh-face sh-f-${h}"></div></div>`;
  const pct = (a) => Math.max(0, Math.min(100, Math.round(100 * a[0] / a[1])));
  const bar = (cls, v, big) => `<div class="m-bar ${big ? '' : 'mpb'}"><i class="${cls}" style="width:${pct(v)}%"></i><span class="t num">${v[0].toLocaleString('en-US')} / ${v[1].toLocaleString('en-US')}</span></div>`;

  function seat(o) {
    if (o.group) return `<div class="sh-grp">${o.group}${o.meta ? `<span class="t-meta">${o.meta}</span>` : ''}</div>`;
    const H = HEROES[o.hero];
    const badge = o.badge ? `<span class="sh-badge">${o.badge}</span>` : '';
    if (o.away || plate === 'town') {
      return `<div class="sh-seat town ${o.cls || ''}">${face(o.hero).replace('</div></div>', '</div>' + badge + '</div>')}<div class="sh-mid">
        <div class="sh-nm"><b>${H.name}</b><span class="sh-lv">${o.lv}</span>${o.rt ? `<span class="sh-rt num">${o.rt}</span>` : ''}</div>
        ${o.hp ? bar('hp', o.hp, false) : ''}
        ${o.doing ? `<div class="sh-st2"><span class="sh-st" style="color:var(--bone0)">${o.doing}</span></div>` : ''}
        <div class="sh-st2"><span class="sh-st ${o.warn ? 'warn' : ''}">${o.st}</span>${o.sup ? `<span class="sh-sup">${o.sup}</span>` : ''}</div>
        ${o.show ? `<div class="sh-show">${o.show}</div>` : ''}</div></div>`;
    }
    return `<div class="sh-seat ${o.cls || ''}">${face(o.hero).replace('</div></div>', '</div>' + badge + '</div>')}<div class="sh-mid">
      <div class="sh-nm"><b>${H.name}</b><span class="sh-role">${H.role}</span><span class="sh-lv">${o.lv}</span>${o.rt ? `<span class="sh-rt num">${o.rt}</span>` : ''}</div>
      ${bar('hp', o.hp, true)}${bar('mp', o.mp, false)}
      <div class="sh-st2"><span class="sh-st ${o.warn ? 'warn' : ''}">${o.st}</span>${o.sup ? `<span class="sh-sup">${o.sup}</span>` : ''}</div></div></div>`;
  }
  function presetRows() {
    const R = ROSTER[roster];
    return ORDER.map((h, i) => ({ hero: h, lv: (plate === 'town' ? 'Level ' : 'Lv ') + R.lv[i], hp: [R.hp[i], R.hp[i]], mp: [R.mp[i], R.mp[i]],
      st: plate === 'town' ? 'In Havora' : 'Hunting', cls: h === view ? 'view' : '' }));
  }

  function build() {
    settle();
    const body = document.body; body.dataset.shPlate = plate;
    const out = [];
    /* top menu and purse */
    const dots = (A.dot || '').split(',').filter(Boolean);
    out.push(`<nav class="sh sh-menu m-window m-steel-plate">${MENU.map((m) => `<div class="sh-mi ${m.id === A.active ? 'on' : ''}">
      <span class="sh-ic"><img src="img/${m.ic}.png" alt="">${m.k ? `<span class="sh-k">${m.k}</span>` : ''}</span><span class="sh-lb">${m.label}</span>${dots.includes(m.id) ? '<i class="sh-dot"></i>' : ''}</div>`).join('')}
      <div class="sh-purse"><i class="sh-coin"></i><span>${esc(A.purse || '0')}</span></div></nav>`);
    /* place banner */
    let facts;
    if ((A.mode || 'town') === 'hunt') {
      const d = (A.depth || '1,1').split(',').map(Number), held = d[0], deep = d[1] || held, drop = d[2];
      let lad = '';
      for (let i = 1; i <= 20; i++) lad += `<i class="${drop && i > held && i <= drop ? 'drop' : i <= held ? 'on' : i <= deep ? 'deep' : ''}"></i>`;
      facts = `<span>Risk <b>${esc(A.risk || 'Steady')}</b></span><i class="sh-cut"></i><span>Depth <b class="num">${held}</b> of 20</span><span class="sh-ladder">${lad}</span><i class="sh-cut"></i>
        <span>Hunting left <b class="num">${esc(A.left || '10 h')}</b></span><span class="sh-plus">+</span>`;
    } else {
      facts = `${A.sub ? `<span>${A.sub}</span><i class="sh-cut"></i>` : ''}<span>Hunting left today <b class="num">${esc(A.left || '10 h')}</b></span>`;
    }
    out.push(`<header class="sh sh-place m-window m-steel-plate"><h1>${esc(A.place || 'Havora')}</h1><div class="sh-facts">${facts}</div></header>`);
    /* party plate */
    if (plate === 'hunt' || plate === 'town') {
      const hd = S.plateHead || (plate === 'hunt' ? { title: 'Your party', meta: 'Aldric leads', right: 'a second' } : { title: 'Your heroes', meta: '4 of 4 open', right: '' });
      const rows = (S.plateRows || presetRows()).map(seat).join('');
      const keyO = `<span class="r-key">O</span>`;
      if (S.plateHtml) out.push(`<aside class="sh sh-plate m-window m-steel-plate">${S.plateHtml}</aside>`); else
      out.push(`<aside class="sh sh-plate m-window m-steel-plate"><div class="sh-hd"><span class="t-section">${hd.title}</span><span class="t-meta">${hd.meta || ''}</span><span class="sp"></span>${hd.right ? `<span class="t-label">${hd.right}</span>` : `<span class="t-label">Heroes</span>${keyO}`}</div>
        ${rows}${S.plateFoot ? `<div class="sh-ft">${S.plateFoot}</div>` : ''}</aside>`);
      if ((A.chat || 'early') !== 'none') {
        const C = CHAT[A.chat] || CHAT.early;
        out.push(`<aside class="sh sh-chat sh-cbox m-window m-steel-plate">${S.chat || chatBox(C.lines, C)}</aside>`);
      }
    } else if (plate === 'rail') {
      const R = ROSTER[roster], rows = S.railRows || ORDER.map((h, i) => ({ hero: h, lv: R.lv[i], hp: [R.hp[i], R.hp[i]], mp: [R.mp[i], R.mp[i]], where: 'town' }));
      out.push(`<aside class="sh sh-rail m-window m-steel-plate"><div class="sh-hd"><span class="t-label">Heroes</span><span class="r-key">O</span></div>
        ${rows.map((o) => `<div class="sh-r1 ${o.hero === view ? 'view' : ''}">${face(o.hero).replace('</div></div>', '</div>' + (o.badge ? `<span class="sh-badge">${o.badge}</span>` : '') + '</div>')}
          <span class="sh-lv">${o.lv}</span><span class="sh-sl"><i class="hp" style="width:${pct(o.hp)}%"></i></span><span class="sh-sl"><i class="mp" style="width:${pct(o.mp || [1, 1])}%"></i></span>
          <span class="sh-pip ${o.warn ? 'warn' : o.where === 'town' ? 'town' : ''}"></span></div>`).join('')}
        <div class="sh-chip"><span>Chat</span><span class="r-key">Enter</span>${S.unread ? `<b>${S.unread} new</b>` : ''}</div></aside>`);
    }
    body.insertAdjacentHTML('beforeend', out.join(''));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
