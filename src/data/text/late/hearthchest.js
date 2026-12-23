// src/data/text/late/hearthchest.js — the 'hearthchest.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { HEARTHCHEST_TEXT } from '../hearthchest.js';

addText('hearthchest', HEARTHCHEST_TEXT);
