// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/chat-crier.js — THE TOWN CRIER'S BAR, UNDER THE CHAT'S FIELD.
//
// A button on the Global tab (./chat-crier-door.js: this bar loads on its first press) opens a small bar under the field: the line in the field goes out to everyone online, on a gold band under the Crier's mark, for the price the server
// quotes (hr_town_sinks_view on opening and after each press). Cry it sends ONE hr_crier_send with the price the player saw; a press on the last line cries that
// line again. Every number is the server's, and every refusal is the server's in the Crier's words (src/shell/sink-words.js). Display scratch only.
// ════════════════════════════════════════════════════════════════════════
import { CRIER } from '../../data/chat-channels.js';
import { readSinks } from '../../session/town-intents.js';
import { text, prop } from '../../render/paint.js';
import { whole, gold } from '../../render/format.js';
import { refusalText, refusalWords, paysFirst, payWord, purseShort } from '../intent-words.js';
import { holdAsks } from '../armed-ask.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { sinkRefusal } from '../sink-words.js';
import { t } from '../../render/player-text.js';

const STATE = new WeakMap();
const stateOf = (body) => { let s = STATE.get(body); if (!s) { s = holdAsks('chat', { quote: null, asking: false, stale: true, pending: false, msg: '' }); STATE.set(body, s); } return s; };

/** "Cry it: 1,000 gp". Pure. */
export function cryWords(price) {
  return CRIER.cry + (Number.isSafeInteger(price) ? ': ' + gold(price) : '');
}

/** What keeps THIS hero from crying, said before any price is asked (QA pass 15 B: a Level 1 hero was asked "Pay 1,000 gp?", then the server
    answered crier_level and the button stayed lit): the server's own gate, the projected Level against the quote's min_level, in the refusal's own
    words. '' when nothing stands or a number is not known yet (the press is then the server's to answer). Pure. */
export function crierBlock(cs, q) {
  const lv = levelOf(cs);
  if (!q || !Number.isSafeInteger(q.minLevel) || !lv || lv.level >= q.minLevel) return '';
  return sinkRefusal({ verb: 'crier', error: 'crier_level', need: q.minLevel, level: lv.level }, cs ? nameOf(cs) : null) || '';
}

/** The bar's inside (the door holds its place). */
export function crierBarHtml() {
  return '<div class="hc-crier-do"><button type="button" class="hh-tool is-primary hc-cry" data-hs-act="crier-go"></button>'
    + '<button type="button" class="hh-tool hc-again" data-hs-act="crier-again"></button></div>'
    + '<p class="hc-crier-msg" role="status" aria-live="polite"></p>';
}

function ask(body, ctx) {
  const s = stateOf(body);
  if (s.asking || !ctx.account || !ctx.character) return;
  s.asking = true; s.stale = false;
  readSinks(ctx.account, ctx.character).then((r) => {
    s.asking = false;
    if (r.ok && r.sinks.crier) s.quote = r.sinks.crier;
    else if (!r.ok) s.msg = refusalText(r, ctx.character);
    ctx.refresh('chat');
  });
}

/** The bar was opened or shut: its line goes, and it asks the server again. */
export function turnCrier(body) {
  Object.assign(stateOf(body), { msg: '', stale: true });
}

/** Paint the open bar (the door calls it only then). */
export function patchCrier(body, ctx) {
  const s = stateOf(body);
  if (s.stale) ask(body, ctx);
  const q = s.quote;
  /* the server's quote says a mute stands: both presses are off and the line says why, before any press */
  const muted = !!(q && q.mutedUntil);
  /* ...and so does this hero's Level under the Crier's (the server's crier_level): off, the requirement said, no price asked */
  const need = crierBlock(ctx.character, q);
  /* ...a purse the server says can't pay it reads "Need 1,000 gp", off (QA pass 16) */
  const off = s.pending || !q || q.price === null || muted || !!need || purseShort(ctx.character, q.price);
  /* A HERO UNDER THE CRIER'S LEVEL IS OFFERED NO PRICE (QA pass 16: a disabled "Cry it: 1,000 gp" stood over "Requires Level 10"): the presses
     go and the requirement is the bar's one line */
  prop(body.querySelector('.hc-crier-do'), 'hidden', !!need);
  const cry = body.querySelector('.hc-cry');
  text(cry, q && q.price === null ? CRIER.done : payWord(s, 'cry', q ? q.price : null, cryWords(q ? q.price : null), ctx.character));
  prop(cry, 'disabled', off);
  const again = body.querySelector('.hc-again');
  const last = q && q.lastLine;
  prop(again, 'hidden', !last);
  if (last) { text(again, payWord(s, 'again', q.price, t('social.crier_again', { line: last }))); again.title = last; }   // off with Cry it, which says the need
  prop(again, 'disabled', off);
  /* one line under the buttons: the server's answer while it stands, what the Crier does otherwise */
  text(body.querySelector('.hc-crier-msg'), s.msg || (muted ? refusalWords('muted', 'crier') : need || (q ? CRIER.note(q) : t('social.asking_the_crier'))));
}

async function press(ctx, body, words, viaDraft) {
  const s = stateOf(body);
  const social = ctx.account && ctx.account.social;
  if (!social || s.pending || !s.quote || s.quote.price === null || s.quote.mutedUntil || crierBlock(ctx.character, s.quote)) return;
  if (paysFirst(s, ctx.character, viaDraft ? 'cry' : 'again', s.quote.price)) { ctx.refresh('chat'); return; }
  s.pending = true; s.msg = ''; ctx.refresh('chat');
  const links = viaDraft ? social.chat.draft.links : [];
  const r = await social.chat.cry(words, links, s.quote.price);
  s.pending = false;
  s.stale = true;
  if (r.ok) s.msg = t('social.paid', { price: gold(r.price), whole: Number.isInteger(r.n) && Number.isInteger(r.perDay) ? t('social.of_today', { n: whole(r.n), perDay: whole(r.perDay) }) : '' });
  else s.msg = refusalText(r, ctx.character);
  ctx.refresh('chat');
}

/** A press in the bar: true when the action was the Crier's. */
export function actCrier(ctx, body, action) {
  const s = stateOf(body);
  if (action === 'crier-go') {
    const field = body.querySelector('.hc-field');
    if (!field.value.trim()) { s.msg = CRIER.empty; ctx.refresh('chat'); return true; }
    press(ctx, body, field.value, true);
    return true;
  }
  if (action === 'crier-again') { if (s.quote && s.quote.lastLine) press(ctx, body, s.quote.lastLine, false); return true; }
  return false;
}
