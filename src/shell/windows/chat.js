// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/chat.js — THE CHAT WINDOW: CHANNEL TABS, WHISPERS, THE COMBAT LOG.
//
// THE LAYOUT (Tyler 2026-12-20: "the chat menu is clunky ... take layouts from other games that do it successfully"): an MMO's chat
// box, not a dialog. No title band: the tab strip IS the top edge (it drags the box; its × closes it), the World shows through the
// plate until the pointer or the caret is in it, any edge but the bottom-left corner resizes it (src/shell/window-sizes.js), and the
// field says where a line goes on a coloured channel button at its left.
// Tabs are the rows of src/data/chat-channels.js (All, Global, Trade, Party while in
// a party, Clan while in a clan, System, Combat) plus one per open whisper conversation; each tab but
// All and Combat carries an unread dot. ALL is every channel in time order, each line marked with its channel (its colour, its word),
// and it sends to the channel on the field's button (a party's talk in a party, else Global; a press moves it on, /g /t /p /c too). A line reads  HH:MM  Name [level ◆role]: body
// with the name coloured by its role (the role is roleForWeapon over the
// server's weapon and pick, src/social/chat-lines.js). Item links show the
// catalogue name in its rarity and open the shared item tooltip
// (./item-tip.js). A name opens the player menu (src/shell/context-menu.js),
// on a click as on a right-click.
//
// Lines come from the account's social side (ctx.account.social: ChatStore,
// WhisperStore) and are only ever APPENDED: one keyed list per tab, built once,
// so a line already drawn is never redrawn; only its speaker's name is patched
// (a rename shows at the next read). A list stays at the bottom unless
// the player scrolled up; then a "New messages" pill brings them down.
//
// THE INPUT: its placeholder says who you are talking to. Enter sends (ONE
// rpc; Send stays off until the server answers), Esc leaves the field. The
// field never swallows a key: whether a key belongs to it is the one rule,
// keyBelongsToField (src/utils/dom.js), which the World and the window keys
// read too — so W types while the field has focus and walks once it is left.
// The field takes the caret only when the player asked for Chat (a press, or
// Enter while it is open: window-manager.js takeCaret); Chat open at start
// (src/shell/start-open.js) leaves the caret in the World.
// ════════════════════════════════════════════════════════════════════════
import { CHAT_TABS, WHISPER, SLOW_MODE_WORDS, COMMAND_WORDS, ALL_SOURCES, ALL_SEND, CHANNEL_MARK } from '../../data/chat-channels.js';
import { chatCommand } from '../../social/chat-commands.js';
import { refusalWords } from '../intent-words.js';
import { ROLE_GLYPH } from '../../data/hunt-hud.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { isWhisperTab } from '../../social/whispers.js';
import { linkLabel } from '../../social/chat-lines.js';
import { combatHtml, patchCombat, actCombat, keepPinned, isPinned } from './chat-combat.js';
import { crierButtonHtml, crierBarHtml, crierMarkHtml, patchCrier, actCrier } from './chat-crier-door.js';
import { showTip, hideTip } from './item-tip.js';
import { standingOf } from '../item-standing.js';
import { pieceName } from '../piece-words.js';
import { glyphSvg } from '../launcher.js';
import { keylessOn, withoutKeys } from '../key-words.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { escapeHtml as esc, keyBelongsToField } from '../../utils/dom.js';
import { playerTargetOf } from '../context-menu.js';
import { linkHtml } from '../goto.js';
import { t } from '../../render/player-text.js';

const STATE = new WeakMap();
const ROW = Object.freeze(Object.fromEntries(CHAT_TABS.map((tt) => [tt.id, tt])));
const stateOf = (body) => { let s = STATE.get(body); if (!s) { s = { tab: null, sending: false, msg: '', rev: -1 }; STATE.set(body, s); } return s; };
const SENDS = Object.freeze(CHAT_TABS.filter((tt) => tt.send).map((tt) => tt.id));
const socialOf = (ctx) => (ctx.account && ctx.account.social) || null;

/** The tabs on show now: [{ id, label, unread }]. */
function tabsOf(social) {
  if (!social) return [{ id: 'combat', label: ROW.combat.label, unread: 0 }];
  /** @type {Array<{id: string, label: string, unread: number, whisper?: boolean}>} */
  const out = CHAT_TABS.filter((tt) => tt.tab !== false && social.chat.shows(tt.id))
    .map((tt) => ({ id: tt.id, label: tt.label, unread: tt.unread === false ? 0 : social.chat.unread(tt.id) }));
  for (const c of social.whispers.conversations()) out.push({ id: c.tab, label: c.name, unread: c.unread, whisper: true });
  return out;
}

