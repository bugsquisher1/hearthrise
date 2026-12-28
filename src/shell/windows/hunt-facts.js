// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-facts.js — THE PICKED GROUND'S STAT BLOCK UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// CLAUDE.md §11 (owner 2026-12-21): facts are label and value rows, not sentences. The final Hunts prototype (owner, 2026-12-22) puts them where they
// are decided on:
//   the warning          over the Overview, on a ground above the party: how far, what it takes off damage and healing, the Death Risk (threatHtml)
//   the Hunting Risk     in the page's fixed foot on every tab, and under it, on Bold, what a death takes (riskHtml, riskTip)
//   Level XP Share       a row a hero far under the party's highest Level (factsHtml), the only fact left on the Overview's foot
// An hour's pay is no fact of a ground (owner 2026-12-22): the hero's recorded best stands under the Hunting Depth section (./hunts-depth.js).
// Every number is the server's (the envelope's level and blessings sections, read by the callers in hunts.js) or the shared rule's own: nothing here
// computes a reward or gates a press.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, attr, element, prop, cls } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { MINUS, whole, gold } from '../../render/format.js';
import { blessingsOf } from '../../session/item-sections.js';
import { STANCE_IDS } from '../../session/danger-sections.js';
import { FALLEN, RISKS } from '../../data/danger.js';
import { DEATH_XP_LOSS, DEATH_HOURS } from '../../data/hunt-sessions.js';
import { dec } from '../../data/lang.js';
import { IK } from '../../render/iron-kit.js';
import { phoneLook } from '../../render/phone-look.js';
import { t } from '../../render/player-text.js';
import { deathXpPreview, shareSeats } from '../hunt-list.js';
import { stanceName } from './company-pane.js';
import { limitHtml } from './depth-limit.js';
import { dangerSays } from './danger-words.js';
import { linesOf, deathLoss, judgesByKit } from '../depth-math.js';
import { threatOf, kitOf } from '../ground-danger.js';
import { stripSeats } from './hunt-strip.js';
import { tipCard, tipLine, tipRow, hover } from './depth-bits.js';

const safe = (risk) => risk === 'careful' || risk === 'steady';
const LOSS_PCT = Math.round(DEATH_XP_LOSS * 100);

/* A HERO SLAIN ON BOLD GOES BACK BY ITSELF (3579-hero-back.sql), unless its party comes home with it (the party's own setting) */
const afterDeathRows = (risk, party) => (risk !== 'bold' || (party && party.fallTogether) ? [['depth.after_death', stanceName(RISKS[risk].afterDeath), '']]
  : [['depth.hero_returns', t('depth.hero_returns_in', { n: FALLEN.backS / 60 }), ''], ['depth.after_death', t('depth.until_return', { stance: stanceName(RISKS[risk].afterDeath) }), ''], ['depth.limit_after', MINUS + FALLEN.limitDrop, '']]);

/**
 * The facts as rows: { share, death } where each row is [labelKey, value, tone, tooltip?] (tone: 'ok' | 'warn' | 'gold' | 'sub' | '').
 * `v`: { r (huntRows row), level, party (partyMembershipOf), risk (riskOn: null off the Danger scale), cut (this hero's Blessing permille),
 * levelXp, stakes (go-ask.js stakesOf: this account's other heroes going), nextBlessing (its price, or null) }. Pure.
 */
