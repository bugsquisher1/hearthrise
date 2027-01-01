#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/perf-budget.mjs — THE HUNT PAGE HOLDS ITS FRAME, HEAP AND DOM BUDGET.
//
//   node tests/perf-budget.mjs                 the CI run: Chromium 1440x900, a 4-minute scenario, budgets
//   node tests/perf-budget.mjs --measure       the full table: Chromium AND Firefox, 1440x900 AND 922x423,
//                                              10 minutes each (--minutes N, --browsers chromium,firefox,
//                                              --sizes 1440x900,922x423 narrow it); prints, never fails
//   node tests/perf-budget.mjs --mutate        every planted defect must turn the budget RED
//   node tests/perf-budget.mjs --mutate --shard=K/N   the Kth of N shards, balanced by each mutant's scenario length
//
// mutant-anchors: src/social/social-session.js src/shell/away-recap.js src/shell/alerts.js src/world/render/frame-sig.js src/world/render/ground-chunks.js src/shell/widgets/action-bar.js src/app/boot.js src/session/page-away.js src/world/world-boot.js src/world/core/compose.js src/world/render/canvas-backend.js src/app/world-pane.js src/shell/widgets/analyzer.js src/shell/shell.js src/session/character-session.js src/hunt-view/combat-log.js src/render/images.js src/app/world-view.js src/shell/body-loader.js
// mutant-writes-tree: no — probes and mutants are served from memory (tests/_client-harness.mjs serve overrides)
//
// THE SCENARIO (Andy, Firefox, live v0.2.23: "the page is slowing down", "the analyser seems to have slowed
// down on real-time updates", "2nd char starts to run away after death"). The REAL client (play.html) over a
// scripted server whose hunt is the edge's own engine (tests/hunt-live.mjs HARNESS: hunt-settle.js huntLive,
// accrual.js accrueHunt) on The Sewer: a party of the account's two heroes at density 8, the first viewed.
// The server settles every 10 s (the pg_cron tick) and answers every poll with the asking hero's start point.
// Along the run: the analyzer open, a hero switch A -> B -> A, an alert storm (party invites, 20 s), a hidden
// tab (the frame loop held, then resumed), and the tank's death mid-pull (the party's hunt ends for both): a deadly case
// built from data at the kill (DEATH: the Sewer's rows lifted on the server and on the page alike), the end awaited, then
// the still town judged after it (deathFails: the end within DEATH.withinMs, the page in town).
//
// WHAT IS MEASURED, in the page, the same way in both browsers:
//   fps            requestAnimationFrame gaps: median and the p5 frame rate, outside the hidden span
//   long frames    gaps > 50 ms (count, worst); the resume after the hidden span is reported apart
//   main thread    per frame: live-engine step, timeline + scene, canvas draw, the whole frame; per answer:
//                  the envelope applied (its listeners included); per tick: the shell's display tick
//   heap           Chromium only (CDP, after a forced GC): used JS heap after the warm-up vs at the end
//   DOM            element count after the warm-up vs at the end, and nodes ADDED per minute (a rebuild)
//   analyzer       patches per minute, its session clock against the hunt's real elapsed time (behind by,
//                  and how often it ran backwards), and the longest its kill count stood still while hunting
//   the run-away   the second hero's drawn path from the death on: how far it walks, and for how long
//   a still world  PB-IDLE (old-laptop player 10-31): the same draw list paints nothing, the ground of a camera that stands is
//                  composed once, and a kept frame is the frame a full redraw paints (PB-PIX); the real town after the hunt
//                  paints what changes, never the frame rate
//   a still page   PB-QUIET (panel 10-31): the same town, a slot's tip open: DOM changes and style recalcs a second, never a frame's or a tick's worth
//   a hidden page  PB-AWAY: past the grace it asks the server nothing, shown again it catches up at once
//   what it asks   PB-REQ (beta cost 2026-11-01): requests a minute by verb, a hunt in view and the still town: each is a cost per
//                  player the server pays for ever, so the totals, the social poll and the away stamp each hold a budget
//   let go         PB-LEAK: DOM nodes and listeners after a forced GC, per hero switch and per bag open in a hunt
//   the ground     PB-HELD (main run 40417203016): every map's ground (compose.js groundOf; the town's is 22k dual
//                  tiles) is made once, in a task of its own: never inside a frame, never twice for one map
//   the town's view PB-VIEW: a town frame that names no missing sheet paints what a frame with every sheet paints, at a sample of every stand, and a chunk baked with
//                  a hole off screen is baked again once its sheet lands (src/world/view-sheets.js)
//   what held it   each frame the page held over 50 ms is printed with its Long Animation Frame (entry point,
//                  script ms, forced layout, render) and the probes' clocks inside it, so a red names its cause
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { signIn } from './_client-harness.mjs';
import { HARNESS as LIVE_H } from './hunt-live.mjs';
import { LOG_MAX_LINES } from '../src/data/combat-text.js';
import { STATIONS } from '../src/data/world/stations.js';
import { scopedMutants, planShards, checkShards } from '../tools/lib/mutant-scope.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { pressBar } from './_bar.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LIVE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope-live.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const HUNT = 'millrace_sewer';
const WEAPON = Object.freeze({ melee_dps: 'hammer', ranger: 'ranged', tank: 'sword' });
const TICK_MS = 10000;   // the server's settle cadence (pg_cron, live-world-decision)

const TOWN_TAIL_MS = 60000;
/* THE DEATH SCENE (makeServer): from the kill, a blow of at least 1/6 of the tank's max HP at a 60% to-hit at least; the hunt ends within
   withinMs (measured in node, a kill every 5 s from 150 to 300 s in: 10-35 s on the formula's Sewer, 0-35 s on its reshaped blows,
   x1.6 at 1/1.6 the to-hit; the longest a kill between two pulls. The page, 3 CI runs on the reshaped rows: 24.6, 9.2, 5.8 s),
   and the still town is judged from townAfterMs past the end, never before (the page reads the end, sums it up and walks back). */
const DEATH = Object.freeze({ share: 6, hit: 0.6, withinMs: 60000, townAfterMs: 20000 });
const SHOW_ANSWER_HELD_MS = 1500;   // PB-AWAY: the show's answer waits this long, so its catch-up is at the route first on every run (scenario)
const WARM_MIN_MS = 15000;           // the warm-up's floor: atlases, the first start point, both heroes open (scenario)
const WARM_MAX_MS = 45000;           // ...and its ceiling: what it waits for (warmedUp) not on screen by then is a page error

/** A FAILED PRESS SAYS WHY (run 49535557191 perf: "chat: page.click: Timeout 2500ms exceeded." and nothing else, so the red named no
    cause): its first line, then the call log's last distinct steps (the control it waited for, and what it found: not visible, not
    stable, another element taking the pointer). Pure. */
function pressWhy(e) {
  const lines = String((e && e.message) || e).replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim().replace(/^-\s*/, '').trim()).filter(Boolean);
  const steps = lines.slice(1).filter((l) => l !== 'Call log:' && !/^retrying |^waiting \d+ ?ms$/.test(l));
  return [lines[0] || 'no message', ...[...new Set(steps)].slice(-4)].join(' · ');
}

/** WHAT THE WARM-UP WAITS FOR, read in the page: both heroes' tabs (the party's two), the hunt's clock on screen, and the page painting
    (a frame in the last 250 ms). The setup presses that follow (Chat, the analyzer) are pressed on that page, never on one still coming up. */
const warmedUp = () => {
  const P = window.__perf, last = P && P.nf ? P.frames[P.nf - 1] : -Infinity;
  return document.querySelectorAll('.char-tab').length >= 2 && !!(document.querySelector('.ht-clock') || {}).textContent && performance.now() - last < 250;
};
const IDLE_STAND = STATIONS.find((s) => s.kind === 'idle');
/* THE BUDGETS (Chromium, 1440x900, the 4-minute CI scenario), from the measured numbers plus margin. */
const BUDGET = Object.freeze({
  fpsMedianMin: 55,        // rAF frames per second, median over 1 s buckets
  fpsP5Min: 45,            // the 5th-percentile 1 s bucket
  longFrameMs: 100,        // no frame the PAGE held above this (its Long Tasks inside the gap), outside the hidden span and its resume
  longFramesMax: 6,        // frames the page held > 50 ms, outside the hidden span and its resume (a whole-browser stall is reported apart)
  heapGrowthMb: 1.8,       // the JS heap's OBJECTS, warm-up -> end, compiled code apart (heapBytes), both after a forced GC, the probe's own
                           // records stopped and released first (2026-10-22: they were 4-7 of CI's 8.7 MB). Was 4 MB of the used heap, code
                           // and all: the JIT's code grows with each release's code paths (CI: 2.9, 3.4, 4.0, 3.3, 4.2 MB on v0.2.137-141, red on
                           // 141 run 44476966121); local v0.2.140 / 141: used +3.4 / +3.7, of it code +2.5 / +2.7, objects +0.73 / +0.75;
                           // this measure on 141: objects +0.7, code +2.4, used +3.2. 1.5 keeps the room an object leak had before (4 less the code)
                           // 1.5 -> 1.8 on v0.3.58: v0.3.57 read 1.4 here and on CI, v0.3.58 1.55 (more abilities and effects held once drawn), and 1.7
                           // over 10 minutes where a leak at that rate would read 3.9; both planted leaks below still turn it red
  domGrowth: 150,          // elements, warm-up -> the death, the combat log's lines apart (they are capped on their own)
  addedPerMin: 3000,       // DOM nodes added per minute (a per-frame rebuild adds tens of thousands)
  analyzerBehindMs: 2500,  // the analyzer's session clock against the hunt's real elapsed time
  analyzerBackMs: 1500,    // the clock never runs backwards more than this
  paintsInAnswers: 2,      // shell repaints made INSIDE an applied answer (its cascade of emits is painted once, after it)
  drawsOffLoop: 6,         // World canvas draws outside the frame loop while it runs (mounts, a shown tab), never one per answer
  tokenReadsInDraw: 200,   // --world-* tokens read off the live style inside draws after the warm-up (kept: a few re-reads after a
                           // theme or resize; unkept: ~30 a frame, perf lane 2026-10-28)
  idlePaintsIn10s: 300,    // PB-IDLE: a still scene whose only change is a clip's frame turning, at 60 frames a second (600 frames)
  townPaintsPerS: 25,      // the real page standing in town after the hunt: the Great Hearth's clip at most, never the frame rate
  townWritesPerS: 10,      // PB-QUIET (panel 10-31: about 30 DOM changes a second, a style recalc every frame), the same page, a slot's tip open:
                           // DOM changes a second, each added node one; measured 0.0-3.6 (a frame's worth is 60, a rebuilt tip 12 more)
  townRecalcPerS: 40,      // ...and style recalcs a second: measured 0.3-19; a write a frame is 60
  leakNodesPerAct: 60,     // PB-LEAK: DOM nodes left after a forced GC per hero switch or bag open (the live page's own small growth apart from it)
  leakListenersPerAct: 2,  // ...and listeners
  leakHeldNodes: 3200,     // ...and all the page holds in a hunt with two heroes seen: measured 2230-2470 in both interfaces; 4490 with each hero's
                           // first screen kept whole by the scene it opened (scene.js `o`, 12-23)
  huntAsksPerMin: 9,       // PB-REQ, a hunt in view (party of two, a switch and a storm in it): measured 7.5; v0.2.79 10.5
  townAsksPerMin: 20,      // ...and the still town after it: measured 16.2-17.5 (a read every 6 s, a parked hero's keepalive, the poll)
  pollPerMin: 3,           // hr_social_poll, one request every 30 s (two in a 30 s bucket at a window's edge)
  stampsInView: 0,         // hr_put_client_states carrying the away stamp while a hunt runs in view: written on the way out (away-recap.js)
});

/* ── the page's probes (served copies only: the shipped files never carry them) ── */
const PROBES = [
  ['src/world/world-boot.js', '    if (typeof character.liveAdvance === \'function\') character.liveAdvance(now);',
    '    if (typeof character.liveAdvance === \'function\') window.__perf.time(\'engine\', () => character.liveAdvance(now));'],
  ['src/world/world-boot.js', '    tl.advance(now);\n    const f = scene.frame(now);',
    '    const f = window.__perf.time(\'scene\', () => { tl.advance(now); return scene.frame(now); });\n    window.__perf.track(now, f);'],
  ['src/world/world-boot.js', '    backend.sync(Object.assign({ name: sc.kind === \'hunt\' ? null : name, title: sc.kind === \'hunt\' ? null : G.playerTitle, roofAlpha, t: now, edges: edges.now(), stillIdle: idleMotion.still() }, cast));',
    '    window.__perf.time(\'draw\', () => backend.sync(Object.assign({ name: sc.kind === \'hunt\' ? null : name, title: sc.kind === \'hunt\' ? null : G.playerTitle, roofAlpha, t: now, edges: edges.now(), stillIdle: idleMotion.still() }, cast)));'],
  ['src/world/world-boot.js', '    last = t; DRAWN.frames++;\n    try { step(dt); }', '    last = t; DRAWN.frames++;\n    try { window.__perf.time(\'frame\', () => step(dt)); }'],
  ['src/shell/shell.js', 'const ticker = host.setInterval(() => { if (!doc.hidden) patchComponents(); }, DISPLAY_TICK_MS);',
    'const ticker = host.setInterval(() => { if (!doc.hidden) window.__perf.time(\'shellTick\', patchComponents); }, DISPLAY_TICK_MS);'],
  ['src/shell/shell.js', '    paint() { followSummary(); paintWidgets(); for (const id of wm.openIds()) if (WINDOW_RENDERERS[id] && WINDOW_RENDERERS[id].patch) refresh(id); coach(); },',
    '    paint() { window.__perf.time(\'shellPaint\', () => { followSummary(); paintWidgets(); for (const id of wm.openIds()) if (WINDOW_RENDERERS[id] && WINDOW_RENDERERS[id].patch) refresh(id); coach(); }); },'],
  ['src/session/character-session.js', '  _take(body, why) {\n',
    '  _take(body, why) { return window.__perf.time(\'envelope\', () => this.__take(body, why)); }\n  __take(body, why) {\n'],
  ['src/shell/widgets/analyzer.js', 'renderAnalyzer.patch = function patchAnalyzer(el, ctx) {\n',
    'renderAnalyzer.patch = function patchAnalyzer(el, ctx) {\n  window.__perf.count(\'analyzer\');\n'],
  /* the length it is about to write, before "7m" rounds it: a clock half a minute late reads right in words until the minute turns */
  ['src/shell/widgets/analyzer.js', '  text(panel.querySelector(\'[data-clock="session"]\'), ',
    '  window.__perf.sessionMs = sessionMs;\n  text(panel.querySelector(\'[data-clock="session"]\'), '],
  /* every sheet handed out over the whole run (boot and the town after the death), by kind */
  ['src/render/images.js', '  HELD.set(url, ready);\n',
    '  HELD.set(url, ready);\n  ready.then((s) => { window.__perf.sheets[s instanceof ImageBitmap ? \'bitmap\' : \'img\']++; }, () => {});\n'],
  /* every ground made (the town's is 22k dual tiles): never inside a frame, never twice for one map */
  ['src/world/core/compose.js', '  if (!g) byBook.set(book, g = groundTiles(map, book, tables, T));',
    '  if (!g) byBook.set(book, g = window.__perf ? window.__perf.ground(map, () => groundTiles(map, book, tables, T)) : groundTiles(map, book, tables, T));'],
  /* ...and a ground made in slices (groundOfSliced, a scene being prepared): registered when kept, each slice timed */
  ['src/world/core/compose.js', '  byBook.set(book, made);\n  return made;',
    '  byBook.set(book, window.__perf ? window.__perf.ground(map, () => made) : made);\n  return made;'],
  ['src/world/core/compose.js', '        const r = runFor(it, o.now, budget);',
    '        const r = window.__perf ? window.__perf.time(\'groundSlice\', () => runFor(it, o.now, budget)) : runFor(it, o.now, budget);'],
  /* every frame the World really paints (a held one paints nothing) */
  ['src/world/render/canvas-backend.js', '    kept.painted++;\n', '    kept.painted++; if (window.__perf) window.__perf.count(\'paint\');\n'],
  /* the page's own monster rows (the one module every engine file reads): the death scene lifts on the page the rows it lifts on the server */
  ['src/data/monsters.js', 'export const MONSTERS = {', 'export const MONSTERS = globalThis.__perfMonsters = {'],
];

