// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/action-iron/when.js — USE WHEN (Configure Action, ?ui=iron; the owner's leftover screens, 2026-12-22).
//
// Up to three conditions, a line each, all of which must hold: what is tested, whose, how it is compared, the value, and under a number the part of
// the bar it holds for (red for Health, blue for Mana, pips for a count). A share's line can be dragged; under Health the largest hit the hunt lands is
// marked on it. An ability with one better moment (an interrupt, a heal, a hit on several) offers that moment and Whenever Ready side by side, so the choice
// is seen before the list of tests is (Tyler 2026-12-30: "the depth of ability configuration and conditional rules"). Every test, comparison and range is src/data/condition-metrics.js's row; the picks are the draft's (../../bar-draft.js) until Save.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/configure.js';
import '../../../data/text/late/ironhud.js';
import { ABILITIES } from '../../../data/abilities.js';
import { MAX_CONDITIONS, METRICS } from '../../../data/condition-metrics.js';
import { HUNT_ROLES } from '../../../data/hunt-roles.js';
import { STATUSES } from '../../../data/statuses.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { suggestedConditions } from '../../../core/hunt/conditions.js';
import { rangeFor, subjectsFor, testsFor } from '../../action-tests.js';
import { valueIds, valueName } from '../../bar-draft.js';
import { roleName } from '../../role-name.js';

const METRIC = new Map(METRICS.map((m) => [m.id, m]));
export const metricOf = (c) => METRIC.get(c.metric) || METRICS[0];
/* the most pips a count draws; more (a supply's thousands) has none */
const PIPS = 8;
const isShare = (m) => m.value === 'pct', isNumber = (m) => m.value === 'pct' || m.value === 'count';

/* the moment an ability is better held for, by the test it starts with */
const MOMENTS = Object.freeze({ target_winding_up: 'windup', enemies_in_aoe: 'crowd', enemies_in_range: 'near', self_hp_pct: 'low', ally_hp_pct: 'ally_low' });
const NAMED = Object.freeze({ windup: 'configure.test_target_winding_up', near: 'configure.way_crowd' });
/**
 * The two rules an ability is chosen between: { way, conds, n }, the second one's name, its conditions and its number; null for an ability with no one better
 * moment, or once the slot holds conditions of the player's own. An interrupt starts at Whenever Ready and is offered the wind-up it ends. Pure.
 */
export function momentOf(a, conds = []) {
  if (!a || a.type !== 'ability' || !ABILITIES[a.id] || conds.length > 1) return null;
  const own = suggestedConditions(a), c = own.length ? own : ABILITIES[a.id].interrupts === true ? [{ metric: 'target_winding_up', op: 'eq', value: true }] : [], way = c.length === 1 ? MOMENTS[c[0].metric] : null;
  if (!way || (c[0].metric === 'self_hp_pct' && !/^lte?$/.test(c[0].op)) || (conds.length && conds[0].metric !== c[0].metric)) return null;
  const at = conds[0] || c[0];
  return at.op === c[0].op ? { way, conds: c, n: at.value } : null;
}

/* A subject's name: a role, a share of Health, or its own row. */
function whoName(m, k) {
  if (m.id === 'allies_below') return t('configure.under', { pct: k.replace('under_', '') });
  if (m.id === 'target_stacks') return STATUSES[k] ? STATUSES[k].name : k;
  if (Object.hasOwn(HUNT_ROLES, k)) return roleName(k);
  if (m.id === 'enemy_casting') return t('configure.at_' + k);
  if (m.id === 'item_qty') return t('configure.left_' + k);
  return m.id === 'effect_missing' ? t('configure.on_' + k) : t('configure.who_' + k);
}
function opName(m, op) {
  if (m.value === 'effect') return op === 'has_effect' ? t('configure.has_effect') : t('configure.lacks_effect');
  if (m.value === 'pct') return t('configure.pct_' + op);
  return m.value === 'count' ? t('configure.num_' + op) : t('configure.val_' + op);
}

