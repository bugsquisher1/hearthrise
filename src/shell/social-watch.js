// ════════════════════════════════════════════════════════════════════════
// src/shell/social-watch.js — A PRIVATE MESSAGE OR A FRIEND REQUEST SAYS IT ARRIVED.
//
// The friends' panel, 2026-11-01: a private message arrived with no toast (a dot on a tab, once Chat was open), and a friend
// request with nothing at all. The lines go through the alert centre, like the Weighhouse's, off what the account's social
// stores hold: a whisper the store counts as unread (pushed while not on screen), a request the server lists as asked of this
// account. One line per person while it is up; a request is told once per hero (the alerts' seen list), and it waits for an
// answer, so it does not fade. A line whose request was answered or whose message was read goes at once, wherever that was done (party
// panel 2026-11-03: "Kell wants to be your friend" stood through a whole hunt after Accept). Nothing here gates or spends anything, and
// no message's text is shown: the chat is where it is read.
// A CLAN'S WORD (1127-clan-nudge.sql; QA pass 15 B: an invite and a removal told nobody) is said the moment the server pushes it: an invite
// with Accept (the account's ordinary join, the server's to decide), a removal naming the clan and who removed this account. Each push is news.
// ════════════════════════════════════════════════════════════════════════

import { pathShows } from '../session/path-sections.js';
import { levelOf } from '../session/character-sections.js';
import { alertsResidueOf } from './alert-prefs.js';
import { t } from '../render/player-text.js';
import { lateImport } from '../utils/late-import.js';
import { DEVICE_PREF } from '../render/device-prefs.js';
import { whisperWords } from './private-chat.js';

/* the Level a hero has before its account is told of open clans: the first days are the player's own */
const CLAN_LEVEL = 10;

/* the clan's reads load on need, by URL, as the alerts' Accept asks for them (widgets/alerts.js CLAN_INTENTS; SITE-10) */
const CLAN_INTENTS = new URL('../session/clan-intents.js', import.meta.url).href + new URL(import.meta.url).search;

const CLAN_ALERTS = Object.freeze({ invite: 'clan.invite_alert', removed: 'clan.removed_alert', request: 'clan.request_alert', accepted: 'clan.accepted_alert', joined: 'clan.joined_alert', map: 'clan.map_alert', mapfound: 'clan.found_alert', supply: 'clan.supply_alert', given: 'clan.given_alert', filled: 'clan.filled_alert' });
/** A clan's word in the alert's own words (1127-clan-nudge.sql's payload). Pure. */
export function clanAlertWords(w) {
  const name = (w.tag ? '[' + w.tag + '] ' : '') + w.clan;
  return t(CLAN_ALERTS[w.kind], { name, by: w.by || '?' });
}

/** @returns {{destroy(): void}} */
export function mountSocialWatch(account, alerts) {
  const social = account.social;
  if (!social) return { destroy() {} };
  const told = new Set();
  const viewed = () => (account.viewed !== null && account.viewed !== undefined ? account.character(account.viewed) : null);

  /* AN INVITE MADE WHILE THIS PAGE WAS CLOSED (first-hour audit 2026-12-18): while the Path keeps the Clan window shut and nothing here opens it,
     the server is asked once a page which clans invite this account (clan-intents.js readRoster, social-session.js clanDoor). A MEMBER IS ASKED FOR TOO (1572-clan-basics.sql): a leader who was away when
     someone asked to join, and a clan whose leader stopped playing, hear it here once a page. */
  /* ...and an account in none, from Level 10, until it has been told once that open clans are playing (3900-clan-doors.sql `open_clans`) */
  const lonely = () => account.characters().some((o) => (levelOf(o) || { level: 0 }).level >= CLAN_LEVEL) && !account.characters().some((o) => (alertsResidueOf(o).seen || []).includes('clanopen'));
  let clansAsked = false;
  function askClans() {
    if (clansAsked || !social.chat || social.chat.loading || (!social.chat.clan && pathShows(account.characters(), account)('clan') && !lonely())) return;
    clansAsked = true;
    lateImport(CLAN_INTENTS).then((m) => m.readRoster(account).then((r) => {
      const cs = viewed();
      if (cs) for (const w of m.clanWaits(r)) alerts.say(cs, { ...w, kind: 'clan', session: null });
    })).catch(() => {});
  }

  function check() {
    const asked = new Set(social.friends.incoming().map((p) => 'friend:' + p.id));
    const unread = new Set(social.whispers.conversations().filter((c) => c.unread > 0).map((c) => c.id));
    for (const a of alerts.list()) if ((a.kind === 'friend' && !asked.has(a.id)) || (a.kind === 'whisper' && !unread.has(a.peer)) || (a.kind === 'claninvite' && social.chat && social.chat.clan)) alerts.dismiss(a.key);
    const cs = viewed();
    if (!cs) return;
    askClans();
    const up = alerts.list();
    for (const c of social.whispers.conversations()) {
      const last = c.unread > 0 ? social.whispers.lines(c.tab).at(-1) : null;
      if (!last) continue;
      const id = 'whisper:' + c.id + ':' + last.id, had = up.find((a) => a.kind === 'whisper' && a.peer === c.id);
      /* a line already up stands for the newest whisper too: closing it closes what it says, for good (QA pass 10) */
      if (had) { had.id = id; had.text = whisperWords(c.name); }
      else alerts.say(cs, { id, kind: 'whisper', session: null, peer: c.id, tab: c.tab, transient: true, text: whisperWords(c.name) });
    }
    for (const p of social.friends.incoming()) {
      if (told.has(p.id)) continue;
      told.add(p.id);
      alerts.say(cs, { id: 'friend:' + p.id, kind: 'friend', session: null, text: t('shell.sent_a_friend_request', { name: p.name }) });
    }
  }

  let n = 0;   // each push is news: a renewed invite says it again
  function clanWord(w) {
    const cs = viewed();
    if (!cs || !CLAN_ALERTS[w.kind]) return;   // a scrap shared or a wrong dig: Clan Chat says it, and an open Clan window reads again
    if ((w.kind === 'given' || w.kind === 'filled') && typeof cs.load === 'function') cs.load();   // goods came into Storage: one read, once a gift
    const id = (w.kind === 'invite' ? 'claninvite:' + w.clanId : 'clan' + w.kind + ':' + w.clan) + ':' + Date.now() + ':' + (++n);
    if (w.kind === 'invite' && w.clanId) alerts.say(cs, { id, kind: 'claninvite', session: null, clanId: w.clanId, transient: true, text: clanAlertWords(w) });
    else if (w.kind !== 'invite') alerts.say(cs, { id, kind: 'clan', session: null, transient: true, text: clanAlertWords(w) });
  }

  const off = social.subscribe(check);
  const offClan = typeof social.onClan === 'function' ? social.onClan(clanWord) : () => {};
  /* Streamer Mode turned: a line already up says a name no more, or says it again */
  const win = typeof window !== 'undefined' ? window : null;
  if (win) win.addEventListener(DEVICE_PREF, check);
  return { destroy() { off(); offClan(); if (win) win.removeEventListener(DEVICE_PREF, check); } };
}