export function groundFacts(v) {
  const { r, level, party, risk, stakes } = v;
  const cut = Number.isInteger(v.cut) ? v.cut : 0;
  /* A HERO FAR UNDER THE PARTY'S HIGHEST LEVEL KEEPS LESS LEVEL XP (xp-share.js): a row each, its name saying which hero, the rule in the
     row's tooltip (play-through 2026-12-22: "Hale's Level XP share: 36% (far under Level 25)" stood as a sentence over the block) */
  const share = shareSeats(r, party, level).map((s) => [s.name ? '~' + t('hunts.f_share_seat', { name: s.name }) : 'hunts.f_share', s.pct + '%', 'warn', t('hunts.f_share_tip', { top: s.top })]);

  /* DEATH PENALTY: Careful and Steady fall back before a death, only Bold can die (CLAUDE.md §6). Off the Danger scale there is no Risk
     pick and the engine's old rule stands: a death is possible. */
  const can = !safe(risk);
  const others = (Array.isArray(stakes) ? stakes : []).filter((o) => o && Number.isInteger(o.xp));
  const death = [['hunts.f_death', t(can ? 'hunts.f_death_possible' : 'hunts.f_death_none'), can ? 'warn' : '']];
  if (can) {
    const mine = Number.isInteger(v.levelXp) && v.levelXp >= 0 ? deathXpPreview(v.levelXp, cut) : null;
    const worst = Math.max(mine === null ? 0 : mine, ...others.map((o) => deathXpPreview(o.xp, o.cut)));
    if (mine !== null || others.length) death.push(['hunts.f_xp_loss', (others.length ? t('hunts.f_up_to', { xp: whole(worst) }) : t('hunts.f_xp', { xp: whole(worst) })), '']);
    /* the held Blessings cut the skills' share too (hunt-sessions.js "THE DEATH"): the party's dearest, "Up to" where its heroes differ */
    const cuts = [cut, ...others.map((o) => o.cut || 0)], least = Math.min(...cuts), pct = dec(Math.round(LOSS_PCT * (1000 - least) / 100) / 10);
    death.push(['hunts.f_skill_loss', t(Math.max(...cuts) > least ? 'hunts.f_skill_loss_to' : 'hunts.f_skill_loss_of', { pct }), '']);
    if (RISKS[risk]) death.push(['depth.loss_depth', t('depth.loss_depth_of', { n: deathLoss(r.hunt) }), ''], ...afterDeathRows(risk, party));
  }
  const blessed = (cut > 0 ? 1 : 0) + others.filter((o) => o.cut > 0).length, all = others.length + 1;
  if (others.length) {
    death.push(['hunts.f_blessings', (!can ? '' : blessed === all ? '✓ ' : '! ') + t('hunts.f_of', { n: blessed, of: all }), !can ? 'sub' : blessed === all ? 'ok' : 'warn']);
  } else death.push(['hunts.f_blessing', cut > 0 ? '✓ ' + t('hunts.f_blessing_on') : t('hunts.f_none'), cut > 0 ? 'ok' : can ? 'warn' : 'sub']);
  /* THE NEXT BLESSING'S PRICE, beside the row it raises: the server's Blessings section, and only while it costs gold */
  if (can && v.nextBlessing > 0) death.push(['hunts.f_next_blessing', gold(v.nextBlessing), 'gold']);

  return { share, death };
}

/**
 * WHAT A DEATH ON BOLD CAN TAKE, for the strip under the Risk: { xp, skill (percent, the dearest of the heroes going), depths, blessed, of }. A death takes the
 * lesser of a share and a number of hours (hunt-sessions.js "THE DEATH"), so a hero of a high Level reads its own smaller share; a hero of another
 * account is read at the whole one, for the server sends neither its XP nor its Blessings. `v`: groundFacts'. Pure.
 */
export function penaltyOf(v) {
  const cut = Number.isInteger(v.cut) ? v.cut : 0, others = (Array.isArray(v.stakes) ? v.stakes : []).filter((o) => o && Number.isInteger(o.xp));
  const own = [{ xp: v.levelXp, cut }, ...others], strangers = !!v.party && v.party.seats.length > own.length;
  const share = (o) => (Number.isInteger(o.xp) && o.xp > 0 ? 100 * deathXpPreview(o.xp, o.cut || 0) / o.xp : LOSS_PCT * (1000 - (o.cut || 0)) / 1000);
  const round = (x) => Math.ceil(x * 10 - 1e-6) / 10;
  return { xp: strangers ? LOSS_PCT : round(Math.max(...own.map(share))), skill: strangers ? LOSS_PCT : round(Math.max(...own.map((o) => LOSS_PCT * (1000 - (o.cut || 0)) / 1000))),
    depths: deathLoss(v.r.hunt), blessed: own.filter((o) => o.cut > 0).length, of: own.length };
}

/* the strip under Bold: what a death takes, a cell each; the Blessings cell opens the Shop's Blessings (walkthrough 2026-12-22 #8: "1/4" and nothing to press) */
const PENALTY = Object.freeze([['xp', 'depth.pen_xp'], ['skill', 'depth.pen_skill'], ['depths', 'depth.pen_depths'], ['blessed', 'hunts.f_blessings']]);
/** The strip's cells. `room`: a boss's room (./boss-iron.js), where a death takes no Depth. */
export const penaltyHtml = (room = false) => '<div class="hf-pen' + (room ? ' is-room' : '') + '" tabindex="0" hidden>' + PENALTY.filter(([k]) => !room || k !== 'depths').map(([k, words]) => (k === 'blessed' ? '<button type="button" class="hf-pen-go" data-hs-act="hunt-bless"' : '<div')
  + ' data-k="' + k + '"><b></b><span>' + esc(t(words)) + '</span></' + (k === 'blessed' ? 'button>' : 'div>')).join('') + '</div>';

