// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/analyzer.js — THE HUNT ANALYZER (parity AW-01..AW-15).
//
// Fed ONLY by the character's `hunt_analyzer` section (src/session/
// hunt-sections.js analyzerOf): the client computes no tally, no rate and no
// balance (HUNT_SCREEN_SPEC §3.6 #6). A number the server did not send reads
// as a dash.
//
// BASIC FOR EVERYONE, MORE WITH PREMIUM (Tyler 2026-10-19, replacing the 10-17
// "only premium sees it"): every character sees the BASIC block — session time,
// kills, Level XP and Level XP/h, gold (coin received) and loot value (unsold) apart,
// gold + loot value an hour, supplies spent (own vs
// store), balance. The server's `premium` section adds the rest — next-level ETA,
// Level XP with no party or solo bonus, waste, TRAINING XP and next level by skill (its own tab; Tyler
// 2026-10-22: a premium tab, never a popup over the heads), damage taken and
// dealt (two tabs) and the party breakdown. Level XP and training XP are never
// added into one number (Tyler 2026-10-22: "so it's clear what's happening"). A
// free character's premium nodes are hidden AND never written, and one quiet
// line says "More detail with premium." No upsell beyond that line. The server
// sends a free character only the basic block (2026-10-26-hunt-analyzer-basic.sql).
//
//   This hero / Party   which of the server's two views is shown (AW-04)
//   Session / Training / Taken / Dealt   the four tabs (AW-05; Training 2026-10-22)
//   sections fold (AW-11); lists are keyed rows (AW-12)
//   the title drags the panel and its dash folds it to the title (Tyler 2026-10-25,
//   src/shell/widget-move.js; kept per character in the HUD layout)
//
// The session clock runs between envelopes on the SERVER's clock from the
// instant its hunt_ms was settled to (hunt-sections.js sessionClockMs), so it
// never steps back; display only, the next envelope replaces it. The view, tab
// and folds are display scratch on the panel.
// ════════════════════════════════════════════════════════════════════════
import { analyzerOf, isPremium, partyOf, sessionClockMs, serverNowOf, huntBagOf, huntOf } from '../../session/hunt-sections.js';
import { huntReportOf, fightMsOf } from '../../session/report-sections.js';
import { bossHuntOf } from '../../session/world-boss-sections.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { whole, gold, clock, hoursWords, shortTime, lengthWords, fightWords, timeLeft } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { panelHtml, itemIconHtml, itemName, monsterName, abilityName, elementName, skillName } from './bits.js';
import { rowNeed } from '../gear-gate.js';
import { ANALYZER_RATE_AFTER_MS } from '../../data/hunt-sessions.js';
import { glyphSvg } from '../launcher.js';
import { foldButtonHtml } from '../widget-move.js';
import { thenValue } from '../hunt-after.js';
import { trainingNowOf } from '../training-now.js';
import { skillLevelsOf } from '../../session/item-sections.js';
import { skillBarHtml, patchSkillProgress } from '../skill-bar.js';
import { t } from '../../render/player-text.js';
import { barIndexOf } from '../bar-assign.js';
import { CONSUMABLES } from '../../data/consumables.js';
import { LIVE_EVENTS } from '../../data/live-events.js';
import { heroNow, partyNow } from '../hud-predict.js';
import { foldOpen, setFold } from '../hud-folds.js';
import { ironHud, drawnHud } from './iron-door.js';
import { actStaminaBuy } from './stamina-buy.js';

/* THE HERO LINE (Tyler 2026-12-06: "make XP/hr and profit/hr more visually prominent"): the two numbers a hunter reads, large, over
   everything else; the Session sections under them start folded (../hud-folds.js). Profit an hour is premium's row (rates.balance), so a
   free hero's second number is coins and loot an hour, named so. Before the server's rate window both read a dash and say when. */
const HERO_HTML = '<div class="ha-hero"><span class="ha-big"><b data-hero="xp"></b><small>' + esc(t('hud.an_hero_xp')) + '</small></span>'
  + '<span class="ha-big"><b data-hero="profit"></b><small data-hero-label></small></span><p class="ha-hero-note"></p></div>';
