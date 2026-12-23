// src/data/text/late/configure.js — the 'configure.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CONFIGURE_TEXT } from '../configure.js';

addText('configure', CONFIGURE_TEXT);
