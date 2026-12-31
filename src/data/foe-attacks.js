// src/data/foe-attacks.js — THE ATTACKS PLAYERS FIGURE OUT: each has ONE COUNTER, the ability that stops it (owner 2026-12-23).
// What each field of a row means, and why: docs/design/bosses/attack-code.md. A new attack is a row here, not code; its rules:
// tests/hunt-core/fixtures/foe-attack-rules.js. PURE ESM. Data only.
import { SWORD_ALONE } from './spirit-blades.js';

/** gateMs: the least time between two `turns` attacks in one fight, whoever starts them. LEVER. */
export const ATTACKS = Object.freeze({ gateMs: 12000 });

/* THE SWITCH: one row turns every one of these attacks on or off. Off, attacksOf answers none, so no creature has one (monster-formula.js derivedRow
   reads it), the Action Bar offers no condition about one (condition-metrics.js `attack`), and every
   hunt plays exactly as it did before them. The rows stay as written, so every guard reads the same tables. An edge deploy and a client push flip
   it, never a migration, and the three staged files go first. MUTABLE LIKE SPELL_SWITCH: a test or a what-if turns it on for its own run, before its first hunt.
   OFF until the owner has played it. ITS PRICE, paid in the same change (measured 2026-12-24, Levels 5-7, bars as handed out: the Sewer paid
   5% less XP and gold on Careful with its attacks on, up to 11% on Steady): balance-sheet.js GROUND_XP_FIT millrace_sewer 0.9 to 0.95. `waiting`: the bosses that stay as they were when it goes on, each taken off this list by its own yes.
   ONE ACCOUNT FIRST (3410-boss-attacks-early.sql, the server's switch `boss_attacks`): a hunt with a hero of such an account in it plays with them (withAttacks,
   the instance's own word, the same for the engine and the browser); `mine` is the page's, whether the signed-in account may set a condition about one. */
export const ATTACK_SWITCH = { live: false, mine: false, waiting: ['rook_poacher', 'chief_coppercap', 'captain_hask', 'smolder', 'lord_krell'] };

const row = (o) => Object.freeze({ element: null, ...o });

