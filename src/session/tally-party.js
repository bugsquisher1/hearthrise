// ════════════════════════════════════════════════════════════════════════
// src/session/tally-party.js — TAMSIN'S TALLY IN A PARTY: THE CARDS AND THE SETTING, READ SAFELY, AND THEIR TWO VERBS.
//
// The `tally_party` section (supabase/migrations/1177-tally-party.sql hr_tally_party_view):
//   { follow, asks: [{ id, task, hunt, from, reason, at, own }] }
// follow  "Auto-accept the party leader's choices" for this hero (a server column, so it works with the browser closed)
// asks    tasks another hero of this party took, offered to this hero; gone when answered, after 24 hours or when the party changes.
//         A No thanks is remembered 24 hours (1182-tally-decline-remembered.sql): that task is not offered again, nor auto-taken
// own     a STANDING TAKE (1199-tally-own-take.sql): this account's own hero took it and this hero could not yet (hunting, no room).
//         It has no clock and no Take: the server lands it at the hero's next start or when a place frees; only No thanks ends it
// The alert card shows `follow` beside Take / No thanks (src/shell/widgets/alerts.js followBox), as the Tally window does.
// The section is REPLACED by each envelope (CLAUDE.md §6). Null = the server sent none: the setting stays off (fail safe).
//   answerAsk(account, cs, ask, take)   hr_tally_ask_answer: take or decline one card
//   setFollow(account, cs, on)          hr_party_follow_set
// On ok the hero takes the envelope the answer carries (rule 11; a load when it carries none), so the card and the box change only from
// the server's envelope.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID = /^[a-z0-9_]{1,64}$/;
const REASON = /^[a-z_]{1,32}$/;
const SEEN = new WeakMap();
const newIdem = () => globalThis.crypto.randomUUID();
const usable = (account, cs) => !!account && !!account.server && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot);
const refuse = () => Promise.resolve({ ok: false, error: 'bad_intent' });

/** Parse one `tally_party` section object (pure; cached per object, so a new envelope is a new parse). */
export function parseTallyParty(v) {
  if (!isObj(v)) return null;
  if (SEEN.has(v)) return SEEN.get(v);
  const asks = (Array.isArray(v.asks) ? v.asks : []).slice(0, 6)
    .filter((a) => isObj(a) && UUID.test(String(a.id)) && ID.test(String(a.task)))
    .map((a) => Object.freeze({ id: a.id, task: a.task, hunt: ID.test(String(a.hunt)) ? a.hunt : null,
      from: typeof a.from === 'string' && a.from ? a.from.slice(0, 24) : null,
      reason: REASON.test(String(a.reason)) ? a.reason : null, at: typeof a.at === 'string' ? a.at : null, own: a.own === true }));
  const out = Object.freeze({ follow: v.follow === true, asks: Object.freeze(asks) });
  SEEN.set(v, out);
  return out;
}

/** This hero's `tally_party` section, or null when the server sent none. */
export function tallyPartyOf(cs) {
  return parseTallyParty(cs && typeof cs.read === 'function' ? cs.read('tally_party') : undefined);
}

async function settled(ans, cs) {
  const b = ans && isObj(ans.body) ? ans.body : {};
  if (ans && ans.ok && b.ok === true) {
    if (typeof cs.load === 'function') await cs.load(isObj(b.envelope) ? b.envelope : null);
    return { ok: true, declined: b.declined === true };
  }
  await afterRefusal(cs, ans);
  return { ok: false, error: (typeof b.error === 'string' && b.error) || (ans && ans.error) || 'refused' };
}

/** Take (true) or decline (false) one card of this hero's. */
export function answerAsk(account, cs, ask, take) {
  if (!usable(account, cs) || !UUID.test(String(ask)) || typeof take !== 'boolean') return refuse();
  return askVia(cs, 'tally_ask', async () => settled(await account.server.rpc('hr_tally_ask_answer',
    { p_slot: cs.slot, p_ask: ask, p_take: take, p_idem: newIdem() }), cs));
}

/** "Auto-accept the party leader's choices" on or off for this hero. */
export function setFollow(account, cs, on) {
  if (!usable(account, cs) || typeof on !== 'boolean') return refuse();
  return askVia(cs, 'party_follow_set', async () => settled(await account.server.rpc('hr_party_follow_set',
    { p_slot: cs.slot, p_on: on, p_idem: newIdem() }), cs));
}
