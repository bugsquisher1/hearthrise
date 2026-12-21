// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-facts.js — THE PICKED GROUND'S STAT BLOCK UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// CLAUDE.md §11 (owner 2026-12-21): facts are label and value rows, not sentences. The ground's page in the Hunts window opens with
// two blocks the owner named, side by side, and a third for what the hunt pays:
//   ENTRY REQUIREMENTS   Level Range, the hero's Level (or Party Eligibility for a party), Party Size
//   DEATH PENALTY        Risk, Death, Blessings, Experience Loss (with its footnote)
//   HUNTING              Experience and Gold an hour (the server's estimate, per hero), Personal Best
// Every number is the server's (the envelope's level, blessings, danger, gold_estimate and hunt_bests sections, read by the callers
// in hunts.js) or the shared rule the warning line already reads (hunt-list.js deathXpPreview): nothing here computes a reward or
// gates a press. With the switch off this module draws nothing (hunt-detail.js leaves its slot out).
// ════════════════════════════════════════════════════════════════════════
import { rows, text, attr, element, prop } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { blessingsOf } from '../../session/item-sections.js';
import { t } from '../../render/player-text.js';
import { fitWords, deathXpPreview, bestXpH } from '../hunt-list.js';
import { uiIron } from '../../render/ui-skin.js';

const safe = (risk) => risk === 'careful' || risk === 'steady';


/**
 * The three blocks as rows: { entry, death, hunting, foot } where each row is [labelKey, value, tone] (tone: 'ok' | 'warn' | 'bad' | '').
 * `v`: { r (huntRows row), level, party (partyMembershipOf), risk (riskOn: null off the Danger scale), cut (this hero's Blessing permille),
 * levelXp, stakes (go-ask.js stakesOf: this account's other heroes going), est (estimateOf), best (XP an hour, or null) }. Pure.
 */
export function groundFacts(v) {
  const { r, level, party, risk, stakes } = v;
  const cut = Number.isInteger(v.cut) ? v.cut : 0;
  const entry = [['hunts.f_level_range', t('hunts.level_range', { lo: r.band[0], hi: r.band[1] }), '']];
  const seats = party && Array.isArray(party.seats) && party.seats.length > 1 ? party.seats.map((s) => (s.seat === party.me ? { ...s, level } : s)) : null;
  if (seats) {
    const fits = seats.filter((s) => { const f = fitWords(r, s.level); return f && f.tone === 'in'; }).length;
    entry.push(['hunts.f_party_eligibility', (fits === seats.length ? '✓ ' : '') + t('hunts.f_of', { n: fits, of: seats.length }), fits === seats.length ? 'ok' : 'warn']);
  } else if (Number.isInteger(level)) {
    const f = fitWords(r, level);
    entry.push(['hunts.f_hero_level', (f && f.tone === 'in' ? '✓ ' : '') + whole(level), !f ? '' : f.tone === 'in' ? 'ok' : f.tone === 'below' ? 'bad' : 'warn']);
  }
  entry.push(['hunts.f_party_size', r.heroes > 1 ? t('hunts.level_range', { lo: 1, hi: r.heroes }) : '1', '']);

  /* DEATH PENALTY: Careful and Steady fall back before a death, only Bold can die (CLAUDE.md §6). Off the Danger scale there is no Risk
     pick and the engine's old rule stands: a death is possible. */
  const can = !safe(risk);
  const death = [];
  death.push(['hunts.f_death', t(can ? 'hunts.f_death_possible' : 'hunts.f_death_none'), can ? 'warn' : 'ok']);
  const others = (Array.isArray(stakes) ? stakes : []).filter((o) => o && Number.isInteger(o.xp));
  if (others.length) {
    const blessed = (cut > 0 ? 1 : 0) + others.filter((o) => o.cut > 0).length, all = others.length + 1;
    death.push(['hunts.f_blessings', (blessed === all ? '✓ ' : '') + t('hunts.f_of', { n: blessed, of: all }), blessed === all ? 'ok' : can ? 'warn' : '']);
  } else death.push(['hunts.f_blessing', cut > 0 ? '✓ ' + t('hunts.f_blessing_on') : t('hunts.f_none'), cut > 0 ? 'ok' : can ? 'warn' : '']);
  /* THE NEXT BLESSING'S PRICE (critic audit 2026-12-21 P1-4: Before Entering said it in a sentence), beside the Blessing row it raises: the server's
     Blessings section, and only while it costs gold (a free one is the summary's Bless step) */
  if (v.nextBlessing > 0) death.push(['hunts.f_next_blessing', gold(v.nextBlessing), can ? 'warn' : '']);
  let foot = null;
  if (!can) death.push(['hunts.f_xp_loss', t('hunts.f_none'), '']);
  else {
    const mine = Number.isInteger(v.levelXp) && v.levelXp >= 0 ? deathXpPreview(v.levelXp, cut) : null;
    const worst = Math.max(mine === null ? 0 : mine, ...others.map((o) => deathXpPreview(o.xp, o.cut)));
    if (mine !== null || others.length) {
      death.push(['hunts.f_xp_loss', (others.length ? t('hunts.f_up_to', { xp: whole(worst) }) : t('hunts.f_xp', { xp: whole(worst) })) + (worst > 0 ? '*' : ''), worst > 0 ? 'bad' : '']);
      if (worst > 0) foot = t('hunts.f_xp_loss_foot');
    }
  }

  const hunting = [];
  if (v.est && v.est.xp > 0) {
    hunting.push(['hunts.f_xp_h', t('hunts.f_per_h', { n: whole(v.est.xp), unit: 'XP' }), '']);
    hunting.push(['hunts.f_gold_h', t('hunts.f_per_h', { n: whole(v.est.gold), unit: 'gp' }), '']);
  }
  if (Number.isInteger(v.best) && v.best > 0) hunting.push(['hunts.f_best', t('hunts.f_per_h', { n: whole(v.best), unit: 'XP' }), '']);
  return { entry, death, hunting, foot, perHero: !!seats || others.length > 0 };
}

