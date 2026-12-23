// src/data/text/late/details.js — the 'details.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { DETAILS_TEXT } from '../details.js';

addText('details', DETAILS_TEXT);
