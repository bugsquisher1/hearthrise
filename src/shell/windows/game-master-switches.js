// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-switches.js — THE GAME MASTER WINDOW'S SWITCHES PAGE (2074-gm-switches.sql): a feature off for everyone, and on again.
//
// The list is the server's own, never a name typed here; nothing of money, of a hunt under way or of the server's own running is on it. Off is quick, so a
// broken feature can be stopped at once; on asks for a new two-step code. Each press asks once more, naming the feature.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import { attr, cls, element, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { localWhen } from '../../render/format.js';
import { hasText, t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gmSwitch, gmSwitches } from '../../session/gm-intents.js';
import { asker, gmRefusal, pageState } from './game-master-parts.js';

const stateOf = pageState(() => ({ list: null, ask: null }), { ask: null });
export const switchName = (key) => (hasText('gmtools.sw_k_' + key) ? t('gmtools.sw_k_' + key) : String(key).replace(/_/g, ' '));

const SKELETON = () => '<div class="gs"><h3 class="ik-sec">' + esc(t('gmtools.sw_title')) + '</h3><ul class="gs-list"></ul><p class="hh-empty gs-none"></p>'
  + '<input class="hh-num gm-field gs-why" type="text" maxlength="200" aria-label="' + esc(t('gmtools.reason')) + '" placeholder="' + esc(t('gmtools.reason')) + '">'
  + '<div class="gs-ask" hidden><p class="gs-ask-words"></p><div class="gm-row">' + IK.btn('', { primary: true, act: 'gs-yes' }) + IK.btn(t('gmtools.cancel'), { act: 'gs-no' }) + '</div></div>'
  + '<p class="gs-said" role="status" aria-live="polite"></p></div>';

export function patchSwitches(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (!root.firstChild) root.innerHTML = SKELETON();
  if (!st.list && !st.pending && !st.said) { run(root, ctx, (s) => read(ctx, s)); return; }
  rows($('.gs-list'), st.list || [], {
    key: (s) => s.key,
    build: (s) => element(ctx.doc, '<li class="gs-row"><b>' + esc(switchName(s.key)) + '</b><small></small><span></span>' + IK.btn('', { act: 'gs-flip', attrs: { 'data-key': s.key } }) + '</li>'),
    patch: (li, s) => {
      const [, since, state, b] = li.children;
      text(since, s.since ? t('gmtools.sw_since', { time: localWhen(Date.parse(s.since), Date.now()) }) : '');
      text(state, t(!s.ready && !s.on ? 'gmtools.sw_unbuilt' : s.on ? 'gmtools.on' : 'gmtools.off')); cls(state, 'is-on', s.on); cls(state, 'is-none', !s.ready && !s.on);
      text(b, t(s.on ? 'gmtools.sw_off' : 'gmtools.sw_on')); attr(b, 'hidden', s.ready || s.on ? null : ''); prop(b, 'disabled', st.pending);
    },
  });
  text($('.gs-none'), st.list ? '' : t('gmtools.reading')); cls($('.gs-none'), 'is-on', !st.list);
  attr($('.gs-ask'), 'hidden', st.ask ? null : '');
  if (st.ask) { text($('.gs-ask-words'), st.ask.words); text($('[data-hs-act="gs-yes"]'), st.ask.yes); prop($('[data-hs-act="gs-yes"]'), 'disabled', st.pending); }
  text($('.gs-said'), st.said);
}
const run = asker(stateOf, patchSwitches);
async function read(ctx, st) { const r = await gmSwitches(ctx.account); if (r.ok) st.list = r.switches || []; else st.said = gmRefusal(r, ctx.character); }

function actSwitches(ctx, root, action, ev, btn) {
  const st = stateOf(ctx);
  if (ev.type !== 'click') return false;
  if (action === 'gs-flip') {
    const s = (st.list || []).find((x) => x.key === btn.getAttribute('data-key'));
    if (s) { const name = switchName(s.key); st.ask = { key: s.key, on: !s.on, words: t(s.on ? 'gmtools.sw_off_ask' : 'gmtools.sw_on_ask', { name }), yes: t(s.on ? 'gmtools.sw_off' : 'gmtools.sw_on') }; st.said = ''; patchSwitches(root, ctx); }
  }
  if (action === 'gs-no') { st.ask = null; patchSwitches(root, ctx); }
  if (action === 'gs-yes' && st.ask) run(root, ctx, async (s) => {
    const a = s.ask, why = root.querySelector('.gs-why'), r = await gmSwitch(ctx.account, a.key, a.on, why.value.trim());
    if (!r.ok) { s.said = gmRefusal(r, ctx.character); return; }
    s.ask = null; why.value = '';
    await read(ctx, s);
    if (!s.said) s.said = t(a.on ? 'gmtools.sw_on_done' : 'gmtools.sw_off_done', { name: switchName(a.key) });
  });
  return false;
}
export const SWITCHES = Object.freeze({ id: 'switches', label: 'gmtools.tab_switches', acts: Object.freeze(['gs-']), patch: patchSwitches, act: actSwitches, opened: (ctx) => { stateOf(ctx).list = null; stateOf(ctx).said = ''; } });