/** The skeleton (built once). The tab strip is the box's top edge: it drags the box (data-hs-drag, src/shell/shell.js) and its × closes it. */
export function renderChat(ctx) {
  return '<div class="hc-chat ph-mask">'
    /* the box's mark at the strip's head: the chat glyph, its name for a reader (a bare window keeps one headline: tests/window-rules.mjs) */
    + '<div class="hc-bar" data-hs-drag="chat"><h2 class="hc-head" data-hs-title>' + glyphSvg(ctx.glyphs, 'uiChat') + '<span class="hc-head-name">' + t('social.chat') + '</span></h2>'
    + '<div class="hc-tabs" role="tablist" aria-label="' + t('social.channels') + '"></div>'
    + '<button type="button" class="hc-shut" data-hs-close="chat" aria-label="' + t('social.close_chat') + '" title="' + t('social.close_chat') + '">×</button></div>'
    + '<div class="hc-pane is-talk"><div class="hc-logs"></div>'
    + '<button type="button" class="hc-pill" data-hs-act="to-bottom" hidden>' + t('social.new_messages') + '</button>'
    + '<p class="hh-empty hc-none is-talk"></p></div>'
    + '<div class="hc-pane is-combat">' + combatHtml() + '</div>'
    + '<div class="hc-input"><button type="button" class="hc-to" data-hs-act="to"></button><input type="text" class="hc-field" data-hs-act="draft" maxlength="240" autocomplete="off" enterkeyhint="send" aria-label="' + t('social.message') + '">'
    + crierButtonHtml() + '<button type="button" class="hh-tool hc-send" data-hs-act="send">' + t('social.send') + '</button></div>'
    + crierBarHtml()
    + '<p class="hc-msg" role="status" aria-live="polite"></p></div>';
}

function tabEl(doc, tt) {
  return element(doc, '<span class="hc-tab' + (tt.whisper ? ' is-whisper' : '') + '" role="presentation">'
    + '<button type="button" role="tab" class="ha-tab" data-hs-act="tab" data-tab="' + esc(tt.id) + '"><span class="hc-tab-label"></span><i class="hc-dot" aria-hidden="true"></i></button>'
    + (tt.whisper ? '<button type="button" class="hc-x" data-hs-act="close-tab" data-tab="' + esc(tt.id) + '" aria-label="' + t('social.close_this_conversation') + '">×</button>' : '')
    + '</span>');
}

function partsHtml(parts) {
  return parts.map((p) => {
    /* a townsperson's "take me there" (src/shell/goto.js: the shell's one click handler follows it) */
    if (p.goto) return linkHtml(p.text, p.goto);
    if (!p.item) return esc(p.text);
    /* a Rare or Signature link in its frame's colour, the rest in stone (src/shell/item-standing.js). A dropped piece's notice
       (1207-piece-drop-notice.sql) names the piece: its own name (a Signature's), its frame, and its card on a press (data-piece) */
    const std = standingOf(p.piece || p.item);
    return '<button type="button" class="hc-link' + (std ? ' is-' + std : '') + '" data-hs-act="link" data-item="' + esc(p.item) + '"'
      + (p.piece ? ' data-piece="' + esc(JSON.stringify(p.piece)) + '"' : '') + '>' + esc(p.piece ? '[' + pieceName(p.piece) + ']' : linkLabel(p.item)) + '</button>';
  }).join('');
}

/* A piece link's card: the piece the notice named (its standing, Traits or Signature, as chat-lines.js partsOf read the line), so the
   card reads as the piece and not its plain base; {} for any other link. */
function linkPieceOf(el) {
  const raw = el.getAttribute('data-piece');
  if (!raw) return {};
  try { const piece = JSON.parse(raw); return piece && typeof piece === 'object' ? { piece } : {}; } catch { return {}; }
}

/* The server's line a name was pressed on, for the menu's Report (1326-player-reports.sql): its id and whether it is a whisper. A line
   this page made itself carries no server id, and none. */
