// src/data/text/late/sinks.js — the 'sinks.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { SINKS_TEXT } from '../sinks.js';

addText('sinks', SINKS_TEXT);
