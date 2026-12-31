// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/chat.js — THE CHAT WINDOW: CHANNEL TABS, WHISPERS, THE COMBAT LOG.
//
// Tabs are the rows of src/data/chat-channels.js (Global, Local, Party while in
// a party, System, Combat) plus one per open whisper conversation; each tab but
// Combat carries an unread dot. A line reads  HH:MM  Name [level ◆role]: body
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
import { CHAT_TABS, CRIER, WHISPER, SLOW_MODE_WORDS, COMMAND_WORDS } from '../../data/chat-channels.js';
import { chatCommand } from '../../social/chat-commands.js';
import { refusalWords } from '../intent-words.js';
import { ROLE_GLYPH } from '../../data/hunt-hud.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { isWhisperTab } from '../../social/whispers.js';
import { HIDDEN_TAB, roomLines, shownTab, talksOf } from '../private-chat.js';
import { streamerOn } from '../../render/streamer.js';
import { drawnParts, linkLabel, partsAt } from '../../social/chat-lines.js';
import { combatHtml, patchCombat, actCombat, keepPinned, isPinned } from './chat-combat.js';
import { crierButtonHtml, crierBarHtml, crierMarkHtml, patchCrier, actCrier } from './chat-crier-door.js';
import { showTip, hideTip } from './item-tip.js';
import { standingOf } from '../item-standing.js';
import { nameWithTraits } from '../piece-words.js';
import { glyphSvg } from '../launcher.js';
import { keylessOn, withoutKeys } from '../key-words.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { escapeHtml as esc, keyBelongsToField } from '../../utils/dom.js';
import { playerTargetOf } from '../context-menu.js';
import { linkHtml } from '../goto.js';
import { ironHud, drawnHud } from '../widgets/iron-door.js';
import { t } from '../../render/player-text.js';
import { serverNowOf } from '../../session/hunt-sections.js';

const STATE = new WeakMap();
/* A tab with no line yet names its own channel (owner 2026-12-22: "No party messages yet."); a whisper or a log tab reads the plain line. */
const NONE_YET = Object.freeze({ party: 'social.no_party_messages', global: 'social.no_global_messages', clan: 'social.no_clan_messages', [HIDDEN_TAB]: 'social.whispers_hidden' });
const ROW = Object.freeze(Object.fromEntries(CHAT_TABS.map((tt) => [tt.id, tt])));
const stateOf = (body) => { let s = STATE.get(body); if (!s) { s = { tab: null, sending: false, msg: '', rev: -1 }; STATE.set(body, s); } return s; };
/* ?ui=iron: this body's chat is the see-through box (./chat-iron.js), its pieces; null: today's window. */
const ironOf = (body) => (body.querySelector('.hk-chat') ? drawnHud() : null);
const socialOf = (ctx) => (ctx.account && ctx.account.social) || null;

/** The tabs on show now: [{ id, label, unread }]. */
function tabsOf(social) {
  if (!social) return [{ id: 'combat', label: ROW.combat.label, unread: 0 }];
  /** @type {Array<{id: string, label: string, unread: number, whisper?: boolean, closes?: boolean}>} */
  const out = CHAT_TABS.filter((tt) => !tt.iron && social.chat.shows(tt.id))
    .map((tt) => ({ id: tt.id, label: tt.label, unread: tt.unread === false ? 0 : social.chat.unread(tt.id) }));
  for (const c of talksOf(social)) out.push({ id: c.tab, label: c.name, unread: c.unread, whisper: true, closes: c.tab !== HIDDEN_TAB });
  return out;
}

