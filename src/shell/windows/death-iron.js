// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/death-iron.js — THE DEATH CARD (?ui=iron; owner-approved prototype, 2026-12-22): the `death` window as a light card beside
// the party panel, so a hunt that goes on stays in view. windows/death.js hands it the window while the switch is on; it opens and is dismissed
// as the popup is (../death-popup.js), for the hero on screen or another own hero of its party (deathSubject).
//
//   THE BAND     "Brannoc was slain by Sump Slime.", and Close
//   THE ROWS     Level XP Lost over the Level's bar (the part lost in red), each skill's XP, the Blessing
//   PARTY        while its party hunts on: the Risk the death changed and the Depths it cost (the server's danger section and the report's falls)
//   RETURN       a hero slain on Bold goes back by itself (3506-hero-back.sql): the time left, the hunt's lower Depth Limit, the Risk until then, and Stay in Town
//   THE PRESSES  Rejoin Party or Change Ground, and Bless <hero> with its price (asked first when it costs gold)
//   DETAILS      what the hero does now, the Levels, the last seconds, what would have helped, the Hunt Summary: in the rows' own place, so the
//                card keeps its size and its presses, and never lies over the action bar
//
// Every number is the server's; one it did not send leaves its row out. Built once, patched in place.
//   deathCardHtml() · deathCardTitle(ctx) · patchDeathCard(body, ctx) · actDeathCard(ctx, body, action, ev)
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { deathSubject, deathWords, deathWayWords, deathLevels, blessingsMissing } from '../death-popup.js';
import { nameOf, blessingsOf, goldOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { huntReportOf } from '../../session/report-sections.js';
import { depthOf } from '../../session/danger-sections.js';
import { heroBackOf } from '../../session/hunt-after-sections.js';
import { stayInTown } from '../../session/danger-intents.js';
import { deathLogOf, levelOf } from '../../session/character-sections.js';
import { leadPlays } from '../go-ask.js';
import { RISKS } from '../../data/danger.js';
import { wayBackOf, rejoinAndSay, diedWords } from '../fallen.js';
import { rejoinIronAsk, returnsIn, whereNow } from '../widgets/iron-fallen.js';
import { asksFirst, askStands, askUpOf, dropAsk, holdAsks } from '../armed-ask.js';
import { blessAll } from '../bless-all.js';
import { runIntent } from '../intent-words.js';
import { monsterName } from '../widgets/bits.js';
import { skillWord } from '../training-words.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/early.js';
import '../../data/text/late/ironhud.js';
import '../../data/text/late/depth.js';

const MINUS = '\u2212';
/* THE BLESS PRESS BREAKS BEFORE ITS PRICE, never inside a name or an amount (hunting review H75: "Bless Cyrus" over "Vale"); a name past LONG_NAME letters takes the
   narrower face (early.css), so twenty stand whole */
const LONG_NAME = 13, held = (words) => String(words).replace(/ /g, '\u00a0'), dashed = (words) => words.replace(' \u2014', '\u00a0\u2014');
const SAID = new WeakMap();
const saidOf = (cs) => { let s = SAID.get(cs); if (!s) { s = holdAsks('death', { msg: '', msgAt: null, asked: null, pending: false, more: false }); SAID.set(cs, s); } return s; };

/** The death on the card: the one it opened for, else (opened by its key) the newest on the hero's record. `fresh`: its hunt is the last one. */
function shownOf(ctx) {
  const d = deathSubject(ctx), cs = ctx.character;
  if (d) return Object.assign({ fresh: true }, d);
  const log = deathLogOf(cs), h = huntOf(cs), row = log && log[0];
  return row ? { cs, session: row.session || '', row, fresh: !!h && h.ended && h.sessionId === row.session } : null;
}
const wayOf = (ctx, cs) => { const w = ctx.account ? wayBackOf(ctx.account, cs) : null; return w && !w.full ? w : null; };

export function deathCardHtml() {
  return '<div class="dc"><p class="dc-empty" hidden>' + t('panes.no_death_to_show') + '</p><div class="dc-in">'
    + '<div class="dc-swap"><div class="dc-sum"><div class="dc-xp"></div><div class="dc-bar"></div><div class="dc-rows"></div>'
    + '<section class="dc-party" hidden>' + IK.sec(t('early.dc_party')) + '<div class="dc-rows"></div><p class="dc-note"></p>' + IK.btn(t('ironhud.stay'), { act: 'death-stay', link: true }) + '</section></div>'
    + '<section class="dc-details is-off"><div class="dc-rows"></div><p class="dc-what"></p><p class="dc-why"></p>' + IK.btn(t('panes.hunt_summary'), { act: 'death-summary', link: true }) + '</section></div>'
    + '<p class="hh-intent-msg dc-say" role="status"></p>'
    + '<div class="dc-foot">' + IK.btn('', { act: 'death-way', cls: 'is-primary' }) + IK.btn('', { act: 'death-bless' }) + '</div>'
    + IK.btn('', { act: 'death-more', link: true, cls: 'dc-more' })
    + '</div></div>';
}

/** The band: who fell, and to what. */
export function deathCardTitle(ctx) {
  const d = shownOf(ctx);
  if (!d) return null;
  const name = nameOf(d.cs) || t('away.your_hero');
  return d.row.monster ? t('summary.rp_slain', { name, monster: monsterName(d.row.monster) }) : diedWords(name, d.row.hunt, null);
}

const paintRows = (host, doc, list) => rows(host, list.filter(Boolean).map(([label, value, tone], i) => ({ i, label, value, tone: tone || '' })), { key: (f) => String(f.i),
  build: () => element(doc, IK.row('', '')),
  patch: (el, f) => { const b = el.lastElementChild; text(el.firstElementChild, f.label); text(b, f.value); cls(b, 'is-loss', f.tone === 'loss'); cls(b, 'is-gain', f.tone === 'gain'); } });

/** The Level's bar after the death: { level, left, lost } as shares of the Level, or null once the hero's XP is no longer that death's. Pure. */
export function barOf(lv, row) {
  const lost = row.xpLost.level;
  if (!lv || !(lost > 0) || (row.levelTo !== null && row.levelTo !== lv.level)) return null;
  const left = Math.min(1, lv.into / lv.need);
  return { level: lv.level, left, lost: Math.min(1 - left, lost / lv.need) };
}

/** Its wait to go back to the hunt it fell on, or null. */
const backOf = (d) => { const b = heroBackOf(d.cs); return b && b.session === d.row.session ? b : null; };

/** What the death changed for the party that hunts on: [label, value] rows, and the line under them when it lowered the Risk. */
function partyRows(ctx, d, way, back) {
  const mate = (way && way.mate) || ctx.character, out = [], h = huntOf(mate);
  let plays = way && way.hunt ? leadPlays(ctx.account, mate.slot, way.hunt) : null;
  /* until the party's hunt saves after the death (98 s played, review H147) its Risk still reads as before: the rule says what it is now. A hunt begun since keeps its own, and a Risk whose start the server
     did not send (a member not in the hunt) is said as it stands: it was lowered a second time, "Steady → Careful" after a death on Bold (2026-12-25) */
  if (plays && plays.risk && plays.from === plays.risk && RISKS[plays.risk] && h && h.huntFromMs !== null && h.huntFromMs <= d.row.atMs) plays = { from: plays.risk, risk: RISKS[plays.risk].afterDeath };
  const lowered = !!plays && !!plays.from && plays.from !== plays.risk;
  if (plays && plays.risk) out.push([t('early.dc_risk'), (lowered ? t('hunts.stance_' + plays.from) + ' \u2192 ' : '') + t('hunts.stance_' + plays.risk)]);
  if (back) {
    if (back.limit !== null) out.push([t('depth.limit'), (back.from > back.limit ? back.from + ' \u2192 ' : '') + back.limit]);
    out.push([t('early.dc_returns'), returnsIn(d.cs, back)]);
  }
  if (!way) return { list: out, note: '' };
  const name = nameOf(d.cs), falls = [mate, d.cs, ctx.character].map((o) => ((huntReportOf(o) || {}).falls || []).filter((f) => f.pm === 0 && f.name === name)).find((l) => l.length) || [];
  const f = falls[falls.length - 1], a = f && depthOf(way.hunt, f.from), b = f && depthOf(way.hunt, f.to);
  if (a && b) out.push([t('early.dc_depth'), a.depth === b.depth ? String(a.depth) : a.depth + ' \u2192 ' + b.depth]);
  /* what the Risk it fell to means: Steady falls back before a death (CLAUDE.md §6) */
  const again = back && !back.calm && lowered && plays.from === 'bold';
  return { list: out, note: again ? t('early.dc_again', { name: name || t('away.your_hero') }) : lowered ? t('early.dc_lowers') + (plays.risk === 'steady' ? ' ' + t('early.dc_steady') : '') : '' };
}

/* the Blessings the hero lacks: their price, or null with none to buy */
function blessCost(cs) {
  const b = blessingsOf(cs), left = b ? b.tiers.filter((x) => !x.held) : [];
  return left.length ? left.reduce((n, x) => n + x.price, 0) : null;
}

export function patchDeathCard(body, ctx) {
  const root = body.querySelector('.dc'), d = shownOf(ctx), q = (s) => root.querySelector(s);
  prop(q('.dc-empty'), 'hidden', !!d); prop(q('.dc-in'), 'hidden', !d);
  if (!d) return;
  const { cs, row } = d, sc = saidOf(cs), name = nameOf(cs) || t('away.your_hero'), w = deathWords(cs, d), lost = row.xpLost;
  paintRows(q('.dc-xp'), ctx.doc, row.xp === null && !Object.keys(lost).length ? [] : [[t('early.dc_xp_lost'), (lost.level ? MINUS : '') + whole(lost.level || 0), lost.level ? 'loss' : '']]);
  const bar = d.fresh ? barOf(levelOf(cs), row) : null, host = q('.dc-bar');
  prop(host, 'hidden', !bar);
  if (bar) {
    const key = bar.left + ':' + bar.lost;
    if (host.getAttribute('data-at') !== key) { host.innerHTML = IK.bar('xp', bar.left, '', 'thin'); const u = ctx.doc.createElement('u'); u.style.left = bar.left * 100 + '%'; u.style.width = bar.lost * 100 + '%'; host.firstElementChild.append(u); attr(host, 'data-at', key); }
    attr(host, 'title', t('early.dc_bar', { level: bar.level, pct: Math.floor(bar.left * 100) }));
  }
  /* what THIS death had, as the Hunt Report says it: a Blessing bought since reads on the press under it, Blessed (played on v0.3.49, 2026-12-25: "Active" stood under an XP loss it never cut) */
  const used = row.blessings > 0 || !!row.saved, missing = blessingsMissing(cs);
  paintRows(q('.dc-sum > .dc-rows'), ctx.doc, [
    row.levelFrom !== null && row.levelTo < row.levelFrom ? [t('early.dc_level'), row.levelFrom + ' \u2192 ' + row.levelTo, 'loss'] : null,
    ...Object.keys(lost).filter((k) => k !== 'level' && lost[k] > 0).sort().map((k) => [t('early.dc_skill_lost', { skill: skillWord(k) }), MINUS + whole(lost[k]), 'loss']),
    row.saved === undefined ? null : [t('early.dc_blessing'), t(used ? 'early.dc_used' : 'early.dc_none'), ''],
    row.saved && row.saved.level > 0 ? [t('early.dc_saved'), whole(row.saved.level), 'gain'] : null,
  ]);
  /* ── the party that hunts on ── */
  const way = d.fresh ? wayOf(ctx, cs) : null, back = backOf(d), party = (way && way.hunt) || back ? partyRows(ctx, d, way, back) : { list: [], note: '' };
  prop(q('.dc-party'), 'hidden', !party.list.length);
  text(q('.dc-party').firstElementChild, t(way ? 'early.dc_party' : 'early.dc_return'));
  paintRows(q('.dc-party .dc-rows'), ctx.doc, party.list);
  const stay = q('[data-hs-act="death-stay"]'); prop(stay, 'hidden', !back); prop(stay, 'disabled', sc.pending);
  text(q('.dc-note'), party.note);
  /* ── the presses ── */
  const go = q('[data-hs-act="death-way"]'), on = way ? t(askUpOf(sc, 'back:') ? 'early.dc_anyway' : 'early.dc_rejoin') : deathWayWords(cs, d) ? t('early.dc_ground') : '';
  text(go, on); prop(go, 'hidden', !on); prop(go, 'disabled', sc.pending);
  const bless = q('[data-hs-act="death-bless"]'), cost = blessCost(cs), purse = goldOf(cs), short = cost > 0 && purse !== null && purse < cost ? cost - purse : 0;
  const why = short ? t('early.cb_short', { gold: whole(short) }) : '';
  text(bless, missing === false ? t('early.dc_blessed') : askStands(sc, 'bless') ? t('controls.sure') : dashed(cost ? t('early.dc_bless_for', { name: held(name), price: held(gold(cost)) }) : t('early.dc_bless_free', { name: held(name) })));
  cls(bless, 'is-long', name.length > LONG_NAME);
  prop(bless, 'hidden', missing === null); prop(bless, 'disabled', sc.pending || missing === false || !!short);
  cls(bless, 'is-primary', !on && missing === true); attr(bless, 'title', why || t('early.dc_bless_tip')); attr(bless, 'data-off-why', why || null);
  text(q('.dc-say'), sc.msg || (missing && why ? why : ''));
  /* ── Details ── */
  const lv = deathLevels(cs, d), more = q('.dc-details');
  text(q('.dc-more'), t(sc.more ? 'early.dc_hide' : 'early.dc_details')); attr(q('.dc-more'), 'aria-expanded', String(sc.more)); cls(more, 'is-off', !sc.more); cls(q('.dc-sum'), 'is-off', sc.more);
  paintRows(more.querySelector('.dc-rows'), ctx.doc, [[t('early.dc_now'), whereNow(cs)], lv ? [t('early.dc_died_at'), String(lv.at)] : null, lv ? [t(lv.boss ? 'early.dc_boss' : 'early.dc_rec'), String(lv.need) + (lv.boss ? '' : '+'), lv.need > lv.at ? 'loss' : ''] : null]);
  text(q('.dc-what'), w.what); text(q('.dc-why'), lv && lv.need <= lv.at ? w.why : '');
}

export function actDeathCard(ctx, body, action, ev) {
  if (ev.type !== 'click' || !action.startsWith('death-')) return false;
  const d = shownOf(ctx), cs = d ? d.cs : ctx.character, sc = saidOf(cs), again = () => patchDeathCard(body, ctx), name = nameOf(cs) || t('away.your_hero');
  if (sc.pending) return true;
  if (action === 'death-more') { sc.more = !sc.more; again(); return true; }
  if (action === 'death-summary') { dropAsk(sc); ctx.wm.close('death'); ctx.show('hunt-summary'); return true; }
  if (action === 'death-stay') { runIntent(sc, again, () => stayInTown(ctx.account, cs), '', () => t('early.dc_stays', { name }), cs); return true; }
  if (action === 'death-bless') {
    const cost = blessCost(cs);
    if (cost === null || asksFirst(sc, cost ? { key: 'bless', words: t('early.dc_bless_ask', { name, price: gold(cost) }) } : null)) { again(); return true; }
    runIntent(sc, again, () => blessAll(cs), t('town.blessing'), () => '', cs);
    return true;
  }
  if (action !== 'death-way') return false;
  const way = d && d.fresh ? wayOf(ctx, cs) : null;
  if (!way) { dropAsk(sc); ctx.wm.close('death'); ctx.show('hunts'); return true; }
  const ask = rejoinIronAsk(ctx.account, cs, way);
  if (asksFirst(sc, ask && { key: 'back:' + ask.key, words: ask.words })) { again(); return true; }
  runIntent(sc, again, () => rejoinAndSay(ctx, cs), t('death.going_back', { name }), () => '', cs).then((r) => { if (r.ok) ctx.wm.close('death'); });
  return true;
}
