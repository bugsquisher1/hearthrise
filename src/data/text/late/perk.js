// src/data/text/late/perk.js — the 'perk.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { PERK_TEXT } from '../perk.js';

addText('perk', PERK_TEXT);
