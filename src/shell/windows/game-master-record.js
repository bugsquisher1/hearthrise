// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-record.js — THE GAME MASTER WINDOW'S RECORD PAGE (2072-gm-record.sql), beside the lock's own rows (game-master-lock.js).
//
// Everything done with these tools, newest first, and every refused try by anyone else: a row can't be changed or removed, by this page or any other.
// Beside it: how much of each power was used today, the authenticators, and Shut Off All Tools.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import { attr, cls, element, markup, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { localWhen, whole } from '../../render/format.js';
import { hasText, t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gmRecord } from '../../session/gm-intents.js';
import { ACCESS } from './game-master-lock.js';
import { switchName } from './game-master-switches.js';
import { asker, gmRefusal, pageState } from './game-master-parts.js';

const stateOf = pageState(() => ({ list: null, more: false, all: false, today: [], strangers: 0, sessions: 0, at: 0 }));
/** A verb of the journal in words; one this page has no word for reads as it is written. Pure. */
export const verbWords = (v) => (hasText('gmtools.rc_v_' + v) ? t('gmtools.rc_v_' + v) : String(v).replace(/_/g, ' '));

/** A row's reason; a switch's begins with the server's own key, said here by its name. Pure. */
export const reasonOf = (r) => { const m = /^switch_/.test(r.verb) && /^([a-z_]+): (.*)$/.exec(r.reason || ''); return m ? switchName(m[1]) + ': ' + m[2] : r.reason || ''; };
const SKELETON = () => '<div class="gr"><div class="gr-list"><h3 class="ik-sec">' + esc(t('gmtools.tab_record')) + '</h3><div class="gt gr-table"><div class="gt-head"><span>'
  + ['gmtools.when', 'gmtools.action', 'gmtools.player', 'gmtools.reason'].map((k) => esc(t(k))).join('</span><span>') + '</span></div><ul class="gt-rows gr-rows"></ul></div><p class="hh-empty gr-none"></p>'
  + '<div class="gm-row">' + IK.btn(t('gmtools.older'), { act: 'gr-more', cls: 'gr-more' }) + IK.btn(t('gmtools.refresh'), { act: 'gr-read' }) + IK.btn(t('gmtools.rc_all'), { act: 'gr-all' }) + '</div>'
  + '<p class="gl-note">' + esc(t('gmtools.rc_kept')) + '</p><p class="gr-said" role="status" aria-live="polite"></p></div>'
  + '<div class="gr-side"><h3 class="ik-sec">' + esc(t('gmtools.tab_access')) + '</h3><div class="gr-access"></div><h3 class="ik-sec">' + esc(t('gmtools.rc_today')) + '</h3><div class="gr-today"></div><div class="gm-access"></div></div></div>';

export function patchRecord(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q), now = Date.now();
  if (!root.firstChild) root.innerHTML = SKELETON();
  ACCESS.patch($('.gm-access'), ctx);
  if (!st.list && !st.pending && !st.said) { run(root, ctx, (s) => read(ctx, s)); return; }
  rows($('.gr-rows'), st.list || [], {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, '<li class="gt-row' + (r.by ? ' is-stranger' : '') + '"><span>' + esc(localWhen(Date.parse(r.at), now)) + '</span><span>' + esc(verbWords(r.verb)) + '</span><span></span><span></span></li>'),
    patch: (li, r) => {
      text(li.children[2], r.on || '');
      /* a stranger's name and a reason are typed by people: set as text, never as markup */
      text(li.children[3], [r.by ? t('gmtools.rc_by', { name: r.by }) : reasonOf(r), r.ok ? '' : gmRefusal({ ok: false, error: r.error }, ctx.character)].filter(Boolean).join(' · '));
      cls(li, 'is-refused', !r.ok);
    },
  });
  text($('.gr-none'), st.list ? t('gmtools.rc_none') : t('gmtools.reading')); cls($('.gr-none'), 'is-on', !st.list || !st.list.length);
  attr($('.gr-more'), 'hidden', st.more ? null : ''); attr($('[data-hs-act="gr-all"]'), 'aria-pressed', String(st.all));
  markup($('.gr-access'), IK.row(t('gmtools.rc_strangers'), t('gmtools.rc_week', { n: whole(st.strangers) }), st.strangers ? { tone: 'loss' } : {}) + IK.row(t('gmtools.rc_sessions'), whole(st.sessions)));
  markup($('.gr-today'), st.today.map((p) => IK.row(hasText('gmtools.rc_p_' + p.power) ? t('gmtools.rc_p_' + p.power) : p.power, p.used + '/' + p.max)).join(''));
  for (const a of ['gr-more', 'gr-read', 'gr-all']) prop($('[data-hs-act="' + a + '"]'), 'disabled', st.pending);
  text($('.gr-said'), st.said);
}
const run = asker(stateOf, patchRecord);

async function read(ctx, st, older) {
  const last = older && st.list && st.list.length ? st.list[st.list.length - 1].id : null, r = await gmRecord(ctx.account, last, st.all);
  if (!r.ok) { st.said = gmRefusal(r, ctx.character); return; }
  st.list = last ? st.list.concat(r.rows || []) : r.rows || []; st.more = r.more === true;
  if (!last) Object.assign(st, { today: r.today || [], strangers: r.strangers || 0, sessions: r.signed_in || 0 });
}
function actRecord(ctx, root, action, ev) {
  if (ev.type !== 'click') return false;
  const go = { 'gr-read': (s) => read(ctx, s), 'gr-more': (s) => read(ctx, s, true), 'gr-all': (s) => { s.all = !s.all; return read(ctx, s); } }[action];
  if (go) run(root, ctx, go);
  return false;
}
/* opened again, it reads again */
export const RECORD = Object.freeze({ id: 'record', label: 'gmtools.tab_record', acts: Object.freeze(['gr-']), patch: patchRecord, act: actRecord, opened: (ctx) => { stateOf(ctx).list = null; stateOf(ctx).said = ''; } });
