// src/data/text/late/quests.js — the 'quests.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { QUESTS_TEXT } from '../quests.js';

addText('quests', QUESTS_TEXT);