/* past the window the rates wait on the next save: "Rates after 10 min" stood over a 10:49 hunt (playtest loop 12) */
export const laterWords = (ms) => (ms >= ANALYZER_RATE_AFTER_MS ? t('hud.an_hero_soon') : t('hud.an_hero_later', { min: Math.round(ANALYZER_RATE_AFTER_MS / 60000) }));
function patchHero(panel, v, premium, ms) {
  const ph = v.rated ? v.perHour : null;
  const profit = ph ? (premium ? ph.balance : ph.goldAndLoot) : null;
  text(panel.querySelector('[data-hero="xp"]'), ph ? whole(ph.levelXp) : '–');
  text(panel.querySelector('[data-hero="profit"]'), ph ? gold(profit) : '–');
  cls(panel.querySelector('[data-hero="profit"]'), 'is-loss', Number.isFinite(profit) && profit < 0);
  text(panel.querySelector('[data-hero-label]'), t(premium ? 'hud.an_hero_profit' : 'hud.an_hero_loot'));
  text(panel.querySelector('.ha-hero-note'), v.rated ? '' : laterWords(ms));
}
/* The Session sections' folds: the player's pick, kept per character, else folded. */
function patchFolds(panel, cs) {
  for (const s of SECTIONS) {
    if (s.tab !== 'session') continue;
    const sec = panel.querySelector('[data-sec="' + s.id + '"]');
    const open = foldOpen(cs, 'an.' + s.id);
    cls(sec, 'is-folded', !open);
    attr(sec.querySelector('.ha-fold'), 'aria-expanded', String(open));
  }
}

/* A TRAINING SESSION (../training-now.js; lane/a-training-display): it showed "Monsters killed 0, Level XP 0, Gold 0". While one runs the
   panel shows the trained skill's level and its progress (the server's skill_levels), its XP an hour, the hour's fee and the gold paid
   (the server's training section), and none of the hunt's rows (hunt.css .is-training). Not premium: the Training window shows them all. */
const TRAIN_HTML = '<div class="ha-train" hidden><div class="ha-train-level"><span class="ha-train-lv"></span>' + skillBarHtml(t('hud.an_skill'))
  + '<small class="hw-skill-xp"></small></div><dl class="ha-stats">'
  + '<dt class="ha-train-xp-label"></dt><dd data-train="xp"></dd>'
  + '<dt>' + esc(t('training.an_fee_h')) + '</dt><dd data-train="fee"></dd>'
  + '<dt data-train-paid>' + esc(t('training.an_paid')) + '</dt><dd data-train="paid" data-train-paid></dd></dl></div>';

function patchTraining(box, tn, cs) {
  const name = skillName(tn.skill);
  const lv = (skillLevelsOf(cs) || {})[tn.skill] || null;
  const level = box.querySelector('.ha-train-level');
  prop(level, 'hidden', !lv);
  if (lv) {
    text(box.querySelector('.ha-train-lv'), t('training.an_level', { skill: name, level: lv.level }));
    attr(box.querySelector('.hw-skill-bar'), 'aria-label', t('widgets.progress', { name }));
    patchSkillProgress(level, lv, 0);
  }
  text(box.querySelector('.ha-train-xp-label'), t('training.an_xp_h', { skill: name }));
  text(box.querySelector('[data-train="xp"]'), tn.xpH === null ? '–' : tn.boosted ? t('training.an_xp_h_item', { xp: whole(tn.xpH) }) : whole(tn.xpH));
  text(box.querySelector('[data-train="fee"]'), tn.place === 'house' ? t('training.an_fee_house') : tn.feeH === null ? '–' : t('training.fee', { gold: whole(tn.feeH) }));
  for (const n of box.querySelectorAll('[data-train-paid]')) prop(n, 'hidden', tn.place === 'house');
  text(box.querySelector('[data-train="paid"]'), tn.paid === null ? '–' : gold(tn.paid));
}

/* Before the server's rate window the rates are null: the totals show, and this line says when the rest will. */
const RATE_LATER = t('hud.an_later', { min: Math.round(ANALYZER_RATE_AFTER_MS / 60000) });
const RATE_LATER_PREMIUM = t('hud.an_later_premium', { min: Math.round(ANALYZER_RATE_AFTER_MS / 60000) });
/* A row the server prices by the whole (store supplies, loot: their totals are in the Session section) leaves its
   column empty: a dash beside every line read as a missing price. */
