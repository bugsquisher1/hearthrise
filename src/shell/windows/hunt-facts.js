// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-facts.js — THE PICKED GROUND'S STAT BLOCK UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// CLAUDE.md §11 (owner 2026-12-21): facts are label and value rows, not sentences. The Overview of the ground's page (hunt-iron-page.js) is
// the owner-approved Hunts prototype's (2026-12-22), top to bottom:
//   PARTY                Recommended Level, Heroes in Range (a hero alone: its Level), Party Size
//   DEATH PENALTY        Death Risk, and where a death is possible what it takes, with the rule as its footnote
// The Hunting Risk (riskHtml, riskTip) stands in the page's fixed foot. An hour's pay is no fact of a ground (owner 2026-12-22): the hero's recorded
// best stands over the Hunting Depth section (./hunts-depth.js), and nothing is estimated.
// Every number is the server's (the envelope's level and blessings sections, read by the callers in hunts.js) or the shared rule's own constant (src/data/hunt-sessions.js): nothing here computes a reward or gates a press.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, attr, element, prop } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, gold } from '../../render/format.js';
import { blessingsOf } from '../../session/item-sections.js';
import { STANCE_IDS } from '../../session/danger-sections.js';
import { RISKS } from '../../data/danger.js';
import { DEATH_XP_LOSS, DEATH_HOURS } from '../../data/hunt-sessions.js';
import { dec } from '../../data/lang.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { deathXpPreview, seatsOutgrown, shareSeats } from '../hunt-list.js';
import { stanceName } from './company-pane.js';
import { linesOf, deathLoss } from '../depth-math.js';
import { tipCard, tipLine, tipRow } from './depth-bits.js';

const safe = (risk) => risk === 'careful' || risk === 'steady';
const LOSS_PCT = Math.round(DEATH_XP_LOSS * 100);

/**
 * The two blocks as rows: { entry, death, foot } where each row is [labelKey, value, tone, tooltip?] (tone: 'ok' | 'warn' | 'gold' | 'sub' | '').
 * `v`: { r (huntRows row), level, party (partyMembershipOf), risk (riskOn: null off the Danger scale), cut (this hero's Blessing permille),
 * levelXp, stakes (go-ask.js stakesOf: this account's other heroes going), nextBlessing (its price, or null) }. Pure.
 */
