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

/** @type {{ id: string, why: string, instead: string, hit: Partial<Record<string, (s: string, card: boolean) => boolean>>, bad: ([string, string] | [string, string, string])[], good: [string, string][] }[]} */
export const RULES = [
  { id: 'arrow-trail', why: 'A trail of arrows is a map for a machine. A person says where to go.', instead: 'Put the setting where it is changed, as a labeled row: Risk   Steady.',
    hit: each((s) => /→/.test(s) && !CHANGE.test(s)),
    bad: [['en', 'Tip: Hunts → Risk → Steady'], ['en', 'Work → Collect'], ['en', 'Press {slot} → {tab} → {spell}'], ['pt-BR', 'Loja → Serviços → Abençoar'], ['pl-PL', 'Sklep → Usługi']],
    good: [['en', 'Risk'], ['en', '{skill} {from} → {to}'], ['en', 'Level 3 → 4']] },
  { id: 'dot-chain', why: 'Facts strung on dots are a telegram. One row carries one fact (CLAUDE.md §11).', instead: 'Label left, value right, one fact a row: Experience Loss   None.',
    hit: each((s) => (s.match(/ · /g) || []).length > 1 || /[.!?]['"”]? · /.test(s)),
    bad: [['en', 'Party came home · {member} carried up · No XP lost'], ['pl-PL', 'Włączone · {left} · Koniec {when}'], ['en', 'Pay {price}? · Gold left: {left}'], ['en', 'Done. She pays after the reset. · Reward: 780 gp']], good: [['en', 'Level 24 · common']] },
  { id: 'at-once-label', why: '"Heroes at once: 1" is neither a label nor a sentence.', instead: 'A standard label and its value: Heroes in Play   1 / 4.',
    hit: { en: (s) => /\bat once\s*(?:[:(·]|$)/i.test(s) && /^[^.!?]{0,24}\bat once/i.test(s) && !/^(?:all|do|half|too much)\b/i.test(s), 'pt-BR': (s) => /^[^.!?:]{0,24}(?:ao mesmo tempo|de uma vez)\s*:/i.test(s), 'pl-PL': (s) => /^[^.!?:]{0,24}(?:naraz|jednocześnie)\s*:/i.test(s) },
    bad: [['en', 'Heroes at once: {count} · Sign out to pick {name}'], ['en', 'Jobs at once (3)'], ['pt-BR', 'Heróis ao mesmo tempo: 1'], ['pl-PL', 'Bohaterowie naraz: 1']], good: [['en', 'Shields 2 allies at once, but each shield is weaker.'], ['en', 'You can play 2 heroes at once.']] },
  { id: 'comma-telegram', why: 'A telegram with commas is still a telegram.', instead: 'Not charged. Try again in 10 s.',
    hit: { en: (s) => /, not charged\b|, retry(?: in)?\b|, resets at\b/i.test(s), 'pt-BR': (s) => /, não cobrad|, sem cobrança/i.test(s), 'pl-PL': (s) => /, nie pobrano/i.test(s) },
    bad: [['en', 'Round in progress, not charged, retry in 10 s'], ['en', 'Daily limit: 5, resets at midnight UTC']], good: [['en', 'Not charged. Try again in 10 s.']] },
  { id: 'machinery', why: 'A player plays a game, not a server.', instead: 'Connection lost. Try again.',
    hit: { en: has(['servers?', 'backend', 'instance', 'envelope', 'payload', 'projection', 'time(?:d )?out', 'null', 'undefined', 'NaN', 'numbers for', 'reads as', 'stale']), 'pt-BR': has(['servidor(?:es)?', 'instância', 'undefined']), 'pl-PL': has(['serwer\\p{L}*', 'instancj\\p{L}*', 'undefined']) },
    bad: [['en', 'No answer from the server, press again'], ['en', 'Numbers for the Plain Fire Rune at Melee 1.'], ['pt-BR', 'Sem resposta do servidor'], ['pl-PL', 'Brak odpowiedzi serwera']], good: [['en', 'Connection lost. Try again.'], ['en', 'Half now, the rest over 10 s']] },
  { id: 'stiff', why: 'Office words. A game says it shorter.', instead: 'to, with, by, so, now',
    hit: { en: has(['upon', 'via', 'thus', 'therefore', 'hence', 'in order to', 'is set to', 'as used', 'utili[sz]e[sd]?', 'prior to', 'subsequent(?:ly)?', 'successfully', 'please note', 'at this time', 'respective(?:ly)?', 'furthermore', 'additionally']), 'pt-BR': has(['a fim de', 'por meio de', 'mediante', 'com sucesso', 'portanto', 'outrossim', 'referente a']), 'pl-PL': has(['w celu', 'poprzez', 'za pośrednictwem', 'pomyślnie', 'niniejsz\\p{L}*', 'celem', 'w związku z tym']) },
    bad: [['en', 'Upon reaching Level 5, recruits join.'], ['pt-BR', 'Salvo com sucesso'], ['pl-PL', 'Zapisano pomyślnie']], good: [['en', 'At Level 5, recruits join.']] },
  { id: 'jargon', why: 'Design-board words a player never met.', instead: 'The genre\'s standard term, or a labeled value.',
    hit: { en: has(['a pull', 'pulls? size', 'a four', 'fits you', 'out of your league', 'stays? struck', 'pays? (?:\\w+ )?XP', 'this slot[\'’]s', 'gold (?:reserve|floor)', 'tier ladder', 'proc(?:s|ced)?', 'uptime']) },
    bad: [['en', 'Thicket fits you'], ['en', 'Every kill pays Level XP'], ['en', '3 monsters a pull, hitting harder'], ['en', 'Gold reserve reached']], good: [['en', 'You get Level XP for every kill.'], ['en', 'Monsters pull back when you leave.']] },
  { id: 'storybook', why: 'Trailer-voice filler. It is the first thing people call AI.', instead: 'One specific detail.',
    hit: { en: has(['legends speak', 'ancient evil', 'embark', 'delve', 'unleash', 'unlock the (?:power|secrets)', 'your journey', 'awaits you', 'adventure awaits', 'seamless(?:ly)? (?:experience|play|adventure|blend)\\w*', 'immersive', 'testament to', 'tapestry', 'harness the', 'realm of', 'has any right to', 'look no further', 'dive into', 'elevate your']), 'pt-BR': has(['embarque em', 'desvende', 'sua jornada', 'aventura (?:te|o) espera']), 'pl-PL': has(['wyrusz w podróż', 'twoja podróż', 'przygoda czeka', 'starożytne zło']) },
    bad: [['en', 'Embark on your journey!'], ['en', 'Legends speak of a king.'], ['pl-PL', 'Przygoda czeka!']], good: [['en', 'Rats took over my mill, so now I pay people to hunt.']] },
  { id: 'states-the-obvious', why: 'It tells the player what their eyes already told them.', instead: 'Cut the line.',
    hit: { en: (s) => /\b(?:click|press|tap) (?:the|this) button\b|\bclick here\b|\bas you can see\b|\bthis (?:window|screen|page|tab|panel) (?:shows|lets|allows|displays|is where)\b/i.test(s), 'pt-BR': (s) => /\bclique aqui\b|\besta (?:janela|tela|página) (?:mostra|permite)\b/i.test(s), 'pl-PL': (s) => /\bkliknij tutaj\b|\bto okno (?:pokazuje|pozwala)\b|\bta strona (?:pokazuje|pozwala)\b/i.test(s) },
    bad: [['en', 'This window shows your heroes.'], ['en', 'Click the button to continue'], ['pt-BR', 'Esta janela mostra seus heróis.'], ['pl-PL', 'To okno pokazuje bohaterów.']], good: [['en', 'Press Enter to hunt here.']] },
  { id: 'control-as-noun', why: 'Tyler, 2026-11-12: a button\'s word is never a thing in a sentence.', instead: 'The first task taken sets the armor weight.',
    hit: { en: (s) => /\b(?:a|an|the|your|first|next|every|each|this|that) (?:Take|Equip|Unequip|Deposit|Withdraw|Buy|Sell|Enter|Leave|Accept|Decline|Save|Use)\b(?! (?:tab|menu|list|button|key|page|press)\b)(?=[ ,.]|$)(?! [A-Z])/.test(s) },
    bad: [['en', 'Your first Take picks the armor weight for you']], good: [['en', 'Open the Sell tab to sell it.'], ['en', 'Press Take on a task.']] },
  /* CLAUDE.md §11 (Tyler 2026-12-21): interface text is standard MMORPG terms in title case and labeled values, never narration. */
  { id: 'question-heading', why: 'A heading is a noun phrase, never a question or narration ("Who can go", "How close it came"). CLAUDE.md §11.', instead: 'Entry Requirements, Death Penalty, Survival Analysis',
    hit: { en: (s) => isLabel(s) && /^(?:who|whose|what|what's|how|where|when|why|which|if you)\b/i.test(s.trim()) },
    bad: [['en', 'Who can go'], ['en', 'What she carries'], ['en', 'How close it came'], ['en', 'What happens next'], ['en', "What's new in {version}"]],
    good: [['en', 'Entry Requirements'], ['en', 'What is a Blessing?'], ['en', 'Whetstone']] },
  { id: 'pronoun-label', why: 'No he, she, his, her, they or their in a label, heading or button: the window already says whose it is. CLAUDE.md §11.', instead: 'View Talents, Equipment, Inventory',
    hit: { en: (s) => isLabel(s) && /\b(?:he|she|his|her|hers|him|they|their|theirs|them)\b/i.test(s) },
    bad: [['en', 'Open her Road'], ['en', 'What she wears'], ['en', 'Her board'], ['en', 'Call him out once']],
    good: [['en', 'View Talents'], ['en', 'Heals allies near the tank.']] },
  { id: 'your-heading', why: 'A heading never addresses the player ("Your route", "Your party"). CLAUDE.md §11, STYLE-GUIDE §2.', instead: 'Route, Party, Skills',
    hit: { en: (s) => isLabel(s) && /^your\s+\S+(?:\s+\S+)?$/i.test(s.trim()) },
    bad: [['en', 'Your route'], ['en', 'Your friend link'], ['en', 'Your heroes']],
    good: [['en', 'Route'], ['en', 'Your party is at {ground}']] },
  { id: 'we-voice', why: 'The game never speaks as "we" (Tyler 2026-12-21). A character in the world may.', instead: 'Under maintenance. Back at {time}.',
    hit: { en: has(['we', "we're", "we've", "we'll", "we'd", 'our', 'ours', 'ourselves']) },
    bad: [['en', "We're sorry, something went wrong."], ['en', 'Our servers are busy.']],
    good: [['en', 'Under maintenance. Back at {time}.']] },
  /* CARDS, TOOLTIPS AND LABELS NEVER NARRATE AT THE PLAYER (Tyler 2026-12-21, on the Talents guide's "1 of 3: These are your weapon's skills.
     The recommended picks are already chosen, and each one says the Level you get it."). A guide, lesson or coach card, a tooltip and a label:
     every one of them in English, and the cards and tooltips in Portuguese and Polish too. An error or a warning that truly needs the player
     in it is named in ALLOW, with why. */
  { id: 'second-person', why: 'A guide or coach card, a tooltip or a label never narrates at the player ("your", "you\'re", "you\'ll"). CLAUDE.md §11: onboarding is terse and professional.',
    instead: 'Weapon Skills. Recommended picks are preselected. Each shows its unlock Level.',
    hit: { en: (s, card) => (card || isLabel(s)) && YOU.en.test(s), 'pt-BR': (s, card) => card && YOU['pt-BR'].test(s), 'pl-PL': (s, card) => card && YOU['pl-PL'].test(s) },
    bad: [['en', 'These are your weapon\'s skills. The recommended picks are already chosen, and each one says the Level you get it.', 'talents.guide_auto_1'],
      ['en', 'Press Save route when you\'re happy with it.', 'talents.guide_route_3'], ['en', 'Brew your own drinks to save gold.', 'hunt-tutorial.js HUNT_TUTORIAL.33.text'],
      ['en', 'Hunt here until Level {level}, then recruit your party.', 'coach.brook'], ['en', 'Your hero fights by itself.', 'the-path.js THE_PATH.1.line'],
      ['en', 'You\'ll get 1 point each Level.', 'glossary.tip_roads'], ['en', 'Open your inventory'], ['en', 'Needs you'],
      ['pt-BR', 'Estas são as habilidades da sua arma.', 'talents.guide_auto_1'], ['pl-PL', 'To umiejętności twojej broni.', 'talents.guide_auto_1']],
    good: [['en', 'Weapon Skills. Recommended picks are preselected. Each shows its unlock Level.'], ['en', 'Open Inventory'],
      ['en', 'Rats took over my mill, so now I pay people to hunt. Take a task, do it, and come back for your pay.']] },
];
/* second person, in each language's own words */
const YOU = Object.freeze({ en: any(['you', 'your', 'yours', 'yourself', "you're", 'you’re', "you'll", 'you’ll', "you've", 'you’ve', "you'd"]),
  'pt-BR': any(['você', 'vocês', 'seu', 'sua', 'seus', 'suas', 'contigo']), 'pl-PL': any(['ty', 'twój', 'twoja', 'twoje', 'twoi', 'twojego', 'twojej', 'twoim', 'twoją', 'twoich', 'cię', 'ciebie', 'tobie', 'tobą']) });
/* a guide, lesson or coach card, or a tooltip, by where it sits: the coach's table, the Talents guide, the hunt tutorial's and the Path's
   rows and every tip_ row. A Portuguese or Polish data sentence carries its English as its id, so it is a card when its
   English is one (cardsOf). */
const CARD = /^(?:coach\.|talents\.guide_|hunt-tutorial\.js |the-path\.js |[\w-]+\.tip_)/;
const cardsOf = (/** @type {{ lang: string, id: string, text: string }[]} */ words) => new Set(words.filter((w) => w.lang === 'en' && CARD.test(w.id)).map((w) => '"' + w.text.slice(0, 70) + '"'));
/* a label, heading or button: no full stop, no clause after one, at most seven words */
function isLabel(s) { const t = s.trim(); return !/[.!?:]['"”)]?$/.test(t) && !/[.!?] /.test(t) && t.split(/\s+/).length <= 7; }
function each(f) { return Object.fromEntries(ALL.map((l) => [l, f])); }
function has(words) { const re = any(words); return (/** @type {string} */ s) => re.test(s); }

/* A line a rule hits that is right as it stands: "<lang> <id>": [rule, why]. A row that hits nothing any more is red. */
export const ALLOW = Object.freeze(/** @type {Record<string, [string, string]>} */ ({
  'en factions.said_venn_join': ['we-voice', 'Venn speaks for the company: a character in the world, the narrative voice (CLAUDE.md §11)'],
  'en factions.said_holly_swap': ['we-voice', 'Holly speaks for her vigil: a character in the world'],
  'en factions.said_venn_swap': ['we-voice', 'Venn speaks for the company: a character in the world'],
  /* second-person: a line that names the player because it must, each by name (Tyler 2026-12-21: errors and warnings keep the sentence they need) */
  'en clan.invite_alert': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en clan.removed_alert': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en shop.offer_alert': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en shop.offer_alert_many.one': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en shop.offer_alert_many.other': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en bar.target_party_shield': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en bar.target_status_ring_chill': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en bar.effect_heal_hp': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en bar.effect_alone': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en danger.js TRAITS.behind_the_bar.tip': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en talents.js NODE_INDEX.spring_tide.w1.tip': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en talents.js NODE_INDEX.protective_ward.w2.tip': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en talents.js NODE_INDEX.turning_cut.x2.options.0.tip': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en talents.js NODE_INDEX.rend.x2.options.2.tip': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en talents.js NODE_INDEX.rend.w4.tip': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en shop.piece_yours': ['second-person', 'an ownership marker beside the player\'s own entry'],
  'en market.yours': ['second-person', 'an ownership marker beside the player\'s own entry'],
  'en town.you': ['second-person', 'an ownership marker beside the player\'s own entry'],
  'en sinks.reroll_current': ['second-person', 'an ownership marker beside the player\'s own entry'],
  'en shell.party_of': ['second-person', 'a clause the code joins into the sentence before it, not a label'],
  'en shell.not_in_a_party': ['second-person', 'a clause the code joins into the sentence before it, not a label'],
  'en refusal-words.js REFUSAL_VERB_WORDS.party_invite.hunt_open': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_VERB_WORDS.party_join.hunt_open': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_VERB_WORDS.trade_job.bad_recipe': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_VERB_WORDS.clan.already_member': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_VERB_WORDS.clan.cannot_invite_self': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_VERB_WORDS.friend_link.own_link': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_VERB_WORDS.friend_link.used': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.not_friend': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.own_report': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.recruits_taken': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.bad_slots': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.not_own_party': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
}));

/* OWED: lines CLAUDE.md §11's rules (question-heading, pronoun-label, your-heading) found on 2026-12-21, each to be re-worded by the UI
   overhaul lane that owns its surface (docs/design/ui-overhaul/OWNER-BRIEFS.md). It only shrinks: a row whose line no longer hits is red,
   and a new line is never added here. "<lang> <id>": rule. */
export const OWED = Object.freeze(/** @type {Record<string, string>} */ ({
  "en bar.tip_target_line": "question-heading",
  "en bar.runes_when": "question-heading",
  "en bar.setup_when": "question-heading",
  "en hud-widgets.js HUD_WIDGETS.2.about": "question-heading",
  "en talents.js NODE_INDEX.hearth.tip": "question-heading",

}));

/** The English text of every OWED line, so a window that draws one is not red for it either (tests/window-rules.mjs). */
export async function owedTexts(root = ROOT) {
  return new Set((await playerWords(root)).filter((w) => OWED[w.lang + ' ' + w.id]).map((w) => w.text.trim()));
}

/** Every hit in `words`, and every ALLOW row that excuses nothing. Pure. */
export function judge(words, allow = ALLOW, owed = allow === ALLOW ? OWED : {}) {
  const out = [], used = new Set(), paid = new Set(), cards = cardsOf(words);
  for (const w of words) for (const r of RULES) {
    const f = r.hit[w.lang];
    if (!f || !f(w.text, CARD.test(w.id) || cards.has(w.id))) continue;
    const key = w.lang + ' ' + w.id;
    if (allow[key] && allow[key][0] === r.id) { used.add(key); continue; }
    if (owed[key] === r.id) { paid.add(key); continue; }
    out.push({ ...w, rule: r.id });
  }
  for (const key of Object.keys(owed)) if (!paid.has(key)) out.push({ lang: '', id: key, text: 'OWED names a line that is fixed or gone: drop the row', rule: 'stale-allow' });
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
    for (const [lang, text, at = 'planted.line'] of r.bad) say(judge([...words.slice(0, 50), { lang, id: at, text }], {}).some((h) => h.rule === r.id && h.id === at), `${r.id} catches ${lang} ${JSON.stringify(text)}`);
    for (const [lang, text] of r.good) say(!judge([{ lang, id: 'x', text }], {}).some((h) => h.rule === r.id), `${r.id} passes ${lang} ${JSON.stringify(text)}`);
  }
  /* CLAUDE.md §11's own examples: the operational voice (labels, rows, a system message) and the narrative voice (a character's line) */
  for (const text of ['Entry Requirements', 'Level Range', '5–15', 'Party Eligibility', '✓ 4 / 4', 'Death Penalty', 'Blessings', 'Experience Loss', '3%*',
    '* of the experience required for the level', 'View Talents', 'Return to Town', 'Buy / Sell', 'Sold 22 Grayjaw Whisker. +803 gp.', 'Listing created. Fee 9 gp.',
    'Rats took over my mill, so now I pay people to hunt.']) say(!judge([{ lang: 'en', id: 'x', text }], {}).length, 'a line CLAUDE.md §11 holds up passes every rule: ' + text);
  /* a translated data sentence is a card when its English is one: the Path's line in Portuguese with "seu" is red, the same words elsewhere are not */
  const PATH_EN = { lang: 'en', id: 'the-path.js THE_PATH.1.line', text: 'Combat is automatic.' }, PT = (id) => ({ lang: 'pt-BR', id, text: 'Seu herói luta sozinho.' });
  say(judge([PATH_EN, PT('"Combat is automatic."')], {}).some((h) => h.rule === 'second-person' && h.lang === 'pt-BR') && !judge([PATH_EN, PT('"Some other line."')], {}).length,
    'second-person reads a translated Path line as a card, and only that one');
  say(judge([], { 'en gone.row': ['stiff', 'x'] }).length === 1, 'an ALLOW row that excuses nothing is red');
  say(judge([], {}, { 'en gone.row': 'question-heading' }).length === 1, 'an OWED row whose line is fixed or gone is red');
  say(judge([{ lang: 'en', id: 'x.y', text: 'Who can go' }], {}, { 'en x.y': 'question-heading' }).length === 0 && judge([{ lang: 'en', id: 'x.z', text: 'Who can go' }], {}, { 'en x.y': 'question-heading' }).some((h) => h.id === 'x.z'), 'OWED excuses only its own line: a new one is red');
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
