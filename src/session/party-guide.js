// ════════════════════════════════════════════════════════════════════════
// src/session/party-guide.js — THE PARTY'S GUIDE IN THE BROWSER: THE SERVER'S QUOTE FOR THE HERO'S PARTY, AND ONE SHARE BOUGHT
//   (lane/trait-reroll, 2026-12-19; supabase/migrations/1369-party-guide.sql).
//
//   askGuide(account, cs, opened, done)   reads hr_guide_quote when one is owed (./held-quote.js): the party's seats moved, or the hero was
//                         read again (a friend's share nudges every seat: hr_party_nudge), so a share bought elsewhere shows here
//   guideOf(cs)           { loading, off, why, q }, q { why, state: 'none' | 'waiting' | 'out', guide, shares, shareMax, fee,
//                         guides: [{ guide, luckPm, xpPm }], paid: [{ name, n }] }: `why` no share can be bought now, or null
//   hireGuide(account, cs, guide)   ONE hr_guide_hire at the fee the held quote shows, nothing else of the client's
// An ok answer IS the character (rule 11) and its `guide` the fresh quote; a refusal's fresh quote takes the held one's place. Every fee,
// share and permille is the server's.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { heldQuote } from './held-quote.js';
import { partyMembershipOf } from './party-sections.js';

const NAME = /^[a-z0-9_]{1,64}$/;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const id = (v) => (typeof v === 'string' && NAME.test(v) ? v : null);
const list = (v) => (Array.isArray(v) ? v.filter(isObj) : []);

function parse(b) {
  if (b.ok !== true || !['none', 'waiting', 'out'].includes(b.state)) return null;
  return Object.freeze({ why: typeof b.why === 'string' ? b.why : null, state: b.state, guide: id(b.guide), shares: count(b.shares) ?? 0, shareMax: count(b.share_max) ?? 0, fee: count(b.fee),
    guides: Object.freeze(list(b.guides).filter((g) => id(g.guide)).map((g) => Object.freeze({ guide: g.guide, luckPm: count(g.luck_pm) ?? 0, xpPm: count(g.xp_pm) ?? 0 }))),
    paid: Object.freeze(list(b.paid).map((p) => Object.freeze({ name: typeof p.name === 'string' ? p.name : '', n: count(p.n) ?? 0 }))) });
}
const HOLD = heldQuote((server, args) => server.rpc('hr_guide_quote', args), parse, { every: 2500, wait: 30000, versioned: false });

/* each read of the hero counted, so a nudged read asks for the quote again */
const READS = new WeakMap();
function readsOf(cs) {
  const r = READS.get(cs) || { record: null, n: 0 };
  if (r.record !== cs.record) { r.record = cs.record; r.n++; READS.set(cs, r); }
  return r.n;
}
const partyKey = (cs) => { const p = cs ? partyMembershipOf(cs) : null; return p ? String(p.id) : ''; };
/* ...while the party is in town: out hunting nothing can be bought, and a hunting hero is read with every settle */
const movedOf = (cs) => { const p = partyMembershipOf(cs); return (p && p.seats.some((s) => s.hunting) ? '' : readsOf(cs)) + '|' + (p ? p.seats.map((s) => s.seat + ':' + (s.hunting ? 1 : 0)).join() : ''); };

export const askGuide = (account, cs, opened, done) => partyKey(cs) !== '' && HOLD.ask(account, cs, partyKey(cs), { p_slot: cs.slot }, opened, movedOf(cs), done);
export const guideOf = (cs) => HOLD.of(cs, partyKey(cs));

/** Buy the next share of `guide` for the hero's party. */
export function hireGuide(account, cs, guide) {
  const key = partyKey(cs), q = key ? HOLD.of(cs, key).q : null;
  if (!account || !account.server || !q || q.why !== null || q.fee === null || !q.guides.some((g) => g.guide === guide) || (q.state === 'waiting' && q.guide !== guide)) {
    return Promise.resolve({ ok: false, error: 'bad_intent' });
  }
  return askVia(cs, 'guide_hire', async () => {
    const ans = await account.server.rpc('hr_guide_hire', { p_slot: cs.slot, p_guide: guide, p_fee: q.fee, p_idem: globalThis.crypto.randomUUID() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (ans && ans.ok && b.ok === true) {
      if (cs.status !== 'closed') await cs.load(b);
      HOLD.take(cs, key, b.guide, movedOf(cs));
      return { ok: true };
    }
    HOLD.take(cs, key, b.quote, movedOf(cs));
    const r = { ...refusalOf(ans || {}), verb: 'guide_hire' };
    await afterRefusal(cs, ans);
    return r;
  });
}
