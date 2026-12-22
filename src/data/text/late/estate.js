// src/data/text/late/estate.js — the 'estate.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ESTATE_TEXT } from '../estate.js';

addText('estate', ESTATE_TEXT);
