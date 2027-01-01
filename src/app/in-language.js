// ════════════════════════════════════════════════════════════════════════
// src/app/in-language.js — THE GAME'S TABLES PUT IN THE PLAYER'S LANGUAGE (lane/pt-br).
//
// src/app/boot.js imports this by URL, in that language only, before the game half: every table runs here in English (they are made from each
// other), its words are put in the language in place, and only then do the screens' modules run and read them (src/data/lang.js, THE DATA
// TABLES). src/platform/language.js left the tables open as they were made. English loads none of it.
// ════════════════════════════════════════════════════════════════════════

import { addPack, wordsInPlace } from '../data/lang.js';
import { PACK } from '../data/text/pt-BR/pack.js';
import { SIGN_IN } from '../data/text/pt-BR/sign-in.js';
import { WORD_TABLES } from './word-tables.js';

addPack(SIGN_IN);   // again, for a page whose first try at them failed
addPack(PACK);
wordsInPlace(WORD_TABLES);
