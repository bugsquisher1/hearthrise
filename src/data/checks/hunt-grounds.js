// src/data/checks/hunt-grounds.js: the row checks of src/data/hunt-grounds.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { HUNT_TUNING } from '../hunt-tuning.js';
import { HUNT_INDEX } from '../hunts.js';
import { MONSTERS } from '../monsters.js';
import { CHALLENGE } from '../hunt-roles.js';
import { FULL_BOX } from '../grounds/shape.js';
import { sessionModeOf } from '../session-modes.js';
import { RUN_GROUNDS, runRulesOf } from '../tower.js';
import { WORLD_BOSS_GROUNDS } from '../world-boss.js';
import { ITEMS } from '../items.js';
import { LOOT_BANDS } from '../loot-bands.js';
import { HUNT_GROUNDS, CALLED_GROUNDS, HALL_GROUNDS, TRAINING_GROUNDS, TOWER_GROUNDS, MAX_HEROES, DENSITY_FULL_BOX, GROUP_FITS, DENSITY_PICK } from '../hunt-grounds.js';

const ID = /^[a-z0-9_]{1,40}$/;

const MAX_SEATS = 5;

const isTile = (t) => Array.isArray(t) && t.length === 2 && Number.isInteger(t[0]) && Number.isInteger(t[1]) && t[0] >= 0 && t[1] >= 0;

const inRect = (r, x, y) => x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3];

/**
 * Every problem with one ground row, as strings. Empty = valid.
 * `refs` lets a fixture be checked without the real catalogues:
 * { hunts: { id: row }, monsters: { id: row } }.
 */
