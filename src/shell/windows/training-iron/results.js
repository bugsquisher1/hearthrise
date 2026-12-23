// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-iron/results.js — THE RIGHT SIDE (?ui=iron): when the session ends, what it comes to, and the first twelve hours.
//
// End Training At shows only while the server takes limits (the section's `limits`); without them the figures run to the server's own end (its
// longest session, or the gold), and one line says so. Every figure is ./plan.js's forecast; a running session's limits are the server's, shown
// as words, with nothing to press. Display only.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/yard.js';
import { IK } from '../../../render/iron-kit.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { skillWord } from '../../training-words.js';
import { trainingFee } from '../../../data/training.js';
import { HOUR, OPEN_HOURS, TILES } from './plan.js';
import { at, pct, pctWords, pickHtml, span, tipHtml, tipOn } from './parts.js';
import { FORECAST_HOURS } from '../../../core/training-forecast.js';

/** What each limit can be set to. The levels are so many past the skill's own. */
export const LIMITS = Object.freeze({ hours: Object.freeze([1, 4, 8, 12, 24, 72]), level: Object.freeze([1, 2, 3, 5, 10]), reserve: Object.freeze([10000, 50000, 100000, 250000, 500000]) });
const NAMES = Object.freeze({ hours: 'yard.duration', level: 'yard.target_level', reserve: 'yard.gold_reserve' });
const gp = (n) => t('yard.price', { gold: whole(n) });

/* a skill whose word is long (Corpo a Corpo, Walka wręcz) is drawn smaller, and its limit says the level alone */
const longName = (p) => skillWord(p.skill).length > 8;

/* a limit's choices: none, the list, and the one that stands when it is on neither (a running session's) */
function optsOf(p, k) {
  const cur = p.stop[k], level = p.levels[p.skill] ? p.levels[p.skill].level : 1;
  const list = k === 'hours' ? LIMITS.hours.filter((h) => !p.tr.maxHours || h <= p.tr.maxHours) : k === 'level' ? LIMITS.level.map((d) => level + d) : LIMITS.reserve;
  const all = cur && !list.includes(cur) ? [...list, cur].sort((a, b) => a - b) : list;
  return [[null, t(k === 'hours' ? 'yard.no_limit' : k === 'level' ? 'yard.none' : 'yard.none_reserve')], ...all.map((v) => [v, k === 'hours' ? span(v * HOUR) : k === 'level' ? (longName(p) ? t('yard.level', { level: v }) : at(p.skill, v)) : gp(v)])];
}

function stopHtml(p, tips, k) {
  const { forecast: f, view, run, sc } = p, on = p.stop[k], first = !!f && !f.open && f.end.includes(k), set = Object.values(p.stop).filter(Boolean).length;
  const ms = on && f ? f.alone(k) : null;
  const says = !on ? t('yard.not_set') : !f ? '' : ms === null ? t('yard.span_over', { d: Math.floor(FORECAST_HOURS / 24) }) : t('yard.after', { time: span(ms) });
  return '<div' + (k === 'reserve' ? tipOn(tips, 'reserve', () => tipHtml(t(NAMES.reserve), [], lines([t('yard.tip_reserve'), p.q && p.q.reserve !== null ? t('yard.tip_reserve_default') : '']))) : '') + '><span class="tr-lab">' + esc(t(NAMES[k])) + '</span>'
    + (run ? '<b class="tr-fixed">' + esc((optsOf(p, k).find((o) => o[0] === (on || null)) || ['', ''])[1]) + '</b>' : pickHtml({ id: k, label: t(NAMES[k]), on: on || null, opts: optsOf(p, k), open: view.open === k, off: sc.pending }))
    + '<span class="tr-when' + (first ? ' is-first' : '') + '">' + esc(says) + (first && set > 1 ? ' <b>' + esc(t('yard.first')) + '</b>' : '') + '</span></div>';
}

/* what ends a session besides what the player sets, in one line */
function noteWords(p) {
  const max = p.tr.maxHours, any = Object.values(p.stop).some(Boolean), gold = p.home ? '' : '_gold', v = { hours: max || 0 };
  if (!p.tr.limits || (!any && max)) return max ? t('yard.note_max' + gold, v) : t('yard.note_open' + gold);
  if (!any) return t('yard.note_none' + gold);
  if (p.run) return t('yard.note_first');   // a line less: the bar over the World takes room while the hero trains
  return t('yard.note_first' + (max && p.stop.hours !== max ? '_max' : '') + gold, v);
}