/* ── the planted defects (--mutate): each must turn a budget red ── */
const MUTANTS = [
  ['a per-frame DOM rebuild (the world chrome re-rendered every frame)', 'src/world/world-boot.js',
    '  function step(dt) {\n    const G = view();\n', '  function step(dt) {\n    chrome.innerHTML = chrome.innerHTML;\n    const G = view();\n', /^(dom|fps|long)/],
  ['a per-frame buffer kept for ever (an unbounded push each frame; the heap measure must see it, not the probe)', 'src/world/world-boot.js',
    '  function step(dt) {\n    const G = view();\n', '  function step(dt) {\n    (globalThis.__kept || (globalThis.__kept = [])).push(new Array(128).fill(dt));\n    const G = view();\n', /^heap/, 'scenario', 4],
  ['the frame path blocks the main thread 200 ms every 20 s (a busy loop: the page, not the runner, holds the frame)', 'src/world/world-boot.js',
    '  function step(dt) {\n    const G = view();\n', '  function step(dt) {\n    { const b = Math.floor(performance.now() / 20000); if (b !== step.b) { step.b = b; const t = performance.now(); while (performance.now() - t < 200); } }\n    const G = view();\n', /^long frame/, 'scenario', 4],
  ['an unbounded log (the combat log keeps every line, rendered in the log)', 'src/hunt-view/combat-log.js',
    '    if (lines.length > LOG_MAX_LINES) lines.splice(0, lines.length - LOG_MAX_LINES);\n', '', /^(heap|dom)/, 'scenario', 4],
  ['a hero switch: the page\'s settings cleared before the old screen is off it (PB-ONCE)', 'src/shell/shell.js',
    '      shell.remove(); screen.remove();\n      clearPlayPrefs(ctx.doc);', '      clearPlayPrefs(ctx.doc);\n      shell.remove(); screen.remove();', /^once: \d+ of the page/, 'leak'],
  ['a hero switch: the widgets written again as the mount ends (PB-ONCE)', 'src/shell/shell.js',
    'aside.waits(row))).length) paintWidgets();', 'aside.waits(row))).length + 1) paintWidgets();', /^once: a hero's widgets/, 'leak'],
  ['every answer repaints the shell and draws the World again inside it (live v0.2.23)', 'src/app/world-pane.js',
    'const offChar = character.subscribe(() => { if (!queued) { queued = true; if (!mounting) queueMicrotask(repaint); } });',
    'const offChar = character.subscribe(() => { if (runtime) runtime.sync(); shell.paint(); });', /^repaint/],
  ['the World draws a frame on every answer although its loop runs', 'src/world/world-boot.js',
    "if (panel.classList.contains('active') && !(running && live())) {", "if (panel.classList.contains('active')) {", /^repaint/, 'scenario', 4],
  ["the analyzer clock runs from each answer's arrival (live v0.2.23)", 'src/shell/widgets/analyzer.js',
    "const sessionMs = sessionClockMs(a, serverNowOf(ctx.character), scope === 'party')", "const sessionMs = a.sessionMs === null ? null : a.sessionMs + live", /^analyzer/],
  ['a shadow mask kept although a monster moved', 'src/world/render/canvas-backend.js',
    "if (sh.type === 'ellipse') k += '|e' + sh.cx + ',' + sh.cy + ',' + sh.w + ',' + sh.h;", "if (sh.type === 'ellipse') k += '|e';", /^PB-PIX/, 'pix'],
  ['the kept shadows of trees and walls stay where the camera was when it walks on', 'src/world/render/canvas-backend.js',
    's.drawImage(casts.c, castAt.x - view.ox, castAt.y - view.oy);', 's.drawImage(casts.c, -CAST_PAD, -CAST_PAD);', /^PB-PIX/, 'pix'],
  ['the world sheets handed to the canvas as <img> (its first draw prepares a whole sheet inside the frame: v0.2.50, run 40321779709)', 'src/render/images.js',
    "  const bitmap = !!win && typeof win.createImageBitmap === 'function';", '  const bitmap = false;', /^sheets/],
  ['the town derived inside the frame that enters it (main run 40417203016: a 117 ms frame back from the hunt)', 'src/world/world-boot.js',
    '    if (!needs.has(sc.map) || !(viewSheets.opensOnView(sc.map) || sheets.ready(needs.get(sc.map))) || waiting.has(sc.map)) {',
    '    backend.prepare(mapOf(sc.map), artOf(sc.map) || undefined);\n    if (!needs.has(sc.map) || !(viewSheets.opensOnView(sc.map) || sheets.ready(needs.get(sc.map))) || waiting.has(sc.map)) {', /^ground/, 'scenario', 4],
  ['the renderer makes the ground again instead of taking the one its sheets were read from', 'src/world/core/compose.js',
    '  const g = groundOf(map, book, tables, T);\n  GROUNDS.get(map).delete(book);', '  if (GROUNDS.has(map)) GROUNDS.get(map).delete(book);\n  const g = groundOf(map, book, tables, T);\n  GROUNDS.get(map).delete(book);', /^ground/, 'scenario', 4],
  ['the World reads its tokens off the live style on every draw (4.7 s of a 4-minute phone profile at 4x CPU)', 'src/world/world-boot.js',
    '  const css = (name) => { let v = tokens.get(name);', '  const css = (name) => { tokens.clear(); let v = tokens.get(name);', /^tokens/, 'scenario', 2],
  ["the light layer kept although the hero's lamp moved",'src/world/render/canvas-backend.js',
    "for (const p of L.pools) sig += '|' + p.x + ',' + p.y + ',' + p.r + ',' + p.tint + ',' + p.k;", "for (const p of L.pools) sig += '|' + p.r;", /^PB-PIX/, 'pix'],
  ['a still picture painted every frame (old-laptop player 10-31: 37% of a fast core, 99% at 4x CPU, the picture changing in 1% of samples)', 'src/world/render/canvas-backend.js',
    'const changed = frameChanged(list, fv);', 'const changed = (frameChanged(list, fv), true);', /^PB-IDLE/, 'pix'],
  ['a frame held although the ground under it changed (its turn left out of the frame)', 'src/world/render/canvas-backend.js',
    '    s.add(floorTurn);\n', '', /^PB-(PIX|VIEW)/, 'pix'],
  ['a frame held although a unit\'s bar, float, effect or name moved (only the sprites compared)', 'src/world/render/canvas-backend.js',
    '    s.add(Object.assign({}, list, { decals: null }));\n', '    s.add(list.sprites);\n', /^PB-PIX/, 'pix'],
  ['a frame held although a corpse tone changed (its field left out of the walk)', 'src/world/render/frame-sig.js',
    "      if (k === UNDRAWN) { put(!!v[k]); continue; }\n", "      if (k === UNDRAWN || k === 'grey') continue;\n", /^PB-PIX/, 'pix'],
  ['the ground composed again on every paint of a camera that stands', 'src/world/render/canvas-backend.js',
    'if (s.end()) { floorGood = false;', 'if ((s.end(), true)) { floorGood = false;', /^PB-IDLE/, 'pix'],
  ['a town frame shown without the sheets of its ground (only its sprites named)', 'src/world/render/canvas-backend.js',
    'const sets = ground.setsIn(chunksOf(view, 0), seen);', 'const sets = new Set();', /^PB-VIEW/, 'pix'],
  ['a town frame shown without the sheets of what stands in it', 'src/world/render/canvas-backend.js',
    'for (const l of [list.decals, list.sprites, list.raised]) for (const d of l) if (d.set && meets(d)) sets.add(d.set);', 'for (const l of [list.decals, list.raised]) for (const d of l) if (d.set && meets(d)) sets.add(d.set);', /^PB-VIEW/, 'pix'],
  ['a town frame shown without the sheet of an effect in it', 'src/world/render/canvas-backend.js',
    '      for (const d of list.fx || []) if (d.set) sets.add(d.set);\n', '', /^PB-VIEW/, 'pix'],
  ['a town frame shown without the sheet whose shadow falls on it', 'src/world/render/canvas-backend.js',
    "      for (const sh of /** @type {any[]} */ (list.shadows)) if (sh.type === 'cast' && sh.sprite.set && meets(castBox(sh.sprite, sh.m))) sets.add(sh.sprite.set);\n", '', /^PB-VIEW/, 'pix'],
  ['a town frame shown without the sheet of a shadow falling in from a sprite past the view (named by the sprite\'s box)', 'src/world/render/canvas-backend.js',
    'meets(castBox(sh.sprite, sh.m))', 'meets(sh.sprite)', /^PB-VIEW/, 'pix'],
  ['a chunk baked with a hole is kept for ever', 'src/world/render/ground-chunks.js',
    '(holed.has(key) && complete(key)) ||', '', /^PB-VIEW/, 'pix'],
  ['the ground kept although the camera moved', 'src/world/render/canvas-backend.js',
    '    s.add(view.ox); s.add(view.oy); s.add(view.w); s.add(view.h);\n    s.add(decals);\n', '    s.add(view.w); s.add(view.h);\n    s.add(decals);\n', /^PB-PIX/, 'pix'],
  ['the real town repainted every frame', 'src/world/render/canvas-backend.js',
    'const changed = frameChanged(list, fv);', 'const changed = (frameChanged(list, fv), true);', /^town paints/, 'scenario', 3],
  ['the World writes its banner\'s hidden every frame (panel 10-31: a style recalc every frame, 60 DOM changes a second, nothing moving)', 'src/world/world-boot.js',
    "idle.innerHTML = banner || ''; idle.hidden = !banner; }", "idle.innerHTML = banner || ''; }\n    idle.hidden = !banner;", /^town writes/, 'scenario', 3],
  ['an open slot tip is rebuilt every display tick (panel 10-31: 12 DOM changes a second, 4 layouts)', 'src/shell/widgets/iron-layers.js',
    'if (html !== st.html) { tip.innerHTML', 'if (tip) { tip.innerHTML', /^town writes/, 'scenario', 3],
  ['the away stamp is written every minute again (beta cost 11-01: 1 of a hunt\'s 8.3 requests a minute, per hero)', 'src/shell/away-recap.js',
    'export const STAMP_EVERY_MS = AWAY_MIN_MS;', 'export const STAMP_EVERY_MS = 60 * 1000;', /^asks: .*away stamp/, 'scenario', 4],
  ['the online count is asked apart from the social poll again (beta cost 11-01: 2 requests a minute for nothing)', 'src/social/social-session.js',
    '    return this.online.take(read ? ans.body : null);', "    this._account.server.rpc('hr_players_online', { p_slots: this.online.slots() });\n    return this.online.take(read ? ans.body : null);", /^asks: .*apart/, 'scenario', 4],
  ['the social poll is sent twice as often (the total must see what no verb budget names)', 'src/social/social-session.js',
    "this._poll = set(() => { if (!this._away", "this._poll = set(() => { this.reread(); this.reread(); if (!this._away", /^asks: .*a minute/, 'scenario', 4],
  /* THE DEATH SCENE (DEATH, deathFails): an ended hunt the page still holds open never takes it back to town */
  ['the world pane keeps the ended hunt\'s scene (the page never goes back to town)', 'src/app/world-view.js',
    "  if (st.active_kind === 'combat' && typeof st.active_id === 'string') {\n    const hunt = HUNT_INDEX[st.active_id];",
    "  if (st.active_kind === 'combat' && typeof st.active_id === 'string') scratch.lastHunt = st.active_id;\n  if (scratch.lastHunt) {\n    const hunt = HUNT_INDEX[scratch.lastHunt];",
    /^death: .*not the town/, 'scenario', 2],
  ['the still town reads every 2 s, never settling to its idle read', 'src/data/town-presence.js', '  idlePollMs: 6000,', '  idlePollMs: 2000,', /^asks: .*still town/, 'scenario', 4],
  ['the page does not say goodbye (its heroes\' stamps stay where they were when it is hidden)', 'src/shell/alerts.js',
    'if (!idle) for (const cs of account.characters()) stampAway(cs, true);', 'if (!idle) for (const cs of []) stampAway(cs, true);', /^asks: .*on the way out/, 'scenario', 4],
  ['a hidden tab goes on asking (old-laptop player 10-31: 64 calls and 1.45 MB in 2 minutes hidden)', 'src/app/boot.js',
    "  doc.addEventListener('visibilitychange', () => { if (account) account.setPageHidden(doc.hidden); });\n", '', /^hidden/, 'scenario', 4, 40000],
  ['ONE ask from a hidden tab, 5 s past the grace (a timer armed on the way out): the budget is 0, so a lone ask is red', 'src/session/page-away.js',
    '    cs._dropChannel();\n    return null;', '    cs._dropChannel();\n    if (cs._viewed) setTimeout(() => cs.hello(), 5000);\n    return null;', /^hidden: the page asked the server 1 time/, 'scenario', 2, 40000],
  ['each bar watches the timeline with its ctx (old-laptop player 10-31: ~1,080 nodes and 35 listeners a hop, never freed)', 'src/shell/widgets/action-bar.js',
    '  const w = cs ? CASTS.get(cs) : null;\n  if (w) return w;\n  const out = { at: new Map(), struck: new Map() };\n  const tl = cs && cs.timeline;\n  if (tl && typeof tl.subscribe === \'function\') tl.subscribe((ev) => {\n    const h = huntOf(cs);\n    if (h && ev) noteCast(out, ev, h.hero.unit, () => { const c = typeof tl.clientAt === \'function\' ? tl.clientAt(ev.atMs) : null; return Number.isFinite(c) ? c : performance.now(); });',
    '  if (ctx.__casts) return ctx.__casts;\n  const out = { at: new Map(), struck: new Map() };\n  ctx.__casts = out;\n  const tl = cs && cs.timeline;\n  if (tl && typeof tl.subscribe === \'function\') tl.subscribe((ev) => {\n    const h = huntOf(cs);\n    if (h && ev) noteCast(out, ev, h.hero.unit, () => { const c = typeof tl.clientAt === \'function\' ? tl.clientAt(ev.atMs) : null; return Number.isFinite(c) ? c : ctx.now(); });', /^leak/, 'leak'],
  ['a hero\'s live scene keeps the pane that opened it (12-23: two whole screens held, 4,490 nodes for 2,250)', 'src/hunt-view/scene.js',
    'roster(readNow())', 'roster(o.read())', /^leak: the page holds/, 'leak'],
  ['a window\'s loader keeps the screen that asked for its file once it has come (two whole screens held: 4,562 nodes for 2,389)', 'src/shell/body-loader.js',
    'const then = told; told = null; if (then) then();', 'const then = told; if (then) then();', /^leak/, 'leak'],
];

/** The served copy of the client: every probe planted once (an anchor that moved is a harness error), then `extra`. */
export function planted(extra) {
  const files = {};
  const put = (file, from, to, what) => {
    const src = files[file] ?? readFileSync(join(ROOT, file), 'utf8');
    if (src.split(from).length !== 2) throw new Error(`harness: the anchor for ${what} in ${file} is not found exactly once`);
    files[file] = src.replace(from, () => to);
  };
  for (const [file, from, to] of PROBES) put(file, from, to, 'a probe');
  for (const [name, file, from, to] of extra || []) put(file, from, to, '"' + name + '"');
  return files;
}

/* The page's recorder: rAF gaps, the hidden-tab emulation, the probes' clocks, DOM churn, analyzer samples. */
const INIT = `(() => {
  const P = window.__perf = { t: Object.create(null), c: Object.create(null), frames: new Float64Array(120000), nf: 0,
    marks: [], samples: [], dom: [], added: 0, long: [], ltOk: false, path: [], trackOn: false, stopped: false, sheets: { bitmap: 0, img: 0 }, spans: [] };
  /* depth: a canvas draw or a shell paint INSIDE an applied answer is counted apart (one answer, one paint, no draw) */
  const depth = Object.create(null);
  P.time = (k, fn) => { const a = performance.now(); depth[k] = (depth[k] || 0) + 1;
    if (depth.envelope && k !== 'envelope' && !document.hidden) P.count(k + 'InEnvelope');
    if (k === 'draw' && !depth.frame && !document.hidden) P.count('drawOffLoop');
    try { return fn(); } finally { depth[k]--; const d = performance.now() - a;
    const r = P.t[k] || (P.t[k] = { n: 0, ms: 0, max: 0, over: 0 }); r.n++; r.ms += d; if (d > r.max) r.max = d; if (d > 16) { r.over++; if (!P.stopped && P.spans.length < 5000) P.spans.push([a, d, k]); } } };
  P.count = (k) => { P.c[k] = (P.c[k] || 0) + 1; };
  /* PB-TOKENS: a --world-* token read off the live computed style INSIDE a canvas draw (it re-runs style for whatever
     the shell just wrote); the World keeps its tokens (world-boot.js css) */
  const gpv = CSSStyleDeclaration.prototype.getPropertyValue;
  CSSStyleDeclaration.prototype.getPropertyValue = function (n) { if (depth.draw && typeof n === 'string' && n.startsWith('--world-')) P.count('tokenReadsInDraw'); return gpv.call(this, n); };
  const grounds = new WeakSet();
  P.ground = (map, fn) => { if (depth.frame && !document.hidden) P.count('groundInFrame'); if (grounds.has(map)) P.count('groundRemade'); grounds.add(map); return P.time('ground', fn); };
  P.mark = (name) => P.marks.push([performance.now(), name]);
  let tn = 0;
  P.track = (now, f) => { if (P.stopped || (!P.trackOn && (tn++ % 15)) || P.path.length > 30000) return;
    const us = f.units.filter((u) => u.anim !== undefined).concat(f.hero ? [Object.assign({ anim: 'viewed' }, f.hero, { id: 'viewed' })] : []);
    P.path.push([performance.now(), us.map((u) => [u.unit, +(+u.x).toFixed(2), +(+u.y).toFixed(2), u.anim, u.id])]); };
  /* THE HIDDEN TAB: document.hidden flips, visibilitychange fires, requestAnimationFrame holds its callbacks. */
  const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window);
  let hidden = false; const held = new Map(); let hid = 0;
  window.requestAnimationFrame = (cb) => { if (!hidden) return raf(cb); held.set(--hid, cb); return hid; };
  window.cancelAnimationFrame = (id) => (id < 0 ? held.delete(id) : caf(id));
  Object.defineProperty(Document.prototype, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(Document.prototype, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
  P.hide = (on) => { hidden = on; P.mark(on ? 'hidden' : 'shown'); document.dispatchEvent(new Event('visibilitychange'));
    if (!on) { const q = Array.from(held.values()); held.clear(); for (const cb of q) raf(cb); } };
  const rec = (t) => { if (P.nf < P.frames.length) P.frames[P.nf++] = t; window.requestAnimationFrame(rec); };
  window.requestAnimationFrame(rec);
  try { new PerformanceObserver((l) => { if (!P.stopped) for (const e of l.getEntries()) P.long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); P.ltOk = (PerformanceObserver.supportedEntryTypes || []).includes('longtask'); } catch (e) {}
  /* WHAT HELD IT (Long Animation Frames, Chromium): each frame over 50 ms with its scripts, so a red names its cause */
  P.loaf = [];
  try { new PerformanceObserver((l) => { if (!P.stopped) for (const e of l.getEntries()) P.loaf.push([e.startTime, e.duration, e.blockingDuration, e.renderStart, e.styleAndLayoutStart,
    (e.scripts || []).map((x) => [x.invoker, x.invokerType, (x.sourceURL || '').split('/').pop() + ':' + (x.sourceFunctionName || '') + '@' + x.sourceCharPosition, Math.round(x.duration), Math.round(x.forcedStyleAndLayoutDuration || 0), Math.round(x.startTime)])]); }).observe({ type: 'long-animation-frame', buffered: true }); } catch (e) {}
  const mo = new MutationObserver((ms) => { for (const m of ms) P.added += m.addedNodes.length; });
  const watch = () => mo.observe(document.documentElement, { childList: true, subtree: true });
  if (document.documentElement) watch(); else document.addEventListener('DOMContentLoaded', watch);
  setInterval(() => { if (P.stopped) return;
    const q = (s) => { const e = document.querySelector(s); return e ? e.textContent : null; };
    P.samples.push([Date.now(), performance.now(), q('.ha-analyzer [data-clock="session"]'), q('.ha-analyzer [data-sec="totals"] [data-stat="kills"]'), q('.ht-clock'), (document.querySelector('[data-live]') || { dataset: {} }).dataset.live || null, P.sessionMs]);
  }, 250);
  setInterval(() => P.stopped || P.dom.push([performance.now(), document.getElementsByTagName('*').length, P.added, document.querySelectorAll('.hc-log.is-combat .hc-line').length]), 2000);
})();`;

/* ── the scripted server ── */
async function makeServer(second = 'melee_dps') {
  const H = await import('./_client-harness.mjs');
  const LM = await LIVE_H.load(ROOT);
  const T0 = LIVE_H.T0;
  const UID = H.UID;
  const mis = [LIVE_H.memberOf(LM, UID, 0, 'tank', 14), LIVE_H.memberOf(LM, UID, 1, second, 14)];
  mis[1].key = UID + ':1'; mis[1].slot = 1;
  for (const m of mis) { m.huntId = HUNT; m.hero = Object.assign({}, m.hero, { density: 8 }); }
  /* endsOut: the fallen tank's session is over, as on the edge (hunt-live.mjs server o.endsOut); before, the harness seated it again and the
     scene's end waited on a SECOND death, 10 to 62 s past the kill by where it fell in the pull (run 49356626670 perf: 68 s) */
  const srv = LIVE_H.server(LM, mis, { hunt: HUNT, endsOut: true });
  /* THE DEADLY CASE, BUILT FROM DATA (lane/b-ground-formula-fix): from the kill on, every Sewer monster's blow reaches DEATH.share
     of the tank's max HP and hits it DEATH.hit of the time (tests/hunt-live.mjs deadlyRows, the engine's own pricing), on this
     server's rows AND the page's (the monsters.js probe), so the prediction plays what the server settles. Before, the scene
     leaned on the Sewer's own bite: on the formula's gentle rows a kill between pulls let the tank regenerate to full and the hunt
     ran on to the end of the run (no death, no town). Lifted only at the kill, put back on close. */
  const deadly = LIVE_H.deadlyRows(LM, HUNT, mis[0], { share: DEATH.share, hit: DEATH.hit });
  /* the hunt began about 30 s before the page loads; the engine's clock lands on the page's by whole minutes */
  const start = Date.now() - 30000 - (((Date.now() - 30000 - T0) % 60000) + 60000) % 60000;
  const shift = (ms) => ms - T0 + start;
  const back = (ms) => ms - start + T0;
  const NAMES = ['Ada', 'Bram'];
  const SESS = [randomUUID(), randomUUID()];
  const PARTY = randomUUID();
  /* `settles`: each settle this process ran, [wall ms, its ms]. The engine settles HERE, on the page's machine (GitHub's runner has 2 cores),
     so a held frame with no frame attribution is read against them (printHeld): the page's task, or the box busy with the server's work */
  const S = { ended: false, endedAt: null, killAt: null, killWall: null, storm: false, version: [LIVE.version, LIVE.version], tally: [0, 1].map(() => ({ kills: 0, xp: 0, gold: 0, loot: {} })), settles: [] };
  const tick = () => {
    if (S.ended) return;
    const to = back(Date.now());
    const before = mis.map((m) => ({ xp: m.levelXp, gold: m.gold, unit: m.unitId }));
    const t0 = Date.now(), c = srv.commit(to - (to - T0) % 100);
    S.settles.push([t0, Date.now() - t0]);
    if (S.killAt !== null && to >= S.killAt && !S.killed) {
      /* THE TANK'S DEATH MID-PULL: from this settle on the tank's bar is empty (no food, no Challenge), a
         setup change the start points carry, so the browser's prediction plays the death live */
      mis[0].hero = Object.assign({}, mis[0].hero, { slots: [] });
      /* (the deadly rows are up from the kill itself: the settle that reaches it may already hold the death, and no world) */
      const w = srv.inst.world ? LM.WS.decode(JSON.parse(srv.inst.world)) : null;
      const u = w && w.units.find((x) => x.id === mis[0].unitId);
      if (u) { u.hp = Math.max(1, Math.floor(u.maxHp * 0.15)); u.otHp = 0; }
      if (w) srv.inst.world = JSON.stringify(LM.WS.encode(w));
      S.killed = true;
    }
    if (!c) return;
    for (let i = 0; i < 2; i++) {
      const t = S.tally[i];
      t.xp += mis[i].levelXp - before[i].xp; t.gold += mis[i].gold - before[i].gold;
      for (const e of c.tl.hunt_events || []) if (e.type === 'kill' && e.u === before[i].unit) t.kills++;
    }
    /* A DEATH SENDS ONLY THAT HERO HOME (lane/bag-full-party, hunt-sessions.js ENDS_ALONE): Bram walks home after the fallen tank, his own
       Leave at the instant the server has settled to, so the scene's hunt still ends for the page and its town is judged */
    if (S.killed && mis[0].unitId === null && mis[1].unitId !== null && !mis[1].huntSession.leaveAtMs) {
      mis[1].huntSession = Object.assign({}, mis[1].huntSession, { leaveAtMs: srv.inst.settled_to_ms });
    }
    if (mis.every((m) => m.unitId === null)) { S.ended = true; S.endedAt = shift(srv.inst.settled_to_ms); }
  };
  for (let t = T0 + TICK_MS; t <= back(Date.now()); t += TICK_MS) srv.commit(t);
  const timer = setInterval(tick, TICK_MS);
  /* Every instant in a start point (any number past 1e12: the world's units, cooldowns, lanes and pack
     respawns, the viewer's session, each peer's frozen one) moved onto the page's clock. */
  const deep = (o) => { if (Array.isArray(o)) return o.map(deep); if (o && typeof o === 'object') { for (const k of Object.keys(o)) o[k] = deep(o[k]); return o; }
    return typeof o === 'number' && o > 1e12 ? shift(o) : o; };
  const shiftLive = (live) => {
    const l = clone(live);
    const world = l.instance.world;
    l.instance.world = null;
    deep(l.instance); deep(l.members);
    if (world) {
      l.instance.world = JSON.stringify(LM.WS.encode(deep(LM.WS.decode(JSON.parse(world)))));
      l.instance.world_hash = LM.HT.worldHash(l.instance.world);   // the hash of the world as the page's clock reads it
    }
    return l;
  };
  const iso = (ms) => new Date(ms).toISOString();
  const analyzer = (slot, now) => {
    const t = S.tally[slot];
    const huntMs = Math.max(0, (S.ended ? S.endedAt : shift(srv.inst.settled_to_ms)) - start);
    const wallH = Math.max(1e-9, ((S.ended ? S.endedAt : now) - start) / 3600000);
    const view = { kills: t.kills, xp: { level: t.xp }, gold: t.gold, waste: 0, balance: t.gold,
      per_hour: (now - start) >= 600000 ? { xp: Math.round(t.xp / wallH), gold: Math.round(t.gold / wallH), waste: 0, balance: Math.round(t.gold / wallH) } : null,
      supplies: { own: {}, store: {} }, loot: {} };
    /* the shape of hr_hunt_analyzer_of: hunt_ms is hunted time up to the session's settled_to (hr_hunt_view) */
    return { session: { ended_at: S.ended ? iso(S.endedAt) : null, hunt_from: iso(start), settled_to: iso(S.ended ? S.endedAt : shift(srv.inst.settled_to_ms)) },
      hunt_ms: huntMs, wall_ms: now - start, hero: view, party: view };
  };
  const env = (slot) => {
    const now = Date.now();
    const e = clone(LIVE);
    e.version = ++S.version[slot]; e.now = iso(now); e.name = NAMES[slot]; e.state.slot = slot; e.state.active_id = HUNT;
    const unit = (i) => (mis[i].unitId === null ? (S.ended ? i + 1 : null) : mis[i].unitId);
    const h = e.hunt;
    h.pose = null; h.hunt_id = HUNT; h.session_id = SESS[slot]; h.hero.unit = unit(slot); h.hero.name = NAMES[slot];
    Object.assign(h.session, { id: SESS[slot], hunt: HUNT, seat: slot, unit: unit(slot), instance: srv.inst.id, entered_at: iso(start - 20000),
      hunt_from: iso(start), settled_to: iso(shift(srv.inst.settled_to_ms)) });
    Object.assign(h.instance, { id: srv.inst.id, kind: 'party', settled_to: iso(shift(srv.inst.settled_to_ms)) });
    if (S.ended) {
      h.ended = true;
      Object.assign(h.session, { phase: 'ended', ended_at: iso(S.endedAt), end_reason: slot === 0 ? 'died' : 'left' });
      e.state.active_kind = 'idle'; e.state.active_id = null;
    }
    e.party = { id: PARTY, max: 2, hunt: HUNT, open: false, self: unit(slot), leader: unit(0), self_seat: slot, leader_seat: 0,
      members: [0, 1].map((i) => Object.assign(clone(LIVE.party.members[0]), { seat: i, unit: unit(i), name: NAMES[i], weapon: i ? WEAPON[second] : 'sword', hunting: !S.ended })) };
    e.party_people = [0, 1].map((i) => ({ seat: i, user: UID, slot: i, name: NAMES[i] }));
    e.hunt_analyzer = analyzer(slot, now);
    e.party_invites = S.storm ? Array.from({ length: 5 }, () => ({ id: randomUUID(), hunt: HUNT, from: 'Mira' })) : [];
    return e;
  };
  const answer = (name, args) => {
    const slot = Number.isInteger(args && (args.p_slot ?? args.slot)) ? (args.p_slot ?? args.slot) : 0;
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return bootAnswer(args, (s) => env(s));
    if (name === 'hr_load') return env(slot);
    if (name === 'hr-accrue') {
      const e = env(slot);
      if (S.ended || mis[slot].unitId === null) return Object.assign(e, { accrued: false, settled: false, reason: 'not_due' });
      return Object.assign(e, { accrued: false, settled: false, reason: 'below_min_span', hunt_live: shiftLive(LM.HS.huntLive(srv.inst, mis, UID, slot)) });
    }
    /* a town at rest (2027-01-28-town-stands.sql's shape): this hero on its stand, nobody else, so the page reads and stays as a player's does */
    if (name === 'hr_town_view' || name === 'hr_town_here') {
      if (!S.ended) return name === 'hr_town_here' ? { ok: true, me: {}, refused: Object.fromEntries((args.p_slots || []).map((s) => [s, 'hunting'])) } : { ok: false, error: 'hunting' };
      const standOf = (s) => { const [x, y] = IDLE_STAND.stands[s]; return { map: args.p_map, inst: 1, station: IDLE_STAND.id, stand: s + 1, x, y, gx: x, gy: y, dir: 's', at: [x, y], work: false, since_ms: 1 }; };
      /* hr_town_here: the account's one keepalive names its stands by slot (1183-presence-batch.sql) */
      if (name === 'hr_town_here') return { ok: true, me: Object.fromEntries((args.p_slots || []).map((s) => [s, standOf(s)])), refused: {} };
      return { ok: true, map: args.p_map, inst: 1, cap: 120, full: true, cursor: Date.now(), area: [0, 0, 255, 255], walkers: [], gone: [], me: standOf(slot) };
    }
    return { ok: true };
  };
  return { H, start, S, answer, deadly: deadly.rows, close: () => { clearInterval(timer); deadly.back(); },
    deathIn: (ms) => { deadly.put(); S.killWall = Date.now() + ms; S.killAt = back(S.killWall); } };
}

/* ── PB-PIX: A KEPT MASK IS THE MASK A REDRAW MAKES ──
   The World's shadow mask and light layer are re-drawn only when their inputs change
   (canvas-backend.js, signatures). Two backends on the same Sewer frames, one as shipped and one
   that re-draws both masks every frame, must paint the SAME pixels on every frame: the hero
   standing (masks kept), walking (re-drawn), a monster walking past while the hero stands, and the
   idle clips ticking on. */
const PIX_PAGE = `<!doctype html><html><head><link rel="stylesheet" href="/src/styles/tokens.css"><style>#a canvas,#b canvas{position:absolute;inset:0;width:100%;height:100%}</style></head>
<body style="margin:0"><div id="a" style="position:absolute;left:0;top:0;width:720px;height:420px"></div>
<div id="b" style="position:absolute;left:0;top:430px;width:720px;height:420px"></div>
<div id="c" style="position:absolute;left:0;top:860px;width:844px;height:390px"></div>
<div id="d" style="position:absolute;left:0;top:1260px;width:844px;height:390px"></div>
<script type="module">
  const q = location.search;
  const [{ createCanvasBackend: A }, { createCanvasBackend: B }, { loadAtlases }, { compileMap }, { WORLD_MAPS, SCENE_MAPS }, TER, { STUB_SPRITE }, { BUILD }, { STATIONS }, { groundOf }] = await Promise.all([
    import('/src/world/render/canvas-backend.js' + q), import('/src/world/render/canvas-backend.redraw.js' + q), import('/src/world/atlas.js' + q),
    import('/src/world/core/map-compile.js' + q), import('/src/data/world/maps/index.js' + q), import('/src/data/world/drawn.js' + q),
    import('/src/world/core/book.js' + q), import('/src/build-info.js' + q), import('/src/data/world/stations.js' + q), import('/src/world/core/compose.js' + q)]);
  const { book, images } = await loadAtlases({ doc: document, version: BUILD.cache });
  const sprites = new Proxy(book.sprites, { get: (t, k) => t[k] || STUB_SPRITE });
  const tables = { materials: TER.MATERIALS, sprites, openClasses: TER.OPEN_CLASSES, lights: TER.LIGHTS };
  const styles = getComputedStyle(document.body);
  const css = (n) => styles.getPropertyValue(n).trim();
  const map = compileMap(WORLD_MAPS.find((m) => m.id === '${HUNT}'), tables);
  const mk = (F, id) => { const b = F({ win: window, doc: document, book, images, tables, css }); b.mount(document.getElementById(id)); b.setMap(map); return b; };
  const a = mk(A, 'a'), b = mk(B, 'b');
  const px = (id) => { const c = document.querySelector('#' + id + ' canvas'); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; };
  const out = { frames: 0, differ: [], kept: 0 };
  let hx = 20, hy = 18, rx = 14, t = 0;
  /* sorted: the book's order is the order its manifests arrived in, so without this a slow runner's effect was a Common sprite whose sheet the ground draws anyway (v0.2.92 perf-3) */
  const fxId = Object.keys(book.sprites).sort().find((k) => book.sprites[k].anims && book.sprites[k].anims.play);
  const flatId = Object.keys(book.sprites).sort().find((k) => book.sprites[k].layer === 'decal');
  /* the hero stands and only one thing in the frame moves: every kind of thing a frame draws (a held frame must not miss it) */
  const only = (i) => {
    const s = {};
    if (i >= 200 && i < 215) s.bar = (215 - i) / 20;
    if (i >= 215 && i < 230) s.floats = [{ text: String(i < 222 ? 12 : 13), kind: 'hit', x: 22, y: 18, age: (i - 215) * 60, life: 1000 }];
    if (i >= 230 && i < 245) s.fx = [{ id: fxId, x: 21, y: 18, age: (i - 230) * 40, lift: 0.5 }];
    if (i >= 245 && i < 260) s.plate = { text: i < 252 ? 'Ada' : 'Bram', kind: 'peer' };
    if (i >= 260 && i < 275) s.alpha = (275 - i) / 15;
    if (i >= 275 && i < 290) s.recoil = [i % 2, 0];
    /* a step every third frame, after a rest: twelve changes in a row are painted unread (canvas-backend.js MOVING_FRAMES), which proves no read */
    if (i >= 299 && i < 329) s.grey = Math.floor((i - 299) / 3) / 10;
    if (i >= 335) s.props = [{ id: flatId, x: 22 + (i % 2), y: 18, anim: 'idle' }];   // flat art moved on the ground: only the decals change
    return s;
  };
  const framesAt = (i) => {
    t += 50;
    if (i >= 40 && i < 80) hx += 0.05;          // the hero walks (both masks follow the view)
    if (i >= 100 && i < 140) rx += 0.1;         // a monster walks past while the hero stands
    if (i === 150) { hx = 1; hy = 1; }           // into the map's corner: the camera stops at the edge...
    if (i > 150 && i < 190) { hx += 0.04; hy += 0.02; }   // ...and the hero's lamp walks across a view that stands still
    if (i === 195) { hx = 20; hy = 18; }
    const o = only(i);
    return { hero: { x: hx, y: hy, anim: (i >= 40 && i < 80) || (i > 150 && i < 190) ? 'walk' : 'idle', dir: 'e' }, floats: o.floats, fx: o.fx, props: o.props,
      units: [{ id: 'sewer_rat', x: rx, y: 19, anim: i >= 100 && i < 140 ? 'walk' : 'idle', dir: 'e', bar: o.bar, plate: o.plate, alpha: o.alpha, recoil: o.recoil, grey: o.grey }, { id: 'sewer_rat', x: 23, y: 17, anim: 'idle', dir: 's' }], t };
  };
  for (let i = 0; i < 345; i++) {
    const state = framesAt(i);
    a.sync(state); b.sync(state);
    const pa = px('a'), pb = px('b');
    let n = 0; for (let k = 0; k < pa.length; k++) if (pa[k] !== pb[k]) n++;
    if (n) out.differ.push([i, n]);
    out.frames++;
  }
  out.kept = a.snapshot().masks; out.stubbed = [...new Set(a.snapshot().stubbed)];
  /* UNDER TREES: their shadows are kept in a layer wider than the view (canvas-backend.js drawCasts), read from another corner as the hero walks */
  const wood = compileMap(WORLD_MAPS.find((m) => m.id === 'meadowbrook_thicket'), tables);
  a.setMap(wood); b.setMap(wood);
  for (let i = 0; i < 90; i++) {
    t += 50;
    const state = { hero: { x: 14 + i * 0.12, y: 14 + (i % 30) * 0.05, anim: 'walk', dir: 'e' }, units: [{ id: 'sewer_rat', x: 18, y: 15, anim: 'idle', dir: 's' }], t };
    a.sync(state); b.sync(state);
    const pa = px('a'), pb = px('b');
    let n = 0; for (let k = 0; k < pa.length; k++) if (pa[k] !== pb[k]) n++;
    if (n) out.differ.push(['wood ' + i, n]);
    out.frames++;
  }
  a.setMap(map); b.setMap(map); hx = 20; hy = 18;
  /* PB-IDLE: THE SAME LIST PAINTS NOTHING. A scene that stands paints only when a clip's frame turns; the ground of a camera
     that stands is composed once. */
  const blits = { n: 0 };
  const di = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...r) { blits.n++; return di.apply(this, r); };
  const still = (clock) => ({ hero: { x: 20, y: 18, anim: 'idle', dir: 'e' }, units: [{ id: 'sewer_rat', x: 23, y: 17, anim: 'idle', dir: 's' }], t: clock });
  /* it came to rest out of frames that all differed: held within a few (canvas-backend.js UNREAD_FRAMES; world-core.mjs W5 counts them) */
  for (let i = 0; i < 10; i++) a.sync(still(t));
  const k0 = a.snapshot().kept; blits.n = 0;
  for (let i = 0; i < 100; i++) a.sync(still(t));
  const k1 = a.snapshot().kept;
  out.idle = { same: k1.painted - k0.painted, sameBlits: blits.n };
  /* ten seconds on the clock, 60 frames a second, one effect's clip looping in it (a fire): it paints when its frame turns */
  const k2 = a.snapshot().kept; blits.n = 0;
  for (let i = 0; i < 600; i++) { const ms = i * 1000 / 60; a.sync(Object.assign(still(t + ms), { fx: [{ id: fxId, x: 21, y: 18, age: ms % 250, lift: 0.5 }] })); }
  const k3 = a.snapshot().kept;
  out.idle.clock = k3.painted - k2.painted; out.idle.clockHeld = k3.held - k2.held;
  out.idle.floorMade = k3.floorMade - k2.floorMade; out.idle.floorKept = k3.floorKept - k2.floorKept;
  CanvasRenderingContext2D.prototype.drawImage = di;
  /* A press still finds this frame's record on a name a held frame kept on screen. */
  const named = (ref) => ({ hero: { x: 20, y: 18, anim: 'idle', dir: 'e' }, units: [{ id: 'sewer_rat', x: 23, y: 17, anim: 'idle', dir: 's', ref, plate: { text: 'Ada', kind: 'peer' } }], t });
  a.sync(named({ player: { id: 'old' } }));
  const nameAt = a.snapshot().names[0];
  a.sync(named({ player: { id: 'new' } }));
  const hit = nameAt ? a.pick((nameAt.l + nameAt.r) / 2, (nameAt.t + nameAt.b) / 2) : null;
  out.idle.nameRef = hit && hit.hits[0] && hit.hits[0].ref && hit.hits[0].ref.player ? hit.hits[0].ref.player.id : null;
  /* PB-VIEW: A TOWN FRAME THAT NAMES NO MISSING SHEET IS THE FRAME EVERY SHEET PAINTS (src/world/view-sheets.js). Two backends on the town at a phone's size, one
     given only the sheets its frame names (backend.missing), one given all of them; every pixel of every frame must agree, at a sample of every stand in town. */
  const townRow = WORLD_MAPS.find((m) => m.id === SCENE_MAPS.town);
  const townMap = compileMap(townRow, tables);
  const townTiles = groundOf(townMap, book, tables, 32).tiles.slice();
  const some = {};
  const onView = A({ win: window, doc: document, book, images: some, tables, css, arrived: (s) => s in some });
  const allOf = A({ win: window, doc: document, book, images, tables, css });
  onView.mount(document.getElementById('c')); allOf.mount(document.getElementById('d'));
  onView.setZoom(2); allOf.setZoom(2);
  const standIn = (x, y) => ({ hero: { id: 'outfit_knight', x, y, anim: 'idle', dir: 's' }, units: [{ id: 'npc_crier', x: x + 2, y, anim: 'idle', dir: 's' }], fx: [{ id: fxId, x: x + 1, y, age: 0, lift: 0.5 }], t: 5000 });
  const settle = (b, st) => { for (let i = 0; i < 2000 && !b.ready(st); i++); b.sync(st); };
  const pixC = () => px('c'), pixD = () => px('d');
  const differs = () => { const p = pixC(), q = pixD(); let n = 0; for (let k = 0; k < p.length; k++) if (p[k] !== q[k]) n++; return n; };
  const stands = STATIONS.flatMap((s) => (s.stands || []).filter((_, i) => i % 9 === 0));
  out.view = { frames: 0, differ: [], lacking: 0, least: Infinity, stale: null, fxAlone: 0 };
  for (const [x, y] of stands) {
    for (const k of Object.keys(some)) delete some[k];
    onView.setMap(townMap); allOf.setMap(townMap);
    const st = standIn(x, y);
    const miss = onView.missing(st);
    /* the effect alone names its sheet here: nothing else in this frame would have fetched it */
    if (!onView.missing(Object.assign({}, st, { fx: [] })).includes(book.frame(fxId).set)) out.view.fxAlone++;
    for (const s of miss) some[s] = images[s];
    if (onView.missing(st).length) { out.view.differ.push([x, y, 'named more once it had what it named']); continue; }
    settle(onView, st); settle(allOf, st);
    const n = differs();
    if (n) out.view.differ.push([x, y, n, miss.join('+')]);
    out.view.frames++;
    if (miss.length < Object.keys(images).length) out.view.lacking++;
    out.view.least = Math.min(out.view.least, miss.length);
  }
  /* A CHUNK BAKED WITH A HOLE IS BAKED AGAIN ONCE ITS SHEET LANDS: a view with a sheet's tiles just off screen, the sheet lands, the view moves onto them */
  for (const [x, y] of stands) {
    for (const k of Object.keys(some)) delete some[k];
    onView.setMap(townMap); allOf.setMap(townMap);
    const st = standIn(x, y);
    for (const s of onView.missing(st)) some[s] = images[s];
    const absent = Object.keys(images).filter((s) => !(s in some));
    settle(onView, st);
    /* a ground tile from an absent sheet, in the chunk under the hero: baked already, with a hole where that tile goes */
    const cx = Math.floor(x * 32 / 512), cy = Math.floor(y * 32 / 512);
    const tile = townTiles.find((g) => absent.includes(g.set) && Math.floor(g.x / 512) === cx && Math.floor(g.y / 512) === cy);
    const onto = tile ? standIn(tile.x / 32, tile.y / 32) : null;
    if (!onto) continue;
    const sheet = onView.missing(onto);
    if (!sheet.includes(tile.set)) continue;
    for (const s of sheet) some[s] = images[s];
    settle(onView, onto); settle(allOf, onto);
    out.view.stale = { at: [x, y], to: [onto.hero.x, onto.hero.y], sheets: sheet, bytes: differs() };
    break;
  }
  /* WHAT THE SHIPPED MAP RARELY REACHES: a shadow falling past its own sprite, from a sheet nothing else in the frame names. The same map, with those sprites filed
     each in a sheet of its own (the same art), so it is the only thing in the frame that can name that sheet. (No shipped map draws list.raised, so that line has no proof.) */
  const filed = (id, set) => { const s = book.sprites[id]; return s && s.shadow && s.shadow.kind === 'cast' ? set + '~cast~' + id : set; };
  const plantBook = Object.assign({}, book, { frame(id, ...r) { const f = book.frame(id, ...r); return Object.assign({}, f, { set: filed(id, f.set) }); } });
  const plantAll = {};
  for (const s of Object.keys(images)) plantAll[s] = images[s];
  for (const id of Object.keys(book.sprites)) { const set = book.frame(id).set, f = filed(id, set); if (f !== set) plantAll[f] = images[set]; }
  const plantSome = {};
  const onPlant = A({ win: window, doc: document, book: plantBook, images: plantSome, tables, css, arrived: (s) => s in plantSome });
  const allPlant = A({ win: window, doc: document, book: plantBook, images: plantAll, tables, css });
  const cOf = (b, id) => { const el = document.getElementById(id); el.querySelectorAll('canvas').forEach((c) => c.remove()); b.mount(el); b.setZoom(2); };
  onView.destroy(); allOf.destroy();
  cOf(onPlant, 'c'); cOf(allPlant, 'd');
  out.view.planted = { frames: 0, differ: [], casts: 0 };
  const plantFrame = (m, x, y) => {
    for (const k of Object.keys(plantSome)) delete plantSome[k];
    onPlant.setMap(m); allPlant.setMap(m);
    const st = standIn(x, y);
    const miss = onPlant.missing(st);
    for (const s of miss) plantSome[s] = plantAll[s];
    settle(onPlant, st); settle(allPlant, st);
    const n = differs();
    if (n) out.view.planted.differ.push([m.id, x, y, n, miss.join('+')]);
    out.view.planted.frames++;
    if (miss.some((s) => s.includes('~cast~'))) out.view.planted.casts++;
  };
  for (const [x, y] of stands.filter((_, i) => i % 2 === 0)) plantFrame(townMap, x, y);
  onPlant.destroy(); allPlant.destroy();
  window.__pix = out;
</script></body></html>`;

/** PB-PIX in `browser`: the shipped backend vs one that re-draws both masks each frame, frame by frame. */
async function pixelRule(browser, extra) {
  const pw = await import('playwright');
  const H = await import('./_client-harness.mjs');
  const files = planted(extra);
  const src = files['src/world/render/canvas-backend.js'] ?? readFileSync(join(ROOT, 'src/world/render/canvas-backend.js'), 'utf8');
  /* the backend that keeps nothing: every mask, the ground and the frame itself made again every frame */
  const redraw = src.replace('if (sig !== shadeSig) {', 'if (true) {').replace('if (sig !== litSig) {', 'if (true) {')
    .replace('if (cast && (cast !== castSig || !castHolds(view)))', 'if (cast)')
    .replace('const changed = frameChanged(list, fv);', 'const changed = (frameChanged(list, fv), true);').replace('if (s.end()) { floorGood = false;', 'if ((s.end(), true)) { floorGood = false;');
  if (redraw === src || redraw.split('if (true) {').length !== 3 || !redraw.includes('if (cast) drawCasts') || !redraw.includes('(frameChanged(list, fv), true)') || !redraw.includes('if ((s.end(), true))')) return ['PB-PIX harness: the keep checks in canvas-backend.js are not found'];
  const { server, port } = await H.serve(Object.assign({}, files, { 'perf-pix.html': PIX_PAGE, 'src/world/render/canvas-backend.redraw.js': redraw }));
  const launch = browser === 'chromium' ? (await import('./_chrome.mjs')).launchOptions({ headless: true }) : { headless: true };
  const b = await pw[browser].launch(launch);
  try {
    const page = await (await b.newContext({ viewport: { width: 760, height: 860 } })).newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://127.0.0.1:' + port + '/perf-pix.html?v=pix');
    await page.waitForFunction(() => window.__pix || null, null, { timeout: 60000 }).catch(() => null);
    const r = await page.evaluate(() => window.__pix || null);
    if (!r) return ['PB-PIX the page never finished: ' + errs.join(' | ')];
    console.log(`  PB-VIEW ${browser}: ${JSON.stringify(r.view)}`);
    console.log(`  PB-PIX ${browser}: ${r.frames} frames, masks drawn ${r.kept.shadow} shadow / ${r.kept.light} light, kept ${r.kept.kept}; ${r.differ.length} frame(s) differ`);
    console.log(`  PB-IDLE ${browser}: ${JSON.stringify(r.idle)}`);
    const f = [];
    if (r.differ.length) f.push(`PB-PIX a kept layer painted different pixels from a re-drawn one on ${r.differ.length} frame(s) (first: frame ${r.differ[0][0]}, ${r.differ[0][1]} bytes)`);
    /* a monster whose sprite was renamed stands as a stub, with no corpse tone and no clip to keep or lose (the Drain Rat, sewer_rat since 2026-12-25) */
    if (r.stubbed.length) f.push(`PB-PIX harness: no sheet holds ${r.stubbed.join(', ')}, so the frames prove nothing about it`);
    if (!(r.kept.kept > 0)) f.push('PB-PIX no mask was ever kept: the World re-draws both masks every frame');
    const d = r.idle;
    /* one is the backend's own heal (HEAL_MS), should this slow machine cross its 5 s inside the 100 frames */
    if (d.same > 1) f.push(`PB-IDLE the same draw list painted ${d.same} time(s) in 100 frames, ${d.sameBlits} blit(s): a still picture is drawn again`);
    if (!(d.clock > 0 && d.clock <= BUDGET.idlePaintsIn10s)) f.push(`PB-IDLE a still scene with its clips running painted ${d.clock} frames in 10 s (budget 1..${BUDGET.idlePaintsIn10s}: only when a clip's frame turns)`);
    if (!(d.floorKept > 0 && d.floorMade <= 1)) f.push(`PB-IDLE the ground of a camera that stands was composed ${d.floorMade} time(s), kept ${d.floorKept}: it is rebuilt every paint`);
    if (d.nameRef !== 'new') f.push(`PB-IDLE a press on a name in a held frame found ${d.nameRef}: not this frame's record`);
    const w = r.view;
    if (w.differ.length) f.push(`PB-VIEW a town frame with only the sheets it named painted other pixels than a frame with every sheet at ${w.differ.length} of ${w.frames} stands (first: ${JSON.stringify(w.differ[0])})`);
    if (!(w.frames >= 20 && w.lacking > 0)) f.push(`PB-VIEW harness: ${w.frames} frames, ${w.lacking} with a sheet left out: the rule proved nothing`);
    if (!(w.fxAlone > 0)) f.push(`PB-VIEW harness: in none of ${w.frames} frames is the effect the only thing naming its sheet: its mutant would prove nothing, pick an effect from another sheet`);
    if (w.planted.differ.length) f.push(`PB-VIEW a falling shadow from a sheet nothing else named painted other pixels at ${w.planted.differ.length} of ${w.planted.frames} frames (first: ${JSON.stringify(w.planted.differ[0])})`);
    if (!(w.planted.casts > 0)) f.push(`PB-VIEW harness: of ${w.planted.frames} planted frames ${w.planted.casts} drew a cast shadow: the plant proved nothing`);
    if (!w.stale) f.push('PB-VIEW harness: no stand has an absent sheet just off screen inside its own chunk');
    else if (w.stale.bytes) f.push(`PB-VIEW a chunk baked with a hole kept it after its sheet landed: ${w.stale.bytes} bytes differ at ${JSON.stringify(w.stale.to)}`);
    return f;
  } finally { await b.close(); server.close(); }
}

/* ── PB-LEAK: A SWITCHED-FROM PANE AND A CLOSED WINDOW ARE LET GO ──
   The real client on the same scripted hunt, read with Chromium's own count of DOM nodes and listeners after a forced GC:
   the document's live count cannot see a detached tree. No element handle is kept across the acts (page.click only): a
   handle a test holds retains the tree it is in, and looks exactly like the leak this measures. */
/* A HERO SWITCH DOES EACH THING ONCE (2026-12-31: a switch held 100 to 126 ms). Counted, not timed, so a busy machine changes nothing. In the task that puts the
   next hero's screen up: its widgets are written once, and the page's own settings are cleared with the old screen already off it (cleared first, the whole old page was styled
   again to be thrown away). The third, its canvases let go a few at a time, is tests/shell-core.mjs L3. */
async function onceRule(page, hop) {
  /* with Chat open on both heroes: a window that opens with the screen writes the widgets as it opens, and the mount is not to write them again */
  const chat = () => !!document.querySelector('[data-hs-win="chat"]');
  for (const i of [1, 0]) { await hop(i); if (!await page.evaluate(chat)) { await page.keyboard.press('Enter'); await page.waitForFunction(chat, null, { timeout: 5000 }); } }
  await page.evaluate(() => {
    const O = window.__once = { passes: 0, early: 0 };
    const S = CSSStyleDeclaration.prototype, root = document.documentElement, set = S.setProperty, drop = S.removeProperty, off = Element.prototype.removeAttribute;
    let mount = 0;   // the widgets' writes in one unbroken call (a repaint that follows close behind is its own)
    const party = (st) => { const w = document.querySelector('[data-hs-widget="party"]'); return !!w && w.style === st; };
    S.setProperty = function (name, ...a) { if (name === '--hs-op' && party(this)) { if (!mount++) queueMicrotask(() => { O.passes = Math.max(O.passes, mount); mount = 0; }); } return set.call(this, name, ...a); };
    const cleared = () => { if (document.querySelector('.hs-shell')) O.early++; };
    S.removeProperty = function (name) { if (this === root.style && this.getPropertyValue(name)) cleared(); return drop.call(this, name); };
    root.removeAttribute = function (name) { if (this.hasAttribute(name)) cleared(); return off.call(this, name); };
    O.stop = () => { S.setProperty = set; S.removeProperty = drop; delete root.removeAttribute; };
  });
  await hop(1); await hop(0);
  const o = await page.evaluate(() => { const { passes, early, stop } = window.__once; stop(); return { passes, early }; });
  console.log('  PB-ONCE a hero switch: ' + JSON.stringify(o));
  const f = [];
  if (o.passes !== 1) f.push(`once: a hero's widgets were written ${o.passes} times in the task that put them up (once)`);
  if (o.early) f.push(`once: ${o.early} of the page's settings were cleared with the old screen still on it: the browser styles all of it again to throw it away`);
  return f;
}

async function leakRule(extra) {
  const pw = await import('playwright');
  const srv = await makeServer();
  const { server, port } = await srv.H.serve(planted(extra));
  const browser = await pw.chromium.launch((await import('./_chrome.mjs')).launchOptions({ headless: true }));
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(INIT);
    await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: srv.H.SDK_STUB }));
    await pinFonts(page);
    await page.route('https://*.ingest.sentry.io/**', (r) => r.fulfill({ status: 204, body: '' }));
    await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
      const name = r.request().url().split('?')[0].split('/').pop();
      let args = null; try { args = r.request().postDataJSON(); } catch (e) { args = null; }
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(srv.answer(name, args)) });
    });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Performance.enable');
    const count = async () => {
      /* The page remembers the control pressed last (window-focus.js HAND, press-ack.js first, item-tip.js), and in the new interface a hero is switched by a
         portrait that goes with its screen. A press on a button of no screen first, so what is counted is what a player's next press would not free. */
      await page.evaluate(() => { const b = document.body.appendChild(document.createElement('button'));
        for (const type of ['pointerdown', 'pointerup', 'click']) b.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: 1, clientY: 1 })); b.remove(); });
      for (let i = 0; i < 3; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(150); }
      const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
      return { nodes: m.Nodes, listeners: m.JSEventListeners };
    };
    await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'load' });
    await signIn(page);
    await page.click('[data-app="play"][data-slot="0"]');
    await page.waitForFunction(() => !!document.querySelector('.char-tab[data-slot="1"]') && !!document.querySelector('.hs-launchers'));
    await page.waitForTimeout(6000);
    const tab = (s) => showHero(page, s);
    const hop = async (s) => { await tab(s); await page.waitForTimeout(900); };
    const bag = async () => { await page.click('[data-hs-open="inventory"]'); await page.waitForTimeout(350); await page.click('[data-hs-open="inventory"]'); await page.waitForTimeout(350); };
    await hop(1); await hop(0); await bag();
    const fails = [];
    const per = (name, a, b, n) => {
      const nodes = (b.nodes - a.nodes) / n, listeners = (b.listeners - a.listeners) / n;
      console.log(`  PB-LEAK ${name}: ${nodes.toFixed(1)} nodes, ${listeners.toFixed(1)} listeners each, over ${n} (${a.nodes} -> ${b.nodes})`);
      if (!(nodes <= BUDGET.leakNodesPerAct && listeners <= BUDGET.leakListenersPerAct)) fails.push(`leak: each ${name} left ${nodes.toFixed(0)} DOM nodes and ${listeners.toFixed(1)} listeners behind (budget ${BUDGET.leakNodesPerAct} and ${BUDGET.leakListenersPerAct})`);
    };
    const c0 = await count();
    for (let i = 0; i < 10; i++) await bag();
    const c1 = await count();
    per('bag open in a hunt', c0, c1, 10);
    for (let i = 0; i < 10; i++) await hop(i % 2 ? 0 : 1);
    const c2 = await count();
    per('hero switch in a hunt', c1, c2, 10);
    if (!(c2.nodes <= BUDGET.leakHeldNodes)) fails.push(`leak: the page holds ${c2.nodes} DOM nodes in a hunt with two heroes seen (budget ${BUDGET.leakHeldNodes}: an old screen is kept)`);
    fails.push(...await onceRule(page, hop));   // last: it opens Chat, and the counts above are of a page without it
    if (errors.length) fails.push('leak: page errors: ' + errors.slice(0, 3).join(' | '));
    return fails;
  } finally { srv.close(); await browser.close(); server.close(); }
}

