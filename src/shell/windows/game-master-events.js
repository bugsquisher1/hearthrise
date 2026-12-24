// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-events.js — THE GAME MASTER WINDOW'S EVENTS PAGE (2060-gm-events.sql).
//
// Make a live event, see it as players will, schedule it, end it early or move its end; what is scheduled, what is built in, what has been.
// Loaded with the window's body alone (game-master.js), so no player's page holds it, and every call is refused by the server for anyone else.
//
// THE SERVER DECIDES: Preview is the server's own check of the whole event (it writes nothing), and Schedule Event sends exactly what was
// previewed: a box changed since takes the preview away. Times are typed and shown in this computer's own zone, which the page names.
// The preview reads the real sentences in all three languages: the English in src/data/gm-events.js, the others in the language packs,
// fetched on the first Preview.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmevents.js';
import { attr, cls, element, prop, rows, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { localWhen } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { lateImport } from '../../utils/late-import.js';
import { fill } from '../../data/lang.js';
import { HUNT_INDEX, OPEN_HUNTS } from '../../data/hunts.js';
import { LIVE_EVENTS } from '../../data/live-events.js';
import { EVENT_KINDS, EVENT_SIZES, READY_EVENTS, SAID } from '../../data/gm-events.js';
import { gmEventCheck, gmEventEnd, gmEventMake, gmEvents } from '../../session/gm-intents.js';
import { refusalText } from '../intent-words.js';
import { holdAsks } from '../armed-ask.js';

const LANGS = Object.freeze([['en', 'gmevents.lang_en'], ['pt-BR', 'gmevents.lang_pt'], ['pl-PL', 'gmevents.lang_pl']]);
const HOUR = 3600000;
const PACKS = { 'pt-BR': new URL('../../data/text/pt-BR/pack.js', import.meta.url).href, 'pl-PL': new URL('../../data/text/pl-PL/pack.js', import.meta.url).href };

const STATES = new WeakMap();
/* Per account, as the window's own state. A preview and an end being typed stay until the window is left; a question ages as every one does (armed-ask.js). */
const stateOf = (ctx) => {
  if (!STATES.has(ctx.account)) STATES.set(ctx.account, holdAsks('game-master', { tab: 'players', list: null, pending: false, begun: false, ask: null, edit: null, preview: null, said: '' }, { ask: null }, { edit: null, preview: null }));
  return STATES.get(ctx.account);
};
/** Whether the window shows its Events page. */
export const eventsOpen = (ctx) => stateOf(ctx).tab === 'events';

const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };
/* An instant as a datetime-local box writes it, in this computer's zone. */
const boxOf = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
const msOf = (v) => { const ms = v ? new Date(v).getTime() : NaN; return Number.isFinite(ms) ? ms : null; };
const huntName = (id) => (HUNT_INDEX[id] ? HUNT_INDEX[id].name : String(id || ''));
const span = (a, b) => t('gmevents.span', { from: localWhen(Date.parse(a), Date.now()), to: localWhen(Date.parse(b), Date.now()) });

const field = (label, html) => '<label class="ge-field"><span class="ge-label">' + esc(label) + '</span>' + html + '</label>';
const pick = (name, items) => '<select class="hh-select gm-field ' + name + '" data-hs-act="ge-edit">' + items.map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join('') + '</select>';
const words = (name, part, max) => LANGS.map(([code, l]) => '<input class="hh-num gm-field ' + name + '" type="text" maxlength="' + max + '" data-lang="' + code + '" data-hs-act="ge-edit" aria-label="'
  + esc(t(part)) + ', ' + esc(t(l)) + '" placeholder="' + esc(t(l)) + '">').join('');
const button = (act, label, more = '') => '<button type="button" class="hh-tool' + more + '" data-hs-act="' + act + '">' + esc(t(label)) + '</button>';
const head = (label) => '<h3 class="hs-sub">' + esc(t(label)) + '</h3>';

