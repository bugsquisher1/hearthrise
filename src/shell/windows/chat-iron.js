// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/chat-iron.js — THE NEW INTERFACE'S CHAT (?ui=iron): THE SEE-THROUGH BOX (the early game prototype, approved by the owner
// 2026-12-22). It is the one Chat window (./chat.js keeps its lines, its field, its commands and its Combat log); this file is what differs:
//
//   The box      no frame: a shade under the words (Background Opacity), dragged by its tab row, resized by every edge and corner
//                (../window-sizes.js edgeBox), made larger or smaller by one press
//   Tabs         All, Global, Trade, Party, Clan, System, then a tab a private conversation. All reads every room at once, each line under its
//                room's name; what is on All is read everywhere, but a private
//                line that waited since before the sign-in: its tab keeps the mark until it is opened. The Combat log is a tab only once the feed's Combat lines ask for it
//   The field    speaks to the room its button names. A tab that takes messages sets it; the button walks the rooms; the button is there
//                because All is no room
//
// Trade is the server's room (hr_chat_recent `trade`): no tab before it says so. Fetched by ../widgets/iron-door.js with the rest of the new HUD.
// ════════════════════════════════════════════════════════════════════════
import { CHAT_TABS, CRIER } from '../../data/chat-channels.js';
import { CHAT_ALPHA, CHAT_TIMES } from '../../data/panel-alpha.js';
import { ALL_TAB } from '../../social/chat-store.js';
import { findsOnce } from '../../social/chat-lines.js';
import { isWhisperTab } from '../../social/whispers.js';
import { HIDDEN_TAB, roomLines, shownTab, talksOf } from '../private-chat.js';
import { streamerOn } from '../../render/streamer.js';
import { CHAT_FILTER, CHAT_SIZE, CRIER_SHOWN } from '../../data/play-switches.js';
import { cleaned } from '../../render/clean-words.js';
import { switchOn, setSwitch, switchValue, setSwitchValue, switchWord } from '../../session/player-switch.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { peersOf } from '../settings-model.js';
import { sizeStore, placeStore } from '../window-sizes.js';
import { hudSheet } from '../widgets/iron-hud-sheet.js';
import { text, cls, attr, prop, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/chatbox.js';

const EDGES = Object.freeze(['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']);
/* The lines All keeps on screen, the newest of every room's. */
export const ALL_LINES = 200;
/* A box this wide shows its tabs' unread as numbers; a narrower one as a mark. */
const WIDE = 470;
const ROWS = CHAT_TABS.filter((r) => r.id !== 'combat');
const SAYS = Object.freeze(ROWS.filter((r) => r.send).map((r) => r.id));
const COMBAT = CHAT_TABS.find((r) => r.id === 'combat');
const labelOf = (id) => (id === ALL_TAB ? t('chatbox.all') : id === 'trade' ? t('chatbox.trade') : (CHAT_TABS.find((r) => r.id === id) || { label: '' }).label);
/* A room's name on screen: a channel's label, or who a private conversation is with. */
const roomName = (social, room) => (room === HIDDEN_TAB ? t('social.whispers') : isWhisperTab(room) ? social.whispers.nameOf(room) || '' : labelOf(room));

/** Trade's own slow mode, said under the field (`wait` whole seconds). */
export const tradeBusy = (wait) => t('chatbox.trade_busy', { wait });

/** The skeleton (built once): `combat` the Combat log's pane, `crier` and `bar` the Town Crier's button and bar (chat.js's own). */
export function ironChatHtml(combat, crier, bar) {
  return '<div class="hc-chat hk-chat ph-mask"><div class="hk-head" data-hs-drag="chat"><div class="hc-tabs" role="tablist" aria-label="' + t('social.channels') + '"></div>'
    + '<button type="button" class="hk-x hk-cog" data-hs-act="chat-set" aria-expanded="false" title="' + t('chatbox.settings') + '" aria-label="' + t('chatbox.settings') + '"><i></i></button>'
    + '<button type="button" class="hk-x hk-size" data-hs-act="chat-size"><i></i></button>'
    + '<button type="button" class="hk-x hk-close" data-hs-close="chat" title="' + t('controls.close') + '" aria-label="' + t('controls.close') + '"><i></i></button></div>'
    + '<div class="hc-pane is-talk"><div class="hc-logs"></div><button type="button" class="hc-pill" data-hs-act="to-bottom" hidden>' + t('chatbox.newest') + '</button><p class="hh-empty hc-none is-talk"></p></div>'
    + '<div class="hc-pane is-combat">' + combat + '</div>'
    + '<div class="hc-input"><button type="button" class="hk-room" data-hs-act="chat-room" title="' + t('chatbox.change_channel') + '"></button>'
    + '<input type="text" class="hc-field" data-hs-act="draft" maxlength="240" autocomplete="off" enterkeyhint="send">' + crier
    + '<button type="button" class="hh-tool hc-send" data-hs-act="send" hidden>' + t('social.send') + '</button></div>' + bar
    + '<p class="hc-msg" role="status" aria-live="polite"></p>'
    + '<div class="hk-set" role="group" aria-label="' + t('chatbox.settings') + '" hidden><p class="hk-set-h">' + t('chatbox.settings') + '</p>'
    + '<label><span>' + t('chatbox.opacity') + '</span><b class="hk-alpha"></b><input type="range" data-hs-act="chat-alpha" min="' + CHAT_ALPHA.min + '" max="' + CHAT_ALPHA.max + '" step="' + CHAT_ALPHA.step + '"></label>'
    + '<button type="button" class="hk-times" role="switch" data-hs-act="chat-times"><span>' + t('chatbox.times') + '</span><i></i></button>'
    + '<button type="button" class="hk-times" role="switch" data-hs-act="chat-crier"><span>' + esc(CRIER.label) + '</span><i></i></button></div>'
    + EDGES.map((e) => '<i class="hk-edge is-' + e + '" data-hs-grip="chat" data-edge="' + e + '" aria-hidden="true"></i>').join('') + '</div>';
}

/** The tabs on show: All, the rooms the server gives this hero, the Combat log while it was asked for, then the open private conversations. */
export function ironChatTabs(social, st) {
  if (social.wanted === 'combat') st.log = true;
  /** @type {Array<{id: string, label: string, unread: number, whisper?: boolean, closes?: boolean}>} */
  const out = [{ id: ALL_TAB, label: labelOf(ALL_TAB), unread: 0 }];
  for (const r of ROWS) if (social.chat.shows(r.id)) out.push({ id: r.id, label: labelOf(r.id), unread: social.chat.unread(r.id) });
  if (st.log) out.push({ id: COMBAT.id, label: COMBAT.label, unread: 0, closes: true });
  for (const c of talksOf(social)) out.push({ id: c.tab, label: c.name, unread: c.unread, whisper: true, closes: c.tab !== HIDDEN_TAB });
  return out;
}

/** The tab read now (a press elsewhere may want one; else the one on screen, the last one read, All), and the room the field speaks to. */
export function ironChatTab(tabs, social, st) {
  const has = (id) => tabs.some((x) => x.id === id), want = social.wanted && shownTab(social.wanted);
  social.wanted = null;
  const tab = want && has(want) ? want : has(st.tab) ? st.tab : has(social.chatTab) ? social.chatTab : ALL_TAB;
  if (tab !== st.read) { st.read = tab; if (isWhisperTab(tab) || SAYS.includes(tab)) st.say = tab; }
  if (!st.say || !has(st.say) || (st.say === HIDDEN_TAB && tab !== HIDDEN_TAB)) st.say = 'global';
  return tab;
}

/* The room each line of All came from. */
const ROOM = new WeakMap();
/** The lines of `tab`, oldest first; All's are every room's by the server's time, the newest ALL_LINES of them. */
export function ironChatLines(social, tab) {
  if (isWhisperTab(tab)) return social.whispers.lines(tab);
  if (tab !== ALL_TAB) return findsOnce(roomLines(social, tab));
  const all = [], add = (room, lines) => { for (const l of lines) { ROOM.set(l, room); all.push(l); } };
  for (const r of ROWS) if (social.chat.shows(r.id)) add(r.id, roomLines(social, r.id));
  if (!streamerOn()) for (const c of social.whispers.conversations()) add('whisper', social.whispers.lines(c.tab));
  return findsOnce(all.sort((a, b) => a.at - b.at)).slice(-ALL_LINES);
}

/** Offensive words are hidden or shown (Settings, Profanity Filter): turned, every line is drawn again. */
export function turnClean(body, ctx, st) {
  const on = switchOn(peersOf(ctx), CHAT_FILTER);
  if (st.clean !== undefined && st.clean !== on) for (const log of body.querySelectorAll('.hc-log.is-talk')) log.replaceChildren();
  st.clean = on;
}
/* A line's own words with the offensive ones hidden; an item's name and a notice of the server's stand as they are. */
function cleanLine(el) {
  for (const n of el.querySelector('.hc-body').childNodes) if (n.nodeType === 3) { const s = cleaned(n.data); if (s !== n.data) n.data = s; }
}

/** A drawn line as the box shows it: coloured by its room, and on All under the room's name (System's notices say what they are). */
export function ironLine(el, l, tab, clean) {
  if (clean && !l.system && !l.npc && !l.crier) cleanLine(el);
  const room = tab === ALL_TAB ? ROOM.get(l) || 'global' : isWhisperTab(tab) ? 'whisper' : tab;
  el.setAttribute('data-room', room);
  /* the speaker's name alone: the Level, role and title are a press on it (the Town Crier's line keeps them) */
  if (!l.crier) for (const x of el.querySelectorAll('.hc-tag, .hc-title')) { if (x.previousSibling && x.previousSibling.nodeType === 3) x.previousSibling.remove(); x.remove(); }
  if (l.brief) text(el.querySelector('.hc-body'), l.brief);   // an absence in one line (away-recap.js briefOf)
  const time = el.querySelector('.hc-time');
  if (tab === ALL_TAB && room !== 'system' && time) time.after(' ', element(el.ownerDocument, '<span class="hk-tag">[' + (room === 'whisper' ? t('chatbox.whisper') : labelOf(room)) + ']</span>'));
  return el;
}

/** A tab's button: its room's colour and its unread, a number on a wide box. */
export function patchIronTab(b, tt) {
  attr(b, 'data-room', tt.whisper ? 'whisper' : tt.id);
  text(b.querySelector('.hc-dot'), tt.unread > 99 ? '99+' : tt.unread > 0 ? String(tt.unread) : '');
}

/** The field's words: who it speaks to. */
export const sayWords = (social, room) => (room === HIDDEN_TAB ? t('social.whispers_hidden') : t('chatbox.send_to', { room: roomName(social, room) }));

/* The larger size for a World of `wd` {width, height}: most of a page of talk, never half the screen's width. Pure. */
export const largerSize = (wd) => ({ w: Math.round(Math.max(520, Math.min(720, wd.width * 0.4))), h: Math.round(Math.max(330, wd.height * 0.5)) });
const isLarge = (s) => !!s && s.w >= 500 && s.h >= 320;

/** What the box shows round its lines, on every patch. */
export function patchIronChat(body, ctx, social, st) {
  hudSheet(ctx.doc);
  const box = body.querySelector('.hk-chat'), heroes = peersOf(ctx), size = ctx.wm.sizeOf('chat'), large = isLarge(size);
  cls(box, 'is-wide', !!size && size.w >= WIDE);
  const alpha = switchValue(heroes, CHAT_ALPHA), times = switchOn(heroes, CHAT_TIMES), frame = box.closest('.hs-win');
  if (frame && frame.style.getPropertyValue('--chat-shade') !== alpha + '%') frame.style.setProperty('--chat-shade', alpha + '%');
  cls(box, 'is-untimed', !times);
  const textSize = switchWord(heroes, CHAT_SIZE);
  cls(box, 'is-big-text', !!textSize && textSize.v === 'large');
  const room = box.querySelector('.hk-room');
  text(room, roomName(social, st.say));
  attr(room, 'data-room', isWhisperTab(st.say) ? 'whisper' : st.say);
  const grow = box.querySelector('.hk-size'), word = t(large ? 'chatbox.smaller' : 'chatbox.larger');
  cls(grow, 'is-large', large);
  attr(grow, 'title', word);
  attr(grow, 'aria-label', word);
  const set = box.querySelector('.hk-set');
  prop(set, 'hidden', !st.set);
  attr(box.querySelector('.hk-cog'), 'aria-expanded', String(!!st.set));
  if (st.set) {
    text(set.querySelector('.hk-alpha'), alpha + '%');
    prop(set.querySelector('input'), 'value', String(alpha));
    attr(set.querySelector('[data-hs-act="chat-times"]'), 'aria-checked', String(times));
    attr(set.querySelector('[data-hs-act="chat-crier"]'), 'aria-checked', String(switchOn(heroes, CRIER_SHOWN)));
  }
  /* on All a private line said now is on screen too, so it is read; one that waited since before the sign-in stands days up the log, and keeps its mark until its tab is opened */
  if (st.tab === ALL_TAB && !streamerOn()) for (const c of social.whispers.conversations()) if (c.unread && !c.waited) social.whispers.read(c.tab);
  if (st.shown !== st.tab) { st.shown = st.tab; tabInView(body.querySelector('.hc-tabs')); }
}

/* Many private conversations: the tabs keep three rows and scroll, and the one read now is in view. */
function tabInView(tabs) {
  const on = tabs.querySelector('[aria-selected="true"]'), box = tabs.getBoundingClientRect(), r = on ? on.getBoundingClientRect() : box;
  if (r.bottom > box.bottom + 1) tabs.scrollTop += r.bottom - box.bottom;
  else if (r.top < box.top) tabs.scrollTop -= box.top - r.top;
}

/* Chat Settings opens to the box's right, or to its left where the World ends, and any press outside it shuts it. */
function openSet(ctx, body, st, repaint) {
  st.set = !st.set;
  if (st.set) {
    const box = body.querySelector('.hk-chat'), r = box.closest('.hs-win').getBoundingClientRect(), room = ctx.doc.documentElement.clientWidth - r.right;
    cls(box.querySelector('.hk-set'), 'is-left', room < 230);
    const away = (e) => {
      if (st.set && e.target.closest && e.target.closest('.hk-set, .hk-cog')) return;
      ctx.doc.removeEventListener('pointerdown', away, true);
      if (st.set) { st.set = false; repaint(); }
    };
    ctx.doc.addEventListener('pointerdown', away, true);
  }
  repaint();
}

/** The box's own presses; true when one was handled. */
export function actIronChat(ctx, body, action, ev, el, st, repaint) {
  const now = serverNowOf(ctx.character), social = ctx.account && ctx.account.social;
  if (action === 'chat-alpha') {
    if (ev.type !== 'input' && ev.type !== 'change') return false;
    setSwitchValue(peersOf(ctx), CHAT_ALPHA, Number(el.value), now);
    repaint();
    return ev.type === 'change';
  }
  if (ev.type !== 'click' || !social) return false;
  if (action === 'chat-set') openSet(ctx, body, st, repaint);
  else if (action === 'chat-times') { setSwitch(peersOf(ctx), CHAT_TIMES, !switchOn(peersOf(ctx), CHAT_TIMES), now); repaint(); }
  else if (action === 'chat-crier') { setSwitch(peersOf(ctx), CRIER_SHOWN, !switchOn(peersOf(ctx), CRIER_SHOWN), now); repaint(); }
  else if (action === 'chat-room') {
    const open = SAYS.filter((id) => social.chat.shows(id));
    st.say = open[(open.indexOf(st.say) + 1) % open.length];
    repaint();
    body.querySelector('.hc-field').focus({ preventScroll: true });
  } else if (action === 'chat-size') {
    /* larger or back to its starting size, at its home either way: the edges are for any other size and place */
    const world = body.closest('.hs-shell'), box = ctx.wm.row('chat').ironBox;
    const size = isLarge(ctx.wm.sizeOf('chat')) ? { w: box[0], h: box[1] } : largerSize({ width: world.clientWidth, height: world.clientHeight });
    placeStore(() => ctx.peers(), () => true).write('chat', null);
    ctx.wm.goHome('chat');
    sizeStore(ctx.character, () => ctx.peers(), () => true).write('chat', ctx.wm.setSize('chat', size) || size);
    repaint();
  } else if (action === 'close-tab' && el.getAttribute('data-tab') === COMBAT.id) { st.log = false; repaint(); }
  else return false;
  return true;
}
