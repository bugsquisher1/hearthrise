// src/data/text/late/gmbugs.js — the 'gmbugs.' words, for the module that reads them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { GMBUGS_TEXT } from '../gmbugs.js';

addText('gmbugs', GMBUGS_TEXT);