/** The skeleton (built once). */
export function renderChat(ctx) {
  const hud = ctx && ironHud(ctx.doc);
  if (hud) return hud.ironChatHtml(combatHtml(), crierButtonHtml(), crierBarHtml());
  return '<div class="hc-chat ph-mask">'
    + '<div class="hc-tabs" role="tablist" aria-label="' + t('social.channels') + '"></div>'
    + '<div class="hc-pane is-talk"><div class="hc-logs"></div>'
    + '<button type="button" class="hc-pill" data-hs-act="to-bottom" hidden>' + t('social.new_messages') + '</button>'
    + '<p class="hh-empty hc-none is-talk"></p></div>'
    + '<div class="hc-pane is-combat">' + combatHtml() + '</div>'
    + '<div class="hc-input"><input type="text" class="hc-field" data-hs-act="draft" maxlength="240" autocomplete="off" enterkeyhint="send" aria-label="' + t('social.message') + '">'
    + crierButtonHtml() + '<button type="button" class="hh-tool hc-send" data-hs-act="send">' + t('social.send') + '</button></div>'
    + crierBarHtml()
    + '<p class="hc-msg" role="status" aria-live="polite"></p></div>';
}

function tabEl(doc, tt) {
  return element(doc, '<span class="hc-tab' + (tt.whisper ? ' is-whisper' : '') + '" role="presentation">'
    + '<button type="button" role="tab" class="ha-tab" data-hs-act="tab" data-tab="' + esc(tt.id) + '"><span class="hc-tab-label"></span><i class="hc-dot" aria-hidden="true"></i></button>'
    + (tt.closes ? '<button type="button" class="hc-x" data-hs-act="close-tab" data-tab="' + esc(tt.id) + '" aria-label="' + t('social.close_this_conversation') + '">×</button>' : '')
    + '</span>');
}

