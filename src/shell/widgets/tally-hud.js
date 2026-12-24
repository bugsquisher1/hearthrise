// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/tally-hud.js — THE HUD'S TALLY: "GRAY WOLVES 112/200", AT A GLANCE.
//
// One short line per held kill task, the SERVER's count from the `tally` section
// (src/session/tally-sections.js; the settle counts, never the browser), a notched
// stick under it, "Done" once the server says so, and while hunting where a task
// counts when it isn't this ground (the panel 2026-11-01: 11 h at 0/120). In town with nothing held it
// says what her tasks pay and is the press that opens her board; while hunting with nothing held it shows nothing. A press
// opens her window. A widget the player can hide (Settings, HUD layout), drag by its
// title and fold to it (src/shell/widget-move.js, Tyler 2026-10-25). Built once,
// patched in place.
// ════════════════════════════════════════════════════════════════════════
import { tallyOf, tallyLine, waitWords, countsIn } from '../../session/tally-sections.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { huntName } from '../../session/party-sections.js';
import { rows, text, cls, attr, prop, style, element } from '../../render/paint.js';
import { foldButtonHtml } from '../widget-move.js';
import { t } from '../../render/player-text.js';
import { ironHud, drawnHud } from './iron-door.js';

/** The one held task the hunt bar already says (hunt-topbar.js taskLine): one task, on the ground being hunted, still counting. Pure. */
export function tallyInBar(held, h) {
  return !!h && !h.ended && held.length === 1 && countsIn(held[0], h.huntId) && !held[0].done;
}

/** The skeleton (built once). Its title opens her window on a press and drags the widget on a drag. */
export function renderTallyHud(ctx) {
  const hud = ctx && ironHud(ctx.doc);
  if (hud) return hud.ironTasksHtml();   // ?ui=iron: the Tasks list in its place, opened by its icon at the top
  return '<section class="hs-tally" aria-label="' + t('hud.tally_aria') + '"><div class="hs-tally-head">'
    + '<button type="button" class="hs-tally-open" data-hs-act="tally-open" data-hs-wdrag title="' + t('hud.tally_open') + '">'
    + '<b>' + t('hud.tally') + '</b><span class="hs-tally-sum"></span><span class="hs-tally-none" hidden><span>' + t('hud.tally_none') + '</span><b class="hs-tally-go">' + t('hud.tally_none_open') + '</b></span></button>' + foldButtonHtml(t('hud.tally')) + '</div><ul class="hs-tally-list"></ul></section>';
}

renderTallyHud.patch = function patchTallyHud(el, ctx) {
  if (el.querySelector('.hk-tasks')) { drawnHud().patchIronTasks(el, ctx); return; }
  const tl = tallyOf(ctx.character);
  const h = huntOf(ctx.character);
  const hunting = !!h && !h.ended;
  const held = tl ? tl.held : [];
  /* Quiet = the WHOLE widget box goes (el is the shell's widget box): an empty box still held its min size at
     its anchor, covered the analyzer and pushed the camera off the hero (v0.2.37 run 40020854780, HS-13 / WC-3). */
  /* Nothing held and Tamsin never met (no armor weight asked, nothing paid): quiet too, so a new hero's first screen
     and first return hold one instruction, the coach's, which brings her in with her own card (board 2026-10-25 #13). */
  const met = !!tl && (!!tl.weight || tl.recent.length > 0);
  /* ...and while the hunt's own bar carries the one task held, on this ground and counting (hunt-topbar.js taskLine): one line, never two */
  const inBar = tallyInBar(held, h);
  cls(el, 'is-quiet', !tl || inBar || (!held.length && (hunting || !met)));
  prop(el.querySelector('.hs-tally-none'), 'hidden', !tl || held.length > 0);
  /* Folded (it starts so below --hud-fold-below), the title keeps the first open task's server count: "Tally 17/25". */
  const lead = held.find((x) => !x.done);
  text(el.querySelector('.hs-tally-sum'), lead ? lead.kills + '/' + lead.target : held.length ? t('hunts.tally_done') : '');
  rows(el.querySelector('.hs-tally-list'), held, {
    key: (x) => x.task,
    build: () => element(ctx.doc, '<li class="hs-tally-row"><span></span><span class="ht-stick" aria-hidden="true"><i></i></span><small class="hs-tally-wait"></small></li>'),
    patch: (li, x) => {
      const elsewhere = hunting && !x.done && !countsIn(x, h.huntId);
      text(li.querySelector('span'), tallyLine(x) + (x.done ? ' ' + t('hud.tally_done_row') : elsewhere ? ' ' + t('hud.tally_not_here_row') : ''));
      attr(li, 'title', elsewhere ? t('hud.tally_counts_in', { ground: huntName(x.hunt) }) : null);
      /* A done task says how it gets paid (lane/b-first-hour: "200/200 · Done" never said to come home): back in town,
         or why it waits (the tally window's own words, tally-sections.js waitWords). */
      text(li.querySelector('.hs-tally-wait'), x.done ? waitWords(tl, x, hunting, serverNowOf(ctx.character) ?? Date.now()).replace(/^Done\. /, '') : '');
      style(li.querySelector('.ht-stick i'), 'width', Math.round(Math.min(1, x.kills / x.target) * 100) + '%');
      cls(li, 'is-done', x.done);
    },
  });
};

renderTallyHud.act = function actTallyHud(ctx, el, action, ev, btn) {
  if (el.querySelector('.hk-tasks')) return drawnHud().actIronTasks(ctx, el, action, ev, btn);
  if (ev.type !== 'click' || action !== 'tally-open' || !ctx.wm) return;
  if (ctx.wm.isOpen('tally')) ctx.refresh('tally'); else ctx.wm.open('tally');
};
