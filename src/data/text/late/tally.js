// src/data/text/late/tally.js — the 'tally.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { TALLY_TEXT } from '../tally.js';

addText('tally', TALLY_TEXT);
