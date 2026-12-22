// src/data/text/late/boss.js — the 'boss.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { WORLD_BOSS_TEXT } from '../boss.js';

addText('boss', WORLD_BOSS_TEXT);
