// ════════════════════════════════════════════════════════════════════════
// src/data/hunt-sessions.js — HOW A HUNT ENDS, AND WHAT THE PLAYER IS TOLD
// (Hunt Sessions, ruling HR-2026-10-14 §2 "Ending a hunt" / "Return moment";
// Game Designer, lane D)
//
// The settable limits, the fixed order the end checks run in, and every line
// of copy the end card and the timeline show. Copy is a template: `{name}` is
// filled by the renderer from server state, never computed by the client.
// A count that can be 1 has a `one` and an `other` form, so no line ever
// reads "1 times".
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

import { HUNT_STANCES } from './rule-subjects.js';
import { WEAPON_ROLES } from './hunt-roles.js';
import { ACTION_SET_SKIPS } from './abilities.js';

/* Hours is an optional limit, off by default: the bag, stamina and death
   already bound a hunt, and a timer nobody asked for is a hunt that ends for no
   reason. (A death ends the hunt outright, Tyler 2026-10-19: there is no falls
   limit.) */
export const SESSION_LIMITS = Object.freeze({
  hours: Object.freeze({ min: 1, max: 24, default: null }),
  bagLines: 10,
});

/* The `stamina_low` timeline event (master plan row 4, 2026-10-14: it replaces
   `vigour_low`, Vigour no longer touches a hunt) fires once per hunt when the
   stamina pool has this many minutes or fewer left. The server reads it
   through the generated catalogue, so retuning it is this one edit. */
export const STAMINA_LOW_MIN = 60;

/* THE GOLD FLOOR (master plan row 3, 2026-10-14). A shop use never takes the
   character's gold below this: when a charge would, the hunt first sells this
   session's sellable loot to the vendor (COVER), cheapest first; when that is
   not enough the hunt ends `gold_out`. Per action set (default for a new one),
   whole gold in the range. */
export const GOLD_FLOOR = Object.freeze({ min: 0, max: 100000, default: 300 });

/* HUNT SUPPLIES, PER HERO (HUNT_SCREEN_SPEC §3.4 #5-7, §3.7; Tyler 2026-10-16:
   "a hunt never stops for lack of stock", which supersedes the 10-14/10-15
   "the store is never used silently" text this replaced).
     SUPPLY_SOURCE  `mine` (the default): the hero's own carried stack first,
                    free. `store`: the store row for the hunt's tier at store
                    price (a carried line is still spent first).
     ON_EMPTY       `switch` (the default): once the carried line is empty the
                    store takes over, at store price. `end`: an explicit opt-in;
                    an empty carried line ends the hunt `<line>_out`, so
                    heals_out / ammo_out stay in END_ORDER, reachable only here.
   A store use the gold cannot pay (above the GOLD_FLOOR, after sell-to-cover)
   still ends the hunt `gold_out`. Stored in the action set's `options` jsonb
   (hr_action_set_options); the settle re-checks it. */
export const SUPPLY_SOURCE = Object.freeze({ modes: Object.freeze(['mine', 'store']), default: 'mine' });
export const ON_EMPTY = Object.freeze({ modes: Object.freeze(['switch', 'end']), default: 'switch' });

/* THE GATHERING SHARE (Tyler 2026-10-18): the percent of a hunt's time a hero spends
   gathering on the ground (0 = fight only). STORED AND VALIDATED ONLY: INERT until the
   gathering engine lands (a later lane); no engine reads it yet (heroSetup carries it
   as `gatherShare` with `gatherInert: true`, and the settings window says so). */
export const GATHER_SHARE = Object.freeze({ min: 0, max: 100, default: 0, inert: true });

/* THE ACTION SET'S OPTIONS, ONE JSON OBJECT (architecture contracts S4; spec
   §3.7 per-hero settings). An action set is keyed (user, slot, preset), so
   "per hero" is per character. hr_action_set_options(slot, preset, p_opts,
   idem) validates every key against the generated hr_hunt_set_options row it
   names and stores the set in player_action_sets.options; a new option is a
   row here, never a new RPC signature, column or client-baseline row. Refused,
   never clamped; a key sent as null goes back to its default. An absent key
   reads its default in the engine: for target_mode, stance, distance and chase
   the role's (rule-subjects.js ROLE_DEFAULTS) for the party standing in the
   world at each boundary (src/core/hunt/roles.js settingsOf); `default` below
   for the rest.
     target  a mode of hr_hunt_target_modes
     limit   an integer inside the hr_hunt_limits `<limit>_min` / `_max` pair
     enum    one of `values`
     bool    true or false */
