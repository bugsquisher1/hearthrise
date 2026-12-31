// src/data/text/late/clanmap.js — the 'clanmap.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CLAN_MAP_TEXT } from '../clanmap.js';

addText('clanmap', CLAN_MAP_TEXT);
