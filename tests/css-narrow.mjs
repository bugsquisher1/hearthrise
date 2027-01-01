#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/css-narrow.mjs — THE STYLE RULES A PLAYER GETS PICK WHAT THE SOURCE'S PICK
//
//   node tests/css-narrow.mjs            the guard (2 s)
//   node tests/css-narrow.mjs --mutate   each planted fault in the rewrite turns its rule red
//
// ci-step: in-page-74 | The style rules are rewritten to be found faster, and pick the same elements at the same weight
// ci-run: node tests/css-narrow.mjs
// ci-run: node tools/mutant-gate.mjs node tests/css-narrow.mjs --mutate
// mutant-anchors: tools/lib/css-narrow.mjs
// mutant-writes-tree: no — a mutant is imported from memory
//
// WHY. The site build and the test servers serve every stylesheet through tools/lib/css-narrow.mjs, which writes a rule about
// `:is(.a, .b)` as `.a, .b`: a hero switch tried 1.2 million rules on elements they were never about. A rewrite that picks one
// element more or less, or weighs more or less, would move the look of a screen with nothing else red. For every selector it
// changes, Chromium itself is asked, on pages grown at random from that selector's own words:
//   CN-1 SAME ELEMENTS  both forms pick the same ones, and the original picks some, for all but MAX_UNSEEN (a page where nothing matches proves nothing)
//   CN-2 SAME WEIGHT    of the two forms at once the later one wins, whichever that is: neither outweighs the other
//   CN-3 SAME SHEET     every sheet keeps its rules, their order, their conditions and their declarations
//   CN-5 NOTHING DEAD   no ::before or ::after stands inside an `:is()` or `:where()`: a browser drops that part of the rule without a word (the breathing ring of
//                       an open Talent never stopped for a player who asked for less motion, found 2027-01-01)
//   CN-4 FLOOR          at least MIN_CHANGED selectors change, and at most MAX_LEFT rules about an `:is()` stay as written
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cssRules } from '../tools/lib/site-delivery.mjs';
import { launchOptions } from './_chrome.mjs';
import { chromium } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), FILE = 'tools/lib/css-narrow.mjs', STYLES = join(ROOT, 'src/styles');
const MIN_CHANGED = 450, MAX_LEFT = 12, PAGES = 80, NODES = 70, MAX_UNSEEN = 2;
const sheets = readdirSync(STYLES).filter((f) => f.endsWith('.css')).sort().map((f) => [f, readFileSync(join(STYLES, f), 'utf8')]);