export function validateGround(row, refs) {
  const hunts = (refs && refs.hunts) || HUNT_INDEX;
  const monsters = (refs && refs.monsters) || MONSTERS;
  const out = [];
  const bad = (why) => out.push(String(row && row.id) + ': ' + why);
  if (!row || typeof row !== 'object') return ['ground row is not an object'];
  if (!ID.test(String(row.id))) bad('bad id');
  if (!hunts[row.hunt]) bad('hunt ' + row.hunt + ' is not in hunts.js');
  if (typeof row.map !== 'string' || !row.map) bad('map must name a world map');
  if (!Array.isArray(row.start) || !row.start.length || row.start.length > MAX_SEATS || !row.start.every(isTile)) {
    bad('start must be 1..' + MAX_SEATS + ' tiles');
  }
  if (!Array.isArray(row.pockets) || !row.pockets.length) bad('needs at least one pocket');
  (row.pockets || []).forEach((p, i) => {
    const r = p && p.room;
    if (!Array.isArray(r) || r.length !== 4 || !r.every((v) => Number.isInteger(v) && v >= 0) || r[0] > r[2] || r[1] > r[3]) {
      bad('pocket ' + i + ' room must be [x0, y0, x1, y1] with x0 <= x1, y0 <= y1');
      return;
    }
    if (!Array.isArray(p.spawns) || !p.spawns.length) bad('pocket ' + i + ' has no spawns');
    for (const s of p.spawns || []) {
      if (!s || !monsters[s.monster]) bad('pocket ' + i + ' spawns unknown monster ' + (s && s.monster));
      else if (!isTile([s.x, s.y]) || !inRect(r, s.x, s.y)) bad('pocket ' + i + ' spawn ' + s.monster + ' stands outside its room');
    }
  });
  const n = (row.pockets || []).length;
  if (!Array.isArray(row.route) || !row.route.length || new Set(row.route).size !== row.route.length
    || !row.route.every((i) => Number.isInteger(i) && i >= 0 && i < n)) bad('route must list distinct pocket indexes');
  if (!Number.isInteger(row.respawnMs) || row.respawnMs <= 0 || row.respawnMs % HUNT_TUNING.stepMs !== 0) {
    bad('respawnMs must be a positive whole number of ' + HUNT_TUNING.stepMs + ' ms sub-steps');
  }
  if (!(typeof row.pullDist === 'number' && row.pullDist > 0 && row.pullDist <= 8)) bad('pullDist must be in (0, 8]');
  if (!GROUP_FITS.includes(row.groupFit)) bad('groupFit must be one of ' + GROUP_FITS.join(' / '));
  if (row.soloFrom !== undefined) bad('soloFrom is retired: one kind of hunt (Tyler 2026-12-12)');
  if (row.endsAtLevel !== undefined) {
    const band = (hunts[row.hunt] || {}).band || [];
    if (!(Number.isInteger(row.endsAtLevel) && row.endsAtLevel > band[0] && row.endsAtLevel <= band[1] + 1)) bad('endsAtLevel must be a Level above the band\'s floor, at most one over its top');
  }
  /* A BOSS'S WAVE (shape.js addRows; the Muster Barrows' Captain Hask): only in a pocket that holds a boss with two lines (boss-phases.js), each a
     known monster that is no boss and has no lines of its own, standing inside the room. A wave nothing can call would be a row the engine never plays. */
  (row.pockets || []).forEach((p, i) => {
    if (!p || p.adds === undefined) return;
    if (!Array.isArray(p.adds) || !p.adds.length) { bad('pocket ' + i + ' adds must list at least one row'); return; }
    const ph = (s) => !!s && !!monsters[s.monster] && monsters[s.monster].boss === true && !!monsters[s.monster].phases;
    if (!(p.pack || p.spawns || []).concat(p.spawns || []).some(ph)) bad('pocket ' + i + ' has adds and no boss with phases to call them');
    for (const s of p.adds) {
      if (!s || !monsters[s.monster]) bad('pocket ' + i + ' adds unknown monster ' + (s && s.monster));
      /* (a keyed hall's wave may stand a NAMED ADD, a row `boss` and `add` both: boss-halls.js; tools/gen-hunt-sessions.mjs hallRows holds his lines) */
      else if ((monsters[s.monster].boss === true || monsters[s.monster].phases) && !(row.hall && monsters[s.monster].boss === true && monsters[s.monster].add === true)) bad('pocket ' + i + ' add ' + s.monster + ' is a boss');
      else if (!isTile([s.x, s.y]) || !Array.isArray(p.room) || !inRect(p.room, s.x, s.y)) bad('pocket ' + i + ' add ' + s.monster + ' stands outside its room');
    }
  });
  (row.pockets || []).forEach((p, i) => {
    if (p && p.forParty !== undefined) bad('pocket ' + i + ' forParty is retired: one kind of hunt (Tyler 2026-12-12)');
  });
  if (row.densityMax !== undefined && !(Array.isArray(row.densityMax) && row.densityMax.length === MAX_HEROES
    && row.densityMax.every((v, i) => Number.isInteger(v) && v >= DENSITY_FULL_BOX && v <= DENSITY_PICK.max && (i === 0 || v >= row.densityMax[i - 1])))) {
    bad('densityMax must be ' + MAX_HEROES + ' whole numbers ' + DENSITY_FULL_BOX + '..' + DENSITY_PICK.max + ' (at least a full box), never falling as the party grows');
  }
  /* ONE PACK ON NORMAL FOR EVERY GROUP (Tyler 2026-11-11): a party's own Normal pull is not a row a ground may carry. */
  if (row.partyPull !== undefined) bad('partyPull is retired: on Normal every group meets the room as built; a bigger pull is a harder tier (Tyler 2026-11-11)');
  if (row.leashMargin !== undefined && !(Number.isInteger(row.leashMargin) && row.leashMargin >= 0 && row.leashMargin <= 8)) {
    bad('leashMargin must be an integer 0..8');
  }
  /* A SESSION MODE (src/data/session-modes.js): a row there, or none (the default). */
  if (row.mode !== undefined && (typeof row.mode !== 'string' || !sessionModeOf(row.mode))) bad('mode ' + String(row.mode) + ' is no session mode (src/data/session-modes.js)');
  /* A box pocket fields the full box: 8 rows on the ring round its pull tile, its as-built spawns their head. */
  (row.pockets || []).forEach((pk, i) => {
    if (!pk || pk.pack === undefined) return;
    if (pk.pack.length !== FULL_BOX) bad('pocket ' + i + ' pack holds ' + pk.pack.length + ', not the full ' + FULL_BOX);
    if (!isTile(pk.pull) || !inRect(pk.room, pk.pull[0], pk.pull[1])) bad('pocket ' + i + ' pull tile is not inside its room');
    pk.spawns.forEach((s, k) => {
      if (!pk.pack[k] || pk.pack[k].monster !== s.monster || pk.pack[k].x !== s.x || pk.pack[k].y !== s.y) bad('pocket ' + i + ' spawns are not the head of its pack');
    });
    for (const e of pk.pack) {
      if (!monsters[e.monster]) bad('pocket ' + i + ' pack holds unknown monster ' + e.monster);
      else if (!pk.spread && Math.max(Math.abs(e.x - pk.pull[0]), Math.abs(e.y - pk.pull[1])) !== 1) bad('pocket ' + i + ' pack ' + e.monster + ' is not on the ring round the pull tile');
      /* A DEN (grounds/shape.js den): each on a tile of its own in the room, off the pull tile, and near enough that one Challenge from there takes all eight */
      else if (pk.spread && (!isTile([e.x, e.y]) || !inRect(pk.room, e.x, e.y))) bad('pocket ' + i + ' pack ' + e.monster + ' stands outside its room');
      else if (pk.spread && Math.max(Math.abs(e.x - pk.pull[0]), Math.abs(e.y - pk.pull[1])) > CHALLENGE.radius) bad('pocket ' + i + ' pack ' + e.monster + ' is past a Challenge from the pull tile');
    }
    if (pk.spread && new Set(pk.pack.map((e) => e.x + ',' + e.y).concat(String(pk.pull))).size !== pk.pack.length + 1) bad('pocket ' + i + ' pack stands two on one tile, or on the pull tile');
  });
  /* THE GROUND'S OWN DROP ROWS (src/data/catacomb-wings.js; the engine appends them to every kill's table here, combat-sim.js huntPlayOf):
     known items, each a chance in (0, 1) and a loot band. A ground with none rolls only its monsters' rows. */
  if (row.drops !== undefined && !(Array.isArray(row.drops) && row.drops.length && row.drops.every((d) => !!d && !!ITEMS[d.id]
    && typeof d.ch === 'number' && d.ch > 0 && d.ch < 1 && LOOT_BANDS.includes(d.band)))) bad('drops must list known items, each a chance in (0, 1) and a loot band');
  return out;
}

