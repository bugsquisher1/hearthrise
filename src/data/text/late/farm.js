// src/data/text/late/farm.js — the 'farm.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { FARM_TEXT } from '../farm.js';

addText('farm', FARM_TEXT);