const skeleton = () => '<section class="gm-part">' + head('gmevents.listed') + '<div class="gm-row">' + button('ge-refresh', 'gmevents.refresh') + '</div>'
  + '<ul class="ge-list"></ul><p class="hh-empty ge-none"></p>'
  + '<div class="ge-ask" hidden><p class="ge-ask-words"></p><div class="gm-row"><input class="hh-num gm-field ge-new-end" type="datetime-local" step="60" aria-label="' + esc(t('gmevents.ends')) + '">'
  + '<button type="button" class="hh-tool is-primary" data-hs-act="ge-yes"></button>' + button('ge-no', 'gmevents.back') + '</div></div></section>'
  + '<section class="gm-part ge-form">' + head('gmevents.create')
  + field(t('gmevents.kind'), pick('ge-kind', [['xp_bonus', t('gmevents.kind_xp')], ['ground_finds', t('gmevents.kind_finds')]]))
  + '<div class="ge-ground-row" hidden>' + field(t('gmevents.ground'), pick('ge-ground', OPEN_HUNTS.map((h) => [h.id, huntName(h.id)]).sort((a, b) => a[1].localeCompare(b[1])))) + '</div>'
  + field(t('gmevents.size'), pick('ge-size', EVENT_SIZES.map((n) => [n, '+' + n + '%'])))
  + field(t('gmevents.starts'), '<input class="hh-num gm-field ge-starts" type="datetime-local" step="60" data-hs-act="ge-edit">')
  + '<label class="ge-check"><input type="checkbox" class="ge-now" data-hs-act="ge-edit"> ' + esc(t('gmevents.starts_now')) + '</label>'
  + field(t('gmevents.ends'), '<input class="hh-num gm-field ge-ends" type="datetime-local" step="60" data-hs-act="ge-edit">')
  + '<p class="ge-zone"></p>'
  + field(t('gmevents.name'), pick('ge-ready', READY_EVENTS.map((r) => [r.id, r.name.en]).concat([['own', t('gmevents.name_own')]])))
  + '<div class="ge-own" hidden><div class="gm-row">' + words('ge-name', 'gmevents.name', 40) + '</div></div>'
  + '<div class="ge-field"><span class="ge-label">' + esc(t('gmevents.line')) + '</span></div><div class="ge-stack">' + words('ge-line', 'gmevents.line', 160) + '</div>'
  + '<p class="ge-zone">' + esc(t('gmevents.lang_blank')) + '</p>'
  + '<div class="ge-field"><span class="ge-label">' + esc(t('gmevents.decor')) + '</span></div><div class="gm-row"><label class="ge-check"><input type="checkbox" class="ge-tree" data-hs-act="ge-edit"> ' + esc(t('gmevents.decor_tree'))
  + '</label><label class="ge-check"><input type="checkbox" class="ge-snow" data-hs-act="ge-edit"> ' + esc(t('gmevents.decor_snow')) + '</label></div>'
  + '<div class="gm-row">' + button('ge-preview', 'gmevents.preview') + '</div>'
  + '<div class="ge-preview" hidden><h4 class="ge-label">' + esc(t('gmevents.preview_title')) + '</h4><p class="ge-facts"></p><div class="ge-views"></div>'
  + '<div class="gm-row">' + button('ge-schedule', 'gmevents.schedule', ' is-primary') + '</div></div></section>'
  + '<p class="ge-said" role="status" aria-live="polite"></p>'
  + '<section class="gm-part">' + head('gmevents.calendar') + '<ul class="ge-calendar"></ul></section>'
  + '<section class="gm-part">' + head('gmevents.past') + '<ul class="ge-past"></ul><p class="hh-empty ge-past-none">' + esc(t('gmevents.past_none')) + '</p></section>';

/* ── What the lists say ── */
const bonus = (e) => (e.type === 'xp_bonus' ? t('gmevents.bonus_xp', { pct: (e.pm - 1000) / 10 }) : t('gmevents.bonus_finds', { pct: (e.pm - 1000) / 10, ground: huntName(e.ground) }));
const nameOf = (e) => (e.names && e.names.en) || e.id;
const decorOf = (e) => (e.decor || []).map((d) => t(d === 'tree' ? 'gmevents.decor_tree' : 'gmevents.decor_snow'));
const factsOf = (e) => [bonus(e), span(e.starts, e.ends), ...decorOf(e)].join(' · ');
/* A row of the built-in calendar, by the name players read; its ground is part of the name already. */
function builtIn(e) {
  const row = Object.hasOwn(LIVE_EVENTS, e.id) ? /** @type {any} */ (LIVE_EVENTS[e.id]) : null;
  const name = row ? fill(row.words.name, { ground: row.scope && row.scope[0] !== 'world' ? huntName(row.scope[0]) : '' }) : e.name;
  return name + ' · ' + span(e.starts, e.ends);
}
const plain = (host, items, words_) => rows(host, items, { key: (e, i) => e.id + ':' + e.starts, build: () => element(host.ownerDocument, '<li class="ge-fact"></li>'), patch: (li, e) => { text(li, words_(e)); } });

