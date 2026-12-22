// ════════════════════════════════════════════════════════════════════════
// src/render/talent-lines.js — WHAT A TALENT DOES, IN PLAIN SENTENCES (the approved Talents window, ?ui=iron).
//
// Built from the talent's own effect rows (src/data/talents.js) at the size the combat engine gives them at a Level (src/core/talents.js
// grantsOf, src/core/hunt/talent-rows.js moddedRow, src/core/hunt/amount.js heldMorePct), never typed a talent at a time: a rule that moves
// moves its sentence. A status, a mark or a slow is said as the percent a blow really moves, held to its cap.
//   talentLines(n, pick, level)   { gain: [sentences], cost: [sentences] } of node `n` with option `pick` (or null)
//   firstLevel(n, pick)           the first Level its benefit is more than nothing (1 for one felt at once)
//   moveNow(nodes, disc, level, move)   the ability as this build casts it: { row, holdMs, statusMs }
//   moveLine(move, now)           what the ability does, with those numbers
//   seconds(ms), pct(pm)          a length and a permille as they are written
// A row this file has no sentence for throws (tests/talents-iron.mjs reads every talent at five Levels). Pure; the words are data/text/roads.js.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/roads.js';
import { NODE_INDEX, PICK_KINDS, TALENT_NODES } from '../data/talents.js';
import { ABILITIES, DISCIPLINE_IDS, areaSpec, heals, landsBlow, shells } from '../data/abilities.js';
import { STATUSES } from '../data/statuses.js';
import { DANGER } from '../data/danger.js';
import { CHALLENGE } from '../data/hunt-roles.js';
import { POWER_LEDGER, ramp } from '../data/power-ledger.js';
import { grantsOf, suggestedPick } from '../core/talents.js';
import { moddedRow } from '../core/hunt/talent-rows.js';
import { heldLessPct, heldMorePct } from '../core/hunt/amount.js';
import { LANG, dec, joinWords } from '../data/lang.js';
import { t } from './player-text.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const tenth = (v) => Math.round(Math.abs(v) * 10) / 10;
export const pct = (pm) => dec(tenth(pm / 10)) + '%';
const whole = (n) => dec(Math.round(n)) + '%';
export const seconds = (ms) => t('roads.seconds', { count: tenth(ms / 1000) });
const area = (a) => areaSpec(a) !== null;
const name = (m) => ABILITIES[m].n;
/* the ability as an owner ("Shelter's"); a language that writes "of Shelter" puts its own word before the bare name */
const whose = (m) => (LANG() !== 'en' ? name(m) : name(m) + (/s$/.test(name(m)) ? "'" : "'s"));

/* the node alone as a build the engine counts: beside a talent it touches and, for one shared by two weapons, a choice in each */
const held = (n) => (PICK_KINDS.includes(n.kind) ? suggestedPick(n, 'party') : n.kind === 'open' ? 1 : true);
function loneBuild(n, pick) {
  const near = NODE_INDEX[n.after[0]], out = near && near.kind !== 'start' ? { [near.id]: held(near) } : {};
  for (const c of (n.needs && n.needs.crossroadsIn) || []) { const x = TALENT_NODES.find((m) => m.kind === 'crossroads' && m.country === c); if (x) out[x.id] = held(x); }
  return { ...out, [n.id]: pick ? pick.id : held(n) };
}
/* the weapon whose hero feels effect `e` of the node: the move's own where the node's weapon cannot cast it */
function discFor(n, e) {
  const a = own(ABILITIES, e.move) ? ABILITIES[e.move] : null, mine = [n.country, ...(n.countries || []), ...((n.needs && n.needs.crossroadsIn) || [])].filter((d) => DISCIPLINE_IDS.includes(d));
  if (e.move === '*heal' && mine.includes('restoration')) return 'restoration';
  return (a && (mine.find((d) => a.disciplines.includes(d)) || a.disciplines[0])) || mine[0] || DISCIPLINE_IDS[0];
}
const grants = (n, pick, e, level) => grantsOf(loneBuild(n, pick), discFor(n, e), level);
/* the first Level `is` holds at, or the last Level the sizes grow to */
function firstAt(is) { for (let L = 1; L < POWER_LEDGER.rampLevel; L++) if (is(L)) return L; return POWER_LEDGER.rampLevel; }