/** The slot hunt-detail.js puts under the ground's name while the switch is on. */
export function factsHtml() {
  const blk = (k, head) => '<section class="hf-blk hf-' + k + '"><h4 class="hf-h">' + t(head) + ' <small class="hf-note"></small></h4><dl class="hf-rows"></dl></section>';
  return '<div class="hf">' + blk('entry', 'hunts.f_head_entry') + blk('death', 'hunts.f_head_death') + blk('hunting', 'hunts.f_head_hunting')
    + '<p class="hf-foot" hidden></p></div>';
}

function patchRows(dl, ctx, list) {
  rows(dl, list, {
    key: (x) => x[0],
    build: () => element(ctx.doc, '<div class="hf-row"><dt></dt><dd></dd></div>'),
    patch: (el, x) => { text(el.firstElementChild, t(x[0])); text(el.lastElementChild, x[1]); attr(el.lastElementChild, 'data-tone', x[2] || null); },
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
  text(box.querySelector('.hf-hunting .hf-note'), f.hunting.length && f.perHero ? t('hunts.f_per_hero') : '');
  const foot = box.querySelector('.hf-foot');
  prop(foot, 'hidden', !f.foot);
  text(foot, f.foot || '');
}

/* The Hunts page's call under the new interface (?ui=iron): nothing with the switch off; the ground's best hour comes from the same server
   reads (v.bests) as the lines beside it. */
export function ironFacts(det, ctx, bests, v) {
  if (!uiIron(ctx.doc)) return;
  const bg = bests && bests.grounds ? bests.grounds[v.r.hunt] : null, b = blessingsOf(ctx.character), next = b && Array.isArray(b.tiers) ? b.tiers.find((x) => !x.held) : null;
  patchFacts(det, ctx, { ...v, best: bg ? bestXpH(bg) : null, nextBlessing: next ? next.price : null });
}