const orBlank = (v) => (v === null || v === undefined ? '' : gold(v));

const TABS = Object.freeze([['session', t('hud.an_tab_session')], ['training', t('hud.an_tab_training')], ['taken', t('hud.an_tab_taken')], ['dealt', t('hud.an_tab_dealt')]]);
/* What only a premium character sees: these stats (section.stat), and every section off the Session tab. */
const PREMIUM_STATS = new Set(['totals.waste', 'rates.rawLevelXp', 'rates.waste', 'rates.balance']);
const premiumTab = (tab) => tab !== 'session' && tab !== 'loot';

/* THE LEVEL XP A LIVE EVENT ADDED (the session's tally xp_event, hunt-sections.js analyzerFrom): its own row under Level XP, named by the
   XP event's own words (src/data/live-events.js `analyzer`: "Weekend bonus"), shown only when the server counted some (§6: the browser
   never hides what the server counted; local world 2026-11-18, the weekend's 1,230 Level XP read nowhere). */
const EVENT_XP_LABEL = Object.values(LIVE_EVENTS).map((e) => (e.type === 'xp_bonus' ? /** @type {{ analyzer?: string }} */ (e.words).analyzer : '')).find(Boolean) || '';

/* Each section: its tab, its title and its body (a fixed list of stat rows, or a keyed list). A stat row is
   [key, label, format, from?]: v[key], or v[from][key]; its node is data-stat="key" (from-prefixed: "perHour.key"). */
const SECTIONS = Object.freeze([
  { id: 'totals', tab: 'session', title: t('hud.an_sec_totals'), stats: [['kills', t('hud.an_kills'), whole], ['levelXp', t('hud.an_level_xp'), whole], ...(EVENT_XP_LABEL ? [['eventXp', EVENT_XP_LABEL, whole]] : []), ['bossPoints', t('hud.an_boss_points'), whole], ['gold', t('hud.an_gold'), gold], ['lootValue', t('hud.an_loot_value'), gold], ['waste', t('hud.an_supplies_cost'), gold], ['balance', t('hud.an_balance'), gold], ['fightMs', t('hud.an_fight'), fightWords]] },
  { id: 'rates', tab: 'session', title: t('hud.an_sec_rates'), stats: [['levelXp', t('hud.an_level_xp_h'), whole, 'perHour'], ['rawLevelXp', t('hud.an_raw_xp_h'), whole, 'perHour'], ['goldAndLoot', t('hud.an_gold_loot_h'), gold, 'perHour'], ['waste', t('hud.an_supplies_h'), gold, 'perHour'], ['balance', t('hud.an_balance_h'), gold, 'perHour']] },
  { id: 'supplies', tab: 'session', title: t('hud.an_sec_supplies'), list: 'supplies' },
  { id: 'loot', tab: 'session', title: t('hud.an_sec_loot'), list: 'loot' },
  /* TRAINING (premium): what the combat skills earned from blows dealt, blows taken and mana spent — never
     part of Level XP. Per skill: this session's XP and, for this hero, its XP an hour (the party's is a sum). */
  { id: 'training', tab: 'training', title: t('hud.an_sec_training'), stats: [['trainingXp', t('hud.an_training_xp'), whole], ['trainingXp', t('hud.an_training_xp_h'), whole, 'perHour']] },
  { id: 'bySkill', tab: 'training', title: t('hud.an_sec_skill'), list: 'training' },
  { id: 'byMonster', tab: 'taken', title: t('hud.an_sec_by_monster'), map: 'takenByMonster', name: monsterName },
  { id: 'takenEl', tab: 'taken', title: t('hud.an_sec_taken_el'), map: 'takenByElement', name: elementName },
  { id: 'byAbility', tab: 'dealt', title: t('hud.an_sec_by_attack'), map: 'dealtByAbility', name: abilityName },
  { id: 'dealtEl', tab: 'dealt', title: t('hud.an_sec_dealt_el'), map: 'dealtByElement', name: elementName },
]);

const statId = (k, from) => (from ? from + '.' + k : k);