const WHEN = Object.freeze({ party: 'roads.when_party', solo: 'roads.when_solo', near_fall: 'roads.when_low', shielded: 'roads.when_shielded', taunting: 'roads.when_taunting' });
function whenWords(w) {
  if (own(WHEN, w)) return t(WHEN[w]);
  const [, move, ms] = w.split(':');
  return t('roads.when_after', { s: seconds(Number(ms)), move: name(move) });
}

/* one status on `who` (many of them, or one), for `s` */
function statusLine(id, who, s, many) {
  const st = STATUSES[id];
  if (st.takenPm > 0) return t(many ? 'roads.they_take_more' : 'roads.it_takes_more', { who, p: whole(heldMorePct(st.takenPm)), s });
  if (st.slowPm) return t(many ? 'roads.they_deal_less' : 'roads.it_deals_less', { who, p: whole(heldLessPct(st.slowPm)), s });
  if (st.dealtPm < 0) return t(many ? 'roads.they_deal_less' : 'roads.it_deals_less', { who, p: pct(st.dealtPm), s });
  if (st.armorPm) return t(many ? 'roads.they_lose_armor' : 'roads.it_loses_armor', { who, p: pct(st.armorPm), s });
  if (st.silence) return t(many ? 'roads.they_silenced' : 'roads.it_silenced', { who, s });
  if (id === 'bleed') return t(many ? 'roads.they_bleed' : 'roads.it_bleeds', { who, s });
  throw new Error('talent-lines: no words for status ' + id);
}

/* a reaction's sentence; `r` is its row as the engine sizes it */
function reactLine(e, r, all) {
  const move = e.of ? name(e.of) : '', p = Number.isInteger(r.pm) ? pct(r.pm) : '';
  if (e.do === 'status') {
    if (e.on === 'crit' && e.status === 'bleed') return t('roads.crit_bleed', { count: all.filter((x) => x.on === 'crit' && x.status === 'bleed').length });
    const s = seconds(e.ms || STATUSES[e.status].durationMs), clock = e.clockMs ? seconds(e.clockMs) : null;
    const time = !clock ? s : e.per === 'target' ? t('roads.every_each', { s, clock }) : t('roads.every', { s, clock });
    const who = e.on === 'hit_taken' ? t('roads.who_melee') : e.on === 'crit' ? t('roads.who_crit') : e.of ? t('roads.who_hit_by', { move }) : t('roads.who_hit');
    return statusLine(e.status, who, time, true);
  }
  if (e.do === 'carry') return e.of ? t('roads.carry_of', { move, p, count: e.r }) : t('roads.carry', { p, count: e.r });
  if (e.do === 'mana') return e.on === 'shield_break' ? t('roads.mana_break', { p }) : e.on === 'kill' ? t('roads.mana_kill', { p }) : t('roads.mana_hit', { p, move });
  if (e.do === 'heal') {
    if (e.on === 'taunt') return t('roads.heal_taunt', { p });
    if (e.to === 'lowest') return e.of ? t('roads.heal_lowest_of', { move, p }) : t('roads.heal_lowest', { p });
    return e.on === 'kill' ? t('roads.heal_kill', { p }) : t('roads.heal_hit', { p, move });
  }
  if (e.do === 'shield' && e.on === 'taunt') return t('roads.shield_taunt', { p });
  if (e.do === 'reset') {
    if (e.on === 'taunt_lost') return t('roads.ready_taunt', { move: name(e.move) });
    return e.on === 'shield_break' ? t('roads.ready_break', { whose: whose(e.move), s: seconds(e.ms) }) : t('roads.ready_kill', { whose: whose(e.move), s: seconds(e.ms), cap: seconds(e.capMs) });
  }
  if (e.do === 'cast') {
    if (e.move === '*heal') return t('roads.cast_heal', { clock: seconds(e.clockMs) });
    if (e.on === 'ally_hit') return t('roads.cast_ally_hit', { move: name(e.move) });
    return e.on === 'near_fall' ? t('roads.cast_low', { move: name(e.move) }) : t('roads.cast_break', { move: name(e.move), clock: seconds(e.clockMs) });
  }
  throw new Error('talent-lines: no words for reaction ' + e.on + ' ' + e.do);
}

