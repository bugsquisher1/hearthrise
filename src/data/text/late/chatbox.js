// src/data/text/late/chatbox.js — the 'chatbox.' words, for the modules that read them: a side-effect import, never on the town's load (TH-7).
import { addText } from '../../player-text.js';
import { CHATBOX_TEXT } from '../chatbox.js';

addText('chatbox', CHATBOX_TEXT);
