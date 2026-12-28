// ═════════════════════════════════════════════════════════════════
// tests/_window-walk.mjs — EVERY WINDOW OF THE NEW LOOK, OPENED AND PRESSED, for the tests that read what is drawn in them: the words
// (words-in-boxes.mjs) and the pictures (art-in-frames.mjs). The windows and how each opens, one control of every kind, and the account they show.
// ═════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { jobRecipes } from '../src/core/trades.js';
import { wait, openWin } from './_alpha-windows.mjs';

export const LANGS = { en: 'en@2', pt: 'pt-BR@1', pl: 'pl-PL@1' };
/* the windows a key opens; the rest are opened from one of them (OPEN) or by a press of theirs in the night's walk */
const KEYS = { inventory: 'b', character: 'c', 'skills-trade': 'g', shop: 'v', market: 'm', storage: 't', tally: 'q', havora: 'x', farm: 'j', house: 'e', hunts: 'h', 'hunt-prep': 'p', 'hunt-party': 'y', characters: 'o', friends: 'n', honor: 'z', wiki: '/', settings: 'Escape', report: 'f' };
const TOWN = ['training', 'tower'];
/* never pressed: what leaves the game, the window or the language, or asks a file or another page */
export const SKIP = /close|sign|logout|leave|lang|reload|delete|size|launch|discord|report-send|hs-help|skin/;
/* In the page: the controls of a window, one of each kind (its act and what it switches), as [index, kind, is it a tab]. */
export const CONTROLS = ([id, skip]) => {
  const seen = new Set(), out = [], win = document.querySelector('[data-hs-win="' + id + '"]'); window.__wb = [];
  for (const e of win ? win.querySelectorAll('button, select, [role="tab"], [data-hs-act]') : []) {
    if (e.matches('select') && /Polski/.test(e.textContent)) continue;   // the language itself
    const act = e.getAttribute('data-hs-act') || '', tab = e.matches('[role="tab"]');
    const kind = act + '|' + [...e.attributes].filter((a) => /^data-(view|tab|pane|kind|cat|mode|rule|step|sort|sec|part|group|filter|page|x)$/.test(a.name)).map((a) => a.value).join() + (tab && !act ? e.textContent : '');
    if (seen.has(kind) || !e.getClientRects().length || e.disabled || e.getAttribute('aria-disabled') === 'true' || new RegExp(skip).test(act + ' ' + e.className)) continue;
    seen.add(kind); out.push([window.__wb.push(e) - 1, kind, tab]);
  }
  return out;
};
/* In the page: one press; a list takes its longest choice. */
export const PRESS = (i) => {
  const e = window.__wb[i]; if (!e || !e.isConnected || !e.getClientRects().length) return false;
  if (!e.matches('select')) { e.click(); return true; }
  const all = [...e.options].filter((o) => !o.disabled), long = all.reduce((a, o) => (o.text.length > a.text.length ? o : a), all[0]);
  if (!long || long === e.selectedOptions[0]) return false;
  e.value = long.value; e.dispatchEvent(new Event('change', { bubbles: true })); return true;
};

/* 'alone', 'under' another window its press opened, or null */
export const isOpen = (page, id) => page.evaluate((q) => { const open = [...document.querySelectorAll('[data-hs-win]:not(.is-leaving, [data-hs-win="chat"])')].map((e) => e.getAttribute('data-hs-win')); return !open.includes(q) ? null : open.length > 1 ? 'under' : 'alone'; }, id);
export async function show(page, id) {
  const up = async (key, win) => await openWin(page, key, win) || openWin(page, key, win);   // the first press after sign-in can meet the last hunt's report opening
  if (KEYS[id]) return up(KEYS[id], id);
  if (id === 'all-heroes') { if (!(await up('b', 'inventory'))) return false; await page.evaluate(() => document.querySelector('[data-hs-win="inventory"] .iv-heroes').click()); }
  else if (id === 'configure-action') { if (!(await up('p', 'hunt-prep')) || !(await wait(page, () => !!document.querySelector('.ld-cell[data-hs-act="b-slot"]')))) return false; await page.evaluate(() => document.querySelector('.ld-cell[data-hs-act="b-slot"]').click()); }
  else {
    await openWin(page, 'b', 'inventory'); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    if (!(await wait(page, (q) => { const e = document.querySelector('[data-hs-act="launch-pick"][data-hs-open="' + q + '"]'); if (e && e.getClientRects().length) return true; document.querySelector('[data-hs-act="launch-group"]').click(); return false; }, id, 3000))) return false;
    await page.evaluate((q) => document.querySelector('[data-hs-act="launch-pick"][data-hs-open="' + q + '"]').click(), id);
  }
  return wait(page, (q) => !!document.querySelector('[data-hs-win="' + q + '"] button'), id, 9000);
}

export const WINDOWS = [...Object.keys(KEYS), ...TOWN, 'configure-action', 'all-heroes'];
const W = JSON.parse(readFileSync(new URL('./fixtures/words-envelope.json', import.meta.url), 'utf8'));
/* the job the Tower offers to repeat: the longest name a job has */
const JOB = jobRecipes().reduce((a, j) => (j.name.length > a.name.length ? j : a));
/** The fixture account in place of the stub's own: hero 0 whole, and what sets each of the others apart. */
export const account = (e) => {
  for (const k of Object.keys(e)) delete e[k];
  Object.assign(e, structuredClone(W.hero)); e.state.gold = 6948342; e.hunt_after = { ...e.hunt_after, choice: 'job', job: { kind: 'trade_job', id: JOB.id } };
};
export const apart = (e, slot) => { if (slot) Object.assign(e, structuredClone(W.heroes[slot - 1])); };
export const ANSWERS = Object.fromEntries(Object.entries(W.answers).map(([k, v]) => [k, () => v]));
export const look = (lang) => (page) => page.addInitScript((kept) => { for (const [k, v] of Object.entries(kept)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, { 'hr-ui-skin': 'iron', 'hr.lang': LANGS[lang] });
