// src/data/text/late/gmtools.js — the 'gmtools.' words, for the module that reads them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { GMTOOLS_TEXT } from '../gmtools.js';

addText('gmtools', GMTOOLS_TEXT);
