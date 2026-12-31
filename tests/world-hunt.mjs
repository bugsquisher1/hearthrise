#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/world-hunt.mjs — THE HUNT SCENE STAGES THE FIGHT AND CLAIMS NOTHING
//
//   node tests/world-hunt.mjs             the guard
//   node tests/world-hunt.mjs --selftest  every planted defect must be caught
//
// The World pane's hunt (src/world/{choreo,hunt-scene}.js) is fed
// by beats (src/world/beat.js: one per swing, a fight diff). These run the REAL
// engine's attended tick (src/core/hunt/world-step.js stepSwing, the same code
// the live tick calls) against the Mill Cellar map and assert the plan's
// choreography and fences (world-slice-plan §2):
//   RETIRED (lane S1): H1 ATTENDED and H8 FACING drove the scene off the old client's
//      world-less attended tick (stepSwing(null, …)), deleted with the single-foe engine; the
//      new client plays the settle's track and events instead. H4 and H9 survive, fed a fixed
//      kill-beat stream (beats()) instead of that tick.
//   H1 ATTENDED: at every swing, for tickMs 600..3600, the shown foe IS
//      G.activeMonster and stands on a tile next to the hero — a training rat
//      and the cellar hunt rolling rat/slime/wasp alike
//   H2 KNOCKOUT: an envelope fight {slime, hp 3, kills 2} with a future
//      recovering_until puts the hero down with zero floats, also when a swing
//      is reported, and up again once it has passed
//   H3 FOE SWAP: a foe the server swaps breaks off — it walks away fading,
//      leaves no corpse and plays no death; a kill is read off the fight's own
//      counter (state.fight's kills) or a foe change, never off G.stats
//   H4 NO ITEM NAME: kills that dropped real items leave a generic loot bag;
//      no dropped item's name is anywhere in the scene
//   (H5, the old overlay's Analyzer, retired 2026-10-17 with the overlay module:
//      the hunt screen's analyzer is src/shell/widgets/analyzer.js, tests/hunt-screen.mjs HS-4)
//   H6 CAMERA: the cellar at the one density (x2, never a fitted zoom); on each
//      axis the hero is the middle of the view in every corner of the room (the
//      Coordinator's 2026-12-06 ruling: no room or art clamp; past the map the
//      backend draws the ground's own edge, tests/window-camera.mjs WC-11)
//   H7 ONE ENGINE (AWAY-12, extended): the beat and the hunt modules name
//      no engine entry point
//   H8 FACING: every monster (bystander, foe, leaving, fallen; standing or
//      walking) faces east or west, never the camera (a rat's head-on frame
//      reads as a spider at 48 px)
//   H10 THE PARTY'S VIEW: under ?ui=iron a party member behind the action bar's
//      medallion is lifted clear of it, the viewed hero and its fight never under
//      the hunt bar for it;
//   H11 ...and one ahead of the viewed hero is brought clear of the hunt bar and
//      the target's frame, the viewed hero and its monsters never under the
//      action bar for it, nor the view off the map;
//   H9 BAG BESIDE: a kill's loot bag lands on a tile next to the new body,
//      never on a body's tile (ART_DIRECTION §11)
// --selftest copies the closure to a temp dir, plants one defect per family,
// and requires that family to go red after a clean control.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "World hunt - mutation proof"):
//  The hunt scene (lane W3) on the REAL engine's attended tick: the foe is
//  G.activeMonster and next to the hero at every swing for tickMs 600..3600;
//  knocked out = down with no floats; a swap breaks off with no corpse;
//  no item name before the receipt; the overlay prints only the settled
//  Analyzer; the room camera; one engine. --selftest plants 8 defects.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, mkdtempSync, cpSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { importsOf } from './layering.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);

/* The modules load() imports, in its order; --selftest copies their import closure (copyList). */
const ENTRIES = [
  'src/core/combat-sim.js', 'src/core/rng.js', 'src/world/beat.js', 'src/world/hunt-scene.js',
  'src/world/core/camera.js', 'src/world/core/map-compile.js', 'src/data/world/maps/index.js', 'src/data/world/drawn.js',
  'src/data/hunts.js', 'src/data/monsters.js', 'src/data/items.js', 'src/data/world/atlas-sets.js', 'src/world/core/book.js',
];