/** What a refusal of this page's calls says: the box, the language or the event in the way when the server named one. */
export function eventRefusal(r, cs) {
  const at = { field: t(r.part === 'said' ? 'gmevents.line' : 'gmevents.name'), lang: t((LANGS.find(([c]) => c === r.lang) || LANGS[0])[1]), min: r.min, max: r.max };
  switch (r.error) {
    case 'bad_event_type': return t('gmevents.no_type');
    case 'bad_event_size': return t('gmevents.no_size');
    case 'bad_event_ground': return t('gmevents.no_ground');
    case 'event_off': return t('gmevents.no_switch');
    case 'words_short': return t('gmevents.words_short', at);
    case 'words_long': return t('gmevents.words_long', at);
    case 'bad_marks': case 'bad_words': return t('gmevents.words_marks', at);
    case 'blocked_words': return t('gmevents.words_blocked', at);
    case 'event_start_past': return t('gmevents.start_past');
    case 'event_start_far': return t('gmevents.start_far', { days: 90 });
    case 'event_too_short': return t('gmevents.too_short');
    case 'event_too_long': return t('gmevents.too_long');
    case 'event_clash': return r.with ? t('gmevents.clash', { name: r.with.name, span: span(r.with.starts, r.with.ends) }) : refusalText(r, cs);
    case 'too_many_events': return t('gmevents.too_many');
    case 'no_event': return t('gmevents.gone');
    case 'event_over': return t('gmevents.over');
    case 'event_end_past': return t('gmevents.end_past');
    default: return refusalText(r, cs);
  }
}

/* ── The preview: the sentences players will read, in each language ── */
/** [{ lang, title, chip, soon, chat: [..] }] of a checked event; `src` a language's English → text map (null in English). Pure. */
export function previewOf(e, code, src, nowMs) {
  const say = (en) => (src && Object.hasOwn(src, en) ? src[en] : en);
  const said = SAID[e.type], own = (w) => (w && (w[code] || w.en)) || '';
  const length = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m / 60) % 24, r = m % 60;
    return d ? fill(say(h ? '{d}d {h}h' : '{d}d'), { d, h }) : fill(say(h && r ? '{h}h {m}m' : h ? '{h}h' : '{m}m'), { h, m: r }); };
  const from = Date.parse(e.starts), to = Date.parse(e.ends), name = own(e.names), ground = e.ground ? say(huntName(e.ground)) : '';
  const vars = { name, event: name, pct: (e.pm - 1000) / 10, ground, hunt: ground, start: length(from - nowMs), end: length(to - from), left: length(to - from), said: own(e.said) };
  const put = (en) => fill(say(en), vars);
  return { code, name, chip: put(said.chip), soon: put(said.soon), on: put(said.on), chat: [put(said.chat)].concat(vars.said ? [put(SAID.line)] : []) };
}
async function views(e) {
  const now = Date.now(), packs = await Promise.all(['pt-BR', 'pl-PL'].map((c) => lateImport(PACKS[c])));
  return [previewOf(e, 'en', null, now)].concat(['pt-BR', 'pl-PL'].map((c, i) => previewOf(e, c, packs[i].PACK.src, now)));
}
const row = (label, v) => '<div class="ge-row"><dt>' + esc(t(label)) + '</dt><dd>' + esc(v) + '</dd></div>';
const viewHtml = (v) => '<dl class="ge-view"><h5 class="ge-label">' + esc(t((LANGS.find(([c]) => c === v.code) || LANGS[0])[1])) + '</h5>' + row('gmevents.name', v.name) + row('gmevents.preview_on', v.chip)
  + row('gmevents.preview_soon', v.soon) + row('gmevents.preview_tip', v.on) + v.chat.map((c) => row('gmevents.preview_chat', c)).join('') + '</dl>';

