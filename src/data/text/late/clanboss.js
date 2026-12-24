// src/data/text/late/clanboss.js — the 'clanboss.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CLAN_BOSS_TEXT } from '../clanboss.js';

addText('clanboss', CLAN_BOSS_TEXT);
