// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/combat-log.js — THE COMBAT LOG'S LINES, FROM SERVER EVENTS ONLY.
//
// One log per CharacterSession (logFor), fed by that character's timeline
// (src/hunt-view/timeline.js) as each event's time comes, so the log reads in
// step with the hunt on screen and matches the analyzer: both come from the
// same server events (parity CL-04). Each event becomes at most one line with
// a LOG_TYPES id (src/data/combat-text.js), the units it names, and plain
// words. The newest LOG_MAX_LINES are kept; an event id is never logged twice
// (the timeline de-duplicates).
//
// Names: heroes from the `party` section, monsters from the hunt pose's unit
// kinds (src/session/hunt-sections.js). An unknown unit reads "Someone". What
// an event's source is called (a move, a status, an engine piece, a Roads
// reaction, the worn Traits a blow's or a heal's `tr` lists) is src/render/source-names.js's, never its id.
// A status is said once until it ends (logFor): a refresh lands `status_on`
// again on a unit that still carries it, and the end of a status the log
// never said, or of a unit it saw die, is no news.
// ════════════════════════════════════════════════════════════════════════
import { LOG_MAX_LINES } from '../data/combat-text.js';
import { STATUSES, hurts } from '../data/statuses.js';
import { isAttack } from '../data/foe-attacks.js';
import { sourceName, traitNames } from '../render/source-names.js';
import { isGuarded } from '../data/boss-calls.js';
import { BOSS_CALL_WORDS } from '../data/boss-call-words.js';
import { roomOfHunt, namedWaveOf } from '../data/boss-halls.js';
import { BOSS_HALL_WORDS } from '../data/boss-hall-words.js';
import { MONSTERS, monsterRangeOf } from '../data/monsters.js';
import { HUNT_ROLES } from '../data/hunt-roles.js';
import { ABILITIES, abilitySkill } from '../data/abilities.js';
import { huntOf, partyOf, livesOf } from '../session/hunt-sections.js';
import { monsterName, itemName, abilityName, skillName } from '../shell/widgets/bits.js';
import { tallyOf, tallyLine } from '../session/tally-sections.js';
import { t, hasText } from '../render/player-text.js';
import { runFallWords } from './summary-model.js';
import { uiIron } from '../render/ui-skin.js';

const LOGS = new WeakMap();
/* the new UI's one word for a death, its card's (hunting review 2026-12-23, H100) */
const ironPage = () => typeof document !== 'undefined' && uiIron(document);
/* the most unit:status pairs the log remembers as said (a long hunt's live units carry a few each; past this it forgets them all) */
const HELD_MAX = 4096;

function namer(cs) {
  const h = huntOf(cs);
  const p = partyOf(cs);
  const heroes = new Map(p ? p.members.map((m) => [m.unit, m.name]) : []);
  if (h && h.hero.unit !== null && h.hero.name) heroes.set(h.hero.unit, h.hero.name);
  /* A unit newer than the last pose read "Someone" ("Someone misses Someone", the first seconds of every hunt and each new
     pack): the live view knows its heroes before the snapshot does (scene.js readHunt), the timeline every monster it has walked. */
  for (const x of livesOf(cs)) {
    const m = p && x.unit !== null && !heroes.has(x.unit) ? p.members.find((y) => y.seat === x.seat) : null;
    if (m) heroes.set(x.unit, m.name);
  }
  const units = h ? h.units : new Map();
  const call = h ? roomOfHunt(h.huntId) : null;
  return {
    /* A climb's or a descent's fall (summary-model.js runFallWords), or null: nobody dies there. */
    fall: h ? runFallWords(h.huntId) : null,
    /* Does boss `u`'s wave shield him (boss-calls.js isGuarded, his own row: a room's boss or a ground's)? The add line says so. */
    guarded(u) {
      const kind = (units.get(u) || {}).kind || cs.timeline.kindOf(u);
      return !!kind && isGuarded(MONSTERS[kind]);
    },
    /* A hall's wave with a named add in it (boss-halls.js namedWaveOf): the add line names him. */
    wave: call && call.kind === 'hall' ? namedWaveOf(call.hunt) : null,
    name(u) {
      if (heroes.has(u)) return heroes.get(u);
      const x = units.get(u) || {};
      const kind = x.kind || cs.timeline.kindOf(u);
      if (x.name) return x.name;
      /* A HERO IS NEVER ITS ROLE (QA pass 15 B: "Giant Rat hits Tank", "Melee dps hits..."): a hero unit's kind is its role key (hunt-spawn.js),
         so a party member the sections had not tied to its unit yet was spelled from that key. The party's one member of that role whose unit
         is not another's is that hero; two of a role with neither tied, or none, is "Ally", never the role. */
      if (kind && Object.hasOwn(HUNT_ROLES, kind)) {
        const tied = new Set(heroes.keys());
        const may = (p ? p.members : []).filter((m) => m.role === kind && !(m.unit !== null && m.unit !== u && tied.has(m.unit)));
        return may.length === 1 ? may[0].name : t('log.party_member');
      }
      return (kind && monsterName(kind)) || t('battle.someone');
    },
    isHero: (u) => heroes.has(u) || (units.get(u) || {}).side === 'hero',
    /* Does monster `u` shoot (monsters.js monsterRangeOf: Hask's Lookout)? Its blow reads as a shot (the hand play 2026-11-14: "hits for 30" from 5 tiles off). */
    shoots(u) {
      const kind = (units.get(u) || {}).kind || cs.timeline.kindOf(u);
      return !!kind && monsterRangeOf(MONSTERS[kind]) > 0;
    },
  };
}

