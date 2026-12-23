// ════════════════════════════════════════════════════════════════════════
// src/render/clean-words.js — THE PROFANITY FILTER (Settings; ?ui=iron): offensive words of a chat line shown as asterisks, on this screen only.
//
// What a player typed is stored and sent as typed; nobody is told and nothing is refused here. The words are the game's three languages'
// (src/data/clean-words.js): `whole` hides a word that is exactly one of them, `starts` any word that begins with one, so a plain word with
// one inside it ("Scunthorpe") stands. Read through its usual disguises: capitals, accents, held letters, digits and signs for letters.
// ════════════════════════════════════════════════════════════════════════
import { STARTS, WHOLE } from '../data/clean-words.js';

const LEET = Object.freeze({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' });
const WORD = /[\p{L}\p{N}@$](?:[\p{L}\p{N}@$!]*[\p{L}\p{N}@$])?/gu;
/* a word as the lists hold it: no case, no accents, signs as their letters */
const plain = (w) => w.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ł/g, 'l').replace(/[013457@$!]/g, (c) => LEET[c]);
/* a letter held down ("fuuuck") is one; two are a word's own ("shiitake") */
const single = (w) => w.replace(/(.)\1{2,}/g, '$1');
const WHOLES = new Set(WHOLE);

/** Whether one word is offensive. */
export function offends(word) {
  const w = plain(word);
  if (w.length < 3 || /^\p{N}+$/u.test(word)) return false;
  return [w, single(w)].some((x) => WHOLES.has(x) || STARTS.some((h) => x.startsWith(h)));
}
/** The line with each offensive word's letters after its first as asterisks. */
export const cleaned = (text) => String(text).replace(WORD, (w) => (offends(w) ? w[0] + '*'.repeat(w.length - 1) : w));
