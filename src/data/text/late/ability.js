// src/data/text/late/ability.js — the 'ability.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ABILITY_TEXT } from '../ability.js';

addText('ability', ABILITY_TEXT);