/* THE SPELL ROWS (joined to MONSTER_SPELLS by id). */
export const FOE_ATTACK_SPELLS = Object.freeze({
  /* ── The Rat King, the Sewer ── */
  drain_ambush: row({ n: 'Drain Ambush', shape: 'strike', aim: 'back', range: 6, windupMs: 8000, cdMs: 25000, hitPm: 5500, hides: true, counter: 'hunters_mark' }),
  sewer_fever: row({ n: 'Sewer Fever', shape: 'group', range: 6, windupMs: 1200, cdMs: 25000, lays: 'sewer_fever', tickPm: 340, element: 'poison', counter: 'clear_spring' }),
  /* (it stands in for his role's own wind-up, monster-formula.js derivedRow: the Rat King's Hall keeps `tail_lash`) */
  crushing_lash: row({ n: 'Mace Swing', shape: 'cone', len: 2, range: 1, windupMs: 2000, cdMs: 14000, hitPm: 10000, bracePm: 250, counter: 'stand_fast' }),
  /* ── Rook the Poacher, the Glade: he won't stay down, and he calls for help ── */
  moss_dressing: row({ n: 'Moss Dressing', shape: 'self', range: 6, windupMs: 1200, cdMs: 12000, belowPm: 700, lays: 'moss_dressing', healPm: 60, counter: 'rend' }),
  dipped_arrows: row({ n: 'Dipped Arrows', shape: 'group', range: 6, windupMs: 1200, cdMs: 9000, lays: 'dipped_arrows', tickPm: 300, element: 'poison', counter: 'clear_spring' }),
  the_whistle: row({ n: 'The Whistle', shape: 'self', range: 6, windupMs: 3000, cdMs: 14000, alone: true, calls: 'carrion_crow', count: 2, counter: 'siege_bolt' }),
  /* ── Chief Coppercap, the Warrens: bring the right weapons ── */
  slag_crust: row({ n: 'Slag Crust', shape: 'self', range: 6, windupMs: 1200, cdMs: 24000, lays: 'slag_crust', counter: 'crack_plate' }),
  polished_cauldron: row({ n: 'Polished Cauldron', shape: 'self', range: 6, windupMs: 1200, cdMs: 24000, lays: 'polished_cauldron', tickPm: 1200, counter: 'fireball' }),
  slag_pour: row({ n: 'Slag Pour', shape: 'group', range: 6, windupMs: 4000, cdMs: 25000, hitPm: 5000, element: 'ember', counter: 'siege_bolt' }),
  /* ── Captain Hask, the Muster Barrows: protect the weakest ── */
  behind_the_file: row({ n: 'Behind the File', shape: 'strike', aim: 'back', range: 6, windupMs: 5000, cdMs: 25000, hitPm: 2500, hides: true, counter: 'hunters_mark' }),
  hasks_price: row({ n: "Hask's Price", shape: 'group', range: 6, windupMs: 1200, cdMs: 24000, lays: 'hasks_price', counter: 'clear_spring' }),
  officers_cut: row({ n: "Officer's Cut", shape: 'strike', aim: 'weak', range: 6, windupMs: 2000, cdMs: 14000, hitPm: 1500, counter: SWORD_ALONE.archived ? 'crossed_blades' : 'parry' }),
  /* ── Smolder, the Charwood: he burns and he smothers ── */
  white_heat: row({ n: 'White Heat', shape: 'self', range: 6, windupMs: 1200, cdMs: 22000, lays: 'white_heat', tickPm: 900, counter: 'frost_lance' }),
  turf_slam: row({ n: 'Turf Slam', shape: 'cone', len: 2, range: 1, windupMs: 2000, cdMs: 14000, hitPm: 3500, bracePm: 250, counter: 'stand_fast' }),
  drawn_breath: row({ n: 'Drawn Breath', shape: 'group', range: 6, windupMs: 4000, cdMs: 25000, hitPm: 900, lays: 'choking', element: 'ember', counter: 'siege_bolt' }),
  /* ── Lord Krell, his Hall: plan the whole fight ── */
  to_me: row({ n: 'To Me!', shape: 'self', range: 6, windupMs: 2000, cdMs: 40000, abovePm: 500, alone: true, calls: 'hall_grave_guard', count: 2, counter: 'reap' }),
  raise_the_colors: row({ n: 'Raise the Colors', shape: 'self', range: 6, windupMs: 1200, cdMs: 30000, lays: 'colors_raised', counter: 'unwrite' }),
  call_the_fire: row({ n: 'Call the Fire', shape: 'group', range: 6, windupMs: 4000, cdMs: 25000, hitPm: 1100, element: 'ember', counter: 'siege_bolt' }),
  /* ── The Sewer's pulls ── */
  roost: row({ n: 'Roost', shape: 'strike', aim: 'back', range: 6, windupMs: 3000, cdMs: 20000, hitPm: 1500, hides: true, turns: true, counter: 'hunters_mark' }),
  feed: row({ n: 'Feed', shape: 'self', range: 6, windupMs: 1200, cdMs: 20000, belowPm: 600, lays: 'feed', healPm: 20, turns: true, counter: 'rend' }),
  thick_skin: row({ n: 'Thick Skin', shape: 'self', range: 6, windupMs: 1200, cdMs: 16000, lays: 'thick_skin', turns: true, counter: 'crack_plate' }),
  hook_swing: row({ n: 'Hook Swing', shape: 'strike', aim: 'front', range: 6, windupMs: 2000, cdMs: 14000, hitPm: 5000, bracePm: 250, turns: true, counter: 'stand_fast' }),
  venom: row({ n: 'Venom', shape: 'group', range: 6, windupMs: 1200, cdMs: 20000, lays: 'venom', tickPm: 150, turns: true, element: 'poison', counter: 'clear_spring' }),
});

