// src/data/text/late/daily.js — the 'daily.' words, for the window that reads them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { DAILY_TEXT } from '../daily.js';

addText('daily', DAILY_TEXT);
