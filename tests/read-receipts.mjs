#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/read-receipts.mjs — EVERY LINE A PLAYER READS WAS READ FIRST BY SOMEBODY WHO DIDN'T WRITE IT (Tyler 2026-12-20).
//
//   node tests/read-receipts.mjs                 the gate: a player line with no receipt is red, in any of the three languages
//   node tests/read-receipts.mjs --list [FILE]   the unread lines and what to ask the reader, ready to hand over
//   node tests/read-receipts.mjs --sign FILE --name LANE   the reader's answers: each PASS becomes a receipt in tests/read-receipts/LANE.txt
//   node tests/read-receipts.mjs --fold          one file again, without the lines that are gone (after a release, by the Coordinator)
//   node tests/read-receipts.mjs --selftest
//
// A machine can ban a shape (tests/plain-words.mjs). It can't hear a line in the wrong voice (CLAUDE.md §11: the interface's MMORPG terms and
// labeled values, the world's narrative voice). The reader is asked to judge exactly that (ASK, from HEARTHRISE-LANGUAGE-GUIDE.md since 2026-12-22). The reader pass that can was a thing a lane
// might remember, so it was skipped and the same writing came back. Now a new or reworded line has no receipt, and the release stops on it.
// THE READER is an agent who wrote none of the lines and is given only what --list prints. The writer never signs their own lines.
// A receipt is the language and the text, hashed: moving a line or renaming its key needs no new read, changing one word does.
// A lane writes its own file, so two lanes never conflict. tests/read-receipts/first.txt holds the lines of the pass that started this.
// Exit: 0 green · 1 an unread line, or a verdict file that doesn't answer · 2 harness error.
// ci-step: client-guards | Read receipts - a fresh reader passed every player line
// ci-run: node tests/read-receipts.mjs
// ci-run: node tools/mutant-gate.mjs node tests/read-receipts.mjs --selftest
// mutant-anchors: none — every mutant is a line or a verdict planted in memory
// ════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { playerWords } from './_player-words.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const DIR = join(ROOT, 'tests', 'read-receipts');
/** @typedef {{ lang: string, id: string, text: string }} Line */

export const stamp = (/** @type {Line} */ l) => createHash('sha256').update(l.lang + '\n' + l.text).digest('base64url').slice(0, 8);
/* a line with no word in it ("{n}/{m}", "→") has nothing to read */
const hasWord = (/** @type {Line} */ l) => /\p{L}{2,}/u.test(l.text.replace(/\{[^}]*\}/g, ''));
export const unread = (/** @type {Line[]} */ lines, /** @type {Set<string>} */ receipts) => {
  const seen = new Set();
  return lines.filter((l) => { const s = stamp(l); if (seen.has(s) || receipts.has(s) || !hasWord(l)) return false; seen.add(s); return true; });
};
const parse = (/** @type {string} */ body) => body.split('\n').filter((r) => r && !r.startsWith('#')).flatMap((r) => r.trim().split(/\s+/));
function receiptsOnDisk() {
  const all = new Set();
  if (existsSync(DIR)) for (const f of readdirSync(DIR)) if (f.endsWith('.txt')) for (const s of parse(readFileSync(join(DIR, f), 'utf8'))) all.add(s);
  return all;
}
const rows = (/** @type {string[]} */ s) => { const out = []; for (let i = 0; i < s.length; i += 16) out.push(s.slice(i, i + 16).join(' ')); return out.join('\n') + '\n'; };