const attack = (id, does, learn) => Object.freeze({ id, does, ...learn });
/** What each creature does, in the Bestiary's order: { id (its spell row), does (the effect, one line), kills (how many one hero must have to learn its Counter) }. */
export const FOE_ATTACKS = Object.freeze({
  rat_king: Object.freeze([
    attack('drain_ambush', 'Cannot be hit, then bites from behind', { kills: 1 }),
    attack('sewer_fever', 'Poisons the whole party', { kills: 2 }),
    attack('crushing_lash', 'Heavy damage in front', { kills: 3 }),
  ]),
  rook_poacher: Object.freeze([
    attack('moss_dressing', 'Restores Health', { kills: 1 }),
    attack('dipped_arrows', 'Poisons the whole party', { kills: 2 }),
    attack('the_whistle', 'Calls two Carrion Crows', { kills: 3 }),
  ]),
  chief_coppercap: Object.freeze([
    attack('slag_crust', 'Reduces damage taken', { kills: 1 }),
    attack('polished_cauldron', 'Reflects Ice spells', { kills: 2 }),
    attack('slag_pour', 'Heavy Fire damage to the whole party', { kills: 3 }),
  ]),
  captain_hask: Object.freeze([
    attack('behind_the_file', 'Cannot be hit, then strikes from behind', { kills: 1 }),
    attack('hasks_price', 'Reduces the target\'s healing by 25% and raises the damage it takes by 7%', { kills: 2 }),
    attack('officers_cut', 'Heavy damage to the most wounded hero', { kills: 3 }),
  ]),
  smolder: Object.freeze([
    attack('white_heat', 'Reflects Fire spells', { kills: 1 }),
    attack('turf_slam', 'Heavy damage in front', { kills: 2 }),
    attack('drawn_breath', 'Fire damage, then lowers the party\'s damage', { kills: 3 }),
  ]),
  /* (a Hall is fought on no Risk, so his wins teach one each) */
  lord_krell: Object.freeze([
    attack('to_me', 'Calls two Grave Guards', { kills: 1 }),
    attack('raise_the_colors', 'Raises its own damage by 7%', { kills: 2 }),
    attack('call_the_fire', 'Heavy Fire damage to the whole party', { kills: 3 }),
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
  chief_coppercap_called: Object.freeze({ of: 'chief_coppercap', rows: Object.freeze({
    slag_crust: Object.freeze({ cdMs: 25000 }), polished_cauldron: Object.freeze({ tickPm: 300 }), slag_pour: Object.freeze({ hitPm: 1050 }) }) }),
  /* the clan's (src/data/clan-boss.js): on the scale, so his blow is its room's (danger.js bossBlowPm) and a Broken one is left out (play-rows.js) */
  rat_king_clan: Object.freeze({ of: 'rat_king', rows: Object.freeze({
    drain_ambush: Object.freeze({ hitPm: 1000, windupMs: 4000 }), sewer_fever: Object.freeze({ tickPm: 100 }), crushing_lash: Object.freeze({ hitPm: 1500 }) }) }),
});

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const NONE = Object.freeze([]);
/** Is `id` one of these attacks (a spell row with a Counter)? */
export const isAttack = (id) => typeof id === 'string' && own(FOE_ATTACK_SPELLS, id);
/* the fight being played: true or false, null outside one (a page's window, which reads the account's own) */
let FIGHT = null;
/** Run `fn`, one stretch of a fight whose hunt the server says plays with them (`on`), synchronous: the word stands for that call alone. */
export function withAttacks(on, fn) {
  const was = FIGHT;
  FIGHT = on === true;
  try { return fn(); } finally { FIGHT = was; }
}
/** Are they on at all, here: for everyone, or for the fight being played, or for the account reading a window? */
export const attacksLive = () => ATTACK_SWITCH.live === true || (FIGHT === null ? ATTACK_SWITCH.mine === true : FIGHT);
/** Does creature `kind` use its attacks now: they are on here and it is not one still waiting? */
export const attacksOn = (kind) => attacksLive() && !ATTACK_SWITCH.waiting.includes(kind);
/** The attacks of monster `kind`, in order ([] for one with none, and for every one that is switched off). */
export const attacksOf = (kind) => (attacksOn(kind) && typeof kind === 'string' && own(FOE_ATTACKS, kind) ? FOE_ATTACKS[kind] : NONE);
/** The spell boss `kind` casts faster once enraged (his row's `phases.hasten`), or null: his attacks, while they are on, take that spell's place. */
export const hastenOf = (kind, phases) => (phases && phases.hasten && !attacksOn(kind) ? phases.hasten : null);
/** The creatures with an attack that calls others in (what comes has no home, as a boss's adds: src/core/hunt/leash.js isAdd). */
export const CALLERS = Object.freeze(Object.keys(FOE_ATTACKS).filter((k) => FOE_ATTACKS[k].some((a) => FOE_ATTACK_SPELLS[a.id].calls)));

/** Called monster `kind`'s attacks while the switch is on: { spells, spellRows } to lay over its row, or null for one with none. */
export function callAttacksOf(kind) {
  const c = attacksLive() && typeof kind === 'string' && own(CALL_ATTACKS, kind) ? CALL_ATTACKS[kind] : null;
  if (!c || !attacksOn(c.of)) return null;
  const spells = FOE_ATTACKS[c.of].map((a) => a.id);
  return { spells, spellRows: Object.freeze(Object.fromEntries(spells.map((id) => [id, Object.freeze({ ...FOE_ATTACK_SPELLS[id], ...c.rows[id] })]))) };
}
