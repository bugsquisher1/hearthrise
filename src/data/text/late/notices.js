// src/data/text/late/notices.js — the 'notices.' words, for the module that reads them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { NOTICES_TEXT } from '../notices.js';

addText('notices', NOTICES_TEXT);
