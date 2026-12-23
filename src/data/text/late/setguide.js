// src/data/text/late/setguide.js — the 'setguide.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { SETGUIDE_TEXT } from '../setguide.js';

addText('setguide', SETGUIDE_TEXT);
