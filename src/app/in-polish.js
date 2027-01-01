// ════════════════════════════════════════════════════════════════════════
// src/app/in-polish.js — THE GAME'S TABLES PUT IN POLISH (lane/pl-pl): src/app/in-language.js's part for a page in Polish, a file of its own so
// each language's page loads its own words and no other's. src/app/boot.js imports one of the two by URL, before the game half.
// ════════════════════════════════════════════════════════════════════════

import { addPack, wordsInPlace } from '../data/lang.js';
import { PACK } from '../data/text/pl-PL/pack.js';
import { SIGN_IN } from '../data/text/pl-PL/sign-in.js';
import { WORD_TABLES } from './word-tables.js';

addPack(SIGN_IN);
addPack(PACK);
wordsInPlace(WORD_TABLES);