export const ACTION_SET_OPTIONS = Object.freeze({
  /* abilities.js ACTION_SET_SKIPS: what each set skips. */
  action_set: Object.freeze({ kind: 'enum', values: Object.freeze(Object.keys(ACTION_SET_SKIPS)), default: 'hunt' }),
  target_mode: Object.freeze({ kind: 'target' }),
  stance: Object.freeze({ kind: 'enum', values: Object.freeze(Object.keys(HUNT_STANCES)) }),
  distance: Object.freeze({ kind: 'limit', limit: 'distance' }),
  chase: Object.freeze({ kind: 'bool' }),
  /* The role pick. Since Tyler's 2026-10-19 ruling (wand = Mage, staff = Healer) no weapon plays two
     roles, so every weapon ignores it (roleForWeapon); the option and its role_pick plumbing are a cut
     still owed (CORE_MODEL.md §11). */
  role: Object.freeze({ kind: 'enum', values: WEAPON_ROLES.staff }),
  /* (food_below_pct / drink_below_pct, the old eat-at and drink-at, are RETIRED (Tyler 2026-10-23, audit c24): when
     to eat or drink is the slot's own conditions, one source; a new food or drink slot starts at
     consumables.js CONSUMABLE_RULES' thresholds, written on it.) */
  supply_source: Object.freeze({ kind: 'enum', values: SUPPLY_SOURCE.modes, default: SUPPLY_SOURCE.default }),
  on_empty: Object.freeze({ kind: 'enum', values: ON_EMPTY.modes, default: ON_EMPTY.default }),
  gold_floor: Object.freeze({ kind: 'limit', limit: 'gold_floor' }),
  /* (Density is NOT an option (rulings H4): it is the hero's pick per ground, hunt_density, written by
     hr_hunt_density_set and frozen on the instance at hunt start; 2026-11-17-hunt-density-home.sql.) */
  /* GATHER_SHARE: stored, inert. */
  gather_share: Object.freeze({ kind: 'limit', limit: 'gather_share', default: GATHER_SHARE.default }),
});

/* THE VALUE BOUND'S HEADROOM (Security GO item 3, 2026-10-15). A settle's
   gold, XP and drops are bounded server-side by K x the catalogue maximum per
   kill (hr_hunt_kill_bounds, generated from src/data/monsters.js): gold by the
   kill's top gp roll, XP by the most a kill can teach (every HP of damage at the
   fallback route's rate, plus the kill XP), a drop by the rows that name it. A
   BLAST RADIUS, not balance: it absorbs every multiplier (gold find, XP perks
   and buffs, rested) so honest play never meets it, and stops a compromised or
   buggy engine minting more than a few times what K kills can be worth. */
export const VALUE_HEADROOM = 3;

/* WHAT AN AUTOMATIC END SENDS A CHARACTER WITH NOTHING ELSE TO DO BACK TO: NOTHING (live v0.2.11,
   2026-10-20). A hunt end resumes only an activity the player chose; a character that never chose one goes
   idle in town. (It was fishing the Shrimp Spot, started invisibly for heroes that never fished.) null = no
   column default on player_state.last_activity_*. */
export const DEFAULT_RESUME = null;

/* SELL-TO-COVER: WHAT A HUNT MAY SELL TO KEEP THE SHOP PAID (master plan row 3;
   narrowed by the Master Design Reference §8 review, 2026-10-15). Auto-sell is
   OPT-IN and touches JUNK ONLY: an item must carry `junk: true` in
   src/data/items.js — never bones (the Hearth's fuel), never a creature product a future
   imbuement may need, never equipment, never a packed supply or a shop
   supply's partner. No item is flagged junk today, so sell-to-cover is INERT
   until the loot-rules lane (M4) flags its first row. Only units THIS session
   looted, still in the bag, are ever sold (hr_hunt_apply §5b); the price is the
   vendor's own (hr_hunt_vendor_value). The generator lists them as
   hr_hunt_cover_items. */
export function coverSellable(item, isSupply) {
  if (!item || typeof item !== 'object') return false;
  if (item.slot || item.type === 'weapon' || item.type === 'armor' || item.type === 'jewelry') return false;
  if (isSupply) return false;
  return item.junk === true;
}

