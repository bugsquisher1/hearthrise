// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-find.js — THE GAME MASTER WINDOW'S SURPRISES PAGE: Find the Game Master (2075-gm-find.sql).
//
// The hero this page views hides in town for half an hour; the first three players to Inspect it win a title, no gold and no items. The server says so to
// everyone, judges who found it and ends the round. Start Now asks for a new two-step code: it speaks to every player.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import { attr, cls, element, markup, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { lengthWords, localWhen } from '../../render/format.js';
import { say } from '../../data/lang.js';
import { FINDERS_TITLE } from '../../data/titles.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { nameOf } from '../../session/item-sections.js';
import { gmFindEnd, gmFinds, gmFindStart } from '../../session/gm-intents.js';
import { asker, gmRefusal, pageState } from './game-master-parts.js';

const WINNERS = 3, AGAIN_MS = 30000;
const stateOf = pageState(() => ({ rounds: null, today: 0, max: 3, timer: 0 }));

const SKELETON = () => '<div class="gf"><div class="gf-round"><h3 class="gp-name">' + esc(t('gmtools.fi_title')) + '</h3>' + IK.sec(t('gmtools.fi_prize')) + IK.row(t('gmtools.fi_title_row'), say(FINDERS_TITLE)) + IK.row(t('gmtools.fi_goods'), t('gmtools.none'))
  + IK.sec(t('gmtools.fi_rules')) + IK.row(t('gmtools.fi_length'), lengthWords(30 * 60000)) + IK.row(t('gmtools.fi_winners'), t('gmtools.fi_first', { n: WINNERS })) + IK.row(t('gmtools.fi_how'), t('gmtools.fi_inspect'))
  + '<div class="gf-hero"></div>' + IK.btn(t('gmtools.fi_start'), { primary: true, act: 'gf-start', cls: 'gl-full' }) + '<p class="gf-said" role="status" aria-live="polite"></p></div>'
  + '<div class="gf-side"><section class="gf-now" hidden><h3 class="ik-sec">' + esc(t('gmtools.fi_now')) + '</h3><div class="gf-state"></div>' + IK.btn(t('gmtools.fi_end'), { act: 'gf-end', cls: 'gl-full' }) + '</section>'
  + '<h3 class="ik-sec">' + esc(t('gmtools.fi_past')) + '</h3><ul class="gf-past"></ul><p class="hh-empty gf-none"></p></div></div>';

const foundBy = (r) => (r.finders.length ? r.finders.map((f) => f.place + '. ' + f.name).join(', ') : t('gmtools.fi_nobody'));
export function patchFind(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q), now = Date.now();
  if (!root.firstChild) root.innerHTML = SKELETON();
  if (!st.rounds && !st.pending && !st.said) { run(root, ctx, (s) => read(ctx, s)); return; }
  const list = st.rounds || [], on = list.find((r) => r.on) || null;
  markup($('.gf-hero'), IK.sec(t('gmtools.fi_limits')) + IK.row(t('gmtools.fi_hides'), nameOf(ctx.character) || '') + IK.row(t('gmtools.fi_today'), st.today + '/' + st.max));
  attr($('.gf-now'), 'hidden', on ? null : '');
  if (on) markup($('.gf-state'), IK.row(t('gmtools.fi_hides'), on.hero) + IK.row(t('gmtools.fi_left'), lengthWords(Math.max(0, Date.parse(on.ends) - now)))
    + IK.row(t('gmtools.fi_state'), on.away ? gmRefusal({ ok: false, error: on.away }, ctx.character) : t('gmtools.fi_open'), { tone: on.away ? 'loss' : 'gain' })
    + (on.finders.length ? on.finders.map((f) => IK.row(t('gmtools.fi_place', { n: f.place }), f.name)).join('') : IK.row(t('gmtools.fi_found'), t('gmtools.fi_nobody'))));
  const past = list.filter((r) => !r.on);
  rows($('.gf-past'), past, { key: (r) => r.id, build: () => element(ctx.doc, '<li class="ik-row"><span></span><b></b></li>'), patch: (li, r) => { text(li.firstChild, localWhen(Date.parse(r.starts), now)); text(li.lastChild, foundBy(r)); } });
  text($('.gf-none'), st.rounds ? t('gmtools.fi_no_past') : t('gmtools.reading')); cls($('.gf-none'), 'is-on', !past.length);
  prop($('[data-hs-act="gf-start"]'), 'disabled', st.pending || !!on); prop($('[data-hs-act="gf-end"]'), 'disabled', st.pending);
  text($('.gf-said'), st.said);
  /* a round under way is read again while it is watched */
  if (on && !st.timer) st.timer = setTimeout(() => { st.timer = 0; if (root.getClientRects().length && !st.pending) run(root, ctx, (s) => read(ctx, s)); }, AGAIN_MS);
}
const run = asker(stateOf, patchFind);
async function read(ctx, st) {
  const r = await gmFinds(ctx.account);
  if (r.ok) Object.assign(st, { rounds: r.rounds || [], today: r.today || 0, max: r.per_day || 3 }); else st.said = gmRefusal(r, ctx.character);
}
function actFind(ctx, root, action, ev) {
  if (ev.type !== 'click') return false;
  const go = {
    'gf-start': async (s) => { const r = await gmFindStart(ctx.account, ctx.character.slot); if (!r.ok) { s.said = gmRefusal(r, ctx.character); return; } await read(ctx, s); if (!s.said) s.said = t('gmtools.fi_started'); },
    'gf-end': async (s) => { const on = (s.rounds || []).find((r) => r.on); if (!on) return; const r = await gmFindEnd(ctx.account, on.id); if (!r.ok) { s.said = gmRefusal(r, ctx.character); return; } await read(ctx, s); if (!s.said) s.said = t('gmtools.fi_ended'); },
  }[action];
  if (go) run(root, ctx, go);
  return false;
}
export const FIND = Object.freeze({ id: 'surprises', label: 'gmtools.tab_surprises', acts: Object.freeze(['gf-']), patch: patchFind, act: actFind, opened: (ctx) => { stateOf(ctx).rounds = null; stateOf(ctx).said = ''; } });
