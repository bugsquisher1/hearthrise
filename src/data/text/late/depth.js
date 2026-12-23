// src/data/text/late/depth.js — the 'depth.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { DEPTH_TEXT } from '../depth.js';

addText('depth', DEPTH_TEXT);
