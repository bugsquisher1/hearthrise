// src/data/text/late/setwin.js — the 'setwin.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { SETWIN_TEXT } from '../setwin.js';

addText('setwin', SETWIN_TEXT);
