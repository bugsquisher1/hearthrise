#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/wolf-pup.mjs — THE WOLF PUP OF THE DAILY REWARD: WHOSE IT IS, HOW BIG, AND HOW IT WALKS (Tyler 2026-12-29, "Feed the Hearth, then the wolf pup").
//
//   WP-1  three sizes, at the rewards the server counts them by (3595-wolf-pup.sql, whose own §5 plays the claims), each drawn standing and walking in all eight
//         facings, in a set no first open fetches
//   WP-2  its place: beside its hero, never before or behind; behind the way a hero walks left or right; never in a wall, on a hero or on another pup
//   WP-3  it keeps up: a hero that walks and turns has it within three tiles all the way and beside it at the end; a new map or a far hero has it there at once;
//         nothing is drawn, and nothing asked for, with no pup in view, nor before its art is in
//   WP-4  the server says whose: the section on the one hero it names, a town walker's look, a party hero behind yours; a size this build has no art for is none
// Exit: 0 green · 1 a rule failed.
// ci-step: client-guards | The wolf pup - whose it is, how big, and how it walks
// ci-run: node tests/wolf-pup.mjs
// ci-run: node tools/mutant-gate.mjs node tests/wolf-pup.mjs --mutate
// ci-run: node tools/world-art/pup-art.mjs --check
// mutant-anchors: src/data/pup.js src/data/world/atlas-sets.js src/world/pups.js src/world/town-scene.js src/world/party-follow.js src/session/town-presence.js src/session/hero-look.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const read = (f) => readFileSync(join(ROOT, f), 'utf8');
const ID = '000000c0-0000-4000-a000-00000000b0b1';