/* A hero comes on screen by its tab; the new interface puts the tabs away in a hunt, and there the press is on the hero's portrait in the Party. */
const showHero = (page, slot) => page.click(['.char-tab', '.hp-portrait[data-app="open-hero"]'].map((c) => c + '[data-slot="' + slot + '"]:visible').join(', '));

/* ── one run ── */
async function scenario(o) {
  const pw = await import('playwright');
  const engine = pw[o.browser];
  const srv = await makeServer(o.second);
  const { server, port } = await srv.H.serve(o.overrides);
  const launch = o.browser === 'chromium' ? (await import('./_chrome.mjs')).launchOptions({ headless: true }) : { headless: true };
  const browser = await engine.launch(launch);
  const D = o.minutes * 60000, HID = o.hiddenMs;
  const errors = [];
  const asked = [];   // every call the page made: [wall ms, name, how many heroes' away stamps it carried]
  try {
    const ctx = await browser.newContext({ viewport: { width: o.width, height: o.height } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(INIT);
    await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: srv.H.SDK_STUB }));
    await pinFonts(page);
    await page.route('https://*.ingest.sentry.io/**', (r) => r.fulfill({ status: 204, body: '' }));
    await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
      const name = r.request().url().split('?')[0].split('/').pop();
      let args = null; try { args = r.request().postDataJSON(); } catch (e) { args = null; }
      /* one put an account (1183-presence-batch.sql): a stamp is a HERO's away stamp inside it, so a put counts the heroes it stamps */
      asked.push([Date.now(), name, name === 'hr_put_client_states' && args && args.p_puts ? Object.values(args.p_puts).filter((p) => p && p.awaySeen).length : 0]);
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(srv.answer(name, args)) });
    });
    const cdp = o.browser === 'chromium' ? await ctx.newCDPSession(page) : null;
    const heap = async () => { if (!cdp) return null; await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize; };
    await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'load' });
    await signIn(page);
    await page.waitForSelector('[data-app="play"][data-slot="0"]');
    await page.click('[data-app="play"][data-slot="0"]');
    await page.waitForSelector('.hs-launchers');
    const showAnalyzer = async () => { if (await page.$('.ha-analyzer') === null || !(await page.isVisible('.ha-analyzer'))) {
      const b = await page.$('[data-hs-act="details"]'); if (b) await b.click({ timeout: 5000 }).catch((e) => errors.push('analyzer: ' + pressWhy(e))); } };
    /* a phone shows one sheet at a time: there the analyzer is the one open (the combat log is the desktop's second window) */
    const phone = o.width <= 1024 && o.height <= 540;
    /* the combat log open on its tab (players watch it fight): its lines are the page's longest list */
    const showLog = async () => {
      if (!(await page.isVisible('.hc-chat').catch(() => false))) await pressBar(page, 'chat').catch((e) => errors.push('chat: ' + pressWhy(e)));
      await page.click('.hc-chat [data-hs-act="tab"][data-tab="combat"]').catch(() => null);
    };
    /* THE WARM-UP: its floor, then what it is for (warmedUp), checked rather than assumed from the clock: run 49535557191 perf ran its
       scenario 30 s longer than its green neighbours, and its Chat press at the bare 15 s timed out (the page at `w0` held 1554 nodes, its
       neighbours 1624-1703 with the combat log open); the press after the hero switch opened it */
    const warm0 = Date.now();
    await page.waitForTimeout(WARM_MIN_MS);
    await page.waitForFunction(warmedUp, null, { timeout: Math.max(1, WARM_MAX_MS - (Date.now() - warm0)), polling: 100 })
      .catch(() => errors.push('warm-up: ' + Math.round((Date.now() - warm0) / 1000) + ' s and still not both heroes\' tabs, the hunt clock and a painted frame'));
    if (!phone) await showLog();
    await showAnalyzer();
    await page.waitForTimeout(1000);
    /* THE HEAP THAT CAN LEAK is read from a heap snapshot (heapBytes): the objects, compiled code apart. Taken before the window opens, so its
       pause is no frame of the run. --snapshots DIR also writes each (start.heapsnapshot, end.heapsnapshot), to name a retainer. */
    const heapKinds = async (name) => {
      if (!cdp) return null;
      await cdp.send('HeapProfiler.collectGarbage');
      const parts = []; const on = (e) => parts.push(e.chunk);
      cdp.on('HeapProfiler.addHeapSnapshotChunk', on); await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
      cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
      const text = parts.join('');
      if (o.snapshots) (await import('node:fs')).writeFileSync(join(o.snapshots, name + '.heapsnapshot'), text);
      return heapBytes(JSON.parse(text));
    };
    const k0 = await heapKinds('start');
    await page.waitForTimeout(1000);
    const w0 = await page.evaluate(() => { const P = window.__perf; P.mark('start'); P.added = 0; P.c = Object.create(null);
      return { t: performance.now(), nodes: document.getElementsByTagName('*').length, lines: document.querySelectorAll('.hc-line').length, frames: P.nf }; });
    const h0 = await heap();
    if (cdp && o.profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
    const t0 = Date.now();
    const at = async (ms) => { const d = t0 + ms - Date.now(); if (d > 0) await page.waitForTimeout(d); };
    const tab = (slot) => showHero(page, slot).catch((e) => errors.push('switch: ' + pressWhy(e)));
    await at(D * 0.15); await page.evaluate(() => window.__perf.mark('switch B')); await tab(1);
    await at(D * 0.25); await page.evaluate(() => window.__perf.mark('switch A')); await tab(0); if (!phone) await showLog(); await showAnalyzer();
    await at(D * 0.35); await page.evaluate(() => window.__perf.mark('storm')); srv.S.storm = true;
    await at(D * 0.35 + 20000); srv.S.storm = false; await page.evaluate(() => window.__perf.mark('storm end'));
    await at(D * 0.5);
    /* The moment is taken BEFORE the hide: the page writes its stamps inside hide()'s own task, so on a fast runner the requests reach the
       route before the evaluate's answer reaches here (v0.2.80 run: the 2 stamps of the hide counted "in view", 0 "on the way out"). */
    const hiddenAt = Date.now();
    await page.evaluate(() => window.__perf.hide(true));
    await at(D * 0.5 + HID);
    /* ...and the moment it is shown, for the same reason: hide(false) sends the catch-up (page-away.js) in its own task. Read after the answer, this clock counted
       that catch-up as asked "while hidden" (nightly 41497147816, rehearsal 41362364405). The answer is HELD: a clock read after it is red every run, not one in N. */
    const shownAt = Date.now();
    await page.evaluate((ms) => { window.__perf.hide(false); return new Promise((r) => setTimeout(r, ms)); }, SHOW_ANSWER_HELD_MS);
    await page.waitForTimeout(3000);
    /* PB-REQ: the hunt in view, warm-up over, up to the hidden span (the hero switches and the alert storm are in it, as a player's are) */
    const stampsLeaving = asked.filter(([t]) => t >= hiddenAt && t < hiddenAt + 3000).reduce((s, [, , stamp]) => s + (stamp || 0), 0);
    /* PB-AWAY: past the grace a hidden page asks nothing of the engine or the character (the social poll's presence stamp apart);
       shown again, the viewed hero's catch-up goes at once and the live view comes back on it */
    const awayFor = (await import('../src/session/config.js')).SESSION_CONFIG.awayAfterMs;
    const away = asked.filter(([t, n]) => t > hiddenAt + awayFor + 1000 && t < shownAt && (n === 'hr-accrue' || n === 'hr_load')).map(([t, n]) => `${n} ${t - hiddenAt} ms after the hide, ${shownAt - t} ms before the show`);
    const caught = asked.filter(([t, n]) => t >= shownAt && t < shownAt + 3000 && n === 'hr-accrue').length;
    if (o.viewAtDeath) { await at(D * 0.7 - 3000); await tab(o.viewAtDeath); }
    await at(D * 0.7); await page.evaluate(() => { window.__perf.trackOn = true; window.__perf.mark('death'); });
    /* THE DEATH (makeServer, DEATH): the page's rows lifted with the server's, in one moment, then the end AWAITED, never assumed
       from the clock (how far the next pull is depends on where the whole-minute start put the hunt) */
    await page.evaluate((rows) => { const B = globalThis.__perfMonsters; for (const [id, r] of Object.entries(rows)) Object.assign(B[id], r); }, srv.deadly);
    srv.deathIn(0);
    const endBy = Date.now() + DEATH.withinMs;
    while (!srv.S.ended && Date.now() < endBy) await page.waitForTimeout(250);
    /* the still town: the run's last 8 s, and never sooner than townAfterMs past the end */
    const town0 = srv.S.ended ? Math.max(D - 8000, Date.now() - t0 + DEATH.townAfterMs) : D - 8000;
    await at(town0);
    /* the town after the hunt: the last seconds, standing still, a slot's tip open (PB-QUIET): what the page writes and restyles */
    const recalcs = async () => { if (!cdp) return null; await cdp.send('Performance.enable'); return (await cdp.send('Performance.getMetrics')).metrics.find((x) => x.name === 'RecalcStyleCount').value; };
    const recalc0 = await recalcs();
    const paint0 = await page.evaluate(() => { const P = window.__perf;
      const li = document.querySelector('.hb-slot[data-slot="19"]') || [...document.querySelectorAll('.hb-slot')].find((e) => e.getClientRects().length);   // the new bar stands only the slots a hero has
      if (li) li.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      P.writes = 0; P.wrote = new MutationObserver((ms) => { for (const m of ms) { P.writes++; for (const n of m.addedNodes) P.writes += 1 + (n.querySelectorAll ? n.querySelectorAll('*').length : 0); } });   // all it holds, not its root alone: the new tip is one card
      P.wrote.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
      return P.c.paint || 0; });
    await at(town0 + 8000);
    const tail = await page.evaluate(() => { const P = window.__perf; P.wrote.disconnect(); const sc = document.querySelector('[data-scene]');
      return { paint: P.c.paint || 0, writes: P.writes, tip: !!document.querySelector('.hb-tip.is-on'), scene: sc ? sc.getAttribute('data-scene') : null }; });
    const townPaintsPerS = (tail.paint - paint0) / 8;
    const townWritesPerS = tail.writes / 8;
    const townRecalcPerS = cdp ? ((await recalcs()) - recalc0) / 8 : null;
    if (cdp && o.profile) (await import('node:fs')).writeFileSync(o.profile, JSON.stringify((await cdp.send('Profiler.stop')).profile));
    const h1raw = await heap();
    const out = await page.evaluate(() => { const P = window.__perf; P.stopped = true;
      const got = { frames: Array.from(P.frames.slice(0, P.nf)), marks: P.marks, t: P.t, c: P.c, samples: P.samples, dom: P.dom, long: P.long, loaf: P.loaf, spans: P.spans, ltOk: P.ltOk, path: P.path,
        nodes: document.getElementsByTagName('*').length, added: P.added, now: performance.now(), sheets: P.sheets };
      /* THE PROBE'S OWN RECORDS are not the game's heap: stopped, read out, then released before the end measure
         (the post-death path alone is thousands of per-frame unit lists, megabytes the page never holds; a record
         still running between here and the measure grew it by ~60 lists a second). */
      P.marks = []; P.samples = []; P.dom = []; P.long = []; P.loaf = []; P.spans = []; P.path = [];
      return got; });
    const h1 = await heap();
    const k1 = await heapKinds('end');
    /* PB-REQ: the still town long enough to count (a 4-minute run; the rate is a read every 6 s and a poll every 30 s) */
    if (o.minutes >= 4) await page.waitForTimeout(TOWN_TAIL_MS);
    /* ...and the still town: from a little after the party's end (its summary and the first reads) to the end of the run. A busy runner's walk back to town lands later
       (run 41767547512: 20.4 a minute with hr-accrue and hr_town_move inside), so it opens after those; a client that keeps asking them leaves no window, and asksFails says so. */
    const walked = asked.filter(([, n]) => n === 'hr-accrue' || n === 'hr_town_move').reduce((m, [t]) => Math.max(m, t), 0);
    const asks = { hunt: asksIn(asked, t0, hiddenAt), town: asksIn(asked, Math.max((srv.S.endedAt || t0 + D) + 20000, walked + 2000), Date.now()), stampsLeaving, townOwed: o.minutes >= 4 };
    return Object.assign(analyse(out, w0, o, srv), { asks, townPaintsPerS, townWritesPerS, townRecalcPerS, townTip: tail.tip, away, caught, awayFor, hiddenFor: shownAt - hiddenAt,
      heapMb: k0 === null ? null : (k1.objects - k0.objects) / 1048576, heapCodeMb: k0 === null ? null : (k1.code - k0.code) / 1048576,
      heapUsedMb: h0 === null ? null : (h1 - h0) / 1048576, heapRawMb: h0 === null ? null : (h1raw - h0) / 1048576, errors: errors.slice(0, 5), endedAt: srv.S.endedAt,
      death: { killWall: srv.S.killWall, endedAt: srv.S.endedAt, townScene: tail.scene } });
  } finally {
    srv.close();
    await browser.close();
    server.close();
  }
}