export function groundFacts(v) {
  const { r, level, party, risk, stakes } = v;
  const cut = Number.isInteger(v.cut) ? v.cut : 0;
  const entry = [['hunts.f_level_range', t('hunts.level_range', { lo: r.band[0], hi: r.band[1] }), '']];
  const seats = party && Array.isArray(party.seats) && party.seats.length > 1 ? party.seats.map((s) => (s.seat === party.me ? { ...s, level } : s)) : null;
  const may = (lv) => Number.isInteger(lv) && lv >= r.band[0] && !(Number.isInteger(r.endsAt) && lv >= r.endsAt);
  if (seats) {
    const fits = seats.filter((s) => may(s.level)).length;
    entry.push(['hunts.f_party_eligibility', (fits === seats.length ? '✓ ' : '! ') + t('hunts.f_of', { n: fits, of: seats.length }), fits === seats.length ? 'ok' : 'warn']);
  } else if (Number.isInteger(level)) {
    const ok = may(level) && !seatsOutgrown(r, null, level).length;
    entry.push(['hunts.f_hero_level', (ok ? '✓ ' : '! ') + whole(level), ok ? 'ok' : 'warn']);
  }
  entry.push(['hunts.f_party', t('hunts.f_party_of', { n: r.heroes }), '']);
  /* A HERO FAR UNDER THE PARTY'S HIGHEST LEVEL KEEPS LESS LEVEL XP (xp-share.js): a row each, its name saying which hero, the rule in the
     row's tooltip (play-through 2026-12-22: "Hale's Level XP share: 36% (far under Level 25)" stood as a sentence over the block) */
  for (const s of shareSeats(r, party, level)) entry.push([s.name ? '~' + t('hunts.f_share_seat', { name: s.name }) : 'hunts.f_share', s.pct + '%', 'warn', t('hunts.f_share_tip', { top: s.top })]);

  /* DEATH PENALTY: Careful and Steady fall back before a death, only Bold can die (CLAUDE.md §6). Off the Danger scale there is no Risk
     pick and the engine's old rule stands: a death is possible. */
  const can = !safe(risk);
  const others = (Array.isArray(stakes) ? stakes : []).filter((o) => o && Number.isInteger(o.xp));
  const death = [['hunts.f_death', t(can ? 'hunts.f_death_possible' : 'hunts.f_death_none'), can ? 'warn' : '']];
  let foot = null;
  if (can) {
    const mine = Number.isInteger(v.levelXp) && v.levelXp >= 0 ? deathXpPreview(v.levelXp, cut) : null;
    const worst = Math.max(mine === null ? 0 : mine, ...others.map((o) => deathXpPreview(o.xp, o.cut)));
    if (mine !== null || others.length) death.push(['hunts.f_xp_loss', (others.length ? t('hunts.f_up_to', { xp: whole(worst) }) : t('hunts.f_xp', { xp: whole(worst) })) + '*', '']);
    /* the held Blessings cut the skills' share too (hunt-sessions.js "THE DEATH"): the party's dearest, "Up to" where its heroes differ */
    const cuts = [cut, ...others.map((o) => o.cut || 0)], least = Math.min(...cuts), pct = dec(Math.round(LOSS_PCT * (1000 - least) / 100) / 10);
    death.push(['hunts.f_skill_loss', t(Math.max(...cuts) > least ? 'hunts.f_skill_loss_to' : 'hunts.f_skill_loss_of', { pct }), '']);
    if (RISKS[risk]) death.push(['depth.loss_depth', t('depth.loss_depth_of', { n: deathLoss(r.hunt) }), ''], ['depth.after_death', stanceName(RISKS[risk].afterDeath), '']);
    foot = t('hunts.f_death_foot', { pct: LOSS_PCT, hours: dec(DEATH_HOURS) });
  }
  const blessed = (cut > 0 ? 1 : 0) + others.filter((o) => o.cut > 0).length, all = others.length + 1;
  if (others.length) {
    death.push(['hunts.f_blessings', (!can ? '' : blessed === all ? '✓ ' : '! ') + t('hunts.f_of', { n: blessed, of: all }), !can ? 'sub' : blessed === all ? 'ok' : 'warn']);
  } else death.push(['hunts.f_blessing', cut > 0 ? '✓ ' + t('hunts.f_blessing_on') : t('hunts.f_none'), cut > 0 ? 'ok' : can ? 'warn' : 'sub']);
  /* THE NEXT BLESSING'S PRICE, beside the row it raises: the server's Blessings section, and only while it costs gold */
  if (can && v.nextBlessing > 0) death.push(['hunts.f_next_blessing', gold(v.nextBlessing), 'gold']);

  /* `bless`: a hero who can die goes unblessed, so the Death Penalty offers the Shop's Blessings (final walkthrough 2026-12-22 #8: "1/4" and nothing to press) */
  return { entry, death, foot, bless: can && blessed < all };
}

const blk = (k, head, inner = '') => '<section class="hf-blk hf-' + k + '"><div class="ik-sec hf-h" role="heading" aria-level="4"><span>' + esc(t(head)) + '</span><small class="hf-note"></small></div><dl class="hf-rows"></dl>' + inner + '</section>';

/** THE HUNTING RISK, in the page's fixed foot on every tab: three plates, each with the Health it retreats at and whether a hero can die (company-pane.js
    patchStance: which is on, off or why). The tank's lines and what a death takes are in the tooltip (riskTip). */
