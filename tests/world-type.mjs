#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/world-type.mjs — THE WORLD'S WORDS ARE PIXEL TYPE ON ITS ART GRID, NEVER UNDER 12 PX (visual program #5, type;
//   lane/visual-type 2026-12-10).
//
//   node tests/world-type.mjs                              the rules
//   node tests/world-type.mjs --mutate [--only <words>]    every planted defect must turn a rule RED
//   node tests/world-type.mjs --sheet <out.png>            every glyph of every face at x3 on the charcoal ground, for review (no verdict)
//
// ci-step: client-guards | World type - names, damage and words drawn in the World's pixel type, whole scales, never under 12 px
// ci-run: node tests/world-type.mjs
// ci-run: node tools/mutant-gate.mjs node tests/world-type.mjs --mutate
//
// mutant-anchors: src/world/render/speech.js src/data/world/world-type.js src/render/world-type.js src/world/render/canvas-backend.js src/app/hero-create.js src/world/core/plates.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// On the real modules (src/data/world/world-type.js, src/render/world-type.js, src/world/render/canvas-backend.js over a fake canvas,
// src/app/hero-create.js previewPlate), no browser:
//   WT-FACES    every glyph is rows of one width, '#' and '.', none blank, no taller than its face; figures, capitals and plain lowercase
//               stand on the face's baseline and plain lowercase tops at the x-height, so a line never wobbles
//   WT-COVER    every word the World can show is in the plate face: a hero's name and title (the server's rules), a peer's plate, every
//               monster, item, loot line, ability source, hunt, home deed, boss shout and sign; every number a float or the bleed badge
//               prints is in the bold figures, a heavy blow's in the big ones
//   WT-SPEECH   a townsperson's bubble (src/world/render/speech.js) stays on the canvas and clear of the zoom buttons on its right edge
//   WT-RING     a line's raster is its measured size, its ink every glyph's and only theirs, ringed on all 8 sides of every inked pixel
//               and nowhere else; a text the face lacks a letter of measures 0 and rasters nothing
//   WT-FLOOR    typeScale is the least whole scale at or over the World's zoom that stands a face's rows 12 CSS px tall, at every zoom
//               and display scale
//   WT-DRAW     the drawer copies a line at a whole scale with smoothing off (and back as it was after), in the caller's colors only (no
//               line color, no ring), never under the floor whatever zoom it is handed, a line painted once; a text it lacks draws nothing
//   WT-STACK    two floats never print over each other (src/world/core/plates.js stackFloats): the newest keeps its spot, an older one
//               it touches stands on its top, the oldest of a burst on top of all; touching edges and floats clear of each other stay put;
//               none is ever pushed down. Nor over a name plate (qa-late-1211 a: "16" printed on the H of "Hollis"): a float that
//               touches a laid plate stands on its top, a burst over one stands as a column on it, a plate never moves
//   WT-PLACE    floats in a crowded fight (src/world/core/plates.js placeFloats, owner 2026-12-26): the first stands over the middle of its
//               body, a burst to either side, then the nearest clear place, never low on the next body; air between any two, none on a
//               name or on another body's health bar while another place is clear, and none moves once placed, on the World's canvas too
//   WT-BUDGET   no more floats than the budget (src/world/core/plates.js budgetFloats, ART_DIRECTION 11; qa-mid-1211 g: a four-hero
//               fight stood five numbers on one monster): 3 over a unit and 8 on screen, a big one (a Level) kept before a heavy blow and
//               a heavy blow before a light one, then the latest; a float over no unit counts to the screen alone; the World's canvas
//               draws six blows over one monster as its three latest
//   WT-WORLD    the World's canvas draws a name and its title, a foe's name, a hit, a heavy blow, an ability's words, XP and the bleed
//               badge in the type, each at a whole scale with smoothing off, and none of them with the web face's fillText; the
//               floats it draws touch none of the others (an ability's words and a heavy blow start a tile apart, 40 ms apart); a
//               blow over a nameless monster beside the hero draws clear of the hero's name and title
//   WT-PREVIEW  the hero preview's name stands over the head at the preview's scale or the largest whole one it fits, never under the
//               floor; a name too long even there ends in an ellipsis inside the canvas; no name, no head, a letter it lacks: none
// Exit: 0 green · 1 red (--mutate: tests/_mutant-verdict.mjs).
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { runPureGuard, ROOT } from './_pure-guard.mjs';
import { harnessFail } from './_mutant-verdict.mjs';

const GUARD = 'tests/world-type.mjs';
const FLOOR_CSS = 12;   // ART_DIRECTION §10: text at least 12 px
const idsOf = (x) => (Array.isArray(x) ? x.map((r) => r && r.id).filter(Boolean) : Object.keys(x || {}));

