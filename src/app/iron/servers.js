// ════════════════════════════════════════════════════════════════════════
// src/app/iron/servers.js — ARE THE SERVERS UP, said before anyone signs in (?ui=iron). Two answers and no guess: the team's own notice
// (status.json, ../site-notice.js) and the sign-in server's health page. Until one has come nothing is claimed. Maintenance is said as a length
// of time, never a clock time (owner, 2026-12-22). Display only: no press is held back by it.
// ════════════════════════════════════════════════════════════════════════
import { SUPABASE_CONFIG } from '../../net/supabase-bootstrap.js';
import { readUp } from '../../session/server.js';
import { shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/entry.js';

const AGAIN_MS = 60000;

/** What to say of `state` ({ up: true | false | null, notice }) at `now`: { kind: 'on' | 'soon' | 'off' | '', words, left }. Pure. */
export function serverWords(state, now) {
  const n = state.notice;
  if (n && n.phase === 'now') return { kind: 'off', words: t('entry.offline'), left: '', notice: true };
  if (n && n.phase === 'soon') {
    const left = shortTime(Math.max(60000, n.at - now));
    return { kind: 'soon', words: t('entry.maintenance_in', { time: left }), left };
  }
  return state.up === true ? { kind: 'on', words: t('entry.online'), left: '' } : state.up === false ? { kind: 'off', words: t('entry.offline'), left: '' } : { kind: '', words: '', left: '' };
}

/** @param {Window} win @param {{ get: Function }} site @param {() => void} heard  something changed */
export function watchServers(win, site, heard) {
  const state = { up: /** @type {boolean | null} */ (null), notice: null };
  let askedAt = -Infinity;
  async function ask() {
    if (Date.now() - askedAt < AGAIN_MS) return;
    askedAt = Date.now();
    const [notice, up] = await Promise.all([site.get(false).catch(() => null),
      readUp(SUPABASE_CONFIG.url + '/auth/v1/health?apikey=' + encodeURIComponent(SUPABASE_CONFIG.publishableKey))]);
    state.notice = notice;
    /* no answer while this device is offline says nothing about the servers */
    state.up = up ? true : win.navigator.onLine === false ? null : false;
    heard();
  }
  return { ask, now: () => serverWords(state, Date.now()) };
}