/* THE PRICE OF A DEATH (Tyler 2026-11-09: "Death needs to be more than 2% I
   think, and losing a level should be possible" + "A flat share of exp that is
   reduced with blessings"; the designer's share, PRIORITY_BOARD "2026-11-09
   Death share and alt price"). A death ends the hunt and costs:
     Level   this fraction of the character's TOTAL Level XP. It CAN take a
             Level, and never goes below Level 1 (a share of a total never
             reaches zero);
     skills  every combat skill (src/data/skills.js DEATH_SKILLS) loses the same
             fraction of its progress toward its next level, never a level.
   Blessings (src/data/blessings.js) remove a share of both. One public formula,
   nothing keyed on a ground: XP lost = total Level XP x DEATH_XP_LOSS x (1 - the
   Blessings' cut). The server reads it as the hr_hunt_limits row
   `death_xp_permille` (the generator refuses a fraction that is not a whole
   permille). */
export const DEATH_XP_LOSS = 0.06;

/* THE DEATH IN HOURS (lane/level-costs, 2026-11-22; 04-math-strategy.md section 5 deathHours; Tyler 2026-11-22: a per-hero cost reads
   the hero's LEVEL). A death's Level XP is the LESSER of the share above and DEATH_HOURS reference hours of progress at the hero's Level
   (action-rules.js levelHourXp). The share binds to Level 63 (a young hero never falls back to Level 1), the hours from 64 (the same
   weight at every Level). 7.5 was parity with the share at Level 60 on the hours table the stances were measured on (12-targets.md
   C-4); core-model.js LEVEL_HOURS (lane/formula-overhaul) moved parity to Level 63, the lever held at 7.5. Server copy:
   hr_level_costs.death_hours_pm (tools/gen-level-costs.mjs), bound hr_death_xp_mode_max. LEVER level.death-hours, a starting value. */
export const DEATH_HOURS = 7.5;

/* The Analyzer keeps a character's last this-many hunts (ruling §2); an older
   ended hunt, its bag lines, tally and timeline are pruned when a new one
   starts. Its ledger rows are never touched: player_ledger is append-only. */
export const SESSIONS_KEPT = 20;

/* THE ANALYZER'S RATE WINDOW (designer ruling 2026-10-21): until a session has
   this much wall time the server sends no rate (per_hour, every eta: null), so
   a minute of store food never reads as -100k/h. The server's rule is
   hr_hunt_stats_of `p_wall_h * 60 >= 10` (2026-11-06-hunt-analyzer-min-window.sql,
   pinned equal by tests/hunt-core/hunt-data.mjs); the client only says when. */
export const ANALYZER_RATE_AFTER_MS = 10 * 60000;

/* STAMINA (Tyler 2026-10-14: "steal the stamina system, 1:1 like Huntera,
   keep it simple"; Tyler 2026-11-22: the hunting day is 10 h free, 12 h premium). One pool per
   character, in ms: it DRAINS 1:1 on every swing interval a hunt session spends
   hunting, and RESTS BACK 1:1 at every other instant — walking out,
   in town, not in a hunt at all — never past the character's CAP:
   `premium` while player_state.premium_until is ahead of the instant it rests
   to, `free` otherwise (hr_stamina_of). A lapse never removes banked stamina:
   a pool above the free cap stays, and only stops resting until it is below
   it. At 0 the hunt ends `stamina` at its next swing boundary. Server-owned
   (player_state.stamina_ms / stamina_at; the generated limits rows
   `stamina_free_min` / `stamina_premium_min`); the client renders
   hr_state_of's `stamina`. ONE source: src/data/premium.js does not restate
   it. A bought hunting block (src/data/time-blocks.js) is the only other writer. */
export const STAMINA_MAX_MS = Object.freeze({ free: 10 * 3600000, premium: 12 * 3600000 });

/* Checked in this order on every swing; the first that holds ends the hunt.
   Stamina sits where Vigour stood (Vigour ends no hunt — designer ruling,
   2026-10-14 loop check). `died` (Tyler 2026-10-19): the hero was killed; the
   hunt ends at the next boundary and the hero is back in town with full HP and
   mana. `party_member_died` / `party_member_left` (THE PARTY'S ONE RULE,
   1093-party-rule.sql): another member's party hunt ended (it died / it ended for
   any other reason) and the party says All come home (its leader's line): this hero
   is paid up to that boundary and goes home; under The rest hunt on it hunts on.
   `runes_out` (Tyler 2026-11-08, RUNE SUPPLY PER SLOT): a spell's slot set to "Leave the hunt" came to cast
   with none of the runes the player ticked on it left (src/core/hunt/abilities.js runeFor).
   `gold_out` (Tyler, 2026-10-14): an NPC basic supply
   the purse cannot pay ends the hunt at the next boundary. `rule` (Tyler
   2026-10-18, the action engine): one of the hero's own stop rules held for its
   hold time (src/core/hunt/conditions.js checkStopRules). The server reads
   `no_fight` (designer 2026-10-31: a hero must not sit in a hunt it can't fight in; players' archers "hunted" for
   hours with 0 kills while the store spent 4,500-8,746 gp): nobody in the instance has landed a blow on a monster or
   killed one for NO_FIGHT_END_MIN (combat-sim.js, the world's `fightAt`). The server reads
   this list as hr_hunt_end_reasons and as hunt_sessions.end_reason's CHECK
   (tools/gen-hunt-sessions.mjs). */