/* `--cfa-n`: the letters of what is chosen, so a line of five parts gives each the room its own words need (iron-action.css .is-five) */
const select = (f, i, list, value, label, c = '') => '<select class="cfa-sel' + (c ? ' ' + c : '') + '" style="--cfa-n:' + (list.find(([v]) => v === value) || ['', ''])[1].length + '" data-hs-act="cfg-f" data-f="' + f + '" data-i="' + i + '" data-focus="' + f + '.' + i + '" data-tip="cond.' + i + '" aria-label="' + esc(label) + '">'
  + list.map(([v, words]) => '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(words) + '</option>').join('') + '</select>';
const press = (x, i, sign, label, off, c) => IK.btn(sign, { act: 'cfg', cls: c, attrs: { 'data-x': x, 'data-i': i, 'data-focus': x + '.' + i, 'data-off': !!off, 'aria-label': label } });

/** The part of a share's bar a condition holds for: [from, to], percent. */
export function spanOf(op, v) {
  if (op === 'lt' || op === 'lte') return [0, v];
  return op === 'gt' || op === 'gte' ? [v, 100] : op === 'eq' ? [Math.max(0, v - 1), Math.min(100, v + 1)] : [0, 100];
}
const holds = Object.freeze({ lt: (n, v) => n < v, lte: (n, v) => n <= v, gt: (n, v) => n > v, gte: (n, v) => n >= v, eq: (n, v) => n === v, ne: (n, v) => n !== v });

/* the line under a number: a share's bar with its mark (and `hit`, the largest hit as a share of Health), or a count's pips */
function gauge(m, c, i, hit, top) {
  if (isShare(m)) {
    const [from, to] = spanOf(c.op, c.value);
    return '<div class="cfa-gauge ' + (/mana/.test(m.id) ? 'is-mana' : 'is-hp') + '" data-hs-act="cfg-drag" data-i="' + i + '" aria-hidden="true"><i style="left:' + from + '%;width:' + (to - from) + '%"></i><u style="left:' + c.value + '%"></u>'
      + (hit === null ? '' : '<s style="left:' + hit.toFixed(1) + '%"></s>') + '</div>';
  }
  if (top > 100) return '';
  const n = Math.min(PIPS, top);
  return '<div class="cfa-gauge is-pips" aria-hidden="true">' + Array.from({ length: n }, (_, k) => '<i' + (holds[c.op](k + 1, c.value) ? ' class="is-on"' : '') + '></i>').join('') + '</div>';
}

/** A condition whole, a row a part: what the tooltip of a choice that does not fit its box reads. */
export function condTip(c) {
  const m = metricOf(c), who = m.subject ? whoName(m, c.subject || Object.keys(m.subject)[0]) : '', value = isShare(m) ? c.value + '%' : isNumber(m) ? whole(c.value) : m.value === 'bool' ? '' : valueName(m, String(c.value));
  return IK.tip({ name: t('configure.test_' + m.id) }, (who ? IK.row(t('configure.whose'), who) : '') + (m.value === 'bool' ? '' : IK.row(t('configure.compared'), opName(m, c.op) + (isNumber(m) ? ' ' + value : '')))
    + (isNumber(m) || !value ? '' : IK.row(t(m.value === 'move' ? 'configure.move' : 'configure.effect'), value)));
}

/** What the conditions come to (../../slot-waits.js setupState), as the block's note and its tooltip name it. */
export const noteName = (note) => (note.k === 'waits' ? t('configure.waits', { n: note.need }) : t(note.k === 'kept' ? 'configure.kept' : 'configure.never'));

function lineHtml(c, i, bad, hit, a, discipline) {
  const m = metricOf(c), num = isNumber(m), ids = valueIds(m, discipline, c.value, a), subject = m.subject ? subjectsFor(m, a, c.subject || Object.keys(m.subject)[0]) : null;
  const who = subject ? select('subject', i, subject.map((k) => [k, whoName(m, k)]), c.subject || subject[0], t('configure.whose'), 'is-who') : '';
  const [lo, hi] = rangeFor(m, a) || [0, 0];
  return '<li class="cfa-line' + (num && subject ? ' is-five' : '') + (bad ? ' is-bad' : '') + '" data-cond="' + i + '"><span class="cfa-glue">' + (i ? esc(t('ironhud.and')) : '') + '</span>'
    + select('metric', i, testsFor(a, m.id).map((x) => [x.id, t('configure.test_' + x.id)]), m.id, t('configure.test', { n: i + 1 }), 'is-test')
    + (m.subjectAfter ? '' : who)
    + (m.value === 'bool' ? '' : select('op', i, m.ops.map((o) => [o, opName(m, o)]), c.op, t('configure.compared'), 'is-op'))
    + (num ? '<span class="cfa-num">' + press('dec', i, '−', t('configure.less'), Number(c.value) <= lo, 'cfa-step') + '<label class="cfa-val"><input type="text" inputmode="numeric" data-hs-act="cfg-f" data-f="value" data-i="' + i + '" data-focus="value.' + i + '" aria-label="' + esc(t('configure.value')) + '" value="' + esc(c.value) + '">'
      + (isShare(m) ? '<small>%</small>' : '') + '</label>' + press('inc', i, '+', t('configure.more'), Number(c.value) >= hi, 'cfa-step') + '</span>' : '')
    + (m.subjectAfter ? who : '')
    + (ids ? select('effect', i, ids.map((id) => [id, valueName(m, id)]), String(c.value), t(m.value === 'move' ? 'configure.move' : 'configure.effect'), 'is-effect') : '')
    + (num || ids ? '' : '<span class="cfa-fill"></span>')
    + press('drop', i, '×', t('ironhud.remove'), false, 'is-link cfa-drop') + (num ? gauge(m, c, i, hit, hi) : '') + '</li>';
}

/**
 * The block. `d`: the draft; `risk`: ../../action-facts.js healRisk's { hit, at } with `max` the hero's Health, or null; `note`: ../../slot-waits.js
 * setupState's; `bad`: the condition the server refused, or null. { head, list }: written apart, so a warning that changes never redraws a box being typed in.
 */
const way = (id, name, words, on) => '<button type="button" class="cfa-way" data-hs-act="cfg" data-x="way" data-way="' + id + '" data-focus="way.' + id + '" aria-pressed="' + on + '"><i aria-hidden="true"></i><b>' + esc(name) + '</b><small>' + esc(words) + '</small></button>';
export function whenHtml(d, { risk, note, bad, discipline }) {
  const shot = d.action.type === 'attack_with_item', c = d.conditions, two = momentOf(d.action, c);
  const at = risk ? c.findIndex((x) => x.metric === 'self_hp_pct' && (x.op === 'lt' || x.op === 'lte')) : -1;
  const said = risk ? '<span class="cfa-note is-bad" tabindex="0" data-hs-act="cfg-tip" data-tip="risk">' + esc(t('configure.hit_taken')) + ' <b>' + whole(risk.hit) + '</b> ' + esc(t('configure.at_use')) + ' <b>' + whole(risk.at) + '</b></span>'
    : note.k ? '<span class="cfa-note' + (note.k === 'waits' || note.k === 'kept' ? '' : ' is-bad') + '" tabindex="0" data-hs-act="cfg-tip" data-tip="note">' + esc(noteName(note)) + '</span>' : '';
  const ways = two ? '<li class="cfa-ways" role="group" aria-label="' + esc(t('ironhud.use_when')) + '">' + way('ready', t('ironhud.when_ready'), t('configure.way_ready'), !c.length)
    + way('moment', t(NAMED[two.way] || 'configure.way_' + two.way), t('configure.way_' + two.way + '_say', { n: two.n }), !!c.length) + '</li>' : '';
  /* a moment that is only yes or no is all said on its card: no line under it says it again */
  const said1 = !!two && c.length === 1 && metricOf(c[0]).value === 'bool' && bad === null;
  const add = c.length < MAX_CONDITIONS ? '<li class="cfa-line is-add">' + (c.length || two ? '<span class="cfa-glue"></span>' : '<b>' + esc(t(shot ? 'ironhud.every_shot' : 'ironhud.when_ready')) + '</b>')
    + IK.btn('+ ' + t('configure.add'), { act: 'cfg', link: true, cls: 'cfa-add', attrs: { 'data-x': 'add', 'data-focus': 'add' } }) + '</li>' : '';
  return { head: IK.sec(t('ironhud.use_when')) + said, list: d.action.id ? ways + (said1 ? [] : c).map((x, i) => lineHtml(x, i, bad === i, i === at ? Math.min(100, (risk.hit / risk.max) * 100) : null, d.action, discipline)).join('') + add : '' };
}

/** A typed or dragged value kept inside its test's range on action `a`. */
export function within(c, v, a) {
  const [lo, hi] = rangeFor(metricOf(c), a) || [0, 0];
  return Math.max(lo, Math.min(hi, Math.round(Number(v)) || 0));
}
