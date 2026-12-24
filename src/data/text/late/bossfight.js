// src/data/text/late/bossfight.js — the 'bossfight.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { BOSSFIGHT_TEXT } from '../bossfight.js';

addText('bossfight', BOSSFIGHT_TEXT);
