// d6-import-list.mjs: the one list the importer follows for the batch 5/6 clip facings (pass only where every frame holds its facing
// and nothing new appears, read at x2). Writes d6-import-list.json.
import { readdirSync, existsSync, writeFileSync } from 'node:fs';
const ABBR = { south: 's', east: 'e', north: 'n', west: 'w', 'south-east': 'se', 'south-west': 'sw', 'north-east': 'ne', 'north-west': 'nw' };
const W = '../../../art/world/'; const setOf = (id) => readdirSync(W).find((d) => existsSync(W + d + '/' + id + '.json')) || null;
const SRC = 'art/world-src/gen-2026-12-05/';
const rows = []; const add = (id, clip, facing, src, pass, why) => rows.push({ set: setOf(id), id, clip, facing: ABBR[facing] || facing, source: SRC + src, verdict: pass ? 'pass' : 'reject', reason: why });
// 1. the 85 hit facings of the first six grounds (d5-hits), read at x2 in d6-hits-x2-p1..p6
const REJ = {
  'gray_wolf/south-east': 'the head swings round on frames 3-5', 'gray_whelp/north-west': 'the head turns the other way on frames 2-5', 'gray_whelp/south-east': 'turns toward the viewer on frames 3-5', 'gray_whelp/south-west': 'the head looks back and forth',
  'dire_gray/south-east': 'dark specks over the back on frames 3-5', 'granary_rat/north-east': 'the body rotates on frames 3-6', 'granary_rat/north-west': 'the body rotates',
  'orchard_boar/north-east': 'the body turns on frames 3-5', 'orchard_boar/north-west': 'the body turns', 'orchard_boar/south-west': 'turns on frames 4-5',
  'barn_spider/north-east': 'a stinger rises out of the abdomen on frame 4', 'turncoat/north-west': 'turns side-on and the sword goes', 'turncoat/south-east': 'the sword arm lifts (the weapon hand must hold)',
  'glade_poacher/south-west': 'turns on frames 4-5', 'brook_bear/south-west': 'the head turns toward the viewer', 'rook_poacher/south-east': 'an arrow appears and moves on frames 2-4',
  'drain_rat/north-east': 'the body rotates on frames 3-5', 'drain_rat/north-west': 'the body rotates', 'goblin_scavenger/south-east': 'turns to face the viewer on frames 4-5',
  'goblin_skulker/north-east': 'the dagger hand swings and flashes', 'goblin_skulker/north-west': 'the dagger hand swings', 'goblin_skulker/south-east': 'the dagger hand swings', 'goblin_skulker/south-west': 'the dagger hand swings' };
for (const id of readdirSync('d5-hits')) { if (id === 'note.json' || !existsSync('d5-hits/' + id) || id.endsWith('.json')) continue;
  for (const f of readdirSync('d5-hits/' + id)) { const k = id + '/' + f; add(id, 'hit', f, 'd5-hits/' + k, !REJ[k], REJ[k] || 'flinch holds its facing, feet and hands hold, nothing new (x2)'); } }
// 2. Pyre/Slake hit gaps (d5-hits2)
const R2 = { 'charred_pikeman/south-east': 'turns to face the viewer', 'stoker/south': 'the face lights orange on frames 5-6' };
for (const id of ['greened_pikeman', 'charred_pikeman', 'stoker']) for (const f of readdirSync('d5-hits2/' + id)) { const k = id + '/' + f; add(id, 'hit', f, 'd5-hits2/' + k, !R2[k], R2[k] || 'holds (x2)'); }
// 3. March, Muster and Slake diagonal deaths (d5-s2), all four diagonals read
const S2 = { banded_pikeman: ['banded_pikeman', 'barrow_pikeman'], bannerman: ['bannerman'], fordsunk: ['fordsunk'], wight: ['wight', 'cairn_wight'], barrow_knight: ['barrow_knight', 'provost'], captain_hask: ['captain_hask'], mudlark: ['mudlark'] };
for (const [src, ids] of Object.entries(S2)) for (const f of ['south-east', 'south-west', 'north-east', 'north-west']) for (const id of ids) {
  const bad = src === 'barrow_knight' && f === 'north-east' ? 'the shield changes arm on frames 2-4' : null;
  add(id, 'death', f, `d5-s2/${src}-death/${f}`, !bad, bad || 'falls and lies flat on its own dead pose' + (ids.length > 1 ? ' (one object serves both sprites: recolour on import)' : '')); }