/* ── The page ── */
export function patchEvents(root, ctx) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (!root.firstChild) {
    root.innerHTML = skeleton();
    /* tomorrow at noon for two days, as a start: no box is ever empty */
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(12, 0, 0, 0);
    $('.ge-starts').value = boxOf(d.getTime()); $('.ge-ends').value = boxOf(d.getTime() + 48 * HOUR); $('.ge-size').value = '25';
    text($('.ge-zone'), t('gmevents.zone', { zone: zone() }));
  }
  if (!st.list && !st.pending && !st.begun) { st.begun = true; run(root, ctx, (s) => read(ctx, s)); return; }
  const list = st.list || { events: [], past: [], calendar: [] };
  rows($('.ge-list'), list.events, {
    key: (e) => e.id,
    build: (e) => element(ctx.doc, '<li class="ge-event"><p class="ge-title"><b class="ge-name-is"></b> <span class="ge-state"></span></p><p class="ge-facts-is"></p><div class="gm-row">'
      + '<button type="button" class="hh-tool ge-stop" data-hs-act="ge-stop" data-id="' + esc(e.id) + '"></button><button type="button" class="hh-tool" data-hs-act="ge-move" data-id="' + esc(e.id) + '">' + esc(t('gmevents.move')) + '</button></div></li>'),
    patch: (li, e) => {
      const q = (c) => li.querySelector(c);
      text(q('.ge-name-is'), nameOf(e)); text(q('.ge-state'), t('gmevents.state_' + e.state)); cls(q('.ge-state'), 'is-on', e.state === 'on');
      text(q('.ge-facts-is'), factsOf(e)); text(q('.ge-stop'), t(e.state === 'on' ? 'gmevents.stop' : 'gmevents.cancel'));
      for (const b of li.querySelectorAll('button')) prop(b, 'disabled', st.pending);
    },
  });
  text($('.ge-none'), st.list ? t('gmevents.none') : st.pending ? t('gmevents.reading') : '');
  cls($('.ge-none'), 'is-on', !list.events.length);
  plain($('.ge-calendar'), list.calendar, builtIn);
  plain($('.ge-past'), list.past, (e) => nameOf(e) + ' · ' + t('gmevents.state_' + e.state) + ' · ' + factsOf(e));
  cls($('.ge-past-none'), 'is-on', !!st.list && !list.past.length);
  const a = st.ask || st.edit;
  attr($('.ge-ask'), 'hidden', a ? null : '');
  if (a) { text($('.ge-ask-words'), a.ask); text($('[data-hs-act="ge-yes"]'), a.yes); attr($('.ge-new-end'), 'hidden', st.ask ? '' : null); }
  attr($('.ge-ground-row'), 'hidden', $('.ge-kind').value === 'ground_finds' ? null : '');
  attr($('.ge-own'), 'hidden', $('.ge-ready').value === 'own' ? null : '');
  prop($('.ge-starts'), 'disabled', $('.ge-now').checked);
  const p = st.preview;
  attr($('.ge-preview'), 'hidden', p ? null : '');
  if (p && p.drawn !== $('.ge-views')) { p.drawn = $('.ge-views'); text($('.ge-facts'), factsOf(p.event)); $('.ge-views').innerHTML = p.views.map(viewHtml).join(''); }
  for (const b of ['ge-refresh', 'ge-yes', 'ge-preview', 'ge-schedule']) prop($('[data-hs-act="' + b + '"]'), 'disabled', st.pending);
  text($('.ge-said'), st.said);
}

/* One ask at a time: every button is off until the server answers. */
async function run(root, ctx, go) {
  const st = stateOf(ctx);
  if (st.pending) return;
  st.pending = true; st.said = '';
  patchEvents(root, ctx);
  try { await go(st); } finally { st.pending = false; if (root.isConnected) patchEvents(root, ctx); }
}
const refused = (ctx, st, r) => { st.said = eventRefusal(r, ctx.character); };
async function read(ctx, st) {
  const r = await gmEvents(ctx.account);
  if (r.ok) st.list = { events: r.events || [], past: r.past || [], calendar: r.calendar || [] }; else refused(ctx, st, r);
}