/* ── the numbers ── */
/** The calls in [from, to): how long, how many, each verb's count, the away stamps among them. */
function asksIn(asked, from, to) {
  const inside = asked.filter(([t]) => t >= from && t < to);
  const verbs = {};
  for (const [, n] of inside) verbs[n] = (verbs[n] || 0) + 1;
  return { ms: Math.max(0, to - from), n: inside.length, verbs, stamps: inside.reduce((s, a) => s + (a[2] || 0), 0) };
}
const perMin = (w) => (w.ms > 0 ? (w.n * 60000) / w.ms : 0);
const verbPerMin = (w, verb) => (w.ms > 0 ? ((w.verbs[verb] || 0) * 60000) / w.ms : 0);

function analyse(out, w0, o, srv) {
  const mark = (n) => (out.marks.find((m) => m[1] === n) || [null])[0];
  const hid = mark('hidden'), shown = mark('shown');
  const fr = out.frames.filter((t) => t >= w0.t);
  /* WHAT THE PAGE CAUSED (2026-10-22, v0.2.28's CI red: a 217 ms gap while the page's own per-frame work peaked
     at 37 ms). A gap between two frames is the page's only as far as the page's main thread was busy inside it:
     the Long Tasks the browser reports (scripts, style, layout, paint, the page's own GC), clipped to the gap.
     A runner that stops the whole browser shows a wall gap with no task in it: a stall, reported, not budgeted.
     A browser without Long Tasks (Firefox in --measure) is judged on the wall gap. */
  const lts = (out.long || []).filter((l) => l[0] + l[1] >= w0.t);
  const busyIn = (a, b) => { let ms = 0; for (const [s, d] of lts) ms += Math.max(0, Math.min(b, s + d) - Math.max(a, s)); return Math.min(b - a, ms); };
  const gaps = [];
  let resumeWorst = 0, stallWorst = 0;
  const held = [];
  for (let i = 1; i < fr.length; i++) {
    const g = fr[i] - fr[i - 1];
    /* the hidden span itself (no frame is owed) and the 2 s after it (the resume, reported apart) */
    if (hid !== null && fr[i] >= hid && fr[i - 1] <= shown + 2000) { if (fr[i - 1] >= shown) resumeWorst = Math.max(resumeWorst, g); continue; }
    const page = out.ltOk ? (g > 50 ? busyIn(fr[i - 1], fr[i]) : g) : g;
    if (g > 50 && page <= 50) stallWorst = Math.max(stallWorst, g);
    gaps.push(page);
    if (page > 50) held.push([fr[i - 1], g, page]);
  }
  /* fps in 1 s buckets, outside the hidden span and its resume */
  const buckets = new Map();
  for (const t of fr) { if (hid !== null && t >= hid && t <= shown + 2000) continue; const b = Math.floor((t - w0.t) / 1000); buckets.set(b, (buckets.get(b) || 0) + 1); }
  const fps = Array.from(buckets.values()).slice(1, -1).sort((a, b) => a - b);
  const pct = (a, p) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : null);
  const long = gaps.filter((g) => g > 50);
  /* the page while it hunts: the last DOM sample before the party's death (the summary and town come after) */
  const dm = mark('death');
  const hunted = out.dom.filter((d) => d[0] >= w0.t && (dm === null || d[0] < dm)).pop() || null;
  const minutes = (out.now - w0.t) / 60000;
  const per = (k) => { const r = out.t[k]; return r ? { n: r.n, avg: r.ms / r.n, max: r.max, over: r.over } : null; };
  /* the analyzer: its session clock vs the hunt's real elapsed (the page and this process share the wall clock) */
  /* "7:05", or the new interface's own words: "45s" under a minute, then whole minutes ("7m", "1h 7m"), which stand still for a minute and are right to be up to one behind (`step`) */
  const UNIT = { d: 86400, h: 3600, m: 60, s: 1 };
  let step = 1000, told = 0, exact = 0;
  const parse = (s) => {
    if (!s || !/\d/.test(s)) return null;
    const w = [...s.matchAll(/(\d+)\s*([dhms])(?![a-z])/g)];
    if (w.length) { step = w.some((x) => x[2] === 's') ? 1000 : 60000; return w.reduce((n, x) => n + x[1] * UNIT[x[2]], 0) * 1000; }
    const p = s.split(':').map(Number);
    step = 1000;
    return p.some((x) => !Number.isFinite(x)) ? null : p.reduce((a, b) => a * 60 + b, 0) * 1000;
  };
  let behind = 0, backMs = 0, backs = 0, prev = null, stillMax = 0, stillFrom = null, lastKills = null;
  const deathWall = srv.S.endedAt;
  for (const [wall, perf, clk, kills, , , length] of out.samples) {
    if (perf < w0.t || (hid !== null && perf >= hid && perf <= shown + 3000)) { prev = null; continue; }
    if (deathWall !== null && wall >= deathWall - 15000) break;
    const c = parse(clk);
    if (c === null) { prev = null; continue; }
    behind = Math.max(behind, (wall - srv.start) - c - (step - 1000));
    /* ...and the length behind the words, held to the second as "7:05" was */
    if (Number.isFinite(length)) { exact++; behind = Math.max(behind, (wall - srv.start) - Math.floor(length / 1000) * 1000); }
    if (c !== prev) told++;
    if (prev !== null && c < prev - 250) { backs++; backMs = Math.max(backMs, prev - c); }
    prev = c;
    if (kills !== lastKills) { lastKills = kills; stillFrom = wall; } else if (stillFrom !== null) stillMax = Math.max(stillMax, wall - stillFrom);
  }
  /* the second hero after the death: how far it walks from where the death found it, and for how long */
  let runAway = null;
  /* the hunt's end (the server's instant) on the page's clock: the samples pair the two */
  const off = out.samples.length ? out.samples[out.samples.length - 1][0] - out.samples[out.samples.length - 1][1] : 0;
  const dAt = deathWall === null ? null : deathWall - off;
  if (out.path.length && dAt !== null) {
    const heroes = new Set();
    for (const p of out.path) for (const u of p[1]) if (/^outfit_|^hero|^viewed/.test(String(u[4]))) heroes.add(u[0]);
    runAway = {};
    for (const h of heroes) {
      let from = null, far = 0, last = null, walkMs = 0, prevT = null;
      for (const [t, us] of out.path) {
        const u = us.find((x) => x[0] === h);
        if (!u || t < dAt - 3000) continue;
        if (from === null) from = [u[1], u[2]];
        far = Math.max(far, Math.hypot(u[1] - from[0], u[2] - from[1]));
        if (prevT !== null && u[3] === 'walk') walkMs += t - prevT;
        prevT = t; last = t;
      }
      runAway[h] = { tiles: +far.toFixed(1), walkMs: Math.round(walkMs), drawnUntilMs: last === null ? null : Math.round(last - dAt) };
    }
  }
  return {
    browser: o.browser, size: o.width + 'x' + o.height, minutes: +minutes.toFixed(2),
    fpsMedian: pct(fps, 0.5), fpsP5: pct(fps, 0.05), longFrames: long.length, worstFrame: gaps.length ? Math.max(...gaps) : null, resumeWorst, stallWorst, pageTimed: !!out.ltOk,
    longTasks: out.long.filter((l) => l[0] >= w0.t).length,
    engine: per('engine'), scene: per('scene'), draw: per('draw'), frame: per('frame'), envelope: per('envelope'), shellTick: per('shellTick'),
    /* the server's settles this process ran over the window (Node, the page's machine): { n, avg, max } ms, as the probes' clocks read */
    serverSettle: (() => { const d = ((srv && srv.S && srv.S.settles) || []).filter(([w]) => w - off >= w0.t).map(([, x]) => x); return d.length ? { n: d.length, avg: d.reduce((p, x) => p + x, 0) / d.length, max: Math.max(...d) } : null; })(),
    domStart: w0.nodes, domEnd: hunted ? hunted[1] : out.nodes, domGrowth: hunted ? (hunted[1] - hunted[3]) - (w0.nodes - w0.lines) : null,
    logLines: Math.max(0, ...out.dom.map((d) => d[3])), addedPerMin: Math.round(out.added / minutes),
    groundInFrame: out.c.groundInFrame || 0, groundRemade: out.c.groundRemade || 0, ground: per('ground'), groundSlice: per('groundSlice'), tokenReadsInDraw: out.c.tokenReadsInDraw || 0,
    paintsInAnswers: out.c.shellPaintInEnvelope || 0, drawsInAnswers: out.c.drawInEnvelope || 0, drawsOffLoop: out.c.drawOffLoop || 0,
    analyzerPerMin: Math.round((out.c.analyzer || 0) / minutes), analyzerTold: told, analyzerExact: exact, analyzerBehindMs: Math.round(behind), analyzerBackMs: Math.round(backMs), analyzerBacks: backs, analyzerStillMs: stillMax,
    held: held.map(([a, g, page]) => { const m = out.marks.filter((x) => x[0] <= a).pop();
      return { at: Math.round(a - w0.t), after: m ? m[1] + ' +' + Math.round(a - m[0]) : 'start', gap: Math.round(g), page: Math.round(page),
        loaf: (out.loaf || []).filter((l) => l[0] < a + g && l[0] + l[1] > a),
        /* the server's settles in this process that overlap the gap, on the page's clock (`off` pairs the two clocks): their ms */
        settles: ((srv && srv.S && srv.S.settles) || []).filter(([w, d]) => w - off < a + g && w - off + d > a).map(([, d]) => d),
        spans: (out.spans || []).filter((x) => x[0] < a + g && x[0] + x[1] > a).map((x) => x[2] + ' ' + Math.round(x[1])) }; }),
    path: out.path, marks: out.marks, runAway, samples: out.samples, dom: out.dom, sheets: out.sheets || { bitmap: 0, img: 0 },
  };
}