// 4. scripted swings and flinches (0 gens, nothing redrawn)
const SCR = [['sweeps_coat', 'north', 'd5-attacks/sweeps_coat/north/script'], ['flamebearer', 'north', 'd5-attacks/flamebearer/north/script'], ['emberkeeper', 'north', 'd5-attacks/emberkeeper/north/script']];
for (const [id, f, s] of SCR) add('outfit_' + id, 'attack', f, s, true, 'scripted: still + strike pose, already imported per the batch 5 read');
for (const [id, f] of [['coal_runner', 'north-west'], ['coal_runner', 'south-east'], ['drover', 'south-east'], ['the_landlord', 'north-west'], ['the_landlord', 'south-east']]) add(id, 'attack', f, `d6-attacks/${id}/${f}/script`, true, 'scripted: still + edited strike pose');
add('stable_troll', 'attack', 'south-east', 'd6-attacks/poses/stable_troll-south-east', false, 'the strike pose barely moves the club: no swing to lay');
const H = { slate_thrower: ['south', 'east'], stable_troll: ['south'], the_landlord: ['east'], troll_brewer: ['south'], coal_runner: ['south', 'east'], dead_teamster: ['south'], drover: ['south'], charred_pikeman: ['south-east'], stoker: ['south'], rat: ['north'], kobold_tosher: ['north-west'] };
for (const [id, fs] of Object.entries(H)) for (const f of fs) add(id, 'hit', f, `d6-hits/${id}/${f}/script`, true, 'scripted flinch: the still moved 1 px back on frames 1-2');
// 5. still-route clips from sheet stills (d5-sx), read facings only
const SX = { pass: [['slate_thrower', 'attack', ['south-east', 'north-west']], ['stable_troll', 'attack', ['north-west']], ['troll_brewer', 'attack', ['south-east', 'north-west']], ['troll_picker', 'attack', ['south-east', 'north-west']], ['dead_teamster', 'attack', ['south-east', 'north-west']], ['drover', 'attack', ['north-west']], ['yoke_ox', 'attack', ['south-east', 'north-west']],
  ['stable_troll', 'hit', ['east']], ['the_landlord', 'hit', ['south']], ['troll_brewer', 'hit', ['east']], ['troll_picker', 'hit', ['south', 'east']], ['dead_teamster', 'hit', ['east']], ['drover', 'hit', ['east']], ['yoke_ox', 'hit', ['south', 'east']],
  ['rat', 'hit', ['south-west']], ['culvert_bat', 'hit', ['south-east', 'north-west']], ['cistern_spider', 'hit', ['south-east', 'north-east']], ['kobold_tosher', 'hit', ['south-east']], ['rat_king', 'hit', ['south-east', 'north-west']]] };
for (const [id, clip, fs] of SX.pass) for (const f of fs) add(id, clip, f, `d5-sx/${id}/${clip}/${f}`, true, 'still route, holds (x2)');
for (const id of ['slate_thrower', 'stable_troll', 'the_landlord', 'troll_brewer', 'troll_picker', 'coal_runner', 'dead_teamster', 'drover', 'yoke_ox']) add(id, 'death', 'south-east', `d5-sx/${id}/death/south-east`, true, 'falls to its dead pose (x2); SW NE NW not read: hold them');
writeFileSync('d6-import-list.json', JSON.stringify({ about: 'batch 6 B: the clip facings for the importer. pass = every frame holds its facing and nothing new appears (read at x2); a death may turn as it falls. Unlisted facings were not read: do not import them.', count: rows.length, pass: rows.filter((r) => r.verdict === 'pass').length, rows }, null, 1));
console.log(rows.length, 'rows', rows.filter((r) => r.verdict === 'pass').length, 'pass', rows.filter((r) => !r.set).map((r) => r.id).join(' '));