const LINE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lineAttrs = (l) => (typeof l.id === 'string' && LINE_ID.test(l.id) && l.fromId
  ? ' data-hs-line="' + esc(l.id) + '" data-hs-line-kind="' + (l.toId ? 'whisper' : 'chat') + '"' : '');

/* A line's channel mark on All: its word in its channel's ink (CHANNEL_MARK); '' on a channel's own tab. Global's lines go unmarked: they are
   the room's own talk, so every other channel's word stands out (an MMO's main tab reads the same way). */
const markHtml = (ch) => (ch && ch !== 'global' && CHANNEL_MARK[ch] ? '<span class="hc-ch is-' + CHANNEL_MARK[ch].tone + '">' + esc(CHANNEL_MARK[ch].mark) + '</span> ' : '');

/** One line's element, written once: [channel] time, name [level role], body. `ch`: the channel it came from, on All. */
function lineEl(ctx, l, ch) {
  const on = ch ? ' in-' + CHANNEL_MARK[ch].tone : '', mark = markHtml(ch);
  if (l.system) return element(ctx.doc, '<li class="hc-line is-system' + on + '"><time class="hc-time">' + esc(l.time) + '</time> ' + mark + '<span class="hc-body">' + partsHtml(l.parts) + '</span></li>');
  /* a townsperson (a town crier, src/shell/town-criers.js): named, no level, no player menu */
  if (l.npc) return element(ctx.doc, '<li class="hc-line is-npc' + on + '"><time class="hc-time">' + esc(l.time) + '</time> ' + mark + '<span class="hc-npc">' + esc(l.name) + '</span>: <span class="hc-body">' + partsHtml(l.parts) + '</span></li>');
  const role = l.role && HUNT_ROLES[l.role] ? l.role : null;
  const tag = (l.level !== null || role)
    ? ' <span class="hc-tag">[' + (l.level !== null ? esc(l.level) : '') + (role ? '<span class="hc-role" title="' + esc(HUNT_ROLES[role].label) + '">' + glyphSvg(ctx.glyphs, ROLE_GLYPH[role] || 'uiPeople') + '</span>' : '') + ']</span>'
    : '';
  const who = '<button type="button" class="hc-name' + (role ? ' is-' + esc(role) : '') + '" data-hs-act="name" data-hs-player'
    + (l.fromId ? ' data-hs-player-id="' + esc(l.fromId) + '"' : '') + ' data-hs-player-name="' + esc(l.name) + '"'
    + (l.slot !== null ? ' data-hs-player-slot="' + esc(l.slot) + '"' : '') + lineAttrs(l) + '>' + esc(l.name) + '</button>';
  const title = l.title ? ' <span class="hc-title">' + esc(l.title) + '</span>' : '';
  return element(ctx.doc, '<li class="hc-line' + (l.crier ? ' is-crier' : '') + on + '">' + (l.crier ? crierMarkHtml() + ' ' : '') + '<time class="hc-time">' + esc(l.time) + '</time> ' + mark + who + title + tag + ': <span class="hc-body">' + partsHtml(l.parts) + '</span></li>');
}

/* A drawn line keeps its words; only the speaker's NAME follows the server's row (hr_chat_row / hr_whisper_row render
   the hero's current name), so a rename reaches lines already on screen at the next read. */
function patchName(el, l) {
  const b = !l || l.system ? null : el.querySelector('.hc-name');
  if (!b || b.getAttribute('data-hs-player-name') === l.name) return;
  attr(b, 'data-hs-player-name', l.name);
  text(b, l.name);
}

/* The keyed list for one tab, made the first time it is shown. */
function logOf(body, tab) {
  const box = body.querySelector('.hc-logs');
  let list = Array.from(box.children).find((el) => el.getAttribute('data-log') === tab);
  if (!list) {
    list = body.ownerDocument.createElement('ol');
    list.className = 'hc-log is-talk';
    list.setAttribute('data-log', tab);
    list.setAttribute('aria-live', 'polite');
    box.appendChild(list);
    keepPinned(list);
  }
  return list;
}

/** THE TAB CHAT SHOWS: the tab on screen, the last one picked, then All. Each party the server names for the viewed hero
    (`social.chat.party`; a hero joined or switched to) points All's field at the party (friends playthrough 2026-12-13 F13: inside a
    party it opened on "Message everyone..."), and a party left points it back. Pure but for the party it marks seen and the field's
    channel on `social`. */
