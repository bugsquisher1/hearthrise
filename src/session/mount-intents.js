// ════════════════════════════════════════════════════════════════════════
// src/session/mount-intents.js — THE TOWN MOUNTS: THE PICK (1569-mounts.sql).
//
//   pickMount(account, cs, mount | null)      ONE hr_mount_pick: this hero rides an owned mount, or none. Moves no value.
// On ok the answer IS the hero's envelope (rule 11), taken as the character. A refusal the server answered reads this hero once (quoted-ask.js). Its words: src/data/refusal-words.js `mount_pick`.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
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

/** Ride owned mount `mount`, or none with null. Resolves { ok: true, mount } or the refusal. */
export async function pickMount(account, cs, mount) {
  const verb = 'mount_pick';
  if (!usable(account, cs) || (mount !== null && !mountOf(mount))) return { ok: false, error: 'bad_intent', verb };
  const r = await askVia(cs, verb, async () => answer(cs, verb, await account.server.rpc('hr_mount_pick', { p_slot: cs.slot, p_mount: mount })));
  return r.ok ? { ok: true, mount } : r;
}
