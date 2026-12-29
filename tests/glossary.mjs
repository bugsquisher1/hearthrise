#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/glossary.mjs — EVERY GAME WORD IS SAID ONCE, AND THE SAME EVERYWHERE (src/data/glossary.js; 02-architecture.md 8b.2 part 3,
// 8b.6 lane 6, lane/ux-glossary 2026-12-06).
//
//   GL-1  every row is well formed: its word and tip are in the text table, the tip is one or two plain sentences (no semicolon,
//         no dash, every placeholder filled by the row's vars), it has forms, and every window it names is a window
//   GL-2  every row has its Book page (wiki-model.js wordPages), and every `see` names a page the Book has
//   GL-3  every game word a coach card or a Path line uses has a row: a capital word inside a line (not its first) is a glossary
//         form, a proper name the data owns (a window, a ground, an item, a monster, the town), or a control's own label (NOT_WORDS)
//   GL-4  every window's ? lists rows, not only a sentence: a window with a ? has at least one word, and its fold lists exactly its rows
//   GL-5  the words the blind play found nobody explains (8b.1 finding 10, the lane's 12-row sample) each have a row, even where a
//         line opens on them ("Depth climbs by itself") or says them in lower case ("buy a hunting block"), which GL-3 cannot see
//   GL-6  under ?ui=iron no window's ? names Hunt prep, a window the new interface calls Loadouts (review 2026-12-23)
//
//   node tests/glossary.mjs             the guard
//   node tests/glossary.mjs --selftest  each planted defect must turn its own check red
//
// mutant-anchors: none — every plant is rows or lines in memory, never a file
// ci-step: client-guards-4 | First hour - the glossary
// ci-run: node tests/glossary.mjs
// ci-run: node tools/mutant-gate.mjs node tests/glossary.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { GLOSSARY } from '../src/data/glossary.js';
import { GLOSSARY_TEXT } from '../src/data/text/glossary.js';
import { COACH_TEXT } from '../src/data/text/coach.js';
import { THE_PATH } from '../src/data/the-path.js';
import { SHELL_WINDOWS, LAUNCHER_GROUPS } from '../src/data/shell-windows.js';
import { HUNT_INDEX } from '../src/data/hunts.js';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { MONSTER_SPELLS } from '../src/data/monster-spells.js';
import { SLOT_ITEMS } from '../src/data/slot-ladders.js';
import { CROPS } from '../src/data/gathering.js';
import { CRIER } from '../src/data/chat-channels.js';
import { ABILITIES } from '../src/data/abilities.js';
import { wordPages, skillPages, groundPages, formulaPages, traitPages } from '../src/shell/wiki-model.js';
import { tipOf } from '../src/render/gloss.js';
import { headHtml } from '../src/shell/window-head.js';

/* A control's own label or a press word on a card, never a game word: the card names the button, the button names itself. */
export const NOT_WORDS = Object.freeze(['All', 'Burn', 'Collect', 'Cook', 'Enter', 'Equip', 'Follow', 'Harvest', 'Later', 'Leave', 'Plant', 'Put', 'Save', 'Services', 'Spend', 'Start', 'Take', 'Use', 'When' /* the ability's Use When */, 'HP', 'XP', 'Health',
  'More', 'Loot', 'Rules', 'Sell',   // the Inventory's More > Loot Rules press and the rule's own Sell (?ui=iron, the loot-rules card)
  'Upgrades',   // the Equip Upgrades press, named in the first gear card (?ui=iron, sewer_gear_up)
  'New', 'Loadout',   // the Loadouts window's New Loadout and Save Loadout presses (?ui=iron, the iron_loadout card)
  'Places',   // the top bar's Places menu, its own label (?ui=iron)
  'Purchase',   // "+2h per Purchase" on the offer of hunting time: the deal itself, in a price line's title case
  'Action',   // the Action Bar, the HUD's own label (as a window's)
  'Add',   // the Inventory's Add to Action Bar press
  'Chance',   // Rare Drop Chance, the bonus's own label on the Hearth and the crew
  'Buy', 'Winding', 'Up', 'Junk', 'Out',   // the Shop's Buy and Equip All, the condition Target Is Winding Up, the Shop's Sell All Junk, Hunts' Call Out press
  'Supplies', 'Supply', 'Edit', 'Cooking',   // the Action Bar's Supplies group, its Add Supply and Edit Slot presses, Work's Start Cooking
  'Places',   // the lower Town button and its menu, a label of the bar (2026-12-29: it was Town)
  'Time',   // Work Time, the label beside its bar in Work (its row is Town Work)
  'Tank', 'Healer', 'Damage']);   // the genre's three party roles (CLAUDE.md §11: a term every RPG player knows needs no row)

/* 8b.1 finding 10 and the lane's sample: each must be some row's form. */
export const MUST_HAVE = Object.freeze(['depth', 'risk', 'stamina', 'stoke', 'inner flame', 'hearth', 'vows', 'dps', 'hps', 'distance', 'target',
  'roads', 'talent', 'temper', 'hunting block', 'blessing', 'party', 'storage']);

