// ════════════════════════════════════════════════════════════════════════
// src/shell/private-chat.js — THE PRIVATE CONVERSATIONS AS THE SCREEN MAY SHOW THEM (Streamer Mode, src/render/streamer.js).
//
// Off, each conversation is its own tab under the other player's name. On, all of them are ONE tab, Whispers, which holds no line and takes none;
// their unread stays unread. Chat (windows/chat.js, chat-iron.js), its small plate and the alerts read the conversations here, never from the store.
// ════════════════════════════════════════════════════════════════════════
import { WHISPER } from '../data/chat-channels.js';
import { isWhisperTab } from '../social/whispers.js';
import { streamerOn } from '../render/streamer.js';
import { t } from '../render/player-text.js';

/** The one tab: a whisper tab with nobody's id, so the store finds no line for it and sends nothing to it. */
export const HIDDEN_TAB = WHISPER.prefix;

/** The open conversations to draw: [{ tab, id, name, unread, waited }], the store's own or the one hidden tab. */
export function talksOf(social) {
  const all = social.whispers.conversations();
  if (!all.length || !streamerOn()) return all;
  return [{ tab: HIDDEN_TAB, id: '', name: t('social.whispers'), unread: all.reduce((n, c) => n + c.unread, 0), waited: true }];
}

/** A room's lines, less the notices in System that named who whispered (the alerts write there too: src/social/chat-store.js followAlerts). */
export const roomLines = (social, room) => { const all = social.chat.lines(room); return streamerOn() ? all.filter((l) => !String(l.id).startsWith('alert:whisper:')) : all; };

/** The tab a press asked for, as it may be shown. */
export const shownTab = (tab) => (isWhisperTab(tab) && streamerOn() ? HIDDEN_TAB : tab);

/** The words that say a whisper came. */
export const whisperWords = (name) => (streamerOn() ? t('shell.whisper_new') : t('shell.whisper_from', { name }));
