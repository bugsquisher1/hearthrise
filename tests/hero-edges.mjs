#!/usr/bin/env node
// ci-step: client-guards-5 | Hero outlines - every hero wears its own colors, the hovered one gold or gray, and no monster wears any
// ci-run: node tests/hero-edges.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hero-edges.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/hero-edges.mjs — WHO WEARS WHICH EDGE (owner 2026-12-25: Tyler's pick for each kind of character, and a setting for stronger ones).
//   HE-1  a hunt: your hero 'self', the party 'party', a monster none, and a dark spot under each hero's feet
//   HE-2  a town: strangers wear the faint one, your own party the party's
//   HE-3  the hero under the pointer or last pressed wears the gold or gray one, and gives it back
//   HE-4  Stronger Hero Outlines reaches every edge, is off until picked and comes back after a reload
//   HE-5  the edge's color is the outfit's own, lighter, past the drawing's dark outline; your hero's shows most, a stranger's least
//   HE-6  with Stronger Hero Outlines on, after dark in town, your own hero's edge is laid again over the night, and only yours; off, or by day, none is
//   HE-7  in a hunt's close fight (core/close-fight.js) every hero with a monster beside him wears his stronger edge and that monster a dark seam, with the setting off; a hero
//         behind such a monster has his edge laid again over it, one in front of it not; nobody in town, and nobody away from the fight
//   node tests/hero-edges.mjs [--mutate]
// mutant-anchors: src/world/core/compose.js src/world/hero-edges.js src/world/render/hero-rim.js src/session/residue.js src/world/core/close-fight.js
// mutant-writes-tree: no — mutants are planted into a temp copy of src/
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const V = sourceQuery(ROOT);

