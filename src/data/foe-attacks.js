// ════════════════════════════════════════════════════════════════════════
// src/data/foe-attacks.js — THE ATTACKS PLAYERS FIGURE OUT (owner 2026-12-23: "maybe there is a mechanic that ONLY a xbow can interrupt
// otherwise the party takes big damage ... Make them figure it out and when they beat the boss, the bestiary explains what weapon /
// skill stops their attacks"; design: docs/planning/PRIORITY_BOARD.md "2026-12-23 Attacks with a Counter")
//
// A boss has three attacks, a regular monster one. Each has ONE COUNTER: the ability that stops it (the owner's word, 2026-12-23). No other
// ability does: Stagger does not end its wind-up and a Parry does not turn it (they show No Effect). An attack is a monster's spell
// (src/data/monster-spells.js, src/core/hunt/monster-spells.js): the same wind-up, name, cooldown and staggered first cast, so a viewed hunt
// and a closed one play it alike. Its row says more than a spell's:
//
//   counter   the ability id (src/data/abilities.js) that stops it
//   shape     a spell's shape, or 'strike' (one hero, no ground marked: the caster's target, with `aim: 'front'` the party's tank while one
//             stands, so the hero who can brace is the one it swings at, or with `aim: 'back'` a hero who is not a tank, drawn as it lands), or 'self' (nobody is struck: it lays its status on the caster)
//   lays      the statuses.js row its landing puts on every hero it reaches ('self': on the caster). The Counter takes it off
//   tickPm    how much one tick of `lays` deals: permille of the caster's biggest normal blow
//   healPm    how much one tick of `lays` heals the caster: permille of its max health
//   hides     true: the caster can't be hit while it winds up, and heroes turn to the rest of the pull while any of it stands
//   bracePm   the permille of the hit each hero it reaches takes while one of them holds the Counter's own status (a crushing blow and
//             Stand Fast: the tank takes it for the heroes beside)
//   belowPm   it starts only while the caster is under this permille of its max health
//   turns     true: ATTACKS.gateMs pass before another monster of the fight starts one of these, so a pull of eight never does all eight
//
// FOE_ATTACKS lists each creature's attacks in the order the Bestiary shows them, with what teaches the Counter: `risk`, one win at that Risk
// (a boss: one attack a Risk), or `kills`, that many of it by one hero (a regular monster). What one hero learns, the account knows.
// THE KILL NUMBERS are set by how often a normal party meets the creature: 1,000 for most, 200 for the rarest, below Level 40.
//
// A NEW ATTACK IS A ROW HERE, NOT CODE. Every number is the designer's, measured with test hunts (the board's section).
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

/** gateMs: the least time between two `turns` attacks in one fight, whoever starts them. LEVER. */
export const ATTACKS = Object.freeze({ gateMs: 12000 });

/* THE SWITCH: one row turns every one of these attacks on or off. Off, attacksOf answers none, so no creature has one (monster-formula.js derivedRow
   reads it), no win is counted (attack-lore.js winTeaches), the Action Bar offers no condition about one (condition-metrics.js `attack`), and every
   hunt plays exactly as it did before them. The rows stay as written, so every guard reads the same tables. An edge deploy and a client push flip
   it, never a migration, and the three staged files go first. MUTABLE LIKE SPELL_SWITCH: a test or a what-if turns it on for its own run, before its first hunt.
   OFF until the owner has played it. */
export const ATTACK_SWITCH = { live: false };

const row = (o) => Object.freeze({ element: null, ...o });

/* THE SPELL ROWS (joined to MONSTER_SPELLS by id). */
export const FOE_ATTACK_SPELLS = Object.freeze({
  /* ── The Rat King, the Sewer ── */
  drain_ambush: row({ n: 'Drain Ambush', shape: 'strike', aim: 'back', range: 6, windupMs: 8000, cdMs: 25000, hitPm: 5500, hides: true, counter: 'hunters_mark' }),
  sewer_fever: row({ n: 'Sewer Fever', shape: 'group', range: 6, windupMs: 1200, cdMs: 25000, lays: 'sewer_fever', tickPm: 340, element: 'poison', counter: 'clear_spring' }),
  /* (it stands in for his role's own wind-up, monster-formula.js derivedRow: the Rat King's Hall keeps `tail_lash`) */
  crushing_lash: row({ n: 'Tail Lash', shape: 'cone', len: 2, range: 1, windupMs: 2000, cdMs: 14000, hitPm: 10000, bracePm: 250, counter: 'stand_fast' }),
  /* ── The Sewer's pulls ── */
  roost: row({ n: 'Roost', shape: 'strike', aim: 'back', range: 6, windupMs: 3000, cdMs: 20000, hitPm: 1500, hides: true, turns: true, counter: 'hunters_mark' }),
  feed: row({ n: 'Feed', shape: 'self', range: 6, windupMs: 1200, cdMs: 20000, belowPm: 600, lays: 'feed', healPm: 20, turns: true, counter: 'rend' }),
  thick_skin: row({ n: 'Thick Skin', shape: 'self', range: 6, windupMs: 1200, cdMs: 16000, lays: 'thick_skin', turns: true, counter: 'crack_plate' }),
  hook_swing: row({ n: 'Hook Swing', shape: 'strike', aim: 'front', range: 6, windupMs: 2000, cdMs: 14000, hitPm: 5000, bracePm: 250, turns: true, counter: 'stand_fast' }),
  venom: row({ n: 'Venom', shape: 'group', range: 6, windupMs: 1200, cdMs: 20000, lays: 'venom', tickPm: 150, turns: true, element: 'poison', counter: 'clear_spring' }),
});

