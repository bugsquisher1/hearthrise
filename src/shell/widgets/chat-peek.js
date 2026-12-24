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
import { text, rows, element, prop, cls, attr } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { glyphSvg } from '../launcher.js';
import { groundLootOf, nextGroundLoot } from '../../hunt-view/ground-loot.js';
import { ironHud, drawnHud } from './iron-door.js';
import { linkLabel, partsAt } from '../../social/chat-lines.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { gotoKey } from '../goto.js';
import { roomLines, talksOf, whisperWords } from '../private-chat.js';

/* which drops show on the ground, for the new feed's press: handed to it, so the World and the HUD keep sharing one file (SITE-10) */
const GROUND = Object.freeze({ of: groundLootOf, next: nextGroundLoot });

/** How many of the newest lines the plate shows. */
export const PEEK_LINES = 2;

/* The tab the window would open on (chat.js patchChat: the player's last, while it shows; else Global). The Combat log is the window's own. */
const tabOf = (chat, social) => (social.chatTab && social.chatTab !== 'combat' && chat.shows(social.chatTab) ? social.chatTab : 'global');

/** A line as the plate says it: { id, who, body, go } (a notice has no speaker; an item link reads its label, as the window's). `go`: a townsperson's
    "take me there" ({ words, key }, src/shell/goto.js), a link of its own, or null: a press on it follows the link, not the plate (playtest loop 19:
    Tamsin's "Open Meadowbrook Thicket" on the plate opened Chat, and Chat then came back in every town). Pure. */
export function peekLine(l, now) {
  const parts = partsAt(l, now), link = parts.find((p) => p && p.goto && gotoKey(p.goto) && typeof p.text === 'string');
  const body = parts.filter((p) => p !== link).map((p) => (p && p.item ? linkLabel(p.item) : p && typeof p.text === 'string' ? p.text : '')).join('');
  return { id: l.id, who: l.system ? '' : l.name || '', body: link ? body.trimEnd() : body, go: link ? { words: link.text, key: gotoKey(link.goto) } : null };
}

/* The private conversations with a line not read yet, the newest PEEK_LINES of them. */
const waitingOf = (social) => (social && social.whispers ? talksOf(social).filter((c) => c.unread).slice(-PEEK_LINES) : []);

/** The plate's lines for the account's social side: who wrote and is not read yet, then the newest of the window's tab, oldest first; `n` in all, [] with no store. Pure. */
export function peekLines(social, n = PEEK_LINES, now = null) {
  const chat = social && social.chat;
  if (!chat || typeof chat.lines !== 'function') return [];
  const waits = waitingOf(social).map((c) => ({ id: c.tab, who: '', body: whisperWords(c.name), waits: true })), room = n - waits.length;
  return (room > 0 ? roomLines(social, tabOf(chat, social)).slice(-room).map((l) => peekLine(l, now)) : []).concat(waits);
}

/** The skeleton (built once): one press, the chat glyph and two lines, or its label while there are none. */
export function renderChatPeek(ctx) {
  const hud = ironHud(ctx.doc);
  if (hud) return hud.ironFeedHtml(ctx);   // ?ui=iron: the loot and combat feed, and Chat's press, in its place
  return '<button type="button" class="hs-peek" data-hs-act="peek-open" aria-label="' + t('windows.chat_peek_open') + '">'
    + '<span class="hs-peek-ico" aria-hidden="true">' + glyphSvg(ctx.glyphs, 'uiChat') + '</span>'
    + '<ol class="hs-peek-lines"></ol><span class="hs-peek-none">' + t('windows.chat_peek_none') + '</span></button>';
}

renderChatPeek.patch = function patchChatPeek(el, ctx) {
  const hud = drawnHud();
  if (hud && el.querySelector('.hi-feed')) { hud.patchIronFeed(el, ctx, GROUND); return; }
  const b = el.querySelector('.hs-peek');
  /* the window is the big form: while it stands open the plate is gone */
  prop(b, 'hidden', ctx.wm.isOpen('chat'));
  const lines = peekLines(ctx.account && ctx.account.social, PEEK_LINES, serverNowOf(ctx.character));
  cls(b, 'is-empty', !lines.length);
  rows(b.querySelector('.hs-peek-lines'), lines, {
    key: (l) => String(l.id),
    build: () => element(ctx.doc, '<li class="hs-peek-line"><b></b><span></span> <span class="hs-goto" role="link"></span></li>'),
    patch: (li, l) => { cls(li, 'is-waiting', !!l.waits); text(li.querySelector('b'), l.who ? l.who + ':' : ''); text(li.querySelector('span'), l.body);
      const go = li.querySelector('.hs-goto');
      text(go, l.go ? l.go.words : '');
      attr(go, 'data-hs-goto', l.go ? l.go.key : null);
      prop(go, 'hidden', !l.go); },
  });
};

/* A press opens the window, on the newest private message not read yet: the player's own open, which keeps it open (start-open.js keepStart) and gives its field the caret. */
renderChatPeek.act = function actChatPeek(ctx, el, action, ev, btn) {
  if (ev.type === 'click' && drawnHud() && drawnHud().actIronFeed(ctx, el, action, btn, GROUND)) { renderChatPeek.patch(el, ctx); return true; }
  if (action !== 'peek-open' || ev.type !== 'click') return false;
  const waits = waitingOf(ctx.account && ctx.account.social).at(-1);
  if (waits) ctx.account.social.wanted = waits.tab;
  ctx.wm.open('chat');
  return true;
};