/* A canvas and its context that keep what was drawn: draws (drawImage), texts (fillText, strokeText), fills (fillStyle at each fillRect). */
function fakeDoc(log) {
  const make = () => {
    const c = { width: 0, height: 0, style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, remove() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }) };
    let g = null;
    c.getContext = () => {
      if (g) return g;
      g = new Proxy({ imageSmoothingEnabled: true, globalAlpha: 1, globalCompositeOperation: 'source-over', fillStyle: '', font: '', textAlign: '', textBaseline: '',
        measureText: (s) => ({ width: String(s).length * 6 }),
        drawImage(src, ...a) { log.draws.push({ into: c, src, a, smooth: g.imageSmoothingEnabled }); },
        fillRect() { log.fills.push({ into: c, style: g.fillStyle }); },
        fillText(s) { log.texts.push(String(s)); },
        strokeText(s) { log.texts.push(String(s)); } },
      { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
      return g;
    };
    log.made++;
    return c;
  };
  return { createElement: make };
}
const newLog = () => ({ draws: [], texts: [], fills: [], made: 0 });

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const { WORLD_TYPE } = await imp('src/data/world/world-type.js');
  const T = await imp('src/render/world-type.js');
  const faces = Object.entries(WORLD_TYPE.faces);
  const lacks = (s, face) => [...new Set([...String(s)].filter((ch) => ch !== ' ' && !T.typeCovers(ch, face)))].join('');

  { // WT-FACES
    const ink = (spec) => spec.split(' ').map((r) => r.includes('#'));
    for (const [name, f] of faces) {
      for (const k of ['rows', 'cap', 'track', 'space']) if (!Number.isInteger(f[k]) || f[k] < 1) fails.push('WT-FACES ' + name + ' ' + k + ' is ' + f[k]);
      if (f.cap > f.rows) fails.push('WT-FACES ' + name + ' has a cap of ' + f.cap + ' in ' + f.rows + ' rows');
      for (const [ch, spec] of Object.entries(f.glyphs)) {
        const rows = String(spec).split(' ');
        if (ch.length !== 1 && [...ch].length !== 1) fails.push('WT-FACES ' + name + ' keys a glyph by ' + JSON.stringify(ch));
        if (rows.length > f.rows || rows.some((r) => r.length !== rows[0].length || !/^[#.]+$/.test(r)) || !spec.includes('#')) {
          fails.push('WT-FACES ' + name + ' ' + JSON.stringify(ch) + ' is not rows of one width in its ' + f.rows + ': ' + JSON.stringify(spec));
        }
      }
      const foot = (spec) => ink(spec).lastIndexOf(true), top = (spec) => ink(spec).indexOf(true);
      const based = '0123456789' + (name === 'plate' ? 'ABCDEFGHIJKLMNOPRSTUVWXYZabcdefhiklmnorstuvwxz' : '');
      for (const ch of based) {
        const g = f.glyphs[ch];
        if (g && foot(g) !== f.cap - 1) fails.push('WT-FACES ' + name + ' ' + ch + ' stands on row ' + foot(g) + ', the baseline is row ' + (f.cap - 1));
      }
      if (name === 'plate') {
        const x = top(f.glyphs.x);
        for (const ch of 'acemnorsuvwz') if (top(f.glyphs[ch]) !== x) fails.push('WT-FACES plate ' + ch + ' tops at row ' + top(f.glyphs[ch]) + ', the x-height at ' + x);
      }
    }
  }

  { // WT-COVER
    const plate = (what, list) => {
      const bad = list.filter((s) => s && !T.typeCovers(s, 'plate'));
      if (!list.length) fails.push('WT-COVER CONTROL no ' + what + ' read');
      for (const s of bad.slice(0, 4)) fails.push('WT-COVER ' + what + ' ' + JSON.stringify(s) + ' lacks ' + JSON.stringify(lacks(s, 'plate')));
    };
    /* the server's rules: a hero's name [A-Za-z0-9 _'’.-] (2026-10-11-name-moderation.sql), a title [A-Za-z' -] */
    plate('a hero name', ['ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 _\'’.-']);
    plate('a title', ['the Wolfer', 'O\'Brannagh-the Bold']);
    const TS = await imp('src/world/town-scene.js');
    const peer = TS.plateOf({ gm: true, name: 'Marlow', level: 18, title: 'the Rat Catcher' });
    plate('a peer\'s plate', [peer.text, peer.title]);
    const once = TS.plateOf({ gm: true, name: 'GM Tyler', level: null, title: null }).text;
    if (once !== 'GM Tyler' || !/^GM Marlow/.test(peer.text)) fails.push('WT-COVER a Game Master\'s plate says GM once: ' + JSON.stringify([once, peer.text]));
    const B = await imp('src/shell/widgets/bits.js');
    const [MO, IT, DR, SB, SG, AB, MS, ST, IM, HU, BC, HT, SX, HS] = await Promise.all(['src/data/monsters.js', 'src/data/items.js', 'src/data/drinks.js',
      'src/data/supply-basics.js', 'src/data/signatures.js', 'src/data/abilities.js', 'src/data/monster-spells.js', 'src/data/statuses.js',
      'src/data/imbue-rules.js', 'src/data/hunts.js', 'src/data/boss-calls.js', 'src/data/homestead-tiers.js', 'src/data/world/sandbox.js', 'src/world/home-scene.js'].map(imp));
    plate('a monster', idsOf(MO.MONSTERS).map(B.monsterName));
    const items = [...idsOf(IT.ITEMS), ...idsOf(DR.DRINK_ITEMS), ...idsOf(SB.BASIC_INDEX), ...idsOf(SG.SIGNATURES)];
    plate('an item', items.map(B.itemName));
    plate('a loot line', items.slice(0, 40).map((id, i) => B.itemName(id) + ' ×' + (i + 2) + ', ' + B.itemName(items[items.length - 1 - i])));
    plate('an ability source', [...idsOf(AB.ABILITIES), ...idsOf(MS.MONSTER_SPELLS), ...idsOf(ST.STATUSES), ...idsOf(IM.IMBUE_RULES), 'basic'].map(B.abilityName));
    /* a townsperson's name and lines, in every language the game ships (src/world/render/speech.js) */
    const TH = await Promise.all(['', 'pt-BR/', 'pl-PL/'].map((l) => imp('src/data/text/' + l + 'people.js')));
    for (const m of TH) {
      const rows = Object.values(m).find((v) => v && typeof v === 'object' && v.say_harry_1);
      plate('a townsperson\'s line', Object.entries(rows || {}).filter(([k]) => k.startsWith('say_')).map(([, v]) => String(v).replace('{hearth_hand}', rows.hearth_hand).replace('{harry}', rows.harry)));
    }
    plate('a hunt', Object.values(HU.HUNT_INDEX).map((h) => 'Walking to ' + h.name + ' (12 s)'));
    plate('a boss shout', Object.values(BC.BOSS_CALL_WORDS.shout));
    plate('a home deed', HT.PROPERTY_TIERS.map((t) => t.name));
    plate('a sign', [SX.SANDBOX.entry.plate, SX.SANDBOX.exit.plate, HS.EMPTY_WALL, 'Level 99', 'Hero', 'the hunt']);
    /* the hunt scene's numbers (src/hunt-view/scene.js addFloat): a blow String(n), a heal '+' + n, XP '+' + n + ' XP', a mark's count String(n) */
    for (const [face, list] of [['bold', ['0123456789', '+7', '+48 XP', '×3']], ['big', ['1234567890']]]) {
      for (const s of list) if (!T.typeCovers(s, face)) fails.push('WT-COVER the ' + face + ' figures lack ' + JSON.stringify(lacks(s, face)) + ' of ' + JSON.stringify(s));
    }
  }

  { // WT-SPEECH
    const { drawSpeech } = await imp('src/world/render/speech.js');
    for (const dpr of [1, 2]) {
      let right = 0, left = 1e9;
      const ctx = { measureText: (x) => ({ width: x.length * 6 }), fillText() {}, fillRect(x, y, w) { right = Math.max(right, x + w); left = Math.min(left, x); } };
      const wt = { covers: () => false, scale: () => 2 * dpr };
      for (const x of [0, 799 * dpr]) drawSpeech(ctx, { who: 'Ellie', text: 'I do all the work here.', x, y: 200 }, { wt, zs: 2 * dpr, px: 12 * dpr, dpr, width: 800 * dpr, tone: () => '', family: 'x' });
      if (!(right > 0) || right > (800 - 48) * dpr || left < 0) fails.push('WT-SPEECH a townsperson\'s bubble at x' + dpr + ' runs from ' + left + ' to ' + right + ' of ' + 800 * dpr + ', under the zoom buttons or off the canvas');
    }
  }

  { // WT-RING
    for (const [text, face] of [['Marlow', 'plate'], ['Lord Krell', 'plate'], ['gyp', 'plate'], ['+48 XP', 'bold'], ['×3', 'bold'], ['128', 'big']]) {
      const r = T.typeRaster(text, face), f = WORLD_TYPE.faces[face];
      if (!r || r.w !== T.typeWidth(text, face) || r.h !== T.typeHeight(face) || r.h !== f.rows + 2) { fails.push('WT-RING ' + JSON.stringify(text) + ' rasters ' + (r && r.w + 'x' + r.h) + ', measured ' + T.typeWidth(text, face) + 'x' + T.typeHeight(face)); continue; }
      const want = [...text].reduce((n, ch) => n + (ch === ' ' ? 0 : (f.glyphs[ch].match(/#/g) || []).length), 0);
      const got = r.px.reduce((n, v) => n + (v === 1 ? 1 : 0), 0);
      if (got !== want) fails.push('WT-RING ' + JSON.stringify(text) + ' inks ' + got + ' px, its glyphs ' + want);
      let open = 0, stray = 0;
      for (let y = 0; y < r.h; y++) {
        for (let x = 0; x < r.w; x++) {
          let near = false;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy, xx = x + dx;
            if ((dx || dy) && yy >= 0 && yy < r.h && xx >= 0 && xx < r.w && r.px[yy * r.w + xx] === 1) near = true;
          }
          const v = r.px[y * r.w + x];
          if (v === 0 && near) open++;
          if (v === 2 && !near) stray++;
        }
      }
      if (open || stray) fails.push('WT-RING ' + JSON.stringify(text) + ' has ' + open + ' px beside its ink unringed and ' + stray + ' ring px beside none');
    }
    const p = WORLD_TYPE.faces.plate, wOf = (ch) => p.glyphs[ch].split(' ')[0].length;
    const ab = T.typeWidth('A B', 'plate'), wantAB = wOf('A') + p.track + p.space + p.track + wOf('B') + 2;
    if (ab !== wantAB) fails.push('WT-RING "A B" measures ' + ab + ' art px, its glyphs, tracking, a space and the ring ' + wantAB);
    if (T.typeWidth('ë', 'plate') !== 0 || T.typeRaster('Zoë', 'plate') !== null || T.typeCovers('', 'plate') || T.typeCovers('A', 'no_face')) {
      fails.push('WT-RING a text the face lacks a letter of (or an empty one) measures or rasters as if drawn');
    }
  }

  { // WT-FLOOR
    const bad = [];
    for (const [name, f] of faces) {
      for (const z of [1, 1.5, 2, 3, 4, 5, 6, 8]) {
        for (const dpr of [1, 1.25, 1.5, 1.75, 2, 2.25, 2.625, 3, 4]) {
          const k = T.typeScale(z, dpr, name), want = Math.max(Math.round(z), Math.ceil((FLOOR_CSS * dpr) / f.rows));
          if (k !== want || !Number.isInteger(k) || f.rows * k < FLOOR_CSS * dpr) bad.push(name + ' z ' + z + ' dpr ' + dpr + ': ' + k + ' (want ' + want + ')');
        }
      }
    }
    if (bad.length) fails.push('WT-FLOOR ' + bad.length + ' scales off the least whole scale at the floor, e.g. ' + bad.slice(0, 3).join('; '));
  }

  { // WT-DRAW
    const log = newLog();
    const wt = T.createWorldType({ doc: fakeDoc(log), dpr: 2, keep: 4 });
    const g = fakeDoc(log).createElement('canvas').getContext('2d');
    log.draws.length = 0;
    const made0 = log.made;
    const box = wt.draw(g, 'Marlow', 100.4, 50.6, { face: 'plate', fill: '#00ff00', line: '#000000', z: 1 });
    const d = log.draws[0];
    if (!d || !box) fails.push('WT-DRAW a covered line drew nothing');
    else {
      const [l, t, w, h] = d.a, k = w / d.src.width;
      const want = Math.ceil((FLOOR_CSS * 2) / WORLD_TYPE.faces.plate.rows);
      if (d.src.width !== T.typeWidth('Marlow', 'plate') || d.src.height !== T.typeHeight('plate')) fails.push('WT-DRAW the line is painted at ' + d.src.width + 'x' + d.src.height + ', not its art size');
      if (!Number.isInteger(k) || h !== d.src.height * k || k !== want) fails.push('WT-DRAW "Marlow" at z 1 on a dpr 2 display copies at ' + w + 'x' + h + ' (x' + k + '), want a whole x' + want);
      if (!Number.isInteger(l) || !Number.isInteger(t) || l !== Math.round(100.4 - w / 2) || t !== Math.round(50.6 - h)) fails.push('WT-DRAW the line stands at ' + l + ',' + t + ', not centred on its foot');
      if (d.smooth !== false || g.imageSmoothingEnabled !== true) fails.push('WT-DRAW smoothing was ' + d.smooth + ' on the copy and ' + g.imageSmoothingEnabled + ' after (want off, then as it was)');
      if (JSON.stringify(box) !== JSON.stringify({ l, t, r: l + w, b: t + h })) fails.push('WT-DRAW the box returned is ' + JSON.stringify(box));
      const colors = [...new Set(log.fills.filter((f) => f.into === d.src).map((f) => f.style))].sort();
      if (JSON.stringify(colors) !== JSON.stringify(['#000000', '#00ff00'])) fails.push('WT-DRAW the line is painted in ' + JSON.stringify(colors) + ', not the two colors it was handed');
    }
    wt.draw(g, 'Marlow', 0, 0, { face: 'plate', fill: '#00ff00', line: '#000000', z: 4 });
    if (log.made !== made0 + 1 || !log.draws[1] || log.draws[1].a[2] !== T.typeWidth('Marlow', 'plate') * 4) fails.push('WT-DRAW a line drawn again was painted again (' + (log.made - made0) + ' canvases) or not at its zoom x4');
    const n = log.draws.length;
    if (wt.draw(g, 'Zoë', 0, 0, { face: 'plate', fill: '#00ff00', line: '#000000', z: 2 }) !== null || log.draws.length !== n) fails.push('WT-DRAW a text the face lacks drew something');
    wt.draw(g, '×3', 0, 0, { face: 'bold', fill: '#ff0000', z: 2 });
    const bare = log.draws[log.draws.length - 1];
    const bareColors = bare ? [...new Set(log.fills.filter((f) => f.into === bare.src).map((f) => f.style))] : [];
    if (JSON.stringify(bareColors) !== JSON.stringify(['#ff0000'])) fails.push('WT-DRAW a line with no line color paints ' + JSON.stringify(bareColors) + ', want its fill alone');
  }

  { // WT-STACK
    const { stackFloats } = await imp('src/world/core/plates.js');
    const box = (l, t, age) => ({ l, r: l + 40, t, b: t + 20, age });
    for (const [what, boxes, want] of [
      ['the newest keeps its spot, an older one it touches stands on its top, one clear of both stays', [box(10, 75, 400), box(0, 80, 50), box(200, 75, 600)], [15, 0, 0]],
      ['a burst stands as a column, the oldest on top', [box(0, 62, 600), box(0, 78, 300), box(0, 80, 0)], [22, 18, 0]],
      ['edges that only meet are not over each other', [box(0, 60, 300), box(0, 80, 0)], [0, 0]],
      ['with no age the later float is the newer', [box(0, 70, undefined), box(0, 80, undefined)], [10, 0]],
    ]) {
      const got = stackFloats(boxes);
      if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('WT-STACK ' + what + ': rises ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
    }
    /* NAME PLATES are laid first (qa-late-1211 a): `plate` a laid plate's box */
    const plate = (l, t) => ({ l, r: l + 60, t, b: t + 12 });
    for (const [what, boxes, plates, want] of [
      ['a float on a name stands on its top', [box(20, 80, 0)], [plate(0, 90)], [10]],
      ['a float clear of a name stays', [box(20, 40, 0)], [plate(0, 90)], [0]],
      ['a burst on a name: the newest on the name, the older on the newest', [box(0, 62, 600), box(0, 80, 0)], [plate(0, 90)], [12, 10]],
      ['a float under two names stacked stands on the top one', [box(30, 100, 0)], [plate(0, 108), plate(10, 94)], [26]],
    ]) {
      const got = stackFloats(boxes, plates);
      if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('WT-STACK ' + what + ': rises ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
    }
    let seed = 7;
    const rnd = (n) => { seed = (seed * 48271) % 2147483647; return Math.floor((seed / 2147483647) * n); };
    for (let round = 0; round < 40; round++) {
      const boxes = Array.from({ length: 2 + rnd(24) }, () => { const l = rnd(200), t = rnd(200); return { l, r: l + 10 + rnd(60), t, b: t + 8 + rnd(30), age: rnd(1000) }; });
      const rise = stackFloats(boxes), laid = boxes.map((q, i) => ({ l: q.l, r: q.r, t: q.t - rise[i], b: q.b - rise[i] }));
      const newest = boxes.reduce((m, q, i) => (q.age < boxes[m].age || (q.age === boxes[m].age && i > m) ? i : m), 0);
      const over = laid.some((p, i) => laid.some((q, j) => j > i && p.l < q.r && p.r > q.l && p.t < q.b && p.b > q.t));
      if (over || rise.some((d) => !(d >= 0)) || rise[newest] !== 0) {
        fails.push('WT-STACK round ' + round + ': ' + (over ? 'two floats still print over each other' : rise[newest] ? 'the newest float was moved' : 'a float was pushed down') + ' ' + JSON.stringify(rise));
        break;
      }
    }
    /* ...and with names laid first: no float prints over a name or another float, and none is pushed down */
    const hit = (p, q) => p.l < q.r && p.r > q.l && p.t < q.b && p.b > q.t;
    for (let round = 0; round < 40; round++) {
      const boxes = Array.from({ length: 1 + rnd(12) }, () => { const l = rnd(200), t = rnd(200); return { l, r: l + 10 + rnd(60), t, b: t + 8 + rnd(30), age: rnd(1000) }; });
      const plates = Array.from({ length: 1 + rnd(6) }, () => { const l = rnd(200), t = rnd(200); return { l, r: l + 20 + rnd(80), t, b: t + 10 + rnd(14) }; });
      const rise = stackFloats(boxes, plates), laid = boxes.map((q, i) => ({ l: q.l, r: q.r, t: q.t - rise[i], b: q.b - rise[i] }));
      const over = laid.some((p, i) => laid.some((q, j) => j > i && hit(p, q))), named = laid.some((p) => plates.some((q) => hit(p, q)));
      if (over || named || rise.some((d) => !(d >= 0))) {
        fails.push('WT-STACK round ' + round + ' with names: ' + (named ? 'a float prints over a name' : over ? 'two floats print over each other' : 'a float was pushed down') + ' ' + JSON.stringify(rise));
        break;
      }
    }
  }

  { // WT-PLACE
    const { placeFloats } = await imp('src/world/core/plates.js');
    const hit = (p, q, gx = 0, gy = 0) => p.l < q.r + gx && p.r > q.l - gx && p.t < q.b + gy && p.b > q.t - gy;
    const num = (id, unit, age, more) => ({ id, unit, age, l: 100, r: 128, t: 80, b: 100, ...more }), at = (q, p) => ({ l: q.l + p.dx, r: q.r + p.dx, t: q.t - p.up, b: q.b - p.up });
    const AIR = { gapX: 8, gapY: 4, reach: 60 };
    const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('WT-PLACE ' + what + ': ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
    same('one number stands over the middle of its body', placeFloats([num(1, 1, 0)], AIR), [{ dx: 0, up: 0 }]);
    same('three at once: the first in the middle, one on each side half a line up', placeFloats([num(1, 1, 0), num(2, 1, 0), num(3, 1, 0)], AIR), [{ dx: 0, up: 0 }, { dx: 36, up: 12 }, { dx: -36, up: 12 }]);
    same('a heavy blow takes the middle from a light one of its moment', placeFloats([num(1, 1, 0), num(2, 1, 0, { heavy: true })], AIR), [{ dx: 36, up: 12 }, { dx: 0, up: 0 }]);
    same('a word too long to stand aside goes above', placeFloats([num(1, 1, 0, { l: 60, r: 168 }), num(2, 1, 0, { l: 60, r: 168 })], AIR), [{ dx: 0, up: 0 }, { dx: 0, up: 24 }]);
    same('a place off another body\'s health bar is taken first', placeFloats([num(1, 1, 0)], { ...AIR, bars: [{ l: 90, r: 126, t: 96, b: 99, unit: 2 }] }), [{ dx: 36, up: 12 }]);
    same('its own bar moves nothing', placeFloats([num(1, 1, 0)], { ...AIR, bars: [{ l: 90, r: 126, t: 96, b: 99, unit: 1 }] }), [{ dx: 0, up: 0 }]);
    same('a number that would rise into a name starts over it', placeFloats([num(1, 1, 0, { rest: 28 })], { ...AIR, plates: [{ l: 60, r: 170, t: 60, b: 70 }, { l: 60, r: 170, t: 118, b: 130 }] }), [{ dx: 0, up: 48 }]);
    same('past three the nearest clear place: a line up, then on its own body', placeFloats([1, 2, 3, 4, 5].map((id) => num(id, 1, 0)), AIR), [{ dx: 0, up: 0 }, { dx: 36, up: 12 }, { dx: -36, up: 12 }, { dx: 0, up: 24 }, { dx: 0, up: -24 }]);
    { const low = placeFloats([1, 2, 3, 4, 5, 6, 7].map((id) => num(id, 1, 0)), { ...AIR, unit: 2 }).filter((p) => p.up < 0 && Math.abs(p.dx) > 14); if (low.length) fails.push('WT-PLACE a number stands low on the next body: ' + JSON.stringify(low)); }
    same('a word stands a line up and leaves the foot to the number', placeFloats([num(1, 1, 0, { word: true }), num(2, 1, 0)], AIR), [{ dx: 0, up: 24 }, { dx: 0, up: 0 }]);
    { /* a party in a column: the word stands beside its own hero, never on the one behind or ahead; alone it stands where it always did */
      const word = num(1, 1, 0, { word: true, l: 80, r: 148 }), body = (unit, t) => ({ unit, l: 100, r: 128, t, b: t + 40 }), mem = new Map();
      const got = placeFloats([word], { ...AIR, mem, bodies: [body(1, 104), body(2, 50)] })[0], p = at(word, got);
      if (hit(p, body(2, 50)) || hit(p, body(1, 104)) || Math.abs(got.dx) < 34) fails.push('WT-PLACE a word stands on the hero ahead of its own: ' + JSON.stringify(got));
      same('a word beside its hero stays there', placeFloats([word], { ...AIR, mem, bodies: [body(1, 104), body(2, 50)] }), [got]);
      same('a word with nobody in its way rises over its own head', placeFloats([word], { ...AIR, bodies: [body(1, 104)] }), [{ dx: 0, up: 24 }]);
      const right = placeFloats([word], { ...AIR, bodies: [body(1, 104), body(2, 50), { ...body(3, 104), l: 140, r: 168 }] })[0];
      if (!(right.dx < 0)) fails.push('WT-PLACE a word beside its hero stands on the next body: ' + JSON.stringify(right)); }
    let seed = 11;
    const rnd = (n) => { seed = (seed * 48271) % 2147483647; return Math.floor((seed / 2147483647) * n); };
    /* a crowded fight: six bodies a tile apart, blows at any moment, every number a second long and rising: none over another or a name, with air; none moves once placed */
    for (let round = 0; round < 12; round++) {
      const spots = Array.from({ length: 6 }, (_, u) => ({ u, x: 100 + (u % 3) * 64, y: 140 + Math.floor(u / 3) * 64 })), plates = [{ l: 150, r: 210, t: 96, b: 110 }];
      const born = Array.from({ length: 40 }, (_, i) => ({ id: 'r' + round + ':' + i, s: spots[rnd(6)], start: rnd(3000), w: 14 + rnd(3) * 12, heavy: rnd(6) === 0 })), mem = new Map(), was = new Map();
      let bad = null;
      for (let now = 0; now < 4000 && !bad; now += 1000 / 60) {
        const live = born.filter((f) => now >= f.start && now - f.start < 1000), boxes = live.map((f) => { const b = f.s.y - (28 * (now - f.start)) / 1000; return { id: f.id, unit: f.s.u, age: now - f.start, rest: 28 - (28 * (now - f.start)) / 1000, heavy: f.heavy, l: f.s.x - f.w / 2, r: f.s.x + f.w / 2, t: b - 18, b }; });
        const got = placeFloats(boxes, { ...AIR, plates, unit: 2, mem }), laid = boxes.map((q, i) => at(q, got[i]));
        for (const [i, p] of laid.entries()) {
          if (laid.some((q, j) => j > i && hit(p, q, 7.9, 3.9))) bad = 'two numbers stand on each other';
          if (plates.some((q) => hit(p, q))) bad = 'a number prints on a name';
          const w = was.get(boxes[i].id);
          if (w && (Math.abs(w.dx - got[i].dx) > 0.01 || Math.abs(w.up - got[i].up) > 0.01) && !plates.some((q) => hit(at(boxes[i], w), q))) bad = 'a number moved from ' + JSON.stringify(w) + ' to ' + JSON.stringify(got[i]) + ' while it was read';
          was.set(boxes[i].id, got[i]);
        }
        if (mem.size !== boxes.length) bad = 'the places kept are ' + mem.size + ' for ' + boxes.length + ' numbers';
      }
      if (bad) { fails.push('WT-PLACE round ' + round + ': ' + bad); break; }
    }
  }

  { // WT-BUDGET
    const { budgetFloats, FLOATS_PER_UNIT, FLOATS_ON_SCREEN } = await imp('src/world/core/plates.js');
    if (FLOATS_PER_UNIT !== 3 || FLOATS_ON_SCREEN !== 8) fails.push('WT-BUDGET the budget is ' + FLOATS_PER_UNIT + ' a unit and ' + FLOATS_ON_SCREEN + ' on screen, want ART_DIRECTION 11\'s 3 and 8');
    const fl = (text, unit, age, more) => Object.assign({ text, unit, age }, more);
    for (const [what, list, want] of [
      ['five blows on one monster: its three latest', [fl('a', 1, 400), fl('b', 1, 300), fl('c', 1, 200), fl('d', 1, 100), fl('e', 1, 0)], 'c d e'],
      ['blows never push a Level out', [fl('Level 6', 9, 900, { big: true }), fl('b', 9, 300), fl('c', 9, 200), fl('d', 9, 100), fl('e', 9, 0)], 'Level 6 d e'],
      ['a heavy blow is kept before a light one', [fl('128', 1, 500, { heavy: true }), fl('b', 1, 300), fl('c', 1, 200), fl('d', 1, 0)], '128 c d'],
      ['of two the same age the later one is the newer', [fl('a', 1, 0), fl('b', 1, 0), fl('c', 1, 0), fl('d', 1, 0)], 'b c d'],
      ['a float over no unit counts to the screen alone', Array.from({ length: 10 }, (_, i) => fl('x' + i, undefined, 900 - i * 100)), 'x2 x3 x4 x5 x6 x7 x8 x9'],
      ['a four-hero fight: the eight latest of sixteen', Array.from({ length: 16 }, (_, k) => fl('f' + k, k % 4, 1500 - k * 90)), 'f8 f9 f10 f11 f12 f13 f14 f15'],
      ['five blows on each of two monsters: the three latest of each', [0, 1].flatMap((u) => [0, 1, 2, 3, 4].map((n) => fl(u + '.' + n, u, n * 100 + u * 50))), '0.0 0.1 0.2 1.0 1.1 1.2'],
    ]) {
      const got = budgetFloats(list).map((f) => f.text).join(' ');
      if (got !== want) fails.push('WT-BUDGET ' + what + ': keeps ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
    }
  }

  { // WT-WORLD
    const CB = await imp('src/world/render/canvas-backend.js');
    const BK = await imp('src/world/core/book.js');
    const log = newLog();
    const doc = fakeDoc(log);
    const clock = 1000;
    const row = { class: 'unit', layer: 'unit', frame: [2, 2], anchor: [1, 1], footprint: [1, 1], hover: 0, height: 2, shadow: null, anims: { idle: { fps: 5, loop: true, dirs: { s: [[0, 0]] } } } };
    const book = BK.createBook({ hunt: { size: [24, 2], sprites: { a: row, fx_hunters_mark: { class: 'vfx', layer: 'fx', frame: [15, 24], anchor: [7, 23], footprint: [1, 1], hover: 0, height: 15, shadow: null, anims: { play: { fps: 6, loop: true, dirs: { s: [[0, 0]] } } } } }, terrain: {} } });
    const atlas = { width: 24, height: 2, naturalWidth: 24, naturalHeight: 2, data: new Uint8ClampedArray(24 * 2 * 4).fill(120) };
    const win = { innerWidth: 400, innerHeight: 300, devicePixelRatio: 1, performance: { now: () => clock }, addEventListener() {}, removeEventListener() {},
      setTimeout: () => 0, clearTimeout() {}, requestIdleCallback: () => 0, cancelIdleCallback() {}, matchMedia: () => ({ matches: false }) };
    const map = { id: 'm', kind: 'town', T: 32, w: 8, h: 8, ground: new Array(64).fill('flagstone'), groundTerrain: null, objects: [], buildings: [], lights: [], faces: {},
      light: 'day', outdoor: false, focus: null, patches: [], blend: null, start: [1, 1], rockBlocks: null };
    const tables = { materials: { flagstone: {} }, sprites: book.sprites, openClasses: [], lights: {} };
    let cb = null;
    try {
      cb = CB.createCanvasBackend({ win, doc, book, images: { hunt: atlas }, tables, css: (t) => (String(t).includes('plate-self') ? '#6fe36f' : '#101010') });
      cb.mount({ appendChild() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }) });
      cb.setMap(map);
    } catch (e) { fails.push(harnessFail('the World backend over the fake canvas', e)); }   // a throw is HARNESS, never WT-WORLD's catch
    if (cb) {
      const state = {
        hero: { id: 'a', x: 2, y: 3, anim: 'idle', dir: 's', plate: { text: 'Marlow', title: 'the Wolfer', kind: 'self' } },
        units: [{ id: 'a', unit: 5, x: 5, y: 3, anim: 'idle', dir: 's', plate: { text: 'Giant Rat', kind: 'foe' }, bar: 0.5, badge: 3 }],
        floats: [{ text: '12', kind: 'hit', x: 5, y: 5, age: 300, life: 1000 }, { text: '128', kind: 'hit', heavy: true, x: 3, y: 6, age: 60, life: 1000 },
          { text: 'Power Strike', kind: 'ability', x: 2, y: 6, age: 100, life: 1000 }, { text: '+48 XP', kind: 'xp', big: true, x: 6, y: 6, age: 100, life: 1000 }],
        t: 0,
      };
      let guard = 0;
      while (!cb.ready(state) && guard++ < 1000) { /* its view's ground */ }
      log.draws.length = 0;
      log.texts.length = 0;
      cb.sync(state);
      await new Promise((r) => setTimeout(r, 0));
      const z = cb.snapshot ? (cb.snapshot().z || 2) : 2;
      const words = [['Marlow', 'plate'], ['the Wolfer', 'plate'], ['Giant Rat', 'plate'], ['12', 'bold'], ['128', 'big'], ['Power Strike', 'plate'], ['+48 XP', 'bold'], ['3', 'bold']];
      const typed = log.draws.filter((d) => d.src && d.a.length === 4);
      if (!log.draws.length) fails.push('WT-WORLD CONTROL the frame drew nothing');
      for (const [text, face] of words) {
        const w = T.typeWidth(text, face), h = T.typeHeight(face);
        const d = typed.find((x) => x.src.width === w && x.src.height === h);
        if (!d) { fails.push('WT-WORLD ' + JSON.stringify(text) + ' was not drawn in the ' + face + ' type'); continue; }
        const k = d.a[2] / w;
        if (!Number.isInteger(k) || d.a[3] !== h * k || k < T.typeScale(z, 1, face) || d.smooth !== false) fails.push('WT-WORLD ' + JSON.stringify(text) + ' is copied at ' + d.a[2] + 'x' + d.a[3] + ' (x' + k + ', smoothing ' + d.smooth + ')');
      }
      /* the Bleed mark: after its owner's name on the name's own line, touching neither the name nor a float (owner 2026-12-23) */
      const drawnAt = (text, face) => { const d = typed.find((x) => x.src.width === T.typeWidth(text, face) && x.src.height === T.typeHeight(face)); return d && { l: d.a[0], t: d.a[1], r: d.a[0] + d.a[2], b: d.a[1] + d.a[3] }; };
      const rat = drawnAt('Giant Rat', 'plate'), count = drawnAt('3', 'bold');
      if (rat && count && !(count.l > rat.r && (count.t + count.b) / 2 > rat.t && (count.t + count.b) / 2 < rat.b)) fails.push('WT-WORLD the Bleed count does not stand after the name on its line: ' + JSON.stringify({ rat, count }));
      const web = words.map(([s]) => s).filter((s) => log.texts.includes(s));
      if (web.length) fails.push('WT-WORLD drawn in the web face (fillText): ' + JSON.stringify(web));
      const rects = [['12', 'bold'], ['128', 'big'], ['Power Strike', 'plate'], ['+48 XP', 'bold']].map(([text, face]) => {
        const d = typed.find((x) => x.src.width === T.typeWidth(text, face) && x.src.height === T.typeHeight(face));
        return d && { text, l: d.a[0], t: d.a[1], r: d.a[0] + d.a[2], b: d.a[1] + d.a[3] };
      }).filter(Boolean);
      for (const [i, p] of rects.entries()) for (const q of rects.slice(i + 1)) {
        if (p.l < q.r + 2 * z && p.r > q.l - 2 * z && p.t < q.b + z && p.b > q.t - z) fails.push('WT-WORLD the floats ' + JSON.stringify(p.text) + ' and ' + JSON.stringify(q.text) + ' stand with no air between them: ' + JSON.stringify([p, q]));
      }
      /* WT-BUDGET on the World's canvas: six blows over one monster (no badge) draw its three latest (each a length of its own, so a
         drawn line's size names it) */
      const BLOWS = ['1', '22', '333', '4444', '55555', '666666'];
      const burst = Object.assign({}, state, { units: [Object.assign({}, state.units[0], { badge: 0 })],
        floats: BLOWS.map((text, k) => ({ text, kind: 'hit', unit: 5, x: 5, y: 3, age: 500 - k * 80, life: 1000 })) });
      log.draws.length = 0;
      cb.sync(burst);
      await new Promise((r) => setTimeout(r, 0));
      const sizeOf = (text) => T.typeWidth(text, 'bold') + 'x' + T.typeHeight('bold');
      const drawn = BLOWS.filter((text) => log.draws.some((d) => d.src && d.a.length === 4 && d.src.width + 'x' + d.src.height === sizeOf(text)));
      if (!log.draws.length) fails.push('WT-BUDGET CONTROL the burst drew nothing');
      else if (JSON.stringify(drawn) !== JSON.stringify(['4444', '55555', '666666'])) fails.push('WT-BUDGET six blows over one monster draw ' + JSON.stringify(drawn) + ', want its three latest');
      /* a townsperson and another player on one tile, the townsperson drawn first: the player's name keeps its place, the townsperson's stands above it */
      const crowd = { hero: null, t: 0, floats: [], units: [{ id: 'a', x: 2, y: 4, anim: 'idle', dir: 's', plate: { text: 'Harry', kind: 'folk' } },
        { id: 'a', x: 2, y: 4, anim: 'idle', dir: 's', plate: { text: 'Marlow (18)', kind: 'peer' } }] };
      log.draws.length = 0;
      cb.sync(crowd);
      await new Promise((r) => setTimeout(r, 0));
      const nameAt = (text) => { const d = log.draws.find((x) => x.src && x.a.length === 4 && x.src.width === T.typeWidth(text, 'plate') && x.src.height === T.typeHeight('plate')); return d && { t: d.a[1], b: d.a[1] + d.a[3] }; };
      const folkName = nameAt('Harry'), peerName = nameAt('Marlow (18)');
      if (!folkName || !peerName) fails.push('WT-WORLD CONTROL a townsperson\'s name or the player\'s beside it was not drawn');
      else if (folkName.b > peerName.t) fails.push('WT-WORLD a townsperson\'s name does not give a player\'s its place: ' + JSON.stringify({ folkName, peerName }));
      /* WT-PLACE on the World's canvas: a second blow stands beside the first, and stays there when the first is gone */
      const two = (id, text, age) => ({ id, text, kind: 'hit', unit: 5, x: 5, y: 3, age, life: 1000 });
      const pair = Object.assign({}, burst, { floats: [two('a', '4444', 990), two('b', '333', 300)] }), lone = Object.assign({}, burst, { floats: [two('b', '333', 316)] });
      const seen = [];
      for (const s of [pair, lone]) {
        log.draws.length = 0;
        cb.sync(s);
        await new Promise((r) => setTimeout(r, 0));
        const d = log.draws.find((x) => x.src && x.a.length === 4 && x.src.width + 'x' + x.src.height === sizeOf('333'));
        seen.push(d ? d.a : null);
      }
      if (!seen[0] || !seen[1]) fails.push('WT-PLACE CONTROL the second blow was not drawn: ' + JSON.stringify(seen));
      else if (seen[0][0] !== seen[1][0] || Math.abs(seen[0][1] - seen[1][1]) > 2) fails.push('WT-PLACE a number moved when the one beside it was gone: ' + JSON.stringify(seen));
      /* a sign over the monster's head (hunt-vfx.js HEAD_SIGNS) keeps its place: a number stands clear of it (owner 2026-12-26) */
      { log.draws.length = 0;
        const bare = () => log.draws.find((x) => x.src && x.a.length === 4 && x.src.width + 'x' + x.src.height === sizeOf('333'));
        const plain = Object.assign({}, burst, { units: [Object.assign({}, burst.units[0], { plate: undefined })] });   // a monster's name is off by default
        cb.sync(Object.assign({}, plain, { floats: [two('n', '333', 300)] })); await new Promise((r) => setTimeout(r, 0)); const free = bare();
        log.draws.length = 0;
        cb.sync(Object.assign({}, plain, { floats: [two('s', '333', 300)], fx: [{ id: 'fx_hunters_mark', x: 5, y: 3, age: 0, lift: 0.35 }] }));
        await new Promise((r) => setTimeout(r, 0));
        const d = bare();
        if (!d || !free) fails.push('WT-PLACE CONTROL the number by the sign was not drawn');
        else if (d.a[1] - free.a[1] < 10 || d.a[0] !== free.a[0]) fails.push('WT-PLACE a number prints on the sign over its monster, or beside it: ' + JSON.stringify([d.a, free.a])); }
      /* a heavy blow keeps the room its pop grows into: at the pop's height the blow beside it still has its air */
      log.draws.length = 0;
      cb.sync(Object.assign({}, burst, { floats: [Object.assign(two('c', '128', 60), { heavy: true }), two('d', '333', 0)] }));
      await new Promise((r) => setTimeout(r, 0));
      const [grown, light] = [['128', 'big'], ['333', 'bold']].map(([text, face]) => log.draws.find((x) => x.src && x.a.length === 4 && x.src.width === T.typeWidth(text, face) && x.src.height === T.typeHeight(face)));
      if (!grown || !light) fails.push('WT-WORLD CONTROL the heavy blow or the one beside it was not drawn');
      else if (light.a[0] - (grown.a[0] + grown.a[2]) < 4 * z - 1 && grown.a[1] - (light.a[1] + light.a[3]) < 2 * z - 1) fails.push('WT-WORLD a heavy blow pops into the one beside it: ' + JSON.stringify([grown.a, light.a]));
      /* WT-STACK on the World's canvas (qa-late-1211 a): a blow over a nameless monster beside the hero, starting on the hero's title,
         draws clear of the hero's name and title */
      const beside = Object.assign({}, state, { units: [Object.assign({}, state.units[0], { badge: 0 }), { id: 'a', unit: 6, x: 3, y: 3, anim: 'idle', dir: 's' }],
        floats: [{ text: '77', kind: 'hit', unit: 6, x: 3, y: 3, dx: -12, age: 0, life: 1000 }] });
      log.draws.length = 0;
      cb.sync(beside);
      await new Promise((r) => setTimeout(r, 0));
      const rectOf = (text, face) => {
        const d = log.draws.find((x) => x.src && x.a.length === 4 && x.src.width === T.typeWidth(text, face) && x.src.height === T.typeHeight(face));
        return d ? { l: d.a[0], t: d.a[1], r: d.a[0] + d.a[2], b: d.a[1] + d.a[3] } : null;
      };
      const blow = rectOf('77', 'bold'), named = [rectOf('Marlow', 'plate'), rectOf('the Wolfer', 'plate')];
      if (!blow || !named[0] || !named[1]) fails.push('WT-STACK CONTROL the blow beside the hero, or the hero\'s name and title, not drawn');
      else if (named.some((q) => blow.l < q.r && blow.r > q.l && blow.t < q.b && blow.b > q.t)) fails.push('WT-STACK a blow beside the hero prints on its name: ' + JSON.stringify([blow, named]));
    }
  }

  { // WT-PREVIEW
    const HC = await imp('src/app/hero-create.js');
    const head = { cx: 32, top: 24 }, W = 192;
    const p = HC.previewPlate('  Marlow ', { width: W, scale: 3, head });
    if (!p || p.text !== 'Marlow' || p.z !== 3 || p.x !== 96 || p.y !== (24 - 3) * 3) fails.push('WT-PREVIEW "Marlow" stands ' + JSON.stringify(p) + ', want x3 at 96,63');
    const least = T.typeScale(1, 1.5, 'plate');
    for (const [name, dpr] of [['Wwwwwwwwwwwwwwwwwwww', 1], ['Bartholomew Fizzwick', 1.5], ['Mmmmmmmmmmmmmmm', 1]]) {
      const q = HC.previewPlate(name, { width: W, scale: 3, head, dpr });
      const fit = q && T.typeWidth(q.text, 'plate') * q.z <= W;
      if (!q || !fit || q.z < T.typeScale(1, dpr, 'plate') || !Number.isInteger(q.z) || (q.text !== name && !q.text.endsWith('…'))) {
        fails.push('WT-PREVIEW ' + JSON.stringify(name) + ' stands ' + JSON.stringify(q) + ' (' + (q ? T.typeWidth(q.text, 'plate') * q.z : 0) + ' px in ' + W + ', the floor x' + least + ')');
      }
    }
    for (const [what, name, h] of [['no name', '   ', head], ['no head', 'Marlow', null], ['a letter it lacks', 'Zoë', head]]) {
      if (HC.previewPlate(name, { width: W, scale: 3, head: h }) !== null) fails.push('WT-PREVIEW ' + what + ' still stands a name');
    }
  }
  return fails;
}

/* --sheet: every glyph of every face, x3, ink in the self plate's green and the ring in the plate line's dark, on the charcoal ground */
async function sheet(out) {
  const { createImage, encodePNG } = await import(pathToFileURL(join(ROOT, 'tools/world-art/png.mjs')).href);
  const { WORLD_TYPE } = await import(pathToFileURL(join(ROOT, 'src/data/world/world-type.js')).href);
  const T = await import(pathToFileURL(join(ROOT, 'src/render/world-type.js')).href);
  const Z = 3, PAD = 8, lines = Object.entries(WORLD_TYPE.faces).map(([face, f]) => [face, Object.keys(f.glyphs).join('')]);
  const tone = (t) => { const m = /--world-plate-[a-z]+:\s*(#[0-9a-f]{6})/i.exec(t); return m ? [1, 3, 5].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
  const css = (await import('node:fs')).readFileSync(join(ROOT, 'src/styles/tokens.css'), 'utf8');
  const ink = tone(css.slice(css.indexOf('--world-plate-self'))), ring = tone(css.slice(css.indexOf('--world-plate-line'))), ground = tone('--world-plate-x: #16181d');
  const rasters = lines.map(([face, s]) => T.typeRaster(s, face));
  const w = Math.max(...rasters.map((r) => r.w)) * Z + 2 * PAD, h = rasters.reduce((n, r) => n + r.h * Z + PAD, PAD);
  const img = createImage(w, h);
  for (let i = 0; i < w * h; i++) { img.data.set(ground, i * 4); img.data[i * 4 + 3] = 255; }
  let y0 = PAD;
  for (const r of rasters) {
    for (let y = 0; y < r.h * Z; y++) for (let x = 0; x < r.w * Z; x++) {
      const v = r.px[Math.floor(y / Z) * r.w + Math.floor(x / Z)];
      if (v) img.data.set(v === 1 ? ink : ring, ((y0 + y) * w + PAD + x) * 4);
    }
    y0 += r.h * Z + PAD;
  }
  writeFileSync(out, encodePNG(img));
  console.log('world-type sheet: ' + lines.map(([face, s]) => face + ' ' + [...s].length).join(', ') + ' glyphs -> ' + out);
}

const MUTANTS = [
  ['WT-FACES a glyph row a column short', 'src/data/world/world-type.js', "A: '.###. #...# #...# ##### #...# #...# #...#',", "A: '.###. #...# #...# #### #...# #...# #...#',"],
  ['WT-FACES a figure off the baseline', 'src/data/world/world-type.js', "1: '.#. ##. .#. .#. .#. .#. ###',", "1: '.#. ##. .#. .#. .#. ### ...',"],
  ['WT-COVER a letter names use dropped', 'src/data/world/world-type.js', "        k: '#... #... #..# #.#. ##.. #.#. #..#',\n", ''],
  ['WT-COVER a letter only a townsperson\'s Polish line uses dropped', 'src/data/world/world-type.js', "        ł: '.#. .#. .## .#. ##. .#. .#.',\n", ''],
  ['WT-SPEECH a bubble runs under the zoom buttons', 'src/world/render/speech.js', 'const RIGHT_CSS = 56;', 'const RIGHT_CSS = 4;'],
  ['WT-COVER the badge sign out of the bold figures', 'src/data/world/world-type.js', "'×': '...... ...... ##..## .####. ..##.. .####. ##..##',", ''],
  ['WT-RING a four-sided ring (corners open)', 'src/render/world-type.js', 'const yy = y + dy, xx = x + dx;', 'if (dx && dy) continue; const yy = y + dy, xx = x + dx;'],
  ['WT-RING the measure leaves out the ring', 'src/render/world-type.js', 'return layout(text, faceOf(face)).ink + 2 * RING;', 'return layout(text, faceOf(face)).ink;'],
  ['WT-FLOOR no floor: the x1 zoom prints 9 px names', 'src/render/world-type.js', 'return Math.max(1, Math.round(Number(z) || 1), least);', 'return Math.max(1, Math.round(Number(z) || 1));'],
  ['WT-DRAW smoothing left on', 'src/render/world-type.js', '      ctx.imageSmoothingEnabled = false;\n', '      ctx.imageSmoothingEnabled = true;\n'],
  ['WT-DRAW the drawer takes the zoom as handed', 'src/render/world-type.js', '      const k = typeScale(z, dprNow(), face);', '      const k = Math.max(1, Math.round(z));'],
  ['WT-DRAW a color of its own', 'src/render/world-type.js', '    if (!colour) continue;\n    g.fillStyle = colour;', "    g.fillStyle = colour || '#ffffff';"],
  ['WT-DRAW every line painted again', 'src/render/world-type.js', '    if (c) { kept.delete(k); kept.set(k, c); return c; }', '    if (false) return c;'],
  ['WT-WORLD names back in the web face', 'src/world/render/canvas-backend.js', "typed: wt.covers(p.text, 'plate') && (!p.title || wt.covers(p.title, 'plate'))", 'typed: false'],
  ['WT-WORLD a townsperson\'s name laid before a player\'s', 'src/world/render/canvas-backend.js', "p.kind === 'folk' ? 2 : 1", "p.kind === 'folk' ? 1 : 1"],
  ['WT-WORLD floats back in the web face', 'src/world/render/canvas-backend.js', "const face = f.heavy && wt.covers(f.text, 'big') ? 'big' : ['bold', 'plate'].find((n) => wt.covers(f.text, n));", 'const face = null;'],
  ['WT-WORLD a heavy blow in the plain figures', 'src/world/render/canvas-backend.js', "const face = f.heavy && wt.covers(f.text, 'big') ? 'big'", "const face = false ? 'big'"],
  ['WT-WORLD the bleed badge back in the web face', 'src/world/render/canvas-backend.js', "typed = wt.covers(text, 'bold'), dot", 'typed = false, dot'],
  ['WT-WORLD the Bleed mark lies on the name', 'src/world/render/canvas-backend.js', 'put(m, Math.round(r - m.w - 1),', 'put(m, Math.round(box.l),'],
  ['WT-STACK floats print over each other', 'src/world/core/plates.js', '      for (const q of laid) if (b.l < q.r && b.r > q.l && b.t - d < q.b && b.b - d > q.t) { d = b.b - q.t; moved = true; }\n', ''],
  ['WT-STACK the oldest float keeps its spot', 'src/world/core/plates.js', 'ageOf(i) - ageOf(j) || j - i', 'ageOf(j) - ageOf(i) || i - j'],
  ['WT-WORLD the floats drawn where they would stand', 'src/world/render/canvas-backend.js', 'y = box.b - Math.round(spots[i].up);', 'y = box.b;'],
  ['WT-STACK floats print over the names (qa-late-1211 a)', 'src/world/core/plates.js', 'const laid = plates.map((q) => ({ l: q.l, r: q.r, t: q.t, b: q.b })), up', 'const laid = [], up'],
  ['WT-STACK the World lays the floats with no names', 'src/world/render/canvas-backend.js', 'plates: laid.map(({ box }) => box).concat(markHits, signs)', 'plates: [].concat(markHits, signs)'],
  ['WT-PLACE the newest is placed first', 'src/world/core/plates.js', 'ageOf(boxes[j]) - ageOf(boxes[i]) || rank', 'ageOf(boxes[i]) - ageOf(boxes[j]) || rank'],
  ['WT-PLACE a light blow takes the middle', 'src/world/core/plates.js', '|| rank(boxes[j]) - rank(boxes[i]) || i - j);\n  const laid = [], out', '|| i - j);\n  const laid = [], out'],
  ['WT-PLACE no place is kept', 'src/world/core/plates.js', 'const had = b.id === undefined ? undefined : mem.get(b.id);', 'const had = undefined;'],
  ['WT-PLACE no air between two', 'src/world/core/plates.js', '!on(laid, dx, up, gapX * air, gapY * air)', '!on(laid, dx, up, 0, 0)'],
  ['WT-PLACE a number rises into a name', 'src/world/core/plates.js', 'b.t - up - rest < q.b', 'b.t - up < q.b'],
  ['WT-PLACE on another body\'s health bar', 'src/world/core/plates.js', 'const others = bars.filter((q) => q.unit === undefined || q.unit !== b.unit);', 'const others = [];'],
  ['WT-PLACE a word lies over the party', 'src/world/core/plates.js', 'if (n < least && clear(p.dx, p.up))', 'if (false)'],
  ['WT-PLACE a word beside its hero covers the next', 'src/world/core/plates.js', 'n = least ? covers(p) : 0', 'n = 0'],
  ['WT-PLACE its own bar pushes it off', 'src/world/core/plates.js', 'const others = bars.filter((q) => q.unit === undefined || q.unit !== b.unit);', 'const others = bars;'],
  ['WT-PLACE the first clear place, not the nearest', 'src/world/core/plates.js', '(!at || far(q) < far(at))', '!at'],
  ['WT-PLACE low on the next body', 'src/world/core/plates.js', '(Math.abs(q.dx) > w / 2 || q.up < -LOW * unit)', 'q.up < -LOW * unit'],
  ['WT-PLACE a number prints on a sign', 'src/world/render/canvas-backend.js', 'HEAD_SIGNS.has(e.id) && e.alpha > 0', 'false'],
  ['WT-PLACE a number leaves its body for the next', 'src/world/render/canvas-backend.js', 'under ? -UNDER_SIGN * z : ', ''],
  ['WT-PLACE a word takes the foot', 'src/world/core/plates.js', 'foot = b.word ? line : 0', 'foot = 0'],
  ['WT-PLACE the World gives a float no name of its own', 'src/world/render/canvas-backend.js', '({ ...box, id: f.id, unit: f.unit', '({ ...box, unit: f.unit'],
  ['WT-PLACE the drawing list drops it', 'src/world/core/compose.js', 'if (h) floats.push({ id: f.id, text', 'if (h) floats.push({ text'],
  ['WT-BUDGET the World draws every float (qa-mid-1211 g)', 'src/world/render/canvas-backend.js', 'const floats = budgetFloats(list.floats || []).map((f) => {', 'const floats = (list.floats || []).map((f) => {'],
  ['WT-BUDGET no budget over one unit', 'src/world/core/plates.js', '    if (n >= perUnit) continue;\n', ''],
  ['WT-BUDGET no budget on the screen', 'src/world/core/plates.js', '    if (kept.size >= screen) break;\n', ''],
  ['WT-BUDGET the oldest floats kept', 'src/world/core/plates.js', 'ageOf(floats[i]) - ageOf(floats[j]) || j - i', 'ageOf(floats[j]) - ageOf(floats[i]) || i - j'],
  ['WT-BUDGET blows push a Level out', 'src/world/core/plates.js', 'rank = (f) => (f.big ? 2 : f.heavy ? 1 : f.faint ? -1 : 0);', 'rank = () => 0;'],
  ['WT-BUDGET a heavy blow counts as a light one', 'src/world/core/plates.js', 'rank = (f) => (f.big ? 2 : f.heavy ? 1 : f.faint ? -1 : 0);', 'rank = (f) => (f.big ? 2 : 0);'],
  ['WT-BUDGET the budget loosened', 'src/world/core/plates.js', 'export const FLOATS_PER_UNIT = 3;', 'export const FLOATS_PER_UNIT = 5;'],
  ['WT-WORLD a heavy blow laid out at its resting size', 'src/world/render/canvas-backend.js', 'room = tf + most;', 'room = tf;'],
  ['WT-PREVIEW a long name runs off the canvas', 'src/app/hero-create.js', "while (text.length > 2 && typeWidth(text, 'plate') * z > width)", 'while (false)'],
  ['WT-PREVIEW a long name drops under the floor', 'src/app/hero-create.js', "const least = typeScale(1, dpr, 'plate');", 'const least = 1;'],
];

const at = process.argv.indexOf('--sheet');
if (at > 0) await sheet(process.argv[at + 1] || join(ROOT, 'art/review/world-type-sheet.png'));
else {
  process.exit(await runPureGuard({ guard: GUARD, green: 'the World\'s words are pixel type on its grid, whole scales, never under 12 px; the preview\'s name fits',
    pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
}