const ASK = `You are an experienced MMORPG player and you have never seen this game. Below is every new line of text in it, each with its key
(the key says where it sits: a heading, a label, a button, a tooltip, a message, a character's line, lore). Read each as a player would, in its own
language. The game has two writing styles (HEARTHRISE-LANGUAGE-GUIDE.md):
  INTERFACE (headings, labels, buttons, tabs, stat rows, tooltips, errors, system messages): the standard term an experienced RPG player already
  knows, in title case for headings, labels and buttons ("Entry Requirements", "Death Penalty", "View Talents", "Return to Town"). A fact is a label
  with a value ("Experience Loss  3%"), never a sentence. No question or narration as a heading, no he, she, his, her, they or their in a label, no
  "you" in a heading (Your Heroes and Your Listings are allowed: they tell the player's own things from someone else's), never "I" or "we", no
  reassurance, no explaining what the screen already shows. A button is a verb and what it acts on ("Sell", "Deposit Materials"). A tooltip, warning
  or message is one or two short, correct plain-English sentences that make clear who does what to whom: a hero's own health is never confused with
  the enemy's. A confirmation says the whole act as a question ("Sell Iron Sword for 200 gp?"). A system message is a past-tense fact with its
  number ("Iron Sword sold for 200 gp."). Numbers: 1,250 gp, 12,500 XP, +15% Damage, 2h 35m, Level 25, 1 in 2,000.
  WORLD (names of places, creatures, items, factions, a character's spoken line, lore, item and creature descriptions): concrete, plain English,
  written with care, sometimes funny ("Webs the top of the cistern and waits underneath. Everyone looks up."); personality belongs here, and a
  character may say "I". No filler names (Shadow, Void, Ancient, Eternal, Dark, Forgotten), no trailer voice.
  GUIDE (quest cards and tutorial cards: keys quests.one_*, quests.home*, coach.*, early.gs_*, early.rc_*, early.fs_*): speaks to the player as "you" and
  "your", in natural spoken English with a light medieval flavor, mostly under 25 words, why before how, with the exact button name between ** and what was
  gained between __ (the game draws both in color; the marks are never seen). Never "I" or "we" (Tyler, 2026-12-30).
PASS a line only when all of this is true:
  it is in the right voice for where it sits, and reads as if a professional MMORPG studio wrote it;
  you understand it the first time, without knowing how the game works inside;
  it tells the player something they need or enjoy, and nothing their eyes already told them;
  in Portuguese or Polish, it reads as if it was written in that language, not translated.
Otherwise FLAG it, say what is wrong, and write the line you would use instead. Being correct is not enough. Being short is not enough.
FLAG a fault, never a taste: a line that is clear, correct and in the right voice is a PASS even when you would have worded it another way
(2026-12-21: six readers in turn each rewrote one clear tooltip into their own wording, and no line could ever be signed).
Words in {braces} are filled in by the game. A button or label is one to four words, and that is fine.
Answer every line, one row each, starting with its code:
  <code> PASS
  <code> FLAG what is wrong | the line you would use
`;

/** What a verdict file says, held to the lines it was asked about. Pure. */
export function readVerdicts(/** @type {string} */ body, /** @type {Line[]} */ asked) {
  const by = new Map(asked.map((l) => [stamp(l), l])), pass = new Set(), flags = [], bad = [], answered = new Set();
  for (const row of body.split(/\r?\n/)) {
    const m = row.trim().match(/^([\w-]{8})\s+(PASS|FLAG)\b\s*(.*)$/);
    if (!m) continue;
    const [, code, verdict, said] = m, l = by.get(code);
    if (!l) continue;   // a line reworded since: --list asks about the new one
    if (answered.has(code)) bad.push(code + ' is answered twice');
    answered.add(code);
    if (verdict === 'PASS') pass.add(code);
    else if (!said) bad.push(code + ' is flagged with no reason');
    else flags.push({ ...l, said });
  }
  for (const f of flags) pass.delete(stamp(f));
  return { pass: [...pass], flags, bad, silent: asked.filter((l) => !answered.has(stamp(l))) };
}

