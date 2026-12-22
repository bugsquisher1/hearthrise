// src/data/text/late/chests.js — the 'chests.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CHESTS_TEXT } from '../chests.js';

addText('chests', CHESTS_TEXT);