const attack = (id, does, learn) => Object.freeze({ id, does, ...learn });
/** What each creature does, in the Bestiary's order: { id (its spell row), does (the effect, one line), risk | kills }. */
export const FOE_ATTACKS = Object.freeze({
  rat_king: Object.freeze([
    attack('drain_ambush', 'Cannot be hit, then bites from behind', { risk: 'careful' }),
    attack('sewer_fever', 'Poisons the whole party', { risk: 'steady' }),
    attack('crushing_lash', 'Heavy damage in front', { risk: 'bold' }),
  ]),
  culvert_bat: Object.freeze([attack('roost', 'Cannot be hit, then bites from behind', { kills: 1000 })]),
  drain_rat: Object.freeze([attack('feed', 'Restores Health', { kills: 1000 })]),
  sump_slime: Object.freeze([attack('thick_skin', 'Reduces damage taken', { kills: 1000 })]),
  kobold_tosher: Object.freeze([attack('hook_swing', 'Heavy damage to one hero', { kills: 1000 })]),
  cistern_spider: Object.freeze([attack('venom', 'Poisons the whole party', { kills: 200 })]),
});

/* THE SAME ATTACKS IN HIS CALLED ROOM (src/data/boss-calls.js): a called boss is a stronger copy, `of` the ground's, and uses that boss's attacks in
   place of the spells on his row, so what a party worked out on the ground is what the room asks. `rows` holds only the numbers that differ there: a
   share of HIS blow, which is far bigger than the ground boss's, and a shorter ambush (he can't be hit while it lasts, and a called fight is timed).
   THE RULE THEY KEEP: a party that wins today still wins with none of the Counters, more slowly. Stopping them is a faster, surer win. */
export const CALL_ATTACKS = Object.freeze({
  rat_king_called: Object.freeze({ of: 'rat_king', rows: Object.freeze({
    drain_ambush: Object.freeze({ hitPm: 1000, windupMs: 4000 }), sewer_fever: Object.freeze({ tickPm: 100 }), crushing_lash: Object.freeze({ hitPm: 1500 }) }) }),
});

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const NONE = Object.freeze([]);
/** Is `id` one of these attacks (a spell row with a Counter)? */
export const isAttack = (id) => typeof id === 'string' && own(FOE_ATTACK_SPELLS, id);
/** The attacks of monster `kind`, in order ([] for one with none, and for every one while the switch is off). */
export const attacksOf = (kind) => (ATTACK_SWITCH.live === true && typeof kind === 'string' && own(FOE_ATTACKS, kind) ? FOE_ATTACKS[kind] : NONE);

/** Called monster `kind`'s attacks while the switch is on: { spells, spellRows } to lay over its row, or null for one with none. */
export function callAttacksOf(kind) {
  const c = ATTACK_SWITCH.live === true && typeof kind === 'string' && own(CALL_ATTACKS, kind) ? CALL_ATTACKS[kind] : null;
  if (!c) return null;
  const spells = FOE_ATTACKS[c.of].map((a) => a.id);
  return { spells, spellRows: Object.freeze(Object.fromEntries(spells.map((id) => [id, Object.freeze({ ...FOE_ATTACK_SPELLS[id], ...c.rows[id] })]))) };
}

/** Every problem with the two tables against the roster, the abilities and the statuses, as strings (the spell rows' own shape is
    monster-spells.js validateSpell's). Empty = valid. */
export function validate(monsters, abilities, statuses) {
  const out = [];
  const listed = new Set();
  for (const [kind, list] of Object.entries(FOE_ATTACKS)) {
    if (!own(monsters, kind)) out.push(kind + ' is no monster');
    for (const a of list) {
      if (listed.has(a.id)) out.push(a.id + ' is listed twice');
      listed.add(a.id);
      if (!own(FOE_ATTACK_SPELLS, a.id)) out.push(kind + ' names attack ' + a.id + ', which no row holds');
      if ((a.risk === undefined) === (a.kills === undefined)) out.push(a.id + ' is taught by a risk or by kills, one of them');
      if (typeof a.does !== 'string' || !a.does) out.push(a.id + ' needs its effect line (does)');
    }
  }
  for (const [kind, c] of Object.entries(CALL_ATTACKS)) {
    if (!own(monsters, kind) || monsters[kind].called !== true) out.push(kind + ' is no called monster');
    const of = own(FOE_ATTACKS, c.of) ? FOE_ATTACKS[c.of].map((a) => a.id) : [];
    if (!of.length || Object.keys(c.rows).sort().join() !== of.slice().sort().join()) out.push(kind + ' does not give each attack of ' + c.of + ' its number');
    for (const [id, r] of Object.entries(c.rows)) for (const [k, v] of Object.entries(r)) {
      if (!own(FOE_ATTACK_SPELLS, id) || !(FOE_ATTACK_SPELLS[id][k] > 0) || !(Number.isInteger(v) && v > 0)) out.push(kind + ': ' + id + '.' + k + ' is no number that attack has');
    }
  }
  for (const [id, r] of Object.entries(FOE_ATTACK_SPELLS)) {
    if (!listed.has(id)) out.push('attack ' + id + ' is no creature\'s');
    if (!own(abilities, r.counter) || abilities[r.counter].counter !== true) out.push(id + ' is countered by ' + r.counter + ', which is no weapon type\'s Counter');
    if (r.bracePm > 0 && !(own(abilities, r.counter) && abilities[r.counter].selfStatus)) out.push(id + ' is braced by ' + r.counter + ', which lays no status');
    if (r.lays !== undefined && (!own(statuses, r.lays) || statuses[r.lays].counter !== r.counter)) out.push(id + ' lays ' + r.lays + ', which is not a status ' + r.counter + ' takes off');
  }
  return out;
}
