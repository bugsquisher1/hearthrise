// ════════════════════════════════════════════════════════════════════════
// src/session/mount-intents.js — THE TOWN MOUNTS: THE TWO PRESSES (1569-mounts.sql).
//
//   buyMount(account, cs, mount, priceSeen)   ONE hr_mount_buy at the price the player SAW: the mount is the account's for every hero, and this
//       hero rides it. The server refuses rather than charge another sum (quote_changed, mount_owned, insufficient_gold). For the shop's shelf.
//   pickMount(account, cs, mount | null)      ONE hr_mount_pick: this hero rides an owned mount, or none. Moves no value.
// On ok the answer IS the hero's envelope (rule 11), taken as the character; a purchase is the account's, so its other open heroes are read
// again. A refusal the server answered reads this hero once (quoted-ask.js). Its words: src/data/refusal-words.js `mount_buy`, `mount_pick`.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { newIdem } from './catch-up.js';
import { mountOf } from '../data/mounts.js';

const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function'
  && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot);

async function answer(cs, verb, ans) {
  const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
  if (ans && ans.ok && b.ok === true) {
    if (cs.status !== 'closed' && typeof cs.load === 'function') await cs.load(b);
    return { ok: true, body: b };
  }
  const r = refusalOf(ans || {});
  await afterRefusal(cs, ans || {});
  return { ...r, verb: r.verb || verb };
}

/** Buy mount `mount` at `priceSeen` gold. Resolves { ok: true, mount, gold } or the refusal { ok: false, error, verb, ... }. */
export async function buyMount(account, cs, mount, priceSeen) {
  const verb = 'mount_buy';
  if (!usable(account, cs) || !mountOf(mount) || !Number.isSafeInteger(priceSeen) || priceSeen < 1) return { ok: false, error: 'bad_intent', verb };
  const r = await askVia(cs, verb, async () => answer(cs, verb,
    await account.server.rpc('hr_mount_buy', { p_slot: cs.slot, p_mount: mount, p_price: priceSeen, p_idem: newIdem() })));
  if (!r.ok) return r;
  const all = typeof account.characters === 'function' ? account.characters() : [];
  await Promise.all(all.filter((o) => o && o !== cs && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
  const c = r.body.charged && typeof r.body.charged === 'object' ? r.body.charged : {};
  return { ok: true, mount, gold: Number.isSafeInteger(c.gold) ? c.gold : priceSeen };
}

/** Ride owned mount `mount`, or none with null. Resolves { ok: true, mount } or the refusal. */
export async function pickMount(account, cs, mount) {
  const verb = 'mount_pick';
  if (!usable(account, cs) || (mount !== null && !mountOf(mount))) return { ok: false, error: 'bad_intent', verb };
  const r = await askVia(cs, verb, async () => answer(cs, verb, await account.server.rpc('hr_mount_pick', { p_slot: cs.slot, p_mount: mount })));
  return r.ok ? { ok: true, mount } : r;
}
