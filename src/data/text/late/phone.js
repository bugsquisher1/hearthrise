// src/data/text/late/phone.js — the 'phone.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { PHONE_TEXT } from '../phone.js';

addText('phone', PHONE_TEXT);