async function rules(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href + V);
  const [C, B, T, SETS, E, R, RS] = await Promise.all(['src/world/core/compose.js', 'src/world/core/book.js', 'src/data/world/drawn.js', 'src/data/world/atlas-sets.js', 'src/world/hero-edges.js', 'src/world/render/hero-rim.js', 'src/session/residue.js'].map(u));
  const fails = [], ok = (id, is, said) => { if (!is && !fails.some((f) => f.startsWith(id))) fails.push(id + ' ' + said); };
  const manifests = Object.fromEntries(SETS.ATLAS_SETS.map((s) => [s, openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + s + '.json'), 'utf8')))]));
  const book = B.createBook(manifests), tables = { materials: T.MATERIALS, sprites: book.sprites, openClasses: T.OPEN_CLASSES, lights: T.LIGHTS };
  const blank = (kind) => ({ id: 'm', w: 12, h: 12, kind, light: 'day', kit: null, ground: new Array(144).fill('grass'), groundTerrain: 'grass', mask: new Uint8Array(144), faces: [], objects: [], buildings: [], lights: [] });
  const who = (id, slot) => ({ player: { id, name: id, slot } }), man = 'outfit_knight';
  const hero = { id: man, x: 5, y: 5, plate: { text: 'Me', kind: 'self' } };
  const units = [{ id: man, x: 2, y: 5, plate: { text: 'Mate', kind: 'peer' }, ref: who('mine', 1), party: true }, { id: man, x: 8, y: 5, plate: { text: 'Other', kind: 'peer' }, ref: who('else', 0) },
    { id: 'rat', x: 5, y: 8, plate: { text: 'Rat', kind: 'ambient' }, ref: { monster: 'rat' } }];
  const frame = (kind, edges) => C.composeFrame(blank(kind), book, { hero, units, t: 0, edges }, { ox: 0, oy: 0, w: 384, h: 384 }, tables, 32);
  const worn = (f) => f.sprites.filter((d) => d.kind === 'unit').sort((a, b) => a.y - b.y || a.x - b.x).map((d) => d.rim || 'none').join();
  const hunt = frame('hunt'), town = frame('town');
  ok('HE-1', worn(hunt) === 'party,self,party,none', 'on a hunt they wear ' + worn(hunt));
  ok('HE-1', hunt.contacts.length === 3, 'the dark spots under feet are ' + hunt.contacts.length + ', for three heroes');
  ok('HE-2', worn(town) === 'party,self,peer,none', 'in town they wear ' + worn(town));

  let picks = {};
  const open = { record: { get residue() { return picks; } }, residue: null }, edges = E.createHeroEdges({ peers: () => [open] });
  const under = (f, x, y) => ({ hits: C.hitsUnder(f, x * 32 + 16, y * 32 + 8) });
  const see = () => worn(frame('town', edges.now()));
  edges.over(under(town, 8, 5)); ok('HE-3', see() === 'party,self,picked-peer,none', 'with the pointer on a stranger they wear ' + see());
  edges.over(under(town, 5, 5)); ok('HE-3', see() === 'party,picked-self,peer,none', 'with the pointer on your hero they wear ' + see());
  edges.over(null); ok('HE-3', see() === 'party,self,peer,none', 'with the pointer gone they wear ' + see());
  edges.chose(under(town, 2, 5)); edges.over(under(town, 5, 8)); ok('HE-3', see() === 'picked-party,self,peer,none' || see() === 'picked-peer,self,peer,none', 'with a party member pressed and a monster hovered they wear ' + see());
  edges.chose(null); edges.over(null);

  const on = { on: true, at: 5 };
  ok('HE-4', !edges.now().strong, 'Stronger Hero Outlines is on for a player who never picked it');
  ok('HE-4', worn(frame('town', { over: null, chosen: null, strong: true })) === 'party+,self+,peer+,none', 'the setting leaves ' + worn(frame('town', { strong: true })));
  ok('HE-4', RS.RESIDUE_FIELDS.includes('heroEdge') && JSON.stringify(RS.sanitizeResidueField('heroEdge', on)) === JSON.stringify(on), 'the pick is lost on a reload');

  /* a black outline round blue cloth, 5 x 5, on a 7 x 6 field: the edge beside it */
  const W = 9, H = 7, a = new Uint8ClampedArray(W * H * 4), px = (x, y, c) => a.set([...c, 255], (y * W + x) * 4), blue = [40, 60, 120];
  for (let y = 1; y <= 5; y++) for (let x = 2; x <= 6; x++) px(x, y, x === 2 || x === 6 || y === 1 ? [10, 8, 8] : blue);
  const edge = (k) => { const b = new Uint8ClampedArray(a.length); R.edgePixels(a, b, W, H, R.EDGES[k]); return (x, y) => [...b.slice((y * W + x) * 4, (y * W + x) * 4 + 4)]; };
  const mine = edge('self')(1, 3), theirs = edge('peer')(1, 3);
  ok('HE-5', mine[2] > mine[0] + 30 && mine[2] > blue[2] && mine[0] > blue[0], 'beside blue cloth your hero\'s edge is ' + mine);
  ok('HE-5', mine[3] > edge('party')(1, 3)[3] && edge('party')(1, 3)[3] > theirs[3] && theirs[3] > 60, 'the edges show ' + [mine[3], edge('party')(1, 3)[3], theirs[3]]);
  ok('HE-5', edge('self')(3, 6)[3] === 0 && edge('self')(3, 3)[3] === 0 && edge('self')(3, 0)[3] > 0, 'an edge is drawn under the feet or over the art');
  ok('HE-5', ['self', 'party', 'peer'].every((k) => R.EDGES[k + '+'][0] > R.EDGES[k][0] && R.EDGES[k + '+'][1] > R.EDGES[k][1]), 'the stronger outlines are no stronger');
  const bold = frame('town', { strong: true }).sprites, lone = R.overDark(bold, 0.5);
  ok('HE-6', !!lone && lone.rim === 'self+' && !R.overDark(bold, 0) && !R.overDark(town.sprites, 1) && !R.overDark(bold.filter((d) => d.rim !== 'self+'), 1), 'over the dark is laid the edge of ' + (lone ? lone.rim : 'nobody'));
  const rat = (y, more) => ({ id: 'rat', x: 5, y, ref: { monster: 'rat' }, ...more }), fight = (kind, y, more) => C.composeFrame(blank(kind), book, { hero, units: [...units.slice(0, 2), rat(y, more)], t: 0 }, { ox: 0, oy: 0, w: 384, h: 384 }, tables, 32);
  const of = (f, id) => (f.sprites.find((d) => (id === 'rat' ? d.id === 'rat' : d.rim && /self/.test(d.rim))) || {}).rim;
  const front = fight('hunt', 6), back = fight('hunt', 4), away = fight('hunt', 8), dead = fight('hunt', 6, { under: true }), street = fight('town', 6);
  ok('HE-7', of(front) === 'self+' && of(front, 'rat') === 'foe' && front.sprites.filter((d) => d.rim === 'party').length === 2, 'beside a monster they wear ' + worn(front));
  ok('HE-7', [away, dead, street].every((f) => of(f) === 'self' && !of(f, 'rat')), 'away from a monster, over a dead one or in town they wear ' + [away, dead, street].map(worn).join(' | '));
  ok('HE-7', R.behindFoes(front.sprites).length === 1 && !R.behindFoes(back.sprites).length && !R.behindFoes(street.sprites).length, 'the edges laid again are ' + [front, back, street].map((f) => R.behindFoes(f.sprites).length));
  return fails;
}