export function openTabOf(tabs, social, current) {
  const has = (id) => tabs.some((tt) => tt.id === id), party = social.chat.party || null;
  if (party !== (social.chatParty || null)) { social.chatParty = party; social.chatTo = null; }
  if (has(current)) return current;
  return social.chatTab && has(social.chatTab) ? social.chatTab : 'all';
}

/** WHERE ALL'S FIELD SENDS: the channel the player picked while the hero can still speak there, else the first of ALL_SEND it can. Pure
    but for the pick it forgets on `social`. */
export function allSendOf(social) {
  const can = (id) => SENDS.includes(id) && social.chat.shows(id);
  if (social.chatTo && !can(social.chatTo)) social.chatTo = null;
  return social.chatTo || ALL_SEND.find(can) || 'global';
}

/** All's lines: every talk tab's and every open conversation's, in time order (a tie keeps the channels' order). [{ l, ch }]. Pure. */
export function allLinesOf(social) {
  const out = [];
  for (const id of ALL_SOURCES) if (social.chat.shows(id)) for (const l of social.chat.lines(id)) out.push({ l, ch: id });
  for (const c of social.whispers.conversations()) for (const l of social.whispers.lines(c.tab)) out.push({ l, ch: 'whisper' });
  /* a stable sort: a tie keeps the channels' order */
  return out.map((x, i) => ({ x, i })).sort((a, b) => (a.x.l.at - b.x.l.at) || (a.i - b.i)).map((y) => y.x);
}

renderChat.patch = function patchChat(body, ctx) {
  const st = stateOf(body);
  const social = socialOf(ctx);
  const tabs = tabsOf(social);
  st.tab = social ? openTabOf(tabs, social, st.tab) : tabs.some((tt) => tt.id === st.tab) ? st.tab : 'combat';
  if (social && social.wanted) { st.tab = social.wanted; social.wanted = null; }
  if (social) social.chatTab = st.tab;
  const tab = st.tab;
  rows(body.querySelector('.hc-tabs'), tabs, {
    key: (tt) => tt.id,
    build: (tt) => tabEl(ctx.doc, tt),
    patch: (el, tt) => {
      const b = el.firstElementChild;
      text(b.querySelector('.hc-tab-label'), tt.label);
      attr(b, 'aria-selected', String(tt.id === tab));
      cls(b, 'is-unread', tt.unread > 0 && tt.id !== tab);
      attr(b, 'aria-label', tt.label + (tt.unread > 0 && tt.id !== tab ? t('social.unread', { unread: tt.unread }) : ''));
    },
  });
  const combat = tab === 'combat';
  cls(body.querySelector('.hc-pane.is-combat'), 'is-on', combat);
  cls(body.querySelector('.hc-pane.is-talk'), 'is-on', !combat);
  patchCombat(body.querySelector('.hc-pane.is-combat'), ctx);
  if (!combat && social) patchTalk(body, ctx, social, st);
  patchInput(body, ctx, social, st);
  patchCrier(body, ctx, !!social && sendTabOf(social, tab) === 'global');
};

/* The tab a line typed now goes to: All's picked channel, else the tab on screen. */
const sendTabOf = (social, tab) => (ROW[tab] && ROW[tab].merge && social ? allSendOf(social) : tab);

function patchTalk(body, ctx, social, st) {
  const tab = st.tab;
  const whisper = isWhisperTab(tab), all = !!(ROW[tab] && ROW[tab].merge);
  /* a channel's own tab draws its lines bare; All draws each with its channel's mark (keyed by channel too: a whisper's id is another table's) */
  const lines = all ? allLinesOf(social) : (whisper ? social.whispers.lines(tab) : social.chat.lines(tab)).map((l) => ({ l, ch: null }));
  for (const el of body.querySelectorAll('.hc-log.is-talk')) cls(el, 'is-on', el.getAttribute('data-log') === tab);
  const list = logOf(body, tab);
  cls(list, 'is-on', true);
  const atBottom = isPinned(list);
  const before = list.childElementCount;
  rows(list, lines, { key: (x) => (x.ch ? x.ch + ':' : '') + x.l.id, build: (x) => lineEl(ctx, x.l, x.ch), patch: (el, x) => patchName(el, x.l) });
  const added = list.childElementCount > before;
  const pill = body.querySelector('.hc-pill');
  if (atBottom || st.jump) { list.scrollTop = list.scrollHeight; st.jump = false; prop(pill, 'hidden', true); }
  else if (added) prop(pill, 'hidden', false);
  const none = body.querySelector('.hc-none.is-talk');
  text(none, lines.length ? '' : social.chat.loading ? t('social.loading_chat') : t('social.no_messages_yet'));
  cls(none, 'is-on', !lines.length);
  social.chat.view(whisper ? null : tab, true);
  social.whispers.view(whisper ? tab : null, true);
}