function partsHtml(parts) {
  return drawnParts(parts).map((p) => {
    /* a townsperson's "take me there" (src/shell/goto.js: the shell's one click handler follows it) */
    if (p.goto) return linkHtml(p.text, p.goto);
    if (!p.item) return p.std ? '<b class="hc-std is-' + esc(p.std) + '">' + esc(p.text) + '</b>' : esc(p.text);
    /* a Rare or Signature link in its frame's colour, the rest in stone (src/shell/item-standing.js). A dropped piece's notice
       (1207-piece-drop-notice.sql) names the piece: its own name (a Signature's), its frame, and its card on a press (data-piece) */
    const std = standingOf(p.piece || p.item);
    return '<button type="button" class="hc-link' + (std ? ' is-' + std : '') + '" data-hs-act="link" data-item="' + esc(p.item) + '"'
      + (p.piece ? ' data-piece="' + esc(JSON.stringify(p.piece)) + '"' : '') + '>' + esc(p.piece ? '[' + nameWithTraits(p.piece) + ']' : linkLabel(p.item)) + '</button>';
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
  ? ' data-hs-line="' + esc(l.id) + '" data-hs-line-kind="' + (l.toName ? 'whisper' : 'chat') + '"' : '');

/** One line's element, written once: time, name [level role], body. */
function lineEl(ctx, l) {
  if (l.system) return element(ctx.doc, '<li class="hc-line is-system"><time class="hc-time">' + esc(l.time) + '</time> <span class="hc-body">' + partsHtml(partsAt(l, serverNowOf(ctx.character))) + '</span></li>');
  /* a townsperson (a town crier, src/shell/town-criers.js): named, no level, no player menu: its name mutes the Town Crier */
  if (l.npc) return element(ctx.doc, '<li class="hc-line is-npc"><time class="hc-time">' + esc(l.time) + '</time> <button type="button" class="hc-npc" data-hs-act="crier-menu">' + esc(l.name) + '</button>: <span class="hc-body">' + partsHtml(l.parts) + '</span></li>');
  const role = l.role && HUNT_ROLES[l.role] ? l.role : null;
  const tag = (l.level !== null || role)
    ? ' <span class="hc-tag">[' + (l.level !== null ? esc(l.level) : '') + (role ? '<span class="hc-role" title="' + esc(HUNT_ROLES[role].label) + '">' + glyphSvg(ctx.glyphs, ROLE_GLYPH[role] || 'uiPeople') + '</span>' : '') + ']</span>'
    : '';
  const who = '<button type="button" class="hc-name' + (role ? ' is-' + esc(role) : '') + '" data-hs-act="name" data-hs-player'
    + (l.fromId ? ' data-hs-player-id="' + esc(l.fromId) + '"' : '') + ' data-hs-player-name="' + esc(l.name) + '"'
    + (l.slot !== null ? ' data-hs-player-slot="' + esc(l.slot) + '"' : '') + lineAttrs(l) + '>' + esc(l.name) + '</button>';
  const title = l.title ? ' <span class="hc-title">' + esc(l.title) + '</span>' : '';
  return element(ctx.doc, '<li class="hc-line' + (l.crier ? ' is-crier' : '') + '">' + (l.crier ? crierMarkHtml() + ' ' : '') + '<time class="hc-time">' + esc(l.time) + '</time> ' + who + title + tag + ': <span class="hc-body">' + partsHtml(l.parts) + '</span></li>');
}

/* A drawn line keeps its words; only the speaker's NAME follows the server's row (hr_chat_row / hr_whisper_row render
   the hero's current name), so a rename reaches lines already on screen at the next read. And a notice's time left runs down. */
function patchLine(el, l, now) {
  if (l.reads) text(el.querySelector('.hc-body'), partsAt(l, now).map((p) => p.text).join(''));
  const b = l.system ? null : el.querySelector('.hc-name');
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

/** THE TAB CHAT SHOWS (friends playthrough 2026-12-13 F13: inside a party it opened on "Message everyone..."): the Party tab once each party the server
    names for the viewed hero (`social.chat.party`; a hero joined or switched to), else the tab on screen, the last one picked, then Global. A party of
    this account's own heroes alone opens on Global (`alone`; played 2026-12-23: a first line asked for company where nobody else could read it).
    Pure but for the party it marks seen on `social`. */
export function openTabOf(tabs, social, current) {
  const has = (id) => tabs.some((tt) => tt.id === id), party = (!social.chat.alone && social.chat.party) || null;
  if (party !== (social.chatParty || null)) { social.chatParty = party; if (party && has('party')) return 'party'; }
  if (has(current)) return current;
  return social.chatTab && has(social.chatTab) ? social.chatTab : party && has('party') ? 'party' : 'global';
}

renderChat.patch = function patchChat(body, ctx) {
  const st = stateOf(body);
  const social = socialOf(ctx);
  const iron = social ? ironOf(body) : null;
  if (social) for (const k of ['tab', 'say', 'read']) if (st[k]) st[k] = social.whispers.tabOf(st[k]);   // a conversation begun by name goes on under its player's id
  const tabs = iron ? iron.ironChatTabs(social, st) : tabsOf(social);
  st.tab = iron ? iron.ironChatTab(tabs, social, st) : social ? openTabOf(tabs, social, st.tab) : tabs.some((tt) => tt.id === st.tab) ? st.tab : 'combat';
  if (social && social.wanted && !iron) { st.tab = shownTab(social.wanted); social.wanted = null; }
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
      if (iron) iron.patchIronTab(b, tt);
    },
  });
  const combat = tab === 'combat';
  cls(body.querySelector('.hc-pane.is-combat'), 'is-on', combat);
  cls(body.querySelector('.hc-pane.is-talk'), 'is-on', !combat);
  patchCombat(body.querySelector('.hc-pane.is-combat'), ctx);
  if (!combat && social) patchTalk(body, ctx, social, st, iron);
  patchInput(body, ctx, social, st);
  patchCrier(body, ctx, !!social && tab === 'global');
  if (iron) iron.patchIronChat(body, ctx, social, st);
};

