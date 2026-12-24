// src/data/text/late/store.js — the 'store.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { STORE_TEXT } from '../store.js';

addText('store', STORE_TEXT);
