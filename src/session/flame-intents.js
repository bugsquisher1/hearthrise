// ════════════════════════════════════════════════════════════════════════
// src/session/flame-intents.js — THE COMPANY FLAME'S TWO PRESSES (lane/cloud-company-flame; 21-flame-temper-imbue-loot.md sections 1.4 and
//   1.5; the verbs are 1063-flame-temper.sql's hr_flame_burn and 1130-lever-sweep.sql's hr_flame_stoke_set).
//
//   burnRemains(account, cs, item, count)  ONE hr_flame_burn(p_item, p_count, p_slot, p_idem): up to `count` of Remains `item` from this
//       hero's bag onto the account's fire. The server takes only what fits the room (the rest stays in the bag), prices each unit by
//       the fuel's band and the company's top Level from its own catalogue, and journals the burn; this names only the item, how many
//       the player asked to burn and a fresh key, never a height, a worth or a luck. Refusals: not_open, bad_item, bad_count, none_held,
//       flame_full, rate_limited, no_character.
//   setSellRest(account, cs, on)           ONE hr_flame_stoke_set: the rule whole with sell_rest on or off (1250-flame-sell-rest.sql)
//   setStoke(account, cs, keep)            ONE hr_flame_stoke_set(p_rule, p_slot, p_idem): the stoke rule's target, Keep full, Keep 2/3 or
//       Off (`keep`: 'full' | 'two_thirds' | 'off'), the rest of the rule sent back as the server holds it. Refused hunt_open while any
//       hero of the account hunts (every commit of the account's hunts reads the rule: Security C-2), bad_rule, rate_limited.
//
// The flame is the ACCOUNT's: on ok the answer's envelope is this hero (rule 11) and the account's other open heroes are read again, so
// every hero's `flame` section is the server's (CLAUDE.md §6: replaced by each envelope, never predicted). A refusal the server
// answered re-reads this hero once (quoted-ask.js afterRefusal) and resolves { ok: false, error, verb } for intent-words.js.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { newIdem } from './catch-up.js';
import { STOKE_KEEPS, flameOf } from './flame-sections.js';

export const BURN_VERB = 'flame_burn';
export const STOKE_VERB = 'flame_stoke';
const ITEM = /^[a-z0-9_]{1,64}$/;
/* hr_flame_burn's own bound on one press (bad_count past it) */
const COUNT_MAX = 100000;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function'
  && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot);

function rereadOthers(account, cs) {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  return Promise.all(all.filter((o) => o !== cs && o && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
}

/* the answer's envelope taken as this hero, then the account's other heroes read again (their `flame` section moved too) */
async function landed(account, cs, b) {
  if (cs.status !== 'closed' && typeof cs.load === 'function') await cs.load(isObj(b.envelope) ? b.envelope : null);
  await rereadOthers(account, cs);
}

async function refused(cs, ans, verb) {
  const r = refusalOf(ans || {});
  await afterRefusal(cs, ans || {});
  return { ...r, verb };
}

/** Burn up to `count` of Remains `item`. Resolves { ok: true, item, burned, kept } (the server's counts) or the refusal. */
export function burnRemains(account, cs, item, count) {
  if (!usable(account, cs) || typeof item !== 'string' || !ITEM.test(item) || !Number.isSafeInteger(count) || count < 1 || count > COUNT_MAX) {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: BURN_VERB });
  }
  return askVia(cs, BURN_VERB, async () => {
    const ans = await account.server.rpc('hr_flame_burn', { p_item: item, p_count: count, p_slot: cs.slot, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && b.ok === true)) return refused(cs, ans, BURN_VERB);
    await landed(account, cs, b);
    const n = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
    return { ok: true, verb: BURN_VERB, item, burned: n(b.burned), kept: n(b.kept) };
  });
}

/** Set the stoke rule's target. Resolves { ok: true, keep } or the refusal. */
export function setStoke(account, cs, keep) {
  if (!usable(account, cs) || !STOKE_KEEPS.includes(keep)) return Promise.resolve({ ok: false, error: 'bad_intent', verb: STOKE_VERB });
  const f = flameOf(cs);
  const rule = { ...((f && f.stoke) || {}), keep };
  return askVia(cs, STOKE_VERB, async () => {
    const ans = await account.server.rpc('hr_flame_stoke_set', { p_rule: rule, p_slot: cs.slot, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && b.ok === true)) return refused(cs, ans, STOKE_VERB);
    await landed(account, cs, b);
    return { ok: true, verb: STOKE_VERB, keep };
  });
}

/** Turn the stoke rule's "Sell the rest" on or off (1250-flame-sell-rest.sql: the settle sells the Remains the fire did not take, at the
    vendor's bid). The rule goes back whole with that one part changed. Resolves { ok: true, sellRest } or the refusal. */
export function setSellRest(account, cs, on) {
  const f = flameOf(cs);
  if (!usable(account, cs) || typeof on !== 'boolean' || !f || !f.keep) return Promise.resolve({ ok: false, error: 'bad_intent', verb: STOKE_VERB });
  const rule = { ...(f.stoke || {}), keep: f.keep, sell_rest: on };
  return askVia(cs, STOKE_VERB, async () => {
    const ans = await account.server.rpc('hr_flame_stoke_set', { p_rule: rule, p_slot: cs.slot, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && b.ok === true)) return refused(cs, ans, STOKE_VERB);
    await landed(account, cs, b);
    return { ok: true, verb: STOKE_VERB, sellRest: on };
  });
}
