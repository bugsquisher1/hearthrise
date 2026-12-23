// src/data/text/late/roads.js — the 'roads.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { ROADS_TEXT } from '../roads.js';

addText('roads', ROADS_TEXT);
