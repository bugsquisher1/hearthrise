// src/data/text/late/arena.js — the 'arena.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ARENA_TEXT } from '../arena.js';

addText('arena', ARENA_TEXT);
