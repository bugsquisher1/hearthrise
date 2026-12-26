// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-details.js — THE HUNT REPORT'S DETAILS (?ui=iron): the whole party's, as label and value rows.
//
// Hunting review 2026-12-23 H48: under Details stood the old card's sentences, "Safe" and "Never under 25% health" (one hero's) over "The party fell
// back 5 times, last when Barrow Pikeman took Una to 4% health" (the party's). Each fact is a row now, and says whose it is by where it stands:
//   PARTY PERFORMANCE   over Details: who dealt, healed and took the most, as shares of the party's
//   TIME IN HUNT        a row a hero, how long and what ended it, when they did not go home as one (../hunt-times.js)
//   LOWEST HEALTH       a row a hero, with what struck it   ·   DEPTH  the Risk, where the hunt stood, the deepest and the last Retreat
//   IMBUEMENTS          a row a worn imbuement, what it did for its hero
//   XP GAINED           a row a hero   ·   HEALING SOURCES  the party's   ·   SUPPLY CONSUMPTION  the party's, what ran out and the cost an hour
//   ATTACKS COUNTERED   the party's, a row an attack with a Counter: stopped, of all it met
//   ABILITY USAGE       the hero picked on the stage: what fired, its share, and what never did with the reason
// Display only, over the stored cards (./report-cards.js) and their reports (../../hunt-view/hunt-report.js): the server's counts. Today's card keeps
// its own lines (../hunt-report.js); a climb's and a training card's Details stay those.
//
//   detailsOf(o)  the sections (pure)   ·   performanceOf(party, own)  who did what (pure)   ·   patchDetails(root, ctx, v)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/early.js';
import '../../data/text/late/ironhud.js';
import { ABILITIES, abilitySkill } from '../../data/abilities.js';
import { HUNT_REPORT } from '../../data/hunt-report.js';
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { whole, gold, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { nameOf } from '../../session/item-sections.js';
import { STANCE_IDS } from '../../session/danger-sections.js';
import { changedSlot } from '../../hunt-view/hunt-report.js';
import { sanitizeSummaries } from '../../hunt-view/summary-model.js';
import { summariesOf } from '../../hunt-view/summary-recorder.js';
import { firedByFood, healthPct, imbueDid, usedName } from '../hunt-report.js';
import { abilityName, itemName, monsterName, skillName } from '../widgets/bits.js';
import { timesOf, stillOut } from '../hunt-times.js';
import { depthOf, longestOf, partsOf } from './report-cards.js';
import { allOwn } from './report-live.js';

const LOW_PCT = 25;
const fin = Number.isFinite;
const times = (n) => '×' + whole(n);

/** What a hero's own report says it fell to: { pm, by, blow }, the least of its sessions, or null. */
function lowOf(card) {
  const lows = partsOf(card).map((c) => c.report && c.report.low).filter(Boolean);
  return lows.length ? lows.reduce((a, b) => (b[0] < a[0] ? b : a)) : null;
}
const reported = (card) => partsOf(card).some((c) => c.report);

function healthRows(party) {
  const told = party.filter((x) => reported(x.card));
  if (!told.length) return [];
  const list = told.map(({ name, card }) => {
    const low = lowOf(card);
    if (!low) return [name, t('early.rd_unhurt')];
    const pct = healthPct(low[0]);
    return [name, t('early.rd_low_by', { pct, monster: monsterName(low[1]) }), pct < LOW_PCT ? 'loss' : '', low[2] && low[2] !== 'basic' ? abilityName(low[2]) : ''];
  });
  const close = told.reduce((n, x) => n + partsOf(x.card).reduce((m, c) => m + ((c.report && c.report.close) || 0), 0), 0);
  return [...list, [t('early.rd_close'), whole(close)]];
}

function depthRows(cur, d) {
  if (!d) return [];
  const risk = d.risk && STANCE_IDS.includes(d.risk) ? t('hunts.stance_' + d.risk) : '', at = (n) => whole(n) + ' / ' + whole(d.of);
  const out = [risk ? [t('early.dc_risk'), d.after && d.risk !== 'bold' ? t('early.rd_risk_after', { stance: risk }) : risk] : null,
    d.held !== null ? [t(cur.live ? 'early.rd_depth_now' : 'early.rd_depth_end'), at(d.held)] : null, d.deep !== null ? [t('early.rd_deepest'), at(Math.max(d.deep, d.held || 0))] : null,
    [t('hud.ir_retreats'), whole(d.n) + (d.n >= HUNT_REPORT.fallsMax ? '+' : '')]];
  if (d.n > 0 && d.last) {
    const [name, pm, monster] = d.last;
    out.push([t('early.rd_last'), t('early.rd_last_at', { name: name || t('report.fell_hero'), pct: healthPct(pm) }), pm < LOW_PCT * 10 ? 'loss' : '']);
    if (monster !== 'unknown') out.push([t('early.rd_by'), monsterName(monster)]);
  }
  return out.filter(Boolean);
}

/* The attacks with a Counter the party met (../../data/foe-attacks.js), a row each: how many its Counter stopped, of all of them */
const attackRows = (d) => ((d && d.attacks) || []).map(([id, landed, countered]) => [abilityName(id), whole(countered) + ' / ' + whole(landed + countered)]);

/**
 * WHO DID WHAT (owner's playtest 2026-12-26: the party won and nothing said why): damage dealt, healing done and damage taken, each with the two heroes who did
 * the most of it as shares of the party's, and every hero's own number in the row's hover. Over Details, not in it. [] for one hero, and where not every
 * hero of the party is this account's (`whole_`), whose part nobody here knows. Pure.
 */
export function performanceOf(party, whole_) {
  if (party.length < 2 || !whole_) return [];
  return [['summary.ir_dealt', 'dealt'], ['summary.ir_healed', 'healed'], ['summary.ir_taken', 'taken']].flatMap(([label, k]) => {
    const all = party.map((x) => ({ name: x.name, n: x.card[k] })), sum = all.reduce((n, x) => n + (Number.isInteger(x.n) ? x.n : 0), 0);
    if (!(sum > 0) || !all.every((x) => Number.isInteger(x.n))) return [];
    const by = all.sort((a, b) => b.n - a.n), part = (x) => x.name + ' ' + Math.round(x.n * 100 / sum) + '%';
    return [[t(label), by.slice(0, 2).filter((x) => x.n > 0).map(part).join(', '), '', by.map((x) => part(x) + '  ' + whole(x.n)).join('\n')]];
  });
}

/* What the supplies cost an hour at each Depth held, THE PARTY'S as the report's Supply Cost is: a hero's report counts its own bill alone (../../core/hunt/report.js `sup`),
   and one hero's 441 gp an hour stood under a party's 33,471 in four (town review 2026-12-23). A Depth not every hero's report names is left out. */
function costRows(party, d) {
  const own = party.map(({ card }) => { const c = longestOf(card); return (c && c.report.depth && c.report.depth.sup) || []; });
  return ((d && d.sup) || []).map(([depth]) => [depth, own.map((list) => list.find((x) => x[0] === depth))]).filter(([, each]) => each.every(Boolean))
    .map(([depth, each]) => [t('early.rd_cost_at', { depth }), gold(each.reduce((n, x) => n + x[1], 0))]);
}

/* what each hero's imbuements did, its sessions of this hunt added up */
function imbueRowsOf(party) {
  return party.flatMap(({ name, card }) => {
    const sum = new Map();
    for (const c of partsOf(card)) for (const [im, n] of (c.report && c.report.imb) || []) sum.set(im, (sum.get(im) || 0) + n);
    return imbueDid([...sum]).map(([imbue, did]) => [party.length > 1 ? name + ' · ' + imbue : imbue, did]);
  });
}

/* the party's supplies, an item a row whoever used it, the most used first; then what ran out, for whom and when, and the cost an hour by Depth */
function supplyRows(party, d) {
  const used = new Map();
  for (const { card } of party) for (const [it, , n] of card.supplies || []) used.set(it, (used.get(it) || 0) + n);
  const dry = party.flatMap(({ name, card }) => partsOf(card).flatMap((c) => ((c.report && c.report.dry) || []).map(([it, ms]) => [t('early.rd_dry', { item: itemName(it) }), ms >= 0 ? t('early.rd_dry_at', { name, time: shortTime(ms) }) : name, 'loss'])));
  return [...[...used].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([it, n]) => [itemName(it), times(n)]), ...dry, ...costRows(party, d)];
}

