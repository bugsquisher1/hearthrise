// src/data/text/late/mounts.js — the 'mounts.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { MOUNTS_TEXT } from '../mounts.js';

addText('mounts', MOUNTS_TEXT);