/* `floor_time` (the Burning Tower, src/core/hunt/tower.js; the board's §2 "Three minutes a floor, ten on a landing"): the room of the floor
   standing was not cleared in its time, and the climb ends for everyone in it. Beside `boss_time`, the other room's limit. */
/* `outgrown`: the hero's Level stands at its ground's endsAtLevel (hunt-grounds.js) or over, and so does every hero's still hunting beside it. Ahead of the supply and clock ends, so
   the end card names the next ground rather than "Out of stamina" on the same swing. Proven by 2027-05-28-cellar-outgrown.sql. */
/* `bag_full` (lane/b-bag-cap, 2026-11-29; audit pass 2 B-05; the redesign's rule, docs/design/redesign/10-premium.md section 4: "a full
   bag can end a hunt"): a hunt's loot never takes a hero's bag past its cap (player_state.bank_cap, counted in kinds). A drop of a kind
   the bag holds always lands. A new kind lands while the bag has a free space, counting the hunt bag's supply lines that come home with
   it. The drop that takes the last space, or finds none (left on the ground), ends that hero's hunt at its next boundary
   (src/core/member.js addItem, a flag of the span like gold_out). An automatic end, so it resumes. Proven by 1094-bag-full-ends-hunt.sql. */
/* `no_kills` (B-08): no monster in the hero's world died for NO_KILL_END_MIN (combat-sim.js `killAt`). Proven by 1096-no-kills.sql. */
/* `fell_back` (BR-1, 12-targets 15.2; Tyler's RD-Q3 a): a boss room on Careful or Steady turned the party back (src/core/hunt/room-fall.js): a loss
   for everyone, no XP lost, Blessings kept, the fight's stamina and a hall's key spent. */
/* THE TWO ENDS A TRAINING SESSION'S OWN LIMITS WRITE (the training limits; hr_training_start p_stop). `target_level`: the trained skill reached the
   level the player asked for, at the first swing boundary its stored XP says so (src/core/hunt/training.js trainingReads), or at an hour's first
   instant, before that hour is paid (hr_training_hour). `gold_reserve`: the next hour's fee would leave less gold than the player asked to keep, so
   it is not charged; only the server knows the purse at that instant, so the engine never says it. The limit of hours is `hours`, the word it is. */
export const END_ORDER = Object.freeze(['died', 'fell_back', 'boss_felled', 'party_member_died', 'party_member_left', 'outgrown', 'heals_out', 'ammo_out', 'runes_out', 'gold_out', 'gold_reserve', 'bag_full', 'rule', 'stamina', 'target_level', 'hours', 'boss_time', 'floor_time', 'left', 'changed', 'no_fight', 'no_kills', 'server']);

/* THE ENDS THAT NEVER SEND THE PARTY HOME (game designer, lane/bag-full-party, 2026-12-05; QA pass 18 P1-1: one hero's bag at 100 of 100
   sent four heroes home 53 minutes into a day, "Waited in town: 23 h 6 min"; and the Coordinator's newcomer audit of v0.3.1: one Bold death
   while away sent four home too). Under either party rule the hero goes home with its own end and the rest hunt on
   (src/core/combat-sim.js cascadeFrom):
     bag_full  a chore, never the party's end
     died      the redesign's rule (12-targets 2.4): one hero dies on Bold, so the rest finish the hunt one Risk safer (danger.js RISKS
               afterDeath); a death decides nothing for the living, and only Bold can die (CLAUDE.md §6)
   All come home answers what the company runs out of: stamina, supplies, gold and a stop rule. A ground outgrown ends for the whole party at
   once, when its last hero reaches the exit (src/core/combat-sim.js readLevels). A boss room stays one
   fight: there these ends are everyone's. */
