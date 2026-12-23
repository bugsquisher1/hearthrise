// src/data/text/late/ascent.js — the 'ascent.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ASCENT_TEXT } from '../ascent.js';

addText('ascent', ASCENT_TEXT);
