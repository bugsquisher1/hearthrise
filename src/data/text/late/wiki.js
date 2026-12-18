// src/data/text/late/wiki.js — the 'wiki.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { WIKI_TEXT } from '../wiki.js';

addText('wiki', WIKI_TEXT);
