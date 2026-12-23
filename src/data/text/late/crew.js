// src/data/text/late/crew.js — the 'crew.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CREW_TEXT } from '../crew.js';

addText('crew', CREW_TEXT);
