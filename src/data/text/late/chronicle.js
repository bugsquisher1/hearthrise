// src/data/text/late/chronicle.js — the 'chronicle.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CHRONICLE_TEXT } from '../chronicle.js';

addText('chronicle', CHRONICLE_TEXT);
