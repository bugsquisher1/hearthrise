// src/data/text/late/sheet.js — the 'sheet.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { SHEET_TEXT } from '../sheet.js';

addText('sheet', SHEET_TEXT);
