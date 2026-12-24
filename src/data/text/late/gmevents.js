// src/data/text/late/gmevents.js — the 'gmevents.' words, for the module that reads them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { GMEVENTS_TEXT } from '../gmevents.js';

addText('gmevents', GMEVENTS_TEXT);
