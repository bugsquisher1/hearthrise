// src/data/text/late/moderation.js — the 'moderation.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { MODERATION_TEXT } from '../moderation.js';

addText('moderation', MODERATION_TEXT);