export const riskHtml = () => '<section class="hw-stance hf-risk" hidden>' + IK.sec(t('depth.risk'), { attrs: { role: 'heading', 'aria-level': 4 } })
  + '<div class="hf-risks" role="group" aria-label="' + esc(t('depth.risk')) + '">'
  + STANCE_IDS.map((id) => '<button type="button" class="hh-tool hf-risk-go" data-hs-act="stance" data-risk="' + id + '" aria-pressed="false"><b>' + esc(stanceName(id)) + '</b><span>'
    + esc(t('depth.short_' + id)) + '</span><span class="' + (safe(id) ? '' : 'is-warn') + '">' + esc(t(safe(id) ? 'depth.no_deaths' : 'depth.death_possible')) + '</span></button>').join('')
  + '</div><p class="hw-stance-note"></p></section>';

const FACTS = new WeakMap();   // the page -> groundFacts' last argument, for the Risk tooltips

/** A Risk's tooltip: what it is for, the engine's own lines for everybody and for the tank, and on Bold what a death takes with the Blessings held. */
export function riskTip(id, det) {
  const l = linesOf(id), at = (pct) => t('depth.health', { pct: dec(pct) }), v = FACTS.get(det);
  const lines = tipLine(t('depth.about_' + id)) + (safe(id) ? '' : tipLine(t('depth.about_bold_more')))
    + tipRow(t('depth.retreats_below'), at(l.retreat)) + tipRow(t('depth.tank_retreats'), at(l.tankRetreat)) + tipRow(t('depth.advances_above'), at(l.advance)) + tipRow(t('depth.tank_advances'), at(l.tankAdvance));
  if (safe(id)) return tipCard(stanceName(id), t('depth.risk'), lines + tipRow(t('depth.deaths'), t('depth.none')));
  const cost = v ? groundFacts({ ...v, risk: id }).death.slice(1).filter((x) => x[0] !== 'hunts.f_next_blessing') : [];
  return tipCard(stanceName(id), t('depth.risk'), lines + cost.map((x) => tipRow(t(x[0]), String(x[1]).replace('*', ''))).join('') + tipLine(t('depth.bold_ends', { pct: dec(l.ends) })));
}

/** The Overview's rows: who may enter, and what a death takes. */
export function factsHtml() {
  return '<div class="hf">' + blk('entry', 'hunts.f_head_entry') + blk('death', 'hunts.f_head_death', '<p class="hf-foot" hidden></p><button type="button" class="hh-tool hf-bless" data-hs-act="hunt-bless" hidden>' + esc(t('away.needs_bless')) + '</button>') + '</div>';
}

/** Rows [labelKey, or '~' and the words themselves, value, tone] under `dl`, patched in place. */
export function patchRows(dl, ctx, list) {
  rows(dl, list, {
    key: (x) => x[0],
    build: () => element(ctx.doc, '<div class="hf-row ik-row"><dt></dt><dd></dd></div>'),
    patch: (el, x) => { text(el.firstElementChild, x[0][0] === '~' ? x[0].slice(1) : t(x[0])); text(el.lastElementChild, x[1]); attr(el.lastElementChild, 'data-tone', x[2] || null); attr(el, 'title', x[3] || null); },
  });
}

/** Fill the slot from `v` (groundFacts' argument). */
export function patchFacts(det, ctx, v) {
  const box = det.querySelector('.hf');
  if (!box) return;
  FACTS.set(det, v);
  const f = groundFacts(v);
  patchRows(box.querySelector('.hf-entry .hf-rows'), ctx, f.entry);
  patchRows(box.querySelector('.hf-death .hf-rows'), ctx, f.death);
  prop(box.querySelector('.hf-bless'), 'hidden', !f.bless);
  const foot = box.querySelector('.hf-death .hf-foot');
  prop(foot, 'hidden', !f.foot);
  text(foot, f.foot || '');
}

/** The Hunts page's call: the next Blessing comes from the same server read as the lines beside it. */
export function ironFacts(det, ctx, v) {
  const b = blessingsOf(ctx.character), next = b && Array.isArray(b.tiers) ? b.tiers.find((x) => !x.held) : null;
  patchFacts(det, ctx, { ...v, nextBlessing: next ? next.price : null });
}
