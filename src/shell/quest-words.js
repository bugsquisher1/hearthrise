// src/shell/quest-words.js — a quest's reward in words, for the Tasks list (./widgets/iron-tasks.js) and the Quests window (./windows/quests.js).
import '../data/text/late/quests.js';
import { paysOf } from '../session/quest-sections.js';
import { t } from '../render/player-text.js';
import { itemNameFor } from './widgets/bits.js';

/** What a quest pays, in words; of a choice, "Choose One: ..." */
export const givesWords = (q) => (q.gives.some((g) => g.pick) && paysOf(q).length > 1 ? t('quests.choose_one') + ': ' : '') + paysOf(q).map((p) => (p.qty > 1 ? p.qty + '\u00a0' : '') + itemNameFor(p.item, p.qty)).join(', ');
