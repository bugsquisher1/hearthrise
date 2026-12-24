// src/data/text/late/criers.js — the 'criers.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CRIERS_TEXT } from '../criers.js';

addText('criers', CRIERS_TEXT);