export const ENDS_ALONE = Object.freeze(['bag_full', 'died']);

/* A LEAVE PULLS OUT ONLY ITS HERO (lane/leave-one-hero, 2026-12-08: one hero's Leave sent its whole party home): under either party rule,
   a boss room included, the rest hunt on until the last one leaves (src/core/combat-sim.js cascadeFrom). `left`: a Leave, a kick, the GM's
   stop; `changed`: a change of ground. */
export const LEAVES_ALONE = Object.freeze(['left', 'changed']);

/* A BAG READS NEARLY FULL at this share of its spaces, in permille (the designer's 80 of 100): Enter's ask, the hero's checklist, the
   tutorial's Storage card and the town crier's line (lane/bag-full-party: one number, read by all four). */
export const BAG_NEAR_FULL_PM = 800;

/* THE NO-FIGHT SPAN, in hunt minutes (the server reads it as hr_hunt_limits.no_fight_min). MEASURED on the real settle,
   every ground at its floor, solo and as a party with a Healer (tests/hunt-core/no-fight.mjs quiet-gaps): the longest
   quiet stretch of a hunt that is fighting stays well under it (respawns, walks, a wiped pocket), so only a hero who
   cannot fight ever reaches it. */
export const NO_FIGHT_END_MIN = 10;

/* THE NO-KILL SPAN, hunt minutes (hr_hunt_limits.no_kill_min; the designer's B-08). RAISED 15 -> 90 by its own rule (a real gap raises
   the dial, never a ground): with the end off, every open ground at its floor (LOW kit, played bars, the four and each style alone, each
   stance, 3 h; tools/balance-program/redesign/kill-gaps.mjs), a hunt that kills waits up to 39 min between kills (Krell's Hold's four on
   Careful, 4 seeds), a start-bar four up to 71 min. The stalls set it (CONFLICTS 2026-11-29 lane/no-kills): fixed, it can come down. */
export const NO_KILL_END_MIN = 90;

/* WHICH ENDS SEND THE CHARACTER BACK TO WHAT THEY WERE DOING (Tyler
   2026-10-14): every AUTOMATIC end. A hunt the player left or changed is the
   player's own choice and resumes nothing. After the walk home the server
   points the character at its last non-hunt activity
   (player_state.last_activity_kind / _id), if that is still allowed; else
   idle in town. A data row so Huntera-style combat training can take its
   place later without touching the settle. Gathering spends nothing and
   resumes as it was. A BENCH RESUMES FOR THE COUNT IT HAD LEFT WHEN THE HUNT
   STARTED (Tyler 2026-11-15, 2027-04-24-bench-resume.sql; it replaces his
   2026-10-31 "bench jobs dont"): only a bench that was running at Enter, for
   the smaller of its own count and what the bag plus Storage could make then
   (player_state.last_activity_left), so never the hunt's loot. */
export const RESUME_AFTER_END = Object.freeze(['died', 'fell_back', 'boss_felled', 'party_member_died', 'party_member_left', 'outgrown', 'heals_out', 'ammo_out', 'runes_out', 'gold_out', 'gold_reserve', 'bag_full', 'rule', 'stamina', 'target_level', 'hours', 'boss_time', 'floor_time', 'no_fight', 'no_kills', 'server']);

/* The non-hunt activity kinds a character's "last activity" may name. `training`
   is RESERVED for the combat redesign (train a chosen combat skill in town while
   stamina refills): stored and resumed by name the day it exists, refused until
   then (it has no catalogue rows). What each kind remembers at Enter and does at
   the end is one arm of hr_activity_left and of hr_resume_plan (the same file). */
export const RESUMABLE_KINDS = Object.freeze(['gather', 'artisan', 'training']);

/* The end card: a title, then the reason in one plain sentence. */
export const END_CARD_COPY = Object.freeze({
  title: 'Hunt over',
  again: 'Hunt again',
  details: 'Details',
  againShort: 'Not enough {item}: {have}/{need}',
  /* The death cost this much XP in all (DEATH_XP_LOSS), summed by the
     renderer from the `death` event's server-stated `xp_lost`. */
  xpLost: Object.freeze({ one: 'Death cost: 1 XP', other: 'Death cost: {n} XP' }),
  /* After an automatic end the character walks home and picks up what it was
     doing; `{activity}` is the server's own name for it ("fishing at Shrimp
     Spot"), drawn from the `ended` event's `resume`. */
  resumed: Object.freeze({ one: 'Back in town and {activity} again.' }),
});

