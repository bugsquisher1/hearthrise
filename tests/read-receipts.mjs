#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/read-receipts.mjs — EVERY LINE A PLAYER READS WAS READ FIRST BY SOMEBODY WHO DIDN'T WRITE IT (Tyler 2026-12-20).
//
//   node tests/read-receipts.mjs                 the gate: a player line with no receipt is red, in any of the three languages
//   node tests/read-receipts.mjs --list [FILE]   the unread lines and what to ask the reader, ready to hand over
//   node tests/read-receipts.mjs --list FILE --again [--lang en] [--only TEXT] [--part 1/5]   the lines passed under older rules, to read again
//   node tests/read-receipts.mjs --owe X.Y.Z     after a rule changed: every older pass is owed a second read before that version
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
// A PASS IS GOOD FOR THE RULES IT WAS GIVEN UNDER (2026-12-23: "Surge  6.7% of your spells, abilities and heals land half again as hard" was passed on
// 12-20, "a fact is a label with a value" became the rule on 12-21, and nobody was ever shown the line again). EDITION numbers what the reader is asked;
// changing ASK without raising it is red, and raising it expires every older pass. Those lines are red until read again, or until --owe lists them in
// tests/read-receipts/owed.list with the version they must be read by: from that version on they are red. A signature under the edition clears its line.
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
import { BUILD } from '../src/build-info.js';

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
/** A receipt file: its codes by the edition they were signed under. A file from before editions carries no mark and counts as 2. Pure. */
export function parse(/** @type {string} */ body) {
  const by = new Map(); let ed = 0;
  for (const r of body.split('\n')) {
    const m = r.match(/^# edition (\d+)$/);
    if (m) ed = +m[1];
    else if (r && !r.startsWith('#')) { if (!by.has(ed)) by.set(ed, new Set()); for (const s of r.trim().split(/\s+/)) by.get(ed).add(s); }
  }
  return by;
}
/**
 * Which passes still stand. `good`: signed under this edition. `owed`: passed under older rules and listed for a second read before `by`. `expired`: passed
 * under older rules and on no list, or on one whose version has come. Pure.
 */
export function standing(/** @type {Map<number, Set<string>>[]} */ files, /** @type {{ by: string, codes: Set<string> }} */ owe, /** @type {string} */ version, edition = EDITION) {
  const marked = new Set(), older = new Set();
  for (const f of files) for (const [ed, codes] of f) for (const c of codes) (ed === edition || (ed === 0 && edition === 2 && !owe.codes.has(c)) ? marked : older).add(c);
  const due = !!owe.by && !before(version, owe.by), owed = new Set(), expired = new Set();
  for (const c of older) if (!marked.has(c)) (owe.codes.has(c) && !due ? owed : expired).add(c);
  return { good: marked, owed, expired };
}
const before = (/** @type {string} */ a, /** @type {string} */ b) => { const [x, y] = [a, b].map((v) => v.split('.').map(Number)); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i]; return false; };
const OWED = join(DIR, 'owed.list');
function owedOnDisk() {
  const body = existsSync(OWED) ? readFileSync(OWED, 'utf8') : '';
  return { by: (body.match(/^# read again by v(\d+\.\d+\.\d+)$/m) || [])[1] || '', codes: new Set([...parse(body).values()].flatMap((s) => [...s])) };
}
const filesOnDisk = () => (existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.txt')).map((f) => parse(readFileSync(join(DIR, f), 'utf8'))) : []);
const onDisk = () => standing(filesOnDisk(), owedOnDisk(), BUILD.version);
/* what the gate takes as read: a pass under today's rules, or an older one still inside its time */
const receiptsOnDisk = () => { const s = onDisk(); return new Set([...s.good, ...s.owed]); };
const HEAD = '# Lines a reader has passed (tests/read-receipts.mjs). Written by --fold and --sign, never by hand.\n';
const bodyOf = (/** @type {Map<number, Iterable<string>>} */ by) => HEAD + [...by].sort((a, b) => a[0] - b[0]).map(([ed, codes]) => (ed ? '# edition ' + ed + '\n' : '') + rows([...new Set(codes)].sort())).join('');
const writeOwed = (/** @type {string} */ by, /** @type {string[]} */ codes) => { if (codes.length) writeFileSync(OWED, '# Lines passed under older rules, to be read again (tests/read-receipts.mjs --owe). Written by the tool, never by hand.\n# read again by v' + by + '\n' + rows(codes.sort())); else rmSync(OWED, { force: true }); };
const rows = (/** @type {string[]} */ s) => { const out = []; for (let i = 0; i < s.length; i += 16) out.push(s.slice(i, i + 16).join(' ')); return out.join('\n') + '\n'; };

/* THE EDITION of ASK. Changed a rule in it? Raise `edition`, take the new `ask` the red names, then --owe the older passes (or have them read).
   Only a wording fix that asks nothing new of a line keeps the edition. 1: 2026-12-20. 2: HEARTHRISE-LANGUAGE-GUIDE.md, 2026-12-22. */
const EDITION = 2, ASK_HASH = 'kvHAg54aqKyK';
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

const askHash = (/** @type {string} */ ask) => createHash('sha256').update(ask).digest('base64url').slice(0, 12);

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
  const S = (body, codes, by, version, ed) => standing([parse(body)], { by, codes: new Set(codes) }, version, ed);
  say(S('# edition 2\naaaaaaaa\n', [], '', '0.3.40', 3).expired.has('aaaaaaaa'), 'a raised edition expires an older pass');
  say(S('aaaaaaaa\n', [], '', '0.3.40', 3).expired.has('aaaaaaaa'), 'and a pass from before editions');
  say(S('aaaaaaaa\n', ['aaaaaaaa'], '0.3.42', '0.3.41', 2).owed.has('aaaaaaaa'), 'a listed older pass is owed until its version');
  say(S('aaaaaaaa\n', ['aaaaaaaa'], '0.3.42', '0.3.42', 2).expired.has('aaaaaaaa'), 'and red from that version on');
  say(S('aaaaaaaa\n# edition 2\naaaaaaaa\n', ['aaaaaaaa'], '0.3.42', '0.3.42', 2).good.has('aaaaaaaa'), 'a second read clears it');
  say(!S('# edition 2\nbbbbbbbb\n', ['cccccccc'], '0.3.42', '0.3.41', 2).owed.has('cccccccc'), 'the list alone passes no line');
  say(askHash(ASK) === ASK_HASH && askHash(ASK + 'A new rule.') !== ASK_HASH, 'a rule added to the reader\'s brief is noticed');
  say(!readVerdicts('all of them PASS', [a, b]).pass.length, 'a blanket yes signs nothing');
  console.log(bad ? `read-receipts selftest: ${bad} FAILED` : 'read-receipts selftest: ok');
  return bad ? 1 : 0;
}

async function main(argv) {
  if (argv[0] === '--selftest') return selftest();
  const words = await playerWords(ROOT);
  if (argv[0] === '--fold') {
    const live = new Set(words.filter(hasWord).map(stamp)), by = new Map(), owe = owedOnDisk(), st = onDisk();
    for (const f of filesOnDisk()) for (const [ed, codes] of f) by.set(ed, [...(by.get(ed) || []), ...[...codes].filter((c) => live.has(c))]);
    for (const f of readdirSync(DIR)) if (f.endsWith('.txt')) rmSync(join(DIR, f));
    writeFileSync(join(DIR, 'first.txt'), bodyOf(by));
    writeOwed(owe.by, [...owe.codes].filter((c) => live.has(c) && !st.good.has(c)));
    console.log(`read-receipts: ${new Set([...by.values()].flat()).size} receipts in one file`);
    return 0;
  }
  if (argv[0] === '--owe') {
    if (!/^\d+\.\d+\.\d+$/.test(argv[1] || '') || !before(BUILD.version, argv[1])) { console.log('usage: --owe X.Y.Z, a version after ' + BUILD.version); return 1; }
    const live = new Set(words.map(stamp)), st = onDisk(), codes = [...st.expired, ...st.owed].filter((c) => live.has(c));
    writeOwed(argv[1], codes);
    console.log(`read-receipts: ${codes.length} line(s) to be read again before v${argv[1]}`);
    return 0;
  }
  const st = onDisk(), opt = (/** @type {string} */ k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : '');
  const again = argv[0] === '--sign' || argv.includes('--again');
  let open = unread(words, again ? st.good : new Set([...st.good, ...st.owed]));
  if (argv[0] === '--list') {
    if (argv.includes('--again')) open = open.filter((l) => st.owed.has(stamp(l)) || st.expired.has(stamp(l)));
    if (opt('--lang')) open = open.filter((l) => l.lang === opt('--lang'));
    if (opt('--only')) { const only = new RegExp(opt('--only')); open = open.filter((l) => only.test(l.id)); }
    const [part, of] = (opt('--part') || '1/1').split('/').map(Number), size = Math.ceil(open.length / of);
    open = open.slice((part - 1) * size, part * size);
    if (argv[1] && argv[1].startsWith('--')) argv.splice(1, 0, '');
    const body = ASK + '\n' + open.map((l) => `${stamp(l)} [${l.lang}] ${l.id}: ${JSON.stringify(l.text)}`).join('\n') + '\n';
    if (argv[1]) { writeFileSync(argv[1], body); console.log(`read-receipts: ${open.length} unread line(s) written to ${argv[1]}`); } else console.log(body);
    return 0;
  }
  if (argv[0] === '--sign') {
    const n = argv.indexOf('--name'), name = n > 0 ? argv[n + 1] : '';
    if (!argv[1] || !/^[a-z0-9][\w.-]*$/.test(name || '')) { console.log('usage: --sign FILE --name LANE'); return 1; }
    const body = readFileSync(argv[1], 'utf8'), v = readVerdicts(body, open.filter((l) => !st.owed.has(stamp(l)) || body.includes(stamp(l))));   // an owed line nobody was asked about is not a silence
    if (v.pass.length) {
      mkdirSync(DIR, { recursive: true });
      const f = join(DIR, name + '.txt'), by = existsSync(f) ? parse(readFileSync(f, 'utf8')) : new Map();
      by.set(EDITION, new Set([...(by.get(EDITION) || []), ...v.pass]));
      writeFileSync(f, bodyOf(by));
    }
    for (const x of v.flags) console.log(`  FLAG ${x.lang} ${x.id} ${JSON.stringify(x.text)}\n       ${x.said}`);
    for (const x of v.silent) console.log(`  NO ANSWER ${stamp(x)} ${x.lang} ${x.id}`);
    for (const x of v.bad) console.log('  ' + x);
    console.log(`read-receipts: ${v.pass.length} signed, ${v.flags.length} flagged, ${v.silent.length} with no answer`);
    return v.flags.length || v.silent.length || v.bad.length ? 1 : 0;
  }
  if (askHash(ASK) !== ASK_HASH) { console.log(`read-receipts: what a reader is asked has changed (${askHash(ASK)}, on record ${ASK_HASH}). A new rule raises EDITION, so the older passes expire.`); return 1; }
  const left = unread(words, st.good).filter((l) => st.owed.has(stamp(l))).length;
  if (left) console.log(`read-receipts: ${left} line(s) passed under older rules, to be read again before v${owedOnDisk().by} (--list FILE --again)`);
  for (const l of open.slice(0, 200)) console.log(`  unread ${l.lang.padEnd(6)} ${l.id}  ${JSON.stringify(l.text)}`);
  if (open.length > 200) console.log(`  … and ${open.length - 200} more`);
  console.log(open.length ? `read-receipts: ${open.length} line(s) nobody but the writer has read. Hand \`node tests/read-receipts.mjs --list FILE\` to a fresh reader, then --sign their answers.`
    : `read-receipts: every one of ${words.length} lines has been read`);
  return open.length ? 1 : 0;
}

if (isMain(import.meta.url)) main(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error('read-receipts harness error:', e && e.stack || e); process.exitCode = 2; });