function sectionHtml(s, tab = s.tab, words = {}) {
  const prem = (k) => (PREMIUM_STATS.has(s.id + '.' + k) ? ' data-premium' : '');
  const stats = s.stats ? '<dl class="ha-stats">' + s.stats.map(([k, label, , from]) => '<dt' + prem(k) + '>' + esc(words[s.id + '.' + k] || label) + '</dt><dd data-stat="' + statId(k, from) + '"' + prem(k) + '></dd>').join('') + '</dl>'
    + (s.id === 'rates' ? '<p class="hs-note ha-later" hidden>' + esc(RATE_LATER) + '</p>' : '') : '';
  return '<section class="ha-sec" data-sec="' + s.id + '" data-tab="' + tab + '"' + (premiumTab(s.tab) ? ' data-premium' : '') + '>'
    + '<h3 class="ha-sec-head"><button type="button" class="ha-fold" data-hs-act="fold" aria-expanded="true">' + esc(words[s.id] || s.title) + '</button></h3>'
    + '<div class="ha-sec-body">' + stats + (s.stats ? '' : '<ul class="ha-list"></ul><p class="ha-none">' + t('hud.an_none') + '</p>') + '</div></section>';
}

/** The skeleton (built once). Its title row is the name, the fold and the close (shown on a phone only, hunt.css),
 *  which hides the panel and Hunt analyzer brings it back (QA phone playtest 10-24: with no close, a phone's only way
 *  out was the 13 px box in Settings). The hero / party switch is the body's, under the clocks: beside the name and
 *  the fold it wrapped the name onto two lines at 290 px (2026-10-25). */
export function renderAnalyzer(ctx) {
  const hud = ironHud(ctx && ctx.doc);
  if (hud) return hud.ironAnalyzerHtml(ctx, { sections: SECTIONS, sectionHtml, hero: HERO_HTML, train: TRAIN_HTML, tabs: TABS });
  const scope = '<span class="ha-scope" role="group" aria-label="' + t('hud.an_scope') + '">'
    + '<button type="button" class="hh-tool" data-hs-act="scope" data-scope="hero" aria-pressed="true">' + t('hud.an_hero') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="scope" data-scope="party" aria-pressed="false">' + t('hud.an_party') + '</button></span>';
  const tools = foldButtonHtml(t('hud.an_title'))
    + '<button type="button" class="hs-close ha-close" data-hs-act="hide" aria-label="' + t('hud.an_close') + '" title="' + t('hud.an_close_title') + '">'
    + (glyphSvg(ctx && ctx.glyphs, 'uiClose') || '×') + '</button>';
  const body = '<p class="ha-wait">' + t('hud.an_wait') + '</p>'
    + '<div class="ha-main">'
    + '<p class="ha-ended" role="status">' + t('hud.an_ended') + '</p>'
    + HERO_HTML
    + '<div class="ha-clocks"><span><small>' + t('hud.an_session') + '</small><b data-clock="session"></b></span><span data-premium><small>' + t('hud.an_next') + '</small><b data-clock="next"></b></span></div>'
    + scope
    + '<p class="ha-then" hidden><small>' + t('hud.an_after') + '</small><b></b></p>'
    + '<div class="ha-tabs" role="tablist">' + TABS.map(([id, label], i) => '<button type="button" role="tab" class="ha-tab" data-hs-act="tab" data-tab="' + id + '" aria-selected="' + (i === 0) + '"' + (premiumTab(id) ? ' data-premium' : '') + '>' + label + '</button>').join('') + '</div>'
    + '<div class="ha-scroll">' + TRAIN_HTML + SECTIONS.map((s) => sectionHtml(s)).join('') + '</div>'
    + '<p class="hs-note ha-more" hidden>' + t('hud.an_more') + '</p></div>';
  return panelHtml('ha-analyzer', t('hud.an_title'), tools, body, true);
}

function lineHtml() {
  return '<li class="ha-line"><span class="ha-ico"></span><span class="ha-name"></span><span class="ha-count"></span><span class="ha-val"></span><small class="ha-eta"></small></li>';
}