/* what a modifier moves: one ability's damage, healing or shield, or a whole group's */
const what = (m, moves) => (m === '*heal' ? t('roads.what_heal') : m === '*spell' ? t('roads.what_spell')
  : heals(ABILITIES[m]) ? t('roads.what_move_heal', { move: name(m) }) : shells(ABILITIES[m]) ? t('roads.what_move_shield', { whose: whose(m) })
    : t('roads.what_move_damage', { move: joinWords((moves || [m]).map(name)) }));

/* a modifier row's sentences, each put in `gain` or `cost` */
function modLines(e, n, pick, level, gain, cost) {
  const m = e.move, group = m === '*heal' || m === '*spell', id = m === '*heal' ? 'greater_mend' : m === '*spell' ? (n.country === 'restoration' ? 'greater_mend' : 'frost_lance') : m;
  const a = ABILITIES[id], o = grants(n, pick, e, level).mods[id] || {}, row = moddedRow(a, o), self = a.target === 'self';
  const later = (is) => firstAt((L) => is(grants(n, pick, e, L).mods[id] || {}));
  const put = (good, line) => { (good ? gain : cost).push(line); };
  for (const [f, v] of Object.entries(e)) {
    if (['kind', 'move', 'alsoPick', 'hotAll'].includes(f)) continue;
    const x = Number.isInteger(o[f]) ? o[f] : 0, p = pct(x);
    switch (f) {
      case 'outPm': put(v > 0, { up: v > 0, move: m, blow: !group && landsBlow(a), p }); break;
      case 'cdMs': case 'cdPm': {
        if (group) { put(v < 0, t('roads.spells_slower', { p })); break; }
        const d = row.cdMs - a.cdMs;
        if (d) put(v < 0, t(v < 0 ? 'roads.cd_less' : 'roads.cd_more', { whose: whose(m), s: seconds(d) }));
        else put(v < 0, t(v < 0 ? 'roads.cd_less_later' : 'roads.cd_more_later', { whose: whose(m), level: later((q) => moddedRow(a, q).cdMs !== a.cdMs) }));
        break;
      }
      case 'mana': case 'manaPm':
        if (group) put(v < 0, t('roads.spells_cost', { p }));
        else if (row.mana !== a.mana) put(v < 0, t(v < 0 ? 'roads.mana_less' : 'roads.mana_more', { whose: whose(m), from: a.mana, to: row.mana }));
        else put(v < 0, t(v < 0 ? 'roads.mana_less_later' : 'roads.mana_more_later', { whose: whose(m), level: later((q) => moddedRow(a, q).mana !== a.mana) }));
        break;
      case 'statusMs': {
        const status = a.status === 'parried' ? name(m) : STATUSES[a.status].name;
        put(true, x ? t('roads.lasts_longer', { status, s: seconds(x) }) : t('roads.lasts_later', { status, level: later((q) => q.statusMs) }));
        break;
      }
      case 'holdMs': put(true, x ? t('roads.taunts_longer', { s: seconds(x) }) : t('roads.taunts_later', { level: later((q) => q.holdMs) })); break;
      case 'tauntRadius': case 'r': case 'range': put(true, t('roads.range_more', { whose: whose(m), count: v })); break;
      case 'radius': put(v > 0, v > 0 ? t('roads.range_more', { whose: whose(m), count: v }) : t('roads.radius_only', { count: row.radius })); break;
      case 'maxHits': put(v > 0, v > 0 ? t('roads.hits_more', { move: name(m), count: row.maxHits }) : t('roads.hits_most', { count: row.maxHits })); break;
      case 'side': put(true, t('roads.area_more', { whose: whose(m), n: areaSpec(row).n })); break;
      case 'extra': put(true, t('roads.shields_two', { move: name(m) })); break;
      case 'limit': put(false, t('roads.shields_lowest', { count: v })); break;
      case 'pick': if (v === 'target') put(false, t('roads.main_only')); else if (v === 'most_held') put(false, t('roads.most_attacked')); else if (v !== 'lowest' || !e.limit) throw new Error('talent-lines: no words for pick ' + v); break;
      case 'hotMs': if (e.hotAll) put(false, t('roads.heal_spread', { s: seconds(v) })); break;
      case 'hotPm': put(true, t('roads.heal_another', { p, s: seconds(e.hotMs) })); break;
      case 'alsoPm': put(true, t(e.alsoPick === 'nearest' ? 'roads.also_near' : self ? 'roads.also_lowest' : 'roads.also_next', { p })); break;
      case 'nearFallPm': put(true, t(self ? 'roads.more_low' : 'roads.more_low_allies', { what: what(m), p })); break;
      case 'notNearFallPm': put(false, t(self ? 'roads.less_above_low' : 'roads.less_other_allies', { what: what(m), p })); break;
      case 'frontPm': put(true, t('roads.more_front', { what: what(m), p })); break;
      case 'backPm': put(false, t('roads.less_back', { what: what(m), p })); break;
      case 'selfPm': put(true, t('roads.more_self', { what: what(m), p })); break;
      case 'othersPm': put(false, t('roads.less_allies', { what: what(m), p })); break;
      case 'tankPm': put(true, t('roads.more_tank', { what: what(m), p })); break;
      case 'tauntingPm': put(true, t('roads.more_taunting', { what: what(m), p })); break;
      case 'onWindupPm': put(true, t('roads.more_casting', { what: what(m), p })); break;
      case 'healOfShieldPm': put(true, t('roads.shield_heals', { move: name(m), p })); break;
      case 'manaBackNearPm': put(true, t('roads.refund_low', { p })); break;
      case 'manaToHealedPm': put(true, t('roads.mana_healed', { p })); break;
      case 'manaOnCastPm': put(true, t('roads.mana_cast', { move: name(m), p })); break;
      case 'overShieldPm': put(true, t('roads.overheal')); break;
      case 'cleanse': put(true, t('roads.cleanse')); break;
      case 'refund': put(true, t('roads.refund_shield')); break;
      case 'holdAll': put(true, t('roads.hold_all')); break;
      case 'solo': put(true, t('roads.usable_solo', { move: name(m) })); break;
      case 'ground': put(true, v === 'burning_ground' ? t('roads.ground_fire', { s: seconds(STATUSES[v].durationMs) })
        : t('roads.ground_ice', { s: seconds(STATUSES[v].durationMs), p: whole(heldLessPct(STATUSES.chill.slowPm)) })); break;
      case 'also': { const many = landsBlow(a) || (area(a) && row.fx.pick !== 'target');
        put(true, statusLine(v, many ? t('roads.who_hit_by', { move: name(m) }) : t('roads.who_target', { move: name(m) }), seconds(STATUSES[v].durationMs), many)); break; }
      case 'windupSlowPm': put(true, t('roads.chilled_cast', { p: pct((STATUSES.chill.slowPm * v) / 1000) })); break;
      /* a status's strength is said where the engine reads it, Bleed's; a slow or a mark stands at its cap with or without it */
      case 'statusPm': if (a.status === 'bleed') put(v > 0, t(v > 0 ? 'roads.bleed_more' : 'roads.bleed_less', { p })); break;
      default: throw new Error('talent-lines: no words for mod ' + f);
    }
  }
}

