// src/shell/quest-words.js — a quest's reward in words, for the Tasks list (./widgets/iron-tasks.js) and the Quests window (./windows/quests.js).
import '../data/text/late/quests.js';
import { paysOf } from '../session/quest-sections.js';
import { t } from '../render/player-text.js';
import { whole } from '../render/format.js';
import { itemNameFor } from './widgets/bits.js';

/** "Traveler Cape ×4", said one way on the card, in Tasks and in Quests ("4 Traveler Capes" stood beside "Belt ×4", played 2026-12-31) */
export const timesWords = (item, n) => itemNameFor(item, 1) + (n > 1 ? '\u00a0×' + whole(n) : '');
/** What a quest pays, in words; of a choice, "Choose One: ..." */
export const givesWords = (q) => (q.gives.some((g) => g.pick) && paysOf(q).length > 1 ? t('quests.choose_one') + ': ' : '') + paysOf(q).map((p) => timesWords(p.item, p.qty)).join(', ');
