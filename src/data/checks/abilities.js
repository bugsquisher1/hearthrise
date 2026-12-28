// src/data/checks/abilities.js: the row checks of src/data/abilities.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { SUPPLIES } from '../supplies.js';
import { HUNT_TUNING } from '../hunt-tuning.js';
import { isElement } from '../elements.js';
import { ITEMS } from '../items.js';
import { isRune, runeTierOf, RUNE_TIERS } from '../runes.js';
import { shapeProblem } from '../shape-kinds.js';
import { FIST_LINE } from '../fists.js';
import { MONSTER_ROLES } from '../monster-roles.js';
import { AURAS } from '../auras.js';
import { STATUSES } from '../statuses.js';
import { SPIRIT_BLADES } from '../spirit-blades.js';
import { ULTIMATE_MS, ABILITY_LANES, DISCIPLINES, DISCIPLINE_IDS, ABILITY_TYPES, ABILITY_RULES, ABILITIES, AREA_TARGETS, landsBlow, heals, shells, areaSpec, countersOf, DISCIPLINE_SKILL } from '../abilities.js';

/* a line no player meets (the wraps sample, src/data/fists.js): it plays the shield's free strike and has no Counter */
const HIDDEN_LINES = Object.freeze([FIST_LINE.family]);

/* 'aura': a move that is never cast, on while slotted (src/data/auras.js: its `aura` row; src/core/hunt/auras.js) */
const TARGETS = ['taunt', 'mark', 'enemy', 'area', 'line', 'ring', 'self', 'ally', 'party', 'aura'];

/* The targets that land damage on monsters. */
const DAMAGING = Object.freeze(['enemy', ...AREA_TARGETS]);

/* THE NUMBER FIELDS (the header's spell rule): what a cast lands, each read off its caster as castAmount reads it. */
const NUMBER_FIELDS = Object.freeze(['hitPm', 'healPm', 'shieldPm', 'healHpPm']);

