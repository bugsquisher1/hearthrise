// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-alone.js — THE END CARD'S GO ALONE (./hunt-summary.js): a member of another player's party leaves it and hunts the card's
// ground by itself, one press (two intents in order; the second only after the server said the first). The leader and the rest are untouched: a hero
// only ever moves itself. Everything that would keep it home is judged and asked BEFORE it leaves, as a hero alone, or a refused hunt leaves it with no party.
//   aloneBlock(cs)              why the hunt would be refused (hr_hunt_enter_check: its job, a full bag, no Stamina), or ''
//   aloneAsk(cs, hunt)          the ask before it leaves: always at least "Leave the party?" (`only`), then what ../go-ask.js asks of this hero alone
//   goAlone(cs, sc, repaint)    the press
// ════════════════════════════════════════════════════════════════════════
import { huntAgainOf, againWithBag } from '../../hunt-view/summary-model.js';
import { summariesOf } from '../../hunt-view/summary-recorder.js';
import { bagOf, lootRoomOf } from '../../session/item-sections.js';
import { staminaOf } from '../../session/hunt-sections.js';
import { t } from '../../render/player-text.js';
import { asksFirst } from '../armed-ask.js';
import { goAskOf, dryWords, yardWords } from '../go-ask.js';
import { packFor } from '../hunt-list.js';
import { refusalWords, runIntent } from '../intent-words.js';
import { jobBlock } from '../job-words.js';

export function aloneBlock(cs) {
  const room = lootRoomOf(cs), st = staminaOf(cs);
  return jobBlock(cs) || (room && room.full ? refusalWords('bag_and_storage_full') : '') || (st && st.shownMs <= 0 ? refusalWords('no_stamina') : '');
}

export function aloneAsk(cs, hunt) {
  const ask = goAskOf(cs, hunt, { party: null, heroes: [cs], dry: dryWords([cs], hunt), yard: yardWords([cs]) });
  const leave = t('party.leave_ask');
  return ask ? { ...ask, key: 'alone:' + ask.key, words: leave + ' ' + ask.words } : { key: 'alone:leave', words: leave, only: true };
}

export function goAlone(cs, sc, repaint) {
  const list = summariesOf(cs);
  const args = huntAgainOf(list.find((s) => s.id === sc.pick) || list[0]);
  if (!args || sc.pending) return;
  if (aloneBlock(cs) || asksFirst(sc, aloneAsk(cs, args.hunt))) { repaint(); return; }
  runIntent(sc, repaint, async () => {
    const left = await cs.leaveParty();
    return left && left.ok ? cs.huntAgain(againWithBag(args, packFor(bagOf(cs)))) : left;
  }, t('hunting.setting_out'), () => t('hunting.setting_out'), cs);
}
