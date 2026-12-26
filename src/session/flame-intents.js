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
//   setSpareBones(account, cs, { on, keep })  ONE hr_flame_stoke_set: the rule whole with burn_bones or keep_bones changed (3186-hearth-spare-bones.sql)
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
import { SPARE_BONES } from '../data/spare-bones.js';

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
async function landed(account, cs, b, more = false) {
  if (cs.status !== 'closed' && typeof cs.load === 'function') await cs.load(isObj(b.envelope) ? b.envelope : null);
  if (!more) await rereadOthers(account, cs);
}

async function refused(cs, ans, verb) {
  const r = refusalOf(ans || {});
  await afterRefusal(cs, ans || {});
  return { ...r, verb };
}

/** Burn every Remains `item` in the bags of `heroes` ({ cs, qty } each), one hr_flame_burn a hero, in turn, until the fire is full (playtest loop 12: the
    one shared fire asked for the same press on each of four heroes). Resolves { ok: true, burned, kept } over them all, or the first refusal when
    nothing burned. */
export async function burnRemainsOfAll(account, heroes, item) {
  let burned = 0, kept = 0, bad = null;
  for (const [i, h] of heroes.entries()) {
    /* a stack in Storage (`stored`) comes to the bag first, and what the fire did not take goes back (a hunt-drops playtest: "No Remains in bag" with 165 there) */
    const out = bad || !h.stored ? null : await h.cs.moveStorage(item, h.qty, 'withdraw');
    const r = bad || (out && !out.ok) ? out : await burnRemains(account, h.cs, item, h.qty, i < heroes.length - 1);
    const back = h.stored && out && out.ok ? (r && r.ok ? r.kept || 0 : h.qty) : 0;
    if (back > 0) await h.cs.moveStorage(item, back, 'deposit');
    if (r && r.ok) { burned += r.burned || 0; kept += r.kept || 0; } else { bad = bad || r; kept += h.qty; }
  }
  if (bad && heroes.length > 1) await rereadOthers(account, heroes[0].cs);
  return bad && !burned ? bad : { ok: true, verb: BURN_VERB, item, burned, kept };
}

/** Burn up to `count` of Remains `item`. Resolves { ok: true, item, burned, kept } (the server's counts) or the refusal. `more`: another
    hero's burn follows, so the others are read again after that one. */
export function burnRemains(account, cs, item, count, more = false) {
  if (!usable(account, cs) || typeof item !== 'string' || !ITEM.test(item) || !Number.isSafeInteger(count) || count < 1 || count > COUNT_MAX) {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: BURN_VERB });
  }
  return askVia(cs, BURN_VERB, async () => {
    const ans = await account.server.rpc('hr_flame_burn', { p_item: item, p_count: count, p_slot: cs.slot, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && b.ok === true)) return refused(cs, ans, BURN_VERB);
    await landed(account, cs, b, more);
    const n = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
    return { ok: true, verb: BURN_VERB, item, burned: n(b.burned), kept: n(b.kept) };
  });
}

/* THE ONE STOKE PRESS (hr_flame_stoke_set): the rule as the section holds it, with one part changed; `said` is the answer's own field */
function sendRule(account, cs, rule, said) {
  return askVia(cs, STOKE_VERB, async () => {
    const ans = await account.server.rpc('hr_flame_stoke_set', { p_rule: rule, p_slot: cs.slot, p_idem: newIdem() });
    const b = ans && isObj(ans.body) ? ans.body : {};
    if (!(ans && ans.ok && b.ok === true)) return refused(cs, ans, STOKE_VERB);
    await landed(account, cs, b);
    return { ok: true, verb: STOKE_VERB, ...said };
  });
}

/** Set the stoke rule's target. Resolves { ok: true, keep } or the refusal. */
export function setStoke(account, cs, keep) {
  if (!usable(account, cs) || !STOKE_KEEPS.includes(keep)) return Promise.resolve({ ok: false, error: 'bad_intent', verb: STOKE_VERB });
  const f = flameOf(cs);
  return sendRule(account, cs, { ...((f && f.stoke) || {}), keep }, { keep });
}

/** Turn the stoke rule's "Sell the rest" on or off (1250-flame-sell-rest.sql: the settle sells the Remains the fire did not take, at the
    vendor's bid). The rule goes back whole with that one part changed. Resolves { ok: true, sellRest } or the refusal. */
export function setSellRest(account, cs, on) {
  const f = flameOf(cs);
  if (!usable(account, cs) || typeof on !== 'boolean' || !f || !f.keep) return Promise.resolve({ ok: false, error: 'bad_intent', verb: STOKE_VERB });
  return sendRule(account, cs, { ...(f.stoke || {}), keep: f.keep, sell_rest: on }, { sellRest: on });
}

/** Which Bones a hunt's start may burn: `on` the switch, `keep` how many always stay (either one alone, or both). Resolves { ok: true } or the refusal.
    @param {any} account @param {any} cs @param {{ on?: boolean, keep?: number }} change */
export function setSpareBones(account, cs, change) {
  const { on, keep } = change;
  const f = flameOf(cs), part = {};
  if (typeof on === 'boolean') part.burn_bones = on;
  if (keep !== undefined) part.keep_bones = keep;
  if (!usable(account, cs) || !f || !f.keep || !Object.keys(part).length || (keep !== undefined && !(Number.isSafeInteger(keep) && keep >= 0 && keep <= SPARE_BONES.keepMax))) {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: STOKE_VERB });
  }
  return sendRule(account, cs, { ...(f.stoke || {}), keep: f.keep, ...part }, {});
}
