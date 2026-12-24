// src/data/text/late/forge.js — the 'forge.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { FORGE_TEXT } from '../forge.js';

addText('forge', FORGE_TEXT);
