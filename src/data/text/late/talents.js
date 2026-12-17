// src/data/text/late/talents.js — the 'talents.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { TALENTS_TEXT } from '../talents.js';

addText('talents', TALENTS_TEXT);
