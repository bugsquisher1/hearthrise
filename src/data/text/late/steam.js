// src/data/text/late/steam.js — the 'steam.' words, for the file that reads them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { STEAM_TEXT } from '../steam.js';

addText('steam', STEAM_TEXT);