function patchList(ul, items, key, fill, ctx) {
  /* keep: a line that leaves (a loot line between envelopes, the hero/party toggle) comes back as
     the same node, its icon never fetched again; its keys are items, monsters and abilities. */
  rows(ul, items, {
    key,
    keep: true,
    build: (it) => {
      const li = element(ctx.doc, lineHtml());
      if (it.item) li.querySelector('.ha-ico').innerHTML = itemIconHtml(ctx.glyphs, it.item);
      return li;
    },
    patch: (li, it) => fill(li, it),
  });
  cls(ul.nextElementSibling, 'is-on', !items.length);
}

/** HOW LONG THE HERO'S OWN SUPPLIES LAST (critic 2026-12-13 C1-F28: out of Cooked Shrimp at 1 h 23 m of a 2 h absence, then the store's):
    each own line the hero has eaten from, its count left in the hunt bag at the rate this hunt used it, item -> ms. Every input is the
    server's (the analyzer's own counts and hunt time, the bag's `left`); the division is display only, an "about", and the next envelope
    replaces it. Only once the server rates the hunt (`rated`, its 10 min window), so a first bite is no forecast. Pure. */
/* a forecast waits for this many eaten (playtest loop 15: "lasts about 89 h" from one shrimp, then 30 h, 27 h, 39 h) */
export const LASTS_MIN_USED = 10;
export function ownSuppliesLast(hero, bag, sessionMs) {
  const out = new Map();
  if (!hero || !hero.rated || !(sessionMs > 0) || !Array.isArray(bag) || !Array.isArray(hero.supplies)) return out;
  const held = new Map(bag.map((l) => [l.id, l.qty]));
  for (const x of hero.supplies) {
    if (x.source !== 'own' || !(x.count >= LASTS_MIN_USED) || !held.has(x.item)) continue;
    out.set(x.item, Math.floor((held.get(x.item) * sessionMs) / x.count));
  }
  return out;
}

/** OWN FOOD AND DRINK THE BAR NEVER NAMES, in the hunt bag (playtest loop 15: a healer knocked out with 439 Cooked Shrimp never eaten, and the Supplies
    list empty): [{ item, source: 'idle', count }], said under the supplies used. Pure over the server's sections. */
export function idleSupplies(cs, bag) {
  return (Array.isArray(bag) ? bag : []).filter((l) => l.qty > 0 && CONSUMABLES[l.id] && CONSUMABLES[l.id].source !== 'store'
    && (CONSUMABLES[l.id].kind === 'food' || CONSUMABLES[l.id].kind === 'drink') && barIndexOf(cs, l.id) < 0).map((l) => ({ item: l.id, source: 'idle', count: l.qty }));
}

