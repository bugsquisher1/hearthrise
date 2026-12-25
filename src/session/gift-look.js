// ════════════════════════════════════════════════════════════════════════
// src/session/gift-look.js — PICKING THE ACCOUNT'S ONE CHRISTMAS LOOK, FOR GOOD (hr_gift_look_pick, 2970-gift-looks.sql).
//
// ONE intent naming this character's slot and the look. The server holds one an account, whoever asks first and however often. Picked or refused, the
// character is re-read: what is owned, and what may still be picked, show only from the envelope.
//   pickGiftLook(account, cs, look)
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

export function pickGiftLook(account, cs, look) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !/^[a-z0-9_]{1,48}$/.test(String(look))) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'gift_look_pick', async () => {
    const ans = await account.server.rpc('hr_gift_look_pick', { p_slot: cs.slot, p_look: look });
    if (ans && ans.ok && ans.body && ans.body.ok === true) { if (cs.status !== 'closed') await cs.load(); return { ok: true }; }
    await afterRefusal(cs, ans);
    return refusalOf(ans);
  });
}