const nameOfEnd = (p, k) => (k === 'max' ? t('yard.max_name', { hours: p.tr.maxHours }) : t(NAMES[k]));
/** What ends it, every condition met at that moment: "Duration Reached", "Duration and Target Level Reached, Gold Runs Out". */
export function endWords(p, end) {
  if (!end.length) return t('yard.end_hand');
  if (end.length === 1) return t('yard.end_' + end[0], { hours: p.tr.maxHours || 0 });
  const names = end.filter((k) => k !== 'gold').map((k) => nameOfEnd(p, k)), gold = end.includes('gold');
  if (names.length === 1) return t('yard.end_and_gold', { name: names[0] });
  if (gold) return t('yard.end_two_gold', { first: names[0], last: names[1] });
  return names.length === 2 ? t('yard.end_two', { first: names[0], last: names[1] }) : t('yard.end_three', { first: names[0], second: names[1], last: names[2] });
}

const lines = (list) => list.filter(Boolean);
function cellHtml(tips, id, label, value, cls, card) {
  return '<div' + (cls ? ' class="' + cls + '"' : '') + (card.length ? tipOn(tips, 'cell-' + id, () => tipHtml(label, [], card)) : '') + '><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
}

function resultsHtml(p, tips) {
  const f = p.forecast, a = f.now, z = f.last, fee = trainingFee(a.level), used = a.boostMs - z.boostMs, feeV = { fee: whole(fee), later: whole(z.fee), skill: skillWord(p.skill), level: z.level };
  const side = (cls, k, o) => '<div class="' + cls + '"><span>' + esc(k) + '</span><b>' + esc(at(p.skill, o.level)) + '</b><u>' + esc(pctWords(o)) + '</u></div>';
  return '<div class="tr-plate ik-panel"><div class="tr-to' + (longName(p) ? ' is-long' : '') + '">' + side('is-from', t('yard.now'), a) + '<i aria-hidden="true"></i>' + side('is-to', f.open ? t('yard.after_h', { n: OPEN_HOURS }) : t('yard.at_end'), z) + '</div><div class="tr-cells">'
    + cellHtml(tips, 'time', t(p.run && !f.open ? 'yard.time_left' : 'yard.duration'), f.open ? t('yard.no_limit') : span(z.ms - f.age), '', [])
    + cellHtml(tips, 'cost', t(p.run ? 'yard.remaining_cost' : 'yard.total_cost'), p.home ? t('yard.free') : gp(z.spent - a.spent), '', p.home ? [] : lines([t(z.level > a.level ? 'yard.tip_cost_later' : 'yard.tip_cost', feeV), !f.open && z.unusedMs >= 60000 ? t('yard.tip_unused', { time: span(z.unusedMs) }) : '']))
    + cellHtml(tips, 'left', t('yard.gold_left'), gp(z.left), 'is-gold', [])
    + cellHtml(tips, 'xp', t('yard.xp_gained'), whole(z.gained - a.gained), '', [used > 0 ? t('yard.tip_xp_items', { time: span(used) }) : t('yard.tip_xp_plain')])
    + '</div><div class="tr-end' + (f.end.includes('gold') ? ' is-bad' : '') + '"><span>' + esc(t('yard.ends_when')) + '</span><b>' + esc(endWords(p, f.end)) + '</b></div></div>';
}

