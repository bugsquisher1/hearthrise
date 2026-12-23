#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/plain-words.mjs — NO LINE IN THE GAME READS LIKE A MACHINE WROTE IT (Tyler 2026-12-20: "the game is riddled with AI bullshit ... if you're just
// going to keep making the same mistakes").
//
//   node tests/plain-words.mjs             the gate: every player line, English, Portuguese and Polish
//   node tests/plain-words.mjs --rules     each rule, why, and how to write it instead
//   node tests/plain-words.mjs --selftest  each rule catches its bad lines, passes its good ones, and goes red on a planted line
//
// Audits found these shapes again and again because nothing stopped them coming back. Each is here because Tyler, a player or a reader flagged it.
// WHAT IT IS NOT: a judge of voice, length or punctuation. Tyler, 2026-11-16, after word-count and punctuation rules squeezed every line into broken
// English: "a check has no business looking at punctuation". So a rule may only ban a shape whose fix is a plainer sentence, never one a writer can
// pass by cutting words out. Whether a line sounds like a person is tests/read-receipts.mjs: a fresh reader passes every new line.
// ADDING A RULE: a shape a reader flagged twice becomes a row in RULES with a real bad line and the good one that replaced it.
// Exit: 0 green · 1 a line hit · 2 harness error.
// ci-step: client-guards | Plain words - no line reads like a machine wrote it, in three languages
// ci-run: node tests/plain-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/plain-words.mjs --selftest
// mutant-anchors: none — every mutant is a line planted in an in-memory copy of the words
// ════════════════════════════════════════════════════════════════════════
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { playerWords } from './_player-words.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const any = (words) => new RegExp('(?<![\\p{L}\\p{N}_])(?:' + words.join('|') + ')(?![\\p{L}\\p{N}_])', 'iu');
const ALL = /** @type {const} */ (['en', 'pt-BR', 'pl-PL']);
/* a value that moves: {from} → {to}, 3 → 4, or the arrow alone between two drawn values */
const CHANGE = /^[^→]*(?:\{\w+\}|[\d.,]+)%? → (?:\{\w+\}|[\d.,]+)[^→]*$|^\s*→\s*$/;