function patchView(root, v, ctx, premium, lasts = new Map(), idle = []) {
  const iron = root.classList.contains('hi-analyzer');   // ?ui=iron: its own words (iron-analyzer.js)
  for (const s of SECTIONS) {
    const sec = root.querySelector('[data-sec="' + s.id + '"]');
    /* A free character's premium sections hold nothing: written empty, so a hero that lost premium keeps no old figure. */
    if (!premium && premiumTab(s.tab)) {
      if (s.stats) for (const dd of sec.querySelectorAll('dd')) text(dd, '');
      else patchList(sec.querySelector('.ha-list'), [], (it) => it, () => {}, ctx);
      continue;
    }
    if (s.stats) {
      for (const [k, , fmt, from] of s.stats) {
        const dd = sec.querySelector('[data-stat="' + statId(k, from) + '"]');
        /* what this hunt earned the account in the world boss's room, the server's (world-boss-sections.js); no such row anywhere else */
        if (k === 'bossPoints') { const b = bossHuntOf(ctx.character, (huntOf(ctx.character) || {}).sessionId); text(dd, b ? whole(b.points) : ''); prop(dd, 'hidden', !b); prop(dd.previousElementSibling, 'hidden', !b); continue; }
        /* the average fight, the party's in both views: the hunt report's (report-sections.js). No row before the server has timed enough of them, nor on a ground with no Depth */
        if (k === 'fightMs') { const ms = fightMsOf(huntReportOf(ctx.character)); text(dd, fmt(ms)); for (const e of [dd.previousElementSibling, dd]) { prop(e, 'hidden', !ms); attr(e, 'title', t('hud.an_fight_tip')); } continue; }
        text(dd, !premium && PREMIUM_STATS.has(s.id + '.' + k) ? '' : fmt(from ? v[from][k] : v[k]));
        if (k === 'balance') cls(dd, 'is-loss', (from ? v[from][k] : v[k]) < 0);
        /* the event's row stands only while the server counted an event's part (the party's view has none) */
        if (k === 'eventXp') { const off = !(v.eventXp > 0); prop(dd, 'hidden', off); prop(dd.previousElementSibling, 'hidden', off); }
      }
      if (s.id === 'rates') { prop(sec.querySelector('.ha-stats'), 'hidden', !v.rated); prop(sec.querySelector('.ha-later'), 'hidden', v.rated); }
    } else if (s.list === 'training') {
      /* One line a skill: its name, this session's XP, its XP an hour (a dash before the server's rate window,
         and for the party, whose per-skill rate the server does not send) and the server's time to its next
         level (nothing for a maxed skill, before the rate window and for the party). As sent: the next
         envelope replaces it, nothing counts it down. */
      patchList(sec.querySelector('.ha-list'), v.training, (it) => it.skill, (li, it) => {
        text(li.querySelector('.ha-name'), skillName(it.skill));
        text(li.querySelector('.ha-count'), '+' + whole(it.xp));
        text(li.querySelector('.ha-val'), it.perHour === null ? '–' : t('hud.an_per_hour', { n: whole(it.perHour) }));
        text(li.querySelector('.ha-eta'), it.nextMs === null ? '' : iron ? t('hud.ir_next', { time: timeLeft(it.nextMs) }) : t('hud.an_next_in', { time: hoursWords(it.nextMs) }));
      }, ctx);
    } else if (s.list === 'supplies') {
      /* what the store was paid in all, its own row when the lines can't each say theirs (hunt-sections.js suppliesOf) */
      const lines = (v.storePaid === null || v.storePaid === undefined ? v.supplies : v.supplies.concat({ item: null, source: 'paid', count: null, gold: v.storePaid })).concat(idle);
      patchList(sec.querySelector('.ha-list'), lines, (it) => it.item + ':' + it.source, (li, it) => {
        text(li.querySelector('.ha-name'), it.source === 'paid' ? t('hud.an_store_paid') : itemName(it.item) + (iron || it.source === 'idle' ? '' : ' ' + t(it.source === 'own' ? 'hud.an_own' : 'hud.an_store')));
        text(li.querySelector('.ha-count'), it.source === 'paid' ? '' : '×' + whole(it.count));
        text(li.querySelector('.ha-val'), it.source === 'own' ? t(iron ? 'hud.ir_carried' : 'hud.an_from_bag') : it.source === 'idle' ? t('hud.an_idle') : orBlank(it.gold));
        text(li.querySelector('.ha-eta'), it.source === 'own' && lasts.has(it.item) ? iron ? t('hud.ir_left', { time: shortTime(lasts.get(it.item)) }) : t('hud.an_lasts', { time: hoursWords(lasts.get(it.item)) }) : '');
      }, ctx);
    } else if (s.list === 'loot') {
      patchList(sec.querySelector('.ha-list'), v.loot, (it) => it.item, (li, it) => {
        text(li.querySelector('.ha-name'), itemName(it.item));
        text(li.querySelector('.ha-count'), '×' + whole(it.count));
        text(li.querySelector('.ha-val'), orBlank(it.value));
        text(li.querySelector('.ha-eta'), rowNeed(ctx.character, it.item));
      }, ctx);
    } else {
      const items = Object.entries(v[s.map]).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n }));
      patchList(sec.querySelector('.ha-list'), items, (it) => it.id, (li, it) => {
        text(li.querySelector('.ha-name'), s.name(it.id));
        text(li.querySelector('.ha-val'), whole(it.n));
      }, ctx);
    }
  }
}

