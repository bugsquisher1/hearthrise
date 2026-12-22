// src/data/text/late/stall.js — the 'stall.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { STALL_TEXT } from '../stall.js';

addText('stall', STALL_TEXT);
