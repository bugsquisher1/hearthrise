// src/shell/buyback-note.js — WHAT A SALE OF MANY SAYS BEFORE IT: only the newest sales can be bought back (1992-store-buyback.sql), on the All Heroes screen.
import '../data/text/late/stall.js';
import { BUYBACK_LINES } from '../session/buyback-intents.js';
import { t } from '../render/player-text.js';

/** The line for a sale of `n` lines (a stack or a Rare each), or '' while every one of them could be bought back. */
export const buybackNote = (n) => (n > BUYBACK_LINES ? t('stall.buyback_keeps', { n: BUYBACK_LINES }) : '');
