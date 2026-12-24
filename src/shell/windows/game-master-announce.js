// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-announce.js — THE GAME MASTER WINDOW'S ANNOUNCE PAGE (2071-gm-notices.sql).
//
// One press tells the game and Discord: a planned shutdown with its start and expected length, or a line for everyone. What is up can be moved, canceled or
// ended here, and both places follow. Loaded with the window's body alone, so no player's page holds it.
//
// THE SERVER DECIDES: Preview is its own check of the whole thing (nothing is written), drawn as the player's bar (notice-bar.js, the same code) and as the
// Discord post will read; Send sends exactly what was previewed, and a box changed since takes the preview away. Times are typed and shown in this
// computer's own zone, which the page names; every reader sees them in theirs.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmevents.js';
import '../../data/text/late/gmtools.js';
import { attr, cls, element, prop, rows, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { lengthWords, localWhen, timeLeft } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { DISCORD_TEXTS, NOTICE_MINUTES, READY_NOTICES, SHUTDOWN_MINUTES } from '../../data/gm-notices.js';
import { gmNoticeCheck, gmNoticeEnd, gmNoticeMove, gmNoticeSend, gmNotices, gmSay } from '../../session/gm-intents.js';
import { noticeOf } from '../../session/notice-sections.js';
import { noticeRow, patchNotice } from '../notice-bar.js';
import { lazySheet } from '../lazy-sheet.js';
import { refusalText } from '../intent-words.js';
import { holdAsks } from '../armed-ask.js';

const LANGS = Object.freeze([['en', 'gmevents.lang_en'], ['pt-BR', 'gmevents.lang_pt'], ['pl-PL', 'gmevents.lang_pl']]);
const MIN = 60000;
const sheet = lazySheet(new URL('../../styles/notice-bar.css', import.meta.url).href + new URL(import.meta.url).search, 'notice-bar');

const STATES = new WeakMap();
const stateOf = (ctx) => {
  if (!STATES.has(ctx.account)) STATES.set(ctx.account, holdAsks('game-master', { list: null, pending: false, begun: false, ask: null, preview: null, said: '' }, { ask: null }, { preview: null }));
  return STATES.get(ctx.account);
};
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
const boxOf = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const msOf = (v) => { const ms = v ? new Date(v).getTime() : NaN; return Number.isFinite(ms) ? ms : null; };

const field = (label, html, more = '') => '<label class="ge-field ' + more + '"><span class="ge-label">' + esc(t(label)) + '</span>' + html + '</label>';
const pick = (name, items, act = ' data-hs-act="gn-edit"') => '<select class="hh-select gm-field ' + name + '"' + act + '>' + items.map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join('') + '</select>';
const lengths = (list) => list.map((m) => [m, lengthWords(m * MIN)]);
const button = (act, label, more = '') => '<button type="button" class="hh-tool' + more + '" data-hs-act="' + act + '">' + esc(t(label)) + '</button>';
const head = (label) => '<h3 class="hs-sub">' + esc(t(label)) + '</h3>';
const when = (name, act) => '<input class="hh-num gm-field ' + name + '" type="datetime-local" step="60"' + act + '>';

const skeleton = () => '<section class="gm-part">' + head('gmtools.an_up') + '<ul class="ge-list gn-up"></ul><p class="hh-empty ge-none gn-none"></p>'
  + '<div class="gn-ask" hidden><p class="ge-ask-words gn-ask-words"></p><div class="gn-ask-time">' + field('gmtools.an_starts', when('gn-new-start', '')) + field('gmtools.an_length', pick('gn-new-length', lengths(SHUTDOWN_MINUTES), '')) + '</div>'
  + '<div class="gm-row"><button type="button" class="hh-tool is-primary" data-hs-act="gn-yes"></button>' + button('gn-no', 'gmevents.back') + '</div></div></section>'
  + '<section class="gm-part">' + head('gmtools.an_new')
  + field('gmtools.an_kind', pick('gn-kind', [['shutdown', t('gmtools.an_shutdown')], ['notice', t('gmtools.an_notice')]]))
  + '<div class="gn-for-shutdown">' + field('gmtools.an_starts', when('gn-start', ' data-hs-act="gn-edit"')) + field('gmtools.an_length', pick('gn-length', lengths(SHUTDOWN_MINUTES)))
  + '<p class="ge-zone gn-zone"></p>' + field('gmtools.an_reason', pick('gn-ready', [['none', t('gmtools.an_reason_none')], ...READY_NOTICES.map((r) => [r.id, r.words.en]), ['own', t('gmtools.an_reason_own')]])) + '</div>'
  + '<div class="gn-for-notice" hidden>' + field('gmtools.an_shown', pick('gn-shown', lengths(NOTICE_MINUTES))) + '</div>'
  + '<div class="gn-own" hidden>' + LANGS.map(([code, l]) => '<label class="ge-field"><span class="ge-label">' + esc(t(l)) + '</span><input class="hh-num gm-field gn-word" type="text" maxlength="160" data-lang="' + code + '" data-hs-act="gn-edit"></label>').join('')
  + '<p class="ge-zone">' + esc(t('gmevents.lang_blank')) + '</p></div>'
  + '<div class="ge-field"><span class="ge-label">' + esc(t('gmtools.an_to')) + '</span><label class="ge-check"><input type="checkbox" class="gn-game" data-hs-act="gn-edit" checked> ' + esc(t('gmtools.an_game')) + '</label>'
  + '<label class="ge-check"><input type="checkbox" class="gn-discord" data-hs-act="gn-edit"> ' + esc(t('gmtools.an_discord')) + '</label><span class="ge-zone gn-no-hook"></span></div>'
  + '<div class="gn-post-part">' + field('gmtools.an_text', '<textarea class="hh-num gm-field gn-post" rows="4" maxlength="1500" data-hs-act="gn-edit"></textarea>', 'gn-post-field') + '<p class="ge-zone gn-marks"></p></div>'
  + '<div class="gm-row">' + button('gn-preview', 'gmevents.preview') + '</div>'
  + '<div class="gn-seen" hidden><div class="gn-seen-game"><h4 class="ge-label">' + esc(t('gmtools.an_view')) + '</h4><ul class="gn-bar"></ul><dl class="ge-view gn-langs"></dl></div>'
  + '<div class="gn-seen-post"><h4 class="ge-label">' + esc(t('gmtools.an_text')) + '</h4><p class="gn-post-text"></p></div>'
  + '<div class="gm-row">' + button('gn-send', 'gmtools.an_send', ' is-primary') + '</div></div></section>'
  + '<p class="ge-said gn-said" role="status" aria-live="polite"></p>'
  + '<section class="gm-part">' + head('gmtools.an_line') + '<div class="gm-row"><input class="hh-num gm-field gn-line" type="text" maxlength="240" aria-label="' + esc(t('gmtools.an_line')) + '" placeholder="' + esc(t('gmtools.an_line_hint')) + '">' + button('gn-say', 'gmtools.an_say') + '</div></section>'
  + '<section class="gm-part">' + head('gmtools.an_past') + '<ul class="ge-past gn-past"></ul><p class="hh-empty ge-past-none gn-past-none">' + esc(t('gmtools.an_past_none')) + '</p></section>';

/* ── What a row of the lists says ── */
const begun = (n) => Date.parse(n.starts) <= Date.now();
const titleOf = (n) => (n.kind === 'shutdown' ? t('gmtools.an_shutdown') : (n.words && n.words.en) || n.discord || t('gmtools.an_notice'));
const stateName = (n) => t('gmtools.an_state_' + (n.state === 'on' ? (Date.parse(n.until) < Date.now() && n.kind === 'notice' ? 'over' : begun(n) ? 'on' : 'coming') : n.state));
const factsOf = (n) => [localWhen(Date.parse(n.starts), Date.now()), lengthWords(n.minutes * MIN), n.game ? t('gmtools.an_game') : '', n.discord && n.post ? t('gmtools.an_post_' + n.post) : ''].filter(Boolean).join(' · ');
/** A Discord post as its reader sees it: Discord writes each timestamp in the reader's own time. Pure. */
export const postRead = (s, now) => String(s || '').replace(/<t:(\d+):([fR])>/g, (_, at, how) => (how === 'f' ? localWhen(at * 1000, now) : timeLeft(at * 1000 - now)));

/** What a refusal of this page's calls says. */
export function noticeRefusal(r, cs) {
  const at = { field: t('gmtools.an_reason'), lang: t((LANGS.find(([c]) => c === r.lang) || LANGS[0])[1]), min: r.min, max: r.max };
  switch (r.error) {
    case 'notice_nowhere': return t('gmtools.an_no_place');
    case 'notice_length': return t('gmtools.an_no_length');
    case 'notice_past': return t('gmtools.an_no_past');
    case 'notice_far': return t('gmtools.an_no_far');
    case 'words_short': return t('gmevents.words_short', at);
    case 'words_long': return t('gmevents.words_long', at);
    case 'bad_marks': case 'bad_words': return t('gmevents.words_marks', at);
    case 'blocked_words': return t('gmevents.words_blocked', at);
    case 'no_webhook': return t('gmtools.an_no_webhook');
    case 'post_long': return t('gmtools.an_no_long');
    case 'post_marks': return t('gmtools.an_no_marks');
    case 'post_no_time': return t('gmtools.an_no_time', { mark: '{time}' });
    case 'post_time': return t('gmtools.an_no_mark', { mark: '{time}', mark2: '{length}' });
    case 'shutdown_up': return t('gmtools.an_no_second');
    case 'too_many_notices': return t('gmtools.an_no_more');
    case 'day_limit': return t('gmtools.an_no_day');
    case 'no_notice': return t('gmtools.an_no_gone');
    case 'notice_begun': return t('gmtools.an_no_begun');
    default: return refusalText(r, cs);
  }
}

/* ── The page ── */
export function patchAnnounce(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (!root.firstChild) {
    root.innerHTML = skeleton();
    sheet().catch(() => {});
    $('.gn-start').value = boxOf(Math.ceil((Date.now() + 60 * MIN) / (5 * MIN)) * 5 * MIN);
    $('.gn-length').value = '20'; $('.gn-shown').value = '180'; $('.gn-ready').value = 'update'; $('.gn-post').value = DISCORD_TEXTS.shutdown;
    text($('.gn-zone'), t('gmevents.zone', { zone: zone() }));
  }
  if (!st.list && !st.pending && !st.begun) { st.begun = true; run(root, ctx, (s) => read(ctx, s, root)); return; }
  const list = st.list || { up: [], past: [], discord: false }, down = $('.gn-kind').value === 'shutdown', own = !down || $('.gn-ready').value === 'own', toDiscord = $('.gn-discord').checked, toGame = $('.gn-game').checked;
  rows($('.gn-up'), list.up, {
    key: (n) => n.id,
    build: (n) => element(ctx.doc, '<li class="ge-event"><p class="ge-title"><b class="gn-title-is"></b> <span class="ge-state gn-state-is"></span></p><p class="ge-facts-is gn-facts-is"></p><div class="gm-row">'
      + '<button type="button" class="hh-tool gn-move-is" data-hs-act="gn-move" data-id="' + n.id + '">' + esc(t('gmtools.an_move')) + '</button><button type="button" class="hh-tool gn-end-is" data-hs-act="gn-end" data-id="' + n.id + '"></button></div></li>'),
    patch: (li, n) => {
      const q = (c) => li.querySelector(c);
      text(q('.gn-title-is'), titleOf(n)); text(q('.gn-state-is'), stateName(n)); cls(q('.gn-state-is'), 'is-on', begun(n)); text(q('.gn-facts-is'), factsOf(n));
      attr(q('.gn-move-is'), 'hidden', n.kind === 'shutdown' && !begun(n) ? null : '');
      text(q('.gn-end-is'), t(n.kind === 'notice' ? 'gmtools.an_down' : begun(n) ? 'gmtools.an_back' : 'gmtools.an_cancel'));
      for (const b of li.querySelectorAll('button')) prop(b, 'disabled', st.pending);
    },
  });
  text($('.gn-none'), st.list ? t('gmtools.an_none') : st.pending ? t('gmevents.reading') : '');
  cls($('.gn-none'), 'is-on', !list.up.length);
  rows($('.gn-past'), list.past, { key: (n) => n.id, build: () => element(ctx.doc, '<li class="ge-fact"></li>'), patch: (li, n) => { text(li, titleOf(n) + ' · ' + stateName(n) + ' · ' + factsOf(n)); } });
  cls($('.gn-past-none'), 'is-on', !!st.list && !list.past.length);
  const a = st.ask;
  attr($('.gn-ask'), 'hidden', a ? null : '');
  if (a) { text($('.gn-ask-words'), a.ask); text($('[data-hs-act="gn-yes"]'), a.yes); attr($('.gn-ask-time'), 'hidden', a.move ? null : ''); }
  attr($('.gn-for-shutdown'), 'hidden', down ? null : ''); attr($('.gn-for-notice'), 'hidden', down ? '' : null);
  attr($('.gn-own'), 'hidden', own && toGame ? null : ''); prop($('.gn-ready'), 'disabled', !toGame);
  prop($('.gn-discord'), 'disabled', !list.discord); text($('.gn-no-hook'), st.list && !list.discord ? t('gmtools.an_no_hook') : '');
  attr($('.gn-post-part'), 'hidden', toDiscord ? null : ''); text($('.gn-marks'), down ? t('gmtools.an_marks', { time: '{time}', length: '{length}' }) : '');
  const p = st.preview;
  attr($('.gn-seen'), 'hidden', p ? null : '');
  if (p) {
    const n = p.answer, seen = n.game ? noticeOf({ id: 0, kind: n.kind, state: 'on', words: n.words, starts: n.starts, until: n.until }) : null;
    attr($('.gn-seen-game'), 'hidden', seen ? null : ''); attr($('.gn-seen-post'), 'hidden', n.post ? null : '');
    rows($('.gn-bar'), seen ? [seen] : [], { key: () => 'seen', build: () => noticeRow(ctx.doc), patch: (li, x) => patchNotice(li, x, Date.now()) });
    rows($('.gn-langs'), seen ? LANGS.filter(([c]) => n.words && n.words[c]) : [], { key: ([c]) => c, build: () => element(ctx.doc, '<div class="ge-row"><dt></dt><dd></dd></div>'),
      patch: (d, [c, l]) => { text(d.firstChild, t(l)); text(d.lastChild, n.words[c]); } });
    text($('.gn-post-text'), postRead(n.post, Date.now()));
  }
  for (const b of ['gn-yes', 'gn-preview', 'gn-send', 'gn-say']) prop($('[data-hs-act="' + b + '"]'), 'disabled', st.pending);
  text($('.gn-said'), st.said);
}

/* One ask at a time: every button is off until the server answers. */
async function run(root, ctx, go) {
  const st = stateOf(ctx);
  if (st.pending) return;
  st.pending = true; st.said = '';
  patchAnnounce(root, ctx);
  try { await go(st); } finally { st.pending = false; if (root.isConnected) patchAnnounce(root, ctx); }
}
const refused = (ctx, st, r) => { st.said = noticeRefusal(r, ctx.character); };
async function read(ctx, st, root) {
  const r = await gmNotices(ctx.account), first = !st.list;
  if (!r.ok) { refused(ctx, st, r); return; }
  st.list = { up: r.up || [], past: r.past || [], discord: r.discord_ready === true };
  const box = root.querySelector('.gn-discord');
  if (first && box) box.checked = st.list.discord;
}

/* The form as it stands, or null (and why) when a time is missing. */
function formOf(root, st) {
  const $ = (q) => root.querySelector(q), kind = $('.gn-kind').value, down = kind === 'shutdown', game = $('.gn-game').checked, starts = down ? msOf($('.gn-start').value) : Date.now();
  if (starts === null) { st.said = t('gmevents.need_times'); return null; }
  const typed = Object.fromEntries([...root.querySelectorAll('.gn-word')].map((i) => [i.getAttribute('data-lang'), i.value.trim()]).filter(([, v]) => v));
  const ready = down ? READY_NOTICES.find((r) => r.id === $('.gn-ready').value) : null, words = ready ? ready.words : !down || $('.gn-ready').value === 'own' ? typed : {};
  return { kind, words: game ? words : null, starts: down ? new Date(starts).toISOString() : null, minutes: Number($(down ? '.gn-length' : '.gn-shown').value), game, discord: $('.gn-discord').checked ? $('.gn-post').value : null };
}

/** One press, or a box changed. `btn` is the control. */
export function actAnnounce(ctx, root, action, ev, btn) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (action === 'gn-edit') {
    if ((ev.type !== 'change' && ev.type !== 'input') || st.pending) return false;
    /* the other kind's starting text, unless this one was written over */
    const post = $('.gn-post');
    if (btn.classList.contains('gn-kind') && Object.values(DISCORD_TEXTS).includes(post.value)) post.value = DISCORD_TEXTS[btn.value] || '';
    if (ev.type === 'input' && !st.preview) return false;
    st.preview = null; st.said = '';
    patchAnnounce(root, ctx);
    return false;
  }
  if (ev.type !== 'click') return false;
  const n = st.list ? st.list.up.find((x) => String(x.id) === btn.getAttribute('data-id')) : null;
  if (action === 'gn-end' && n) {
    const k = n.kind === 'notice' ? 'down' : begun(n) ? 'back' : 'cancel';
    st.ask = { id: n.id, move: false, ask: t('gmtools.an_' + k + '_ask'), yes: t('gmtools.an_' + k), done: { down: 'gmtools.an_downed', back: 'gmtools.an_backed', cancel: 'gmtools.an_canceled' }[k] };
    st.said = ''; patchAnnounce(root, ctx); return false;
  }
  if (action === 'gn-move' && n) {
    st.ask = { id: n.id, move: true, ask: t('gmtools.an_move_ask'), yes: t('gmtools.an_move'), done: 'gmtools.an_moved' };
    $('.gn-new-start').value = boxOf(Date.parse(n.starts)); $('.gn-new-length').value = String(n.minutes); st.said = ''; patchAnnounce(root, ctx); return false;
  }
  if (action === 'gn-no') { st.ask = null; patchAnnounce(root, ctx); return false; }
  const go = {
    'gn-preview': async (s) => {
      const form = formOf(root, s);
      s.preview = null;
      if (!form) return;
      const r = await gmNoticeCheck(ctx.account, form);
      if (r.ok) s.preview = { form, answer: r }; else refused(ctx, s, r);
    },
    'gn-send': async (s) => {
      if (!s.preview) return;
      const r = await gmNoticeSend(ctx.account, s.preview.form);
      if (!r.ok) { refused(ctx, s, r); return; }
      s.preview = null;
      await read(ctx, s, root);
      if (!s.said) s.said = t('gmtools.an_sent');
    },
    /* one line in everyone's chat, stamped Game Master by the server */
    'gn-say': async (s) => {
      const box = $('.gn-line'), r = await gmSay(ctx.account, box.value);
      if (!r.ok) { refused(ctx, s, r); return; }
      box.value = ''; s.said = t('gmtools.an_said');
    },
    'gn-yes': async (s) => {
      const a = s.ask, starts = a && a.move ? msOf($('.gn-new-start').value) : null;
      if (!a) return;
      if (a.move && starts === null) { s.said = t('gmevents.need_times'); return; }
      const r = a.move ? await gmNoticeMove(ctx.account, a.id, new Date(starts).toISOString(), Number($('.gn-new-length').value)) : await gmNoticeEnd(ctx.account, a.id);
      if (!r.ok) { refused(ctx, s, r); return; }
      s.ask = null;
      await read(ctx, s, root);
      if (!s.said) s.said = t(a.done);
    },
  }[action];
  if (go) run(root, ctx, go);
  return false;
}

export const ANNOUNCE = Object.freeze({ id: 'announce', label: 'gmtools.tab_announce', acts: Object.freeze(['gn-']), patch: patchAnnounce, act: actAnnounce });