/** THE HUNTING RISK, in the page's fixed foot on every tab: three plates, each with the Health it retreats at and whether a hero can die (company-pane.js
    patchStance: which is on, off or why). The tank's lines and what a death takes are in the tooltip (riskTip). */
export const riskHtml = () => '<section class="hw-stance hf-risk" hidden><div class="hf-risk-head">' + IK.sec(t('depth.risk'), { attrs: { role: 'heading', 'aria-level': 4 } }) + '</div>'
  /* what Bold costs and the note stand over the plates: they come and go, and the plates stay where the pointer is (review 2026-12-23 H35) */
  + penaltyHtml()
  + limitHtml() + '<p class="hw-stance-note"></p>'
  + '<div class="hf-risks" role="group" aria-label="' + esc(t('depth.risk')) + '">'
  + STANCE_IDS.map((id) => '<button type="button" class="hh-tool hf-risk-go" data-hs-act="stance" data-risk="' + id + '" aria-pressed="false"><b>' + esc(stanceName(id)) + '</b><span>'
    + esc(t('depth.short_' + id)) + '</span><span class="' + (safe(id) ? '' : 'is-warn') + '">' + esc(t(safe(id) ? 'depth.no_deaths' : 'depth.death_possible')) + '</span></button>').join('')
  + '</div></section>';

/* THE PAGE ENDS ON A WHOLE ROW (the approved prototype): what does not fit waits under it, and the arrow at the page's cut edge says so and goes there
   (a scrollbar a system hides says nothing). A block is read row by row, a grid or a flex line is one row, and a heading never ends the page. */
const HEADING = '.ik-sec, .hd-head, .hw-hd-h, .hl-sec, .hp-heads, .dg-h', FULL = 0.6;
/* a boss's drops (./boss-iron.js) are a grid of cells: its rows end the page one by one */
const CELLS = '.bf-page > section > ul';
function lastCells(grid, lim, top) {
  const on = [...grid.children].map((el) => el.getBoundingClientRect()), cut = Math.min(...on.filter((b) => b.bottom - top > lim + 1).map((b) => b.top));
  return Math.max(0, ...on.filter((b) => b.bottom <= cut + 1).map((b) => b.bottom - top));
}
export function lastRow(box, lim, top) {
  let end = 0;
  for (const el of box.children) {
    if (!el.getClientRects().length) continue;
    const b = el.getBoundingClientRect().bottom - top;
    if (b <= lim + 1) { if (!el.matches(HEADING)) end = Math.max(end, b); continue; }
    if (el.matches(CELLS) && getComputedStyle(el).display === 'grid') return Math.max(end, lastCells(el, lim, top));
    return /^(UL|SECTION|DIV)$/.test(el.tagName) && getComputedStyle(el).display === 'block' ? Math.max(end, lastRow(el, lim, top)) : end;
  }
  return end;
}
/** THE DEPTH BAR BEFORE THE PICTURE: where the bar and its numbers do not fit over the page's foot the picture waits, then the warning's sentence, which its
 *  tooltip says (a fight leaves the window less: at 1911 x 936 the bar of a ground far above the party was out of view). Measured once for each thing shown. */
const GIVES = ['is-snug', 'is-bare'];
export function barFirst(det, page) {
  const ends = det.querySelector('.dp-ends'), key = [det.querySelector('.hw-hd-name').textContent, det.clientHeight, det.querySelector('.hw-hd-foot').offsetHeight, det.classList.contains('is-warned')].join('|');
  if (page.hdBar === key || !ends || !ends.getClientRects().length) return;
  page.style.maxHeight = page.hdRows = '';   // wholeRows cuts the page again
  for (const c of GIVES) cls(det, c, false);
  for (const c of GIVES) if (ends.getBoundingClientRect().bottom - page.getBoundingClientRect().top + page.scrollTop > page.clientHeight + 1) cls(det, c, true);
  page.hdBar = key;
}

/** Cut the page `page` of the ground's page `det` at its last whole row, once for each thing it shows. A phone keeps every line of its room: a thumb scrolls it. */
export function wholeRows(det, page) {
  if (phoneLook(det.ownerDocument)) return;
  const key = [page.getAttribute('data-tab'), det.querySelector('.hw-hd-name').textContent, page.scrollHeight, det.clientHeight, det.querySelector('.hw-hd-foot').offsetHeight, det.classList.contains('is-boss')].join('|');
  if (page.hdRows === key) return;
  page.style.maxHeight = '';
  const lim = page.clientHeight, over = page.scrollHeight > lim + 1, end = over ? lastRow(page, lim, page.getBoundingClientRect().top - page.scrollTop) : 0;
  if (end > lim * FULL) page.style.maxHeight = Math.ceil(end) + 'px';
  page.hdRows = key;
}

