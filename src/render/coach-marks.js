// src/render/coach-marks.js — THE WORDS OF A TIP THAT STAND OUT (Tyler 2026-12-30: "gold-highlighted controls"). In a text row **Start Hunt** is a button's or a window's own
// name, drawn gold, and __Healing Received +15%__ is what the player gained, drawn green. tests/quests.mjs holds every gold name to one the game really shows, in each language.
//   marked(text)   its html, escaped   ·   plain(text)   the words alone (a tooltip, a comparison)   ·   sayMarked(el, text)   writes it, only on a change
import { escapeHtml as esc } from '../utils/dom.js';

const MARK = /(\*\*|__)(.+?)\1/g;
export const plain = (text) => String(text).replace(MARK, '$2');
export const marked = (text) => esc(text).replace(MARK, (_, m, words) => '<em class="' + (m === '**' ? 'hs-mark' : 'hs-gain') + '">' + words + '</em>');
export function sayMarked(el, text) { if (el.textContent !== plain(text)) el.innerHTML = marked(text); }
