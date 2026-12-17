// src/data/text/late/house.js — the 'house.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { HOUSE_TEXT } from '../house.js';

addText('house', HOUSE_TEXT);
