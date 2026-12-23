// ════════════════════════════════════════════════════════════════════════
// src/app/iron/servers.js — ARE THE SERVERS UP, said before anyone signs in (?ui=iron). Two answers and no guess: the team's own notice
// (status.json, ../site-notice.js) and the sign-in server's health page. Until one has come nothing is claimed. Maintenance is said as a length
// of time, never a clock time (owner, 2026-12-22). Display only: no press is held back by it.
// ════════════════════════════════════════════════════════════════════════
import { SUPABASE_CONFIG } from '../../net/supabase-bootstrap.js';
import { readServed } from '../../session/server.js';
import { shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import '../../data/text/late/entry.js';

const AGAIN_MS = 60000;
/* any answer but a server's own failure means it is up: a refused key is still an answer, and no player reads what it said */
const answered = async (/** @type {any[]} */ ...a) => { const r = await globalThis.fetch(.../** @type {[string]} */ (a)); return /** @type {Response} */ (/** @type {unknown} */ ({ ok: r.status < 500, text: async () => '' })); };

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
    const [notice, health] = await Promise.all([site.get(false).catch(() => null),
      readServed(SUPABASE_CONFIG.url + '/auth/v1/health?apikey=' + encodeURIComponent(SUPABASE_CONFIG.publishableKey), answered)]);
    state.notice = notice;
    /* no answer while this device is offline says nothing about the servers */
    state.up = health !== null ? true : win.navigator.onLine === false ? null : false;
    heard();
  }
  return { ask, now: () => serverWords(state, Date.now()) };
}