/** Every problem with the table (or `rows`, a table of the same shape: a test plants a defective row), as strings. Empty = valid. */
export function validate(rows = ABILITIES) {
  const out = [];
  const step = HUNT_TUNING.stepMs;
  for (const [lane, ms] of Object.entries(ABILITY_LANES)) if (!Number.isInteger(ms) || ms <= 0 || ms % step) out.push('lane ' + lane + ' ' + ms + ' ms is not a whole number of sub-steps');
  for (const [d, row] of Object.entries(DISCIPLINES)) if (!/^[a-z_]{1,32}$/.test(d) || !['melee', 'ranged', 'magic'].includes(row.skill)) out.push('discipline ' + d + ': a [a-z_] id leveling on melee, ranged or magic');
  const per = Object.fromEntries(DISCIPLINE_IDS.map((d) => [d, 0]));
  for (const r of Object.values(rows)) {
    const bad = (m) => out.push(r.id + ': ' + m);
    if (!ABILITY_LANES[r.lane]) bad('unknown lane ' + r.lane);
    if (!TARGETS.includes(r.target)) bad('unknown target ' + r.target);
    if (!ABILITY_TYPES.includes(r.type)) bad('type names one of ABILITY_TYPES');
    if (r.counter !== undefined && r.counter !== true) bad('counter is true or absent');
    /* A PAIR: a late row and an early one of every weapon type it has (a sample may give the early one to another too) and of its type, each in one pair at most, the early one with none of its own. */
    if (r.pair !== undefined) {
      const o = rows[r.pair];
      if (!o || o === r || o.pair !== undefined || o.type !== r.type || !r.disciplines.every((d) => o.disciplines.includes(d)) || !(r.tree !== undefined || r.unlock > (o.unlock || 1))) bad('pair names an early row of its weapon type and its type, unlocked before it');
      if (Object.values(rows).some((x) => x !== r && x.pair === r.pair && x.tree === r.tree)) bad('pair ' + r.pair + ' is another row\'s too');
    }
    /* A TALENT TREE'S BIG MOVE: beside a pair (one of each tree a pair; two trees of one weapon may each teach one), unlocked by its tree alone. */
    if (r.tree !== undefined && (typeof r.tree !== 'string' || r.pair === undefined || r.unlock !== undefined || r.takes !== undefined)) bad('tree names a Talent Tree, on a row with a pair and no unlock of its own');
    if (r.tree !== undefined && r.cdMs !== ULTIMATE_MS) bad('an Ultimate Ability is ready again after ULTIMATE_MS, as every one is');
    const permille = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
    if (r.calls !== undefined && (!(Number.isInteger(r.calls) && r.calls >= 1 && r.calls <= 4) || !landsBlow(r) || r.target !== 'enemy')) bad('calls is 1..4 blows an ally, on a blow at one enemy');
    if (r.fells !== undefined && !(r.fells && r.target === 'enemy' && r.topplesMs && permille(r.fells.r, 1, 2) && permille(r.fells.restPm, 1, 1000))) bad('fells is { r: 1..2 tiles, restPm }, on a blow at one enemy with topplesMs');
    if (r.fuses !== undefined && !(r.fuses && r.target === 'area' && r.status === 'fused' && permille(r.fuses.r, 1, 2) && permille(r.fuses.hitPm, 1, 10000) && permille(r.fuses.steps, 1, 12))) bad('fuses is { r: 1..2 tiles, hitPm, steps }, on an area that leaves the lit arrow');
    if (r.leap !== undefined && !(r.leap && r.target === 'enemy' && r.reach === r.leap.reach && permille(r.leap.r, 1, 3) && permille(r.leap.landMs, 1, 2000) && permille(r.leap.turnsMs, 1, 10000) && permille(r.leap.sharePm, 1, 1000))) bad('leap is { reach (the row\'s own), r: 1..3 tiles, landMs, turnsMs, sharePm }, on a blow at one enemy');
    if (r.wave !== undefined && !(r.wave && r.target === 'party' && permille(r.wave.r, 1, 8) && permille(r.wave.far, 0, 4) && permille(r.wave.sharePm, 1, 2000) && permille(r.wave.ms, 1, 2000))) bad('wave is { r, far: 0..4 tiles, sharePm, ms }, on a party heal');
    if (r.blazes !== undefined && !(STATUSES[r.blazes] && STATUSES[r.blazes].kindles && r.element === 'ember')) bad('blazes is a status that kindles, on a fire blow');
    if (r.topplesMs !== undefined && (!(Number.isInteger(r.topplesMs) && r.topplesMs > 0) || !landsBlow(r))) bad('topplesMs is a time, on a blow');
    if (r.shownMs !== undefined && (!(Number.isInteger(r.shownMs) && r.shownMs > 0) || r.tree === undefined)) bad('shownMs is a time in the air, on a Talent Tree\'s own ability');
    if (r.rescues !== undefined && !(r.rescues === true && r.target === 'ally' && r.allyStatus && r.whenBelowPct)) bad('rescues is true on an ally row with an allyStatus and a line');
    if (r.spendsSaved !== undefined && !(Number.isInteger(r.spendsSaved) && r.spendsSaved > 0 && landsBlow(r) && r.target === 'area' && Number.isInteger(r.savedLeast) && r.savedLeast > 0)) bad('spendsSaved is a permille on an area blow that waits for savedLeast');
    if (r.drains !== undefined && !(Number.isInteger(r.drains) && r.drains > 0 && landsBlow(r) && AREA_TARGETS.includes(r.target))) bad('drains is a permille on a shape that lands blows');
    if (r.drinksPm !== undefined && !(r.drains && permille(r.drinksPm, 1, 200))) bad('drinksPm is 1..200, beside drains');
    if (r.hexes !== undefined && !(r.hexes === true && r.target === 'enemy' && r.status !== undefined && !landsBlow(r))) bad('hexes is true, on a status laid on one enemy');
    if (r.slams !== undefined && !(r.slams && r.target === 'enemy' && permille(r.slams.r, 1, 3) && permille(r.slams.restPm, 1, 1000) && permille(r.slams.turnsMs, 1, 10000) && r.reach && r.topplesMs)) bad('slams is { r: 1..3 tiles, restPm, turnsMs }, on a blow with a reach and topplesMs');
    if (r.rams !== undefined && !(r.rams === true && r.target === 'line' && r.topplesMs)) bad('rams is true, on a line with topplesMs');
    if (r.rides !== undefined && !(permille(r.rides, 1, 10000) && r.target === 'enemy' && r.reach && r.topplesMs && r.shownMs)) bad('rides is the ms its target turns on the caster, on a blow at one enemy with a reach, topplesMs and shownMs');
    if (r.lures !== undefined && !(r.lures && permille(r.lures.r, 1, 4) && permille(r.lures.hitPm, 1, 5000) && r.target === 'area' && r.status === 'lured')) bad('lures is { r: 1..4 tiles, hitPm }, on an area that lays lured');
    if (r.kegs !== undefined && !(r.kegs && permille(r.kegs.r, 1, 4) && permille(r.kegs.hitPm, 1, 5000) && r.target === 'enemy' && r.status === 'keg')) bad('kegs is { r: 1..4 tiles, hitPm }, on a blow at one enemy that lays keg');
    if (r.carries !== undefined && !(permille(r.carries, 1, 8) && r.target === 'enemy' && landsBlow(r))) bad('carries is 1..8 tiles, on a blow at one enemy');
    /* A row takes over from a move its own weapon no longer holds, and one row a weapon does. */
    if (r.takes !== undefined && (typeof r.takes !== 'string' || r.takes === r.id || Object.values(rows).some((o) => o !== r && o.disciplines.some((d) => r.disciplines.includes(d)) && (o.id === r.takes || o.takes === r.takes)))) {
      bad('takes names a move its weapon no longer holds, each taken over once a weapon');
    }
    if (r.few !== undefined && !(r.few && permille(r.few.n, 1, 7) && permille(r.few.pm, 1001, 3000) && landsBlow(r))) bad('few is { n: 1..7 monsters, pm: 1001..3000 } on a row that lands blows');
    if (r.vsStatus !== undefined && !(r.vsStatus && Object.prototype.hasOwnProperty.call(STATUSES, r.vsStatus.status) && permille(r.vsStatus.pm, 1001, 3000) && landsBlow(r))) bad('vsStatus is { status, pm: 1001..3000 } on a row that lands blows');
    if (r.low !== undefined && !(r.low && permille(r.low.pct, 1, 99) && permille(r.low.pm, 1001, 3000) && landsBlow(r))) bad('low is { pct: 1..99 of the target\'s health, pm: 1001..3000 } on a row that lands blows');
    if (r.turnsMs !== undefined && !(r.target === 'enemy' && Number.isInteger(r.turnsMs) && r.turnsMs > 0 && r.turnsMs % step === 0 && landsBlow(r))) bad('turnsMs is whole sub-steps on a row that hits one monster');
    if (r.keeps !== undefined && !(r.keeps === true && r.turnsMs)) bad('keeps is true beside turnsMs');
    if (r.stunMs !== undefined && !(r.target === 'enemy' && Number.isInteger(r.stunMs) && r.stunMs >= STATUSES.stunned.durationMs && r.stunMs % step === 0)) bad('stunMs is whole sub-steps, at least a Stun, on a row that takes one monster');
    if (r.tossMs !== undefined && !(r.target === 'enemy' && Number.isInteger(r.tossMs) && r.tossMs > 0 && landsBlow(r))) bad('tossMs is a time in the air on a row that hits one monster');
    if (r.spreads !== undefined && !(r.target === 'enemy' && permille(r.spreads, 1, r.copies ? 5 : 3) && landsBlow(r))) bad('spreads is 1..3 tiles (5 for one that copies) on a row that hits one monster');
    if (r.turns !== undefined && !(r.turnsMs && permille(r.turns, 2, 3))) bad('turns is 2..3 monsters beside turnsMs');
    if (r.reach !== undefined && !(r.target === 'enemy' && permille(r.reach, 2, 7)) && !(r.rescues && permille(r.reach, 2, 7))) bad('reach is 2..7 tiles on a row that takes one monster');
    if (r.drags !== undefined && !(r.reach && permille(r.drags, 1, 4) && landsBlow(r))) bad('drags is 1..4 monsters on a row with a reach that lands blows');
    if (r.hooks !== undefined && !(r.hooks === true && r.reach && !r.drags && landsBlow(r))) bad('hooks is true on a row with a reach that lands blows and drags nothing');
    if (r.links !== undefined && !(r.target === 'enemy' && permille(r.links, 1, 6) && STATUSES[r.status] && STATUSES[r.status].linkPm)) bad('links is 1..6 tiles on a row whose status chains (linkPm)');
    /* (SPIRIT BLADES: how many leave and for how long; the ones that come home; the shapes only a blade flies) */
    if ((r.blades !== undefined || r.awayMs !== undefined) && !(permille(r.blades, 1, SPIRIT_BLADES.count) && Number.isInteger(r.awayMs) && r.awayMs > 0 && r.awayMs % step === 0 && r.disciplines.join() === SPIRIT_BLADES.key)) bad('blades is 1..' + SPIRIT_BLADES.count + ' beside a whole awayMs, on Spirit Blades alone');
    if (r.recalls !== undefined && !(r.recalls === true && r.blades === undefined && r.disciplines.join() === SPIRIT_BLADES.key)) bad('recalls is true on a Spirit Blades row that sends none');
    if (r.holds !== undefined && !(r.holds === true && r.blades)) bad('holds is true on a row that sends blades');
    if (r.perBlade !== undefined && !(r.perBlade === true && r.recalls && landsBlow(r))) bad('perBlade is true on a row that recalls and lands blows');
    if (r.returns !== undefined && !(r.returns === true && r.blades && AREA_TARGETS.includes(r.target) && landsBlow(r))) bad('returns is true on a shape a blade flies');
    if (r.darts !== undefined && !(r.darts === r.blades && r.reach && landsBlow(r))) bad('darts is its blades, on a row with a reach that lands blows');
    if (r.lends !== undefined && !(r.lends === true && r.blades && r.target === 'party' && r.allyStatus)) bad('lends is true on a party row with blades and an allyStatus');
    if (r.hastens !== undefined && !(r.hastens && rows[r.hastens.move] && Number.isInteger(r.hastens.ms) && r.hastens.ms > 0 && r.hastens.ms % step === 0 && AREA_TARGETS.includes(r.target))) bad('hastens is { move, ms } on a shape');
    if (r.opens !== undefined && !(permille(r.opens, 1, 1000) && landsBlow(r))) bad('opens is a whole permille 1..1000 on a row that lands blows');
    if (r.selfStatus !== undefined && !(r.target === 'self' && Object.prototype.hasOwnProperty.call(STATUSES, r.selfStatus))) bad('selfStatus is a statuses.js id on a self row');
    if (r.allyStatus !== undefined && !(['ally', 'party'].includes(r.target) && Object.prototype.hasOwnProperty.call(STATUSES, r.allyStatus))) bad('allyStatus is a statuses.js id on an ally or a party row');
    if (r.patch !== undefined && !((AREA_TARGETS.includes(r.target) || r.leap) && landsBlow(r) && STATUSES[r.patch] && STATUSES[r.patch].ground)) bad('patch is a ground status on a shape that lands blows');
    if (r.fx !== undefined && !(heals(r) && Object.keys(r.fx).every((k) => ['hotAll', 'hotMs', 'cleanse'].includes(k)))) bad('fx is a heal row\'s hotAll, hotMs and cleanse');
    if (!Number.isInteger(r.cdMs) || r.cdMs <= 0 || r.cdMs % step) bad('cdMs is not a whole number of sub-steps');
    for (const k of ['mana', 'ammo', 'magicXpMult']) if (!Number.isInteger(r[k]) || r[k] < 0) bad(k + ' must be an integer >= 0');
    for (const d of r.disciplines) { if (!(d in per)) bad('unknown discipline ' + d); else if (!r.universal) per[d]++; }
    /* A universal row is every discipline's, on a skill it names (the self-heal: Magic). */
    if (r.universal && (DISCIPLINE_IDS.some((d) => !r.disciplines.includes(d)) || !Object.values(DISCIPLINE_SKILL).includes(r.skill))) bad('a universal row lists every discipline and names its skill');
    /* A row's OWN skill is a combat skill a discipline levels on, and it differs from its discipline's (else it says nothing). */
    if (!r.universal && r.skill !== undefined && (!Object.values(DISCIPLINE_SKILL).includes(r.skill) || r.disciplines.some((d) => DISCIPLINE_SKILL[d] === r.skill))) bad('its own skill must be another combat skill than its discipline\'s');
    /* A weakness share is a striking row's with an element: whole permille 0..1000 of the bonus. */
    if (r.weakPm !== undefined && (!Number.isInteger(r.weakPm) || r.weakPm < 0 || r.weakPm > 1000 || !r.element || !DAMAGING.includes(r.target))) bad('weakPm is a whole permille 0..1000 on a damaging row with an element');
    if (new Set(r.disciplines).size !== r.disciplines.length) bad('a discipline is listed twice');
    /* THE SPELL RULE (the header): a cast's number is a share of its caster's blow (hitPm, healPm, shieldPm) or Mend's of its max HP
       (healHpPm), never a fixed number: the retired fields would land the same at Level 10 and Level 400. */
    for (const k of ['dmg', 'heal', 'shield', 'lvPm']) if (r[k] !== undefined) bad(k + ' is retired by the spell rule: a cast is a share of its caster\'s blow (' + NUMBER_FIELDS.join(', ') + ')');
    const nums = NUMBER_FIELDS.filter((k) => r[k] !== undefined);
    if (nums.length > 1) bad('a cast lands one number: ' + nums.join(' and '));
    /* A damaging target lands a share of the hero's own largest blow (hitPm). A SHAPE or ONE TARGET may land only its status instead
       (Frost Slam, Parry: no blow, no kill); a row with neither numbers nor a status does nothing. */
    if (DAMAGING.includes(r.target) && r.hitPm === undefined && !r.status) bad('a damaging target with no hitPm and no status');
    /* THE ANSWERS TO A WIND-UP (the header): on a row that reaches monsters; a push is whole sub-steps, at most pushMaxMs */
    if (r.interrupts !== undefined && !(r.interrupts === true && DAMAGING.includes(r.target))) bad('interrupts is true on a row that reaches monsters, or absent');
    if (r.pushMs !== undefined && !(Number.isInteger(r.pushMs) && r.pushMs > 0 && r.pushMs % step === 0 && r.pushMs <= ABILITY_RULES.pushMaxMs && DAMAGING.includes(r.target))) {
      bad('pushMs is whole sub-steps 1..' + ABILITY_RULES.pushMaxMs + ' ms on a row that reaches monsters');
    }
    /* A row that lands no blow has no element to land it as (its words would name one that never strikes). */
    if (DAMAGING.includes(r.target) && !landsBlow(r) && 'element' in r) bad('an element on a row that lands no blow');
    if (r.hitPm !== undefined && (!DAMAGING.includes(r.target) || !Number.isInteger(r.hitPm) || r.hitPm < 100 || r.hitPm > (r.tree ? 10000 : 4000))) bad('hitPm is a damaging row\'s whole share of the blow, 100..4000, an Ultimate\'s to 10000');
    for (const k of ['healPm', 'shieldPm']) if (r[k] !== undefined && !(Number.isInteger(r[k]) && r[k] >= 100 && r[k] <= 20000)) bad(k + ' is a whole share of the blow, 100..20000');
    if (r.healHpPm !== undefined && !(Number.isInteger(r.healHpPm) && r.healHpPm >= 1 && r.healHpPm <= 1000 && r.target === 'self')) bad('healHpPm is a self-heal\'s whole share of its own max HP, 1..1000');
    /* THE BEGINNER'S FLOOR (`base`, the header's first hours): a hit's [lo, hi] beside its hitPm, a heal's or a shell's whole number
       beside its share of the blow; never beside Mend's share of max HP (Tyler 32-4: 11% at every Level) and never alone. */
    if (r.base !== undefined) {
      const pair = Array.isArray(r.base) && r.base.length === 2 && r.base.every(Number.isInteger) && r.base[0] > 0 && r.base[0] <= r.base[1];
      if (landsBlow(r) ? !pair : !((Number.isInteger(r.healPm) || shells(r)) && Number.isInteger(r.base) && r.base > 0)) bad('base is a hit\'s [lo, hi] or a heal\'s or shell\'s whole number beside its share of the blow');
    }
    /* The shape an area row strikes, in the one geometry's bounds (shapes.js: a line at most 4 long, a ring at most 2 out). */
    const spec = areaSpec(r);
    if (spec && shapeProblem(spec)) bad(shapeProblem(spec));
    if (r.side !== undefined && !(r.target === 'area' && r.side === 2)) bad('side is 2 (a 5x5) on an area row, or absent');
    if (r.len !== undefined && r.target !== 'line') bad('only a line has a len');
    if (r.r !== undefined && r.target !== 'ring') bad('only a ring has an r');
    if (r.unlock !== undefined && !(Number.isInteger(r.unlock) && r.unlock >= 2 && r.unlock <= 99)) bad('unlock is a level 2..99 in the row\'s skill');
    /* A strike's preferred marks: monster roles, each once, on a one-target row (an area picks its aim by count) */
    if (r.prefers !== undefined && !(r.target === 'enemy' && Array.isArray(r.prefers) && r.prefers.length >= 1 && new Set(r.prefers).size === r.prefers.length
      && r.prefers.every((id) => Object.prototype.hasOwnProperty.call(MONSTER_ROLES, id)))) bad('prefers is a list of monster roles, each once, on a one-target strike');
    /* A row's own starting rule: at most three plain conditions (conditions.js slotProblem judges each against the registry:
       tests/hunt-core/abilities.mjs rows-validate). */
    if (r.trigger !== undefined && !(Array.isArray(r.trigger) && r.trigger.length >= 1 && r.trigger.length <= 3
      && r.trigger.every((c) => c && typeof c === 'object' && typeof c.metric === 'string' && typeof c.op === 'string'))) bad('trigger is one to three { metric, op, value, subject? } conditions');
    /* A friendly target heals or shields (an ally one: the friend shield), never both (one number field, above). */
    if (r.sheds !== undefined && !(r.sheds === true && r.target === 'self' && r.selfStatus)) bad('sheds is true on a self row with a selfStatus, or absent');
    /* (READY AGAIN on a kill; a stance of several stacks; a wager paid in Health) */
    if (r.again !== undefined && !(r.again === true && landsBlow(r))) bad('again is true on a row that lands blows, or absent');
    if (r.selfStacks !== undefined && !(Number.isInteger(r.selfStacks) && r.selfStatus && STATUSES[r.selfStatus] && r.selfStacks >= 2 && r.selfStacks <= STATUSES[r.selfStatus].maxStacks)) bad('selfStacks is 2 or more of its selfStatus, up to its maxStacks');
    if (r.costHpPm !== undefined && !(Number.isInteger(r.costHpPm) && r.costHpPm >= 1 && r.costHpPm <= 300 && r.target === 'self' && r.selfStatus)) bad('costHpPm is a whole permille 1..300 of the caster\'s Health on a self row with a selfStatus');
    if (['ally', 'self'].includes(r.target) && !heals(r) && !shells(r) && !r.selfStatus && !r.allyStatus && !r.feeds) bad('a friendly target with no heal and no shield');
    /* A PARTY row heals or shields every living hero within its radius (the tiles round the caster), never both, or lays its `allyStatus` alone. */
    if (r.target === 'party' && !heals(r) && !shells(r) && !r.allyStatus) bad('a party row with no heal, no shield and no status');
    /* A heal or a shell lands on a friend, never on a monster. */
    if ((heals(r) || shells(r)) && !['ally', 'self', 'party'].includes(r.target)) bad('a heal or a shell on a target that is no friend');
    if (r.target === 'party' && !(Number.isInteger(r.radius) && r.radius >= 1)) bad('a party row reaches a whole radius of 1 or more tiles');
    /* One vocabulary (elements.js): a name outside it would match no monster's element profile. */
    if ('element' in r && !isElement(r.element)) bad('unknown element ' + r.element);
    /* No ability may name a missing item (spec §1.2): an active rune is a carried supply line of a rune family. */
    if (r.rune && r.active && !(SUPPLIES[r.rune] && SUPPLIES[r.rune].kind === 'ammo' && isRune(ITEMS[r.rune]))) bad('rune ' + r.rune + ' is not a carried rune line');
    /* The family's version-I rune: the one its store row partners (a cast spends any tier of the family). */
    if (r.rune && r.active && runeTierOf(ITEMS[r.rune]) !== 1) bad('rune ' + r.rune + ' is not its family\'s Chalked rune');
    /* A CAST'S RETURNS (the Necrotic and Storm spells): a leech is a whole permille of a blow it lands, mana back a whole number a
       hit or a kill, each only on a row that lands blows (a status-only shape, a heal or a shield has none to return from). */
    if (r.leechPm !== undefined && !(Number.isInteger(r.leechPm) && r.leechPm > 0 && r.leechPm <= 1000 && DAMAGING.includes(r.target) && landsBlow(r))) bad('leechPm is a whole permille 1..1000 on a row that lands blows');
    for (const k of ['manaPerHit', 'manaPerKill']) if (r[k] !== undefined && !(Number.isInteger(r[k]) && r[k] > 0 && DAMAGING.includes(r.target) && landsBlow(r))) bad(k + ' is a whole number of mana >= 1 on a row that lands blows');
    if (r.alone !== undefined) bad('alone is retired: a strike that does more alone carries aloneHitPm');
    /* (never on a party-only row: it is never alone when it casts) */
    if (r.aloneHitPm !== undefined && !(Number.isInteger(r.aloneHitPm) && r.aloneHitPm > 1000 && r.aloneHitPm <= 4000 && landsBlow(r) && !r.universal && r.party === undefined)) {
      bad('aloneHitPm is a whole permille 1001..4000 on a non-universal, non-party row that lands blows');
    }
    /* Party-only is never on a row everyone holds. A list names the hunt roles it binds, each once (hunt-roles.js validate holds each to
       a role one of the row's disciplines plays). */
    const partyList = Array.isArray(r.party) && r.party.length >= 1 && r.party.every((x) => typeof x === 'string' && /^[a-z_]{1,32}$/.test(x)) && new Set(r.party).size === r.party.length;
    if (r.party !== undefined && ((r.party !== true && !partyList) || r.universal)) bad('party is true or a list of hunt roles on a non-universal row, or absent');
    /* AN AURA MOVE (lane/e2-e3-statuses, E3): names its auras.js row, lands nothing itself and costs nothing (it is never cast) */
    if (r.target === 'aura' && !(typeof r.aura === 'string' && Object.prototype.hasOwnProperty.call(AURAS, r.aura))) bad('an aura move names its auras.js row (aura)');
    if (r.aura !== undefined && r.target !== 'aura') bad('only an aura move names an aura');
    if (r.target === 'aura' && (NUMBER_FIELDS.some((k) => r[k] !== undefined) || r.status || r.rune || r.mana !== 0 || r.ammo)) bad('an aura move lands nothing and costs nothing');
    /* HEALING PAST FULL KEPT AS A SHIELD (High Tide; src/core/hunt/shields.js overflowShield): a heal row's whole permille of its overflow */
    if (r.overShieldPm !== undefined && !(Number.isInteger(r.overShieldPm) && r.overShieldPm >= 1 && r.overShieldPm <= 1000 && heals(r))) bad('overShieldPm is a heal row\'s whole permille 1..1000 of its overflow');
    /* WHAT A ROW STANDS IN FOR (`replaces`, change 3): other rows of its lane, each held by every discipline it names, none replacing
       anything itself (a clock is a row's own cooldown, never a chain of them). */
    if (r.replaces !== undefined) {
      const ok = Array.isArray(r.replaces) && r.replaces.length >= 1 && new Set(r.replaces).size === r.replaces.length;
      if (!ok || r.universal) bad('replaces is a list of other rows, each once, on a non-universal row');
      else for (const id of r.replaces) {
        const o = rows[id];
        if (!o || id === r.id) bad('replaces ' + id + ': not another row');
        else if (o.lane !== r.lane) bad('replaces ' + id + ': another lane');
        else if (o.replaces !== undefined) bad('replaces ' + id + ', which replaces another itself');
        else if (r.disciplines.some((d) => !o.disciplines.includes(d))) bad('replaces ' + id + ', which a discipline it names does not hold');
      }
    }
    if (!r.universal && new Set(r.disciplines.map((d) => DISCIPLINE_SKILL[d])).size !== 1) bad('its disciplines level on different skills');
    if (r.versions !== undefined) {
      const vs = r.versions;
      if (!r.rune) bad('only a rune spell has versions');
      if (!Array.isArray(vs) || !vs.length || vs.length > RUNE_TIERS.length) bad('versions must list 1..' + RUNE_TIERS.length);
      else vs.forEach((mana, i) => {
        if (!Number.isInteger(mana) || mana < (i ? vs[i - 1] : 0)) bad('version ' + (i + 1) + ' must cost at least version ' + i + "'s (whole mana)");
      });
      if (Array.isArray(vs) && vs[0] !== r.mana) bad("version I's mana is the row's mana");
    }
  }
  /* Every discipline a weapon can play holds at least one ability of its own (no fixed count: a discipline grows
     by data rows). */
  for (const [d, n] of Object.entries(per)) if (n < 1) out.push(d + ' has no ability of its own');
  /* NO TWO WEAPON TYPES SHARE A MOVE (owner 2026-12-23), and each has its Counter (the Wand's one a element) */
  if (rows === ABILITIES) {
    for (const r of Object.values(rows)) if (r.disciplines.filter((d) => !HIDDEN_LINES.includes(d)).length > 1 && !r.universal) out.push(r.id + ': two weapon types share it');
    for (const d of DISCIPLINE_IDS) if (!HIDDEN_LINES.includes(/** @type {any} */ (d)) && countersOf(d).filter((id) => !rows[id].pair).length !== (d === 'destruction' ? 2 : 1)) out.push(d + ': its Counters are ' + countersOf(d).join(', '));
  }
  return out;
}