/** @type {{ id: string, why: string, instead: string, hit: Partial<Record<string, (s: string) => boolean>>, bad: [string, string][], good: [string, string][] }[]} */
export const RULES = [
  { id: 'arrow-trail', why: 'A trail of arrows is a map for a machine. A person says where to go.', instead: 'Open Hunts and set Risk to Steady.',
    hit: each((s) => /→/.test(s) && !CHANGE.test(s)),
    bad: [['en', 'Tip: Hunts → Risk → Steady'], ['en', 'Work → Collect'], ['en', 'Press {slot} → {tab} → {spell}'], ['pt-BR', 'Loja → Serviços → Abençoar'], ['pl-PL', 'Sklep → Usługi']],
    good: [['en', 'Open Hunts and set Risk to Steady.'], ['en', '{skill} {from} → {to}'], ['en', 'Level 3 → 4']] },
  { id: 'dot-chain', why: 'Facts strung on dots are a telegram. A line is one sentence, or a name and one fact.', instead: 'Your party came home. {member} was carried up and lost no XP.',
    hit: each((s) => (s.match(/ · /g) || []).length > 1 || /[.!?]['"”]? · /.test(s)),
    bad: [['en', 'Party came home · {member} carried up · No XP lost'], ['pl-PL', 'Włączone · {left} · Koniec {when}'], ['en', 'Pay {price}? · Gold left: {left}'], ['en', 'Done. She pays after the reset. · Reward: 780 gp']], good: [['en', 'Level 24 · common']] },
  { id: 'at-once-label', why: 'Nobody says "Heroes at once: 1".', instead: 'You can play one hero at a time.',
    hit: { en: (s) => /\bat once\s*(?:[:(·]|$)/i.test(s) && /^[^.!?]{0,24}\bat once/i.test(s) && !/^(?:all|do|half|too much)\b/i.test(s), 'pt-BR': (s) => /^[^.!?:]{0,24}(?:ao mesmo tempo|de uma vez)\s*:/i.test(s), 'pl-PL': (s) => /^[^.!?:]{0,24}(?:naraz|jednocześnie)\s*:/i.test(s) },
    bad: [['en', 'Heroes at once: {count} · Sign out to pick {name}'], ['en', 'Jobs at once (3)'], ['pt-BR', 'Heróis ao mesmo tempo: 1'], ['pl-PL', 'Bohaterowie naraz: 1']], good: [['en', 'Shields 2 allies at once, but each shield is weaker.'], ['en', 'You can play 2 heroes at once.']] },
  { id: 'comma-telegram', why: 'A telegram with commas is still a telegram.', instead: "That didn't go through, and you weren't charged. Try again in 10 s.",
    hit: { en: (s) => /, not charged\b|, retry(?: in)?\b|, resets at\b/i.test(s), 'pt-BR': (s) => /, não cobrad|, sem cobrança/i.test(s), 'pl-PL': (s) => /, nie pobrano/i.test(s) },
    bad: [['en', 'Round in progress, not charged, retry in 10 s'], ['en', 'Daily limit: 5, resets at midnight UTC']], good: [['en', "You weren't charged. Try again in 10 s."]] },
  { id: 'machinery', why: 'A player plays a game, not a server.', instead: "I couldn't connect. Press it again.",
    hit: { en: has(['servers?', 'backend', 'instance', 'envelope', 'payload', 'projection', 'time(?:d )?out', 'null', 'undefined', 'NaN', 'numbers for', 'reads as', 'stale']), 'pt-BR': has(['servidor(?:es)?', 'instância', 'undefined']), 'pl-PL': has(['serwer\\p{L}*', 'instancj\\p{L}*', 'undefined']) },
    bad: [['en', 'No answer from the server, press again'], ['en', 'Numbers for the Plain Fire Rune at Melee 1.'], ['pt-BR', 'Sem resposta do servidor'], ['pl-PL', 'Brak odpowiedzi serwera']], good: [['en', "I couldn't connect. Press it again."], ['en', 'Half now, the rest over 10 s']] },
  { id: 'stiff', why: 'Office words. Nobody says them across a table.', instead: 'to, with, by, so, now',
    hit: { en: has(['upon', 'via', 'thus', 'therefore', 'hence', 'in order to', 'is set to', 'as used', 'utili[sz]e[sd]?', 'prior to', 'subsequent(?:ly)?', 'successfully', 'please note', 'at this time', 'respective(?:ly)?', 'furthermore', 'additionally']), 'pt-BR': has(['a fim de', 'por meio de', 'mediante', 'com sucesso', 'portanto', 'outrossim', 'referente a']), 'pl-PL': has(['w celu', 'poprzez', 'za pośrednictwem', 'pomyślnie', 'niniejsz\\p{L}*', 'celem', 'w związku z tym']) },
    bad: [['en', 'Upon reaching Level 5, recruits join.'], ['pt-BR', 'Salvo com sucesso'], ['pl-PL', 'Zapisano pomyślnie']], good: [['en', 'At Level 5, recruits join.']] },
  { id: 'jargon', why: 'Design-board words a player never met.', instead: 'Say what happens to the player.',
    hit: { en: has(['a pull', 'pulls? size', 'a four', 'fits you', 'out of your league', 'stays? struck', 'pays? (?:\\w+ )?XP', 'this slot[\'’]s', 'gold (?:reserve|floor)', 'tier ladder', 'proc(?:s|ced)?', 'uptime']) },
    bad: [['en', 'Thicket fits you'], ['en', 'Every kill pays Level XP'], ['en', '3 monsters a pull, hitting harder'], ['en', 'Gold reserve reached']], good: [['en', 'You get Level XP for every kill.'], ['en', 'Monsters pull back when you leave.']] },
  { id: 'storybook', why: 'Trailer-voice filler. It is the first thing people call AI.', instead: 'One specific detail.',
    hit: { en: has(['legends speak', 'ancient evil', 'embark', 'delve', 'unleash', 'unlock the (?:power|secrets)', 'your journey', 'awaits you', 'adventure awaits', 'seamless(?:ly)? (?:experience|play|adventure|blend)\\w*', 'immersive', 'testament to', 'tapestry', 'harness the', 'realm of', 'has any right to', 'look no further', 'dive into', 'elevate your']), 'pt-BR': has(['embarque em', 'desvende', 'sua jornada', 'aventura (?:te|o) espera']), 'pl-PL': has(['wyrusz w podróż', 'twoja podróż', 'przygoda czeka', 'starożytne zło']) },
    bad: [['en', 'Embark on your journey!'], ['en', 'Legends speak of a king.'], ['pl-PL', 'Przygoda czeka!']], good: [['en', 'Rats took over my mill, so now I pay people to hunt.']] },
  { id: 'states-the-obvious', why: 'It tells the player what their eyes already told them.', instead: 'Cut the line.',
    hit: { en: (s) => /\b(?:click|press|tap) (?:the|this) button\b|\bclick here\b|\bas you can see\b|\bthis (?:window|screen|page|tab|panel) (?:shows|lets|allows|displays|is where)\b/i.test(s), 'pt-BR': (s) => /\bclique aqui\b|\besta (?:janela|tela|página) (?:mostra|permite)\b/i.test(s), 'pl-PL': (s) => /\bkliknij tutaj\b|\bto okno (?:pokazuje|pozwala)\b|\bta strona (?:pokazuje|pozwala)\b/i.test(s) },
    bad: [['en', 'This window shows your heroes.'], ['en', 'Click the button to continue'], ['pt-BR', 'Esta janela mostra seus heróis.'], ['pl-PL', 'To okno pokazuje bohaterów.']], good: [['en', 'Press Enter to hunt here.']] },
  { id: 'control-as-noun', why: 'Tyler, 2026-11-12: a button\'s word is never a thing in a sentence.', instead: 'When you take your first task, she picks the armor weight for you.',
    hit: { en: (s) => /\b(?:a|an|the|your|first|next|every|each|this|that) (?:Take|Equip|Unequip|Deposit|Withdraw|Buy|Sell|Enter|Leave|Accept|Decline|Save|Use)\b(?! (?:tab|menu|list|button|key|page|press)\b)(?=[ ,.]|$)(?! [A-Z])/.test(s) },
    bad: [['en', 'Your first Take picks the armor weight for you']], good: [['en', 'Open the Sell tab to sell it.'], ['en', 'Press Take on a task.']] },
];
function each(f) { return Object.fromEntries(ALL.map((l) => [l, f])); }
function has(words) { const re = any(words); return (/** @type {string} */ s) => re.test(s); }

/* A line a rule hits that is right as it stands: "<lang> <id>": [rule, why]. A row that hits nothing any more is red. */
/* "Gold Reserve" is the owner's own term (HEARTHRISE-LANGUAGE-GUIDE.md, 2026-12-22: Gold Reserve, not Gold to Keep; "An approved term a guard refuses is
   added there with its proof, never reworded into a sentence"). The guard that carries the guide reads the term out of every line (its APPROVED),
   so once that one is merged these four rows go: it is red on a row that excuses nothing. */
export const ALLOW = Object.freeze(/** @type {Record<string, [string, string]>} */ ({
  'en summary.end_gold_reserve': ['jargon', 'the approved term Gold Reserve, a training session\'s own limit'],
  'en away.lead_yard_gold_reserve_one': ['jargon', 'the approved term Gold Reserve, a training session\'s own limit'],
  'en away.lead_yard_gold_reserve_party': ['jargon', 'the approved term Gold Reserve, a training session\'s own limit'],
  'en hunt-sessions.js END_REASON_COPY.gold_reserve.one': ['jargon', 'the approved term Gold Reserve, a training session\'s own limit'],
  'en refusal-words.js REFUSAL_VERB_WORDS.training_start.bad_stop': ['jargon', 'the approved term Gold Reserve, named with the other two limits a refused start may have wrong'],
}));

/** Every hit in `words`, and every ALLOW row that excuses nothing. Pure. */
export function judge(words, allow = ALLOW) {
  const out = [], used = new Set();
  for (const w of words) for (const r of RULES) {
    const f = r.hit[w.lang];
    if (!f || !f(w.text)) continue;
    const key = w.lang + ' ' + w.id;
    if (allow[key] && allow[key][0] === r.id) { used.add(key); continue; }
    out.push({ ...w, rule: r.id });
  }
  for (const key of Object.keys(allow)) if (!used.has(key)) out.push({ lang: '', id: key, text: 'ALLOW excuses a line that no longer needs it: drop the row', rule: 'stale-allow' });
  return out;
}

async function gate(show = true) {
  const words = await playerWords(ROOT);
  const hits = judge(words);
  if (show) {
    for (const r of RULES) {
      const of = hits.filter((h) => h.rule === r.id);
      if (!of.length) continue;
      console.log(`\n  ${r.id} (${of.length}): ${r.why} Write it like: ${r.instead}`);
      for (const h of of) console.log(`    ${h.lang.padEnd(6)} ${h.id}  ${JSON.stringify(h.text)}`);
    }
    for (const h of hits.filter((x) => x.rule === 'stale-allow')) console.log('  ' + h.id + ': ' + h.text);
    const n = (l) => words.filter((w) => w.lang === l).length;
    console.log(`plain-words: ${n('en')} English, ${n('pt-BR')} Portuguese, ${n('pl-PL')} Polish lines, ${RULES.length} rules, ${hits.length} hit(s)`);
  }
  return { words, hits };
}

async function selftest() {
  let bad = 0;
  const say = (ok, what) => { console.log((ok ? '  ok    ' : '  FAILED ') + what); if (!ok) bad++; };
  const { words, hits } = await gate(false);
  say(words.length > 25000 && ALL.every((l) => words.filter((w) => w.lang === l).length > 8000), `it reads the whole game in three languages (${words.length} lines)`);
  say(!hits.length, `the real words are green (${hits.length} hits)`);
  for (const r of RULES) {
    for (const [lang, text] of r.bad) say(judge([...words.slice(0, 50), { lang, id: 'planted.line', text }], {}).some((h) => h.rule === r.id && h.id === 'planted.line'), `${r.id} catches ${lang} ${JSON.stringify(text)}`);
    for (const [lang, text] of r.good) say(!judge([{ lang, id: 'x', text }], {}).some((h) => h.rule === r.id), `${r.id} passes ${lang} ${JSON.stringify(text)}`);
  }
  for (const text of ['Heroes: 1 of 4', 'Levels 1–8 (you\'re level 1)', 'No record yet. Hunt 10 minutes to set one.', 'Free until level 30. Lose less XP when you die.', 'Recommended: 4+ players', '3,000 gp (you need 2,460 more)',
    'Tamsin pays for Giant Rats. Hunt some in the Mill Cellar.', 'You\'re out of {item}. Your next food or drink slot takes over.']) say(!judge([{ lang: 'en', id: 'x', text }], {}).length, 'a line Tyler approved passes every rule: ' + text);
  say(judge([], { 'en gone.row': ['stiff', 'x'] }).length === 1, 'an ALLOW row that excuses nothing is red');
  console.log(bad ? `plain-words selftest: ${bad} FAILED` : 'plain-words selftest: ok');
  return bad ? 1 : 0;
}

if (isMain(import.meta.url)) {
  try {
    const a = process.argv[2];
    if (a === '--rules') for (const r of RULES) console.log(`${r.id}\n  ${r.why}\n  not: ${r.bad[0][1]}\n  but: ${r.instead}\n`);
    else process.exitCode = a === '--selftest' ? await selftest() : (await gate()).hits.length ? 1 : 0;
  } catch (e) { console.error('plain-words harness error:', e && e.stack || e); process.exitCode = 2; }
}
