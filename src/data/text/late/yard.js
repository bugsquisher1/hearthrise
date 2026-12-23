// src/data/text/late/yard.js — the 'yard.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { YARD_TEXT } from '../yard.js';

addText('yard', YARD_TEXT);
