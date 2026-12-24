// src/data/foe-attacks.js — THE ATTACKS PLAYERS FIGURE OUT: each has ONE COUNTER, the ability that stops it (owner 2026-12-23).
// What each field of a row means, and why: docs/design/bosses/attack-code.md. A new attack is a row here, not code; its rules:
// tests/hunt-core/fixtures/foe-attack-rules.js. PURE ESM. Data only.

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
  /* the clan's (src/data/clan-boss.js): on the scale, so his blow is its room's (danger.js bossBlowPm) and a Broken one is left out (play-rows.js) */
  rat_king_clan: Object.freeze({ of: 'rat_king', rows: Object.freeze({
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