export const END_REASON_COPY = Object.freeze({
  /* `{name}` the character, `{ground}` the hunt's name, both from the server. */
  died: Object.freeze({ one: '{name} died in {ground} and is back in town.' }),
  /* a boss room on Careful or Steady (src/core/hunt/room-fall.js): a label, like boss_time */
  fell_back: Object.freeze({ one: 'You retreated before the boss was defeated.' }),
  /* CALL OUT (src/data/boss-calls.js): the kill and the limit. A death is `died` / `party_member_died`, as anywhere. */
  boss_felled: Object.freeze({ one: 'Boss defeated in {ground}. Your new title is in Character, under Titles.' }),
  boss_time: Object.freeze({ one: 'Time ran out before the boss was defeated.' }),
  /* THE BURNING TOWER (the board's §2: "Three minutes a floor, ten on a landing. Then the climb ends"): a label, like boss_time. */
  floor_time: Object.freeze({ one: 'Time ran out before the floor was cleared.' }),
  /* LEAVE TOGETHER (Tyler 2026-10-22): `{member}` the party member whose hunt ended first (the server's
     hunt.session.end_by; "A party member" when it cannot say), `{name}` this hero. */
  party_member_died: Object.freeze({ one: 'Your party returned to town. {member} died.' }),
  party_member_left: Object.freeze({ one: 'Your party returned to town. {member} left the hunt.' }),
  /* the ground's endsAtLevel reached (src/data/hunt-grounds.js): a label, like the others */
  outgrown: Object.freeze({ one: 'Ground outgrown' }),
  heals_out: Object.freeze({ one: 'Out of healing food' }),
  ammo_out: Object.freeze({ one: 'Out of {item}' }),
  runes_out: Object.freeze({ one: 'Out of runes' }),
  /* one reason everywhere a gold_out end is said (QA pass 7: a toast said Out of supplies, the summary Out of gold for supplies) */
  gold_out: Object.freeze({ one: 'You\'re down to the gold you wanted to keep.' }),
  /* a training session's own limits (hr_training_start p_stop): labels, like the others */
  gold_reserve: Object.freeze({ one: 'Stopped to keep the Gold Reserve' }),
  target_level: Object.freeze({ one: 'Target Level reached' }),
  /* the bag's last space taken (src/core/member.js addItem): a label, like the others */
  bag_full: Object.freeze({ one: 'Bag full' }),
  rule: Object.freeze({ one: 'Stop rule met' }),
  stamina: Object.freeze({ one: 'Out of stamina' }),
  hours: Object.freeze({ one: 'Time limit reached: 1h', other: 'Time limit reached: {n}h' }),
  left: Object.freeze({ one: 'Left the hunt' }),
  changed: Object.freeze({ one: 'Moved on to {hunt}' }),
  no_fight: Object.freeze({ one: `No hits in ${NO_FIGHT_END_MIN}m. Check your weapon, ammo and Action Bar.` }),
  no_kills: Object.freeze({ one: `No kills in ${NO_KILL_END_MIN}m. Try an easier ground.` }),
  server: Object.freeze({ one: 'The game had to stop this hunt. You keep everything you earned.' }),
});

/* The "since you last looked" strip and the timeline. The time of each line
   is drawn by the renderer from the event's server timestamp. */
export const TIMELINE_COPY = Object.freeze({
  heading: 'Since last visit',
  empty: 'Nothing new',
  /* Shown under a `death` line whose server-stated `xp_lost` is above 0. */
  xpLost: Object.freeze({ one: 'Lost 1 XP.', other: 'Lost {n} XP.' }),
});

export const EVENT_COPY = Object.freeze({
  entered: Object.freeze({ one: 'Set out for {hunt}.' }),
  level_up: Object.freeze({ one: 'Reached {skill} level {level}.' }),
  rare_drop: Object.freeze({ one: 'Rare drop: {item}.' }),
  death: Object.freeze({ one: 'Killed by {monster}.' }),
  slot_dry: Object.freeze({ one: 'Ran out of {item}.' }),
  stamina_low: Object.freeze({ one: 'Stamina low: about 1 minute left', other: 'Stamina low: about {n} minutes left' }),
  /* Sell-to-cover: loot sold to the vendor so the shop could be paid. */
  cover: Object.freeze({ one: 'Sold 1 item to pay for supplies', other: 'Sold {n} items to pay for supplies' }),
  ended: Object.freeze({ one: 'Hunt over: {reason}' }),
});