async function load(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href + V);
  const [sim, rng, obs, scene, camera, mapc, maps, terrain, hunts, monsters, items, sets, bookm] = await Promise.all(ENTRIES.map(imp));
  const manifests = {};
  for (const set of sets.ATLAS_SETS) manifests[set] = openManifest(JSON.parse(readFileSync(join(base, 'assets/world/atlas-' + set + '.json'), 'utf8')));
  const book = bookm.createBook(manifests);
  const sprites = new Proxy(book.sprites, { get: (t, k) => t[k] || bookm.STUB_SPRITE });
  const tables = { materials: terrain.MATERIALS, sprites, openClasses: terrain.OPEN_CLASSES, lights: terrain.LIGHTS };
  const row = maps.WORLD_MAPS.find((m) => m.id === 'mill_cellar');
  const src = (p) => readFileSync(join(base, p), 'utf8');
  return { sim, rng, obs, scene, camera, map: mapc.compileMap(row, tables), row, hunts, MON: monsters.MONSTERS, ITEMS: items.ITEMS,
    sources: { beat: src('src/world/beat.js'), choreo: src('src/world/choreo.js'), scene: src('src/world/hunt-scene.js') } };
}

/** Kill beats as the playback delivers them: every third swing kills a rat (a little faster than the
 *  deleted attended fixture: 9 hp against max hit 5 at 80% took about four), the next steps in.
 *  The scene is fed beats, never an engine tick (H7), so a fixed beat stream is the honest input. */
function beats(M, o) {
  const hp = M.MON[o.foe].hp;
  const G = { activeMonster: o.foe, monsterHp: hp, monsterMaxHp: hp, combatKillsThisFoe: 0, playerHp: 30, playerMaxHp: 30, stats: {} };
  let n = 0;
  const tick = () => {
    const killed = (n++ % 3) === 2;
    const foeDmg = killed ? G.monsterHp : Math.max(1, Math.floor(hp / 3));
    if (killed) { G.combatKillsThisFoe++; G.monsterHp = hp; } else G.monsterHp -= foeDmg;
    return { at: 0, tickMs: o.tickMs, foe: o.foe, next: o.foe, killed, foeDmg, crit: false, miss: false, heroDmg: 0, downAfter: false };
  };
  return { G, tick };
}

const snapOf = (M, G, tickMs, down) => Object.assign(M.obs.fightOf(G), { tickMs, down: down || null });
const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const nameOf = (M) => (id) => (M.MON[id] && M.MON[id].name) || id;