function patchTalk(body, ctx, social, st, iron) {
  const tab = st.tab;
  const whisper = isWhisperTab(tab);
  const lines = iron ? iron.ironChatLines(social, tab) : whisper ? social.whispers.lines(tab) : roomLines(social, tab);
  for (const el of body.querySelectorAll('.hc-log.is-talk')) cls(el, 'is-on', el.getAttribute('data-log') === tab);
  if (iron) iron.turnClean(body, ctx, st);
  const list = logOf(body, tab);
  cls(list, 'is-on', true);
  const atBottom = isPinned(list), hold = atBottom ? null : heldPlace(list), newest = list.lastElementChild, now = serverNowOf(ctx.character);
  rows(list, lines, { key: (l) => l.id, build: (l) => (iron ? iron.ironLine(lineEl(ctx, l), l, tab, st.clean) : lineEl(ctx, l)), patch: (el, l) => patchLine(el, l, now) });
  const added = list.lastElementChild !== newest;   // a page of older lines above is no news
  if (hold) hold();
  const pill = body.querySelector('.hc-pill');
  if (atBottom || st.jump) { list.scrollTop = list.scrollHeight; st.jump = false; prop(pill, 'hidden', true); }
  else if (added) prop(pill, 'hidden', false);
  const none = body.querySelector('.hc-none.is-talk');
  text(none, lines.length ? '' : social.chat.loading ? t('social.loading_chat') : t(NONE_YET[tab] || 'social.no_messages_yet'));
  cls(none, 'is-on', !lines.length);
  social.chat.view(whisper ? null : tab, true);
  social.whispers.view(whisper ? tab : null, true);
  if (whisper) olderAtTop(list, () => social.whispers.older(tab));
}

/* The line at the top of a log the player scrolled up stays where it is when older ones come in above it. */
function heldPlace(list) {
  const el = Array.from(list.children).find((x) => x.offsetTop + x.offsetHeight > list.scrollTop + list.offsetTop);
  const from = el ? el.offsetTop - list.scrollTop : 0;
  return () => { if (el && el.isConnected) list.scrollTop = el.offsetTop - from; };
}

/* A private conversation's older lines come as its log reaches the top (whispers.js `older`: one page at a time), or at once where the log has no scroll. */
const TOPS = new WeakMap();
function olderAtTop(list, older) {
  if (!TOPS.has(list)) list.addEventListener('scroll', () => { if (list.scrollTop < 40) TOPS.get(list)(); }, { passive: true });
  TOPS.set(list, older);
  if (list.clientHeight && list.scrollHeight <= list.clientHeight) older();
}

function patchInput(body, ctx, social, st) {
  const field = body.querySelector('.hc-field');
  const send = body.querySelector('.hc-send');
  const iron = social ? ironOf(body) : null, to = iron ? st.say : st.tab;   // the box speaks to the channel its button names, whatever tab is read
  const whisper = isWhisperTab(to);
  const row = ROW[to];
  const can = !!social && to !== HIDDEN_TAB && (whisper || !!(row && row.send));
  const place = to === HIDDEN_TAB ? t('social.whispers_hidden') : iron ? iron.sayWords(social, to) : whisper ? WHISPER.placeholder(t('social.s_player', { name: social.whispers.nameOf(to) })) : row ? row.placeholder : '';
  attr(field, 'placeholder', place);
  attr(field, 'aria-label', place);
  prop(field, 'disabled', !can);
  prop(send, 'disabled', !can || st.sending);
  /* "No player by that name" stood after her whisper came in (QA pass 14): a conversation with that name now says she is there */
  const named = st.missing && social ? st.missing.toLowerCase() : null;
  if (named && social.whispers.known().some((p) => String(p.name).toLowerCase() === named)) { st.missing = null; st.msg = ''; }
  text(body.querySelector('.hc-msg'), st.msg || (social && social.chat.lost ? t('hud.leaving_lost') : ''));
  if (social && social.chat.draft.rev !== st.rev) { st.rev = social.chat.draft.rev; prop(field, 'value', social.chat.draft.text); }
  /* the caret comes when the player asked for Chat (a press, or Enter on it open: window-manager.js takeCaret), never when
     the shell opened it at start, so the World's keys and the window keys still work for a player who has not typed */
  if (ctx.wm.takeCaret('chat') && can && !ctx.isPhone() && field.ownerDocument.activeElement !== field) field.focus({ preventScroll: true });
}

