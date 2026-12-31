// tests/hunt-core/fixtures/react-check.mjs — IS A REACTION ROW ONE THE ENGINE READS (src/core/hunt/reactions.js): its moments, its doers, its
// fields. The one check of every Signature's rows (tests/hunt-core/signature-rules.mjs rows). It lived in the old Talents' data until
// 2026-12-23. PURE ESM; a planted copy reads the tables of its own root.
import { STATUSES } from '../../../src/data/statuses.js';
import { RUNE_FAMILIES } from '../../../src/data/runes.js';
import { MONSTER_ROLES } from '../../../src/data/monster-roles.js';

const isStatus = (id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(STATUSES, id);
/* THE REACTIONS (src/core/hunt/reactions.js): what sets one off, and what it does. A reaction never sets off another (15: "a free cast or
   reset can't set off another one"). Its fields: move (a live move or '*heal': what a cast or a reset acts on), of (the moment's move it reads), pm, ms, capMs, clockMs (whole), per ('target':
   its clock is per target), row ('front' | 'back': ally_hit only on that row), melee (hit_taken only from beside), free (cast: no mana,
   no lane), to ('self' | 'lowest'), status (a status id), r and capPm (carry: its reach and its cap, whole) */
/* (lane/signatures-sample: `death` any monster's fall, whoever's blow; `heal`
   the hero's cast heal landing on a hero; `hp_below` the hero's own health under `belowPm` after a blow; `ready` a move ready now; `pass` what
   the fallen carried moves on (`what`: 'mark' or a status id); `boon` a status on the moment's hero; `has` the moment's monster carries a status) */
/* (lane/signatures-batch-2: `cast` the hero's own cast landed, counting the HP its hits took and the monsters its status landed on; `absorb`
   a monster's blow a shell the hero cast took, what it took and from whom; `burst` an explosion on a kill; `reflect` what a shell took,
   back on its dealer; `pw` a boon's strength; `marked` the moment's monster carries a live Mark; a status's `r` (every monster that near
   the hero) and `pm` (a fixed tick of the moment's damage); a shield's `capPm`) */
export const REACT_ON = Object.freeze(['hit', 'crit', 'kill', 'hit_taken', 'ally_hit', 'near_fall', 'shield_break', 'taunt', 'taunt_lost', 'death', 'heal', 'hp_below', 'cast', 'absorb',
  /* (lane/signatures-batch-3) a pull begins: the pack turns on the party (pull-cycle.js startPull), its monsters the moment's */
  'pull',
  /* (lane/signatures-batch-5) `interrupt` the hero's cast ended wind-ups (abilities.js answer: Stagger), `n` how many; `windup` a monster
     begins a wind-up at a hero of the side (monster-spells.js begin), `t` that hero and `src` the monster */
  'interrupt', 'windup']);
/* (lane/signatures-batch-4: `taunt` the moment's monster, on another hero of the side and held by no Challenge, turns on the hero for `ms`;
   `role` the moment's monster plays that monster role, its striker for a blow at a hero; a status's `at: 'lowest'`, the monster attacking
   the lowest hero of the side) */
export const REACT_DO = Object.freeze(['cast', 'reset', 'mana', 'heal', 'shield', 'status', 'echo', 'carry', 'ready', 'pass', 'boon', 'burst', 'reflect', 'taunt', 'answer', 'fly']);
const REACT_FIELDS = new Set(['kind', 'id', 'on', 'do', 'move', 'of', 'pm', 'ms', 'capMs', 'clockMs', 'per', 'row', 'melee', 'free', 'to', 'status', 'r', 'capPm', 'has', 'belowPm', 'what',
  'pw', 'marked', 'itself', 'family', 'single', 'boss', 'alone', 'every', 'role', 'at', 'min', 'within', 'mine', 'while', 'not', 'times', 'onBar']);
/* WHERE A DOER LANDS (`to`), by doer (lane/signatures-batch-3): a heal to 'self' (pm of its max health), the 'lowest' ally (pm of the moment's
   amount), the moment's hero ('target': pm of its max health) or each living hero of the party ('party': pm of each one's max health); mana
   to the moment's hero ('target': pm of the moment's amount); a boon to the wearer ('self'), each living hero of the party ('party') or the one with the lowest share of its health ('lowest') */
/* (lane/signatures-batch-5) a heal 'again': on a cast, the hurt hero lowest on health of those it healed, pm of its own heal's amount */
const REACT_TO = Object.freeze({ heal: ['self', 'lowest', 'target', 'party', 'again'], mana: ['target'], boon: ['self', 'party', 'lowest'] });
const FAMILIES = Object.freeze(Object.keys(RUNE_FAMILIES));
/* the moments that carry a count `n` (react-queue.js callers): a cast's monsters its status landed on (hit, for a move that lays none), the wind-ups a cast ended, a taunt's
   monsters, a pull's pack, the monsters attacking a hero as a hit lands on it (Quarry Chain) */
const COUNTED = Object.freeze(['cast', 'interrupt', 'taunt', 'pull', 'hit_taken']);
/** EVERY PROBLEM WITH ONE REACTION ROW (a Signature's rule: src/data/signatures.js), as strings. `moves`: the live
    move ids (a test passes them; the data modules import no ability table). Empty = valid. */
export function reactProblems(e, moves = null) {
  const out = [];
  for (const k of Object.keys(e)) if (!REACT_FIELDS.has(k)) out.push('react field ' + k + ' is not one the engine reads');
  if (typeof e.id !== 'string' || !/^[a-z_]{1,48}$/.test(e.id)) out.push('a reaction names its id');
  if (!REACT_ON.includes(e.on)) out.push('react on ' + e.on + ' is not one of ' + REACT_ON.join(', '));
  if (!REACT_DO.includes(e.do)) out.push('react do ' + e.do + ' is not one of ' + REACT_DO.join(', '));
  if ((e.do === 'cast' || e.do === 'reset') && (typeof e.move !== 'string' || (e.move !== '*heal' && moves && !moves.includes(e.move)))) out.push('a ' + e.do + ' names a live move or *heal');
  if (['mana', 'heal', 'shield', 'echo', 'carry', 'burst', 'reflect', 'answer', 'fly'].includes(e.do) && !(Number.isInteger(e.pm) && e.pm > 0 && e.pm <= 1000)) out.push('a ' + e.do + ' reaction carries pm 1..1000');
  if (e.do === 'burst' || e.do === 'fly') if (!(Number.isInteger(e.r) && e.r >= 1 && e.r <= 8)) out.push('a ' + e.do + ' names its reach r');
  if (e.r !== undefined && !['carry', 'burst', 'status', 'fly'].includes(e.do)) out.push('a reach r is a carry\'s, a burst\'s or a status\'s');
  if (e.do === 'status' && e.r !== undefined && !(Number.isInteger(e.r) && e.r >= 1 && e.r <= 8)) out.push('a status\'s reach r is 1..8 tiles of the hero');
  if (e.capPm !== undefined && !['carry', 'shield'].includes(e.do)) out.push('capPm caps a carry or a shield');
  if (e.do === 'shield' && e.capPm !== undefined && !(Number.isInteger(e.capPm) && e.capPm >= e.pm && e.capPm <= 1000)) out.push('a shield\'s cap capPm is pm..1000');
  if (e.do === 'status' && e.pm !== undefined && !(Number.isInteger(e.pm) && e.pm > 0 && e.pm <= 1000 && isStatus(e.status) && Array.isArray(STATUSES[e.status].tick) && !STATUSES[e.status].ground && !STATUSES[e.status].heals)) {
    out.push('a status with pm lays a fixed tick (pm 1..1000 of the moment\'s damage) of a damage status that ticks');
  }
  if (e.pw !== undefined && !(e.do === 'boon' && Number.isInteger(e.pw) && e.pw > 0 && e.pw <= 5000)) out.push('pw is a boon\'s strength, permille 1..5000');
  if (e.marked !== undefined && e.marked !== true) out.push('marked is true or absent');
  /* `itself`: the named move's own row only, never the row of another weapon that took over from it (abilities.js `takes`) */
  if (e.itself !== undefined && !(e.itself === true && typeof e.of === 'string')) out.push('itself is true beside of, or absent');
  /* ('basic' is every basic attack's own name, no move's: The Fourth Blade) */
  if (e.of !== undefined && !(e.of === 'basic' && e.itself === true) && (typeof e.of !== 'string' || (moves && !moves.includes(e.of)))) out.push('a reaction reads the moments of a live move (of)');
  if (e.to !== undefined && !(REACT_TO[e.do] || []).includes(e.to)) out.push('a ' + e.do + ' lands to ' + (REACT_TO[e.do] || ['nowhere']).join(' or '));
  for (const k of ['single', 'boss', 'alone']) if (e[k] !== undefined && e[k] !== true) out.push(k + ' is true or absent');
  if (e.family !== undefined && !FAMILIES.includes(e.family)) out.push('a reaction reads the moments of a rune family (family)');
  if (e.every !== undefined && !(Number.isInteger(e.every) && e.every >= 2 && e.every <= 100)) out.push('every is a count of moments 2..100');
  if (e.do === 'status' && !isStatus(e.status)) out.push('a status reaction names a status');
  for (const k of ['ms', 'capMs', 'clockMs']) if (e[k] !== undefined && !(Number.isInteger(e[k]) && e[k] > 0 && e[k] % 100 === 0)) out.push(k + ' is a whole number of 100 ms steps');
  if ((e.do === 'reset' || e.do === 'echo') && !e.ms) out.push('a ' + e.do + ' names its ms');
  if (e.do === 'carry' && !(Number.isInteger(e.r) && e.r >= 1 && e.r <= 8 && Number.isInteger(e.capPm) && e.capPm > 0 && e.capPm <= 1000)) out.push('a carry names its reach r and its cap capPm');
  if (e.do === 'boon' && !isStatus(e.status)) out.push('a boon names a status');
  if (e.do === 'ready' && (typeof e.move !== 'string' || (moves && !moves.includes(e.move)))) out.push('a ready names a live move');
  if (e.do === 'pass' && e.what !== 'mark' && !isStatus(e.what)) out.push('a pass moves the mark or a status (what)');
  if (e.has !== undefined && !isStatus(e.has)) out.push('a reaction reads a status the moment\'s monster carries (has)');
  if (e.belowPm !== undefined && !(Number.isInteger(e.belowPm) && e.belowPm > 0 && e.belowPm < 1000)) out.push('a health line is a permille 1..999 (belowPm)');
  if (e.on === 'hp_below' && e.belowPm === undefined) out.push('hp_below names its line (belowPm)');
  if (e.role !== undefined && !Object.prototype.hasOwnProperty.call(MONSTER_ROLES, e.role)) out.push('a reaction reads a monster role (role: ' + Object.keys(MONSTER_ROLES).join(', ') + ')');
  if (e.at !== undefined && !(e.do === 'status' && e.at === 'lowest' && e.r === undefined)) out.push('at is a status\'s \'lowest\' (the monster on the lowest hero), never with a reach r');
  if (e.do === 'taunt' && !(Number.isInteger(e.ms) && e.ms > 0)) out.push('a taunt names how long it holds (ms)');
  /* (lane/signatures-batch-5) `min`: a count floor on a moment that counts (a cast's monsters, the wind-ups it ended, a taunt's, a pull's) */
  if (e.min !== undefined && !(Number.isInteger(e.min) && e.min >= 2 && e.min <= 20 && COUNTED.includes(e.on))) out.push('min is a count 2..20 on a moment that counts (' + COUNTED.join(', ') + ')');
  /* (2026-12-25) `mine`: the status `has` names is the wearer's own; `while`: the wearer carries one of these statuses; an answer lands on who struck it */
  if (e.mine !== undefined && !(e.mine === true && e.has !== undefined)) out.push('mine is true beside has, or absent');
  if (e.while !== undefined && !(Array.isArray(e.while) && e.while.length && e.while.every(isStatus))) out.push('while lists statuses the hero carries');
  if (e.do === 'answer' && e.on !== 'hit_taken') out.push('an answer is thrown at who struck the hero (on hit_taken)');
  if (e.to === 'again' && e.on !== 'cast') out.push('a heal again reads the heals of a cast (on cast)');
  /* (lane/signatures-batch-5) `within`: the moment's hero that many tiles of the wearer at most */
  if (e.within !== undefined && !(Number.isInteger(e.within) && e.within >= 1 && e.within <= 8)) out.push('within is 1..8 tiles of the hero (how near the moment\'s hero stands)');
  return out;
}