/* The form as it stands, or null (and why) when a time is missing. */
function formOf(root, st) {
  const $ = (q) => root.querySelector(q), now = $('.ge-now').checked, starts = now ? null : msOf($('.ge-starts').value), ends = msOf($('.ge-ends').value);
  if ((!now && starts === null) || ends === null) { st.said = t('gmevents.need_times'); return null; }
  const typed = (q) => Object.fromEntries([...root.querySelectorAll(q)].map((i) => [i.getAttribute('data-lang'), i.value.trim()]).filter(([, v]) => v));
  const ready = READY_EVENTS.find((r) => r.id === $('.ge-ready').value), line = typed('.ge-line'), type = EVENT_KINDS.find((k) => k === $('.ge-kind').value) || EVENT_KINDS[0];
  return { type, pm: 1000 + Number($('.ge-size').value) * 10, ground: type === 'ground_finds' ? $('.ge-ground').value : null,
    starts: starts === null ? null : new Date(starts).toISOString(), ends: new Date(ends).toISOString(), name: ready ? ready.name : typed('.ge-name'),
    said: Object.keys(line).length ? line : null, decor: [['tree', '.ge-tree'], ['snow', '.ge-snow']].filter(([, q]) => $(q).checked).map(([d]) => d) };
}

/** One press, or a box changed. `btn` is the control. */
export function actEvents(ctx, root, action, ev, btn) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q);
  if (action === 'ge-edit') {
    if (ev.type !== 'change' || st.pending) return false;
    /* a ready name brings its own line, in every language */
    if (btn.classList.contains('ge-ready')) { const r = READY_EVENTS.find((x) => x.id === btn.value); if (r && r.said) for (const i of root.querySelectorAll('.ge-line')) i.value = r.said[i.getAttribute('data-lang')] || ''; }
    st.preview = null; st.said = '';
    patchEvents(root, ctx);
    return false;
  }
  if (ev.type !== 'click') return false;
  const event = st.list ? st.list.events.find((e) => e.id === btn.getAttribute('data-id')) : null;
  if (action === 'ge-stop' && event) {
    const on = event.state === 'on';
    st.edit = null;
    st.ask = { id: event.id, ask: t(on ? 'gmevents.stop_ask' : 'gmevents.cancel_ask', { name: nameOf(event) }), yes: t(on ? 'gmevents.stop' : 'gmevents.cancel'), done: on ? 'gmevents.stopped' : 'gmevents.canceled' };
    st.said = ''; patchEvents(root, ctx); return false;
  }
  if (action === 'ge-move' && event) {
    st.ask = null;
    st.edit = { id: event.id, ask: t('gmevents.move_ask', { name: nameOf(event) }), yes: t('gmevents.move'), done: 'gmevents.moved' };
    $('.ge-new-end').value = boxOf(Date.parse(event.ends)); st.said = ''; patchEvents(root, ctx); return false;
  }
  if (action === 'ge-no') { st.ask = null; st.edit = null; patchEvents(root, ctx); return false; }
  const go = {
    'ge-refresh': (s) => read(ctx, s),
    'ge-preview': async (s) => {
      const form = formOf(root, s);
      s.preview = null;
      if (!form) return;
      const r = await gmEventCheck(ctx.account, form);
      if (!r.ok) { refused(ctx, s, r); return; }
      try { s.preview = { form, event: r.event, views: await views(r.event), drawn: null }; } catch { s.said = t('gmevents.preview_failed'); }
    },
    'ge-schedule': async (s) => {
      if (!s.preview) return;
      const r = await gmEventMake(ctx.account, s.preview.form);
      if (!r.ok) { refused(ctx, s, r); return; }
      s.preview = null;
      await read(ctx, s);
      if (!s.said) s.said = t('gmevents.scheduled');
    },
    'ge-yes': async (s) => {
      const a = s.ask || s.edit, move = !!a && a === s.edit, ends = move ? msOf($('.ge-new-end').value) : null;
      if (!a) return;
      if (move && ends === null) { s.said = t('gmevents.need_times'); return; }
      const r = await gmEventEnd(ctx.account, a.id, move ? new Date(ends).toISOString() : null);
      if (!r.ok) { refused(ctx, s, r); return; }
      s.ask = null; s.edit = null;
      await read(ctx, s);
      if (!s.said) s.said = t(a.done);
    },
  }[action];
  if (go) run(root, ctx, go);
  return false;
}

/** The window's own tab strip: [Players][Events]. */
export const TABS_HTML = () => '<div class="hw-tabs" role="tablist">' + ['players', 'events'].map((k) => '<button type="button" role="tab" class="hw-tab" data-hs-act="gm-tab" data-tab="' + k + '" aria-selected="false">'
  + esc(t('gmevents.tab_' + k)) + '</button>').join('') + '</div>';
export function pickTab(ctx, tab) { stateOf(ctx).tab = tab === 'events' ? 'events' : 'players'; }
