// ════════════════════════════════════════════════════════════════════════
// src/session/quest-intents.js — CLAIMING A FINISHED QUEST (hr_quest_claim, 3505-account-quests.sql).
//
// ONE intent naming this character's slot and the quest. The server judges it finished from its own rows and pays it once an account, whoever asks and however
// often. A quest pays every hero, so all of the account's open heroes are read again.
//   claimQuest(account, cs, id)
//   claimQuests(account, cs, ids)   one after the other, stopping at the first refused; the heroes are read again once, at the end
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal, rereadOthers } from './quoted-ask.js';
import { refusalOf } from './refusal.js';

export const claimQuest = (account, cs, id) => claimQuests(account, cs, [id]);

export function claimQuests(account, cs, ids) {
  if (!account || !account.server || !cs || cs.status === 'closed' || !ids.length || !ids.every((id) => /^[a-z0-9_]{1,32}$/.test(String(id)))) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'quest_claim', async () => {
    let paid = 0, no = null;
    for (const id of ids) {
      const ans = await account.server.rpc('hr_quest_claim', { p_slot: cs.slot, p_quest: id });
      if (!(ans && ans.ok && ans.body && ans.body.ok === true)) { no = ans; break; }
      paid++;
    }
    if (paid) {
      if (cs.status !== 'closed') await cs.load();
      await rereadOthers(account, cs);
    }
    if (paid === ids.length) return { ok: true };
    await afterRefusal(cs, no);
    return refusalOf(no);
  });
}