/* PB-REQ. */
function asksFails(a) {
  const f = [];
  const b = BUDGET;
  /* the still town needs a window worth judging: a 2-minute --mutate run of another defect has none, a 4-minute one must */
  const town = a.town.ms >= 30000;
  if (a.townOwed && !town) f.push(`asks: harness: only ${Math.round(a.town.ms / 1000)} s of still town to judge`);
  if (!(a.hunt.ms >= 30000)) f.push(`asks: harness: only ${Math.round(a.hunt.ms / 1000)} s of hunt in view to judge`);
  if (!(perMin(a.hunt) <= b.huntAsksPerMin)) f.push(`asks: ${perMin(a.hunt).toFixed(1)} requests a minute with a hunt in view (budget ${b.huntAsksPerMin}): ${JSON.stringify(a.hunt.verbs)}`);
  if (town && !(perMin(a.town) <= b.townAsksPerMin)) f.push(`asks: ${perMin(a.town).toFixed(1)} requests a minute in the still town (budget ${b.townAsksPerMin}): ${JSON.stringify(a.town.verbs)}`);
  if (!(verbPerMin(a.hunt, 'hr_social_poll') <= b.pollPerMin)) f.push(`asks: the social poll ${verbPerMin(a.hunt, 'hr_social_poll').toFixed(1)} a minute (budget ${b.pollPerMin})`);
  if (a.hunt.verbs.hr_players_online || a.town.verbs.hr_players_online) f.push(`asks: the online count asked apart from the social poll, ${(a.hunt.verbs.hr_players_online || 0) + (a.town.verbs.hr_players_online || 0)} time(s) (budget 0: hr_social_poll answers it)`);
  if (a.hunt.stamps > b.stampsInView) f.push(`asks: the away stamp written ${a.hunt.stamps} time(s) with a hunt in view (budget ${b.stampsInView}: it is written on the way out, away-recap.js)`);
  if (a.stampsLeaving !== 2) f.push(`asks: hiding the page wrote ${a.stampsLeaving} away stamp(s) on the way out (the two open heroes: 2)`);
  return f;
}

