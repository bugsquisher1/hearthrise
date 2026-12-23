// src/data/text/late/annex.js — the 'annex.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ANNEX_TEXT } from '../annex.js';

addText('annex', ANNEX_TEXT);