/* the kept-apart rows joined: one change to two abilities is one sentence, and no sentence stands twice */
function joined(list) {
  const out = [];
  for (const x of list) {
    if (typeof x === 'string') { if (!out.includes(x)) out.push(x); continue; }
    const same = x.blow || x.echo ? out.find((y) => typeof y === 'object' && !!y.echo === !!x.echo && y.blow === x.blow && y.up === x.up && y.p === x.p && y.s === x.s) : null;
    if (same) same.moves.push(x.move); else out.push({ ...x, moves: [x.move] });
  }
  return out.map((x) => (typeof x === 'string' ? x
    : x.echo ? t(x.moves.length > 1 ? 'roads.echo_two' : 'roads.echo', { move: joinWords(x.moves.map(name)), s: x.s, p: x.p })
      : t(x.up ? 'roads.more' : 'roads.less', { what: what(x.move, x.moves), p: x.p })));
}

const STEP = Object.freeze({
  offense: { up: ['roads.all_damage_up', 'roads.all_damage_up_when'], down: ['roads.all_damage_down', 'roads.all_damage_down_when'] },
  defense: { up: ['roads.guard_up', 'roads.guard_up_when'], down: ['roads.guard_down', 'roads.guard_down_when'] },
});

/** The sentences of node `n` with option `pick` (an option row, or null) at `level`: { gain, cost }. */
export function talentLines(n, pick, level) {
  const L = Math.max(1, Math.floor(Number(level) || 1)), all = (pick || n).effects || [], gain = [], cost = [], nth = {};
  for (const e of all) {
    const at = nth[e.kind] = (nth[e.kind] || 0) + 1, g = e.kind === 'mod' || e.kind === 'borrow' ? null : grants(n, pick, e, L);
    if (e.kind === 'step') {
      const up = e.steps > 0, p = pct(e.steps * ramp(L) * DANGER.powerStep * 1000), key = STEP[e.raises][up ? 'up' : 'down'];
      (up ? gain : cost).push(e.when ? t(key[1], { p, when: whenWords(e.when) }) : t(key[0], { p }));
    } else if (e.kind === 'heal_in') {
      const p = pct(g.healIn[at - 1].pm), when = e.scope === 'warded' ? t('roads.when_ward') : e.when ? whenWords(e.when) : null;
      gain.push(when ? t('roads.healed_up', { p, when }) : t('roads.healed_up_always', { p }));
    } else if (e.kind === 'unit') {
      if (e.noSwitch) gain.push(t('roads.no_switch'));
      if (e.guardPm) gain.push(t('roads.guard_back', { p: pct(g.unit.guardPm), count: e.guardR }));
      if (e.stillMs) gain.push(t('roads.still_mana', { p: pct(g.unit.stillRegenPm), s: seconds(e.stillMs) }));
    } else if (e.kind === 'react') {
      const r = g.reacts[at - 1];
      gain.push(e.do === 'echo' ? { echo: true, move: e.of, s: seconds(e.ms), p: pct(r.pm) } : reactLine(e, r, all));
    } else if (e.kind === 'borrow') gain.push(t('roads.borrowed', { move: name(e.move) }));
    else if (e.kind === 'mod') modLines(e, n, pick, L, gain, cost);
    else throw new Error('talent-lines: no words for effect ' + e.kind);
  }
  return { gain: joined(gain), cost: joined(cost) };
}

