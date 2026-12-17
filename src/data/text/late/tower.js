// src/data/text/late/tower.js — the 'tower.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { TOWER_TEXT } from '../tower.js';

addText('tower', TOWER_TEXT);