/** Every line a coach card or the Path says, placeholders blanked. Pure. */
export function linesOf(coach = COACH_TEXT, path = THE_PATH) {
  const out = [];
  for (const v of Object.values(coach)) out.push(...(typeof v === 'string' ? [v] : Object.values(v)));
  for (const r of path) out.push(r.line);
  return out.map((l) => l.replace(/\{[^}]*\}/g, ' '));
}

/** Every word of a proper name the data owns: windows, grounds, items, gear, crops, monsters, abilities, the Town Crier. Pure. */
export function namesOf() {
  const names = new Set();
  const add = (s) => { for (const w of String(s || '').split(/[\s'’]+/)) if (w) names.add(w); };
  for (const w of SHELL_WINDOWS) { add(w.label); add(w.title); for (const tab of w.menuTabs || []) add(tab.label); }
  for (const g of LAUNCHER_GROUPS) add(g.label);   // the menus the windows open from (Places)
  for (const h of Object.values(HUNT_INDEX)) add(h.name);
  for (const i of Object.values(ITEMS)) add(i && (i.name || i.n));
  for (const i of Object.values(SLOT_ITEMS)) add(i && (i.name || i.n));
  for (const c of Object.values(CROPS)) add(c && c.name);
  for (const m of Object.values(MONSTERS)) add(m && m.name);
  for (const a of Object.values(ABILITIES)) add(a && a.n);
  for (const s of Object.values(MONSTER_SPELLS)) add(s && s.n);   // a monster's own attack, by its name (the Rat King's Squeal)
  add(CRIER.label);
  return names;
}

/* GL-1 */
export function checkRows(rows, text, windows) {
  const bad = [], ids = new Set(windows.map((w) => w.id));
  for (const r of rows) {
    if (!/^[a-z0-9_]+$/.test(r.id)) bad.push(r.id + ': id');
    const tip = text['tip_' + r.id];
    if (!text['word_' + r.id] || !tip) { bad.push(r.id + ': no word or tip in src/data/text/glossary.js'); continue; }
    if (/[;—–]/.test(tip) || / - /.test(tip)) bad.push(r.id + ': a semicolon or a dash in the tip');
    const sentences = tip.split(/[.!?](\s|$)/).filter((s) => s && s.trim()).length;
    if (sentences < 1 || sentences > 2) bad.push(r.id + ': the tip is ' + sentences + ' sentences, not 1 or 2');
    const filled = tip.replace(/\{(\w+)\}/g, (m, k) => { const v = r.vars ? r.vars() : {}; return k in v ? String(v[k]) : m; });
    if (/\{\w+\}/.test(filled)) bad.push(r.id + ': a placeholder its vars never fill');
    if (!r.forms || !r.forms.length) bad.push(r.id + ': no forms');
    for (const w of r.windows) if (!ids.has(w)) bad.push(r.id + ': window ' + w + ' is not a window');
  }
  return bad;
}

/* GL-2 */
export function checkPages(rows, words, book) {
  const bad = [], have = new Set(words.map((p) => p.id));
  for (const r of rows) {
    if (!have.has(r.id)) bad.push(r.id + ': no page in the Book\'s Words');
    if (r.see && !(book[r.see.sec] || new Set()).has(r.see.id)) bad.push(r.id + ': see ' + r.see.sec + '/' + r.see.id + ' is no Book page');
  }
  return bad;
}

/* GL-3 */
const SMALL = new Set(['a', 'an', 'the', 'and', 'or', 'of', 'on', 'in', 'to', 'at', 'by', 'for', 'with', 'from']);
const titleCase = (seg) => { const w = seg.trim().split(/\s+/).map((x) => x.replace(/[^A-Za-z]/g, '')).filter((x) => x && !SMALL.has(x));
  return w.length > 0 && w.every((x) => /^[A-Z]/.test(x)); };
export function checkLines(rows, lines, names) {
  const forms = new Set(rows.flatMap((r) => r.forms));
  const bad = new Set();
  const multi = [...forms].filter((f) => f.includes(' '));   // "Talent Points": a word of a two-word form the line says whole
  for (const line of lines) {
    const low = line.toLowerCase();
    for (const seg of line.split(/[.→·:,()?!]/)) {
      /* a heading, label or button is title case (CLAUDE.md §11: "Hunt Analyzer", "Spend Talent Points"): its capitals are its case, not
         game words, so only a segment written in sentence case (a word of four letters or more in lower case) is read */
      if (titleCase(seg)) continue;
      const words = seg.trim().split(/\s+/).slice(1);
      for (const raw of words) {
        const w = raw.replace(/['’]s$/, '').replace(/[^A-Za-z]/g, '');
        if (!/^[A-Z]/.test(w) || forms.has(w.toLowerCase()) || multi.some((f) => f.split(' ').includes(w.toLowerCase()) && low.includes(f)) || names.has(w) || names.has(w.replace(/s$/, '')) || NOT_WORDS.includes(w)) continue;
        bad.add(w + ' (in "' + line.trim() + '")');
      }
    }
  }
  return [...bad];
}

/* GL-5 */
export function checkMust(rows, must = MUST_HAVE) {
  const forms = new Set(rows.flatMap((r) => r.forms));
  return must.filter((w) => !forms.has(w)).map((w) => w + ': no row says it');
}

/* GL-4 */
export function checkWindows(rows, windows, head = headHtml) {
  const bad = [];
  for (const w of windows) {
    const html = head(w, {}, false);
    const mine = rows.filter((r) => r.windows.includes(w.id)).map((r) => r.id);
    const listed = [...html.matchAll(/data-gloss-row="([a-z0-9_]+)"/g)].map((m) => m[1]);
    if (html.includes('class="hs-help"') && !mine.length) bad.push(w.id + ': its ? folds only a sentence, no glossary word');
    if (listed.join() !== mine.join()) bad.push(w.id + ': its ? lists ' + (listed.join(', ') || 'nothing') + ', its rows are ' + (mine.join(', ') || 'none'));
  }
  return bad;
}

/* GL-6 */
export function checkIron(windows, head = headHtml) {
  const keep = globalThis.document;
  globalThis.document = /** @type {any} */ ({ documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null) } });
  try { return windows.filter((w) => /Hunt prep/i.test(head(w, {}, false).split('hs-win-help')[1] || '')).map((w) => w.id + ': its ? sends the player to Hunt prep'); } finally {
    if (keep === undefined) delete globalThis.document; else globalThis.document = keep;
  }
}

const book = () => ({ skills: new Set(skillPages().map((p) => p.id)), grounds: new Set(groundPages().map((p) => p.id)),
  formulas: new Set(formulaPages().map((p) => p.id)), words: new Set(wordPages().map((p) => p.id)),
  traits: new Set(['carry_over', 'reroll', ...traitPages().map((p) => p.id)]) });

function runAll(o = {}) {
  const rows = o.rows || GLOSSARY;
  return {
    'GL-1': checkRows(rows, o.text || GLOSSARY_TEXT, SHELL_WINDOWS),
    'GL-2': checkPages(rows, o.words || wordPages(), book()),
    'GL-3': checkLines(rows, o.lines || linesOf(), namesOf()),
    'GL-4': checkWindows(rows, o.windows || SHELL_WINDOWS, o.head),
    'GL-5': checkMust(rows),
    'GL-6': checkIron(o.windows || SHELL_WINDOWS, o.head),
  };
}

function report(res) {
  let red = 0;
  for (const [k, bad] of Object.entries(res)) {
    if (bad.length) { red++; console.log('✗ ' + k); for (const b of bad) console.log('    ' + b); } else console.log('✓ ' + k);
  }
  return red;
}

function selftest() {
  const row0 = GLOSSARY[0];
  const plants = [
    ['GL-1', 'a tip with a semicolon', { text: { ...GLOSSARY_TEXT, ['tip_' + row0.id]: 'One thing; another thing.' } }],
    ['GL-1', 'a tip of three sentences', { text: { ...GLOSSARY_TEXT, ['tip_' + row0.id]: 'One. Two. Three.' } }],
    ['GL-1', 'a placeholder nothing fills', { text: { ...GLOSSARY_TEXT, ['tip_' + row0.id]: 'Up to {nope} a day.' } }],
    ['GL-2', 'a see that names no page', { rows: GLOSSARY.map((r, i) => (i ? r : { ...r, see: { sec: 'formulas', id: 'no_such_page' } })) }],
    ['GL-2', 'a row the Book has no page for', { words: wordPages().slice(1) }],
    ['GL-3', 'a coach line naming a word with no row', { lines: [...linesOf(), 'Pick a Crossroads on the map'] }],
    ['GL-3', 'a sentence after a title-case label naming a word with no row', { lines: [...linesOf(), 'Party Roles: one Crossroads for every hunt'] }],
    ['GL-5', 'the Depth row gone', { rows: GLOSSARY.filter((r) => r.id !== 'depth').map((r) => ({ ...r, windows: [] })), windows: [] }],
    ['GL-4', 'a window whose ? is only a sentence', { windows: [{ id: 'planted', label: 'Planted', help: 'windows.help_hunts' }] }],
    ['GL-6', 'a ? that names Hunt prep', { head: () => '<div class="hs-win-help"><dd>Set the order in Hunt prep.</dd>' }],
    ['GL-4', 'a ? that lists nothing', { head: () => '<button type="button" class="hs-help">?</button>' }],
  ];
  let escaped = 0;
  for (const [check, name, o] of plants) {
    const res = runAll(o);
    const caught = res[check].length > 0;
    console.log((caught ? '✓ caught  ' : '✗ ESCAPED ') + check + ' ' + name);
    if (!caught) escaped++;
  }
  if (report(runAll())) { console.log('selftest: the real tree is red'); return 1; }
  console.log('selftest: ' + (plants.length - escaped) + '/' + plants.length + ' caught');
  return escaped ? 1 : 0;
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) process.exit(selftest());
  const red = report(runAll());
  console.log('glossary: ' + GLOSSARY.length + ' words, ' + (red ? red + ' RED' : 'green'));
  process.exit(red ? 1 : 0);
}