function check(M) {
  const fails = [];
  const ok = (id, cond, msg) => { if (!cond) fails.push({ id, msg }); };
  const huntRow = M.hunts.HUNT_INDEX.mill_cellar;
  const newScene = (extra) => M.scene.createHuntScene(M.map, Object.assign({ huntId: 'mill_cellar', since: 'x', spawns: huntRow.spawns, nameOf: nameOf(M) }, extra));

  // H2 — knocked out: down, no floats, a server clock; pending: a mark, no clock.
  {
    const G = { activeMonster: 'slime', monsterHp: 3, monsterMaxHp: M.MON.slime.hp, combatKillsThisFoe: 2, playerHp: 0, playerMaxHp: 40, stats: {} };
    const t = 5000, until = t + 90000;
    const sc = newScene();
    sc.state(snapOf(M, G, 2400, null), t - 3000, 'Tyler');
    sc.beat({ at: t - 2500, tickMs: 2400, foe: 'slime', next: 'slime', killed: false, foeDmg: 2, crit: false, miss: false, heroDmg: 3, downAfter: false });
    const st = sc.state(snapOf(M, G, 2400, { phase: 'recovering', until }), t, 'Tyler');
    sc.beat({ at: t + 10, tickMs: 2400, foe: 'slime', next: 'slime', killed: false, foeDmg: 1, crit: false, miss: false, heroDmg: 2, downAfter: true });
    const st2 = sc.state(snapOf(M, G, 2400, { phase: 'recovering', until }), t + 20, 'Tyler');
    ok('H2', st.hero.anim === 'down' && st2.hero.anim === 'down', 'knocked out, the hero must lie down (got ' + st.hero.anim + ', ' + st2.hero.anim + ')');
    ok('H2', st.floats.length === 0 && st2.floats.length === 0, 'knocked out, no floats may draw (got ' + st.floats.length + ', ' + st2.floats.length + ')');
    ok('H2', st.foe === 'slime', 'the carried foe stays the slime (' + st.foe + ')');
    const after = sc.state(snapOf(M, G, 2400, { phase: 'recovering', until }), until + 1, 'Tyler');
    ok('H2', after.hero.anim !== 'down', 'past recovering_until the hero is back on his feet');
  }

  // H3 — a swap breaks off; kills come from the fight's counter.
  {
    const G = { activeMonster: 'rat', monsterHp: 9, monsterMaxHp: 9, combatKillsThisFoe: 4, playerHp: 30, playerMaxHp: 30, stats: { kills: 50 } };
    const sc = newScene();
    sc.state(snapOf(M, G, 2400), 1000, 'Tyler');
    G.activeMonster = 'slime'; G.monsterHp = G.monsterMaxHp = M.MON.slime.hp; G.combatKillsThisFoe = 0;
    const seen = [];
    for (let t = 1010; t < 3000; t += 100) seen.push(sc.state(snapOf(M, G, 2400), t, 'Tyler'));
    const dying = seen.some((s) => s.units.some((u) => u.anim === 'death' || u.anim === 'corpse'));
    const left = seen[1].units.find((u) => u.id === 'rat' && u.alpha != null && u.alpha < 1);
    ok('H3', !dying, 'a foe swap must never draw a death or a corpse');
    ok('H3', !!left, 'the swapped-out rat must break off (walk away, fading)');
    ok('H3', seen[seen.length - 1].foe === 'slime', 'after the swap the slime is engaged');
    const b = { foe: 'rat', foeHp: 9, foeMaxHp: 9, heroHp: 30, heroMaxHp: 30, kills: 4 };
    const meta = { at: 0, tickMs: 2400, crit: false, wasDown: false, downAfter: false };
    const viaStats = M.obs.beatOf(b, Object.assign({}, b, { foeHp: 9 }), meta);
    ok('H3', viaStats && !viaStats.killed, 'no change to the fight\'s own counter is no kill');
    const G1 = { activeMonster: 'rat', monsterHp: 2, monsterMaxHp: 9, playerHp: 30, playerMaxHp: 30, combatKillsThisFoe: 4, stats: { kills: 50 } };
    const G2 = Object.assign({}, G1, { monsterHp: 9, combatKillsThisFoe: 5, stats: { kills: 50 } });
    const k = M.obs.beatOf(M.obs.fightOf(G1), M.obs.fightOf(G2), meta);
    ok('H3', k && k.killed && k.foeDmg === 2, 'a kill is the fight counter moving (state.fight kills), with the foe\'s last HP as the blow: ' + JSON.stringify(k));
    const G3 = Object.assign({}, G1, { monsterHp: 0, stats: { kills: 51 } });
    const notKill = M.obs.beatOf(M.obs.fightOf(G1), M.obs.fightOf(G3), meta);
    ok('H3', notKill && !notKill.killed, 'G.stats.kills moving alone is not a kill the world may show');
  }

  // H4 — loot bags, no item names. Driven by kill beats as the settle's events deliver them
  // (the world-less attended tick that used to feed this is deleted with the single-foe engine).
  {
    const drops = M.MON.rat.drops.map((d) => d.id);
    const names = [...new Set(drops.map((id) => M.ITEMS[id] && (M.ITEMS[id].name || M.ITEMS[id].n)).filter(Boolean))];
    let k = 0;
    const f = beats(M, { foe: 'rat', tickMs: 2400 });
    const sc = newScene({ itemOf: () => names[k++ % names.length] });
    let t = 1000, bagSeen = false;
    const texts = [];
    for (let i = 0; i < 60; i++) {
      const b = f.tick();
      b.at = t; sc.beat(b);
      const st = sc.state(snapOf(M, f.G, 2400), t + 50, 'Tyler');
      if (st.units.some((u) => u.id === 'loot_bag')) bagSeen = true;
      for (const u of st.units.concat([st.hero])) if (u.plate) texts.push(u.plate.text);
      for (const fl of st.floats) texts.push(fl.text);
      t += 2400;
    }
    ok('H4', names.length >= 2, 'the fixture must name real drops (' + names.join(', ') + ')');
    ok('H4', bagSeen, 'a kill must leave a generic loot bag');
    const leak = names.filter((n) => texts.some((x) => x.includes(n)));
    ok('H4', !leak.length, 'an item was named before its settled receipt: ' + leak.join(', '));
  }

  // H9 — the loot bag lands beside the body, never on it (a bag on a corpse vanishes into it).
  for (const tickMs of [900, 2400]) {
    const f = beats(M, { foe: 'rat', tickMs });
    const sc = newScene();
    let t = 1000, kills = 0, bad = null;
    for (let i = 0; i < 80 && !bad; i++) {
      const b = f.tick();
      b.at = t; sc.beat(b);
      if (b.killed) {
        kills++;
        const st = sc.state(snapOf(M, f.G, tickMs), t + 20, 'Tyler');
        const tile = (u) => Math.round(u.x) + ',' + Math.round(u.y);
        const bodies = st.units.filter((u) => u.anim === 'death' || u.anim === 'corpse');
        const bags = st.units.filter((u) => u.id === 'loot_bag');
        const fresh = bodies.find((u) => u.anim === 'death' && u.age <= 20);
        if (bags.some((g) => bodies.some((c) => tile(c) === tile(g)))) bad = 'kill ' + kills + ': a bag lies on a body at ' + bags.map(tile).join(' ');
        else if (!fresh || !bags.some((g) => near(g, { x: Math.round(fresh.x), y: Math.round(fresh.y) }))) bad = 'kill ' + kills + ': no bag on a tile beside the new body';
      }
      t += tickMs;
    }
    ok('H9', !bad, 'tickMs ' + tickMs + ': ' + bad);
    ok('H9', kills >= 5, 'tickMs ' + tickMs + ': the bag fixture killed only ' + kills + ' times');
  }

  // H6 — the cellar at the one density: centred when it fits, followed when it does not.
  {
    const C = M.camera, T = 32, fr = M.map.frame;
    ok('H6', !!fr, 'the cellar row must declare its room frame');
    /* [label, window CSS width, stage device px W x H, dpr] */
    for (const [label, iw, W, H, dpr] of [['1440x900', 1440, 1240, 693, 1], ['1920x1080', 1920, 1680, 873, 1], ['1440x900@2', 1440, 2480, 1386, 2], ['922x423@3', 922, 2502, 855, 3]]) {
      const z = C.zoomFor(iw, dpr);
      ok('H6', z === 2 * dpr, label + ': the cellar must draw at the one density (x2 = ' + 2 * dpr + ' device px), got ' + z);
      if (!fr) continue;
      const vw = W / z, vh = H / z;
      for (const hero of [{ x: fr.x + 1, y: fr.y + 1 }, { x: fr.x + fr.w - 2, y: fr.y + fr.h - 2 }]) {
        const fv = C.frameView(hero, vw, vh, M.map, z, T, { keep: hero });
        const hx = (hero.x + 0.5) * T, hy = (hero.y + 0.5) * T;
        ok('H6', hx >= fv.cam.x && hx <= fv.cam.x + vw && hy >= fv.cam.y && hy <= fv.cam.y + vh, label + ': the hero at ' + hero.x + ',' + hero.y + ' is off screen');
        for (const [ax, at, v, art] of [['x', fv.cam.x, vw, M.map.w * T], ['y', fv.cam.y, vh, M.map.h * T]]) {
          const good = art >= v ? at >= -0.5 && at + v <= art + 0.5 : Math.abs(at + v / 2 - art / 2) <= 0.5;
          ok('H6', good, label + ': the hero at ' + hero.x + ',' + hero.y + ': the view on ' + ax + ' starts at ' + at.toFixed(1) + ' over ' + art + ' art px of map (past the edge, or a small map not centred)');
        }
      }
    }
  }

  // H10 — the party above the new action bar's medallion (hunting review H72), at 1366x768: half px are art px at x2.
  {
    const C = M.camera, T = 32, vw = 683, vh = 384, map = { kind: 'hunt', w: 60, h: 60 }, hero = { x: 30, y: 30 };
    const bars = { left: 160, right: 140, top: 30, bottom: 58 }, medal = { left: 295, right: 390, bottom: 116 };
    const at = (mates, foes, m = medal) => C.frameView(hero, vw, vh, map, 2, T, { keep: hero, inset: m ? { ...bars, medal: m } : bars, party: { mates, foes } }).cam;
    const plain = at([], [], null), foot = (p, cam) => (p.y + 1) * T - cam.y, name = (p, cam) => (p.y + 0.5 - 1.25) * T - cam.y, near = [{ x: 30, y: 29 }];
    const behind = { x: 30, y: 33 }, a = at([behind], near);
    ok('H10', foot(behind, plain) > vh - medal.bottom, 'CONTROL: three tiles under the hero is not behind the medallion');
    ok('H10', foot(behind, a) <= vh - medal.bottom + 0.5, 'a healer three tiles under the hero stands ' + (foot(behind, a) - (vh - medal.bottom)).toFixed(1) + ' art px behind the medallion');
    ok('H10', name(hero, a) >= bars.top - 0.5, 'the lift puts the viewed hero under the hunt bar');
    const far = at([{ x: 30, y: 37 }], near);
    ok('H10', Math.abs(Math.min(name(hero, far), name(near[0], far)) - bars.top) <= 0.5, 'a member too far down does not lift the view just to the hunt bar: ' + name(hero, far).toFixed(1));
    const aside = { x: 36, y: 33 }, b = at([aside], near);
    ok('H10', foot(aside, b) <= vh - bars.bottom + 0.5 && b.y < a.y, 'a member beside the medallion is lifted as if it stood behind it');
    ok('H10', at([{ x: 30, y: 28 }], near).y === plain.y && at([behind], near, null).y === plain.y, 'the view moves with nobody behind the medallion, or with none drawn');
    /* the target's frame holds the top of the view: the lift runs out and the body stood behind the medallion for whole fights: the view steps aside for it */
    const low = { ...bars, top: 62 }, view = (mates, foes, side = 0) => C.frameView(hero, vw, vh, map, 2, T, { keep: hero, side, inset: { ...low, medal }, party: { mates, foes } });
    const beside = (p, cam) => { const x = (p.x + 0.5) * T - cam.x; return Math.max(medal.left - x, x - medal.right) / T; }, inView = (p, cam) => { const x = (p.x + 0.5) * T - cam.x; return x >= bars.left + 16 && x <= vw - bars.right - 16; };
    for (const x of [28.5, 29.5, 30, 30.6, 31.5]) {
      const healer = { x, y: 35 }, v = view([healer], near);
      ok('H10', foot(healer, v.cam) > vh - medal.bottom + 8, 'CONTROL: the lift alone clears a healer five tiles down at ' + x);
      ok('H10', beside(healer, v.cam) >= 0.55, 'a healer the lift cannot clear stands ' + beside(healer, v.cam).toFixed(2) + ' tiles from the medallion at ' + x + ', its body behind it');
      ok('H10', inView(hero, v.cam) && inView(near[0], v.cam) && Math.abs(v.cam.x - plain.x) <= 3.6 * T, 'the step aside takes the fight out of view at ' + x);
    }
    ok('H10', view([aside], near).cam.x === plain.x && view([{ x: 30, y: 28 }], near).cam.x === plain.x && at([behind], near).x === plain.x, 'the view steps aside for a member the medallion does not cover');
    /* one side until the other is clearly better: the viewed hero stepping a tile back and forth must not swing the view across */
    const right = view([{ x: 30.4, y: 35 }], near), kept = view([{ x: 29.6, y: 35 }], near, right.side), fresh = view([{ x: 29.6, y: 35 }], near);
    ok('H10', right.side === 1 && kept.side === 1 && fresh.side === -1 && view([{ x: 28.6, y: 35 }], near, 1).side === -1, 'the side is not kept: ' + [right.side, kept.side, fresh.side].join());
    ok('H10', view([{ x: 30, y: 34 }], near).cam.x === plain.x, 'the view steps aside for the soles of a member\'s feet');
    /* a monster at the uncovered part's edge stays in view: the view goes the other way, or less far */
    const edge = { x: 35, y: 30 }, held = view([{ x: 30.4, y: 35 }], [edge, near[0]]);
    ok('H10', inView(edge, held.cam) && inView(hero, held.cam), 'the step aside hides a monster at the edge');
  }

  // H11 — ...and under the hunt bar and the target's frame (2026-12-26: a hero at the front of a party watched from its back stood behind them).
  {
    const C = M.camera, T = 32, vw = 957, vh = 453, map = { kind: 'hunt', w: 80, h: 80 }, hero = { x: 40, y: 40 };
    const bars = { left: 163, right: 193, top: 76, bottom: 93 }, medal = { left: 430, right: 526, bottom: 133 }, plate = { left: 317, right: 639, top: 43 }, target = { left: 412, right: 546, top: 76 };
    const see = (mates, foes, o = {}) => C.frameView(hero, vw, vh, o.map || map, 2, T, { keep: o.hero || hero, side: 0, inset: { ...bars, medal, plate, target, ...o.inset }, party: { mates, foes } }).cam;
    const foot = (p, cam) => (p.y + 1) * T - cam.y, name = (p, cam) => (p.y + 0.5 - 1.25) * T - cam.y, near = [{ x: 40, y: 38 }], bare = { plate: undefined, target: undefined };
    const ahead = { x: 36, y: 35 }, was = see([ahead], near, { inset: bare }), now = see([ahead], near);
    ok('H11', name(ahead, was) < plate.top, 'CONTROL: five tiles ahead of the hero is clear of the hunt bar without the rule');
    ok('H11', name(ahead, now) >= plate.top - 0.5, 'a member ahead of the hero has its name ' + (plate.top - name(ahead, now)).toFixed(1) + ' art px behind the hunt bar');
    ok('H11', Math.abs(name(ahead, now) - plate.top) <= 0.5, 'the view goes further up than the member asks: ' + name(ahead, now).toFixed(1));
    const under = { x: 40, y: 36 }, b = see([under], near);
    ok('H11', name(under, b) >= target.top - 0.5, 'a member in the middle stands behind the target\'s frame');
    const beside = { x: 28, y: 35.2 };
    ok('H11', see([beside], near).y === was.y, 'a member beside the hunt bar moves the view as if it stood behind it');
    const far = see([{ x: 40, y: 33 }], near);
    ok('H11', foot(hero, far) <= vh - medal.bottom + 0.5 && far.y < was.y, 'a member too far ahead puts the viewed hero behind the medallion: ' + foot(hero, far).toFixed(1));
    const low = { x: 40, y: 41 }, pack = see([{ x: 36, y: 33 }], [near[0], low]);
    ok('H11', foot(low, was) <= vh - medal.bottom && foot(low, pack) <= vh - medal.bottom + 0.5, 'the view up puts a monster behind the medallion: ' + foot(low, pack).toFixed(1));
    /* a boss between them at 1366x768: a mage five tiles north has no room under the target's frame, so the view steps aside for it */
    const small = { left: 137, right: 143, top: 83, bottom: 74.5, medal: { left: 290.5, right: 390.5, bottom: 130 }, plate: { left: 256, right: 425.5, top: 43 }, target: { left: 260, right: 420, top: 83 } };
    const mage = { x: 41, y: 35 }, boss = [{ x: 40, y: 37 }, { x: 41, y: 41 }], tightView = (inset) => C.frameView(hero, 683, 384, map, 2, T, { keep: hero, side: 0, inset, party: { mates: [mage], foes: boss } }).cam;
    const v0 = tightView({ ...small, plate: undefined, target: undefined }), v1 = tightView(small), out = (cam) => { const x = (mage.x + 0.5) * T - cam.x; return Math.max(small.target.left - x, x - small.target.right) / T; };
    ok('H11', out(v0) < 0 && out(v1) >= 0.5, 'a mage across a boss stands behind the target\'s frame at 1366x768: ' + out(v1).toFixed(2) + ' tiles past its edge');
    ok('H11', [hero, ...boss].every((p) => { const x = (p.x + 0.5) * T - v1.x; return x >= small.left + 15 && x <= 683 - small.right - 15; }), 'the step aside takes the fight out of view');
    /* a boss is as tall as three heroes: his head comes out from behind his own frame, at the map's top edge too, and a common monster asks nothing */
    const tallAt = (foe, mates, o = {}) => see(mates, [foe], { hero: { x: 40, y: 4 }, map: { ...map, h: 40 }, ...o }), krell = { x: 41, y: 2, tall: 89 }, head = (cam) => 3 * T - 89 - cam.y, mates = [{ x: 41, y: 8 }];
    ok('H11', head(tallAt({ ...krell, tall: 0 }, mates)) < target.top - 8, 'CONTROL: a boss on the third row shows his head without the rule');
    for (const m of [mates, []]) ok('H11', head(tallAt(krell, m)) >= target.top - 0.5, 'a boss fights with his head ' + (target.top - head(tallAt(krell, m))).toFixed(1) + ' art px behind his own frame, ' + m.length + ' member beside the hero');
    const short = tallAt(krell, mates, { inset: { top: 43 } });
    ok('H11', head(short) >= target.top - 0.5, 'a boss at the map\'s top edge keeps his crown behind his frame where only the hunt bar is counted: ' + head(short).toFixed(1));
    ok('H11', tallAt({ ...krell, tall: 58 }, mates).y === tallAt({ ...krell, tall: 0 }, mates).y, 'a common monster moves the view as a boss does');
    /* on a phone (844x390, old look: reviews 2026-12-31) the hunt bar stands at the right and his own bar at the left edge: his head clears the hunt bar as far as the viewed hero stays over the action bar */
    const ph = { left: 0, right: 0, top: 29, bottom: 46 }, phone = (extra) => C.frameView(hero, 414, 170, map, 2, T, { keep: hero, side: 0, inset: { ...ph, ...extra }, foes: [{ x: 41, y: 39.4 }], party: { mates: [], foes: [{ x: 41, y: 39.4, tall: 80 }] } }).cam;
    const across = (p, cam) => (p.x + 0.5) * T - cam.x, crown = (cam) => 40.4 * T - 80 - cam.y, sees = phone({ plate: { left: 185, right: 411, top: 29 }, target: { left: 0, right: 118, top: 68 } });
    ok('H11', crown(phone({})) < ph.top - 12, 'CONTROL: on a phone a boss shows his head without the rule: ' + crown(phone({})).toFixed(1));
    ok('H11', crown(sees) > crown(phone({})) + 10 && foot(hero, sees) <= 170 - ph.bottom + 0.5, 'on a phone a boss fights with his head ' + (ph.top - crown(sees)).toFixed(1) + ' art px behind the hunt bar, the hero ' + (foot(hero, sees) - 170 + ph.bottom).toFixed(1) + ' under the action bar');
    ok('H11', across({ x: 41 }, phone({})) > 185, 'CONTROL: on a phone the boss stands beside the hunt bar without the rule');
    ok('H11', across({ x: 41 }, sees) <= 185 - 0.8 * T && across({ x: 41 }, sees) >= 118 + 0.8 * T && across(hero, sees) >= 1.5 * T, 'on a phone a boss\'s head stands behind the hunt bar or his own: ' + across({ x: 41 }, sees).toFixed(1));
    /* one at each end: both clear where there is room, else covered alike */
    const back = { x: 30, y: 42.5 }, both = see([ahead, back], near), front2 = { x: 36, y: 34 }, back2 = { x: 36, y: 45 }, tight = see([front2, back2], near);
    ok('H11', name(ahead, both) >= plate.top - 0.5 && foot(back, both) <= vh - bars.bottom + 0.5, 'with a member at each end and room for both, one is covered');
    ok('H11', Math.abs((plate.top - name(front2, tight)) - (foot(back2, tight) - (vh - bars.bottom))) <= 1, 'with no room for both ends, one is covered more than the other');
    const edge = { ...map, h: 40 }, top = see([{ x: 36, y: 0 }], [{ x: 40, y: 3 }], { hero: { x: 40, y: 5 }, map: edge });
    ok('H11', top.y >= -bars.top - 0.5 || top.y >= was.y, 'the view goes past the map\'s top edge: ' + top.y);
    /* a step across a cover's edge glides: never more than the cover's own height a tile */
    let most = 0; for (let x = 30, y0 = null; x < 50; x += 0.05) { const y = see([{ x, y: 35 }], near).y; if (y0 !== null) most = Math.max(most, Math.abs(y - y0)); y0 = y; }
    ok('H11', most <= 0.05 * plate.top * 2, 'a step across a bar\'s edge jumps the view ' + most.toFixed(1) + ' art px');
  }

  // H7 — one engine.
  {
    const engine = /\b(simulate[A-Z]\w*|rollAttack|rollCrit|resolveKill|resolveDeath|createRng|HearthriseCore)\b/;
    for (const [k, s] of Object.entries(M.sources)) {
      const code = s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      ok('H7', !engine.test(code), k + ' names an engine entry point (' + (code.match(engine) || [''])[0] + '): the world draws the engine\'s tick, it never runs one');
    }
  }

  return fails;
}