const WHY = Object.freeze(['never_true', 'mana', 'cooldown', 'no_stock', 'no_target', 'out_of_range', 'gold_short', 'level', 'party_only']);
const whyOf = (uses, why) => (why === 'unlock' && ABILITIES[uses] ? t('early.rd_why_unlock', { skill: skillName(abilitySkill(ABILITIES[uses])), level: ABILITIES[uses].unlock }) : WHY.includes(why) ? t('early.rd_why_' + why) : t('early.rd_unused'));
const shareOf = (kind, pm) => (kind && pm >= 0 ? t(kind === 'd' ? 'early.rd_use_d' : 'early.rd_use_h', { pct: healthPct(pm) }) : '');

/* one hero's bar: each slot that fired (its uses and its share), each that never did with why, and the slot changed since its last hunt here */
function usageRows(card, prev) {
  const c = longestOf(card), r = c && c.report;
  if (!r) return [];
  const bar = r.rules.slice().sort((a, b) => a[2] - b[2]), ch = changedSlot(r, prev), share = ch && ch.kind && ch.nowPm >= 0 ? shareOf(ch.kind, ch.nowPm) : '';
  return [...firedByFood(bar.filter((x) => x[3] > 0), c.supplies).map(([uses, n, kind, pm]) => [usedName(uses), [times(n), shareOf(kind, pm)].filter(Boolean).join(' · ')]),
    ...bar.filter((x) => x[3] === 0).map(([, uses, , , why]) => [usedName(uses), whyOf(uses, why), 'off']),
    ...(share ? [[t('early.rd_changed', { n: ch.place + 1 }), usedName(ch.uses), '', ch.wasPm >= 0 ? t('early.rd_was', { share: shareOf(ch.kind, ch.wasPm) }) : '']] : [])];
}

