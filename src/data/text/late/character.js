// src/data/text/late/character.js — the 'character.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CHARACTER_TEXT } from '../character.js';

addText('character', CHARACTER_TEXT);
