// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-facts.js — THE PICKED GROUND'S STAT BLOCK UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// CLAUDE.md §11 (owner 2026-12-21): facts are label and value rows, not sentences. The Overview of the ground's page (hunt-iron-page.js) is
// the owner-approved Hunts prototype's (2026-12-22), top to bottom:
//   ENTRY REQUIREMENTS   Level Range, Party Eligibility (a hero alone: its Level), Party, the Depth the hunt starts at, stands at or last held
//   RISK                 the three presses, each with what it means under it (company-pane.js patchStance patches them)
//   DEATH PENALTY        Death, Experience Loss, Skill Loss, Blessings, with the rule as its footnote
//   HUNTING              XP/h, Gold/h, Supply Cost/h and Profit/h (the server's estimate, per hero), Personal Best
// Every number is the server's (the envelope's level, blessings, danger, gold_estimate and hunt_bests sections, read by the callers
// in hunts.js) or the shared rule's own constant (src/data/hunt-sessions.js): nothing here computes a reward or gates a press.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, attr, element, prop } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, gold } from '../../render/format.js';
import { blessingsOf } from '../../session/item-sections.js';
import { dangerOf, depthOf, STANCE_IDS } from '../../session/danger-sections.js';
import { RISKS, HOLDER } from '../../data/danger.js';
import { DEATH_XP_LOSS, DEATH_HOURS } from '../../data/hunt-sessions.js';
import { dec } from '../../data/lang.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { deathXpPreview, bestXpH, seatsOutgrown, shareSeats } from '../hunt-list.js';
import { stanceName } from './company-pane.js';

const safe = (risk) => risk === 'careful' || risk === 'steady';
const LOSS_PCT = Math.round(DEATH_XP_LOSS * 100);

/**
 * The three blocks as rows: { entry, death, hunting, foot } where each row is [labelKey, value, tone, tooltip?] (tone: 'ok' | 'warn' | 'gold' | 'sub' | '').
 * `v`: { r (huntRows row), level, party (partyMembershipOf), risk (riskOn: null off the Danger scale), cut (this hero's Blessing permille),
 * levelXp, stakes (go-ask.js stakesOf: this account's other heroes going), est (estimateOf), best (XP an hour, or null),
 * depth ({ depth, of, live } where the hunt stands or last stood, null for a ground never held, undefined off the scale) }. Pure.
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
  if (v.depth !== undefined) {
    const d = v.depth;
    entry.push(d ? [d.live ? 'hunts.f_depth_now' : 'hunts.f_depth_held', t('hunts.f_of', { n: d.depth, of: d.of }), 'sub'] : ['hunts.f_starts', '1', 'sub']);
  }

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
    foot = t('hunts.f_death_foot', { pct: LOSS_PCT, hours: dec(DEATH_HOURS) });
  }
  const blessed = (cut > 0 ? 1 : 0) + others.filter((o) => o.cut > 0).length, all = others.length + 1;
  if (others.length) {
    death.push(['hunts.f_blessings', (!can ? '' : blessed === all ? '✓ ' : '! ') + t('hunts.f_of', { n: blessed, of: all }), !can ? 'sub' : blessed === all ? 'ok' : 'warn']);
  } else death.push(['hunts.f_blessing', cut > 0 ? '✓ ' + t('hunts.f_blessing_on') : t('hunts.f_none'), cut > 0 ? 'ok' : can ? 'warn' : 'sub']);
  /* THE NEXT BLESSING'S PRICE, beside the row it raises: the server's Blessings section, and only while it costs gold */
  if (can && v.nextBlessing > 0) death.push(['hunts.f_next_blessing', gold(v.nextBlessing), 'gold']);

  const hunting = [];
  if (v.est && v.est.xp > 0) {
    hunting.push(['hunts.f_xp_h', whole(v.est.xp), '']);
    hunting.push(['hunts.f_gold_h', gold(v.est.gold), 'gold']);
    /* the supplies an hour, where the server is sure of them, and what the gold above leaves after them */
    if (Number.isInteger(v.est.cost)) {
      const left = v.est.gold - v.est.cost;
      hunting.push(['hud.ir_cost_h', gold(v.est.cost), '']);
      hunting.push(['hud.an_hero_profit', (left < 0 ? '−' : '') + gold(Math.abs(left)), left < 0 ? 'warn' : 'gold']);
    }
  }
  if (Number.isInteger(v.best) && v.best > 0) hunting.push(['hunts.f_best', t('hunts.f_per_h', { n: whole(v.best), unit: 'XP' }), 'sub']);
  /* `bless`: a hero who can die goes unblessed, so the block offers the Shop's Blessings (final walkthrough 2026-12-22 #8: "1/4" and nothing to press) */
  return { entry, death, hunting, foot, bless: can && blessed < all, est: !!v.est && v.est.xp > 0, net: !!v.est && Number.isInteger(v.est.cost), perHero: !!seats || others.length > 0 };
}