/** The arrow's press: a page further down, or back to the top from its end. */
export function pageOn(det) {
  const page = det.querySelector('.hw-hd-page');
  page.scrollTo({ top: det.classList.contains('is-end') ? 0 : page.scrollTop + page.clientHeight - 40, behavior: 'smooth' });
}

const FACTS = new WeakMap();   // the page -> groundFacts' last argument, for the Risk tooltips

const dangerRow = (det) => { const v = FACTS.get(det), says = v ? dangerSays(v.r.hunt) : ''; return says ? tipRow(t('depth.danger'), says) : ''; };

/** A Risk's tooltip: what it is for, the engine's own lines for everybody and for the tank, and on Bold what a death takes with the Blessings held. */
export function riskTip(id, det) {
  const l = linesOf(id), at = (pct) => t('depth.health', { pct: dec(pct) });
  const r = RISKS[id], more = (words, pm) => (pm ? tipRow(t(words), t('depth.plus', { pct: dec((pm - 1000) / 10) })) : '');
  const lines = tipLine(t('depth.about_' + id)) + (safe(id) ? '' : tipLine(t('depth.about_bold_more')) + dangerRow(det)) + more('depth.rare', r.findPm)   // what it gives before what it costs (H90)
    + tipRow(t('depth.retreats_below'), at(l.retreat)) + tipRow(t('depth.tank_retreats'), at(l.tankRetreat)) + tipRow(t('depth.advances_above'), at(l.advance)) + tipRow(t('depth.tank_advances'), at(l.tankAdvance));
  if (safe(id)) return tipCard(stanceName(id), t('depth.risk'), lines + tipRow(t('depth.deaths'), t('depth.none')));
  return tipCard(stanceName(id), t('depth.risk'), lines + lossRows(det) + tipLine(t('depth.bold_ends', { pct: dec(l.ends) })));
}

/** What a death on Bold takes with the Blessings held, a tooltip row each, for the page `det`; in a boss's `room` with no Depth and no Risk after it. */
export function lossRows(det, room = false) {
  const v = FACTS.get(det), skip = ['hunts.f_next_blessing', ...(room ? ['depth.loss_depth', 'depth.after_death', 'depth.hero_returns', 'depth.limit_after'] : [])];
  return v ? groundFacts({ ...v, risk: 'bold' }).death.slice(1).filter((x) => !skip.includes(x[0])).map((x) => tipRow(t(x[0]), x[1])).join('') : '';
}
/* the strip's tooltip: each loss in the hero's own numbers, the next Blessing's price, and the rule */
function penaltyTip(det, room) {
  const v = FACTS.get(det), next = v && v.nextBlessing > 0 ? tipRow(t('hunts.f_next_blessing'), gold(v.nextBlessing)) : '';
  return v ? tipCard(t('depth.pen_head'), t('depth.pen_sub'), lossRows(det, room) + next + tipLine(t('depth.pen_rule', { hours: dec(DEATH_HOURS) }))) : '';
}

/** The strip `box` on the page `det`: there while the Risk is Bold (`on`). */
export function patchPenalty(det, box, on) {
  const v = FACTS.get(det);
  prop(box, 'hidden', !on || !v);
  if (!v) return;
  if (!PENNED.has(box)) { PENNED.add(box); hover(box, () => penaltyTip(det, box.classList.contains('is-room'))); }
  if (!on) return;
  const p = penaltyOf(v), pct = (n) => t('depth.up_to_pct', { pct: dec(n) });
  const say = { xp: pct(p.xp), skill: pct(p.skill), depths: t('depth.up_to', { n: p.depths }), blessed: p.of > 1 ? t('hunts.f_of', { n: p.blessed, of: p.of }) : t(p.blessed ? 'hunts.f_blessing_on' : 'hunts.f_none') };
  text(box.lastElementChild.lastElementChild, t(p.of > 1 ? 'hunts.f_blessings' : 'hunts.f_blessing'));
  for (const el of box.children) { const k = el.getAttribute('data-k'); text(el.firstElementChild, say[k]); attr(el, 'data-tone', k !== 'blessed' ? 'loss' : p.blessed === p.of ? 'ok' : 'warn'); }
}
const PENNED = new WeakSet();   // the strips whose tooltip is bound

