/* The Hunts window's region map: terrain on parchment cut to the window, a drawing for each hunting ground, names set in type over it.
   It opens on the whole region and zooms to twice that. A drawing is in the pen alone until the party has hunted there, then in color.
   A ground whose last Depth was reached (crowned) carries a small seal before its name.
   WM.mount(el, { region, pick, next, fit(id) -> 'in'|'above'|'out', seen(id), crowned(id), name(id), show(id), tip(id) -> html, onPick(id) }) then WM.update({...}).
   Places are chart units (520 x 430, src/data/hunt-chart.js); art comes from draw/ (python3 draw/regions.py, draw/places.py). */
const WM = (() => {
  const EDGE = 24, BLEED = 64, FRAME = 14, SIZES = { s: [564, 456], t: [564, 590], m: [692, 593], n: [768, 686], l: [980, 930] };  // as in draw/regions.py
  /* isNew: a place this map proposes; the rest are the game's own. */
  const P = (id, x, y, isNew) => ({ id, x, y, isNew: !!isNew });
  const MAPS = {
    greenhaven: { town: [172, 250],
      pins: [P('mill_cellar', 110, 318), P('millrace_sewer', 226, 330), P('meadowbrook_thicket', 300, 158), P('wickstead', 372, 294), P('mosslight_glade', 452, 92),
        P('coppercap_warrens', 474, 34), P('bellstone_cut', 86, 118), P('gallowgate', 200, 170), P('unmarked_catacombs', 284, 338, true)],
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

  /** Load the paper and the drawings once. `base` is the art folder, `index` the drawings' places in it. A region's sheet loads when it is first shown. */
  async function load(base, index) {
    const [paper, places] = await Promise.all([image(base + 'paper.png'), image(base + 'places.png')]); A = { base, paper, places, index, sheets: {} };
  }
  const sheet = (region, z) => { const k = region + '-' + z; return A.sheets[k] || (A.sheets[k] = image(A.base + k + '.png')); };

  /* The largest sheet that fits the box, laid in its middle; the paper is the box itself, so no border is ever left bare. */
  function lay(region, w, h) {
    const z = ['l', 'n', 'm', 't', 's'].find((k) => SIZES[k][0] <= w + 4 && SIZES[k][1] <= h + 4) || 's', [sw, sh] = SIZES[z], W = Math.max(w, sw), H = Math.max(h, sh);
    return { z, W, H, kx: (sw - 2 * EDGE) / 520, ky: (sh - 2 * EDGE) / 430, x0: Math.floor((W - sw) / 2) + EDGE, y0: Math.floor((H - sh) / 2) + EDGE, fixed: MAPS[region].pins.map((p) => [p.x, p.y]).concat(MAPS[region].town ? [MAPS[region].town] : []) };
  }
  /* Chart units to the map's px: distances stretch with the size, except close to a ground or the town, whose drawings do not. */
  function at(L, x, y) {
    const [a, b] = L.fixed.reduce((p, q) => (Math.hypot(x - q[0], y - q[1]) < Math.hypot(x - p[0], y - p[1]) ? q : p)); let t = Math.min(1, Math.max(0, (46 - Math.hypot(x - a, y - b)) / 24)); t = t * t * (3 - 2 * t);
    return [Math.round(L.x0 + x * L.kx + (1 - L.kx) * (x - a) * t), Math.round(L.y0 + y * L.ky + (1 - L.ky) * (y - b) * t)];
  }
  const rand = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  /* Parchment at the box's size, its worn edge, the terrain, and the ruled frame with its degree marks. */
  function ground(L, terrain) {
    const { W, H } = L, c = canvas(W, H), x = c.getContext('2d'), ink = (X, Y, w, h, f) => { x.fillStyle = f; x.fillRect(X, Y, w, h); };
    for (let X = 0; X < W; X += A.paper.width) for (let Y = 0; Y < H; Y += A.paper.height) x.drawImage(A.paper, X, Y);
    x.save(); x.beginPath(); x.rect(FRAME, FRAME, W - 2 * FRAME, H - 2 * FRAME); x.clip(); x.drawImage(terrain, L.x0 - EDGE - BLEED, L.y0 - EDGE - BLEED); x.restore();
    for (let side = 0; side < 4; side++) { const n = side % 2 ? H : W, m = side % 2 ? W : H; let d = 1; for (let i = 0; i < n; i++) { if (i % 3 === 0) d = Math.max(0, Math.min(3, d + Math.round(rand(i + side * 999) * 2.4 - 1.2)));
      [['#a88457', d + 2], ['#8a6440', d + 1], ['#6e4c30', d ? 1 : 0]].forEach(([f, t]) => { const p = side > 1 ? m - t : 0; side % 2 ? ink(p, i, t, 1, f) : ink(i, p, 1, t, f); }); } }
    for (const k of [8, 12]) { const f = k === 8 ? '#6e4c30' : '#8a6440', w = W - 2 * k, h = H - 2 * k; for (let i = 0; i < w; i++) { if (rand(i + k) > .03) ink(k + i, k, 1, 1, f); if (rand(i + k * 9) > .03) ink(k + i, H - 1 - k, 1, 1, f); } for (let i = 0; i < h; i++) { if (rand(i + k * 5) > .03) ink(k, k + i, 1, 1, f); if (rand(i + k * 7) > .03) ink(W - 1 - k, k + i, 1, 1, f); } }
    for (let i = 13; i < W - 13; i++) if (Math.floor((i - 13) / 20) % 2 === 0) { ink(i, 10, 1, 1, '#8a6440'); ink(i, H - 11, 1, 1, '#8a6440'); } for (let i = 13; i < H - 13; i++) if (Math.floor((i - 13) / 20) % 2 === 0) { ink(10, i, 1, 1, '#8a6440'); ink(W - 11, i, 1, 1, '#8a6440'); }
    c.className = 'wm-art';
    const t = canvas(Math.ceil(W / 4), Math.ceil(H / 4)), y = t.getContext('2d'); y.drawImage(terrain, (L.x0 - EDGE - BLEED) / 4, (L.y0 - EDGE - BLEED) / 4, terrain.width / 4, terrain.height / 4); c.dense = y.getImageData(0, 0, t.width, t.height); return c;  // how much is drawn where: names look for bare paper
  }
  /* A ground's drawing: in its colors, or in the pen alone until the party has hunted there. */
  function place(id, seen) {
    const r = A.index[id]; if (!r) return null; const c = canvas(r.w, r.h); c.getContext('2d').drawImage(A.places, r.x, r.y + (seen ? 0 : A.index._ink), r.w, r.h, 0, 0, r.w, r.h); c.className = 'place'; return c;
  }
  /* The first hunt there: the color soaks into the drawing. */
  function soak(c, id) {
    const full = place(id, true).getContext('2d').getImageData(0, 0, c.width, c.height), x = c.getContext('2d'), now = x.getImageData(0, 0, c.width, c.height); let k = 0;
    const step = () => { k += .07; for (let i = 0; i < c.width * c.height; i++) { const X = i % c.width - c.width / 2, Y = Math.floor(i / c.width) - c.height * .7; if (Math.hypot(X, Y) / c.width * .8 + rand(i) * .3 < k) for (let j = 0; j < 4; j++) now.data[i * 4 + j] = full.data[i * 4 + j]; } x.putImageData(now, 0, 0); if (k < 1.15 && c.isConnected) setTimeout(step, 60); }; step();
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
  /* Depth 20 Reached: a gold seal round a flame, set before the ground's name so the two find room as one. */
  const SEAL = [{ o: '#17110b', G: '#f0c868', g: '#b98f48', d: '#7a5a2c', k: '#1c1512', F: '#c8481e', Y: '#f0a04a', W: '#fff0c4' }, '...ooooo...', '..oGGGGGo..', '.oGkkFkkgo.', 'oGkkFFkkkgo', 'oGkkFYFkkgo', 'oGkFYYFFkgo', 'oGkFYWYFkgo', 'ogkkFWFkkdo', '.ogkkkkkdo.', '..oggdddo..', '...oodoo...', '....odo....', '.....o.....'];
  function seal() {
    const [ink, ...rows] = SEAL, c = canvas(11, 13), x = c.getContext('2d'); rows.forEach((s, j) => [...s].forEach((ch, i) => { if (ink[ch]) { x.fillStyle = ink[ch]; x.fillRect(i, j, 1, 1); } })); c.className = 'seal'; return c;
  }
  /** The legend's mark for a state, drawn as the map draws it: 'seen', 'unseen', 'above', 'next' or 'crowned'. */
  function key(kind) {
    if (kind === 'crowned') { const c = seal(); c.className = 'wm-key'; c.style.width = '11px'; c.style.height = '13px'; return c; }
    if (kind === 'next') { const c = flag(); c.className = 'wm-key'; c.style.width = '13px'; c.style.height = '17px'; return c; }
    const c = canvas(kind === 'above' ? 18 : 14, 14), x = c.getContext('2d'); x.fillStyle = '#cbb78c'; x.fillRect(0, 0, c.width, 14);
    if (kind === 'above') { x.fillStyle = '#93301f'; ['........', '..#.....', '.#.#.##.', '.###.#.#', '.#.#.#.#', '.#.#.##.'].forEach((s, j) => [...s].forEach((ch, i) => { if (ch === '#') x.fillRect(i * 2, j * 2 + 1, 2, 2); })); }
    else { const leaf = kind === 'seen' ? ['#2a1c14', '#5f6c38', '#7c8648'] : ['#553a26', '#cbb78e', '#e0d0aa'];
      ['...ooooo....', '..ollllmo...', '.ollllmmmo..', 'olllmmmmmmo.', 'ollmmmmmmmo.', '.ommmmmmmo..', '..ooomooo...', '....oo......', '....oo......', '....oo......', '...oooo.....'].forEach((s, j) => [...s].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = leaf[ch === 'o' ? 0 : ch === 'm' ? 1 : 2]; x.fillRect(i + 1, j + 2, 1, 1); } })); }
    c.className = 'wm-key'; c.style.width = c.width + 'px'; c.style.height = '14px'; return c;
  }

  const spline = (p) => p.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const a = p[i - 2] || p[i - 1], b = p[i - 1], d = p[i + 1] || p[i];
    return `C${b[0] + (x - a[0]) / 6} ${b[1] + (y - a[1]) / 6} ${x - (d[0] - b[0]) / 6} ${y - (d[1] - b[1]) / 6} ${x} ${y}`; }).join('');
  function names(m, L, s) {
    const id = 'wm' + (++seq); return `<svg class="wm-names" aria-hidden="true">${m.names.map(([kind, t, pts, side], i) => {
      const d = spline(pts.map(([x, y]) => at(L, x, y).map((v) => v * s))), a = side === 'end' ? ['100%', 'end'] : side === 'start' ? ['0%', 'start'] : ['50%', 'middle'];
      return `<g><path id="${id}-${i}" d="${d}" fill="none"/><text class="${kind}" text-anchor="${a[1]}"><textPath href="#${id}-${i}" startOffset="${a[0]}">${t}</textPath></text></g>`; }).join('')}</svg>`;
  }
  /* Every name finds its own room: under its drawing if that is free, else beside or over it. Places on the land give way to hunting grounds, and
     one that finds no room is left off at that zoom. The pick never moves a name. */
  function settle() {
    const s = S.s, L = S.L, box = [0, 0, L.W * s, L.H * s], hit = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), out = (a) => (a[0] < 17 * s || a[1] < 15 * s || a[2] > box[2] - 17 * s || a[3] > box[3] - 15 * s ? 1 : 0);
    const pins = [...S.chart.querySelectorAll('.wm-pin')].map((b) => { const r = A.index[b.dataset.id] || { w: 44, h: 40 }, n = b.querySelector('.n'), x = b.offsetLeft, y = b.offsetTop; return { n, x, y, w: n.offsetWidth, h: n.offsetHeight, art: [x - r.w / 2 * s, y + (19 - r.h) * s, x + r.w / 2 * s, y + 19 * s] }; });
    const fixed = s === 1 ? [[box[2] - 86, box[3] - 38, box[2], box[3]], [0, 0, 22, 22], [box[2] - 22, 0, box[2], 22], [0, box[3] - 22, 22, box[3]]] : [];
    const D = S.art && S.art.isConnected ? S.art.dense : null, busy = (q) => { if (!D) return 0; let v = 0, k = 0; for (let y = Math.max(0, Math.floor(q[1] / s / 4)); y <= Math.min(D.height - 1, q[3] / s / 4); y++) for (let x = Math.max(0, Math.floor(q[0] / s / 4)); x <= Math.min(D.width - 1, q[2] / s / 4); x++) { v += D.data[(y * D.width + x) * 4 + 3]; k++; } return k ? v / k / 255 : 0; };
    for (const p of pins) {
      const { x, y, w, h, art: a } = p, spots = []; const put = (l, t, cost) => { const q = [l - 2, t - 2, l + w + 2, t + h + 2]; spots.push({ l, t, cost: cost + busy(q) * 20, r: q }); };
      for (const dx of [0, -.25, .25, -.45, .45]) put(x - w / 2 + dx * w, y + 20 * s, Math.abs(dx) * 8);
      for (const dy of [6, 12, 18]) put(x - w / 2, y + 20 * s + dy, 4 + dy / 6); for (const t of [-6, 4, -16]) { put(a[2] + 3, y + t * s, 7); put(a[0] - w - 3, y + t * s, 7); } for (const dx of [0, -.3, .3]) put(x - w / 2 + dx * w, a[1] - h - 2, 16 + Math.abs(dx) * 8); p.spots = spots; p.at = spots[0];
    }
    const cost = (p, q) => { let c = q.cost + out(q.r) * 4000; for (const f of fixed) c += hit(q.r, f) * 6; for (const o of pins) { if (o !== p) c += hit(q.r, o.at.r) * 20; c += hit(q.r, o.art) * (o === p ? 3 : 5); } return c; };
    for (let k = 0; k < 6; k++) for (const p of pins) p.at = p.spots.reduce((a, b) => (cost(p, b) < cost(p, a) ? b : a));
    for (const p of pins) { p.n.style.left = Math.round(p.at.l - p.x) + 'px'; p.n.style.top = Math.round(p.at.t - p.y) + 'px'; }
    const taken = pins.flatMap((p) => [p.at.r, p.art]).concat(fixed);
    for (const g of S.chart.querySelectorAll('.wm-names g')) {
      const t = g.querySelector('text'), town = t.classList.contains('town'), n = t.textContent.length, R = []; for (let i = 0; i < n; i++) { const e = t.getExtentOfChar(i); R.push([e.x, e.y, e.x + e.width, e.y + e.height]); }
      let best = null; for (const [dx, dy] of [[0, 0], [0, -10], [0, 10], [-16, 0], [16, 0], [0, -20], [0, 20], [-30, 0], [30, 0], [-24, -14], [24, -14], [-24, 14], [24, 14], [-50, 0], [50, 0], [0, 34], [0, -34]]) { if (dx * dx + dy * dy > 700 && t.classList.contains('water')) continue; let c = 0; for (const q of R) { const m = [q[0] + dx, q[1] + dy, q[2] + dx, q[3] + dy]; c += out(m) * 99; for (const f of taken) c += hit(m, f); } if (!best || c < best.c) best = { c, dx, dy }; if (!c) break; }
      g.setAttribute('transform', `translate(${best.dx} ${best.dy})`); g.style.display = best.c > 6 && !town ? 'none' : ''; if (best.c <= 6 || town) for (const q of R) taken.push([q[0] + best.dx, q[1] + best.dy, q[2] + best.dx, q[3] + best.dy]);
    }
  }
  const clamp = (v, room, size) => Math.round(Math.min(0, Math.max(room - size, v)));
  function move(x, y) { S.ox = clamp(x, S.sheet.clientWidth, S.L.W * S.s); S.oy = clamp(y, S.sheet.clientHeight, S.L.H * S.s); S.chart.style.transform = `translate(${S.ox}px,${S.oy}px)`; }
  const pinOf = (id) => { for (const r in MAPS) { const p = MAPS[r].pins.find((q) => q.id === id); if (p) return { region: r, p }; } return null; };
  function center() { const q = pinOf(S.o.pick), on = q && q.region === S.o.region, [x, y] = on ? at(S.L, q.p.x, q.p.y) : [S.L.W / 2, S.L.H / 2]; move(S.sheet.clientWidth / 2 - x * S.s, S.sheet.clientHeight / 2 - y * S.s); }

  function draw() {
    const o = S.o, m = MAPS[o.region], s = S.s, L = S.L = lay(o.region, S.sheet.clientWidth, S.sheet.clientHeight), st = S; S.el.style.setProperty('--wm-s', s); S.el.classList.toggle('wm-far', s === 1); S.el.classList.toggle('wm-large', L.z === 'n' || L.z === 'l'); S.chart.innerHTML = ''; S.chart.style.width = L.W * s + 'px'; S.chart.style.height = L.H * s + 'px';
    const k = o.region + L.z + L.W + 'x' + L.H; if (S.art && S.art.k === k) S.chart.append(S.art); else sheet(o.region, L.z).then((t) => { if (S !== st || st.L !== L) return; st.art = ground(L, t); st.art.k = k; st.chart.prepend(st.art); settle(); });
    S.chart.insertAdjacentHTML('beforeend', names(m, L, s));
    for (const p of m.pins.slice().sort((a, b) => a.y - b.y)) {
      if (o.show && !o.show(p.id)) continue; const [x, y] = at(L, p.x, p.y), b = el('button', 'wm-pin'); b.type = 'button'; b.dataset.id = p.id; b.style.left = x * s + 'px'; b.style.top = y * s + 'px';
      const label = o.name(p.id); b.setAttribute('aria-label', label); b.append(ring(), el('span', 'hit'), el('span', 'n', label), flag()); if (o.crowned && o.crowned(p.id)) b.querySelector('.n').prepend(seal()); S.chart.append(b);
      if (o.tip && window.HK && HK.hover) HK.hover(b, () => S.o.tip(p.id));
    }
    state(); settle(); if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(() => { if (S === st && st.L === L) settle(); });
  }
  function state() {
    for (const b of S.chart.querySelectorAll('.wm-pin')) {
      const id = b.dataset.id, sel = id === S.o.pick, seen = !S.o.seen || !!S.o.seen(id); b.className = 'wm-pin ' + S.o.fit(id) + (seen ? '' : ' unseen') + (sel ? ' sel' : '') + (id === S.o.next ? ' next' : ''); b.setAttribute('aria-pressed', sel);
      const old = b.querySelector('.place'); if (old && old.dataset.seen === String(seen)) continue;
      if (old && seen && !matchMedia('(prefers-reduced-motion: reduce)').matches) { old.dataset.seen = 'true'; soak(old, id); continue; } if (old) old.remove();
      const c = place(id, seen); if (!c) continue; c.dataset.seen = seen; c.style.width = c.width * S.s + 'px'; c.style.height = c.height * S.s + 'px'; c.style.left = -Math.round(c.width / 2) * S.s + 'px'; c.style.top = (19 - c.height) * S.s + 'px'; b.querySelector('.hit').before(c);
    }
  }
  function zoom(s, p) {
    s = Math.max(1, Math.min(2, s)); if (s === S.s) return; const r = S.sheet, x = p ? p[0] : r.clientWidth / 2, y = p ? p[1] : r.clientHeight / 2, u = (x - S.ox) / S.s, v = (y - S.oy) / S.s; S.s = s; draw(); if (!p && s === 2) center(); else move(x - u * s, y - v * s); buttons();
  }
  const buttons = () => { S.zi.disabled = S.s === 2; S.zo.disabled = S.s === 1; };
  function events() {
    let d = null; const sh = S.sheet, st = S;
    sh.addEventListener('pointerdown', (e) => { if (e.button) return; d = { x: e.clientX, y: e.clientY, ox: st.ox, oy: st.oy, far: false, id: e.pointerId }; });
    sh.addEventListener('pointermove', (e) => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.far && Math.abs(dx) + Math.abs(dy) > 4) { d.far = true; sh.setPointerCapture(d.id); sh.classList.add('drag'); } if (d.far) move(d.ox + dx, d.oy + dy); });
    const up = () => { if (d && d.far) { st.held = true; setTimeout(() => { st.held = false; }); } d = null; sh.classList.remove('drag'); }; sh.addEventListener('pointerup', up); sh.addEventListener('pointercancel', up);
    sh.addEventListener('click', (e) => { const b = e.target.closest('.wm-pin'); if (!b || st.held) return; st.o.onPick(b.dataset.id); });
    sh.addEventListener('wheel', (e) => { e.preventDefault(); const r = sh.getBoundingClientRect(); zoom(e.deltaY < 0 ? 2 : 1, [e.clientX - r.left, e.clientY - r.top]); }, { passive: false });
    sh.addEventListener('focusin', (e) => { const b = e.target.closest('.wm-pin'); if (!b || !b.matches(':focus-visible')) return; const x = b.offsetLeft + st.ox, y = b.offsetTop + st.oy; if (x < 60 || y < 60 || x > sh.clientWidth - 60 || y > sh.clientHeight - 60) move(sh.clientWidth / 2 - b.offsetLeft, sh.clientHeight / 2 - b.offsetTop); });
    let w = sh.clientWidth, h = sh.clientHeight; new ResizeObserver(() => { if (S !== st || !sh.clientWidth || (sh.clientWidth === w && sh.clientHeight === h)) return; w = sh.clientWidth; h = sh.clientHeight; draw(); center(); }).observe(sh);
  }
  /** Draw the map into `host`, filling it. A window that rebuilds itself mounts again: the zoom level is kept, and the place the map was dragged to while the pick is the same. */
  function mount(host, o) {
    const was = S; const box = el('div', 'wm'), sheet = el('div', 'wm-sheet'), chart = el('div', 'wm-chart'), z = el('div', 'wm-zoom'), zo = el('button', 'out'), zi = el('button', 'in');
    zo.type = zi.type = 'button'; zo.setAttribute('aria-label', 'Zoom Out'); zi.setAttribute('aria-label', 'Zoom In'); z.append(zo, zi); sheet.append(chart); box.append(sheet, z); host.append(box);
    S = { el: box, sheet, chart, zi, zo, o, s: was ? was.s : 1, art: was && was.art, ox: 0, oy: 0, held: false }; zo.onclick = () => zoom(1); zi.onclick = () => zoom(2); events(); draw(); buttons();
    if (was && was.o.region === o.region && was.o.pick === o.pick) move(was.ox, was.oy); else center();
  }
  /** Change what is picked, planned or shown. A new region or pick brings the ground into view. */
  function update(o) {
    const n = { ...S.o, ...o }, turned = n.region !== S.o.region || (o.show && [...S.chart.querySelectorAll('.wm-pin')].length !== MAPS[n.region].pins.filter((p) => o.show(p.id)).length), moved = n.pick !== S.o.pick, won = [...S.chart.querySelectorAll('.wm-pin')].some((b) => !!b.querySelector('.seal') !== !!(n.crowned && n.crowned(b.dataset.id))); S.o = n; if (turned || won) draw(); else state(); if (turned || (moved && S.s > 1)) center();
  }
  return { MAPS, load, mount, update, key, place, ring, seal, pinOf };
})();
