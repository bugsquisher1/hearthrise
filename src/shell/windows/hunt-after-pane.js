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
// This module draws and sends; it holds no state.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { afterChoices, afterPick, thenWords } from '../hunt-after.js';
import { setHuntAfter } from '../../session/hunt-after-intents.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { setCompanyLine } from '../../session/carry-on-intents.js';

export function afterHtml() {
  return '<section class="hw-after" aria-label="' + esc(t('away.when_ends')) + '"><h4 class="hw-hd-h">' + esc(t('away.when_ends')) + '</h4>'
    + '<select class="hh-select hw-after-pick" data-hs-act="after" aria-label="' + esc(t('away.when_ends')) + '"></select>'
    + '<p class="hw-after-note"></p>'
    + '<div class="hw-after-wear" hidden><span class="hw-after-wear-name" title="' + esc(t('away.line_wear_tip')) + '">' + esc(t('away.line_wear')) + '</span>'
    + ['on', 'off'].map((v) => '<button type="button" class="hh-seg" data-hs-act="after-wear" data-value="' + v + '" aria-pressed="false">' + esc(t('away.line_' + v)) + '</button>').join('')
    + '</div>'
    + '<div class="hw-after-wear hw-after-keep" hidden><span class="hw-after-wear-name" title="' + esc(t('away.line_keep_tip')) + '">' + esc(t('away.line_keep')) + '</span>'
    + ['on', 'off'].map((v) => '<button type="button" class="hh-seg" data-hs-act="after-keep" data-value="' + v + '" aria-pressed="false">' + esc(t('away.line_' + v)) + '</button>').join('')
    + '</div></section>';
}

/* One company line's On and Off, as the server holds it (`on`: true, false, or null when the server has not said), off while a press is out. */
function patchLine(row, act, on, off) {
  for (const b of row.querySelectorAll('[data-hs-act="' + act + '"]')) {
    const is = on !== null && (on ? 'on' : 'off') === b.getAttribute('data-value');
    cls(b, 'is-on', is);
    attr(b, 'aria-pressed', is ? 'true' : 'false');
    prop(b, 'disabled', !!off);
  }
}

/** `v.off`: a press is in flight. `v.now`: a hunt is running (its plan is fixed). `v.road`: a road ground's page (the Hunts window), where Keep going shows. */
export function patchAfter(det, ctx, v) {
  const sec = det.querySelector('.hw-after');
  if (!sec) return;
  const c = afterChoices(ctx.character);
  /* a server older than the itinerary sends no section: no control, nothing to press */
  prop(sec, 'hidden', !c);
  if (!c) return;
  const pick = sec.querySelector('.hw-after-pick');
  rows(pick, c.options, {
    key: (o) => o.value,
    build: (o) => element(ctx.doc, '<option value="' + esc(o.value) + '"></option>'),
    patch: (el, o) => text(el, o.label),
  });
  if (pick.value !== c.picked) pick.value = c.picked;
  prop(pick, 'disabled', !!v.off || !!v.now);
  text(sec.querySelector('.hw-after-note'), v.now ? [thenWords(ctx.character), t('away.after_hunting')].filter(Boolean).join(' · ') : c.note);   // two labels, one stop between (QA pass 7: they ran together)
  /* the company's Wear upgrades, as the server holds it; shown once the section has come, off while a press is out */
  const co = companyPlanOf(ctx.character), wear = sec.querySelector('.hw-after-wear:not(.hw-after-keep)'), keep = sec.querySelector('.hw-after-keep');
  prop(wear, 'hidden', !co);
  patchLine(wear, 'after-wear', co ? co.wearOn : null, v.off);
  /* Keep going: on a road ground's page once the server has said it (a server before 1186 sends no keep_going: no switch to press) */
  prop(keep, 'hidden', !v.road || !co || co.keepOn === null);
  patchLine(keep, 'after-keep', co ? co.keepOn : null, v.off);
}

/** The controls' presses: the choice the data lists, sent as it is; Wear upgrades and Keep going, ONE line each for the company. `send(fn)`
    runs it as the window's one intent. */
export function actAfter(ctx, action, ev, el, send) {
  if (action === 'after-wear' || action === 'after-keep') {
    if (ev.type === 'click') send(() => setCompanyLine(ctx.account, ctx.character, action === 'after-keep' ? 'keep_going' : 'wear_upgrades', el.getAttribute('data-value')));
    return true;
  }
  if (action !== 'after') return false;
  if (ev.type !== 'change') return true;
  const p = afterPick(el.value);
  if (p) send(() => setHuntAfter(ctx.account, ctx.character, p.choice, p.skill));
  return true;
}
