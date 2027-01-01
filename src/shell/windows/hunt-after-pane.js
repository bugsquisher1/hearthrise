// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-after-pane.js — THE HUNT PAGE'S PLAN: "WHEN THE HUNT ENDS", AND THE COMPANY'S "WEAR UPGRADES".
//
// Tyler 2026-11-15: "an itinerary of sorts where a player picks a hunt and picks what they want to do when the hunt
// finishes." One select under Before you go, and one line under it that says what the picked choice means (what a bench
// still has to make, what the yard costs and for how long, why a hero would wait instead). The choices and the picked one
// are the server's (src/shell/hunt-after.js afterChoices); a change sends ONE hr_hunt_after_set and the answer's re-read
// repaints it. Each hero has its own, in a party too. While a hunt runs the control is off and shows that hunt's own plan:
// it was fixed when the hunt started.
// WEAR UPGRADES (lane/c-company FB-6; Tyler 2026-12-07: a switch has no place on the return card): the company's standing line, the server's
// (company-sections.js companyPlanOf), set for every hero by ONE hr_company_line_set (carry-on-intents.js setCompanyLine). It stands here
// beside the other plan a hunt starts with; its sibling "If one comes home" is the Party panel's (widgets/party-leave.js).
// KEEP GOING (Tyler 2026-12-07; 1186-keep-going.sql): the company's other switch, off by default, the server's (companyPlanOf keepOn), set by
// the same ONE hr_company_line_set. Shown on a road ground's page only (`v.road`: the Hunts window); the Tower and the Catacombs never keep
// going. It stands under the select because it runs first: what "When the hunt ends" says is what a hero does when it cannot go back out.
// THE PARTY'S TWO LINES (Tyler 2026-12-24: one hero of four hunted on alone after a death and two full bags, "shouldn't there be a setting for him to
// leave also": there was, behind the Party panel's gear): When Stamina or Supplies Run Out, and When a Hero Dies or a Bag Fills
// (widgets/party-leave.js, 1093 and 1913), on a road ground's page in a party, where the hunt is planned. The leader's answers, the server's, open during a
// hunt too; a leader of this account answers from any of its heroes' pages, another account's is read with its name.
// THE GOLD RESERVE (Tyler 2026-12-31: "gold reserve should just be a single box since it's only one account"; 4032-account-gold-reserve.sql): the account's one
// number, in Hunt Preparation's Party Settings (`party` below). It was a box in each hero's column.
// This module draws and sends; it holds no state.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { afterChoices, afterPick, thenWords } from '../hunt-after.js';
import { setHuntAfter } from '../../session/hunt-after-intents.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { goldFloorOf } from '../../session/hunt-sections.js';
import { goldFloorFrom } from '../prep-draft.js';
import { GOLD_FLOOR } from '../../data/hunt-sessions.js';
import { whole } from '../../render/format.js';
import { setCompanyLine } from '../../session/carry-on-intents.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { setLeaveTogether, setFallTogether } from '../../session/party-intents.js';

/* The party's two lines: the press, the section's field, its name, its name to a hero whose leader another account plays, its tooltip and its intent. */
const PARTY_LINES = Object.freeze([
  Object.freeze({ act: 'after-falls', of: 'leaveTogether', label: 'away.line_falls', read: 'party.rule_read', tip: 'party.rule_tip', set: setLeaveTogether }),
  Object.freeze({ act: 'after-down', of: 'fallTogether', label: 'away.line_down', read: 'party.down_read', tip: 'party.down_tip', set: setFallTogether }),
]);

/** This account's hero that leads the party of `cs` (`cs` itself, or another of its heroes), or null: no party, or another account's leader. Pure. */
export function ownLeadOf(account, cs) {
  const p = partyMembershipOf(cs);
  if (!p) return null;
  if (p.isLeader) return cs;
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  return all.find((o) => { const q = o !== cs && o.status !== 'closed' ? partyMembershipOf(o) : null; return !!q && q.id === p.id && q.isLeader; }) || null;
}