/* What --selftest copies: the import closure of ENTRIES and of every file a mutant plants in (layering's importsOf, so
   a new import, e.g. choreo.js -> src/render/format.js, rides along), plus the atlas manifests load() reads by path. */
function copyList() {
  const seen = new Set();
  const walk = (rel) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    for (const dep of importsOf(rel, readFileSync(join(ROOT, rel), 'utf8'))) walk(dep);
  };
  for (const rel of [...ENTRIES, ...MUTANTS.map((m) => m[2])]) walk(rel);
  return [...seen, 'assets/world'];
}
const MUTANTS = [
  ['H2', 'floats drawn while knocked out', 'src/world/choreo.js', [['floats: down ? [] : floats.map(', 'floats: floats.map('], ['const quiet = down || b.downAfter;', 'const quiet = false;']]],
  ['H3', 'a swap kills the shown foe', 'src/world/choreo.js', [['else if (foe.id !== f.foe) { breakOff(t);', 'else if (foe.id !== f.foe) { kill({ tickMs: 0, next: null }, t);']]],
  ['H3', 'kills read off the G.stats residue', 'src/world/beat.js', [['kills: n(g.combatKillsThisFoe),', 'kills: n(g.stats && g.stats.kills),']]],
  ['H4', 'the bag names its item', 'src/world/hunt-scene.js', [["units.push({ id: 'loot_bag',", "units.push({ plate: { text: o.itemOf ? o.itemOf() : '', kind: 'ambient' }, id: 'loot_bag',"]]],
  ['H9', 'the bag lands on the corpse', 'src/world/choreo.js', [['const spot = bagSpot(at);', 'const spot = at;']]],
  ['H6', 'the hunt camera unbounded again: half the cellar view past the map', 'src/world/core/camera.js', [['    const s = Math.min(art[1] - u, Math.max(al, hold(t - u / 2))) - a;', '    return hold(t - u / 2) - a; const s = 0;']]],
  ['H6', 'a small hunt map no longer centred', 'src/world/core/camera.js', [['    if (as <= u) return al + (as - u) / 2 - a;', '    if (as <= u) return hold(t - u / 2) - a;']]],
  ['H10', 'the healer stands behind the medallion again', 'src/world/core/camera.js', [['if (hunt && o.party) own =', 'if (false) own =']]],
  ['H10', 'the lift takes the hero under the hunt bar', 'src/world/core/camera.js', [['Math.min(want, name(hero) - inset.top, name(mid) - inset.top)', 'want']]],
  ['H10', 'the medallion covers the whole width', 'src/world/core/camera.js', [['Math.max(0, q.left - x, x - q.right) / T', '0']]],
  ['H10', 'the healer\'s body stays behind the medallion where the lift runs out', 'src/world/core/camera.js', [['const aside = hunt && o.party ?', 'const aside = false ?']]],
  ['H10', 'the view swings from side to side of the medallion', 'src/world/core/camera.js', [['(side === was ? SIDE_KEEP_TILES : 0)', '0']]],
  ['H10', 'the step aside hides a monster at the edge', 'src/world/core/camera.js', [['foes.map((x) => [x, 0.5])', '[]']]],
  ['H11', 'a member ahead stands behind the hunt bar again', 'src/world/core/camera.js', [['up = plate || target ?', 'up = false ?']]],
  ['H11', 'a boss stands with his head behind his own frame', 'src/world/core/camera.js', [['crown > -both ? -crown : both', 'both']]],
  ['H11', 'the map\'s edge stops the view short of a boss\'s crown', 'src/world/core/camera.js', [['bosses.length && target ? Math.max(inset.top, target.top) : inset.top', 'inset.top']]],
  ['H11', 'a phone\'s boss fights with his head behind the hunt bar', 'src/world/core/camera.js', [['(medal || !bosses.length ? HUNT_KEEP_TILES : 0.5)', 'HUNT_KEEP_TILES']]],
  ['H11', 'a phone\'s view never steps aside for a boss\'s head', 'src/world/core/camera.js', [['return dx > 0 && at(boss) < plate.right', 'return false && at(boss) < plate.right']]],
  ['H11', 'the view up hides the viewed hero behind the medallion', 'src/world/core/camera.js', [['Math.max(want, low(hero), -ring,', 'Math.max(want,']]],
  ['H11', 'the view up puts a monster behind the medallion', 'src/world/core/camera.js', [['...foes.map(low).filter((v) => v < T).map((v) => Math.min(0, v)), ', '']]],
  ['H11', 'a mage across a boss stays behind the target\'s frame', 'src/world/core/camera.js', [['gain: hang ? part(behind) - part(behind - hang) : 0', 'gain: 0']]],
  ['H11', 'the back hero wins over the front one', 'src/world/core/camera.js', [['down > -up ? (down - up) / 2 :', 'down > 0 ? down :']]],
  ['H7', 'the scene rolls its own swing', 'src/world/hunt-scene.js', [['    beat(b) { ch.beat(b, b.at); },', '    beat(b) { ch.beat(b, b.at); },\n    roll(r) { return rollAttack(r, 1, 2); },']]],
];

