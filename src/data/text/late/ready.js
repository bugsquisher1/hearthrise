// src/data/text/late/ready.js — the 'ready.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { READY_TEXT } from '../ready.js';

addText('ready', READY_TEXT);
