// tests/_player-words.mjs — EVERY LINE A PLAYER READS, IN EVERY LANGUAGE, AS ONE LIST (read by tests/plain-words.mjs and tests/read-receipts.mjs).
//
//   await playerWords(root)   [{ lang: 'en'|'pt-BR'|'pl-PL', id: 'hud.gold', text }]
//
// The words come from the same readers the language layer uses (tools/lang/kit.mjs), so a line the translators see is a line these guards see: the text
// tables, the sentences the data rows hold, the say() lines and the tables a module keeps to itself. A plural row is one line a form. A translation of
// a data sentence carries its English as its id.
// mutant-anchors: none — a library; its readers' proofs are tests/plain-words.mjs --selftest and tests/read-receipts.mjs --selftest
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { pageFiles, isTable, dataWords, sayTexts, bareWords } from '../tools/lang/kit.mjs';

export const LANGS = Object.freeze(['pt-BR', 'pl-PL']);
const forms = (v) => (typeof v === 'string' ? [['', v]] : Object.entries(v).map(([k, s]) => ['.' + k, String(s)]));

export async function playerWords(root) {
  const at = (f) => pathToFileURL(join(root, f)).href;
  const out = [];
  const add = (lang, id, v) => { for (const [k, text] of forms(v)) out.push({ lang, id: id + k, text }); };
  const { TEXT } = await import(at('tests/_text-table.mjs'));
  const packs = await Promise.all(LANGS.map(async (l) => [l, (await import(at('src/data/text/' + l + '/pack.js'))).PACK]));
  for (const [surface, rows] of Object.entries(TEXT)) for (const [key, v] of Object.entries(rows)) add('en', surface + '.' + key, v);
  const files = pageFiles(root);
  const data = await dataWords(root, files.filter(isTable));
  const seen = new Set();
  const sentence = (text, id) => { if (!seen.has(text)) { seen.add(text); add('en', id, text); } };
  for (const [text, places] of data) sentence(text, places[0].replace(/^src\/data\//, ''));
  for (const [text, file] of sayTexts(root, files)) sentence(text, file);
  for (const text of await bareWords(root, files)) sentence(text, 'a word table (loc)');   // last: it fixes the tables
  for (const [lang, pack] of packs) {
    for (const [id, v] of Object.entries(pack.rows)) add(lang, id, v);
    for (const [en, v] of Object.entries(pack.src)) add(lang, '"' + en.slice(0, 70) + '"', v);
  }
  return out;
}
