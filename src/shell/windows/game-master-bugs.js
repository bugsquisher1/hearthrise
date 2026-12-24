// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-bugs.js — THE GAME MASTER WINDOW'S BUG REPORTS PAGE (2181-bug-digest.sql, supabase/functions/bug-digest).
//
// The daily summary of new bug reports: what is wrong, how many times it was reported, which problems were seen before, and each report's own words under it.
// Loaded with the window's body alone (game-master.js), so no player's page holds it, and every call is refused by the server for anyone else.
//
// THE WORDS ON THIS PAGE ARE STRANGERS': a report's and the summary's text are only ever set as text (paint.js text), never as HTML and never as a link.
// The summary is a reading aid: a report it left out is listed under Not Sorted, so nothing it says or misses can hide a report.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmbugs.js';
import { attr, cls, element, prop, rows, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { localWhen } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gmBugDigest, gmBugDigestRun, gmBugDigestSet } from '../../session/gm-intents.js';
import { refusalText } from '../intent-words.js';

const STATES = new WeakMap();
const stateOf = (ctx) => { if (!STATES.has(ctx.account)) STATES.set(ctx.account, { page: null, shown: null, pending: false, begun: false, said: '', timer: 0 }); return STATES.get(ctx.account); };
/* A run answers within a minute or two: the page asks again by itself while one is out. */
const AGAIN_MS = 6000;

const button = (act, label, more = '') => '<button type="button" class="hh-tool' + more + '" data-hs-act="' + act + '">' + esc(t(label)) + '</button>';
const fact = (label, name) => '<div class="ge-row"><dt>' + esc(t(label)) + '</dt><dd class="' + name + '"></dd></div>';
const skeleton = () => '<section class="gm-part"><h3 class="hs-sub">' + esc(t('gmbugs.title')) + '</h3><dl class="gb-facts">'
  + fact('gmbugs.daily', 'gb-daily') + fact('gmbugs.waiting', 'gb-waiting') + fact('gmbugs.today', 'gb-today') + fact('gmbugs.month', 'gb-month') + '</dl>'
  + '<div class="gm-row">' + button('gb-run', 'gmbugs.run', ' is-primary') + button('gb-switch', 'gmbugs.turn_on') + button('gb-refresh', 'gmbugs.refresh') + '</div></section>'
  + '<p class="ge-said gb-said" role="status" aria-live="polite"></p><p class="hh-empty gb-none"></p>'
  + '<section class="gm-part gb-summary" hidden><h3 class="hs-sub gb-when"></h3><p class="gb-text"></p><ul class="gb-groups"></ul>'
  + '<div class="gb-rest" hidden><h4 class="gb-rest-title"></h4><p class="ge-zone">' + esc(t('gmbugs.unsorted_note')) + '</p><ul class="gb-loose"></ul></div></section>'
  + '<section class="gm-part gb-earlier" hidden><h3 class="hs-sub">' + esc(t('gmbugs.earlier')) + '</h3><ul class="gb-days"></ul></section>';

/** Micro-dollars as money: "$0.12", and "<$0.01" for a sum that is there but under a cent. */
export const dollars = (micro) => { const n = Number(micro) || 0; return n > 0 && n < 10000 ? '<$0.01' : '$' + (n / 1000000).toFixed(2); };
const when = (at) => localWhen(Date.parse(at), Date.now());

const WHY = Object.freeze({ no_key: 'no_key', bad_key: 'bad_key', no_credit: 'no_credit', off: 'off', cap_day: 'cap_day', cap_month: 'cap_month', cap_total: 'cap_month', calls_day: 'calls_day',
  timeout: 'no_reply', busy: 'no_reply', down: 'no_reply', no_answer: 'not_started', no_url: 'not_started', no_post: 'not_started', bad_answer: 'unreadable', too_long: 'unreadable', refusal: 'unreadable' });
/** Why a summary was not made, in words; a reason this page does not know reads as a plain failure. */
export const whyNot = (reason) => t('gmbugs.why_' + (Object.hasOwn(WHY, reason) ? WHY[reason] : 'failed'));
/** What a refusal of this page's calls says. */
export function bugsRefusal(r, cs) {
  switch (r.error) {
    case 'off': return t('gmbugs.why_off');
    case 'digest_running': return t('gmbugs.running');
    case 'digest_nothing_new': return t('gmbugs.nothing_new');
    default: return refusalText(r, cs);
  }
}

const kindOf = (k) => t('gmbugs.kind_' + (['bug', 'idea', 'question'].includes(k) ? k : 'unclear'));
const metaOf = (g) => [kindOf(g.kind), t('gmbugs.reports', { n: g.reports.length }), g.known ? t('gmbugs.again', { total: g.total, date: when(g.first) }) : t('gmbugs.first')].join(' · ');
const sourceOf = (r) => [when(r.at), r.version ? 'v' + r.version : '', r.device === 'phone' ? t('gmbugs.phone') : r.device === 'desktop' ? t('gmbugs.computer') : ''].filter(Boolean).join(' · ');
const reportRows = (host, list) => rows(host, list, {
  key: (r) => r.id,
  build: () => element(host.ownerDocument, '<li class="gb-report"><p class="gb-words"></p><p class="gb-source"></p></li>'),
  patch: (li, r) => { text(li.querySelector('.gb-words'), r.text || ''); text(li.querySelector('.gb-source'), sourceOf(r)); },
});
const dayRow = (d) => when(d.at) + ' · ' + (d.state === 'failed' ? whyNot(d.reason) : t('gmbugs.reports', { n: d.reports }));

