#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/weapon-glow-draw.mjs — A HERO'S WEAPON GLOW IS DRAWN FROM THE SERVER'S WORD, AND ITS CODE LOADS ONLY THEN (lane/gl3-glow-client;
//   12-targets 9.5a, 11-build-audit GL-3).
//
//   node tests/weapon-glow-draw.mjs
//
// ci-step: client-guards | Weapon glow - drawn from the projection (hero, walker, seat), its code loaded only on a glowing hero (GL-3)
// ci-run: node tests/weapon-glow-draw.mjs
//
// On the real modules (src/session/hero-look.js heroGlow, src/world/walk-scene.js, town-scene.js, src/hunt-view/scene.js, core/compose.js,
// src/world/weapon-glow-door.js), no database:
//   GD-HERO   the hero you play: a `weapon_glow` section that shows a tier reaches compose's frame list as that tier's glow; with none shown
//             (or no section) nothing in the list glows
//   GD-OTHERS a town walker's glow and a party seat's glow reach their units; a seat with none, a monster and a corpse draw none
//   GD-DOOR   the glow's code is asked for only when a glowing unit is drawn, once; until it lands nothing rings; landed, the ring is the
//             frame's tier; a failed fetch is asked again only after its wait; the dev flag is local-only
// Exit: 0 green · 1 red.
// ════════════════════════════════════════════════════════════════════════
import { heroGlow } from '../src/session/hero-look.js';
import { walkerOf } from '../src/session/town-presence.js';
import { createWalkScene } from '../src/world/walk-scene.js';
import { createTownCast } from '../src/world/town-scene.js';
import { createHuntScene } from '../src/hunt-view/scene.js';
import { composeFrame } from '../src/world/core/compose.js';
import { createBook } from '../src/world/core/book.js';
import { createGlowDoor, devGlowOf } from '../src/world/weapon-glow-door.js';

const bad = [];
const csWith = (section) => ({ read: (k) => (k === 'weapon_glow' ? section : undefined) });
const map = { id: 'm', kind: 'town', T: 32, w: 8, h: 8, ground: new Array(64).fill('flagstone'), start: [1, 1], mask: new Uint8Array(64), walkable: () => true, objects: [], buildings: [], lights: [] };
const sprites = { outfit_knight: { anims: { idle: { fps: 5, loop: true, dirs: { s: [[0, 0]] } }, walk: { fps: 8, loop: true, dirs: { s: [[0, 0]] } } } } };
const KN = { class: 'unit', layer: 'unit', frame: [4, 4], anchor: [2, 3], footprint: [1, 1], hover: 0, height: 4, shadow: null, anims: { idle: { fps: 5, loop: true, dirs: { s: [[0, 0]] } } } };
const bk = createBook({ hunt: { size: [64, 64], sprites: { outfit_knight: KN }, terrain: {} } });
const fm = { id: 'm', kind: 'town', T: 32, w: 8, h: 8, ground: new Array(64).fill('flagstone'), groundTerrain: null, objects: [], buildings: [], lights: [], rockBlocks: null, faces: {}, light: 'day', outdoor: true, focus: null };
const compose = (state) => composeFrame(fm, bk, state, { ox: 0, oy: 0, w: 256, h: 256 }, { materials: {}, sprites: bk.sprites, openClasses: [], lights: {} }, 32)
  .sprites.filter((d) => d.kind === 'unit');
const glows = (list) => list.map((d) => (d.glow ? d.glow.tier : null));

/* GD-HERO: the hero you play, from its own section, through the walk scene and compose */
function heroFrame(cs, phase) {
  const walk = createWalkScene(map, { at: [1, 1], sprites, openClasses: [], maps: {}, heroSprite: () => 'outfit_knight', heroGlow: () => heroGlow(cs) });
  const f = walk.frame({ kind: 'town', walkers: [] }, 1000);
  return compose({ hero: f.hero, units: [], t: 0, glowPhase: phase });
}
{
  const shown = heroFrame(csWith({ owned: ['ember'], shown: 'ember', count: 2, level: 1, available: true, why: null, next: null }), 1);
  if (JSON.stringify(glows(shown)) !== '["ember"]' || shown[0].glow.phase !== 1) bad.push('GD-HERO a hero showing ember composes ' + JSON.stringify(shown.map((d) => d.glow)));
  for (const [what, cs] of [['none shown', csWith({ owned: ['ember'], shown: null })], ['no section', csWith(undefined)], ['a forged word', csWith({ owned: [], shown: 'Ember!' })]]) {
    const l = heroFrame(cs, 0);
    if (glows(l).some(Boolean)) bad.push('GD-HERO a hero with ' + what + ' glows: ' + JSON.stringify(glows(l)));
  }
}