/* A whisper to a name the server is to find: read as two words first, then as one, and only "nobody by that name" asks again. */
/* a line that waits for a Level (3010-chat-from-level-5.sql), with the server's two numbers */
const LEVEL_SAYS = Object.freeze({ chat_level: 'social.chat_level', whisper_level: 'social.whisper_level' });

async function sendNamed(whispers, wh) {
  const r = wh.two ? await whispers.sendName(wh.two.name, wh.two.body) : null;
  return r && (r.ok || r.error !== 'no_player') ? r : whispers.sendName(wh.name, wh.body);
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
  const wh = cmd && cmd.kind === 'whisper' ? cmd : null;
  if (wh && streamerOn()) { st.sending = false; st.msg = t('social.whispers_hidden'); renderChat.patch(body, ctx); return; }
  /* a name no conversation or friend holds goes to the server as a name, and its answer opens the conversation (chat-commands.js) */
  const tab = wh && wh.id ? social.whispers.open(wh.id, wh.name) : wh ? null : st.tab;
  if (wh && wh.id && !tab) { refuse('whisper_unknown'); return; }
  if (tab && wh) st.tab = tab;
  /* the box's channel button says where a line goes (./chat-iron.js); on today's window it is the tab */
  const room = ironOf(body) && !wh ? st.say : tab;
  const whisper = !!wh || isWhisperTab(room), links = social.chat.draft.links;
  const r = wh && !wh.id ? await sendNamed(social.whispers, wh) : await (whisper ? social.whispers : social.chat).send(room, wh ? wh.body : textNow, wh ? [] : links);
  st.sending = false;
  /* a "no player" note goes once the conversation proves that player exists (patchInput) */
  st.missing = !r.ok && wh ? wh.name : null;
  if (r.ok && r.tab) st.tab = r.tab;
  /* a channel's line is taken out of the field by the store itself; a second time would take what was typed since */
  if (r.ok) { if (whisper) social.chat.spent(textNow, links); st.jump = true; }
  else st.msg = r.error === 'slow_mode' && Number.isSafeInteger(r.waitS) ? (room === 'trade' ? ironOf(body).tradeBusy(r.waitS) : SLOW_MODE_WORDS.wait(r.waitS)) : LEVEL_SAYS[r.error] && r.need ? t(LEVEL_SAYS[r.error], { need: r.need, level: r.level }) : refusalWords(r.error, 'chat');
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
  const iron = ironOf(body);
  if (iron && iron.actIronChat(ctx, body, action, ev, tt, st, () => renderChat.patch(body, ctx))) return true;
  if (type !== 'click') return false;
  if (actCrier(ctx, body, action, ev)) return true;
  if (action === 'tab') { st.tab = tt.getAttribute('data-tab'); st.msg = ''; st.jump = true; renderChat.patch(body, ctx); return true; }
  if (action === 'close-tab' && social) { social.whispers.close(tt.getAttribute('data-tab')); renderChat.patch(body, ctx); return true; }
  if (action === 'send') { doSend(ctx, body, st); return true; }
  if (action === 'to-bottom') { st.jump = true; renderChat.patch(body, ctx); return true; }
  if (action === 'crier-menu' && ctx.menu) {
    const r = tt.getBoundingClientRect();
    ctx.menu.open({ kind: 'crier', title: CRIER.label }, { x: r.left, y: r.bottom + 2 });
    return true;
  }
  if (action === 'name' && ctx.menu) {
    const r = tt.getBoundingClientRect();
    ctx.menu.open(playerTargetOf(tt), { x: r.left, y: r.bottom + 2 });
    return true;
  }
  return false;
};