async function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log((ok ? '  ok    ' : '  FAILED ') + what); if (!ok) bad++; };
  const words = await playerWords(ROOT), on = receiptsOnDisk();
  say(words.length > 25000, `it reads the whole game (${words.length} lines)`);
  say(!unread(words, on).length, 'the real words are green');
  const real = words.find((w) => w.lang === 'en' && w.text.length > 40);
  for (const [l, red, what] of /** @type {[Line, boolean, string][]} */ ([
    [{ lang: 'en', id: 'planted', text: real.text + ' Now.' }, true, 'a reworded line is unread'], [{ lang: 'pl-PL', id: 'planted', text: 'Zupełnie nowe zdanie o młynie.' }, true, 'a new Polish line is unread'],
    [{ lang: 'pt-BR', id: 'planted', text: real.text }, true, 'an English receipt does not cover Portuguese'], [{ ...real, id: 'moved.key' }, false, 'a line that moved keeps its receipt'],
    [{ lang: 'en', id: 'planted', text: '{n} / {m}' }, false, 'a line with no word needs no reader']])) say(!!unread([l], on).length === red, what);
  const a = { lang: 'en', id: 'a', text: 'Rats took my mill.' }, b = { lang: 'en', id: 'b', text: 'Heroes at once: 1' };
  const v = readVerdicts(`${stamp(a)} PASS\n${stamp(b)} FLAG nobody says this | You can play one hero at a time.`, [a, b]);
  say(v.pass.length === 1 && v.pass[0] === stamp(a) && v.flags.length === 1 && !v.silent.length && !v.bad.length, 'a PASS signs its line, a FLAG does not');
  say(readVerdicts(`${stamp(a)} PASS`, [a, b]).silent.length === 1, 'a line the reader skipped is named');
  say(readVerdicts(`${stamp(b)} FLAG`, [b]).bad.length === 1, 'a flag with no reason is refused');
  say(!readVerdicts(`${stamp(b)} FLAG stiff\n${stamp(b)} PASS`, [b]).pass.length, 'a line flagged once is not signed by a second answer');
  say(!readVerdicts('all of them PASS', [a, b]).pass.length, 'a blanket yes signs nothing');
  console.log(bad ? `read-receipts selftest: ${bad} FAILED` : 'read-receipts selftest: ok');
  return bad ? 1 : 0;
}

async function main(argv) {
  if (argv[0] === '--selftest') return selftest();
  const words = await playerWords(ROOT);
  if (argv[0] === '--fold') {
    const on = receiptsOnDisk(), live = [...new Set(words.filter(hasWord).map(stamp))].filter((s) => on.has(s)).sort();
    for (const f of readdirSync(DIR)) if (f.endsWith('.txt')) rmSync(join(DIR, f));
    writeFileSync(join(DIR, 'first.txt'), '# Lines a reader has passed (tests/read-receipts.mjs). Written by --fold and --sign, never by hand.\n' + rows(live));
    console.log(`read-receipts: ${live.length} receipts in one file`);
    return 0;
  }
  const open = unread(words, receiptsOnDisk());
  if (argv[0] === '--list') {
    const body = ASK + '\n' + open.map((l) => `${stamp(l)} [${l.lang}] ${l.id}: ${JSON.stringify(l.text)}`).join('\n') + '\n';
    if (argv[1]) { writeFileSync(argv[1], body); console.log(`read-receipts: ${open.length} unread line(s) written to ${argv[1]}`); } else console.log(body);
    return 0;
  }
  if (argv[0] === '--sign') {
    const n = argv.indexOf('--name'), name = n > 0 ? argv[n + 1] : '';
    if (!argv[1] || !/^[a-z0-9][\w.-]*$/.test(name || '')) { console.log('usage: --sign FILE --name LANE'); return 1; }
    const v = readVerdicts(readFileSync(argv[1], 'utf8'), open);
    if (v.pass.length) {
      mkdirSync(DIR, { recursive: true });
      const f = join(DIR, name + '.txt'), had = existsSync(f) ? parse(readFileSync(f, 'utf8')) : [];
      writeFileSync(f, '# Lines a reader has passed (tests/read-receipts.mjs). Written by --fold and --sign, never by hand.\n' + rows([...new Set([...had, ...v.pass])].sort()));
    }
    for (const x of v.flags) console.log(`  FLAG ${x.lang} ${x.id} ${JSON.stringify(x.text)}\n       ${x.said}`);
    for (const x of v.silent) console.log(`  NO ANSWER ${stamp(x)} ${x.lang} ${x.id}`);
    for (const x of v.bad) console.log('  ' + x);
    console.log(`read-receipts: ${v.pass.length} signed, ${v.flags.length} flagged, ${v.silent.length} with no answer`);
    return v.flags.length || v.silent.length || v.bad.length ? 1 : 0;
  }
  for (const l of open.slice(0, 200)) console.log(`  unread ${l.lang.padEnd(6)} ${l.id}  ${JSON.stringify(l.text)}`);
  if (open.length > 200) console.log(`  … and ${open.length - 200} more`);
  console.log(open.length ? `read-receipts: ${open.length} line(s) nobody but the writer has read. Hand \`node tests/read-receipts.mjs --list FILE\` to a fresh reader, then --sign their answers.`
    : `read-receipts: every one of ${words.length} lines has been read`);
  return open.length ? 1 : 0;
}

if (isMain(import.meta.url)) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error('read-receipts harness error:', e && e.stack || e); process.exitCode = 2; });
