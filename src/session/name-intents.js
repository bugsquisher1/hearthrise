// ════════════════════════════════════════════════════════════════════════
// src/session/name-intents.js — A NAME A GAME MASTER TOOK BACK, CHOSEN AGAIN (1275-mod-force-rename-heroes.sql).
//
// ONE intent naming this hero's slot, the cleaned name and a fresh key: hr_character_name_set. The server names only a hero on a
// moderator's placeholder (the `rename` section says `moderated`), free; any other named hero is refused already_named, and the name
// rules, a held name or a taken one come back as refusals in words. On ok the hero is re-read: the new name shows only from the envelope.
//   nameHero(account, cs, name)   the free name, or { ok: false, error: 'bad_name' } with nothing sent for a name outside 3-20
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

/** Name a hero a Game Master took the name back from: free, once. */
export function nameHero(account, cs, name) {
  const n = String(name || '').trim().replace(/\s+/g, ' ');
  if (!account || !account.server || !cs || n.length < 3 || n.length > 20) return Promise.resolve({ ok: false, error: 'bad_name' });
  return askVia(cs, 'character_name_set', async () => {
    const ans = await account.server.rpc('hr_character_name_set', { p_slot: cs.slot, p_name: n, p_idem: globalThis.crypto.randomUUID() });
    const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (ans && ans.ok && b.ok === true) { if (cs.status !== 'closed') await cs.load(); return { ok: true, name: b.name }; }
    const r = refusalOf(ans);
    await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
    return r;
  });
}
