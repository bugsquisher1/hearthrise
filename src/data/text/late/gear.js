// src/data/text/late/gear.js — the 'gear.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { GEAR_TEXT } from '../gear.js';

addText('gear', GEAR_TEXT);
