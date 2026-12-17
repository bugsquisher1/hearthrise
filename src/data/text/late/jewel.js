// src/data/text/late/jewel.js — the 'jewel.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { JEWEL_TEXT } from '../jewel.js';

addText('jewel', JEWEL_TEXT);
