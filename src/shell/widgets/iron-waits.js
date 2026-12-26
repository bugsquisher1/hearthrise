// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-waits.js — WHAT A SLOT OF THE NEW ACTION BAR (?ui=iron) IS DOING, IN ITS TOOLTIP (owner 2026-12-22: "ensure every
// state has an explanatory tooltip", "show the exact unmet condition").
//
//   Waiting for Health Below 60%        the condition the engine's own test says does not hold (src/hunt-view/cast-view.js conditionsNow)
//   Current Health                86%   and what it reads now
//   Requires Melee Level 5              a lock names what opens it, the hero's own skill Level (never the hero's Level) and the Levels left
//
// Words only: a reason comes from slot-waits.js slotWhy, a number from the server's sections or the hunt on screen. Nothing here gates.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { IK } from '../../render/iron-kit.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { conditionTip } from '../bar-draft.js';

const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const PCT = Object.freeze({ self_hp_pct: ['health', 'ironhud.health_now'], self_mana_pct: ['mana', 'ironhud.mana_now'], party_hp_pct: ['party', 'ironhud.what_party'], ally_hp_pct: ['ally', 'ironhud.what_ally'] });
/* the share a percent condition reads, when the bar has a name for it (an ally picked by role has none) */
const pctOf = (c) => (Object.hasOwn(PCT, c.metric) && ['lt', 'lte', 'gt', 'gte'].includes(c.op) && !(c.metric === 'ally_hp_pct' && c.subject && c.subject !== 'lowest') ? PCT[c.metric] : null);
/* the two counts of targets: in range of the hero, and hit by one cast */
const HITS = Object.freeze({ enemies_in_range: ['ironhud.when_targets', 'ironhud.w_targets', 'ironhud.targets'], enemies_in_aoe: ['ironhud.when_hits', 'ironhud.w_hits', 'ironhud.hits'] });
const under = (c) => String(c.subject || 'under_50').replace('under_', '');

/** A line of the Status block: `tone` 'wait' | 'loss' | 'mana' | ''. */
export const line = (words, tone = '') => (words ? '<p class="hi-why' + (tone ? ' is-' + tone : '') + '">' + esc(words) + '</p>' : '');
/** The Status row: `tone` 'gain' | 'gold' | 'loss' | 'wait' | 'mana' | 'off'. */
export const statusRow = (words, tone) => IK.row(t('ironhud.status'), words, ['wait', 'mana', 'off'].includes(tone) ? { cls: 'hi-st-' + tone } : { tone });
export const leftRow = (ms) => IK.row(t('ironhud.remaining'), t('ironhud.secs', { n: Math.ceil(ms / 1000) }), { tone: 'gold' });

/** One condition as a tooltip's value: "Health is below 60%", "2+ targets in range". */
export function whenWords(c) {
  const p = pctOf(c);
  if (p) return t('ironhud.is_' + c.op, { what: t('ironhud.what_' + p[0]), n: c.value });
  if (c.metric === 'allies_below' && c.op === 'gte') return t('ironhud.when_heroes', { n: c.value, pct: under(c) });
  if (HITS[c.metric] && c.op === 'gte') return t(HITS[c.metric][0], { n: c.value });
  return upper(conditionTip(c));
}

/** The rows that say when a slot is used: "Use When" and, under it, the rest joined by And or Or. */
export function whenRows(sl) {
  if (!sl.conditions.length) return IK.row(t('ironhud.use_when'), t('ironhud.when_ready'));
  return sl.conditions.map((c, i) => IK.row(i ? t(sl.join === 'or' ? 'ironhud.or' : 'ironhud.and') : t('ironhud.use_when'), whenWords(c))).join('');
}

/** The conditions that hold slot `sl` back: [{ c, now }], none when it may fire. `read` is conditionsNow's answer for it, or null. Pure. */
export function unmetOf(sl, read) {
  if (!read || (sl.join === 'or' && read.some((r) => r.held))) return [];
  return sl.conditions.map((c, i) => ({ c, now: read[i].now, held: read[i].held })).filter((x) => !x.held);
}

/* a share's comparison, by the condition's `op` */
const OP_WORDS = Object.freeze({ lt: 'ironhud.w_lt', lte: 'ironhud.w_lte', gt: 'ironhud.w_gt', gte: 'ironhud.w_gte' });

/* One unmet condition: what it waits for, and what that reads now. */
function waitRow({ c, now }) {
  const p = pctOf(c), row = (label, v) => (v === null || v === undefined ? '' : IK.row(label, v)), says = (what) => line(t('ironhud.wait_for', { what }), 'wait');
  if (p) return says(t(OP_WORDS[c.op], { what: t('ironhud.what_' + p[0]), n: c.value })) + row(t(p[1]), now === null ? null : now + '%');
  const n = c.op === 'gt' ? c.value + 1 : c.value, least = c.op === 'gte' || c.op === 'gt';
  if (HITS[c.metric] && least) return says(t(HITS[c.metric][1], { n, count: n })) + row(t(HITS[c.metric][2]), now);
  if (c.metric === 'allies_below' && least) return says(t('ironhud.w_heroes', { n, count: n, pct: under(c) })) + row(t('ironhud.heroes_low', { pct: under(c) }), now);
  if (c.metric === 'in_fight' && c.value === true) return says(t('ironhud.w_combat'));
  return IK.row(t('ironhud.wait_other'), whenWords(c), { cls: 'hi-st-wait' });
}
/** The rows of every unmet condition. */
export const waitRows = (unmet) => unmet.map(waitRow).join('');

/** What a locked ability needs: `lock` { skill (its name), need, has } for a Level, { weapon, worn } for a weapon; else `text`, the bar's own reason. */
export function lockRows({ level, weapon, text }) {
  if (level) {
    return line(t('ironhud.st_level', { skill: level.skill, level: level.need })) + (Number.isInteger(level.has)
      ? IK.row(t('ironhud.level_now', { skill: level.skill }), whole(level.has)) + IK.row(t('ironhud.levels_left'), whole(level.need - level.has)) : '');
  }
  if (weapon) return line(t('ironhud.need_weapon', { weapon: weapon.need })) + IK.row(t('ironhud.weapon_now'), weapon.worn);
  return line(text);
}

/** What an ability is short of: a rune with Auto-Purchase off, or its ammunition. */
export const missingRows = (rune) => (rune ? line(t('ironhud.need_item', { item: rune }), 'loss') + IK.row(t('ironhud.runes_now'), '0') + IK.row(t('ironhud.auto_buy'), t('ironhud.off')) : line(t('ironhud.need_ammo'), 'loss'));

/** An empty cell: "Available Slot" with the abilities it could take, or "Empty Slot" with none to add. */
export function emptyTipHtml(names) {
  if (!names.length) return IK.tip({ name: t('ironhud.slot_empty') }, IK.row(t('ironhud.available'), t('ironhud.none')));
  const shown = names.slice(0, 6), more = names.length - shown.length;
  return IK.tip({ name: t('ironhud.slot_open') }, shown.map((n, i) => IK.row(i ? '' : t('ironhud.to_add'), n, { tone: 'gold' })).join('') + (more ? IK.row('', t('ironhud.and_more', { n: more })) : ''),
    IK.row(t('ironhud.click'), t('ironhud.add_ability')));
}