async function pure(base = ROOT) {
  const fails = [], load = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (id, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(id + ' reads ' + JSON.stringify(got) + ', not ' + JSON.stringify(want)); };
  const [P, S, W, T, F, V, H, { openManifest }] = await Promise.all(['src/data/pup.js', 'src/data/world/atlas-sets.js', 'src/world/pups.js', 'src/world/town-scene.js', 'src/world/party-follow.js',
    'src/session/town-presence.js', 'src/session/hero-look.js', 'src/data/world/art-budget.js'].map(load));

  /* WP-1 */
  const said = /case when v_n >= (\d+) then 3 when v_n >= (\d+) then 2 else 1 end/.exec(read('supabase/migrations/3595-wolf-pup.sql'));
  is('WP-1 the steps', P.PUP.map((p) => p.from), said ? [1, +said[2], +said[1]] : 'the server\'s, which this test no longer finds');
  const art = openManifest(JSON.parse(read('assets/world/atlas-pup.json'))).sprites;
  is('WP-1 the set', [P.PUP.map((p) => p.sprite), S.PUP_SETS.pup], [Object.keys(art).sort(), Object.keys(art).sort()]);
  if (S.FIRST_OPEN_SETS.includes('pup') || !S.ATLAS_SETS.includes('pup')) fails.push('WP-1 its art is fetched by everyone, or is no set');
  for (const p of P.PUP) for (const clip of ['idle', 'walk']) for (const d of ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw']) if (!art[p.sprite] || !((art[p.sprite].anims[clip] || { dirs: {} }).dirs[d] || []).length) fails.push('WP-1 ' + p.sprite + ' has no ' + clip + ' facing ' + d);

  /* WP-2 */
  const mapOf = (walls = []) => { const mask = new Uint8Array(900); for (const [x, y] of walls) mask[y * 30 + x] = 1; return { id: 'm' + walls.length, kind: 'town', T: 32, w: 30, h: 30, start: [5, 5], mask }; };
  const at = (walls, side, taken = []) => W.besideHero(mapOf(walls), [10, 10], side, new Set(taken));
  is('WP-2 its side', [at([], 1), at([], -1)], [[11, 10], [9, 10]]);
  is('WP-2 a wall there', at([[11, 10]], 1), [9, 10]);
  is('WP-2 a hero there', at([], -1, ['9,10']), [11, 10]);
  is('WP-2 both sides taken', at([], 1, ['9,10', '11,10']), [11, 11]);
  is('WP-2 no room', at([[9, 9], [9, 10], [9, 11], [11, 9], [11, 10], [11, 11]], 1), null);

  /* WP-3 */
  const asked = [], pups = (ready = true) => W.createPups({ landed: (set) => { asked.push(set); return ready; } });
  const hero = (x, y, dir = 's', pup = 1) => ({ id: 'outfit_knight', x, y, dir, pup }), open = mapOf(), draw = (k, h, now, units = [], map = open) => k.frame(map, h, units, art, now);
  let k = pups();
  is('WP-3 no pup in view', [draw(k, hero(5, 5, 's', null), 0), asked.length], [[], 0]);
  is('WP-3 before its art', [draw(pups(false), hero(5, 5), 0), asked.splice(0)], [[], ['pup']]);
  const first = draw(k, hero(5, 5), 0)[0];
  is('WP-3 it stands', first && [first.id, first.x, first.y, first.anim, first.dir, first.diag], ['pup_1', 6, 5, 'idle', 's', 'sw']);
  let now = 0, x = 5, y = 5, far = 0, walked = 0;
  for (const [dx, dy, dir] of [[1, 0, 'e'], [0, 1, 's'], [-1, 0, 'w'], [0, -1, 'n']]) {
    let u;
    for (let i = 0; i < 80; i++) { now += 25; x += dx * 0.08; y += dy * 0.08; u = draw(k, hero(x, y, dir), now)[0]; far = Math.max(far, Math.hypot(u.x - x, u.y - y)); if (u.anim === 'walk') walked++; }
    if (dx && Math.sign(u.x - x) !== -dx) fails.push('WP-3 walking ' + dir + ' it runs ahead of its hero');
  }
  if (far > 3) fails.push('WP-3 it falls ' + far.toFixed(1) + ' tiles behind');
  if (walked < 200) fails.push('WP-3 it slides: ' + walked + ' of 320 frames walk');
  for (let i = 0; i < 60; i++) now += 25, draw(k, hero(5, 5, 'n'), now);
  const end = draw(k, hero(5, 5, 'n'), now)[0];
  is('WP-3 at the end', [Math.abs(end.x - 5), end.y, end.anim], [1, 5, 'idle']);
  const jumped = draw(k, hero(25, 25), now + 25)[0];
  is('WP-3 a hero far off', [jumped.x, jumped.y], [26, 25]);
  const moved = draw(k, hero(22, 25), now + 50, [], mapOf([[29, 29]]))[0];
  is('WP-3 a new map', [moved.x, moved.y], [23, 25]);
  k = pups();
  const peer = { id: 'outfit_knight', x: 7, y: 5, dir: 's', pup: 3, ref: { player: { id: ID, slot: 2 } } }, two = draw(k, hero(5, 5), 0, [peer]);
  is('WP-3 two heroes\' pups', [two.map((u) => u.id), new Set(two.map((u) => u.x + ',' + u.y)).size, two.some((u) => u.x === 7 && u.y === 5)], [['pup_1', 'pup_3'], 2, false]);
  is('WP-3 its hero leaves', draw(k, hero(5, 5), 25, []).length, 1);

  /* WP-4 */
  const cs = (slot, pup) => ({ slot, read: (key) => (key === 'pup' ? pup : null) });
  is('WP-4 the hero it follows', [H.heroPup(cs(2, { slot: 2, stage: 2 })), H.heroPup(cs(0, { slot: 2, stage: 2 })), H.pupOf(cs(0, { slot: 2, stage: 2 }))], [2, null, { slot: 2, stage: 2 }]);
  is('WP-4 none', [H.pupOf(cs(0, null)), H.pupOf(cs(0, { slot: 0, stage: 9 })), H.pupOf(null)], [null, null, null]);
  const walker = (pup) => V.walkerOf({ id: ID, slot: 1, name: 'Peer', x: 5, y: 5, gx: 5, gy: 5, dir: 's', pup });
  is('WP-4 a walker', [walker(2).pup, walker(undefined).pup, walker('2').pup, walker(9).pup], [2, null, null, null]);
  is('WP-4 a walker as drawn', T.createTownCast(open, { sprites: art }).frame([walker(2)], 0).map((u) => u.pup), [2]);
  is('WP-4 a party hero', F.createPartyFollow().frame(open, hero(5, 5), [{ key: ID + ':1', id: 'outfit_knight', pup: 3 }], art, 0).map((u) => u.pup), [3]);
  return fails;
}

const PUPS = 'src/world/pups.js';
const MUTANTS = [
  ['WP-1 it grows a reward sooner than the server says', 'src/data/pup.js', 'from: 14', 'from: 13'],
  ['WP-1 everyone fetches its art', 'src/data/world/atlas-sets.js', ' && !Object.hasOwn(PUP_SETS, s)', ''],
  ['WP-2 it stands before its hero', PUPS, '[[1, 0], [-1, 0], [1, 1]', '[[0, 1], [-1, 0], [1, 1]'],
  ['WP-2 it stands on a hero', PUPS, ' && !taken.has(to.join())', ''],
  ['WP-2 it stands in a wall', PUPS, 'canStep(map.mask, map.w, map.h, x, y, dx * side, dy) && ', ''],
  ['WP-3 it runs ahead', PUPS, "u.dir === 'e' ? -1 : u.dir === 'w' ? 1", "u.dir === 'e' ? 1 : u.dir === 'w' ? -1"],
  ['WP-3 it stays behind', PUPS, 'f.steer.walkTo(to, now, false);', ''],
  ['WP-3 it walks across the town to a far hero', PUPS, 'JUMP_TILES = 6', 'JUMP_TILES = 600'],
  ['WP-3 it is drawn before its art', PUPS, "if (!o.landed('pup')) return [];", "o.landed('pup');"],
  ['WP-3 its art is asked for with none in view', PUPS, 'if (!owners.length) {', "if (o.landed('pup') && !owners.length) {"],
  ['WP-3 it keeps its place on another map', PUPS, 'feet.clear(); onMap = map;', 'onMap = map;'],
  ['WP-4 every hero has it', 'src/session/hero-look.js', 'p && p.slot === cs.slot ?', 'p ?'],
  ['WP-4 another player\'s is never seen', 'src/session/town-presence.js', 'pup: pupKeyOf(w.pup),', 'pup: null,'],
  ['WP-4 the town drops it', 'src/world/town-scene.js', ' pup: p.w.pup,', ''],
  ['WP-4 the party drops it', 'src/world/party-follow.js', ' pup: b.pup || null,', ''],
];
runPureGuard({ guard: 'tests/wolf-pup.mjs', green: 'three sizes as the server counts them, beside the one hero it names, at a walk', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }).then((c) => process.exit(c));