function copyTree() {
  const dir = mkdtempSync(join(tmpdir(), 'world-hunt-'));
  for (const p of copyList()) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    cpSync(join(ROOT, p), join(dir, p), { recursive: true, filter: (s) => !s.endsWith('.png') });
  }
  return dir;
}
function plantIn(dir, rel, edits) {
  const f = join(dir, rel);
  let s = readFileSync(f, 'utf8');
  const eol = s.includes('\r\n') ? '\r\n' : '\n';
  for (const [from, to] of edits) {
    const a = from.replace(/\n/g, eol);
    if (!s.includes(a)) throw new Error('mutant anchor not found in ' + rel + ': ' + from.slice(0, 60));
    s = s.replace(a, to.replace(/\n/g, eol));
  }
  writeFileSync(f, s);
}

async function selftest() {
  let bad = 0;
  const clean = copyTree();
  try {
    const f = check(await load(clean));
    if (f.length) { console.log('  ✗ clean control is RED: ' + f.map((x) => x.id + ' ' + x.msg).join(' | ')); bad++; }
    else console.log('  ✓ clean control — an unmutated copy is green');
  } finally { rmSync(clean, { recursive: true, force: true }); }
  for (const [id, why, rel, edits] of MUTANTS) {
    const dir = copyTree();
    try {
      plantIn(dir, rel, edits);
      const f = check(await load(dir));
      if (f.some((x) => x.id === id)) console.log('  ✓ ' + id + ' caught: ' + why);
      else { console.log('  ✗ ' + id + ' MISSED: ' + why + (f.length ? ' (other reds: ' + f.map((x) => x.id).join(',') + ')' : '')); bad++; }
    } catch (e) {
      console.log('  ✗ ' + id + ' could not be planted: ' + e.message); bad++;
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  if (bad) { console.log('world-hunt --selftest FAILED'); process.exit(1); }
  console.log('world-hunt --selftest PASSED — clean control green, ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught by their own family.');
}

if (process.argv.includes('--selftest')) await selftest();
else {
  const fails = check(await load(ROOT));
  for (const f of fails) console.log('  ✗ ' + f.id + '  ' + f.msg);
  if (fails.length) { console.log('world-hunt: ' + fails.length + ' failure(s)'); process.exit(1); }
  console.log('world-hunt: green — knockout, foe swap, no item names, room camera, one engine, bags beside the body');
}
