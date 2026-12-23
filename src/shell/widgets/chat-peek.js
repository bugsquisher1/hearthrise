// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/chat-peek.js — CHAT, SMALL: ITS LAST TWO LINES AND NOTHING ELSE (02-architecture.md 8b.4, lane/ux-first-screen-2).
//
// Chat was opened at the start on purpose, so a new player sees other people (Tyler 2026-10-22). Full size it covered a quarter of the town
// with "No messages yet" (the blind play of 2026-12-06, shot 003). Now a new account's Chat starts small: this plate at the bottom left, the
// newest two lines of the tab the window would open on (Global until the player picks another), and a press on it opens the window. While
// the window stands open the plate is gone. The window is the Chat row's `peek` (src/data/shell-windows.js): its start pick defaults to shut,
// so the player's own open is what keeps it open across reloads (src/shell/start-open.js). Lines are the account's chat store's, the
// server's rows (src/social/chat-store.js): read only, never marked read (the window's view does that). Display only.
// WHO WROTE comes first: a private message not read yet is said on the plate ("Whisper from Yara") for as long as it waits, since its alert
// goes after half a minute, and the press opens Chat on it (1797-private-messages-kept.sql: read for 30 days).
// ════════════════════════════════════════════════════════════════════════
import { text, rows, element, prop, cls } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { glyphSvg } from '../launcher.js';
import { linkLabel } from '../../social/chat-lines.js';

/** How many of the newest lines the plate shows. */
export const PEEK_LINES = 2;

/* The tab the window would open on (chat.js patchChat: the player's last, while it shows; else Global). The Combat log is the window's own. */
const tabOf = (chat, social) => (social.chatTab && social.chatTab !== 'combat' && chat.shows(social.chatTab) ? social.chatTab : 'global');

/** A line as the plate says it: { id, who, body } (a notice has no speaker; an item link reads its label, as the window's). Pure. */
export function peekLine(l) {
  const body = (l.parts || []).map((p) => (p && p.item ? linkLabel(p.item) : p && typeof p.text === 'string' ? p.text : '')).join('');
  return { id: l.id, who: l.system ? '' : l.name || '', body };
}

/* The private conversations with a line not read yet, the newest PEEK_LINES of them. */
const waitingOf = (social) => (social && social.whispers ? social.whispers.conversations().filter((c) => c.unread).slice(-PEEK_LINES) : []);

/** The plate's lines for the account's social side: who wrote and is not read yet, then the newest of the window's tab, oldest first; PEEK_LINES in all, [] with no store. Pure. */
export function peekLines(social) {
  const chat = social && social.chat;
  if (!chat || typeof chat.lines !== 'function') return [];
  const waits = waitingOf(social).map((c) => ({ id: c.tab, who: '', body: t('shell.whisper_from', { name: c.name }), waits: true })), room = PEEK_LINES - waits.length;
  return (room ? chat.lines(tabOf(chat, social)).slice(-room).map(peekLine) : []).concat(waits);
}

/** The skeleton (built once): one press, the chat glyph and two lines, or its label while there are none. */
export function renderChatPeek(ctx) {
  return '<button type="button" class="hs-peek" data-hs-act="peek-open" aria-label="' + t('windows.chat_peek_open') + '">'
    + '<span class="hs-peek-ico" aria-hidden="true">' + glyphSvg(ctx.glyphs, 'uiChat') + '</span>'
    + '<ol class="hs-peek-lines"></ol><span class="hs-peek-none">' + t('windows.chat_peek_none') + '</span></button>';
}

renderChatPeek.patch = function patchChatPeek(el, ctx) {
  const b = el.querySelector('.hs-peek');
  /* the window is the big form: while it stands open the plate is gone */
  prop(b, 'hidden', ctx.wm.isOpen('chat'));
  const lines = peekLines(ctx.account && ctx.account.social);
  cls(b, 'is-empty', !lines.length);
  rows(b.querySelector('.hs-peek-lines'), lines, {
    key: (l) => String(l.id),
    build: () => element(ctx.doc, '<li class="hs-peek-line"><b></b><span></span></li>'),
    patch: (li, l) => { cls(li, 'is-waiting', !!l.waits); text(li.querySelector('b'), l.who ? l.who + ':' : ''); text(li.querySelector('span'), l.body); },
  });
};

/* A press opens the window, on the newest private message not read yet: the player's own open, which keeps it open (start-open.js keepStart) and gives its field the caret. */
renderChatPeek.act = function actChatPeek(ctx, el, action, ev) {
  if (action !== 'peek-open' || ev.type !== 'click') return false;
  const waits = waitingOf(ctx.account && ctx.account.social).at(-1);
  if (waits) ctx.account.social.wanted = waits.tab;
  ctx.wm.open('chat');
  return true;
};