/* does the engine give anything of effect `e` at Level `L`: a number that rounds to nothing is not felt yet */
function felt(e, n, pick, L) {
  if (e.kind === 'step') return tenth(e.steps * ramp(L) * DANGER.powerStep * 100) > 0;
  if (e.kind !== 'mod') return true;
  const m = e.move === '*heal' ? 'greater_mend' : e.move === '*spell' ? 'frost_lance' : e.move, o = grants(n, pick, e, L).mods[m] || {}, a = ABILITIES[m], row = moddedRow(a, o);
  return Object.keys(e).some((f) => (f === 'kind' || f === 'move' ? false : f === 'cdMs' || f === 'cdPm' ? row.cdMs < a.cdMs : f === 'mana' || f === 'manaPm' ? row.mana < a.mana : !!o[f] && !(e[f] < 0)));
}
const isGain = (e) => (e.kind === 'step' ? e.steps > 0 : e.kind !== 'mod' || Object.entries(e).some(([f, v]) => !['kind', 'move'].includes(f) && (/^(cd|mana$|manaPm$)/.test(f) ? v < 0 : v === true || typeof v === 'string' || v > 0)));
const FIRST = new Map();
/** The first Level the talent's benefit is more than nothing (a cooldown cut of under 0.1 s rounds away). 1 for one felt at once. */
export function firstLevel(n, pick) {
  const key = n.id + ':' + (pick ? pick.id : '');
  if (!FIRST.has(key)) { const good = ((pick || n).effects || []).filter(isGain); FIRST.set(key, good.length ? firstAt((L) => good.some((e) => felt(e, n, pick, L))) : 1); }
  return FIRST.get(key);
}