/* THE DEATH SCENE (DEATH): the tank's death ended the hunt within withinMs of the kill, and the page stood in town after it. */
function deathFails(d) {
  if (!d) return [];
  const f = [];
  const took = d.endedAt === null || d.killWall === null ? null : d.endedAt - d.killWall;
  if (took === null || took > DEATH.withinMs) f.push(`death: the hunt never ended ${took === null ? 'after the kill' : Math.round(took / 1000) + ' s after the kill'} (the scene needs the tank's death within ${DEATH.withinMs / 1000} s)`);
  else if (d.townScene !== 'town') f.push(`death: the hunt ended ${Math.round(took / 1000)} s after the kill, and the page stood in ${d.townScene || 'no scene'}, not the town`);
  return f;
}

function budgetFails(m) {
  const f = asksFails(m.asks).concat(deathFails(m.death));
  const b = BUDGET;
  if (m.errors.length) f.push('page errors: ' + m.errors.join(' | '));
  if (!(m.fpsMedian >= b.fpsMedianMin)) f.push(`fps median ${m.fpsMedian} (budget >= ${b.fpsMedianMin})`);
  if (!(m.fpsP5 >= b.fpsP5Min)) f.push(`fps p5 ${m.fpsP5} (budget >= ${b.fpsP5Min})`);
  if (!(m.worstFrame <= b.longFrameMs)) f.push(`long frame: the page held a frame ${Math.round(m.worstFrame)} ms outside the hidden span (budget ${b.longFrameMs})`);
  if (!(m.longFrames <= b.longFramesMax)) f.push(`long frames: ${m.longFrames} over 50 ms (budget ${b.longFramesMax})`);
  if (m.heapMb !== null && !(m.heapMb <= b.heapGrowthMb)) f.push(`heap grew ${m.heapMb.toFixed(1)} MB (budget ${b.heapGrowthMb})`);
  if (!(m.domGrowth <= b.domGrowth)) f.push(`dom grew ${m.domGrowth} elements while hunting, the log's lines apart (budget ${b.domGrowth})`);
  if (!(m.logLines <= LOG_MAX_LINES)) f.push(`dom: the combat log shows ${m.logLines} lines (its cap is ${LOG_MAX_LINES})`);
  if (!(m.addedPerMin <= b.addedPerMin)) f.push(`dom churn: ${m.addedPerMin} nodes added per minute (budget ${b.addedPerMin})`);
  if (!(m.analyzerTold >= 2)) f.push(`analyzer: CONTROL: its session clock was read at ${m.analyzerTold} time(s), so nothing was held to the hunt's own`);
  if (!(m.analyzerExact >= 2)) f.push(`analyzer: CONTROL: the length it writes was read at ${m.analyzerExact} time(s)`);
  if (!(m.analyzerBehindMs <= b.analyzerBehindMs)) f.push(`analyzer clock up to ${m.analyzerBehindMs} ms behind the hunt (budget ${b.analyzerBehindMs})`);
  if (!(m.analyzerBackMs <= b.analyzerBackMs)) f.push(`analyzer clock ran back ${m.analyzerBackMs} ms (${m.analyzerBacks}x; budget ${b.analyzerBackMs})`);
  if (!(m.paintsInAnswers <= b.paintsInAnswers)) f.push(`repaint: ${m.paintsInAnswers} shell repaints inside server answers (budget ${b.paintsInAnswers})`);
  /* the town's sheets arrive after the death: an <img> among them is prepared on the frame the town is entered */
  if (!(m.sheets.bitmap > 0 && m.sheets.img === 0)) f.push(`sheets: ${m.sheets.img} world sheet(s) handed to the canvas as <img>, ${m.sheets.bitmap} as ImageBitmap (budget: every one a bitmap, src/render/images.js)`);
  /* PB-HELD (main run 40417203016, a 117 ms frame back from the hunt): the town's ground was made inside the frame
     that entered it and again when its sheets landed. A scene's ground is made once, in a task of its own. */
  if (m.groundInFrame || m.groundRemade) f.push(`ground: a map's ground made ${m.groundInFrame} time(s) inside a frame, ${m.groundRemade} time(s) again for a map that had one (budget 0, compose.js groundOf)`);
  if (!(m.tokenReadsInDraw <= b.tokenReadsInDraw)) f.push(`tokens: ${m.tokenReadsInDraw} --world-* reads off the live style inside canvas draws (budget ${b.tokenReadsInDraw}, world-boot.js css keeps them)`);
  if (!(m.townPaintsPerS <= b.townPaintsPerS)) f.push(`town paints ${m.townPaintsPerS.toFixed(1)} frames a second standing still after the hunt (budget ${b.townPaintsPerS}: what changes, never the frame rate)`);
  if (!m.townTip) f.push('PB-QUIET harness: no slot tip was open in the still town (the rebuilt tip this measures would not show)');
  if (!(m.townWritesPerS <= b.townWritesPerS)) f.push(`town writes: ${m.townWritesPerS.toFixed(1)} DOM changes a second standing still, a tip open (budget ${b.townWritesPerS}: what changes, never a frame's or a tick's worth)`);
  if (m.townRecalcPerS !== null && !(m.townRecalcPerS <= b.townRecalcPerS)) f.push(`town styles: ${m.townRecalcPerS.toFixed(1)} style recalcs a second standing still (budget ${b.townRecalcPerS}: not one a frame)`);
  if (m.hiddenFor > m.awayFor + 2000) {
    if (m.away.length) f.push(`hidden: the page asked the server ${m.away.length} time(s) while hidden past ${m.awayFor} ms (budget 0, AccountSession.setPageHidden): ${m.away.join('; ')}`);
    if (!m.caught) f.push('hidden: shown again, the viewed hero asked no catch-up within 3 s');
  }
  if (!(m.drawsOffLoop <= b.drawsOffLoop)) f.push(`repaint: ${m.drawsOffLoop} World draws outside the frame loop, ${m.drawsInAnswers} of them inside answers (budget ${b.drawsOffLoop})`);
  return f;
}

