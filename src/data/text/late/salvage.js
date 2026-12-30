// src/data/text/late/salvage.js — the 'salvage.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { SALVAGE_TEXT } from '../salvage.js';

addText('salvage', SALVAGE_TEXT);
