/* Prototype shell: the world, the HUD and a small window manager. Screens register with P.screen({...}) (see screens/).
   def: { id, title, key, size: 's'|'m'|'l', menu, tabs(ctx), sub(ctx), css, render(ctx) -> html, on: {act(ctx, el, ev)}, init(stage) -> state,
          help: html, before: {early, advanced} shot names, situations: [[id, label]] }
   ctx: { s (window state), d (P.D[stage]), stage, tab, root, redraw(), open(id, opts), toast(text), close() } */
(function () {
  const P = window.P;
  const G = P.G = { stage: 'advanced', size: '1920', scene: 'town', wins: [], z: 30, chat: false };
  try { Object.assign(G, JSON.parse(sessionStorage.getItem('hr-proto') || '{}')); G.wins = []; } catch (e) {}
  const save = () => { try { sessionStorage.setItem('hr-proto', JSON.stringify({ stage: G.stage, size: G.size, scene: G.scene })); } catch (e) {} };
  const SIZES = { 1920: [1920, 1080], 1366: [1366, 768] };
  const MENU = [
    { id: 'map', label: 'Hunts', ic: 'ic-map', k: 'H' }, { id: 'party', label: 'Party', ic: 'ic-party', k: 'Y' },
    { id: 'inventory', label: 'Inventory', ic: 'ic-bag', k: 'B' }, { id: 'hero', label: 'Character', ic: 'ic-hero', k: 'C' },
    { id: 'roads', label: 'Talents', ic: 'ic-roads', k: 'T' }, { id: 'work', label: 'Work', ic: 'ic-work', k: 'G' },
    { id: 'market', label: 'Market', ic: 'ic-town', k: 'M' }, { id: 'bestiary', label: 'Bestiary', ic: 'ic-book', k: '/' },
    { id: 'settings', label: 'Menu', ic: 'ic-menu', k: 'Esc' },
  ];
  const $ = (s, r) => (r || document).querySelector(s);
  const stage = () => $('#stage');
  P.screen = (def) => { P.screens[def.id] = def; };
  P.d = () => P.D[G.stage];

  /* ---------- layout */
  function fit() {
    const [w, h] = SIZES[G.size], st = stage(), box = $('#fit').getBoundingClientRect();
    st.style.width = w + 'px'; st.style.height = h + 'px'; st.style.setProperty('--W', w + 'px'); st.style.setProperty('--H', h + 'px');
    G.scale = Math.min(box.width / w, box.height / h, 1);
    st.style.transform = 'scale(' + G.scale + ')';
    st.style.left = Math.max(0, (box.width - w * G.scale) / 2) + 'px'; st.style.top = Math.max(0, (box.height - h * G.scale) / 2) + 'px';
    st.classList.toggle('compact', G.size === '1366');
  }
  const wide = () => G.wins.some((w) => P.screens[w.id].size !== 's');

  /* ---------- the reviewer's strip */
  function dev() {
    const front = G.wins.slice().sort((a, b) => b.z - a.z)[0], def = front && P.screens[front.id];
    const sit = def && def.situations ? '<span class="g"><b>' + def.title + ':</b>' + def.situations.map(([id, l]) => '<button data-sit="' + id + '" class="' + (front.s.sit === id ? 'on' : '') + '">' + l + '</button>').join('') + '</span>' : '';
    $('#dev').innerHTML = '<span class="g"><b>Hero</b><button data-stage="early" class="' + (G.stage === 'early' ? 'on' : '') + '">New (Level 6)</button><button data-stage="advanced" class="' + (G.stage === 'advanced' ? 'on' : '') + '">Veteran (Level 60)</button></span>'
      + '<span class="g"><b>Where</b><button data-scene="town" class="' + (G.scene === 'town' ? 'on' : '') + '">Town</button><button data-scene="hunt" class="' + (G.scene === 'hunt' ? 'on' : '') + '">On a hunt</button></span>'
      + '<span class="g"><b>Art</b>' + [['0', 'Current'], ['a', 'A Forged Steel'], ['b', 'B Hearth and Ember'], ['c', 'C Hearthstone']].map((x) => '<button data-dir="' + x[0] + '" class="' + ((G.dir || '0') === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</span>'
      + (G.scene === 'hunt' ? '<span class="g"><b>HUD</b>' + [['bar', 'Compact'], ['ring', 'Circular Gauge'], ['arch', 'Hearth Gauge']].map((x) => '<button data-hudk="' + x[0] + '" class="' + ((G.hud || 'bar') === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</span>' : '')
      + '<span class="g"><b>Screen</b><button data-size="1920" class="' + (G.size === '1920' ? 'on' : '') + '">1920 \u00d7 1080</button><button data-size="1366" class="' + (G.size === '1366' ? 'on' : '') + '">1366 \u00d7 768</button></span>'
      + (G.scene === 'hunt' && P.H ? '<span class="g"><b>Hunt</b><button data-low="0" class="' + (P.H.low ? '' : 'on') + '">Normal</button><button data-low="1" class="' + (P.H.low ? 'on' : '') + '">Low Supplies</button></span>' : '') + sit + '<span class="sp"></span><span>Prototype. Press the menu icons, drag windows by their title, press ? for help text.</span>';
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#dev button'); if (!b) return;
    if (b.dataset.stage) { G.stage = b.dataset.stage; G.wins.forEach((w) => { w.s = init(P.screens[w.id]); }); }
    if (b.dataset.scene) G.scene = b.dataset.scene;
    if (b.dataset.size) G.size = b.dataset.size;
    if (b.dataset.hudk) G.hud = b.dataset.hudk;
    if (b.dataset.dir) { G.dir = b.dataset.dir; P.dirLink(); }
    if (b.dataset.low) P.H.low = b.dataset.low === '1';
    if (b.dataset.sit) { const w = G.wins.slice().sort((a, b2) => b2.z - a.z)[0]; w.s = init(P.screens[w.id], b.dataset.sit); }
    save(); P.all();
  });

  /* ---------- HUD */
  const pct = (a) => Math.max(0, Math.min(100, Math.round(100 * a[0] / a[1])));
  const bar = (cls, v, big) => '<div class="m-bar ' + (big ? '' : 'mpb') + '"><i class="' + cls + '" style="width:' + pct(v) + '%"></i><span class="t num">' + P.fmt(v[0]) + ' / ' + P.fmt(v[1]) + '</span></div>';
  const face = (h) => '<div class="sh-well"><div class="sh-face sh-f-' + h + '"></div></div>';
  function hud() {
    const d = P.d(), st = stage(), hunt = G.scene === 'hunt', rail = wide();
    st.classList.toggle('is-rail', rail);
    const open = new Set(G.wins.map((w) => w.id));
    let h = '<div class="world ' + (hunt ? d.world : 'town') + '"></div>';
    h += '<nav class="sh sh-menu m-window m-steel-plate">' + MENU.map((m) => '<div class="sh-mi ' + (open.has(m.id) ? 'on' : '') + '" data-open="' + m.id + '" title="' + m.label + (m.k ? ' (' + m.k + ')' : '') + '"><span class="sh-ic"><img src="../img/' + m.ic + '.png" alt=""></span><span class="sh-lbk"><span class="sh-lb">' + m.label + '</span><span class="sh-k2">' + m.k + '</span></span></div>').join('')
      + '<div class="sh-purse"><i class="sh-coin"></i><span>' + P.fmt(d.gold) + '</span></div></nav>';
    let facts;
    if (hunt) {
      let lad = ''; for (let i = 1; i <= 20; i++) lad += '<i class="' + (i <= d.depth[0] ? 'on' : i <= d.depth[1] ? 'deep' : '') + '"></i>';
      facts = '<span>Risk <b>' + d.risk + '</b></span><i class="sh-cut"></i><span>Depth <b class="num">' + d.depth[0] + '</b> / 20</span><span class="sh-ladder">' + lad + '</span><i class="sh-cut"></i><span>Hunting Time <b class="num">' + d.huntLeft + '</b></span>';
    } else facts = '<span>The Hearth</span><i class="sh-cut"></i><span>Hunting Time <b class="num">' + d.dayLeft + '</b></span>';
    h += '<header class="sh sh-place m-window m-steel-plate"><h1>' + (hunt ? d.ground : 'Havora') + '</h1><div class="sh-facts">' + facts + '</div></header>';
    if (rail) {
      h += '<aside class="sh sh-rail m-window m-steel-plate"><div class="sh-hd" data-open="heroes" style="cursor:pointer"><span class="t-label">Heroes</span><span class="r-key">O</span></div>'
        + P.HEROES.map((k) => { const o = d.hero[k]; return '<div class="sh-r1 ' + (k === G.view ? 'view' : '') + '" data-view="' + k + '" title="' + P.NAME[k] + '">' + face(k) + '<span class="sh-lv">' + o.lv + '</span><span class="sh-sl"><i class="hp" style="width:' + pct(hunt ? o.hp : [1, 1]) + '%"></i></span><span class="sh-sl"><i class="mp" style="width:' + pct(hunt ? o.mp : [1, 1]) + '%"></i></span></div>'; }).join('') + '</aside>';
    } else {
      h += '<aside class="sh sh-plate m-window m-steel-plate"><div class="sh-hd"><span class="t-section">' + (hunt ? 'Your party' : 'Your heroes') + '</span><span class="sp"></span><span class="t-label" data-open="heroes" style="cursor:pointer">Heroes</span><span class="r-key">O</span></div>'
        + P.HEROES.map((k) => {
          const o = d.hero[k];
          if (!hunt) return '<div class="sh-seat town ' + (k === G.view ? 'view' : '') + '" data-view="' + k + '">' + face(k) + '<div class="sh-mid"><div class="sh-nm"><b>' + P.NAME[k] + '</b><span class="sh-lv">Level ' + o.lv + '</span></div>' + bar('hp', [o.hp[1], o.hp[1]], false) + '<div class="sh-st2"><span class="sh-st">In Havora</span></div></div></div>';
          return '<div class="sh-seat ' + (k === G.view ? 'view' : '') + '" data-view="' + k + '">' + face(k) + '<div class="sh-mid"><div class="sh-nm"><b>' + P.NAME[k] + '</b><span class="sh-role">' + P.ROLE[k] + '</span><span class="sh-lv">Lv ' + o.lv + '</span><span class="sh-rt num" title="' + (o.unit === 'heal' ? 'Healing' : 'Damage') + ' a second">' + o.per + '<small>' + (o.unit === 'heal' ? 'heal/s' : 'dmg/s') + '</small></span></div>'
            + bar('hp', o.hp, true) + bar('mp', o.mp, false) + '<div class="sh-st2"><span class="sh-st">' + o.st + '</span>' + (o.sup ? '<span class="sh-sup">' + o.sup + '</span>' : '') + '</div></div></div>';
        }).join('') + '</aside>';
    }
    h += '<aside class="p-chip m-window m-steel-plate"><span class="t-label">Chat</span><span class="r-key">Enter</span><span class="ln"><b>Corra:</b> Grayjaw is up by the old bridge</span><span class="new">3 new</span></aside>';
    h += '<div id="hudx"></div>';
    $('#hudlayer').innerHTML = h;
    if (hunt && P.huntHud) P.huntHud($('#hudx'));
  }

  /* ---------- windows */
  function init(def, sit) { const s = def.init ? def.init(G.stage, sit) : {}; s.sit = sit || s.sit || (def.situations ? def.situations[0][0] : ''); s.tab = s.tab || (def.tabs ? def.tabs({ s, stage: G.stage, d: P.d() })[0][0] : ''); return s; }
  function ctxOf(w) {
    const def = P.screens[w.id];
    return { s: w.s, d: P.d(), stage: G.stage, compact: G.size === '1366', root: w.shadow, def, view: G.view,
      redraw: () => { draw(w); dev(); }, open: P.open, close: () => P.close(w.id), toast: P.toast, setView: (h) => { G.view = h; P.all(); } };
  }
  function place(w) {
    const def = P.screens[w.id], [W] = SIZES[G.size]; if (def.size === 'l') return;
    const ap = 2, left0 = (wide() ? 88 : 372) + 8, top = G.size === '1366' ? 72 : 84;
    const others = G.wins.filter((o) => o !== w && P.screens[o.id].size !== 'l' && o.el);
    let x = left0;
    if (others.length) { const o = others[others.length - 1]; x = o.x + o.el.offsetWidth + 8; if (x + (w.el.offsetWidth || 560) > W - 4) x = Math.min(o.x + 48, W - (w.el.offsetWidth || 560) - 8); }
    w.x = Math.max(left0, x); w.y = top + (others.length && x < others[others.length - 1].x + 100 ? 40 : 0);
  }
  function draw(w) {
    const def = P.screens[w.id], c = ctxOf(w);
    const tabs = def.tabs ? def.tabs(c) : null, sub = def.sub ? def.sub(c) : '';
    w.el.className = 'pw m-window m-steel-frame sz-' + def.size + (w.z === G.z ? ' front' : '');
    w.el.style.zIndex = w.z; if (def.size !== 'l') { w.el.style.left = w.x + 'px'; w.el.style.top = w.y + 'px'; w.el.style.maxHeight = Math.max(240, SIZES[G.size][1] - w.y - 8) + 'px'; } else w.el.style.maxHeight = '';
    $('.pw-head', w.el).innerHTML = '<h2>' + def.title + '</h2>' + (sub ? '<span class="sub">' + sub + '</span>' : '')
      + (tabs ? '<nav class="r-tabs">' + tabs.map(([id, l, n]) => '<span data-tab="' + id + '" class="' + (w.s.tab === id ? 'on' : '') + '">' + l + (n ? ' <i class="cnt">' + n + '</i>' : '') + '</span>').join('') + '</nav>' : '')
      + '<span class="sp"></span>' + (def.before ? '<button class="hb" data-before="1" title="Show this screen as it was before this pass">Before</button>' : '') + (def.help ? '<button class="hb" data-help="1">?</button>' : '') + '<button class="hb" data-x="1" title="Close (Esc)">\u00d7</button>';
    const keep = w.shadow.querySelector('.scroll'); const sc = keep ? keep.scrollTop : 0;
    w.shadow.innerHTML = '<link rel="stylesheet" href="../materials.css"><link rel="stylesheet" href="../shell.css">' + (G.dir && G.dir !== '0' ? '<link rel="stylesheet" href="../dir-' + G.dir + '.css">' : '') + '<style>:host{display:block}*{box-sizing:border-box;margin:0;padding:0}button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}img{image-rendering:pixelated}[data-act]{cursor:pointer}'
      + '.pad{padding:calc(4*var(--ap)) calc(6*var(--ap)) calc(6*var(--ap))}.hl{display:flex;align-items:center;gap:calc(6*var(--ap));padding:calc(3*var(--ap)) 0}.hl .t-headline{flex:1}.warn{color:var(--torch0);font-weight:700}.good{color:var(--leaf5);font-weight:700}.kv{display:grid;grid-template-columns:1fr auto;gap:calc(1.5*var(--ap)) calc(6*var(--ap));align-items:baseline}.kv .v{text-align:right}'
      + (def.css || '') + '</style>' + def.render(c) + (w.help ? '<div class="pw-help"><h3>Help</h3>' + def.help + '</div>' : '');
    const k2 = w.shadow.querySelector('.scroll'); if (k2) k2.scrollTop = sc;
    if (def.after) def.after(c);
  }
  P.open = (id, opts) => {
    const def = P.screens[id]; if (!def) { P.toast('Not available in the prototype'); return; }
    let w = G.wins.find((x) => x.id === id);
    if (w && !opts) { P.close(id); return; }
    if (!w) {
      if (def.size === 'l') G.wins.slice().forEach((o) => P.close(o.id, true)); else G.wins.filter((o) => P.screens[o.id].size === 'l').forEach((o) => P.close(o.id, true));
      if (G.size === '1366' && def.size === 'm') G.wins.filter((o) => P.screens[o.id].size === 'm').forEach((o) => P.close(o.id, true));
      w = { id, s: init(def, opts && opts.sit) }; G.wins.push(w);
      w.el = document.createElement('section'); w.el.innerHTML = '<header class="pw-head"></header><div class="pw-body"></div>'; w.el.dataset.id = id;
      w.shadow = $('.pw-body', w.el).attachShadow({ mode: 'open' });
      $('#winlayer').appendChild(w.el);
      w.shadow.addEventListener('click', (e) => { const a = e.target.closest('[data-act]'); if (!a) return; const d2 = P.screens[id]; const f = d2.on && d2.on[a.dataset.act]; if (f) { f.call(d2.on, ctxOf(w), a, e); } });
      w.shadow.addEventListener('input', (e) => { const a = e.target.closest('[data-in]'); if (!a) return; const d2 = P.screens[id]; const f = d2.on && d2.on[a.dataset.in]; if (f) f.call(d2.on, ctxOf(w), a, e); });
    }
    if (opts) Object.assign(w.s, opts);
    w.z = ++G.z; w.el.className = 'pw m-window m-steel-frame sz-' + def.size; hud(); place(w); P.wins(); dev();
  };
  P.close = (id, quiet) => { const i = G.wins.findIndex((x) => x.id === id); if (i < 0) return; G.wins[i].el.remove(); G.wins.splice(i, 1); if (!quiet) { hud(); P.wins(); dev(); } };
  P.wins = () => G.wins.forEach(draw);
  P.all = () => { fit(); hud(); G.wins.forEach((w) => { if (w.x == null) place(w); }); P.wins(); dev(); };
  P.toast = (t) => { const o = $('.p-toast'); if (o) o.remove(); const e = document.createElement('div'); e.className = 'p-toast'; e.innerHTML = t; stage().appendChild(e); clearTimeout(P._t); P._t = setTimeout(() => e.remove(), 3200); };
  P.before = (name) => { const e = document.createElement('div'); e.className = 'p-before'; e.innerHTML = '<span>Before this pass (press to close)</span><img src="../before/' + name + '.jpg" alt="">'; e.onclick = () => e.remove(); stage().appendChild(e); };

  /* ---------- input */
  function wire() {
    const st = stage();
    st.addEventListener('click', (e) => {
      const o = e.target.closest('[data-open]'); if (o) { P.open(o.dataset.open); return; }
      const v = e.target.closest('[data-view]'); if (v) { G.view = v.dataset.view; P.all(); return; }
      const hb = e.target.closest('.pw-head [data-x],.pw-head [data-help],.pw-head [data-before],.pw-head [data-tab]');
      if (hb) {
        const w = G.wins.find((x) => x.el === hb.closest('.pw')), def = P.screens[w.id];
        if (hb.dataset.x) P.close(w.id); else if (hb.dataset.help) { w.help = !w.help; draw(w); } else if (hb.dataset.tab) { w.s.tab = hb.dataset.tab; draw(w); }
        else if (hb.dataset.before) P.before(typeof def.before === 'function' ? def.before(ctxOf(w)) : def.before[G.stage] || def.before.early);
        return;
      }
      const hx = e.target.closest('[data-hud]'); if (hx && P.huntOn) P.huntOn(hx, e);
    });
    let drag = null;
    st.addEventListener('pointerdown', (e) => {
      const pw = e.target.closest('.pw'); if (!pw) return; const w = G.wins.find((x) => x.el === pw);
      if (w.z !== G.z) { w.z = ++G.z; G.wins.forEach((o) => { o.el.style.zIndex = o.z; o.el.classList.toggle('front', o === w); }); dev(); }
      if (!e.target.closest('.pw-head') || e.target.closest('button,[data-tab]') || P.screens[w.id].size === 'l') return;
      drag = { w, x: e.clientX, y: e.clientY, x0: w.x, y0: w.y }; pw.setPointerCapture(e.pointerId);
    });
    st.addEventListener('pointermove', (e) => { if (!drag) return; const [W, H] = SIZES[G.size]; drag.w.x = Math.max(-200, Math.min(W - 120, drag.x0 + (e.clientX - drag.x) / G.scale)); drag.w.y = Math.max(0, Math.min(H - 60, drag.y0 + (e.clientY - drag.y) / G.scale)); drag.w.el.style.left = drag.w.x + 'px'; drag.w.el.style.top = drag.w.y + 'px'; });
    st.addEventListener('pointerup', () => { drag = null; });
    document.addEventListener('keydown', (e) => {
      if (e.target.closest && e.target.closest('input,textarea')) return; if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { const w = G.wins.slice().sort((a, b) => b.z - a.z)[0]; if (w) P.close(w.id); return; }
      const k = e.key.length === 1 ? e.key.toUpperCase() : e.key; const m = MENU.find((x) => x.k === k) || (k === 'O' ? { id: 'heroes' } : k === 'P' ? { id: 'prep' } : k === 'L' ? { id: 'report' } : null);
      if (m && P.screens[m.id]) P.open(m.id);
    });
    window.addEventListener('resize', fit);
  }
  P.dirLink = () => { let l = document.getElementById('dirlink'); if (!l) { l = document.createElement('link'); l.id = 'dirlink'; l.rel = 'stylesheet'; document.head.appendChild(l); } if (G.dir && G.dir !== '0') l.href = '../dir-' + G.dir + '.css'; else l.removeAttribute('href'); };
  P.boot = () => {
    G.view = G.view || 'maela';
    stage().innerHTML = '<div id="hudlayer"></div><div id="winlayer"></div>';
    wire(); P.all();
    const want = (location.hash || '').slice(1); P.open(want && P.screens[want] ? want : 'inventory');
  };
})();
