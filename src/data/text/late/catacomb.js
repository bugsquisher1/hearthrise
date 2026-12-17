// src/data/text/late/catacomb.js — the 'catacomb.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CATACOMB_TEXT } from '../catacomb.js';

addText('catacomb', CATACOMB_TEXT);