/** `party`: the party's and the company's lines alone, under that name: Hunt Preparation has a hero's own choice in its column (./hunt-ready-hero.js). */
export function afterHtml(party = '') {
  return '<section class="hw-after" aria-label="' + esc(party || t('away.when_ends')) + '">' + (party ? '' : '<h4 class="hw-hd-h">' + esc(t('away.when_ends')) + '</h4>'
    + '<select class="hh-select hw-after-pick" data-hs-act="after" aria-label="' + esc(t('away.when_ends')) + '"></select>'
    + '<p class="hw-after-note"></p>')
    + PARTY_LINES.map((l) => '<div class="hw-after-party" data-line="' + l.act + '" role="group" hidden><span class="hw-after-wear-name"></span>'
      + [['on', 'away.line_hunt_on'], ['off', 'away.line_all_home']].map(([v, k]) => '<button type="button" class="hh-seg" data-hs-act="' + l.act + '" data-value="' + v + '" aria-pressed="false">' + esc(t(k)) + '</button>').join('')
      + '</div>').join('')
    + '<div class="hw-after-wear" hidden><span class="hw-after-wear-name" title="' + esc(t('away.line_wear_tip')) + '">' + esc(t('away.line_wear')) + '</span>'
    + ['on', 'off'].map((v) => '<button type="button" class="hh-seg" data-hs-act="after-wear" data-value="' + v + '" aria-pressed="false">' + esc(t('away.line_' + v)) + '</button>').join('')
    + '</div>'
    + '<div class="hw-after-wear hw-after-keep" hidden><span class="hw-after-wear-name" title="' + esc(t('away.line_keep_tip')) + '">' + esc(t('away.line_keep')) + '</span>'
    + ['on', 'off'].map((v) => '<button type="button" class="hh-seg" data-hs-act="after-keep" data-value="' + v + '" aria-pressed="false">' + esc(t('away.line_' + v)) + '</button>').join('')
    + '</div>' + (party ? goldHtml() : '') + '</section>';
}

/* the account's one Gold Reserve: its name, its number, its unit */
const goldHtml = () => '<label class="hw-after-gold" title="' + esc(t('bar.tip_gold_line', { gold: whole(GOLD_FLOOR.max) })) + '" hidden><span class="hw-after-wear-name">' + esc(t('hunts.f_gold_reserve')) + '<small>' + esc(t('hunts.f_gold_for')) + '</small></span>'
  + '<input type="text" class="hh-num" maxlength="12" inputmode="numeric" autocomplete="off" data-hs-act="after-gold"><span>' + esc(t('prep.gold_word')) + '</span></label>';

/* One company line's On and Off, as the server holds it (`on`: true, false, or null when the server has not said), off while a press is out. */
function patchLine(row, act, on, off) {
  for (const b of row.querySelectorAll('[data-hs-act="' + act + '"]')) {
    const is = on !== null && (on ? 'on' : 'off') === b.getAttribute('data-value');
    cls(b, 'is-on', is);
    attr(b, 'aria-pressed', is ? 'true' : 'false');
    prop(b, 'disabled', !!off);
  }
}

/* The party's two lines, as the server holds them: hidden with no party, off a road page, or where the server has not said. */
function patchParty(sec, ctx, v) {
  const p = v.road ? partyMembershipOf(ctx.character) : null, lead = p && ownLeadOf(ctx.account, ctx.character);
  for (const l of PARTY_LINES) {
    const row = sec.querySelector('[data-line="' + l.act + '"]'), home = p ? p[l.of] : null, words = lead || !p || !p.leaderName ? t(l.label) : t(l.read, { name: p.leaderName });
    prop(row, 'hidden', home === null);
    text(row.querySelector('.hw-after-wear-name'), words);
    attr(row, 'aria-label', words);
    attr(row, 'title', t(l.tip));
    patchLine(row, l.act, home === null ? null : !home, v.off || !lead);
  }
}

/** A hero's choice as a select: `c` is afterChoices'. */
export function patchPick(pick, doc, c, off) {
  rows(pick, c.options, {
    key: (o) => o.value,
    build: (o) => element(doc, '<option value="' + esc(o.value) + '"></option>'),
    patch: (el, o) => text(el, o.label),
  });
  if (pick.value !== c.picked) pick.value = c.picked;
  prop(pick, 'disabled', off);
}