const ms = (r) => (r ? `${r.avg.toFixed(2)}/${r.max.toFixed(1)}` : '-');
/* A heap snapshot's bytes (the page's JS heap, after a forced GC) by what can leak: `objects`, everything V8 holds but code; `code`, the
   compiled functions (bytecode and the JIT's), which grow with every code path first run after the warm-up and are no leak (v0.2.141 run
   44476966121: "heap grew 4.2 MB", every object count flat, the growth over v0.2.140 all code). The embedder's own nodes (`native`: blink's
   objects, buffers' backing stores) are no part of the JS heap; the used heap never counted them either. */
function heapBytes(s) {
  const f = s.snapshot.meta.node_fields, types = s.snapshot.meta.node_types[f.indexOf('type')];
  const n = f.length, it = f.indexOf('type'), isz = f.indexOf('self_size'), CODE = types.indexOf('code'), NATIVE = types.indexOf('native');
  let objects = 0, code = 0;
  for (let i = 0; i < s.nodes.length; i += n) { const k = s.nodes[i + it]; if (k === CODE) code += s.nodes[i + isz]; else if (k !== NATIVE) objects += s.nodes[i + isz]; }
  return { objects, code };
}
function row(m) {
  return `${m.browser.padEnd(8)} ${m.size.padEnd(8)} fps ${m.fpsMedian}/${m.fpsP5} long ${m.longFrames} worst ${Math.round(m.worstFrame)} resume ${Math.round(m.resumeWorst)} stall ${Math.round(m.stallWorst)}${m.pageTimed ? '' : ' (wall)'} lt ${m.longTasks}`
    + ` | engine ${ms(m.engine)} scene ${ms(m.scene)} draw ${ms(m.draw)} frame ${ms(m.frame)} env ${ms(m.envelope)} (${m.envelope ? m.envelope.n : 0}) tick ${ms(m.shellTick)} settle ${ms(m.serverSettle)}`
    + ` | heap ${m.heapMb === null ? 'n/a' : m.heapMb.toFixed(1) + 'MB (code +' + m.heapCodeMb.toFixed(1) + ', used +' + m.heapUsedMb.toFixed(1) + ', with the probe records ' + m.heapRawMb.toFixed(1) + ')'} dom ${m.domStart}->${m.domEnd} (+${m.domGrowth}) log ${m.logLines} +${m.addedPerMin}/min`
    + ` | ground ${ms(m.ground)} (${m.ground ? m.ground.n : 0}) slice ${ms(m.groundSlice)} (${m.groundSlice ? m.groundSlice.n : 0}) in-frame ${m.groundInFrame} again ${m.groundRemade} tokens-in-draw ${m.tokenReadsInDraw}`
    + ` | paints-in-answers ${m.paintsInAnswers} draws off-loop ${m.drawsOffLoop} (in answers ${m.drawsInAnswers}) sheets ${m.sheets.bitmap} bitmap/${m.sheets.img} img`
    + ` | still town: ${m.townPaintsPerS === undefined ? '-' : m.townPaintsPerS.toFixed(1)} paints/s ${m.townWritesPerS === undefined ? '-' : m.townWritesPerS.toFixed(1)} writes/s ${m.townRecalcPerS == null ? '-' : m.townRecalcPerS.toFixed(1)} recalcs/s`
    + ` | analyzer ${m.analyzerPerMin}/min read ${m.analyzerTold}x behind ${m.analyzerBehindMs} back ${m.analyzerBackMs}x${m.analyzerBacks} still ${m.analyzerStillMs}`
    + `\n  DEATH the hunt ended ${m.death && m.death.endedAt !== null && m.death.killWall !== null ? ((m.death.endedAt - m.death.killWall) / 1000).toFixed(1) + ' s after the kill' : 'never'}, the page then in ${(m.death && m.death.townScene) || 'no scene'}`
    + `\n  PB-REQ a hunt in view ${perMin(m.asks.hunt).toFixed(1)}/min ${JSON.stringify(m.asks.hunt.verbs)} over ${Math.round(m.asks.hunt.ms / 1000)} s; still town ${perMin(m.asks.town).toFixed(1)}/min ${JSON.stringify(m.asks.town.verbs)} over ${Math.round(m.asks.town.ms / 1000)} s; away stamps in view ${m.asks.hunt.stamps}, on the way out ${m.asks.stampsLeaving}`;
}

