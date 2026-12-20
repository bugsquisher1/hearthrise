// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/death.js — THE DEATH POPUP (Tyler 2026-10-19).
//
// A centred modal (the `death` row) that death-popup.js opens when the
// character dies: where, what killed the hero, what happened in its last
// seconds (when the hunt was watched), the XP dying cost, the Level it took (a
// death can take one, Tyler 2026-11-09) and what a Blessing kept, back in town.
//   Blessings      (while the hero lacks one; "Bless again" once this death used them up) closes it and opens the Shop on its Services tab
//   Rejoin party / Change ground  (when the server's facts offer one: death-popup.js deathWayWords) closes it and opens Hunts
//   Hunt summary   closes it and opens the hunt summary (windows/hunt-summary.js)
//   OK             closes it
// Closing it any way records the dismissal (death-popup.js followDeaths). Every
// line is the server's death row; built once, patched in place.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop } from '../../render/paint.js';
import { deathPopupOf, deathWords, deathWayWords, blessingsMissing } from '../death-popup.js';
import { huntOf } from '../../session/hunt-sections.js';
import { deathLogOf } from '../../session/character-sections.js';
import { t } from '../../render/player-text.js';
import { moreHtml, showMore } from '../more.js';

const LINES = Object.freeze(['killed', 'what', 'why', 'lost', 'level', 'saved', 'town']);
const line = (k) => '<p class="hdeath-line hdeath-' + k + '"></p>';

/** The skeleton (built once): who fell where and to what, then what dying cost (and what a Blessing kept) set
    apart in a sunk well, what to do about it, back in town; the blow-by-blow of the last seconds folded behind Details
    (DESIGN_STANDARDS §3 "One headline, one next step": a player in a hurry reads the cost and the way on); the answers in the foot. */
export function renderDeath() {
  return '<div class="hdeath">'
    + '<p class="hs-note hdeath-none">' + t('panes.no_death_to_show') + '</p>'
    + '<section class="hdeath-card"><h3 class="hdeath-title"></h3>'
    + line('killed')
    + '<div class="hdeath-cost">' + line('lost') + line('level') + line('saved') + '</div>'
    + line('why') + line('town')
    + moreHtml(line('what'), 'hdeath-more')
    + '<div class="hsum-actions hdeath-actions">'
    /* the way to the Blessings a death used up (the Shop's Services tab), while the hero lacks one */
    + '<button type="button" class="hh-tool" data-hs-act="death-bless" hidden></button>'
    + '<button type="button" class="hh-tool" data-hs-act="death-way" hidden></button>'
    + '<button type="button" class="hh-tool is-link" data-hs-act="death-summary">' + t('panes.hunt_summary') + '</button>'
    + '<button type="button" class="hh-tool is-primary" data-hs-act="death-ok">' + t('panes.ok') + '</button></div>'
    + '</section></div>';
}

/* The death on screen: the one the popup is for, else (opened by its key) the newest on record. */
function shownOf(cs) {
  const d = deathPopupOf(cs);
  if (d) return d;
  const log = deathLogOf(cs);
  const h = huntOf(cs);
  return log && log[0] ? { session: log[0].session || (h ? h.sessionId : ''), row: log[0] } : null;
}

renderDeath.patch = function patchDeath(body, ctx) {
  const root = body.querySelector('.hdeath');
  const d = shownOf(ctx.character);
  cls(root, 'is-empty', !d);
  if (!d) return;
  const w = deathWords(ctx.character, d);
  text(root.querySelector('.hdeath-title'), w.title);
  for (const k of LINES) {
    const p = root.querySelector('.hdeath-' + k);
    text(p, w[k]);
    cls(p, 'is-on', !!w[k]);
  }
  showMore(root.querySelector('.hdeath-more'), !!w.what);
  /* ONE GOLD PRESS, THE NEXT STEP: the Blessings while the hero lacks one (the death just cost what one would have cut), else OK */
  const bless = root.querySelector('[data-hs-act="death-bless"]'), lacks = blessingsMissing(ctx.character) === true;
  text(bless, w.bless);
  prop(bless, 'hidden', !lacks);
  cls(bless, 'is-primary', lacks);
  cls(root.querySelector('[data-hs-act="death-ok"]'), 'is-primary', !lacks);
  const way = root.querySelector('[data-hs-act="death-way"]'), on = deathWayWords(ctx.character, d);
  text(way, on);
  prop(way, 'hidden', !on);
};

renderDeath.act = function actDeath(ctx, body, action, ev) {
  if (ev.type !== 'click' || (action !== 'death-ok' && action !== 'death-summary' && action !== 'death-bless' && action !== 'death-way')) return false;
  ctx.wm.close('death');
  if (action === 'death-summary') ctx.show('hunt-summary');
  if (action === 'death-way') ctx.show('hunts');
  if (action === 'death-bless') ctx.wm.openTab('shop', 'services');
  return true;
};