export function patchBugs(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (!root.firstChild) root.innerHTML = skeleton();
  if (!st.page && !st.pending && !st.begun) { st.begun = true; run(root, ctx, (s) => read(ctx, s)); return; }
  const p = st.page, list = p ? p.digests.filter((d) => d.state !== 'quiet') : [], running = list.some((d) => d.state === 'running');
  text($('.gb-daily'), p ? t(p.on ? 'gmbugs.on' : 'gmbugs.off') : '–');
  cls($('.gb-daily'), 'is-on', !!p && p.on);
  text($('.gb-waiting'), p ? String(p.waiting) : '–');
  text($('.gb-today'), p ? t('gmbugs.of', { spent: dollars(p.day), cap: dollars(p.day_cap) }) : '–');
  text($('.gb-month'), p ? t('gmbugs.of', { spent: dollars(p.month), cap: dollars(p.month_cap) }) : '–');
  text($('[data-hs-act="gb-switch"]'), t(p && p.on ? 'gmbugs.turn_off' : 'gmbugs.turn_on'));
  prop($('[data-hs-act="gb-run"]'), 'disabled', st.pending || running || !p || !p.on || !p.waiting);
  for (const b of ['gb-switch', 'gb-refresh']) prop($('[data-hs-act="' + b + '"]'), 'disabled', st.pending || (b === 'gb-switch' && !p));
  /* the newest try that failed is said once, on top; the summary shown is the newest that has something to read, or the one picked */
  const newest = list[0], made = list.filter((d) => d.state === 'done'), d = made.find((x) => x.id === st.shown) || made[0];
  text($('.gb-said'), st.said || (running ? t('gmbugs.running') : newest && newest.state === 'failed' ? t('gmbugs.failed', { when: when(newest.at), why: whyNot(newest.reason) }) : ''));
  text($('.gb-none'), p ? t('gmbugs.none') : st.pending ? t('gmbugs.reading') : '');
  cls($('.gb-none'), 'is-on', !d);
  attr($('.gb-summary'), 'hidden', d ? null : '');
  if (d) {
    text($('.gb-when'), t('gmbugs.summary_of', { date: when(d.at), n: d.reports }));
    text($('.gb-text'), d.summary || '');
    rows($('.gb-groups'), d.groups, {
      key: (g) => d.id + ':' + g.id,
      build: () => element(ctx.doc, '<li class="gb-group"><p class="gb-title"><b class="gb-name"></b> <span class="gb-urgent"></span></p><p class="gb-meta"></p><p class="gb-what"></p>'
        + '<details class="gb-more"><summary>' + esc(t('gmbugs.show')) + '</summary><ul class="gb-list"></ul></details></li>'),
      patch: (li, g) => {
        const q = (c) => li.querySelector(c);
        text(q('.gb-name'), g.title); text(q('.gb-urgent'), g.urgency === 'high' ? t('gmbugs.urgent') : ''); text(q('.gb-meta'), metaOf(g)); text(q('.gb-what'), g.what || '');
        reportRows(q('.gb-list'), g.reports);
      },
    });
    attr($('.gb-rest'), 'hidden', d.unsorted.length ? null : '');
    text($('.gb-rest-title'), t('gmbugs.unsorted', { n: d.unsorted.length }));
    reportRows($('.gb-loose'), d.unsorted);
  }
  attr($('.gb-earlier'), 'hidden', list.length > 1 ? null : '');
  rows($('.gb-days'), list.length > 1 ? list.filter((x) => x.state !== 'running') : [], {
    key: (x) => x.id,
    build: (x) => element(ctx.doc, '<li><button type="button" class="hh-tool gm-pick" data-hs-act="gb-day" data-id="' + esc(x.id) + '"></button></li>'),
    patch: (li, x) => { const b = li.querySelector('button'); text(b, dayRow(x)); prop(b, 'disabled', x.state !== 'done'); attr(b, 'aria-pressed', d && d.id === x.id ? 'true' : 'false'); },
  });
  if (running && !st.timer && !st.pending) st.timer = setTimeout(() => { st.timer = 0; if (root.isConnected && !root.hidden) run(root, ctx, (s) => read(ctx, s)); }, AGAIN_MS);
}

/* One ask at a time: every button is off until the server answers. */
async function run(root, ctx, go) {
  const st = stateOf(ctx);
  if (st.pending) return;
  st.pending = true; st.said = '';
  patchBugs(root, ctx);
  try { await go(st); } finally { st.pending = false; if (root.isConnected) patchBugs(root, ctx); }
}
async function read(ctx, st) {
  const r = await gmBugDigest(ctx.account);
  if (r.ok) st.page = { on: r.on === true, waiting: Number(r.waiting) || 0, digests: r.digests || [], day: r.day, day_cap: r.day_cap, month: r.month, month_cap: r.month_cap };
  else st.said = bugsRefusal(r, ctx.character);
}

/** One press. `btn` is the control. */
export function actBugs(ctx, root, action, ev, btn) {
  if (ev.type !== 'click') return false;
  const st = stateOf(ctx);
  if (action === 'gb-day') { st.shown = Number(btn.getAttribute('data-id')); st.said = ''; patchBugs(root, ctx); root.querySelector('.gb-summary').scrollIntoView({ block: 'nearest' }); return false; }
  /* an ask, then the page as the server has it now; a refusal stays the last word */
  const then = async (s, r) => { if (!r.ok) { s.said = bugsRefusal(r, ctx.character); return; } s.shown = null; await read(ctx, s); };
  const go = {
    'gb-refresh': (s) => read(ctx, s),
    'gb-run': async (s) => then(s, await gmBugDigestRun(ctx.account)),
    'gb-switch': async (s) => (s.page ? then(s, await gmBugDigestSet(ctx.account, !s.page.on)) : null),
  }[action];
  if (go) run(root, ctx, go);
  return false;
}