const K = 'src/world/core/compose.js', MUTANTS = [
  ['monsters wear an edge (HE-1)', K, "|| u.plate.kind === 'gm') ? 'peer'", "|| u.plate.kind === 'gm' || u.plate.kind === 'ambient') ? 'peer'"],
  ['a stranger in town reads as the party (HE-2)', K, "map.kind === 'hunt' || u.party", "true"],
  ['the hovered hero looks like the rest (HE-3)', K, "key === edges.over || key === edges.chosen", "key === edges.chosen"],
  ['a press marks nobody (HE-3)', 'src/world/hero-edges.js', 'state.chosen = heroOf(pick);', ''],
  ['the setting changes nothing (HE-4)', K, "(edges.strong || close ? '+' : '')", "(close ? '+' : '')"],
  ['a hero in the thick of it wears the plain edge (HE-7)', K, "(edges.strong || close ? '+' : '')", "(edges.strong ? '+' : '')"],
  ['a fallen monster makes a fight (HE-7)', 'src/world/core/close-fight.js', '!o.under && ', ''],
  ['a hero is lost behind a monster (HE-7)', 'src/world/render/hero-rim.js', 'f.row > d.row', 'f.row < d.row'],
  ['the setting is lost on a reload (HE-4)', 'src/session/residue.js', '  heroEdge: sanitizeSwitch,', '  heroEdgeX: sanitizeSwitch,'],
  ['the edge is the black outline, lighter (HE-5)', 'src/world/render/hero-rim.js', 'const LOOK = 4;', 'const LOOK = 1;'],
  ['your hero is lost in the dark (HE-6)', 'src/world/render/hero-rim.js', 'dusk > 0 && sprites', 'dusk > 1 && sprites'],
  ['the night glow is on for a player who never picked it (HE-6)', 'src/world/render/hero-rim.js', '/self\\+/', '/self/'],
  ['a stranger shows as much as your hero (HE-5)', 'src/world/render/hero-rim.js', 'peer: Object.freeze([0.3, 0.42])', 'peer: Object.freeze([0.3, 0.95])'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await rules(ROOT);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'hero-edges: ' + fails.length + ' RED' : 'hero-edges: every hero wears its own colors, the hovered or pressed one gold or gray, and no monster wears any but a dark seam in a close fight');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(async () => rules(ROOT));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'hr-edges-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const text = readFileSync(join(tmp, file), 'utf8');
      if (!text.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found in ' + file); counts.harness++; continue; }
      writeFileSync(join(tmp, file), text.replace(from, to));
      console.log(report(name, await judge(async () => rules(tmp)), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log('hero-edges --mutate: ' + counts.caught + '/' + MUTANTS.length + ' caught, ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS');
  process.exit(exitOf(counts));
}
main();