/* THE FIELD'S CHANNEL BUTTON: where a line goes, in that channel's ink. On All a press moves it to the next channel the hero can speak in;
   on a channel's own tab it only says so. */
function patchTo(body, social, st) {
  const to = body.querySelector('.hc-to');
  const all = !!(ROW[st.tab] && ROW[st.tab].merge);
  const ch = isWhisperTab(st.tab) ? 'whisper' : social ? sendTabOf(social, st.tab) : null;
  const mark = ch && CHANNEL_MARK[ch];
  prop(to, 'hidden', !mark);
  if (!mark) return;
  text(to, mark.mark);
  attr(to, 'data-tone', mark.tone);
  prop(to, 'disabled', !all);
  attr(to, 'title', all ? t('social.talking_in_press_to_change', { channel: mark.mark }) : t('social.talking_in', { channel: mark.mark }));
  attr(to, 'aria-label', all ? t('social.talking_in_press_to_change', { channel: mark.mark }) : t('social.talking_in', { channel: mark.mark }));
}

function patchInput(body, ctx, social, st) {
  const field = body.querySelector('.hc-field');
  const send = body.querySelector('.hc-send');
  const whisper = isWhisperTab(st.tab);
  const row = ROW[sendTabOf(social, st.tab)];
  const can = !!social && (whisper || !!(row && row.send));
  const place = whisper ? WHISPER.placeholder(t('social.s_player', { name: social.whispers.nameOf(st.tab) })) : row ? row.placeholder : '';
  patchTo(body, social, st);
  attr(field, 'placeholder', place);
  attr(field, 'aria-label', place);
  prop(field, 'disabled', !can);
  prop(send, 'disabled', !can || st.sending);
  /* "No player by that name" stood after her whisper came in (QA pass 14): a conversation with that name now says she is there */
  const named = st.missing && social ? st.missing.toLowerCase() : null;
  if (named && social.whispers.known().some((p) => String(p.name).toLowerCase() === named)) { st.missing = null; st.msg = ''; }
  text(body.querySelector('.hc-msg'), st.msg);
  if (social && social.chat.draft.rev !== st.rev) { st.rev = social.chat.draft.rev; prop(field, 'value', social.chat.draft.text); }
  /* the caret comes when the player asked for Chat (a press, or Enter on it open: window-manager.js takeCaret), never when
     the shell opened it at start, so the World's keys and the window keys still work for a player who has not typed */
  if (ctx.wm.takeCaret('chat') && can && !ctx.isPhone() && field.ownerDocument.activeElement !== field) field.focus({ preventScroll: true });
}

