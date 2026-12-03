// ════════════════════════════════════════════════════════════════════════
// src/session/press-keys.js — ONE PRESS, ONE KEY, UNTIL THE SERVER'S ANSWER IS KNOWN.
//
// QA pass 13: a reply lost after the server acted read "No connection, nothing changed", and the next press paid again
// under a fresh key. Every intent (a Postgres verb with p_idem, an engine verb with intentId) goes out through here
// (src/session/server.js), the one door, so no caller has to remember it.
//
//   AN ANSWER THAT NEVER CAME (lostAnswer: the network, a wait cut off, a server error that is no word of the database's)
//   means the server may have acted. The press stays out: it is asked about again with the SAME key and the same body, backed
//   off, and at once when any other ask is answered. The server decides a key once (player_intents: hr_intent_replay, hr_apply)
//   and answers that decision every time, so the last answer is the truth of the first press: charged, entered, or refused.
//   A first refusal on a resend is asked once more: it may have raced the press itself, whose decision the next one reads.
//   A SECOND PRESS of it meanwhile rides on it (one answer, one charge); another press of the same verb by the same hero is
//   refused here (`held`), unsent. Nothing is ever sent under a second key.
//   ASKED ABOUT FOR HOLD_MS, then the press ends `unanswered`: a purchase made at the counter is never made an hour later by a
//   laptop waking up. Its key is kept: the same press again resends it, and the server replays what it decided.
//   A request that never left (`offline`: the browser was offline when the first ask went) is nothing sent, and says so.
//
// It decides nothing the server owns (CLAUDE.md §1): it only resends a key already used.
// ════════════════════════════════════════════════════════════════════════

export const HOLD_MS = 120000;
/* The server keeps a decided key 24 h (hr_intents_prune); a kept one is dropped well inside it. */
const KEEP_MS = 12 * 3600000;
/* An ask out this long with no answer is as unknown as a lost one: the same press again rides on it. */
const RIDE_MS = 2000;
const WAITS_MS = Object.freeze([1000, 2000, 4000, 5000]);
const ONCE_MORE_MS = 300;

/** Did the answer get lost, so the server may have acted? A 5xx carrying a SQLSTATE is the database's own word: its transaction
    rolled back. Pure. */
export function lostAnswer(ans) {
  return !ans || (ans.status === 0 ? ans.error === 'network' : ans.status >= 500 && !(ans.body && /^[0-9A-Z]{5}$/.test(ans.body.code)));
}

/* On a RESEND these say nothing of the first ask: not sent, a spent budget, a hunt to settle before the key is read. */
const codeOf = (ans) => (ans.body && typeof ans.body.error === 'string' ? ans.body.error : ans.error || '');
const NO_WORD = new Set(['offline', 'no_token', 'rate_limited', 'settle_first', 'http_401', 'http_429']);
const unsure = (ans) => lostAnswer(ans) || (!ans.closed && (ans.status === 401 || ans.status === 429 || NO_WORD.has(codeOf(ans))));
const yes = (ans) => !!(ans.ok && ans.body && ans.body.ok === true);
const refusal = (error) => ({ ok: false, status: 0, body: null, closed: false, error });

/**
 * @param {object} [o]
 * @param {() => number} [o.now]                       the wall clock (a laptop's sleep counts)
 * @param {(fn: () => void, ms: number) => any} [o.setTimer]
 * @param {(on: boolean) => void} [o.hold]             told when a press starts and stops being asked about (the words)
 */
export function createPressKeys(o = {}) {
  const now = o.now || (() => Date.now());
  const setTimer = o.setTimer || ((fn, ms) => setTimeout(fn, ms));
  const hold = o.hold || (() => {});
  const open = new Set();     // the presses out, and the kept keys
  const asleep = new Set();   // what a word from the server wakes: a press waiting out a lost network
  const pause = (ms, wakes) => new Promise((go) => { if (wakes) asleep.add(go); setTimer(() => { asleep.delete(go); go(); }, ms); });

  async function settle(p, body, send) {
    let ans = p.kept ? refusal('network') : await send(body);
    if (!p.kept && !lostAnswer(ans)) { open.delete(p); return ans; }
    const until = now() + HOLD_MS;
    let said = null;
    p.lost = true;
    hold(true);
    try {
      for (let n = p.kept ? -1 : 0; ; n++) {
        const no = unsure(ans) ? null : codeOf(ans);
        if (no !== null && (yes(ans) || ans.closed || said === no)) { open.delete(p); return ans; }
        if (no !== null) said = no;
        if (n >= 0) await pause(no === null ? WAITS_MS[Math.min(n, WAITS_MS.length - 1)] : ONCE_MORE_MS, ans.status === 0);
        if (now() >= until) break;
        ans = await send(body);
      }
    } finally { hold(false); p.lost = false; }
    p.kept = true;
    p.at = now();
    p.out = null;
    return refusal('unanswered');
  }

  return Object.freeze({
    /** Any answer from the server: a press waiting out a lost network asks at once. */
    wake() { for (const go of Array.from(asleep)) { asleep.delete(go); go(); } },
    /**
     * @param {string} path     the door (an RPC, the engine)
     * @param {object} payload  the whole body
     * @param {string} field    the key's field in it
     * @param {(body: object) => Promise<object>} send
     */
    press(path, payload, field, send) {
      const rest = { ...payload, [field]: null };
      const id = path + JSON.stringify(rest);
      const lane = path + '|' + payload.verb + '|' + (payload.p_slot ?? payload.slot);
      for (const p of open) if (p.kept && now() - p.at >= KEEP_MS) open.delete(p);
      let p = Array.from(open).find((x) => x.id === id && (x.kept || x.lost || now() - x.at >= RIDE_MS));
      if (p && p.out) return p.out;
      if (!p && Array.from(open).some((x) => x.lost && x.lane === lane)) return Promise.resolve(refusal('held'));
      if (!p) open.add(p = { id, lane, key: payload[field], at: now(), lost: false, kept: false, out: null });
      const out = settle(p, { ...rest, [field]: p.key }, send);
      p.out = out;
      return out;
    },
  });
}
