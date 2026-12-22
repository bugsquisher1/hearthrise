// src/data/text/late/roster.js — the 'roster.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ROSTER_TEXT } from '../roster.js';

addText('roster', ROSTER_TEXT);