/* in the page: for each [selector, its rewritten list], grow pages from the selector's words until the original has picked something */
function play({ pairs, pages, nodes, unseen }) {
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const some = (list, p) => list.filter(() => rnd() < p), one = (list) => list[Math.floor(rnd() * list.length)];
  const frame = document.body.appendChild(document.createElement('iframe')), doc = frame.contentDocument, win = frame.contentWindow, bad = [];
  const quiet = [];
  /* what a pointer, a key or a form does to an element is an attribute here; a pseudo-element is its element */
  const plain = (s) => s.replace(/::[a-z-]+(\([^)]*\))?/g, '').replace(/:(hover|active|focus-visible|focus-within|focus|disabled|enabled|checked|lang\(\w+\))(?![\w-])/g, (_, k) => '[data-state-' + k.replace(/\W/g, '') + ']');
  for (const [was, now] of pairs) {
    const a = plain(was), b = plain(now), rootPart = /^(:root|html)?(\S*(?:\([^)]*\)\S*)*)/.exec(a);
    const attrs = [...a.matchAll(/\[([\w-]+)(?:([~|^$*]?)=["']?([^"'\]]*)["']?)?\s*\]/g)].map((m) => [m[1], m[3] || '']);
    const classes = [...new Set([...a.matchAll(/\.([\w-]+)/g)].map((m) => m[1]))], ids = [...new Set([...a.matchAll(/#([\w-]+)/g)].map((m) => m[1]))].filter((x) => x !== 'z-z');
    const tags = [...new Set([...a.replace(/\[[^\]]*\]/g, '').matchAll(/(?<![\w.#:-])([a-z][a-z0-9]*)(?![\w-]*\()/g)].map((m) => m[1]))].filter((t) => t !== 'html' && t !== 'body');
    const onRoot = !rootPart[1] ? [] : [...rootPart[2].replace(/:not\([^)]*\)/g, '').matchAll(/\[([\w-]+)(?:[~|^$*]?=["']?([^"'\]]*)["']?)?\]/g)].map((m) => [m[1], m[2] || '']);
    let picked = 0;
    for (let page = 0; page < pages && !(picked && page > 2); page++) {
      const root = doc.documentElement;
      for (const x of [...root.attributes]) root.removeAttribute(x.name);
      for (const [k, v] of onRoot) if (page < 2 || rnd() < 0.8) root.setAttribute(k, v);
      if (rnd() < 0.5) root.classList.add('is-touch');   // the one class the game gives <html>
      doc.head.textContent = ''; doc.body.textContent = '';
      const all = [doc.body];
      for (let i = 0; i < nodes; i++) {
        const el = doc.createElement(tags.length && rnd() < 0.6 ? one(tags) : 'div');
        el.className = some(classes, classes.length > 5 ? 0.25 : 0.45).join(' ');
        for (const [k, v] of some(attrs, 0.45)) el.setAttribute(k, v);
        if (ids.length && rnd() < 0.2) el.id = one(ids);
        (rnd() < 0.5 ? all[all.length - 1] : one(all)).append(el);
        if (!/^(input|textarea|img|select|canvas|br|hr|progress|meter|video)$/i.test(el.tagName)) all.push(el);   // what stands in these is never styled
      }
      let A, B;
      try { A = [...doc.querySelectorAll(a)]; B = [...doc.querySelectorAll(b)]; } catch (e) { bad.push('CN-1 unread: ' + e.message.slice(0, 160)); break; }
      const only = A.find((e) => !B.includes(e)) || B.find((e) => !A.includes(e));
      if (only) { bad.push('CN-1 ' + was + '\n       is served as ' + now + '\n       and picks ' + B.length + ' elements where the source picks ' + A.length); break; }
      if (A.length && !picked) {
        for (const [rules, want] of [[a + '{--w:1}' + b + '{--w:2}', '2'], [b + '{--w:2}' + a + '{--w:1}', '1']]) {
          const st = doc.createElement('style'); st.textContent = rules; doc.head.append(st);
          const got = win.getComputedStyle(A[0]).getPropertyValue('--w').trim();
          st.remove();
          if (got !== want) { bad.push('CN-2 ' + was + '\n       is served as ' + now + '\n       which weighs ' + (want === '2' ? 'less' : 'more')); break; }
        }
      }
      picked += A.length;
    }
    if (!picked) quiet.push(was);
  }
  frame.remove();
  if (quiet.length > unseen) bad.push('CN-1 CONTROL: no page ever matched ' + quiet.length + ' selectors, at most ' + unseen + ' were: ' + quiet.slice(0, 4).join('   '));
  return bad;
}

/** The selectors of one sheet that hold a pseudo-element inside an :is() or :where(). */
const deadIn = (text) => text.replace(/\/\*[^]*?\*\//g, '').match(/:(?:is|where)\((?:[^(){}]|\([^(){}]*\))*::(?:before|after|[a-z-]+)[^{}]*(?=\{)/g) || [];

/** @returns {Promise<string[]>} */
async function problems(page, lib) {
  const out = [], pairs = new Map();
  if (deadIn('.a :is(.b:not(.c)::after, .d) { }').length !== 1 || deadIn('.a :is(.b, .c)::after { }').length) out.push('CN-5 CONTROL: its reader is not reading');
  for (const [file, text] of sheets) for (const s of deadIn(text)) out.push('CN-5 ' + file + ' has a part no browser draws: ' + s.trim());
  const left = [], wide = (s) => /(^|[\s>+~]):is\(/.test(s) && /^:is\(/.test(lib.compounds(s).pop().text) && !lib.simples(lib.compounds(s).pop().text).some((x) => /^[.#[a-z]/i.test(x));
  for (const [file, text] of sheets) {
    const was = cssRules(text), now = cssRules(lib.narrowSheet(text, (a, b) => { if (b.length > 1 || b[0] !== a) pairs.set(a, b.join(',')); else if (wide(a)) left.push(a); })), parts = (row) => { const cut = row.lastIndexOf('|'); const at = row.lastIndexOf('|', cut - 1); return [row.slice(0, at < 0 ? 0 : at), row.slice(at + 1, cut), row.slice(cut + 1)]; };
    if (was.length !== now.length) { out.push('CN-3 ' + file + ' has ' + was.length + ' rules and is served with ' + now.length); continue; }
    was.forEach((row, i) => {
      if (row === now[i]) return;
      const [c1, s1, d1] = parts(row), [c2, s2, d2] = parts(now[i]);
      if (c1 !== c2 || d1 !== d2) { out.push('CN-3 ' + file + ' rule ' + (i + 1) + ' changed past its selector: ' + row.slice(0, 120)); return; }
      if (!s2) out.push('CN-3 ' + file + ' rule ' + (i + 1) + ' lost its selector');
    });
  }
  if (pairs.size < MIN_CHANGED) out.push('CN-4 only ' + pairs.size + ' selectors were rewritten, at least ' + MIN_CHANGED + ' were: the rewrite reads the sheets no more');
  if (left.length > MAX_LEFT) out.push('CN-4 ' + left.length + ' rules about an :is() are still tried on every element, at most ' + MAX_LEFT + ' were: ' + left.join('   '));
  out.push(...await page.evaluate(play, { pairs: [...pairs], pages: PAGES, nodes: NODES, unseen: MAX_UNSEEN }));
  problems.read = pairs.size + ' selectors rewritten, ' + left.length + ' left as written';
  return out;
}

const MUTANTS = [
  ['a lighter member is not brought up to the list\'s weight (CN-2)', FILE, 'ballast(uneven ? top : light)', '\'\''],
  ['a member outweighs the list it came from (CN-2)', FILE, "':not(.z-z)'.repeat(classes)", "':not(.z-z)'.repeat(classes + 1)"],
  ['a list loses its last member (CN-1)', FILE, 'for (const member of members) {', 'for (const member of members.slice(0, -1)) {'],
  ['what follows the list is dropped (CN-1)', FILE, ' + own.slice(at + 1).join(\'\')', ''],
  ['a parent inside the list is said to stand under the one before it (CN-1)', FILE, "const free = !head.length || (", "const free = true || ("],
  ['a child combinator becomes any depth (CN-1)', FILE, "last.comb : ' ' + last.comb + ' '", "last.comb : ' '"],
  ['a rule is dropped (CN-3)', FILE, "else out += listOf(before)", "else if (before.includes('.sp-ware')) block(); else out += listOf(before)"],
  ['nothing is rewritten (CN-4)', FILE, 'if (at < 0 || own.some(named)) return same;', 'return same;'],
];

const source = readFileSync(join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');
const load = (text) => import('data:text/javascript;base64,' + Buffer.from(text).toString('base64'));
const browser = await chromium.launch(launchOptions());
let red = 0;
try {
  const page = await (await browser.newContext()).newPage();
  await page.setContent('<!doctype html><body></body>');
  const clean = await problems(page, await load(source));
  for (const p of clean) console.log('  ✗ ' + p);
  red = clean.length;
  console.log('css-narrow: ' + (red ? red + ' problem(s)' : 'every rewritten style rule picks the same elements at the same weight (' + problems.read + ')'));
  if (!red && process.argv.includes('--mutate')) for (const [name, , from, to] of MUTANTS) {
    if (source.split(from).length !== 2) { console.log('  ✗ STALE ' + name); red++; continue; }
    const rule = /\((CN-\d)\)/.exec(name)[1], got = await problems(page, await load(source.replace(from, () => to))).catch((e) => ['threw ' + e.message]);
    const caught = got.some((p) => p.startsWith(rule) && !p.includes('CONTROL'));
    console.log((caught ? '  caught  ' : '  ✗ MISSED ') + name + (caught ? '' : ': ' + (got[0] || 'green').slice(0, 200)));
    if (!caught) red++;
  }
} finally { await browser.close(); }
process.exit(red ? 1 : 0);