/* ── THE WARNING ON A GROUND ABOVE THE PARTY ── */
export const threatHtml = () => '<section class="hf-threat" role="note" hidden><b></b><p></p><div class="hf-threat-rows"><p data-k="power" tabindex="0"><span>' + esc(t('depth.damage_healing')) + '</span><b></b></p>'
  + '<p data-k="death"><span>' + esc(t('depth.death_risk')) + '</span><b></b></p></div></section>';

const THREATS = new WeakMap();   // the box -> its last threat, for the tooltip
/* the sentence after the gap: nothing lost, or slower kills, and (an engine that reads gear and skill) what they are slow for. None where a hero's gear is not known */
const whyOf = (x) => (x.worst === null ? '' : x.worst === 0 ? 'depth.threat_ready' : x.tier === 'extreme' || !judgesByKit() ? 'depth.threat_slow' : 'depth.threat_weak');

/** `v`: groundFacts', with `seats` (the party's, hunt-strip.js stripSeats). */
function patchThreat(det, v) {
  const box = det.querySelector('.hf-threat'), x = threatOf(v.r, v.seats.map((s) => ({ name: s.name, level: s.level, kit: s.cs ? kitOf(s.cs, s.level) : null })));
  prop(box, 'hidden', !x);
  cls(det, 'is-warned', !!x);
  if (!THREATS.has(box)) hover(box.querySelector('[data-k="power"]'), () => { const h = THREATS.get(box); const why = box.children[1]; return h ? tipCard(t('depth.damage_healing'), t('depth.damage_healing_sub'), (why.getClientRects().length ? '' : tipLine(why.textContent)) + h.losses.map((s) => tipRow(s.name, s.pct ? t('depth.minus', { pct: s.pct }) : '100%')).join('')) : ''; });
  THREATS.set(box, x);
  if (!x) return;
  attr(box, 'data-tier', x.tier);
  text(box.children[0], x.tier === 'above' ? t('hunts.fit_under') : t('depth.threat_' + x.tier));
  text(box.children[1], t(v.seats.length > 1 ? 'depth.threat_gap' : 'depth.threat_gap_one', { count: x.gap }) + (whyOf(x) ? ' ' + t(whyOf(x)) : ''));
  const power = box.querySelector('[data-k="power"]'), death = box.querySelector('[data-k="death"]'), can = !safe(v.risk);
  prop(power, 'hidden', !x.worst);
  /* "Death Risk None" off this hero's own Steady, over Rejoin Party into a friend's hunt on Bold (played 2026-12-23): nothing where the server says no Risk */
  prop(death, 'hidden', !!v.unsaid);
  text(power.lastElementChild, x.worst ? t('depth.minus', { pct: x.worst }) : '');
  text(death.lastElementChild, t(!can ? 'depth.risk_none' : x.tier === 'above' ? 'depth.possible' : 'depth.risk_high'));
  attr(death, 'data-tone', can ? 'loss' : 'ok');
}

/** The Overview's rows: a Level XP Share under the full one. */
export const factsHtml = () => '<dl class="hf hf-rows" hidden></dl>';

/** Rows [labelKey, or '~' and the words themselves, value, tone] under `dl`, patched in place. */
export function patchRows(dl, ctx, list) {
  rows(dl, list, {
    key: (x) => x[0],
    build: () => element(ctx.doc, '<div class="hf-row ik-row"><dt></dt><dd></dd></div>'),
    patch: (el, x) => { text(el.firstElementChild, x[0][0] === '~' ? x[0].slice(1) : t(x[0])); text(el.lastElementChild, x[1]); attr(el.lastElementChild, 'data-tone', x[2] || null); attr(el, 'title', x[3] || null); },
  });
}

/** The Hunts page's call: the warning, the strip under Bold and the rows; the next Blessing comes from the same server read as the lines beside it. */
export function ironFacts(det, ctx, v) {
  const b = blessingsOf(ctx.character), next = b && Array.isArray(b.tiers) ? b.tiers.find((x) => !x.held) : null, all = { ...v, nextBlessing: next ? next.price : null,
    seats: stripSeats(ctx.character, typeof ctx.peers === 'function' ? ctx.peers() : []).filter((s) => s.name) };
  FACTS.set(det, all);
  const pen = det.querySelector('.hf-risk .hf-pen');
  if (pen) patchPenalty(det, pen, all.risk === 'bold');
  if (!det.querySelector('.hf-threat')) return;   // Hunt Preparation (./hunt-ready.js): the Risk and its penalty alone
  patchThreat(det, all);
  const list = groundFacts(all).share, dl = det.querySelector('.hf');
  prop(dl, 'hidden', !list.length);
  patchRows(dl, ctx, list);
}