/**
 * The sections of one report: `cur` the card told, `party` [{ slot, name, card }] its heroes with theirs, `hero` the slot picked, `prev` that hero's report
 * of the hunt before on this ground, `d` the hunt's Depth facts, `out` the names of own heroes it left hunting. [{ id, title, of, rows: [[label, value, tone, hover]] }], an empty one left out. Pure.
 */
export function detailsOf({ cur, party, hero, prev, d, out = [] }) {
  const who = party.find((x) => x.slot === hero) || party[0], xp = party.filter((x) => fin(x.card.xp));
  const heal = ((d && d.heal) || []).map(([src, pm]) => [usedName(src), healthPct(pm) + '%']);
  return [
    { id: 'times', title: t('summary.times_head'), rows: timesOf({ cur, party, out }) },
    { id: 'low', title: t('early.rd_low'), rows: healthRows(party) },
    { id: 'depth', title: t('glossary.word_depth'), rows: depthRows(cur, d) },
    { id: 'xp', title: t('summary.ir_fig_xp'), rows: party.length > 1 ? xp.map((x) => [x.name, t('summary.ir_xp', { amount: whole(x.card.xp) })]) : [] },
    { id: 'heal', title: t('early.rd_heal'), rows: heal },
    { id: 'attacks', title: t('early.rd_attacks'), rows: attackRows(d) },
    { id: 'imb', title: t('satchel.imbuements'), rows: imbueRowsOf(party) },
    { id: 'sup', title: t('hunting.supplies_used'), rows: supplyRows(party, d) },
    { id: 'use', title: t('report.rules_head'), of: party.length > 1 && who ? who.name : '', rows: who ? usageRows(who.card, prev) : [] },
  ].filter((s) => s.rows.length);
}

/* that hero's report of the hunt before this one on the same ground (its list runs newest first) */
function prevOf(cs, card) {
  const list = sanitizeSummaries(summariesOf(cs)), mine = new Set(partsOf(card).map((c) => c.id)), from = card.live ? 0 : list.findIndex((c) => mine.has(c.id)) + 1;
  const was = list.slice(from).find((c) => c.hunt === card.hunt && c.report && !mine.has(c.id));
  return was ? was.report : null;
}

/* one section: its head, and its rows */
const sectionEl = (doc, id) => element(doc, '<section class="rp-grp" data-sec="' + id + '"><h4 class="ik-sec"><span></span><b class="rp-tot"></b></h4><div class="rp-rows"></div></section>');
function paintSection(el, doc, s) {
  text(el.querySelector('h4 span'), s.title); text(el.querySelector('.rp-tot'), s.of || '');
  rows(el.querySelector('.rp-rows'), s.rows.map((r, i) => ({ r, i })), { key: (x) => String(x.i), build: () => element(doc, IK.row('', '')),
    patch: (li, { r: [label, value, tone = '', hover = ''] }) => { text(li.firstElementChild, label); const b = li.lastElementChild; text(b, value); cls(b, 'is-loss', tone === 'loss'); cls(b, 'is-off', tone === 'off'); attr(li, 'title', hover || null); } });
}

/** Paint them inside the card's Details, and who did what over it; `cards` ./report-cards.js cardsOf, `heroes` the stage's, `hero` the slot it has picked. */
export function patchDetails(root, ctx, { cur, cards, heroes, hero }) {
  const more = root.querySelector('.hsum-more');
  if (!more) return;
  let host = more.querySelector(':scope > .rp-more');
  if (!host) more.appendChild(host = element(ctx.doc, '<div class="rp-more"></div>'));
  prop(host, 'hidden', !cur);
  const party = cur ? heroes.filter((o) => cards.has(o.slot)).map((o) => ({ slot: o.slot, name: nameOf(o) || '', card: cards.get(o.slot), cs: o })) : [], who = party.find((x) => x.slot === hero) || party[0];
  const list = cur ? detailsOf({ cur, party, hero, prev: who ? prevOf(who.cs, who.card) : null, d: depthOf(cur, cards), out: stillOut(ctx.peers(), cur, party.map((x) => x.cs)) }) : [];
  prop(more, 'hidden', !!cur && !list.length);
  /* a hunt still on is saved a hero at a time, so its shares wait for its end */
  const did = { id: 'party', title: t('early.rd_party'), rows: cur && !cur.live && !cur.train ? performanceOf(party, allOwn(ctx, cards)) : [] };
  let perf = more.parentElement.querySelector(':scope > [data-sec="party"]');
  if (!perf && did.rows.length) more.before(perf = sectionEl(ctx.doc, did.id));
  if (perf) { prop(perf, 'hidden', !did.rows.length); paintSection(perf, ctx.doc, did); }
  rows(host, list, { key: (s) => s.id, build: (s) => sectionEl(ctx.doc, s.id), patch: (el, s) => paintSection(el, ctx.doc, s) });
}
