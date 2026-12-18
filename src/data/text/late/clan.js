// src/data/text/late/clan.js — the 'clan.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CLAN_TEXT } from '../clan.js';

addText('clan', CLAN_TEXT);
