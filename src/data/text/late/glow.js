// src/data/text/late/glow.js — the 'glow.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { GLOW_TEXT } from '../glow.js';

addText('glow', GLOW_TEXT);
