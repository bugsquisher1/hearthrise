// src/data/text/late/clansupply.js — the 'clansupply.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CLAN_SUPPLY_TEXT } from '../clansupply.js';

addText('clansupply', CLAN_SUPPLY_TEXT);
