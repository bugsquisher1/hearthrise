/* The Hunts window's region map: a drawn sheet, a drawing for each hunting ground, names set in type over it so they can be translated.
   WM.mount(el, { region, pick, next, fit(id) -> 'in'|'above'|'out', name(id), show(id), tip(id) -> html, onPick(id) }) then WM.update({...}).
   Places are chart units (520 x 430, src/data/hunt-chart.js); art comes from draw/ (python3 draw/regions.py, draw/places.py). */
const WM = (() => {
  const PAD = 24, CW = 568, CH = 478;
  /* isNew: a place this map proposes; the rest are the game's own. left: the name stands left of the drawing. */
  const P = (id, x, y, isNew, left) => ({ id, x, y, isNew: !!isNew, left: !!left });
  const MAPS = {
    greenhaven: {
      pins: [P('mill_cellar', 110, 318), P('millrace_sewer', 226, 330), P('meadowbrook_thicket', 300, 158), P('wickstead', 372, 294), P('mosslight_glade', 452, 92),
        P('coppercap_warrens', 474, 34, false, true), P('bellstone_cut', 86, 118), P('gallowgate', 200, 170), P('unmarked_catacombs', 284, 338, true)],
      names: [['land', 'Bellstone Ridge', [[150, 74], [230, 70], [320, 74]]], ['land', 'Copper Hill', [[430, -2], [526, -2]], 'end'], ['water', 'The Meadowbrook', [[320, 250], [360, 228], [376, 202], [402, 182], [420, 152]]],
        ['way', 'to the Barrow March', [[420, 251], [524, 251]], 'end'], ['way', 'South Road', [[200, 428], [270, 428]], 'start'], ['town', 'Havora', [[80, 244], [146, 244]], 'end']] },
    barrow_march: {
      pins: [P('hasks_ford', 196, 110), P('the_icehouse', 292, 80), P('the_slake', 372, 256), P('muster_barrows', 128, 242), P('pyre_field', 236, 316), P('krells_hold', 402, 140), P('ash_gardens', 496, 222),
        P('the_tanyards', 294, 176), P('lime_kilns', 470, 330), P('sallow_moss', 440, 380), P('hobbs_fell', 48, 196, true), P('the_saltings', 420, 198, true)],
      names: [['water', 'Hask\u2019s River', [[218, 76], [226, 44], [236, 6]]], ['way', 'from Havora', [[-6, 132], [70, 128]], 'start'], ['land', 'Pine Slope', [[30, 146], [124, 146]]]] },
    morrow_hills: {
      pins: [P('carters_rest', 92, 326, true), P('ox_road', 232, 296, true), P('wyvern_roost', 330, 170, true), P('cobalt_delvings', 176, 170, true), P('charwood', 438, 268, true)],
      names: [['way', 'to Morrow', [[410, 6], [480, 6]], 'start'], ['way', 'from Krell\u2019s Hold', [[-4, 372], [80, 372]], 'start']] } };
  let A = null, S = null, seq = 0;
  const el = (t, c, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; return n; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = (window.HK_PACK && HK_PACK[src]) || src; });

  /** Load the sheets and the drawings once. `base` is the art folder, `index` the drawings' places in it. */
  async function load(base, index) {
    const [places, ...sheets] = await Promise.all([image(base + 'places.png'), ...Object.keys(MAPS).map((r) => image(base + r + '.png'))]);
    A = { places, index, sheet: Object.fromEntries(Object.keys(MAPS).map((r, i) => [r, sheets[i].src])) };
  }
  /* A drawing in its colors, in the pen alone (a ground above the party's Level), or worn back into the paper (outgrown). */
  function place(id, penOnly, faded) {
    const r = A.index[id]; if (!r) return null; const c = canvas(r.w, r.h); c.getContext('2d').drawImage(A.places, r.x, r.y + (penOnly ? A.index._ink : 0), r.w, r.h, 0, 0, r.w, r.h);
    if (faded) { const x = c.getContext('2d'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(203,183,140,.55)'; x.fillRect(0, 0, r.w, r.h); }
    c.className = 'place'; return c;
  }
  /* The picked ground, ringed by hand in red ink: the stroke starts and ends a little apart and swells on the turn. */
  function ring() {
    const c = canvas(72, 56), x = c.getContext('2d');
    for (let a = -2.2; a < 4.35; a += .008) {
      const g = (a + 2.2) / 6.55, k = 1 + (g - .5) * .07 + Math.sin(a * 3) * .012, w = 1 + Math.round(.5 + .55 * Math.sin(a * 1.5 + .6));
      x.fillStyle = w > 1 ? '#8a2a1e' : '#a33c28'; x.fillRect(Math.round(36 + Math.cos(a) * 32.5 * k), Math.round(28 + Math.sin(a) * 24.5 * k), w, w);
    }
    c.className = 'ring'; return c;
  }
  /* The plan's next ground: a small red pennant pinned into the paper. */
  function flag() {
    const c = canvas(13, 17), x = c.getContext('2d'), r = (X, Y, W, H, f) => { x.fillStyle = f; x.fillRect(X, Y, W, H); };
    r(1, 0, 2, 17, '#2a1c14'); r(1, 1, 1, 15, '#b98f48'); [[9, 0], [10, 0], [9, 0], [7, 1], [9, 0], [10, 0], [9, 0]].forEach(([w], i) => { r(3, 1 + i, w, 1, i < 2 ? '#ab4a30' : '#8a2a1e'); r(3 + w, 1 + i, 1, 1, '#3e1216'); });
    r(3, 0, 9, 1, '#3e1216'); r(3, 8, 9, 1, '#3e1216'); c.className = 'flag'; return c;
  }
  /** The legend's mark for a state, drawn as the map draws it. */
  function key(kind) {
    if (kind === 'next') { const c = flag(); c.className = 'wm-key'; c.style.width = '13px'; c.style.height = '17px'; return c; }
    const c = canvas(12, 12), x = c.getContext('2d'), leaf = kind === 'above' ? ['#553a26', '#cbb78e', '#ddcfa8'] : ['#2a1c14', '#5f6c38', '#7c8648'];
    const t = ['...ooooo....', '..ollllmo...', '.ollllmmmo..', 'olllmmmmmmo.', 'ollmmmmmmmo.', '.ommmmmmmo..', '..ooomooo...', '....oo......', '....oo......', '....oo......', '...oooo.....', '............'];
    x.globalAlpha = kind === 'out' ? .5 : 1; t.forEach((s, j) => [...s].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = leaf[ch === 'o' ? 0 : ch === 'm' ? 1 : 2]; x.fillRect(i, j, 1, 1); } }));
    c.className = 'wm-key'; c.style.width = c.style.height = '12px'; if (kind !== 'in') c.style.background = '#cbb78c'; else c.style.background = '#cbb78c'; return c;
  }

  const spline = (p) => p.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const a = p[i - 2] || p[i - 1], b = p[i - 1], d = p[i + 1] || p[i];
    return `C${b[0] + (x - a[0]) / 6} ${b[1] + (y - a[1]) / 6} ${x - (d[0] - b[0]) / 6} ${y - (d[1] - b[1]) / 6} ${x} ${y}`; }).join('');
  function names(m, s) {
    const id = 'wm' + (++seq); return `<svg class="wm-names" aria-hidden="true">${m.names.map(([kind, t, pts, side], i) => {
      const d = spline(pts.map(([x, y]) => [(x + PAD) * s, (y + PAD) * s])), a = side === 'end' ? ['100%', 'end'] : side === 'start' ? ['0%', 'start'] : ['50%', 'middle'];
      return `<path id="${id}-${i}" d="${d}" fill="none"/><text class="${kind}" text-anchor="${a[1]}"><textPath href="#${id}-${i}" startOffset="${a[0]}">${t}</textPath></text>`; }).join('')}</svg>`;
  }
  const clamp = (v, room, size) => (room >= size ? Math.floor((room - size) / 2) : Math.round(Math.min(0, Math.max(room - size, v))));
  function move(x, y) { S.ox = clamp(x, S.sheet.clientWidth, CW * S.s); S.oy = clamp(y, S.sheet.clientHeight, CH * S.s); S.chart.style.transform = `translate(${S.ox}px,${S.oy}px)`; }
  const pinOf = (id) => { for (const r in MAPS) { const p = MAPS[r].pins.find((q) => q.id === id); if (p) return { region: r, p }; } return null; };
  function center() { const at = pinOf(S.o.pick), on = at && at.region === S.o.region; move(S.sheet.clientWidth / 2 - ((on ? at.p.x : 260) + PAD) * S.s, S.sheet.clientHeight / 2 - ((on ? at.p.y + 4 : 215) + PAD) * S.s); }

  function draw() {
    const o = S.o, m = MAPS[o.region]; S.el.style.setProperty('--wm-s', S.s); S.el.classList.toggle('wm-far', S.s === 1); S.chart.innerHTML = '';
    const art = el('img', 'wm-art'); art.alt = ''; art.draggable = false; art.src = A.sheet[o.region]; S.chart.append(art); S.chart.insertAdjacentHTML('beforeend', names(m, S.s));
    for (const p of m.pins.slice().sort((a, b) => a.y - b.y)) {
      if (o.show && !o.show(p.id)) continue; const b = el('button', 'wm-pin'); b.type = 'button'; b.dataset.id = p.id; b.style.left = (p.x + PAD) * S.s + 'px'; b.style.top = (p.y + PAD) * S.s + 'px';
      const label = o.name(p.id); b.setAttribute('aria-label', label); b.append(ring()); const h = el('span', 'hit'), n = el('span', 'n', label); b.append(h, n, flag()); if (p.left) n.classList.add('left'); S.chart.append(b);
      if (o.tip && window.HK && HK.hover) HK.hover(b, () => o.tip(p.id));
    }
    for (const b of S.chart.querySelectorAll('.wm-pin')) { const n = b.lastChild.previousSibling, over = b.offsetLeft + n.offsetWidth / 2 - (CW - 22) * S.s; if (over > 0 && !n.classList.contains('left')) n.style.left = -Math.ceil(over) + 'px'; }  // a name keeps inside the ruled frame
    state();
  }
  function state() {
    for (const b of S.chart.querySelectorAll('.wm-pin')) {
      const id = b.dataset.id, f = S.o.fit(id), sel = id === S.o.pick; b.className = 'wm-pin ' + f + (sel ? ' sel' : '') + (id === S.o.next ? ' next' : ''); b.setAttribute('aria-pressed', sel);
      const old = b.querySelector('.place'), kind = sel || f === 'in' ? 'full' : f; if (old && old.dataset.kind === kind) continue; if (old) old.remove();
      const c = place(id, kind === 'above', kind === 'out'); if (!c) continue; c.dataset.kind = kind; c.style.width = c.width * S.s + 'px'; c.style.height = c.height * S.s + 'px'; c.style.left = -Math.round(c.width / 2) * S.s + 'px'; c.style.top = (19 - c.height) * S.s + 'px'; b.querySelector('.hit').before(c);
    }
  }
  function zoom(s, at) {
    s = Math.max(1, Math.min(2, s)); if (s === S.s) return; const r = S.sheet, x = at ? at[0] : r.clientWidth / 2, y = at ? at[1] : r.clientHeight / 2, u = (x - S.ox) / S.s, v = (y - S.oy) / S.s; S.s = s; draw(); move(x - u * s, y - v * s); buttons();
  }
  const buttons = () => { S.zi.disabled = S.s === 2; S.zo.disabled = S.s === 1; };
  function events() {
    let d = null; const sh = S.sheet, st = S;
    sh.addEventListener('pointerdown', (e) => { if (e.button) return; d = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy, far: false, id: e.pointerId }; });
    sh.addEventListener('pointermove', (e) => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.far && Math.abs(dx) + Math.abs(dy) > 4) { d.far = true; sh.setPointerCapture(d.id); sh.classList.add('drag'); } if (d.far) move(d.ox + dx, d.oy + dy); });
    const up = () => { if (d && d.far) { st.held = true; setTimeout(() => { st.held = false; }); } d = null; sh.classList.remove('drag'); }; sh.addEventListener('pointerup', up); sh.addEventListener('pointercancel', up);
    sh.addEventListener('click', (e) => { const b = e.target.closest('.wm-pin'); if (!b || st.held) return; st.o.onPick(b.dataset.id); });
    sh.addEventListener('wheel', (e) => { e.preventDefault(); const r = sh.getBoundingClientRect(); zoom(e.deltaY < 0 ? 2 : 1, [e.clientX - r.left, e.clientY - r.top]); }, { passive: false });
    sh.addEventListener('focusin', (e) => { const b = e.target.closest('.wm-pin'); if (!b || !b.matches(':focus-visible')) return; const p = pinOf(b.dataset.id).p, x = (p.x + PAD) * st.s + st.ox, y = (p.y + PAD) * st.s + st.oy; if (x < 60 || y < 60 || x > sh.clientWidth - 60 || y > sh.clientHeight - 60) move(sh.clientWidth / 2 - x + st.ox, sh.clientHeight / 2 - y + st.oy); });
  }
  /** Draw the map into `host`, filling it. A window that rebuilds itself mounts again: the zoom level is kept, and the place the map was dragged to while the pick is the same. */
  function mount(host, o) {
    const was = S; const box = el('div', 'wm'), sheet = el('div', 'wm-sheet'), chart = el('div', 'wm-chart'), z = el('div', 'wm-zoom'), zo = el('button', 'out'), zi = el('button', 'in');
    zo.type = zi.type = 'button'; zo.setAttribute('aria-label', 'Zoom Out'); zi.setAttribute('aria-label', 'Zoom In'); z.append(zo, zi); sheet.append(chart); box.append(sheet, z); host.append(box);
    S = { el: box, sheet, chart, zi, zo, o, s: was ? was.s : 2, ox: 0, oy: 0, held: false }; zo.onclick = () => zoom(1); zi.onclick = () => zoom(2); events(); draw(); buttons();
    if (was && was.o.region === o.region && was.o.pick === o.pick) move(was.ox, was.oy); else center();
  }
  /** Change what is picked, planned or shown. A new region or pick brings the ground into view. */
  function update(o) {
    const n = { ...S.o, ...o }, turned = n.region !== S.o.region, moved = n.pick !== S.o.pick; S.o = n; if (turned) draw(); else state(); if (turned || moved) center();
  }
  return { MAPS, load, mount, update, key, place, ring, pinOf };
})();
