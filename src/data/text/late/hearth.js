// src/data/text/late/hearth.js — the 'hearth.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { HEARTH_TEXT } from '../hearth.js';

addText('hearth', HEARTH_TEXT);