/** The moves skill `skill` unlocks at `level`, as a sentence that starts with a space, or ''. */
function unlockedBy(skill, level) {
  const rows = skill === 'level' ? [] : Object.values(ABILITIES).filter((r) => r.unlock === level && abilitySkill(r) === skill);
  return rows.length ? ' ' + t('log.unlocked', { moves: rows.map((r) => r.n).join(', ') }) : '';
}

/* Is unit `u` a monster that shoots? A namer with no `shoots` (a test's) reads every blow as a hit. */
const shot = (n, u) => typeof n.shoots === 'function' && n.shoots(u);

/* A STATUS landing or ending on `who` (statuses.js: its row's name): its own line when it has one (log.status_on_bleed), else by what it
   does: a patch its holder left on the ground, a helpful one (a heal over time, a guard, a boon), a harmful one. */
function statusWords(ev, who) {
  const row = Object.hasOwn(STATUSES, ev.status) ? STATUSES[ev.status] : null;
  const on = ev.type === 'status_on' ? 'on' : 'off';
  const kind = hasText('log.status_' + on + '_' + ev.status) ? '_' + ev.status : !row ? '' : row.ground ? '_ground' : hurts(row) ? '' : '_good';
  return t('log.status_' + on + kind, { who, status: sourceName(ev.status) });
}

/* THE WORN TRAITS THAT HELD on a blow or a heal (its `tr`, src/core/hunt/trait-rules.js), their names after its sentence: "... for 40 (<names>)." */
function traitsSaid(ev, text) {
  const names = traitNames(ev);
  if (!names.length) return text;
  const said = ' (' + names.join(', ') + ')';
  return text.endsWith('.') ? text.slice(0, -1) + said + '.' : text + said;
}

/**
 * One event as a line, or null when it is not a log line.
 * @returns {{key: string, type: string, units: number[], text: string, quiet?: boolean}|null}  `quiet`: nothing happened to anyone (a miss), so it wears no cost color
 */
