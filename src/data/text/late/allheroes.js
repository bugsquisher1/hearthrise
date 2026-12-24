// src/data/text/late/allheroes.js — the 'allheroes.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ALLHEROES_TEXT } from '../allheroes.js';

addText('allheroes', ALLHEROES_TEXT);