/* four marks on the same session, then its first twelve hours as one line: the item's time lit, a mark at each new level */
function hoursHtml(p, tips) {
  const f = p.forecast, a = f.now, endMs = f.open ? null : f.last.ms - f.age, LINE = TILES[TILES.length - 1] * HOUR, share = (ms) => (ms / LINE * 100).toFixed(2) + '%';
  const tiles = TILES.map((n, i) => {
    const o = f.tiles[i], cut = endMs !== null && endMs < n * HOUR, cost = o.spent - a.spent, used = a.boostMs - o.boostMs;
    const rows = () => [[t('yard.skill'), t('yard.skill_at', { skill: skillWord(p.skill), level: o.level, pct: pct(o) })], [t('yard.xp_gained'), whole(o.gained - a.gained)]].concat(used > 0 ? [[t('yard.boosted_hours'), span(used)]] : [],
      p.home ? [[t('yard.gold_spent'), t('yard.none')]] : [[t('yard.gold_spent'), gp(cost)], [t('yard.fee_then'), gp(o.fee)], [t('yard.gold'), gp(o.left)]]);
    return '<div class="tr-tile' + (cut ? ' is-cut' : '') + '"' + tipOn(tips, 'tile-' + n, () => tipHtml(t('yard.after_h', { n }), rows(), [], cut ? t('yard.ends_after', { time: span(endMs) }) : t('yard.forecast'))) + '><em>' + esc(t('yard.after_h', { n })) + '</em><b>' + esc(at(p.skill, o.level)) + '</b>'
      + '<i class="tr-bar"><i style="width:' + pct(o) + '%"></i></i><span>' + esc(pctWords(o)) + '</span><u>' + esc(p.home ? t('yard.free') : gp(cost)) + '</u></div>';
  }).join('');
  const run = Math.min(LINE, endMs === null ? LINE : endMs), lit = Math.min(run, a.boostMs), stops = endMs !== null && endMs < LINE;
  const line = '<div class="tr-line"' + tipOn(tips, 'line', () => tipHtml(t('yard.first_12h'), [], lines([lit > 0 ? t('yard.tip_line_boost', { time: span(lit) }) : '', t('yard.tip_line', { skill: skillWord(p.skill) }), stops ? t('yard.tip_line_end', { time: span(endMs) }) : '']))) + '>'
    + '<i class="is-run" style="width:' + share(run) + '"></i>' + (lit > 0 ? '<i class="is-item" style="width:' + share(lit) + '"></i>' : '') + Array.from({ length: 11 }, (_, i) => '<s style="left:' + share((i + 1) * HOUR) + '"></s>').join('')
    + marksHtml(f.ups.filter((u) => u.ms <= run), share) + (stops ? '<b class="is-end" style="left:' + share(endMs) + '"></b>' : '') + '</div>';
  const said = lit <= 0 ? '' : a.boostMs < Math.min(LINE, run) ? t('yard.double_then', { time: span(a.boostMs) }) : t('yard.double_all');
  return '<div class="tr-tiles' + (longName(p) ? ' is-long' : '') + '">' + tiles + '</div>' + line + (said ? '<p class="tr-note is-dim">' + esc(said) + '</p>' : '');
}
/* a low skill gains levels faster than their numbers fit: every level keeps its mark, a number stands only clear of the last one */
function marksHtml(ups, share) {
  let last = -Infinity;
  return ups.map((u) => { const far = u.ms - last >= HOUR * 0.75; if (far) last = u.ms; return '<b style="left:' + share(u.ms) + '">' + (far ? '<span>' + u.level + '</span>' : '') + '</b>'; }).join('');
}

/** What training costs this hero an hour and a day, and every training hero of the account together when there are others. '' where gold is not spent. Pure. */
export function costRows(p) {
  const feeH = p.run ? p.run.feeH : p.q ? p.q.feeH : 0, o = p.tr.others || { n: 0, feeH: 0 };
  if (p.home || !(feeH > 0)) return [];
  const rate = (h) => t('yard.cost_rate', { hour: whole(h), day: whole(h * 24) });
  return [[t('yard.cost'), rate(feeH)]].concat(o.n > 0 ? [[t('yard.cost_all', { count: o.n + 1 }), rate(feeH + o.feeH)]] : []);
}
const costHtml = (p) => costRows(p).map((r) => '<div class="tr-cost"><span class="tr-lab">' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>').join('');

/** End Training At, or '' while the server takes no limits. */
export function stopsHtml(p, tips) {
  if (!p.tr.limits || !p.skill) return '';
  return IK.sec(t('yard.sec_stop')) + '<div class="tr-stops">' + stopHtml(p, tips, 'hours') + stopHtml(p, tips, 'level') + (p.home ? '' : stopHtml(p, tips, 'reserve')) + '</div>' + costHtml(p) + '<p class="tr-note">' + esc(noteWords(p)) + '</p>';
}

/** Expected Results. */
export function aheadHtml(p, tips) {
  const f = p.forecast;
  if (!f) return '';
  const none = !p.run && f.last.ms === 0;
  return IK.sec(t('yard.sec_results')) + (none ? '<p class="tr-note is-why">' + esc(t(f.end.includes('gold') ? 'yard.no_gold' : 'yard.why_reserve')) + '</p>' : resultsHtml(p, tips))
    + (p.tr.limits ? '' : '<p class="tr-note is-under">' + esc(noteWords(p)) + '</p>');
}

/** Hour by Hour, or '' when there is no hour to show. */
export function hoursPart(p, tips) {
  const f = p.forecast;
  return !f || (!p.run && f.last.ms === 0) ? '' : IK.sec(t('yard.sec_hours')) + hoursHtml(p, tips);
}
