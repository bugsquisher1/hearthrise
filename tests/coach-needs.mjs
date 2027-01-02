#!/usr/bin/env node
// tests/coach-needs.mjs — A DOCKED TOWN COACH CARD IS NEVER BLANK (lane/coach-got-it).
// Got it on one town card left the next one blank: the docked card's max-height was the room measured for the LAST card, its words shrank
// to 0 px, and hud-room.js dockTownCoach measured the clamped offsetHeight, so the small room re-asserted itself every pass.
//   CN-1 coachNeeds counts the words the text box hides (the card's natural height, not the clamp)
//   CN-2 dockTownCoach measures with coachNeeds, never the bare offsetHeight
//   CN-3 the docked text keeps at least one line (shell.css), so a squeezed card still shows words
// ci-step: client-guards | Coach card needs - a docked town card is never blank
// ci-run: node tests/coach-needs.mjs
import { readFileSync } from 'node:fs';
import { coachNeeds } from '../src/shell/hud.js';

let bad = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };

/* a card clamped to 40 px: title and foot fill it, its words (60 px) are squeezed to 0 */
const words = { scrollHeight: 60, clientHeight: 0 };
const card = { offsetHeight: 40, querySelector: (s) => (s === ':scope > .hs-coach-text' ? words : null) };
ok(coachNeeds(card) === 100, 'CN-1 a clamped card needs its hidden words too (100, got ' + coachNeeds(card) + ')');
const folded = { offsetHeight: 28, querySelector: () => null };
ok(coachNeeds(folded) === 28, 'CN-1 a folded card needs its own box');

const room = readFileSync(new URL('../src/shell/hud-room.js', import.meta.url), 'utf8');
const dock = room.slice(room.indexOf('function dockTownCoach'), room.indexOf('function hangFromRing'));
ok(/h = coachNeeds\(card\)/.test(dock) && !/h = card\.offsetHeight/.test(dock), 'CN-2 dockTownCoach measures what the card needs');

const css = readFileSync(new URL('../src/styles/shell.css', import.meta.url), 'utf8');
const rule = css.split('\n').find((l) => l.startsWith('.is-coach-docked > .hs-launchers > .hs-pointer:not(.is-min) > .hs-coach-text'));
ok(!!rule && /min-height: 1lh/.test(rule), 'CN-3 the docked town card keeps a line of words');

/* CN-4 the ring of a lesson is whole inside a window: outside its control, the row under it or the window's scroll box cut a side off (played 2026-12-30) */
const inWin = readFileSync(new URL('../src/styles/iron.css', import.meta.url), 'utf8').split('\n').find((l) => l.startsWith(':root[data-ui="iron"] .hs-win [data-coach-ring]')), off = Number((/outline-offset: (-?\d+)px/.exec(inWin || '') || [])[1]);
ok(off <= -3, 'CN-4 a lesson\'s ring in a window stands on its control (' + off + ' px)');
/* CN-5 one choice at a time: the talent beside the first Talent Tree choice, with a Learn Rank of its own, and the board under it stand aside until it is made: the choice cut both in two (played 2026-12-31) */
const road = readFileSync(new URL('../src/styles/iron-talents.css', import.meta.url), 'utf8').split('\n').find((l) => /\[data-pop="auto"\] \.itl-three\) :is\(\.itl-side, \.itl-map\) \{/.test(l));
ok(!!road && /visibility: hidden/.test(road), 'CN-5 the talent and the board behind the first Talent Tree choice stand aside');
/* CN-6 the Hunt Report's quest card, with a reward on it, keeps clear of the window's title: a line of words alone may stand higher (played 2026-12-30) */
const rep = readFileSync(new URL('../src/styles/report.css', import.meta.url), 'utf8').split('\n'), up = (q) => Number((/margin: calc\((-\d+) \* var\(--m-ap\)\)/.exec(rep.find((l) => l.includes('> .hs-win-coach:has(> .hs-pointer' + q)) || '') || [])[1]);
ok(up(' > .hs-quest-pays)') > up('.is-line) { position'), 'CN-6 the report\'s quest card clears its title (' + up(' > .hs-quest-pays)') + ' against ' + up('.is-line) { position') + ')');
/* CN-7 a beaten boss's title too wide for its column steps down like any other (fitTitle's is-mid, is-long): its own size held it on two lines in Portuguese and pushed the taught gains out of view */
const won = rep.filter((l) => /\.hsum-title\.is-won/.test(l) && /font-size/.test(l));
ok(won.length === 1 && won[0].includes(':not(.is-mid, .is-long)'), 'CN-7 a won title steps down when it is too wide');

process.exit(bad ? 1 : 0);