export function lineOf(ev, n) {
  const a = n.name(ev.u), b = n.name(ev.t);
  const line = (type, text) => ({ key: ev.key, type, units: [ev.u, ev.t].filter(Number.isInteger), text: ev.tr ? traitsSaid(ev, text) : text });
  switch (ev.type) {
    case 'dmg': {
      const how = ev.ability && ev.ability !== 'basic' ? ' ' + t('battle.with', { ability: abilityName(ev.ability) }) : '';
      /* a shooter's plain blow is a shot from range, not a hit at arm's length */
      if (!how && !n.isHero(ev.u) && shot(n, ev.u)) return line('taken', t('log.shot', { who: a, target: b, n: ev.amount }));
      return line(n.isHero(ev.u) ? 'dealt' : 'taken', t('battle.hits_for', { a, b, amount: ev.amount, how }));
    }
    /* The screen shows a miss as a spark and no word (hunt-vfx.js GLANCE_FX, Tyler 2026-11-04: "the combat log can still say blah blah missed you"). */
    case 'miss': if (!n.isHero(ev.u) && shot(n, ev.u)) return Object.assign(line('taken', t(ev.dodge === true ? 'log.shot_dodge' : 'log.shot_miss', { who: a, target: b })), { quiet: true });
      return Object.assign(ev.dodge === true ? line('taken', t('battle.dodges_s_blow', { b, a })) : line(n.isHero(ev.u) ? 'dealt' : 'taken', t('battle.misses', { a, b })), { quiet: true });
    case 'heal': {
      /* A HEAL THAT HEALED NOTHING IS NO NEWS (QA pass 9: "Mirelle heals for 0 with Circle of Renewal", a party heal landing on a hero at full) */
      if (!(Number.isInteger(ev.amount) && ev.amount > 0)) return null;
      /* EVERY HEAL NAMES WHAT MADE IT (QA pass 9: "Tessaly heals for 6.", a food's tick): a cast, a Mending tick, a reaction or a leech (its
         `ability`), a monster's mend (its `spell`), a food (its `item`, src/core/hunt/consumables.js). The engine names one on every heal
         (tests/hunt-event-names.mjs EN-HEAL); a heal it could not name would be no line, never an unnamed one */
      const id = typeof ev.ability === 'string' && ev.ability ? ev.ability : typeof ev.spell === 'string' && ev.spell ? ev.spell : null;
      const src = id ? sourceName(id) : typeof ev.item === 'string' && ev.item ? itemName(ev.item) : null;
      if (!src) return null;
      /* A PARTY HEAL names each hero it lands on, its caster too ("Mirelle's Circle of Renewal heals Mirelle for 12"), never "heals for 12" */
      if (id && Object.hasOwn(ABILITIES, id) && ABILITIES[id].target === 'party') return line('heal', t('log.heal_party', { who: a, target: b, n: ev.amount, source: src }));
      if (ev.u === ev.t) return line('heal', t('log.heal_self_with', { who: a, n: ev.amount, source: src }));
      return line('heal', t('log.heal_with', { who: a, target: b, n: ev.amount, source: src }));
    }
    /* A kill's XP is LEVEL XP (xp-share.js); a skill's own level-up names the skill (Tyler 2026-10-22: say which XP). */
    case 'xp': return line('xp', t('battle.gains_level_xp', { a, amount: ev.amount }));
    /* A skill level that unlocks a move (abilities.js unlock) says so: nothing else told a player Sweeping Blow was ready (lane/d-area-playtest). */
    case 'level': return line('xp', t('battle.reaches', { a, skillName: ev.skill === 'level' ? t('battle.level') + ' ' : t('battle.level_2', { skill: skillName(ev.skill) }) + ' ', level: ev.level, skill: unlockedBy(ev.skill, ev.level) }));
    case 'eat': case 'drink':
      return line('supply', t(ev.type === 'eat' ? 'battle.eats' : 'battle.drinks', { who: a, item: itemName(ev.item) }) + (ev.source === 'store' ? t('battle.bought_from_the_store') : ' ' + t('battle.from_the_bag')));
    /* A boss crossed a line (boss-phases.js; a room's boss or a ground's): the bar and the world say so too. */
    case 'boss_phase': {
      const guarded = ev.phase === 'adds' && n.guarded(ev.u);
      if (ev.phase === 'adds' && n.wave) {
        const L = BOSS_HALL_WORDS.log;
        return line('status', a + ' ' + (n.wave.others ? (guarded ? L.namedGuarded : L.named) : (guarded ? L.namedOnlyGuarded : L.namedOnly)).replace('{names}', n.wave.names));
      }
      return line('status', a + ' ' + BOSS_CALL_WORDS.log[guarded ? 'guarded' : ev.phase]);
    }
    /* A monster's spell winding up (monster-spells.js): the screen marks it, the log names it (a group spell reaches everyone). */
    /* An attack with a Counter (src/data/foe-attacks.js) is no spell: it is used. */
    case 'spell': return line('status', t(ev.firm === true ? 'log.spell_firm' : isAttack(ev.spell) ? 'log.attack' : ev.shape === 'group' ? 'log.spell_group' : 'log.spell', { who: a, spell: abilityName(ev.spell) }));
    /* THE COUNTER MET IT, or another answer to a wind-up changed nothing (foe-attacks.js): the hero, its ability and the attack */
    case 'counter': return line('status', t(ev.ok === true ? 'log.countered' : 'log.no_effect', { who: a, ability: abilityName(ev.ability), spell: abilityName(ev.spell) }));
    case 'status_on': case 'status_off': return line('status', statusWords(ev, b));
    case 'death': {
      const who = n.isHero(ev.u) ? a : t('battle.hero');
      return line('death', n.fall ? n.fall.fell(who) + '.' : ironPage() ? t('summary.rp_slain', { name: who, monster: monsterName(ev.monster) }) : t('battle.was_killed_by', { who, monster: monsterName(ev.monster) }));
    }
    case 'rare_drop': return line('loot', (Number.isInteger(ev.u) ? t('battle.rare_drop_for', { a }) + ' ' : t('battle.rare_drop') + ' ') + itemName(ev.item) + '!');
    case 'rare_roll': {
      /* the party's rare roll (party-split.js rareRoll): every eligible hero's roll, a tie's re-roll, the winner */
      const said = (r) => Object.entries(r && typeof r === 'object' ? r : {}).map(([u, roll]) => n.name(Number(u)) + ' ' + roll).join(', ');
      const first = said(ev.rolls);
      if (!first) return line('loot', t('battle.takes_the_everyone_else_in_the_party', { a, item: itemName(ev.item), a2: a }));
      const tie = ev.reroll ? ' ' + t('battle.tie_so_they_roll_again', { reroll: said(ev.reroll) }) : '';
      return line('loot', t('battle.rare_roll_for_the_wins_it', { item: itemName(ev.item), first, tie, a }));
    }
    case 'kill': {
      if (n.isHero(ev.t)) return line('death', n.fall ? n.fall.fell(b) + '.' : t('battle.dies', { b }));
      const loot = ev.loot && typeof ev.loot === 'object' ? Object.entries(ev.loot) : [];
      if (!loot.length) return line('dealt', t('battle.defeats', { a, b }));
      return line('loot', t('battle.dropped', { b, x: loot.map(([id, q]) => itemName(id) + ' ×' + q).join(', ') }));
    }
    default: return null;
  }
}