/* NO ROW CUT IN TWO (UI audit 2026-11-18: "Supplies per hour" stood cut mid-line on the panel's foot). Where the panel's room holds fewer
   rows than it has, its list ends at the top of the first row the foot would cut, so it ends on a whole row and scrolls on from there.
   Measured with the list at its top only (a list the player scrolled keeps its height and never jumps under the hand).
   MEASURED ONLY WHEN SOMETHING IT READS MOVED (2026-12-24: read on every pass, it laid the whole page out again inside each display tick,
   the longest step of a hunt's tick): the rows shown, the tab, the room it is given (the Tally stacked under it, a smaller window), each read
   without layout, and any size the browser itself saw change (a line that wraps, the fonts landing), met on the next tick. */
const ROWS = '.ha-stats > dt, .ha-stats > dd, .ha-sec-head, .ha-line, .ha-later, .ha-none, .ha-train-level';
const SNAPPED = new WeakMap();   // the list's box -> what its foot was last measured with; '' once one of its sizes moved
function watchSizes(panel, box) {
  SNAPPED.set(box, '');
  const Watch = box.ownerDocument.defaultView.ResizeObserver;
  if (!Watch) return;
  const ro = new Watch(() => SNAPPED.set(box, ''));
  for (const n of [panel, box, ...box.children]) ro.observe(n);
}
function snapRows(el, panel) {
  const box = panel && panel.querySelector('.ha-scroll');
  if (!box) return;
  if (!SNAPPED.has(box)) watchSizes(panel, box);
  const win = box.ownerDocument.defaultView;
  const now = win.ResizeObserver && [panel.className, panel.getAttribute('data-tab'), box.querySelectorAll(ROWS).length, box.querySelectorAll('[hidden]').length,
    el.className, el.style.getPropertyValue('--hs-room'), win.innerWidth, win.innerHeight].join('|');
  if (now && SNAPPED.get(box) === now) return;
  if (box.scrollTop > 0) return;
  SNAPPED.set(box, now || '');
  box.style.maxHeight = '';
  if (box.scrollHeight <= box.clientHeight + 1) return;
  const top = box.getBoundingClientRect().top + box.clientTop, foot = top + box.clientHeight;
  let cut = foot;
  for (const r of box.querySelectorAll(ROWS)) {
    const q = r.getBoundingClientRect();
    if (q.height > 0 && q.top < foot - 0.5 && q.bottom > foot + 0.5) cut = Math.min(cut, q.top);
  }
  if (cut < foot) box.style.maxHeight = Math.max(0, Math.floor(cut - top)) + 'px';
}

renderAnalyzer.patch = function patchAnalyzer(el, ctx) {
  patchNumbers(el, ctx);
  if (el.querySelector('.hi-analyzer')) drawnHud().patchIronAnalyzer(el, ctx);
  if (analyzerOf(ctx.character)) snapRows(el, el.querySelector('.ha-analyzer'));
};