async function doSend(ctx, body, st) {
  const social = socialOf(ctx);
  const field = body.querySelector('.hc-field');
  if (!social || st.sending) return;
  const textNow = field.value;
  if (!textNow.trim()) { field.blur(); return; }
  st.sending = true;
  st.msg = '';
  renderChat.patch(body, ctx);
  /* a '/' line is a command, never a chat line (QA pass 7: '/w Name msg' went out on Global) */
  const cmd = chatCommand(textNow, social.whispers.known().concat(social.friends.friends()));
  const refuse = (why) => { const w = COMMAND_WORDS[why]; st.sending = false; st.msg = keylessOn(ctx) ? withoutKeys(w) : w; renderChat.patch(body, ctx); };
  if (cmd && cmd.kind === 'refuse') { refuse(cmd.error); return; }
  /* /g /t /p /c: words go to that channel once; alone, All's field points there (a channel's own tab goes to that tab) */
  const chan = cmd && cmd.kind === 'channel' ? cmd : null;
  if (chan && !social.chat.shows(chan.channel)) { refuse('channel_closed'); return; }
  if (chan && !chan.body) {
    st.sending = false;
    /* on All, or for a channel with no tab of its own (Global), All's field points there; else that channel's tab opens */
    if ((ROW[st.tab] && ROW[st.tab].merge) || ROW[chan.channel].tab === false) { social.chatTo = chan.channel; st.tab = 'all'; st.jump = true; }
    else { st.tab = chan.channel; st.jump = true; }
    social.chat.draft = { text: '', links: [], rev: social.chat.draft.rev + 1 };
    renderChat.patch(body, ctx);
    return;
  }
  const wh = cmd && cmd.kind === 'whisper' ? cmd : null;
  /* a name no conversation or friend holds goes to the server as a name, and its answer opens the conversation (chat-commands.js) */
  const tab = wh && wh.id ? social.whispers.open(wh.id, wh.name) : wh ? null : chan ? chan.channel : sendTabOf(social, st.tab);
  if (wh && wh.id && !tab) { refuse('whisper_unknown'); return; }
  if (tab && wh && !(ROW[st.tab] && ROW[st.tab].merge)) st.tab = tab;
  const store = isWhisperTab(tab) ? social.whispers : social.chat;
  const r = wh && !wh.id ? await social.whispers.sendName(wh.name, wh.body) : await store.send(tab, wh ? wh.body : chan ? chan.body : textNow, wh ? [] : social.chat.draft.links);
  st.sending = false;
  /* a "no player" note goes once the conversation proves that player exists (patchInput) */
  st.missing = !r.ok && wh ? wh.name : null;
  /* on All a whisper's answer stays on All (its line shows there, marked); elsewhere it opens the conversation */
  if (r.ok && r.tab && !(ROW[st.tab] && ROW[st.tab].merge)) st.tab = r.tab;
  if (r.ok) { social.chat.draft = { text: '', links: [], rev: social.chat.draft.rev + 1 }; st.jump = true; }
  else st.msg = r.error === 'slow_mode' && Number.isSafeInteger(r.waitS) ? SLOW_MODE_WORDS.wait(r.waitS)
    : r.error === 'trade_wait' && Number.isSafeInteger(r.waitS) ? SLOW_MODE_WORDS.trade(r.waitS) : refusalWords(r.error, 'chat');
  renderChat.patch(body, ctx);
}

renderChat.events = Object.freeze(['keydown', 'input', 'mouseover', 'mouseout']);

renderChat.act = function actChat(ctx, body, action, ev, tt) {
  const st = stateOf(body);
  const social = socialOf(ctx);
  const type = ev.type;
  if (actCombat(ctx, body.querySelector('.hc-pane.is-combat'), action, ev, tt)) return true;
  if (action === 'draft') {
    if (type === 'input' && social) { social.chat.setDraft(tt.value); st.msg = ''; return false; }
    if (type === 'keydown' && !keyBelongsToField(tt, ev.key)) return false;   // the one key rule (src/utils/dom.js)
    if (type === 'keydown' && ev.key === 'Enter' && !ev.isComposing) { doSend(ctx, body, st); return true; }
    if (type === 'keydown' && ev.key === 'Escape') { tt.blur(); return true; }
    return false;
  }
  if (action === 'link') {
    const id = tt.getAttribute('data-item');
    if (type === 'mouseover' || type === 'click') showTip(ctx.doc, tt, id, linkPieceOf(tt));
    else if (type === 'mouseout') hideTip(ctx.doc);
    return type === 'click';
  }
  if (type !== 'click') return false;
  if (actCrier(ctx, body, action, ev)) return true;
  if (action === 'tab') { st.tab = tt.getAttribute('data-tab'); st.msg = ''; st.jump = true; renderChat.patch(body, ctx); return true; }
  if (action === 'close-tab' && social) { social.whispers.close(tt.getAttribute('data-tab')); renderChat.patch(body, ctx); return true; }
  if (action === 'send') { doSend(ctx, body, st); return true; }
  if (action === 'to' && social && ROW[st.tab] && ROW[st.tab].merge) {
    const can = SENDS.filter((id) => social.chat.shows(id)), now = allSendOf(social);
    social.chatTo = can[(can.indexOf(now) + 1) % can.length] || now;
    renderChat.patch(body, ctx);
    return true;
  }
  if (action === 'to-bottom') { st.jump = true; renderChat.patch(body, ctx); return true; }
  if (action === 'name' && ctx.menu) {
    const r = tt.getBoundingClientRect();
    ctx.menu.open(playerTargetOf(tt), { x: r.left, y: r.bottom + 2 });
    return true;
  }
  return false;
};
