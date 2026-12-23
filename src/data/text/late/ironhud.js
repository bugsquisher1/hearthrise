// src/data/text/late/ironhud.js — the 'ironhud.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { IRONHUD_TEXT } from '../ironhud.js';

addText('ironhud', IRONHUD_TEXT);