function patchNumbers(el, ctx) {
  const panel = el.querySelector('.ha-analyzer');
  const premium = isPremium(ctx.character);
  const a = analyzerOf(ctx.character);
  const tn = trainingNowOf(ctx.character, serverNowOf(ctx.character));
  cls(panel, 'is-training', !!tn);
  prop(panel.querySelector('.ha-train'), 'hidden', !tn);
  text(panel.querySelector('.hh-panel-title'), t(tn ? 'training.an_title' : 'hud.an_title'));
  if (tn) patchTraining(panel.querySelector('.ha-train'), tn, ctx.character);
  cls(panel, 'is-waiting', !a && !tn);
  /* The premium rows: shown only to a premium character; a free one gets the one quiet line. */
  const nextClock = panel.querySelector('[data-clock="next"]'), unrated = !!a && !a.hero.rated;   // its row waits for a rate (below): said once a pass, never shown and hidden again
  for (const n of panel.querySelectorAll('[data-premium]')) prop(n, 'hidden', !premium || (unrated && n === nextClock.parentElement));
  prop(panel.querySelector('.ha-more'), 'hidden', premium);
  if (!premium && panel.getAttribute('data-tab') && premiumTab(panel.getAttribute('data-tab'))) {
    attr(panel, 'data-tab', 'session');
    for (const b of panel.querySelectorAll('.ha-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === 'session'));
  }
  if (!premium) for (const n of panel.querySelectorAll('dd[data-premium], [data-clock="next"]')) if (n.textContent) n.textContent = '';
  if (!a) return;
  const scope = premium && panel.getAttribute('data-scope') === 'party' && a.party ? 'party' : 'hero';
  cls(panel, 'has-party', premium && !!a.party);
  /* The server sends a party view for a party of one too. A phone spends no row on a switch between two equal numbers (hunt.css). */
  const crew = partyOf(ctx.character);
  cls(panel, 'is-alone', !crew || crew.members.length < 2);
  cls(panel, 'is-ended', a.ended);
  /* WHERE THE HERO GOES NEXT (Tyler 2026-11-15, the itinerary): the running hunt's own plan, the server's (../hunt-after.js). */
  /* a row, label and value, never a sentence (iron play-test P1-4: "After this, your hero waits in town.") */
  const then = a.ended ? '' : thenValue(ctx.character);
  prop(panel.querySelector('.ha-then'), 'hidden', !then);
  text(panel.querySelector('.ha-then b'), then);
  const since = ctx.character.receivedAt;
  const live = !a.ended && Number.isFinite(since) ? Math.max(0, ctx.now() - since) : 0;
  const sessionMs = sessionClockMs(a, serverNowOf(ctx.character), scope === 'party');
  const iron = panel.classList.contains('hi-analyzer');
  /* ?ui=iron: lengths as the plate over it writes them (a clock of hours took the room of the hero's name beside it) */
  text(panel.querySelector('[data-clock="session"]'), iron ? lengthWords(sessionMs) : clock(sessionMs));
  /* NEXT LEVEL IN stays away until the server has a rate (first-hour play 2026-10-31: "Next level in: after 10 min" read as
     a promise, with Level 3 landing at minute 3); the Per hour section's line says when it comes. */
  if (premium) {
    const left = a.nextLevelMs === null ? null : Math.max(0, a.nextLevelMs - live);
    text(nextClock, !a.hero.rated ? '' : iron ? timeLeft(left) : clock(left));
    text(panel.querySelector('.ha-later'), RATE_LATER_PREMIUM);
  } else text(panel.querySelector('.ha-later'), RATE_LATER);
  /* THE TOTALS RISE BETWEEN SAVES, the hero's and the party's (../hud-predict.js): the saved figures plus what the prediction played since, display only */
  const view = scope === 'party' ? partyNow(ctx.character, a.party) : heroNow(ctx.character, a.hero);
  patchHero(panel, view, premium, sessionMs);
  patchFolds(panel, ctx.character);
  patchView(panel, view, ctx, premium, scope === 'hero' && !a.ended ? ownSuppliesLast(a.hero, huntBagOf(ctx.character), a.sessionMs) : undefined,
    scope === 'hero' && !a.ended ? idleSupplies(ctx.character, huntBagOf(ctx.character)) : []);
}

renderAnalyzer.act = function actAnalyzer(ctx, el, action, ev, btn) {
  if (action.startsWith('stam-') && actStaminaBuy(ctx, el, action, ev, () => renderAnalyzer.patch(el, ctx))) return;
  if (ev.type !== 'click') return;
  if (action === 'hide') { ctx.hud.setVisible('analyzer', false); return; }
  const panel = el.querySelector('.ha-analyzer');
  if (action === 'scope') {
    const scope = btn.getAttribute('data-scope');
    attr(panel, 'data-scope', scope);
    for (const b of panel.querySelectorAll('[data-scope][data-hs-act]')) attr(b, 'aria-pressed', String(b === btn));
  } else if (action === 'tab') {
    const tab = btn.getAttribute('data-tab');
    attr(panel, 'data-tab', tab);
    for (const b of panel.querySelectorAll('.ha-tab')) attr(b, 'aria-selected', String(b === btn));
  } else if (action === 'fold') {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    const sec = btn.closest('.ha-sec');
    /* a Session section's pick is kept (../hud-folds.js); the other tabs' folds are this view's scratch */
    if (sec.getAttribute('data-tab') === 'session' && ctx.character) setFold(ctx.character, 'an.' + sec.getAttribute('data-sec'), open);
    attr(btn, 'aria-expanded', String(open));
    cls(sec, 'is-folded', !open);
    snapRows(panel);
    return;
  } else if (!drawnHud() || !drawnHud().actIronAnalyzer(ctx, el, action, btn)) return;
  renderAnalyzer.patch(el, ctx);
};