/* Each frame the page held over 50 ms: where in the scenario, what ran in it (Long Animation Frames: entry point,
   script ms, forced layout) and the probes' clocks over 16 ms inside it, so a red names its cause. */
function printHeld(m) {
  for (const h of m.held) console.log(`   held ${h.page} ms (gap ${h.gap}) at ${h.at} ms, ${h.after}: `
    + (h.loaf.map((l) => `frame ${Math.round(l[1])} block ${Math.round(l[2])}${l[3] ? ' render ' + Math.round(l[0] + l[1] - l[3]) : ''}${l[4] ? ' style+layout ' + Math.round(l[0] + l[1] - l[4]) : ''} [${l[5].map((x) => x[2] + ' ' + x[0] + ' ' + x[3] + 'ms' + (x[4] ? ' layout ' + x[4] : '')).join('; ')}]`).join(' / ') || 'no frame attribution')
    + (h.spans.length ? ' {' + h.spans.join(', ') + '}' : '')
    + (h.settles && h.settles.length ? ' (a server settle in this process ran inside it: ' + h.settles.map((d) => d + ' ms').join(', ') + ')' : ''));
}

/* --shard=K/N: a pixel mutant costs a second, a scenario mutant its minutes + about 20 s of boot (run 41339988105). */
function shardOf(list) {
  const sh = process.argv.find((a) => a.startsWith('--shard='));
  if (!sh) return list;
  const m = /^--shard=(\d+)\/(\d+)$/.exec(sh);
  if (!m || +m[1] < 1 || +m[1] > +m[2]) { console.log('  ✗ bad ' + sh + ' (want --shard=K/N, 1 <= K <= N)'); process.exit(2); }
  const names = list.map((mt) => mt[0]);
  const seconds = Object.fromEntries(list.map((mt) => [mt[0], mt[5] === 'pix' ? 2 : (mt[6] || 2) * 60 + 20]));
  const plan = planShards(names, +m[2], seconds);
  const broken = checkShards(names, plan);
  if (broken.length) { console.log('  ✗ the shard plan is not a partition: ' + broken.join('; ')); process.exit(2); }
  const mine = new Set(plan[+m[1] - 1].names);
  console.log('  shard ' + sh.slice(8) + ': ' + mine.size + ' mutant(s), ~' + Math.round(plan[+m[1] - 1].seconds / 60) + ' min booked');
  return list.filter((mt) => mine.has(mt[0]));
}

function arg(name, dv) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dv; }

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    const only = arg('--only', null);   // a name fragment: prove just those mutants (a local re-check)
    /* A gated push proves only the mutants its diff touches (tools/lib/mutant-scope.mjs): run 41339988105 spent 80 min here
       re-proving 27 mutants because one line of src/data/alerts.js moved. The nightly proves them all. */
    const MINE = scopedMutants('tests/perf-budget.mjs', shardOf(MUTANTS));
    if (!MINE.length) process.exit(0);
    const chosen = MINE.filter((mt) => !only || mt[0].includes(only));
    for (const mt of chosen) {
      const fails = mt[5] === 'pix' ? await pixelRule('chromium', [mt]) : mt[5] === 'leak' ? await leakRule([mt])
        : budgetFails(await scenario({ browser: 'chromium', width: 1440, height: 900, minutes: mt[6] || 2, hiddenMs: mt[7] || 20000, overrides: planted([mt]) }));
      const hit = fails.some((x) => mt[4].test(x));
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${mt[0]} :: ${fails.join(' | ') || 'green'}`);
      if (!hit) escaped++;
    }
    console.log(escaped ? `perf-budget --mutate: ${escaped} mutant(s) ESCAPED` : `perf-budget --mutate: ${chosen.length}/${chosen.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  if (process.argv.includes('--measure')) {
    const minutes = Number(arg('--minutes', '10'));
    const browsers = arg('--browsers', 'chromium,firefox').split(',');
    const sizes = arg('--sizes', '1440x900,922x423').split(',').map((s) => s.split('x').map(Number));
    const dump = arg('--dump', null);
    const all = [];
    for (const browser of browsers) for (const [width, height] of sizes) {
      const m = await scenario({ browser, width, height, minutes, hiddenMs: 60000, overrides: planted() });
      all.push(m);
      console.log(row(m));
      printHeld(m);
      if (m.errors.length) console.log('   errors: ' + m.errors.join(' | '));
    }
    if (dump) (await import('node:fs')).writeFileSync(dump, JSON.stringify(all));
    process.exit(0);
  }
  const browser = arg('--browser', 'chromium');
  const pix = await pixelRule(browser);
  if (process.argv.includes('--pix')) { for (const f of pix) console.log('  ✗ ' + f); process.exit(pix.length ? 1 : 0); }
  if (process.argv.includes('--leak')) { const l = await leakRule(); for (const f of l) console.log('  ✗ ' + f); process.exit(l.length ? 1 : 0); }
  const m = await scenario({ browser, width: 1440, height: 900, minutes: Number(arg('--minutes', '4')), hiddenMs: 40000, overrides: planted(), profile: arg('--profile', null), snapshots: arg('--snapshots', null),
    second: arg('--second', 'melee_dps'), viewAtDeath: Number(arg('--view-death', '0')) });
  console.log(row(m));
  printHeld(m);
  if (arg('--dump', null)) (await import('node:fs')).writeFileSync(arg('--dump', null), JSON.stringify(m));
  const fails = pix.concat(budgetFails(m), await leakRule());
  for (const f of fails) console.log('  ✗ ' + f);
  console.log(fails.length ? `perf-budget: ${fails.length} budget(s) RED` : 'perf-budget: the hunt page holds its frame, heap, DOM and analyzer budget (Sewer party, density 8, switch, alerts, hidden tab, death)');
  process.exit(fails.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