/** Does it act on low Health: where that starts is the party's Risk, which the window says beside it. */
export const usesLow = (n, pick) => ((pick || n).effects || []).some((e) => e.when === 'near_fall' || /near_fall/.test(e.on || '') || (e.do === 'cast' && e.move === '*heal') || Object.keys(e).some((f) => /NearPm$|nearFallPm$|NearFallPm$/.test(f)));

/* what talents `list` ([[node, option]]) add to `move`, each measured alone */
function sumOf(move, list, L) {
  const /** @type {Record<string, number>} */ sum = {};
  for (const [n, pick] of list) {
    const near = NODE_INDEX[n.after[0]], e = { move }, has = grants(n, pick, e, L).mods[move] || {}, bare = grantsOf({ [near.id]: held(near) }, discFor(n, e), L).mods[move] || {};
    for (const f of Object.keys(has)) if (Number.isInteger(has[f])) sum[f] = (sum[f] || 0) + has[f] - (bare[f] || 0);
  }
  return sum;
}
/** The ability `move` with only talents `list` ([[node, option]]) on it, their numbers added: { row, outPm }. For a sum that leaves the ranks out. */
export function addedUp(move, list, level) {
  const sum = sumOf(move, list, Math.max(1, Math.floor(Number(level) || 1)));
  return { row: moddedRow(ABILITIES[move], sum), outPm: sum.outPm || 0 };
}