const blk = (k, head, inner = '') => '<section class="hf-blk hf-' + k + '"><div class="ik-sec hf-h" role="heading" aria-level="4"><span>' + esc(t(head)) + '</span><small class="hf-note"></small></div><dl class="hf-rows"></dl>' + inner + '</section>';

/** THE RISK: three kit presses and the line under each (company-pane.js patchStance: which is on, off or said). */
export const riskHtml = () => '<section class="hw-stance hf-risk" hidden>' + IK.sec(t('hunts.head_stance'), { attrs: { role: 'heading', 'aria-level': 4 } })
  + '<div class="hf-risks" role="group" aria-label="' + esc(t('hunts.head_stance')) + '">'
  + STANCE_IDS.map((id) => IK.btn(stanceName(id), { act: 'stance', attrs: { 'data-risk': id, 'aria-pressed': 'false' } })).join('')
  + STANCE_IDS.map((id) => '<small class="hf-risk-line" data-risk-line="' + id + '"></small>').join('')
  + '</div><p class="hf-foot hf-risk-said"></p><p class="hw-stance-note"></p></section>';

/** WHAT A RISK DOES, from the engine's own lines (core/hunt/danger.js breaksOff): the HP it breaks a fight off under, and the tank's lower one. Bold's one line is
    everybody's. No pay is claimed: over a full day Steady out-earns Bold (12-targets.md C-4). '' for no Risk. Pure. */
export function riskWords(risk) {
  const s = RISKS[risk];
  if (!s) return '';
  const line = s.breakOff === false ? s.lastPm : s.fallPm;
  return t('hunts.risk_' + risk, { hp: dec(line / 10), tank: dec(line * HOLDER.linePm / 10000) });
}

/** The Overview's rows, the Risk between who may enter and what a death takes. */
export function factsHtml() {
  /* Death Penalty and Hunting are one pair: side by side in a short World, so the Overview stands whole at 1366 x 768 (play-through fin2 4) */
  return '<div class="hf">' + blk('entry', 'hunts.f_head_entry') + riskHtml() + '<div class="hf-pair">' + blk('death', 'hunts.f_head_death', '<p class="hf-foot" hidden></p><button type="button" class="hh-tool hf-bless" data-hs-act="hunt-bless" hidden>' + esc(t('away.needs_bless')) + '</button>')
    + blk('hunting', 'hunts.f_head_hunting', '<p class="hf-foot" hidden></p>') + '</div></div>';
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
  const f = groundFacts(v);
  patchRows(box.querySelector('.hf-entry .hf-rows'), ctx, f.entry);
  patchRows(box.querySelector('.hf-death .hf-rows'), ctx, f.death);
  patchRows(box.querySelector('.hf-hunting .hf-rows'), ctx, f.hunting);
  prop(box.querySelector('.hf-hunting'), 'hidden', !f.hunting.length);
  const note = box.querySelector('.hf-hunting .hf-note'), said = box.querySelector('.hf-hunting .hf-foot'), est = f.est ? t(f.net ? 'hunts.f_est_foot_net' : 'hunts.f_est_foot') : '';
  text(note, f.est && f.perHero ? t('hunts.f_per_hero') : '');
  prop(said, 'hidden', !f.est); text(said, est);
  /* a short World hides the footnote under the pair (hunts-iron.css), so the head carries it too */
  attr(box.querySelector('.hf-hunting .hf-h'), 'title', est || null);
  prop(box.querySelector('.hf-bless'), 'hidden', !f.bless);
  const foot = box.querySelector('.hf-death .hf-foot');
  prop(foot, 'hidden', !f.foot);
  text(foot, f.foot || '');
  text(box.querySelector('.hf-risk-said'), riskWords(v.risk));
  for (const b of box.querySelectorAll('.hf-risks > [data-risk]')) attr(b, 'title', riskWords(b.getAttribute('data-risk')) || null);
}

/** The Hunts page's call: the ground's best hour, the next Blessing and the Depth come from the same server reads as the lines beside them.
    `out`: the party's open hunt while its leader is home (party-home.js partyOutOf). */
export function ironFacts(det, ctx, bests, v, out = null) {
  const cs = ctx.character, hunt = v.r.hunt, bg = bests && bests.grounds ? bests.grounds[hunt] : null, b = blessingsOf(cs);
  const next = b && Array.isArray(b.tiers) ? b.tiers.find((x) => !x.held) : null, d = dangerOf(cs);
  const live = [d && d.playing, out && out.playing].find((p) => p && p.hunt === hunt) || null;
  const at = d ? depthOf(hunt, live ? live.step : d.held[hunt]) : null;
  patchFacts(det, ctx, { ...v, best: bg ? bestXpH(bg) : null, nextBlessing: next ? next.price : null, depth: d ? at && { ...at, live: !!live } : undefined });
}