/* GD-OTHERS: a walker's look and a party's seats */
{
  const walker = walkerOf({ id: '00000000-0000-4000-a000-000000000001', slot: 0, name: 'Marlow', x: 2, y: 2, gx: 2, gy: 2, dir: 's', glow: 'steel' });
  const plain = walkerOf({ id: '00000000-0000-4000-a000-000000000002', slot: 0, name: 'Tamsel', x: 3, y: 3, gx: 3, gy: 3, dir: 's', glow: null });
  if (!walker || walker.glow !== 'steel' || !plain || plain.glow !== null) bad.push('GD-OTHERS the walkers read ' + JSON.stringify([walker && walker.glow, plain && plain.glow]));
  let units = [];
  try { units = createTownCast(map, { sprites }).frame([walker, plain], 1000); } catch (e) { bad.push('GD-OTHERS the town cast threw: ' + String(e.message).slice(0, 160)); }
  const town = compose({ hero: null, units, t: 0 });
  if (JSON.stringify(glows(town).sort()) !== JSON.stringify([null, 'steel'])) bad.push('GD-OTHERS the town composes ' + JSON.stringify(glows(town)));

  const book = { sprite: () => ({ anims: { walk: { fps: 8, loop: true, dirs: { s: [[0, 0]] } }, idle: { fps: 5, loop: true, dirs: { s: [[0, 0]] } } } }), frames: () => 1, facing: (i, a, d) => d };
  const tl = { units: () => [1, 2, 3, 4], positionAt: (u) => ({ x: u, y: 1, moving: false, d: 0, hx: 0, hy: 1 }), hpAt: () => null, delayMs: () => 0, serverNowAt: () => null, forget: () => false };
  const heroes = new Map([[1, { seat: 0, role: 'tank', name: 'Me' }], [2, { seat: 1, role: 'ranger', name: 'Tamsel' }], [3, { seat: 2, role: 'mage', name: 'NoGlow' }]]);
  const people = new Map([[0, { id: 'a', slot: 0, dye: null, glow: 'ember' }], [1, { id: 'b', slot: 0, dye: null, glow: 'steel' }], [2, { id: 'c', slot: 0, dye: null, glow: null }]]);
  const read = () => ({ units: new Map([[4, { kind: 'wolf' }]]), heroes, people, viewed: 1, viewedShield: 0, poseAtMs: null, entrance: null, huntName: null, huntFromMs: null,
    self: heroes.get(1), look: 'outfit_knight', dye: null, glow: 'ember', level: 1, shown: () => false });
  let f = null;
  try { f = createHuntScene({ timeline: tl, book, read }).frame(1000); } catch (e) { bad.push('GD-OTHERS the hunt scene threw: ' + String(e.message).slice(0, 160)); }
  if (f) {
    const of = (u) => { const d = f.units.find((x) => x.unit === u) || (f.hero && f.hero.unit === u ? f.hero : null); return d ? d.glow || null : 'missing'; };
    if (of(1) !== 'ember') bad.push('GD-OTHERS the viewed hero in a hunt reads ' + JSON.stringify(of(1)));
    if (of(2) !== 'steel') bad.push('GD-OTHERS a party member reads ' + JSON.stringify(of(2)));
    if (of(3) !== null) bad.push('GD-OTHERS a member with none reads ' + JSON.stringify(of(3)));
    if (of(4) !== null && of(4) !== 'missing') bad.push('GD-OTHERS a monster reads ' + JSON.stringify(of(4)));
  }
}

/* GD-DOOR: the glow's code comes only with a glowing unit */
{
  let loads = 0, fail = true, clock = 0, calls = [];
  const body = { GLOW_PULSE_MS: 400, createWeaponGlow: () => ({ ready: () => true, ring: (id, row, img, sx, sy, w, h, g) => { calls.push(g.tier); return { tier: g.tier }; } }) };
  const door = createGlowDoor({ doc: {}, now: () => clock, load: () => { loads++; return fail ? Promise.reject(new Error('offline')) : Promise.resolve(body); } });
  if (loads !== 0 || door.phase(1000) !== 0) bad.push('GD-DOOR the door asked for the glow before any hero glowed');
  /* the backend's own calls, for each unit of a frame that glows (canvas-backend.js) */
  const draw = (list) => list.filter((d) => d.glow).map((d) => door.ring(d.id, null, null, 0, 0, 4, 4, d.glow));
  draw(compose({ hero: { id: 'outfit_knight', x: 2, y: 2 }, units: [], t: 0 }));
  if (loads !== 0) bad.push('GD-DOOR a frame with no glowing hero loaded the glow');
  const lit = compose({ hero: { id: 'outfit_knight', x: 2, y: 2, glow: 'ember' }, units: [], t: 0 });
  if (draw(lit).some(Boolean) || loads !== 1) bad.push('GD-DOOR a glowing hero drew before the glow loaded, or asked ' + loads + ' times');
  await new Promise((r) => setTimeout(r, 0));
  draw(lit); door.ready('outfit_knight');
  if (loads !== 1) bad.push('GD-DOOR a failed fetch was asked again at once (' + loads + ')');
  clock = 60000; fail = false;
  draw(lit);
  await new Promise((r) => setTimeout(r, 0));
  const rings = draw(lit);
  if (loads !== 2 || !door.loaded() || rings.length !== 1 || !rings[0] || rings[0].tier !== 'ember') bad.push('GD-DOOR after the wait the glow drew ' + JSON.stringify(rings) + ' in ' + loads + ' loads');
  if (door.phase(400) !== 1 || door.phase(800) !== 0) bad.push('GD-DOOR the pulse reads ' + door.phase(400) + ', ' + door.phase(800));
  draw(lit);
  if (loads !== 2) bad.push('GD-DOOR the loaded glow was asked for again');
}
if (devGlowOf('?glow=ember', 'hearthrise.example') !== null || devGlowOf('?glow=ember', 'localhost') !== 'ember') bad.push('GD-DOOR the dev flag is not local-only');

if (bad.length) { console.error('weapon-glow-draw RED\n  ' + bad.join('\n  ')); process.exit(1); }
console.log('weapon-glow-draw green: the hero, a walker and a seat draw the server\'s tier; none draws nothing; the code loads on the first glow');
