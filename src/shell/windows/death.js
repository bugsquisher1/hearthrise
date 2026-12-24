// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/death.js — THE DEATH POPUP (Tyler 2026-10-19).
//
// A centred modal (the `death` row) that death-popup.js opens when the
// character dies. ONE HEADLINE, ONE NEXT STEP (docs/DESIGN_STANDARDS.md §3): what killed the hero and where, where it is now, what dying
// cost (a Level too, Tyler 2026-11-09) and what a Blessing kept; the rest waits under Details.
//   Rejoin party   (its party takes it back: ../fallen.js) walks the hero back in; it asks first what Enter asks
//   Change ground  (the ground was over its Level: death-popup.js deathWayWords) closes it and opens Hunts
//   Details: its last seconds (when the hunt was watched), the tip, and
//   Blessings      (while the hero lacks one; "Bless again" once this death used them up) closes it and opens the Shop on its Services tab
//   Hunt summary   closes it and opens the hunt summary (windows/hunt-summary.js)
//   OK             closes it
// Under ?ui=iron the same window is the light death card (death-iron.js).
// Closing it any way records the dismissal (death-popup.js followDeaths). Every
// line is the server's death row; built once, patched in place.
// ════════════════════════════════════════════════════════════════════════
import { text, cls, prop } from '../../render/paint.js';
import { deathPopupOf, deathWords, deathWayWords, blessingsMissing } from '../death-popup.js';
import { nameOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { deathLogOf } from '../../session/character-sections.js';
import { wayBackOf, rejoinAsk, rejoinAndSay } from '../fallen.js';
import { asksFirst, askUpOf, dropAsk, holdAsks } from '../armed-ask.js';
import { runIntent } from '../intent-words.js';
import { uiIron } from '../../render/ui-skin.js';
import { deathCardHtml, patchDeathCard, actDeathCard, deathCardTitle } from './death-iron.js';
import { t } from '../../render/player-text.js';

const LINES = Object.freeze(['town', 'lost', 'level', 'saved', 'what', 'why']);
const line = (k) => '<p class="hdeath-line hdeath-' + k + '"></p>';

/* what the popup of one hero asks and answers: Rejoin party's line */
const SAID = new WeakMap();
const saidOf = (cs) => { let s = SAID.get(cs); if (!s) { s = holdAsks('death', { msg: '', msgAt: null, asked: null, pending: false }); SAID.set(cs, s); } return s; };
/* the party that takes this death's hero back, or null (a death opened by its key may be an old one: the way back is the newest's) */
const wayOf = (ctx) => { const w = ctx.account ? wayBackOf(ctx.account, ctx.character) : null; return w && !w.full ? w : null; };

/** The skeleton (built once): the headline, where the hero is now, what dying cost set apart in a sunk well, the rest under Details; the
    next step is the foot's one gold press. */
export function renderDeath(ctx) {
  if (ctx && uiIron(ctx.doc)) return deathCardHtml();
  return '<div class="hdeath">'
    + '<p class="hs-note hdeath-none">' + t('panes.no_death_to_show') + '</p>'
    + '<section class="hdeath-card"><h3 class="hdeath-title"></h3>'
    + line('town')
    + '<div class="hdeath-cost">' + line('lost') + line('level') + line('saved') + '</div>'
    + '<details class="hdeath-more"><summary class="hh-tool is-link">' + t('death.more') + '</summary>' + line('what') + line('why')
    + '<div class="hdeath-also">'
    /* the way to the Blessings a death used up (the Shop's Services tab), while the hero lacks one */
    + '<button type="button" class="hh-tool" data-hs-act="death-bless" hidden></button>'
    + '<button type="button" class="hh-tool is-link" data-hs-act="death-summary">' + t('away.card_summary') + '</button></div></details>'
    + '<p class="hh-intent-msg hdeath-say" role="status"></p>'
    + '<div class="hsum-actions hdeath-actions">'
    + '<button type="button" class="hh-tool is-primary" data-hs-act="death-way" hidden></button>'
    + '<button type="button" class="hh-tool" data-hs-act="death-ok">' + t('panes.ok') + '</button></div>'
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
  if (body.querySelector('.dc')) { patchDeathCard(body, ctx); return; }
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
  /* ONE GOLD PRESS, THE NEXT STEP: the Blessings while the hero lacks one (the death just cost what one would have cut), else OK */
  const bless = root.querySelector('[data-hs-act="death-bless"]'), lacks = blessingsMissing(ctx.character) === true;
  text(bless, w.bless);
  prop(bless, 'hidden', blessingsMissing(ctx.character) !== true);
  const way = root.querySelector('[data-hs-act="death-way"]'), sc = saidOf(ctx.character), back = wayOf(ctx);
  const on = back ? t(askUpOf(sc, 'back:') ? 'controls.enter_anyway' : 'death.rejoin') : deathWayWords(ctx.character, d);
  text(way, on);
  prop(way, 'hidden', !on);
  prop(way, 'disabled', sc.pending);
  cls(root.querySelector('[data-hs-act="death-ok"]'), 'is-primary', !on);   // one gold press: OK's when there is no next step
  text(root.querySelector('.hdeath-say'), sc.msg);
};

/* REJOIN PARTY: what Enter asks first, then the press; back in, the popup closes and one line says so, a refusal stands here */
async function rejoin(ctx, body) {
  const cs = ctx.character, sc = saidOf(cs), repaint = () => renderDeath.patch(body, ctx);
  if (sc.pending) return;
  const ask = rejoinAsk(ctx.account, cs, wayOf(ctx));
  if (asksFirst(sc, ask && { key: 'back:' + ask.key, words: ask.words })) { repaint(); return; }
  const r = await runIntent(sc, repaint, () => rejoinAndSay(ctx, cs), t('death.going_back', { name: nameOf(cs) || t('away.your_hero') }), () => '', cs);
  if (r.ok) ctx.wm.close('death');
}

renderDeath.act = function actDeath(ctx, body, action, ev) {
  if (body.querySelector('.dc')) return actDeathCard(ctx, body, action, ev);
  if (ev.type !== 'click' || (action !== 'death-ok' && action !== 'death-summary' && action !== 'death-bless' && action !== 'death-way')) return false;
  if (action === 'death-way' && wayOf(ctx)) { rejoin(ctx, body); return true; }
  dropAsk(saidOf(ctx.character));
  ctx.wm.close('death');
  if (action === 'death-summary') ctx.show('hunt-summary');
  if (action === 'death-way') ctx.show('hunts');
  if (action === 'death-bless') ctx.wm.openTab('shop', 'services');
  return true;
};

/* the band of the light card is its headline; the switch off keeps the row's own title */
renderDeath.title = (ctx) => (uiIron(ctx.doc) ? deathCardTitle(ctx) : null);
