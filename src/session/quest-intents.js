// ════════════════════════════════════════════════════════════════════════
// src/session/quest-intents.js — CLAIMING A FINISHED QUEST (hr_quest_claim, 3505-account-quests.sql).
//
// ONE intent naming this character's slot and the quest. The server judges it finished from its own rows and pays it once an account, whoever asks and however
// often. A quest pays every hero, so all of the account's open heroes are read again.
//   claimQuest(account, cs, id)
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal, rereadOthers } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

export function claimQuest(account, cs, id) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !/^[a-z0-9_]{1,32}$/.test(String(id))) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'quest_claim', async () => {
    const ans = await account.server.rpc('hr_quest_claim', { p_slot: cs.slot, p_quest: id });
    if (ans && ans.ok && ans.body && ans.body.ok === true) {
      if (cs.status !== 'closed') await cs.load();
      await rereadOthers(account, cs);
      return { ok: true };
    }
    await afterRefusal(cs, ans);
    return refusalOf(ans);
  });
}