/** The character's log: { lines(), version() }. Created on first ask, fed by its timeline from then on. */
export function logFor(cs) {
  let log = LOGS.get(cs);
  if (log) return log;
  const lines = [];
  let version = 0;
  const push = (l) => {
    lines.push(Object.freeze(Object.assign(l, { hunt: huntOf(cs)?.sessionId ?? null })));   // the hunt it was said in: the HUD's feed shows this one's only
    if (lines.length > LOG_MAX_LINES) lines.splice(0, lines.length - LOG_MAX_LINES);
    version++;
  };
  /* A STATUS IS SAID ONCE UNTIL IT ENDS (the header): unit -> the statuses said on it. Cold Iron's Chill lands on every melee blow and a
     Frozen Ground patch's every second, so each refresh as a line filled the 200 with one word; a kill forgets the unit's. */
  const held = new Map();
  const news = (ev) => {
    if (ev.type === 'kill') { held.delete(ev.t); return true; }
    if (ev.type !== 'status_on' && ev.type !== 'status_off') return true;
    const said = held.get(ev.t);
    if (ev.type === 'status_off') return !!said && said.delete(ev.status);
    if (said && said.has(ev.status)) return false;
    if (!said && held.size >= HELD_MAX) held.clear();
    if (said) said.add(ev.status); else held.set(ev.t, new Set([ev.status]));
    return true;
  };
  cs.timeline.subscribe((ev) => { if (!news(ev)) return; const l = lineOf(ev, namer(cs)); if (l) push(l); });
  /* TAMSIN'S TALLY DONE: the server's count reached its target in a settle (the `tally` section). Logged
     once, as the change arrives; a task already done when this page first read it is not news. */
  let done = null;
  if (typeof cs.subscribe === 'function') {
    cs.subscribe(() => {
      const tally = tallyOf(cs);
      if (!tally) return;
      const now = tally.held.filter((x) => x.done).map((x) => [x.task + '@' + x.doneAt, x]);
      const h = huntOf(cs);
      const me = h && Number.isInteger(h.hero.unit) ? [h.hero.unit] : [];
      if (done) for (const [k, x] of now) if (!done.has(k)) push({ key: 'tally:' + k, type: 'tally', units: me, text: t('battle.task_done_collect_from_tamsin_in_town', { x: tallyLine(x) }) });
      done = new Set([...(done || []), ...now.map(([k]) => k)]);
    });
  }
  log = { lines: () => lines, version: () => version };
  LOGS.set(cs, log);
  return log;
}