/** The ability `move` as a hero with this build casts it. */
export function moveNow(nodes, disc, level, move) {
  const a = ABILITIES[move], o = grantsOf(nodes, disc, level).mods[move] || {}, row = moddedRow(a, o), st = a.status ? STATUSES[a.status] : null;
  return { row, holdMs: CHALLENGE.holdMs + (o.holdMs || 0), statusMs: st ? st.durationMs + (row.statusMs || 0) : 0 };
}
/** One line: what the ability does, with its times, reach and count as `now` (moveNow) holds them. */
export function moveLine(move, now) {
  const r = now.row, s = seconds(now.statusMs), one = !!r.fx && r.fx.pick === 'target', far = Number.isInteger(r.r) && r.r > 1, over = r.fx && r.fx.hotAll ? seconds(r.fx.hotMs) : null;
  const chill = whole(heldLessPct(STATUSES.chill.slowPm));
  switch (move) {
    case 'mend': return over ? t('roads.desc_mend_over', { s: over }) : t('roads.desc_mend');
    case 'challenge': return t('roads.desc_challenge', { s: seconds(now.holdMs) });
    case 'frost_slam': return one ? t('roads.desc_frost_slam_one', { p: chill, s }) : far ? t('roads.desc_frost_slam_far', { count: r.r, p: chill, s }) : t('roads.desc_frost_slam', { p: chill, s });
    case 'shelter': return t('roads.desc_shelter', { count: r.radius });
    case 'greater_mend': return t('roads.desc_greater_mend');
    case 'circle_of_renewal': return over ? t('roads.desc_circle_of_renewal_over', { count: r.radius, s: over }) : t('roads.desc_circle_of_renewal', { count: r.radius });
    case 'spring_tide': return t('roads.desc_spring_tide', { count: r.radius });
    case 'green_sickness': { const p = whole(heldMorePct(STATUSES.sickness.takenPm)); return one ? t('roads.desc_green_sickness_one', { p, s }) : t('roads.desc_green_sickness', { p, s }); }
    case 'protective_ward': return t('roads.desc_protective_ward');
    case 'power_strike': return t('roads.desc_power_strike');
    case 'flame_strike': return t('roads.desc_flame_strike');
    case 'parry': return t('roads.desc_parry', { s });
    case 'turning_cut': return far ? t('roads.desc_turning_cut_far', { count: r.maxHits, r: r.r }) : t('roads.desc_turning_cut', { count: r.maxHits });
    case 'stagger': return t('roads.desc_stagger');
    case 'rend': return t('roads.desc_rend');
    case 'gash': return far ? t('roads.desc_gash_far', { count: r.r }) : t('roads.desc_gash');
    case 'precision_shot': return t('roads.desc_precision_shot');
    case 'hunters_mark': return t('roads.desc_hunters_mark', { p: whole(heldMorePct(r.bonusPct * 10)), s: seconds(r.durMs) });
    case 'raking_shot': return t('roads.desc_raking_shot', { count: r.len });
    case 'flame_volley': return t('roads.desc_flame_volley');
    case 'frost_lance': return t('roads.desc_frost_lance');
    case 'fireball': return t('roads.desc_fireball');
    case 'hoarfrost': return t('roads.desc_hoarfrost');
    case 'arcane_barrier': return t('roads.desc_arcane_barrier');
    default: return '';
  }
}

/** What `n` ranks of `move` alone give it on the engine's own numbers (core/talents.js grantsOf): { outPm, cdMs, statusMs, steps }, only those it
    gives; {} while a rank gives nothing. The way to rank `n` passes choices of its own: what they add is taken off. `steps`: defense in a taunt. */
export function ranksGive(move, n) {
  const /** @type {Record<string, number>} */ out = {}, /** @type {Record<string, any>} */ build = {}, picks = [], L = POWER_LEDGER.rampLevel;
  if (n < 1) return out;
  let at = NODE_INDEX[move + (n > 5 ? '.open' : '.r' + n)];
  for (; at && at.move === move; at = NODE_INDEX[at.after[0]]) {
    build[at.id] = at.kind === 'open' ? n - 5 : held(at);
    if (PICK_KINDS.includes(at.kind)) picks.push([at, at.options.find((o) => o.id === build[at.id])]);
  }
  if (at && at.kind !== 'start') build[at.id] = held(at);
  const g = grantsOf(build, discFor(NODE_INDEX[move + '.r1'], { move }), L), has = g.mods[move] || {}, own = sumOf(move, picks, L);
  for (const f of ['outPm', 'cdMs', 'statusMs']) { const x = (has[f] || 0) - (own[f] || 0); if (x) out[f] = x; }
  const guard = g.when.find((r) => r.key === 'rank.' + move);
  if (guard) out.steps = guard.steps;
  return out;
}
/** Where ranks slow down, whatever the ability: { full, every }: past rank `full`, `every` ranks give what one of the first did. Null while they
    never slow. Read off a plain damage rank, over a long run: the engine keeps whole permille, so one slow rank alone may add nothing. */
export function fullRanks() {
  const at = (n) => ranksGive('power_strike', n).outPm, one = at(1), far = 1000;
  if (!one) return null;
  for (let n = 2; n <= 60; n++) if (at(n) !== n * one) { const gain = at(n - 1 + far) - at(n - 1); return gain > 0 ? { full: n - 1, every: Math.round((one * far) / gain) } : null; }
  return null;
}
