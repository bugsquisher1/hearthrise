// src/data/text/late/market.js — the 'market.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { MARKET_TEXT } from '../market.js';

addText('market', MARKET_TEXT);