/** `v.off`: a press is in flight. `v.now`: a hunt is running (its plan is fixed). `v.road`: a road ground's page (the Hunts window), where Keep going shows. */
export function patchAfter(det, ctx, v) {
  const sec = det.querySelector('.hw-after');
  if (!sec) return;
  const c = afterChoices(ctx.character);
  /* a server older than the itinerary sends no section: no control, nothing to press */
  const pick = sec.querySelector('.hw-after-pick');
  prop(sec, 'hidden', !!pick && !c);
  if (pick && !c) return;
  if (pick) patchPick(pick, ctx.doc, c, !!v.off || !!v.now);
  if (pick) text(sec.querySelector('.hw-after-note'), v.now ? [thenWords(ctx.character), t('away.after_hunting')].filter(Boolean).join(' ') : c.note);   // two labels, one stop between (QA pass 7: they ran together)
  patchParty(sec, ctx, v);
  /* the company's Wear upgrades, as the server holds it; shown once the section has come, off while a press is out */
  const co = companyPlanOf(ctx.character), wear = sec.querySelector('.hw-after-wear:not(.hw-after-keep)'), keep = sec.querySelector('.hw-after-keep');
  prop(wear, 'hidden', !co);
  patchLine(wear, 'after-wear', co ? co.wearOn : null, v.off);
  /* Keep going: on a road ground's page once the server has said it (a server before 1186 sends no keep_going: no switch to press) */
  prop(keep, 'hidden', !v.road || !co || co.keepOn === null);
  patchLine(keep, 'after-keep', co ? co.keepOn : null, v.off);
  const gold = sec.querySelector('.hw-after-gold'), has = gold && goldFloorOf(ctx.character), box = gold && gold.querySelector('input');
  if (!gold) return;
  prop(gold, 'hidden', has === null);
  prop(box, 'disabled', !!v.off);
  if (has !== null && (v.off || ctx.doc.activeElement !== box)) prop(box, 'value', whole(has));   // the number being typed is left alone
}

/** The controls' presses: the choice the data lists, sent as it is; the party's two lines, sent for its leader; Wear upgrades and Keep going, ONE line each for the company. `send(fn)`
    runs it as the window's one intent. */
export function actAfter(ctx, action, ev, el, send) {
  if (action === 'after-wear' || action === 'after-keep') {
    if (ev.type === 'click') send(() => setCompanyLine(ctx.account, ctx.character, action === 'after-keep' ? 'keep_going' : 'wear_upgrades', el.getAttribute('data-value')));
    return true;
  }
  if (action === 'after-gold') {
    if (ev.type !== 'change') return true;
    const now = goldFloorOf(ctx.character), typed = goldFloorFrom(el.value), n = typed === null ? now : typed;
    el.value = n === null ? '' : whole(n);   // past the most it takes, the most
    if (n !== null && n !== now) send(() => setCompanyLine(ctx.account, ctx.character, 'gold_reserve', String(n)));
    return true;
  }
  const line = PARTY_LINES.find((l) => l.act === action);
  if (line) {
    const lead = ownLeadOf(ctx.account, ctx.character), home = el.getAttribute('data-value') === 'off', p = partyMembershipOf(ctx.character);
    if (ev.type === 'click' && lead && p && p[line.of] !== home) send(() => line.set(ctx.account, lead, home));
    return true;
  }
  if (action !== 'after') return false;
  if (ev.type !== 'change') return true;
  const p = afterPick(el.value);
  if (p) send(() => setHuntAfter(ctx.account, ctx.character, p.choice, p.skill));
  return true;
}

/** Escape in the Gold Reserve box puts the saved number back, so leaving it (the shell's Escape takes the focus out) saves nothing. */
export function keyAfter(ctx, action, ev, el) {
  if (action === 'after-gold' && ev.key === 'Escape') { const was = goldFloorOf(ctx.character); el.value = was === null ? '' : whole(was); }
  return false;
}
