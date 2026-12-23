// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/talent-ask.js — THE FIRST TALENT POINT'S POPUP (the `talent-ask` modal row; src/shell/talent-ask.js opens it once).
//
// One line, two presses of one size, Later. "Auto-pick recommended route" is ONE intent (hr_talent_auto_set 'party'); "Plan a route" sends nothing and
// opens the Talents tab on the plan. Both open the tab with its guide. A refusal stays here in its words.
// ════════════════════════════════════════════════════════════════════════
import { talentsOf } from '../../session/talent-sections.js';
import { setTalentAuto } from '../../session/talent-intents.js';
import { talentAsk } from '../talent-ask.js';
import { runIntent } from '../intent-words.js';
import { text, prop } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/talents.js';
import { uiIron } from '../../render/ui-skin.js';

const SCRATCH = new WeakMap();
const scratchOf = (cs) => { let s = SCRATCH.get(cs); if (!s) SCRATCH.set(cs, (s = { pending: false, msg: '' })); return s; };

export function renderTalentAsk() {
  const way = (k) => '<button type="button" class="hw-tl-way" data-hs-act="ta-' + k + '"><b></b><small></small></button>';
  return '<div class="hta"><p class="hta-lead"></p><div class="hw-tl-ways">' + way('route') + way('party') + '</div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p>'
    + '<div class="hsum-actions hdeath-actions"><small class="hta-later"></small><button type="button" class="hh-tool" data-hs-act="ta-later"></button></div></div>';
}

renderTalentAsk.patch = function patchTalentAsk(body, ctx) {
  const sc = scratchOf(ctx.character), tl = talentsOf(ctx.character, null, 'party');
  text(body.querySelector('.hta-lead'), t('talents.ask_lead', { count: Math.max(1, tl ? tl.left : 1) }));
  for (const k of ['party', 'route']) {
    const b = body.querySelector('[data-hs-act="ta-' + k + '"]');
    text(b.querySelector('b'), t('talents.way_' + k));
    text(b.querySelector('small'), t('talents.way_' + k + '_says'));
    prop(b, 'disabled', sc.pending);
  }
  text(body.querySelector('.hta-later'), t(uiIron(ctx.doc) ? 'talents.ir_ask_later' : 'talents.ask_later'));
  text(body.querySelector('[data-hs-act="ta-later"]'), t('talents.later'));
  text(body.querySelector('.hh-intent-msg'), sc.msg);
};

renderTalentAsk.act = function actTalentAsk(ctx, body, action, ev) {
  if (ev.type !== 'click') return false;
  const cs = ctx.character, sc = scratchOf(cs), ask = talentAsk(cs);
  const go = (way) => { ask.guide = { way, at: 0 }; ctx.wm.close('talent-ask');
    /* the new interface keeps Talents in its own window (character/index.js IRON_TABS) */
    if (uiIron(ctx.doc)) ctx.wm.open('talents'); else ctx.wm.openTab('character', 'talents'); };
  if (action === 'ta-later') { ctx.wm.close('talent-ask'); return true; }
  if (sc.pending) return true;
  if (action === 'ta-route') { ask.planning = true; go('route'); return true; }
  if (action !== 'ta-party') return false;
  runIntent(sc, () => { if (ctx.wm.isOpen('talent-ask')) renderTalentAsk.patch(body, ctx); }, async () => {
    const r = await setTalentAuto(ctx.account, cs, 'party');
    if (r.ok) go('party');
    return r;
  }, t('talents.spending'), () => '', cs);
  return true;
};