/** Every problem with the table, as strings. Empty = valid. */
export function validate() {
  const out = [];
  for (const [key, row] of [...Object.entries(HUNT_GROUNDS), ...Object.entries(CALLED_GROUNDS), ...Object.entries(HALL_GROUNDS), ...Object.entries(TRAINING_GROUNDS),
    ...Object.entries(TOWER_GROUNDS), ...Object.entries(WORLD_BOSS_GROUNDS)]) {
    if (row.id !== key) out.push(key + ': row id ' + row.id + ' does not match its key');
    out.push(...validateGround(row));
  }
  /* THE RUN GROUNDS: every `tower` ground has its run row (src/data/tower.js RUN_GROUNDS) and every run row its ground, on its mode */
  for (const [key, row] of Object.entries(TOWER_GROUNDS)) {
    const run = row.tower === true ? runRulesOf(key) : null;
    if (!run) out.push(key + ': a run ground with no run row (src/data/tower.js RUN_GROUNDS)');
    else if (row.respawnMs !== run.stairMs || row.pockets.length !== 1 || row.pockets[0].spawns.length !== run.roomSize) out.push(key + ': its respawn is not its stair, or it is not one pocket of a room');
  }
  for (const id of Object.keys(RUN_GROUNDS)) if (!TOWER_GROUNDS[id]) out.push(id + ': a run row with no ground');
  return out;
}
