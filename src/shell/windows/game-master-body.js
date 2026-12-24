// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-body.js — THE GAME MASTER WINDOW (2027-03-13-gm-tools.sql).
//
// Plain and small on purpose, the first version: the reports players filed (1326-player-reports.sql: the line the server copied, its
// context, Open hero to mute, ban or rename from it, Close with a note), who's playing, one hero and what can be done to it, one line to
// everyone, and what this account's own walled hero may be given. A report this account is part of offers nothing (the server refuses
// it too). Every number and name is the server's answer; a press is one ask, and its buttons stay off
// until the server answers. A stop, a mute and a ban ask once more, naming the target. Refusals read through refusalText, never a code.
// THE LOCK stands before all of it (game-master-lock.js, 2070-gm-lock.sql): no page is built until this session is unlocked, and what a page drew is
// taken away when it locks.
// THE PAGES of the window are the rows of PAGES below, one tab each: Players here, the live events in game-master-events.js, notices to
// the game and Discord in game-master-announce.js, the bug reports' daily summary in game-master-bugs.js. A new page is a
// module of its own (its patch, its act, an action prefix no other page has) and a row. It holds no rule: each of its calls opens with the
// server's own door (hr_gm_open, 2027-03-13-gm-tools.sql), which refuses every account but a Game Master's and journals what it lets in.
// One component, shown as a window on a desktop and a sheet on a phone (CLAUDE.md §1). The words of Reports and Rename:
// src/data/text/moderation.js.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmbugs.js';
import '../../data/text/late/gmevents.js';
import '../../data/text/late/gmtools.js';
import { attr, cls, element, prop, rows, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { huntFor } from '../../core/hunt-spawn.js';
import { refusalText } from '../intent-words.js';
import { gmBan, gmGrantGold, gmGrantItem, gmGrantLevel, gmHero, gmMute, gmOnline, gmRename, gmReportClose, gmReports, gmSay, gmStop, gmUnban, gmUnmute } from '../../session/gm-intents.js';
import { holdAsks } from '../armed-ask.js';
import { reasonLabel } from '../../data/report-reasons.js';
import { actBugs, patchBugs } from './game-master-bugs.js';
import { actEvents, patchEvents } from './game-master-events.js';
import { ANNOUNCE } from './game-master-announce.js';
import { ACCESS, actLock, patchLock, unlocked } from './game-master-lock.js';

const MUTE_MINUTES = Object.freeze([[15, t('panes.t_15_minutes')], [60, t('panes.t_1_hour')], [1440, t('panes.t_1_day')], [10080, t('panes.t_1_week')]]);
const PAGES = Object.freeze([
  { id: 'players', label: 'gmevents.tab_players', acts: 'gm-', html: () => SKELETON, patch: (root, ctx) => patchPlayers(root, ctx), act: null },
  { id: 'events', label: 'gmevents.tab_events', acts: 'ge-', html: () => '', patch: patchEvents, act: actEvents },
  ANNOUNCE,
  { id: 'bugs', label: 'gmbugs.tab', acts: 'gb-', html: () => '', patch: patchBugs, act: actBugs },
  ACCESS,
]);
const OPEN = new WeakMap();   // an account -> the page its window shows
const pageOf = (ctx) => OPEN.get(ctx.account) || PAGES[0].id;

const STATES = new WeakMap();
/* Per account, not per open: closing the window keeps who was being looked at. */
const stateOf = (ctx) => { if (!STATES.has(ctx.account)) STATES.set(ctx.account, holdAsks('game-master', { heroes: null, hero: null, reports: null, open: 0, report: null, pending: false, confirm: null, said: '' }, { confirm: null })); return STATES.get(ctx.account); };

/* Every element the patch finds by a class carries a class no other element of the window carries: the Reports section sits first,
   so a shared class there would take the lists and lines of the sections below it (tests/player-report-client.mjs PRC-6). */
const SKELETON = '<section class="gm-part"><h3 class="hs-sub">' + esc(t('moderation.list_title')) + ' <span class="gm-count"></span></h3>'
  + '<div class="gm-row"><button type="button" class="hh-tool" data-hs-act="gm-reports">' + esc(t('moderation.list_refresh')) + '</button>'
  + '<label class="rp-shot"><input type="checkbox" class="gm-all"> ' + esc(t('moderation.list_closed_too')) + '</label></div>'
  + '<ul class="gm-reports"></ul><p class="hh-empty gm-rnone">' + esc(t('moderation.list_ask')) + '</p>'
  + '<div class="gm-report" hidden><p class="gm-rfacts"></p><p class="gm-rnote"></p><ol class="gm-lines"></ol>'
  + '<p class="gm-rown"></p><div class="gm-row"><button type="button" class="hh-tool" data-hs-act="gm-report-hero">' + esc(t('moderation.open_hero')) + '</button></div>'
  + '<div class="gm-row"><input class="hh-num gm-field gm-close-note" type="text" maxlength="200" aria-label="' + esc(t('moderation.close_note')) + '" placeholder="' + esc(t('moderation.close_note_hint')) + '">'
  + '<button type="button" class="hh-tool" data-hs-act="gm-report-close">' + esc(t('moderation.close')) + '</button></div></div></section>'
  + '<section class="gm-part"><h3 class="hs-sub">' + t('panes.whos_playing') + '</h3>'
  + '<button type="button" class="hh-tool" data-hs-act="gm-online">' + t('controls.refresh') + '</button>'
  + '<ul class="gm-list"></ul><p class="hh-empty gm-none">' + t('panes.press_refresh_to_see_whos_playing') + '</p></section>'
  + '<section class="gm-part"><h3 class="hs-sub">' + t('panes.one_hero') + '</h3><div class="gm-row"><input class="hh-num gm-field gm-find" type="text" maxlength="20" aria-label="' + t('panes.a_heros_name') + '" placeholder="' + t('panes.a_heros_name') + '">'
  + '<button type="button" class="hh-tool" data-hs-act="gm-look">' + t('panes.look') + '</button></div>'
  + '<div class="gm-hero" hidden><p class="gm-facts"></p><ul class="gm-more"></ul>'
  + '<input class="hh-num gm-field gm-why" type="text" maxlength="200" aria-label="' + t('panes.why') + '" placeholder="' + t('panes.reason_logged') + '">'
  + '<div class="gm-row"><button type="button" class="hh-tool" data-hs-act="gm-stop">' + t('controls.stop') + '</button>'
  + '<select class="hh-select gm-minutes" aria-label="' + t('panes.for_how_long') + '">' + MUTE_MINUTES.map(([m, w]) => '<option value="' + m + '">' + w + '</option>').join('') + '</select>'
  + '<button type="button" class="hh-tool" data-hs-act="gm-mute">' + t('panes.mute') + '</button><button type="button" class="hh-tool" data-hs-act="gm-unmute">' + t('panes.unmute') + '</button>'
  + '<button type="button" class="hh-tool" data-hs-act="gm-ban">' + t('panes.ban') + '</button><button type="button" class="hh-tool" data-hs-act="gm-unban">' + t('panes.unban') + '</button>'
  + '<button type="button" class="hh-tool" data-hs-act="gm-rename">' + esc(t('moderation.rename')) + '</button></div>'
  + '<div class="gm-confirm" hidden><p class="gm-ask"></p><div class="gm-row"><button type="button" class="hh-tool is-primary" data-hs-act="gm-yes"></button>'
  + '<button type="button" class="hh-tool" data-hs-act="gm-no">' + t('controls.cancel') + '</button></div></div></div></section>'
  + '<section class="gm-part"><h3 class="hs-sub">' + t('panes.say_to_everyone') + '</h3><div class="gm-row"><input class="hh-num gm-field gm-say" type="text" maxlength="240" aria-label="' + t('panes.a_line_to_everyone') + '" placeholder="' + t('panes.everyone_reads_this_as_the_game_master') + '">'
  + '<button type="button" class="hh-tool" data-hs-act="gm-say">' + t('panes.say') + '</button></div></section>'
  + '<section class="gm-part"><h3 class="hs-sub">' + t('panes.this_test_hero') + '</h3><p class="hs-note">' + t('panes.test_account_only_no_trade_market_or') + '</p>'
  + '<input class="hh-num gm-field gm-grant-why" type="text" maxlength="200" aria-label="' + t('panes.why') + '" placeholder="' + t('panes.reason_logged') + '">'
  + '<div class="gm-row"><input class="hh-num gm-field gm-gold" type="number" min="1" aria-label="' + t('panes.gold') + '" placeholder="' + t('panes.gold') + '"><button type="button" class="hh-tool" data-hs-act="gm-give-gold">' + t('panes.give_gold') + '</button></div>'
  + '<div class="gm-row"><input class="hh-num gm-field gm-item" type="text" maxlength="64" aria-label="' + t('panes.item_id') + '" placeholder="' + t('panes.item_id') + '"><input class="hh-num gm-field gm-qty" type="number" min="1" aria-label="' + t('panes.how_many') + '" placeholder="' + t('panes.how_many') + '"><button type="button" class="hh-tool" data-hs-act="gm-give-item">' + t('panes.give_item') + '</button></div>'
  + '<div class="gm-row"><input class="hh-num gm-field gm-level" type="number" min="2" aria-label="' + t('panes.level') + '" placeholder="' + t('panes.level') + '"><button type="button" class="hh-tool" data-hs-act="gm-give-level">' + t('panes.raise_level') + '</button></div></section>'
  + '<p class="gm-said" role="status" aria-live="polite"></p>';

const where = (h) => {
  if (h.hunt) { const g = huntFor(h.hunt); return (g && g.name ? g.name : h.hunt) + (h.leaving ? ' ' + t('panes.leaving_tag') : ''); }
  if (h.job) return (h.job === 'gather' ? t('panes.gathering') + ' ' : t('panes.crafting') + ' ') + String(h.job_id || '').replace(/_/g, ' ');
  return h.online ? t('panes.in_town') : t('panes.offline');
};
const flags = (h) => [h.gm ? t('panes.game_master') : '', h.banned ? t('panes.banned') : '', h.muted || h.muted_until ? t('panes.muted') : ''].filter(Boolean).join(', ');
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

function factsOf(h) {
  const open = h.hunt ? { hunt: h.hunt.id, leaving: h.hunt.leaving } : { job: h.job, job_id: h.job_id, online: true };
  return [t('panes.level_2', { name: h.name, level: h.level }), where(open), t('panes.gold_2', { gold: LINE(h.gold) }), flags(h)].filter(Boolean).join(', ');
}
function moreOf(h) {
  const out = [];
  if (h.hunt) out.push(t('panes.on_this_hunt_s_behind_the_server_seat', { lags: LINE(h.hunt.lag_s), seat: LINE(h.hunt.seat) }));
  if (h.party) out.push(t('panes.party_of', { names: h.party.map((m) => m.name).join(', ') }));
  for (const s of h.hunts || []) out.push(t('panes.hunted_ended', { name: huntFor(s.id) ? huntFor(s.id).name : s.id, endreason: LINE(s.end_reason) }));
  for (const r of h.refusals || []) out.push(t('panes.refused_today_x', { intent: r.intent, code: r.code, n: r.n }));
  for (const l of h.ledger || []) out.push(t('panes.ledger') + ': ' + l.kind + ' ' + LINE(l.intent) + (l.gold ? ' ' + t('panes.gold_2', { gold: l.gold }) : '') + (l.item ? ' ' + l.item + ' x' + LINE(l.qty) : ''));
  return out;
}

function patchReports(root, ctx, st) {
  text(root.querySelector('.gm-count'), st.reports ? t('moderation.list_open', { count: st.open }) : '');
  rows(root.querySelector('.gm-reports'), st.reports || [], {
    key: (r) => String(r.id),
    build: (r) => element(ctx.doc, '<li><button type="button" class="hh-tool gm-pick" data-hs-act="gm-report" data-id="' + esc(r.id) + '"></button></li>'),
    patch: (li, r) => { text(li.querySelector('button'), reportRow(r)); attr(li.querySelector('button'), 'aria-pressed', st.report && st.report.id === r.id ? 'true' : 'false'); },
  });
  cls(root.querySelector('.gm-rnone'), 'is-on', !st.reports || !st.reports.length);
  if (st.reports) text(root.querySelector('.gm-rnone'), t('moderation.list_none'));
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
  for (const a of ['gm-report-hero', 'gm-report-close']) prop(root.querySelector('[data-hs-act="' + a + '"]'), 'disabled', st.pending || r.own || r.status === 'closed');
}

export function patchBody(el, ctx) {
  const host = el.querySelector('[data-gm-root]');
  if (!host) return;
  const top = patchLock(host, ctx, () => { if (el.isConnected) patchBody(el, ctx); });
  if (!top) return;
  if (!top.firstChild) {
    top.innerHTML = '<div class="hw-tabs" role="tablist">' + PAGES.map((p) => '<button type="button" role="tab" class="hw-tab" data-hs-act="gm-tab" data-tab="' + p.id + '" aria-selected="false">' + esc(t(p.label)) + '</button>').join('') + '</div>'
      + PAGES.map((p) => '<div class="gm-' + p.id + '" hidden>' + p.html() + '</div>').join('');
  }
  const open = pageOf(ctx);
  for (const b of top.querySelectorAll('[data-hs-act="gm-tab"]')) attr(b, 'aria-selected', b.getAttribute('data-tab') === open ? 'true' : 'false');
  for (const p of PAGES) attr(top.querySelector('.gm-' + p.id), 'hidden', p.id === open ? null : '');
  PAGES.find((p) => p.id === open).patch(top.querySelector('.gm-' + open), ctx);
}

function patchPlayers(root, ctx) {
  const st = stateOf(ctx);
  patchReports(root, ctx, st);
  rows(root.querySelector('.gm-list'), st.heroes || [], {
    key: (h) => h.id + ':' + h.slot,
    build: (h) => element(ctx.doc, '<li><button type="button" class="hh-tool gm-pick" data-hs-act="gm-pick" data-id="' + esc(h.id) + '" data-slot="' + esc(h.slot) + '"></button></li>'),
    patch: (li, h) => { text(li.querySelector('button'), [h.name + ' (' + h.level + ')', where(h), flags(h)].filter(Boolean).join(', ')); },
  });
  cls(root.querySelector('.gm-none'), 'is-on', !st.heroes || !st.heroes.length);
  if (st.heroes) text(root.querySelector('.gm-none'), t('panes.nobody_is_online_or_playing'));
  const h = st.hero;
  attr(root.querySelector('.gm-hero'), 'hidden', h ? null : '');
  if (h) {
    text(root.querySelector('.gm-facts'), factsOf(h));
    rows(root.querySelector('.gm-more'), moreOf(h), { key: (l, i) => i, build: () => element(ctx.doc, '<li></li>'), patch: (li, l) => text(li, l) });
    /* Off only while a press is out: the server decides the rest and the line says why. */
    for (const a of ['gm-stop', 'gm-mute', 'gm-unmute', 'gm-ban', 'gm-unban', 'gm-rename']) prop(root.querySelector('[data-hs-act="' + a + '"]'), 'disabled', st.pending);
  }
  const c = st.confirm;
  attr(root.querySelector('.gm-confirm'), 'hidden', c ? null : '');
  if (c) { text(root.querySelector('.gm-ask'), c.ask); text(root.querySelector('[data-hs-act="gm-yes"]'), c.yes); prop(root.querySelector('[data-hs-act="gm-yes"]'), 'disabled', st.pending); }
  for (const a of ['gm-reports', 'gm-online', 'gm-look', 'gm-say', 'gm-give-gold', 'gm-give-item', 'gm-give-level']) prop(root.querySelector('[data-hs-act="' + a + '"]'), 'disabled', st.pending);
  text(root.querySelector('.gm-said'), st.said);
}

/* One ask at a time: its buttons stay off until the server answers. */
async function asking(ctx, el, run) {
  const st = stateOf(ctx);
  if (st.pending) return;
  st.pending = true; st.said = '';
  patchBody(el, ctx);
  try { await run(st); } finally { st.pending = false; if (el.isConnected) patchBody(el, ctx); }
}
const said = (st, r, done, cs) => { st.said = r && r.ok ? done : refusalText(r || { error: 'network' }, cs); };

async function readHero(ctx, st, target, slot) {
  const r = await gmHero(ctx.account, target, slot);
  if (r.ok) st.hero = r.hero; else { st.hero = null; said(st, r, '', ctx.character); }
  return r;
}

/* After an act, the list a Refresh already drew says what the server says now. */
async function reread(ctx, st, h) {
  await readHero(ctx, st, h.id, h.slot);
  if (!st.heroes) return;
  const r = await gmOnline(ctx.account);
  if (r.ok) st.heroes = r.heroes;
}

const CONFIRMS = Object.freeze({
  'gm-stop': (h, m) => ({ ask: t('panes.stop_rewards_kept', { name: h.name }), yes: t('panes.stop', { name: h.name }), verb: 'stop', m }),
  'gm-mute': (h, m) => ({ ask: t('panes.mute_s_account_for_chat_and_whispers', { name: h.name, m: m[1] }), yes: t('panes.mute_2', { name: h.name }), verb: 'mute', m }),
  'gm-ban': (h, m) => ({ ask: t('panes.ban_s_account_and_sign_out_its_heroes', { name: h.name }), yes: t('panes.ban_2', { name: h.name }), verb: 'ban', m }),
  'gm-rename': (h, m) => ({ ask: t('moderation.rename_ask', { name: h.name }), yes: t('moderation.rename_yes', { name: h.name }), verb: 'rename', m }),
});

/* The list again, and the picked report as the server has it now. */
async function readReports(ctx, st, all) {
  const r = await gmReports(ctx.account, !all);
  if (!r.ok) { said(st, r, '', ctx.character); return; }
  st.reports = r.reports || []; st.open = Number.isInteger(r.open) ? r.open : 0;
  st.report = st.report ? st.reports.find((x) => x.id === st.report.id) || null : null;
}

async function runConfirmed(ctx, el, root, c, st) {
  const h = st.hero, cs = ctx.character, why = root.querySelector('.gm-why').value;
  st.confirm = null;
  if (c.verb === 'stop') {
    const r = await gmStop(ctx.account, cs, h.id, h.slot, why);
    said(st, r, r && r.kind === 'hunt' ? t('panes.is_leaving_its_hunt', { name: h.name }) : t('panes.stopped', { name: h.name }), cs);
  } else if (c.verb === 'rename') {
    said(st, await gmRename(ctx.account, h.id, h.slot, why), t('moderation.renamed', { name: h.name }), cs);
  } else if (c.verb === 'mute') {
    said(st, await gmMute(ctx.account, h.id, c.m[0], why), t('panes.is_muted', { name: h.name }), cs);
  } else {
    const r = await gmBan(ctx.account, h.id, why);
    said(st, r, t('panes.s_account_is_banned', { name: h.name }), cs);
    /* A town job needs the engine: each one the server named stops by the player's own path. */
    if (r && r.ok) for (const j of r.jobs || []) await gmStop(ctx.account, cs, h.id, j.slot, why);
  }
  await reread(ctx, st, h);
}

const whole = (input) => { const n = Number(input.value); return Number.isSafeInteger(n) ? n : 0; };

/** One press. `btn` is the pressed control. */
export function actBody(ctx, el, action, ev, btn) {
  if (action.startsWith('gl-')) return actLock(ctx, el.querySelector('[data-gm-root]'), action, ev, btn, () => { if (el.isConnected) patchBody(el, ctx); });
  if (!unlocked(ctx.account)) return false;
  const page = PAGES.find((p) => action.startsWith(p.acts));
  if (page && page.act) return page.act(ctx, el.querySelector('.gm-' + page.id), action, ev, btn);
  if (ev.type !== 'click') return false;
  if (action === 'gm-tab') { const to = PAGES.find((p) => p.id === btn.getAttribute('data-tab')); if (to) OPEN.set(ctx.account, to.id); patchBody(el, ctx); return false; }
  const st = stateOf(ctx);
  const root = el.querySelector('[data-gm-root]');
  const cs = ctx.character, account = ctx.account;
  const grantWhy = () => root.querySelector('.gm-grant-why').value;
  const minutes = () => MUTE_MINUTES.find(([m]) => String(m) === root.querySelector('.gm-minutes').value) || MUTE_MINUTES[0];
  if (CONFIRMS[action] && st.hero) { st.confirm = CONFIRMS[action](st.hero, minutes()); st.said = ''; patchBody(el, ctx); return false; }
  if (action === 'gm-no') { st.confirm = null; patchBody(el, ctx); return false; }
  const all = () => root.querySelector('.gm-all').checked;
  if (action === 'gm-report') { st.report = (st.reports || []).find((x) => String(x.id) === btn.getAttribute('data-id')) || null; patchBody(el, ctx); return false; }
  const go = {
    'gm-yes': (s) => (s.confirm ? runConfirmed(ctx, el, root, s.confirm, s) : null),
    'gm-reports': (s) => readReports(ctx, s, all()),
    /* The hero a report names, in One hero with its reason written for the journal: mute, ban and rename are there. */
    'gm-report-hero': async (s) => {
      const r = s.report;
      if (!r || r.own) return;
      await readHero(ctx, s, r.target, r.slot);
      root.querySelector('.gm-why').value = t('moderation.why', { id: r.id, reason: reasonLabel(r.reason) });
    },
    'gm-report-close': async (s) => {
      const r = s.report, box = root.querySelector('.gm-close-note');
      if (!r) return;
      const res = await gmReportClose(account, r.id, box.value);
      said(s, res, t('moderation.closed'), cs);
      if (res.ok) { box.value = ''; await readReports(ctx, s, all()); }
    },
    'gm-online': async (s) => { const r = await gmOnline(account); if (r.ok) s.heroes = r.heroes; else said(s, r, '', cs); },
    'gm-look': (s) => readHero(ctx, s, root.querySelector('.gm-find').value.trim(), null),
    'gm-pick': (s) => readHero(ctx, s, btn.getAttribute('data-id'), Number(btn.getAttribute('data-slot'))),
    'gm-unmute': async (s) => { const h = s.hero; said(s, await gmUnmute(account, h.id, root.querySelector('.gm-why').value), t('panes.can_chat_again', { name: h.name }), cs); await reread(ctx, s, h); },
    'gm-unban': async (s) => { const h = s.hero; said(s, await gmUnban(account, h.id, root.querySelector('.gm-why').value), t('panes.s_account_can_play_again', { name: h.name }), cs); await reread(ctx, s, h); },
    'gm-say': async (s) => { const box = root.querySelector('.gm-say'); const r = await gmSay(account, box.value); said(s, r, t('panes.said'), cs); if (r.ok) box.value = ''; },
    'gm-give-gold': async (s) => said(s, await gmGrantGold(account, cs, whole(root.querySelector('.gm-gold')), grantWhy()), t('panes.gold_given'), cs),
    'gm-give-item': async (s) => said(s, await gmGrantItem(account, cs, root.querySelector('.gm-item').value.trim(), whole(root.querySelector('.gm-qty')), grantWhy()), t('panes.item_given'), cs),
    'gm-give-level': async (s) => said(s, await gmGrantLevel(account, cs, whole(root.querySelector('.gm-level')), grantWhy()), t('panes.level_raised'), cs),
  }[action];
  if (go) asking(ctx, el, go);
  return false;
}
