// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-reports.js — THE GAME MASTER WINDOW'S REPORTS PAGE (1326-player-reports.sql): what players reported about each other.
//
// The line the server copied and its context, Open Hero to mute, ban or rename from it, Close with a note. A report this account is part of offers nothing
// (the server refuses it too). The lines are strangers' words: set as text, never as markup. The words: src/data/text/moderation.js.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import '../../data/text/late/moderation.js';
import { attr, cls, element, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gmReportClose, gmReports } from '../../session/gm-intents.js';
import { reasonLabel } from '../../data/report-reasons.js';
import { asker, gmRefusal, pageState } from './game-master-parts.js';
import { lookAt } from './game-master-players.js';

const stateOf = pageState(() => ({ reports: null, open: 0, report: null }));

/* Every element the patch finds by a class carries a class no other element of the page carries (tests/player-report-client.mjs PRC-6). */
const SKELETON = () => '<div class="gq"><div class="gq-list"><h3 class="ik-sec"><span>' + esc(t('moderation.list_title')) + ' <span class="gm-count"></span></span></h3>'
  + '<div class="gm-row">' + IK.btn(t('moderation.list_refresh'), { act: 'gq-read' }) + '<label class="rp-shot"><input type="checkbox" class="gm-all"> ' + esc(t('moderation.list_closed_too')) + '</label></div>'
  + '<ul class="gm-reports"></ul><p class="hh-empty gm-rnone"></p></div>'
  + '<div class="gm-report" hidden><p class="gm-rfacts"></p><p class="gm-rnote"></p><ol class="gm-lines"></ol><p class="gm-rown"></p><div class="gm-row">' + IK.btn(t('moderation.open_hero'), { act: 'gq-hero' }) + '</div>'
  + '<div class="gm-row"><input class="hh-num gm-field gm-close-note" type="text" maxlength="200" aria-label="' + esc(t('moderation.close_note')) + '" placeholder="' + esc(t('moderation.close_note_hint')) + '">'
  + IK.btn(t('moderation.close'), { act: 'gq-close' }) + '</div></div></div><p class="gq-said" role="status" aria-live="polite"></p>';

const LINE = (v) => (v === null || v === undefined ? '' : String(v));
/* A server time as the window reads it: date and minute, UTC. */
const when = (at) => String(at || '').slice(0, 16).replace('T', ' ');
const reportRow = (r) => t(r.status === 'closed' ? 'moderation.row_closed' : 'moderation.row',
  { reason: reasonLabel(r.reason), name: LINE(r.name), by: LINE(r.by), at: when(r.at).replace(' ', ', ') });
function reportFacts(r) {
  const what = r.kind === 'whisper' ? t('moderation.what_whisper') : r.kind === 'chat' ? t('moderation.what_line', { channel: r.channel || 'chat' }) : t('moderation.what_player');
  const facts = { reason: reasonLabel(r.reason), what, name: LINE(r.name), by: LINE(r.by), at: when(r.at) };
  return r.was && r.was !== r.name ? t('moderation.facts_was', { ...facts, was: r.was }) : t('moderation.facts', facts);
}

export function patchReports(root, ctx) {
  const st = stateOf(ctx);
  if (!root.firstChild) root.innerHTML = SKELETON();
  if (!st.reports && !st.pending && !st.said) { run(root, ctx, (s) => read(ctx, s, false)); return; }
  text(root.querySelector('.gm-count'), st.reports ? t('moderation.list_open', { count: st.open }) : '');
  rows(root.querySelector('.gm-reports'), st.reports || [], {
    key: (r) => String(r.id),
    build: (r) => element(ctx.doc, '<li><button type="button" class="hh-tool gq-row" data-hs-act="gq-pick" data-id="' + esc(r.id) + '"></button></li>'),
    patch: (li, r) => { text(li.querySelector('button'), reportRow(r)); attr(li.querySelector('button'), 'aria-pressed', st.report && st.report.id === r.id ? 'true' : 'false'); },
  });
  cls(root.querySelector('.gm-rnone'), 'is-on', !st.reports || !st.reports.length);
  text(root.querySelector('.gm-rnone'), t(st.reports ? 'moderation.list_none' : 'gmtools.reading'));
  prop(root.querySelector('[data-hs-act="gq-read"]'), 'disabled', st.pending);
  text(root.querySelector('.gq-said'), st.said);
  const r = st.report;
  attr(root.querySelector('.gm-report'), 'hidden', r ? null : '');
  if (!r) return;
  text(root.querySelector('.gm-rfacts'), reportFacts(r));
  text(root.querySelector('.gm-rnote'), r.note ? t('moderation.their_note', { note: r.note }) : r.status === 'closed' ? t('moderation.closed_note', { note: LINE(r.close_note) }) : t('moderation.no_note'));
  rows(root.querySelector('.gm-lines'), r.lines || [], {
    key: (l, i) => i,
    build: () => element(ctx.doc, '<li></li>'),
    patch: (li, l) => { text(li, when(l.at).slice(11) + ' ' + LINE(l.name) + ': ' + LINE(l.body)); cls(li, 'is-reported', l.reported === true); cls(li, 'is-subject', l.subject === true); },
  });
  text(root.querySelector('.gm-rown'), r.own ? t('moderation.own') : '');
  for (const a of ['gq-hero', 'gq-close']) prop(root.querySelector('[data-hs-act="' + a + '"]'), 'disabled', st.pending || r.own || r.status === 'closed');
}
const run = asker(stateOf, patchReports);

/* The list again, and the picked report as the server has it now. */
async function read(ctx, st, all) {
  const r = await gmReports(ctx.account, !all);
  if (!r.ok) { st.said = gmRefusal(r, ctx.character); return; }
  st.reports = r.reports || []; st.open = Number.isInteger(r.open) ? r.open : 0;
  st.report = st.report ? st.reports.find((x) => x.id === st.report.id) || null : null;
}

/** One press. `go(page)` turns the window to another page and answers its element. */
function actReports(ctx, root, action, ev, btn, go) {
  const st = stateOf(ctx), all = () => root.querySelector('.gm-all').checked;
  if (ev.type !== 'click') return false;
  if (action === 'gq-pick') { st.report = (st.reports || []).find((x) => String(x.id) === btn.getAttribute('data-id')) || null; patchReports(root, ctx); return false; }
  if (action === 'gq-read') run(root, ctx, (s) => read(ctx, s, all()));
  const r = st.report;
  /* The hero a report names, on the Players page with its reason written for the journal: mute, ban and rename are there. */
  if (action === 'gq-hero' && r && !r.own) lookAt(go('players'), ctx, r.target, r.slot, t('moderation.why', { id: r.id, reason: reasonLabel(r.reason) }));
  if (action === 'gq-close' && r) run(root, ctx, async (s) => {
    const box = root.querySelector('.gm-close-note'), res = await gmReportClose(ctx.account, r.id, box.value);
    if (!res.ok) { s.said = gmRefusal(res, ctx.character); return; }
    box.value = '';
    await read(ctx, s, all());
    if (!s.said) s.said = t('moderation.closed');
  });
  return false;
}
export const REPORTS = Object.freeze({ id: 'reports', label: 'gmtools.tab_reports', acts: Object.freeze(['gq-']), patch: patchReports, act: actReports, opened: (ctx) => { stateOf(ctx).reports = null; stateOf(ctx).said = ''; } });
