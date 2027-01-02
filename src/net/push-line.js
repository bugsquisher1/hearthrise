// ════════════════════════════════════════════════════════════════════════
// src/net/push-line.js — THE PUSH LINE KEPT UP: chat and the heroes' live frames ride one socket of the supabase-js client.
//
// supabase-js opens it again by itself. keepLine(client) sets how, before any topic is joined: how long each retry waits,
// what a page back from sleep or back online does, and which sign-in it carries. A topic is joined with a sign-in in hand
// or not at all (src/social/realtime.js, src/app/channel-for.js), and one the server refuses is told (pushRefused).
// ════════════════════════════════════════════════════════════════════════

/** The first wait of a retry, and the longest. */
export const RETRY = Object.freeze({ reconnectMinMs: 1000, reconnectMaxMs: 60000 });

/** Exponential reconnect delay, capped, with ±20% jitter (`rand` for tests): every retry waits by it, the library's own too
    (it asked every 10 s for ever, every page in step). Pure. */
export function reconnectDelay(attempt, rand, cfg = RETRY) {
  const n = Math.max(1, Math.floor(Number(attempt) || 1));
  const base = Math.min(cfg.reconnectMaxMs, cfg.reconnectMinMs * Math.pow(2, Math.min(n, 20) - 1));
  const r = typeof rand === 'number' && rand >= 0 && rand <= 1 ? rand : Math.random();
  return Math.round(base * (0.8 + 0.4 * r));
}

/* Pages dropped together come back spread out. One just shown again, or back online, is alone in it: its line comes back at once. */
let shownAt = -Infinity;
const lineDelay = (n) => (performance.now() - shownAt < 10000 ? (n === 1 ? 100 : 1000) : reconnectDelay(n) + Math.round(Math.random() * 4000));

const kept = new WeakSet();
/** Once a client (it outlives a sign-out), before any topic is joined. */
export function keepLine(client) {
  const rt = client.realtime, s = rt?.socketAdapter?.socket, connect = s?.connect;
  if (!connect || kept.has(client)) return;
  kept.add(client);
  /* WITH NO SIGN-IN THE LIBRARY SENDS THE GAME'S PUBLIC KEY AS ONE, and the server refuses it ("not a valid JWT", live 2026-12-30). The one
     it had stands. */
  rt.accessToken = async () => (await client.auth.getSession()).data.session?.access_token || rt.accessTokenValue;
  s.reconnectTimer.timerCalc = lineDelay; s.rejoinAfterMs = reconnectDelay;   // the socket's own, and a refused topic's (read as each topic is made)
  globalThis.document?.addEventListener?.('visibilitychange', () => { if (!document.hidden) shownAt = performance.now(); });
  /* back online: at once, not at the end of a long wait */
  globalThis.addEventListener?.('online', () => { shownAt = performance.now(); if (s.channels.length && !s.isConnected()) { s.reconnectTimer.reset(); s.reconnectTimer.scheduleTimeout(); } });
  /* A TAB BACK FROM SLEEP (2026-12-23: chat stayed silent until a reload). A socket that dies while the page is frozen is replaced as the page
     shows again, its close never told to the topics: each still reads as joined, so the library joins none of them on the new one. A topic
     that reads as joined while a socket is only being opened was joined on one that is gone: it is told so, as an ordinary drop tells it, and
     the library joins it again once the new one is up. */
  s.connect = () => { if (!s.conn) s.channels.forEach((ch) => { if (ch.isJoined()) ch.trigger('phx_error'); }); connect.call(s); };
}

const told = new Set();
/** A topic the push server refused, told once a page for each reason: console.error is reported (observability.js). No account in it. Only a
    refusal comes as an Error: a line that only dropped (a missed heartbeat, while its socket still reads as open) is no refusal. */
export function pushRefused(topic, why) {
  if (!(why instanceof Error)) return;
  const bare = (x) => String((x && x.message) || x || 'no reason given').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '…').replace(/\d+/g, '#').slice(0, 200);
  const said = '[push] ' + bare(topic) + ' refused: ' + bare(why);
  if (!told.has(said)) { told.add(said); console.error(said); }
}
