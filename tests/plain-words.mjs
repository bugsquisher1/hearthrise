#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/plain-words.mjs — NO LINE IN THE GAME READS LIKE A MACHINE WROTE IT (Tyler 2026-12-20: "the game is riddled with AI bullshit ... if you're just
// going to keep making the same mistakes").
//
//   node tests/plain-words.mjs             the gate: every player line, English, Portuguese and Polish
//   node tests/plain-words.mjs --rules     each rule, why, and how to write it instead
//   node tests/plain-words.mjs --shrink    drop the owed lines (plain-words.owed.json) that are reworded or gone; it never adds one
//   node tests/plain-words.mjs --selftest  each rule catches its bad lines, passes its good ones, and goes red on a planted line
//
// Audits found these shapes again and again because nothing stopped them coming back. Each is here because Tyler, a player or a reader flagged it.
// WHAT IT IS NOT: a judge of voice, length or punctuation. Tyler, 2026-11-16, after word-count and punctuation rules squeezed every line into broken
// English: "a check has no business looking at punctuation". So a rule may only ban a shape whose fix is the standard term, a labeled value or a
// plainer sentence, never one a writer can pass by cutting words out. The words themselves are HEARTHRISE-LANGUAGE-GUIDE.md (Tyler, 2026-12-22);
// APPROVED below holds the guide's terms that a rule would otherwise refuse. Whether a line sounds like a person is tests/read-receipts.mjs: a fresh reader passes every new line.
// ADDING A RULE: a shape a reader flagged twice becomes a row in RULES with a real bad line and the good one that replaced it.
// Exit: 0 green · 1 a line hit · 2 harness error.
// ci-step: client-guards | Plain words - no line reads like a machine wrote it, in three languages
// ci-run: node tests/plain-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/plain-words.mjs --selftest
// mutant-anchors: none — every mutant is a line planted in an in-memory copy of the words
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { playerWords } from './_player-words.mjs';

const ROOT = normalize(join(fileURLToPath(new URL('.', import.meta.url)), '..'));
const any = (words) => new RegExp('(?<![\\p{L}\\p{N}_])(?:' + words.join('|') + ')(?![\\p{L}\\p{N}_])', 'iu');
const ALL = /** @type {const} */ (['en', 'pt-BR', 'pl-PL']);
/* a value that moves: {from} → {to}, 3 → 4, or the arrow alone between two drawn values */
const CHANGE = /^[^→]*(?:\{\w+\}|[\d.,]+)%? → (?:\{\w+\}|[\d.,]+)[^→]*$|^\s*→\s*$/;

/** @type {{ id: string, why: string, instead: string, hit: Partial<Record<string, (s: string, card: boolean, id: string) => boolean>>, bad: ([string, string] | [string, string, string])[], good: ([string, string] | [string, string, string])[], screen?: false }[]} */
export const RULES = [
  /* HEARTHRISE-LANGUAGE-GUIDE.md §2 rule 10 and §4 (Tyler's language brief, 2026-12-22) */
  { id: 'i-voice', why: 'The interface never speaks as "I". A named character may, in its own say_ or said_ line.', instead: 'Connection lost. Retrying…',
    hit: { en: (s, card, id) => !SPOKEN.test(id) && /(?<![\p{L}\p{N}_'’]|\bRank )I(?:['’](?:m|ll|ve|d))?(?= \p{Ll})/u.test(s) && !/\bI and I/.test(s) },
    bad: [['en', "I couldn't connect. Press it again."], ['en', "I'm trying again…"], ['en', 'The game is down. I’m working on it.']],
    good: [['en', 'Connection lost. Retrying…'], ['en', 'I and II'], ['en', 'Early Start I'], ['en', 'Rank I drops on every hunting ground with Traits.'], ['en', 'Rats took over my mill, so now I pay people to hunt.', 'tally.say_first']] },
  { id: 'spaced-unit', why: 'A time is written 2h 35m, 45m, 10s, one way on every screen. It is a number format, not punctuation.', instead: '2h 35m', screen: false,
    hit: { en: (s) => /(?:\d|\}) (?:h|m|s|min|mins|sec|secs|hr|hrs)(?![\p{L}\p{N}_])/u.test(s) },
    bad: [['en', 'Lasts {hours} h'], ['en', 'Duration 2 h 35 m'], ['en', 'Paid (Last 24 h)'], ['en', '{d} min ago']],
    good: [['en', 'Lasts {hours}h'], ['en', 'Duration 2h 35m'], ['en', '{d}m ago'], ['en', 'Hunt 10 minutes to set a record.']] },
  { id: 'clock-ahead', why: 'Anything still to come is a length, never a clock time (Tyler 2026-12-22, HEARTHRISE-LANGUAGE-GUIDE.md §14).', instead: 'Resets in 4h 12m',
    hit: { en: (s) => /\b(?:resets?|refreshes|renews) at\b|\bmidnight\b/i.test(s), 'pt-BR': (s) => /\b(?:reinicia|renova) às\b|meia-noite/i.test(s), 'pl-PL': (s) => /odnowienie o \S*\d|(?<!\p{L})o północy|(?<!\p{L})o \{time\}, reset/iu.test(s) },
    bad: [['en', 'Resets at {time}'], ['en', 'New tasks at midnight.'], ['pt-BR', 'Reinicia às {time}'], ['pl-PL', 'Nowe zlecenia o północy.']],
    good: [['en', 'Resets in {left}'], ['en', 'Last sold at 6:12 PM'], ['pt-BR', 'Reinicia em {left}'], ['pl-PL', 'Odnowienie za {left}']] },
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
  { id: 'comma-telegram', why: 'A telegram with commas is still a telegram.', instead: 'Not charged. Try again in 10s.',
    hit: { en: (s) => /, not charged\b|, retry(?: in)?\b|, resets at\b/i.test(s), 'pt-BR': (s) => /, não cobrad|, sem cobrança/i.test(s), 'pl-PL': (s) => /, nie pobrano/i.test(s) },
    bad: [['en', 'Round in progress, not charged, retry in 10 s'], ['en', 'Daily limit: 5, resets at midnight UTC']], good: [['en', 'Not charged. Try again in 10s.']] },
  { id: 'machinery', why: 'A player plays a game, not a server.', instead: 'Connection lost. Try again. ("Servers Online" is a status on the sign-in screen.)',
    hit: { en: has(['servers?', 'backend', 'instance', 'envelope', 'payload', 'projection', 'time(?:d )?out', 'null', 'undefined', 'NaN', 'numbers for', 'reads as', 'stale']), 'pt-BR': has(['servidor(?:es)?', 'instância', 'undefined']), 'pl-PL': has(['serwer\\p{L}*', 'instancj\\p{L}*', 'undefined']) },
    bad: [['en', 'No answer from the server, press again'], ['en', 'Numbers for the Plain Fire Rune at Melee 1.'], ['pt-BR', 'Sem resposta do servidor'], ['pl-PL', 'Brak odpowiedzi serwera']], good: [['en', 'Connection lost. Try again.'], ['en', 'Half now, the rest over 10s']] },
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
    hit: { en: (s, card, id) => !isClause(id, s) && isLabel(s) && /^(?:who|whose|what|what's|how|where|when|why|which|if you)\b/i.test(s.trim()) },
    bad: [['en', 'Who can go'], ['en', 'What she carries'], ['en', 'How close it came'], ['en', 'What happens next'], ['en', "What's new in {version}"]],
    good: [['en', 'Entry Requirements'], ['en', 'What is a Blessing?'], ['en', 'Whetstone']] },
  { id: 'pronoun-label', why: 'No he, she, his, her, they or their in a label, heading or button: the window already says whose it is. CLAUDE.md §11.', instead: 'View Talents, Equipment, Inventory',
    hit: { en: (s) => isLabel(s) && /\b(?:he|she|his|her|hers|him|they|their|theirs|them)\b/i.test(s) },
    bad: [['en', 'Open her Road'], ['en', 'What she wears'], ['en', 'Her board'], ['en', 'Call him out once']],
    good: [['en', 'View Talents'], ['en', 'Heals allies near the tank.']] },
  { id: 'your-heading', why: 'A heading never addresses the player ("Your route", "Your party"). CLAUDE.md §11, HEARTHRISE-LANGUAGE-GUIDE.md §2.', instead: 'Route, Party, Skills',
    hit: { en: (s, card, id) => !isClause(id, s) && isLabel(s) && /^your\s+\S+(?:\s+\S+)?$/i.test(s.trim()) },
    bad: [['en', 'Your route'], ['en', 'Your friend link'], ['en', 'Your heroes']],
    good: [['en', 'Route'], ['en', 'Your party is at {ground}']] },
  { id: 'we-voice', why: 'The game never speaks as "we" (Tyler 2026-12-21). A character in the world may.', instead: 'Under maintenance. Back at {time}.',
    hit: { en: has(['we', "we're", "we've", "we'll", "we'd", 'our', 'ours', 'ourselves']),
      /* the verb alone says "we" in both (six Polish lines did until 2026-12-23: "Wracamy za kilka minut"); the words let through are nouns */
      'pt-BR': (s, card, id) => !SPOKEN.test(id) && any(['noss[oa]s?', 'conosco', '(?!ramos|extremos|supremos)\\p{L}+[ae]mos']).test(s),
      'pl-PL': (s, card, id) => !SPOKEN.test(id) && any(['my', 'nas', 'nami?', 'nasz(?:[aeią]|ego|ej|emu|ych|ymi?)?', '(?!bramy|ramy|plamy|jamy|problemy|systemy|kremy)\\p{L}{2,}(?:[aei]my|śmy)']).test(s) },
    bad: [['en', "We're sorry, something went wrong."], ['en', 'Our servers are busy.'], ['pt-BR', 'Voltamos em alguns minutos.'], ['pt-BR', 'Nosso jogo está em manutenção.'],
      ['pl-PL', 'Wracamy za kilka minut'], ['pl-PL', 'Pasek akcji sprawdzimy, gdy wybierzesz polowanie.'], ['pl-PL', 'Wysłaliśmy link.'], ['pl-PL', 'Nasza gra ma przerwę.']],
    good: [['en', 'Under maintenance. Back at {time}.'], ['pt-BR', 'Cura {pct}% dos seus PV máximos'], ['pt-BR', 'Próximos Marcos'], ['pl-PL', 'Naszyjnik Łowcy'], ['pl-PL', 'Kusza z Cmentarnej Bramy'],
      ['pl-PL', 'Najpierw pokaż, ile jesteś wart, na naszym łowisku. Potem pogadamy.', 'factions.said_venn_swap']] },
  /* CARDS, TOOLTIPS AND LABELS NEVER NARRATE AT THE PLAYER (Tyler 2026-12-21, on the Talents guide's "1 of 3: These are your weapon's skills.
     The recommended picks are already chosen, and each one says the Level you get it."). A guide, lesson or coach card, a tooltip and a label:
     every one of them in English, and the cards and tooltips in Portuguese and Polish too. An error or a warning that truly needs the player
     in it is named in ALLOW, with why. */
  { id: 'second-person', why: 'A guide or coach card, a tooltip or a label never narrates at the player ("your", "you\'re", "you\'ll"). Quest cards and the tutorial\'s own cards speak to the player (Tyler 2026-12-30).',
    instead: 'Weapon Skills. Recommended picks are preselected. Each shows its unlock Level.',
    hit: { en: (s, card, id) => !isClause(id, s) && (card || isLabel(s)) && YOU.en.test(s), 'pt-BR': (s, card) => card && YOU['pt-BR'].test(s), 'pl-PL': (s, card) => card && YOU['pl-PL'].test(s) },
    bad: [['en', 'These are your weapon\'s skills. The recommended picks are already chosen, and each one says the Level you get it.', 'talents.guide_auto_1'],
      ['en', 'Press Save route when you\'re happy with it.', 'talents.guide_route_3'], ['en', 'Your hero fights by itself.', 'the-path.js THE_PATH.1.line'],
      ['en', 'You\'ll get 1 point each Level.', 'glossary.tip_roads'], ['en', 'your target', 'condition-metrics.js METRICS.15.tip'], ['en', 'your target', 'bar.target'], ['en', 'your gear', 'a word table (loc)'], ['en', 'Open your inventory'], ['en', 'Needs you'],
      ['pt-BR', 'Estas são as habilidades da sua arma.', 'talents.guide_auto_1'], ['pl-PL', 'To umiejętności twojej broni.', 'talents.guide_auto_1']],
    good: [['en', 'your target is Marked', 'condition-metrics.js METRICS.15.say'], ['en', 'Brew your own drinks to save gold.', 'hunt-tutorial.js HUNT_TUTORIAL.33.text'], ['en', 'Your heroes fight on their own.', 'coach.start_cellar'], ['en', 'yourself', 'a word table (loc)'], ['en', 'Weapon Skills. Recommended picks are preselected. Each shows its unlock Level.'], ['en', 'Open Inventory'],
      ['en', 'Rats took over my mill, so now I pay people to hunt. Take a task, do it, and come back for your pay.']] },
  /* play-through fin2 7 (2026-12-22): a step said "Press Talents" beside the button View Talents, and "Press the Mill Cellar" as though a place were a control */
  { id: 'press-a-place', why: 'A step names a control as it is drawn. A hunting ground is selected, not pressed, and Talents is opened by View Talents.',
    instead: 'Select {ground}, then Enter. View Talents and spend Talent Points.',
    hit: { en: (s) => /\bPress (?:the )?(?:\{ground\}|Talents\b|\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+,)/u.test(s), 'pt-BR': (s) => /\b(?:Pressione|Clique em) (?:o |a )?(?:\{ground\}|Talentos\b|Porão)/u.test(s),
      'pl-PL': (s) => /\bKliknij (?:łowisko |Piwnicę |Talenty\b)/u.test(s) },
    bad: [['en', 'Press the Mill Cellar, then Enter.'], ['en', 'Press the {ground}, then Enter.'], ['en', 'Press Talents and spend Talent Points.'],
      ['pt-BR', 'Pressione {ground}, depois Entrar.'], ['pt-BR', 'Clique em Talentos e gaste os Pontos de Talento.'], ['pl-PL', 'Kliknij łowisko {ground}, potem Wejdź.'], ['pl-PL', 'Kliknij Talenty i wydaj Punkty Talentów.']],
    good: [['en', 'Select {ground}, then Enter.'], ['en', 'View Talents and spend Talent Points.'], ['en', 'Press the Take button beside {label}.'], ['en', 'Press Take on a task.']] },
  /* owner, 2026-12-23: the ring's row said "Surge   6.7% of your spells, abilities and heals land half again as hard". The line was signed by a reader on
     2026-12-20, before labels and values were the rule, and no guard knew it stood where a number belongs. */
  { id: 'hair-range', why: 'A range whose ends are 0.1% apart tells a player nothing. Show one number, rounded to one decimal (owner, 2026-12-23).',
    instead: '1.6%. Keep a range only where the gap matters: 0.8–1.6%.',
    hit: each(hairRange),
    bad: [['en', '1.5–1.6%'], ['en', 'Healing on Hit 1.5% to 1.6%'], ['pt-BR', '1,5% a 1,6%'], ['pl-PL', '1,5–1,6%']],
    good: [['en', '0.8–1.6%'], ['en', '80–100%'], ['en', '5–15'], ['en', '1–2 gp'], ['en', '1.6%'], ['pl-PL', '0,8–1,6%']] },
  { id: 'value-sentence', why: 'A number that runs on into a clause is a sentence in a value\'s place. A stat is a label and its value, one fact a row (CLAUDE.md §11).',
    instead: 'Chance per Ability   6.7%, then Damage, Healing and Shields   +50%.',
    hit: { en: (s) => !ENDS.test(s) && SHARE.test(s) && CLAUSE_WORD.en.test(s),
      'pt-BR': (s) => !ENDS.test(s) && SHARE.test(s) && CLAUSE_WORD['pt-BR'].test(s),
      'pl-PL': (s) => !ENDS.test(s) && SHARE.test(s) && CLAUSE_WORD['pl-PL'].test(s) },
    bad: [['en', '{pct} of your spells, abilities and heals land half again as hard'], ['en', '6.7% of your spells, abilities and heals land half again as hard'], ['en', '{pct} more chance that a basic blow lands critical'], ['en', '{pct} of the blows at you are turned aside'],
      ['en', '{pct} of your max mana back on each kill'], ['pt-BR', '{pct} dos seus feitiços, habilidades e curas acertam com metade a mais de força'], ['pt-BR', '{pct} a mais de chance de um golpe básico que acerte ser crítico'],
      ['pl-PL', '{pct} twoich zaklęć, zdolności i leczenia działa o połowę mocniej'], ['pl-PL', '{pct} większa szansa, że zwykły cios trafi krytycznie']],
    good: [['en', '{pct} of Max Mana'], ['en', '{lossPct}% of total XP'], ['en', '6.7%'], ['en', '+{pct}% Damage'], ['en', '{count} more Talent Points'], ['pt-BR', '{pct} da Mana Máxima'], ['pl-PL', '{pct} maks. many']] },
];
/* opens on a share: "{pct} of ...", "6.7% of ...". A signed one is an effect's own form under its name ("+4% damage while below 70% health", a Trait's) */
const SHARE = /^(?:\{\w*pct\}%?|\d[\d.,]*%) \p{L}/iu;
/* the end of a whole sentence */
const ENDS = /[.!?:…]['"”)]?$/;
/* a word only a clause has: who it speaks to, what joins it, or its verb */
const CLAUSE_WORD = Object.freeze({ en: any(['you', 'your', 'it', 'they', 'them', 'that', 'which', 'when', 'while', 'is', 'are', 'was', 'were', 'lands?', '(?<!Max(?:imum)? )hits?(?! taken)', '(?<!mana )costs?', 'deals?', 'heals?', 'gives?', 'adds?', 'takes?', 'comes?', 'goes?', 'keeps?', 'absorbs?', 'misse?s?']),
  'pt-BR': any(['você', 'seu', 'sua', 'seus', 'suas', 'que', 'quando', 'enquanto', 'é', 'são', 'acertam?', 'custam?', 'causam?', 'dão', 'dá']),
  'pl-PL': any(['twój', 'twoja', 'twoje', 'twoich', 'twojego', 'twojej', 'twoim', 'ciebie', 'że', 'któr\\p{L}+', 'gdy', 'jest', 'są', 'działa(?:ją)?', 'trafia(?:ją)?', 'kosztuj[eą]', 'zadaj[eą]', 'zostaje', 'wraca']) });

/**
 * A ROW AS DRAWN, label and value: does a clause stand where the value belongs? tests/window-rules.mjs asks it of every row of every window, and
 * tests/perk-rows.mjs of every item's card. English, five words or more: "Blessed", "Every Hero in the Party" and "2% of Max Mana" are values. Pure.
 */
export function valueSentence(value) {
  const s = String(value).trim();
  return s.split(/\s+/).length > 4 && s.split(/,|;| · /).some((part) => part.trim().split(/\s+/).length > 3 && CLAUSE_WORD.en.test(part));
}

/* a named character's own line, by its key */
const SPOKEN = /\.sa(?:y|id)_/;
/* a piece of the Action Bar's one sentence, never drawn alone: "When your target is Marked, cast it on yourself." The tooltip of the same test (.tip) stands
   alone and is judged. hunting.when_word is the word Configure action's first condition line starts with ("Cast Mend when your HP is
   below 50%"). The two bare words are the Ally picker's own, which the code joins into that sentence. */
const CLAUSE = /^(?:condition-metrics\.js METRICS\.\d+\.(?:say|subject\.)|bar\.cond_who_|hunting\.when_word$)/;
function isClause(id, s) { return CLAUSE.test(id) || (id === 'a word table (loc)' && /^(?:you|yourself)$/.test(s)); }
/* second person, in each language's own words */
const YOU = Object.freeze({ en: any(['you', 'your', 'yours', 'yourself', "you're", 'you’re', "you'll", 'you’ll', "you've", 'you’ve', "you'd"]),
  'pt-BR': any(['você', 'vocês', 'seu', 'sua', 'seus', 'suas', 'contigo']), 'pl-PL': any(['ty', 'twój', 'twoja', 'twoje', 'twoi', 'twojego', 'twojej', 'twoim', 'twoją', 'twoich', 'cię', 'ciebie', 'tobie', 'tobą']) });
/* a guide card or a tooltip, by where it sits: the Talents guide, the Path's rows and every tip_ row. The coach's table and the hunt tutorial's rows are not
   among them: quest cards and the tutorial address the player directly (Tyler 2026-12-30: "The personal voice, use of 'your heroes' and 'your party' ... are all improvements"). A Portuguese or Polish data sentence carries its English as its id, so it is a card when its
   English is one (cardsOf). */
const CARD = /^(?:talents\.guide_|the-path\.js |[\w-]+\.tip_)/;
const cardsOf = (/** @type {{ lang: string, id: string, text: string }[]} */ words) => new Set(words.filter((w) => w.lang === 'en' && CARD.test(w.id)).map((w) => '"' + w.text.slice(0, 70) + '"'));
/* a label, heading or button: no full stop, no clause after one, at most seven words */
function isLabel(s) { const t = s.trim(); return !/[.!?:]['"”)]?$/.test(t) && !/[.!?] /.test(t) && t.split(/\s+/).length <= 7; }
/* two percentages with a decimal, no more than 0.1 apart, joined as a range; a percent sign may stand after the second alone */
const RANGE = /(\d+(?:[.,]\d+)?) ?%? ?(?:[–-]|to|até|a|do) ?(\d+(?:[.,]\d+)?) ?%/gu;
function hairRange(s) {
  const n = (x) => Number(x.replace(',', '.'));
  return [...s.matchAll(RANGE)].some(([, lo, hi]) => /[.,]/.test(lo + hi) && Math.abs(n(hi) - n(lo)) < 0.1001);
}
function each(f) { return Object.fromEntries(ALL.map((l) => [l, f])); }
function has(words) { const re = any(words); return (/** @type {string} */ s) => re.test(s); }

/* THE GUIDE'S OWN TERMS that a rule would refuse, exactly as they are capitalized: approved by Tyler on 2026-12-22 (the brief, and the card
   "Update the project's older writing rules and word tests to this guide?"). A term is read out of the line before the rules see it, so the
   rest of the line is still judged and "Gold reserve reached" is still red. A term no rule refuses is red here: the row does nothing. */
export const APPROVED = Object.freeze(/** @type {[string, string, string?][]} */ ([   // [the term, the rule it is read out of, its language when not English]
  ['Gold Reserve', 'jargon'],
  ['When Stamina or Supplies Run Out', 'question-heading'], ['When Supplies Run Out', 'question-heading'], ['When Stamina Runs Out', 'question-heading'],
  ['Consumed upon death', 'stiff'], ['consumed upon death', 'stiff'],
  ['Servers Online', 'machinery'], ['Servers Offline', 'machinery'], ['Servers Open', 'machinery'], ['Servers are not open yet', 'machinery'],
  /* the owner's ask of 2026-12-24 is about the server itself: "if we plan on taking the server down at X Time it should be broadcasted" (2071-gm-notices.sql) */
  ['Server Shutdown', 'machinery'], ['Server shutdown', 'machinery'], ['Server Online', 'machinery'], ['The server is back online', 'machinery'], ['taking the server down', 'machinery'],
  ['Your Heroes', 'your-heading'], ['Your Listings', 'your-heading'],
  ['Above Your Level', 'second-person'],   // the owner's own heading on the Hunts window and in the Depth Guide
  ['Why did we die?', 'we-voice'], ['Dlaczego zginęliśmy?', 'we-voice', 'pl-PL'],   // the owner's own name for the button on the Hunt Report (Tyler, 2026-12-24)
  ['Bleed Them Dry', 'pronoun-label'],   // an Ultimate Ability's proper name, the owner's 9 of 10 (Tyler, 2026-12-26 17:29Z): the enemies, not a hero
  ['Your Orders', 'your-heading'], ['Your First Rare', 'your-heading'],   // First Steps Complete: the orders the player gave and the Rare that waits, the two headings of the design the owner sent to build (Tyler, 2026-12-30 21:27Z)
  ['Your Party Awaits', 'your-heading'],   // the first Hunt Report's heading in the prototype the owner approved for the game (Tyler, 2026-12-22 16:21Z)
]));
const APPROVED_RE = new RegExp('(?<![\\p{L}\\p{N}_])(?:' + APPROVED.map(([a]) => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}_])', 'gu');
const plain = (/** @type {string} */ s) => s.replace(APPROVED_RE, '');

/* A planned shutdown's words in the other languages (their English is in APPROVED). */
const SHUTDOWN = Object.fromEntries(['pt-BR', 'pl-PL'].flatMap((l) => ['gmtools.an_shutdown', 'gmtools.an_back', 'gmtools.an_back_ask', 'gmtools.an_backed', 'notices.shutdown', 'notices.online', '"Server shutdown in {left}."', '"Server shutdown moved. It starts in {left}."', '"Server shutdown canceled."', '"The server is back online."', '"Server shutdown announced."', '"Server shutdown moved."']
  .map((id) => [l + ' ' + id, /** @type {[string, string]} */ (['machinery', 'the server itself is the subject: the owner asked that a planned shutdown be announced (Tyler, 2026-12-24)'])])));
/* A line a rule hits that is right as it stands: "<lang> <id>": [rule, why]. A row that hits nothing any more is red. */
/* "Gold Reserve" is the owner's own term (HEARTHRISE-LANGUAGE-GUIDE.md, 2026-12-22: Gold Reserve, not Gold to Keep; "An approved term a guard refuses is
   added there with its proof, never reworded into a sentence"). The guard that carries the guide reads the term out of every line (its APPROVED),
   so once that one is merged these four rows go: it is red on a row that excuses nothing. */
export const ALLOW = Object.freeze(/** @type {Record<string, [string, string]>} */ ({
  'en details.works_hits': ['value-sentence', 'hits and heals are nouns here: a share of a count, as the picture of the Rare card the owner approved says it, "41% of hits" (Tyler, 2026-12-28 19:44Z)'],
  'en details.works_heals': ['value-sentence', 'hits and heals are nouns here: a share of a count, as the picture of the Rare card the owner approved says it, "41% of hits" (Tyler, 2026-12-28 19:44Z)'],
  'en entry.board_tip': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'en entry.servers': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pt-BR entry.online': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pt-BR entry.offline': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pt-BR entry.board_tip': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pt-BR entry.servers': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pl-PL entry.online': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pl-PL entry.offline': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pl-PL entry.board_tip': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  'pl-PL entry.servers': ['machinery', 'the servers\' state on the sign-in screen and its notice board, the one place it is the subject (owner-approved prototype, 2026-12-22)'],
  ...SHUTDOWN,
  'en factions.said_venn_join': ['we-voice', 'Venn speaks for the company: a character in the world, the narrative voice (CLAUDE.md §11)'],
  'en factions.said_hearth_hand_swap': ['we-voice', 'Ellie speaks for her vigil: a character in the world'],
  'en factions.said_venn_swap': ['we-voice', 'Venn speaks for the company: a character in the world'],
  'en panes.i_clicked_leave_hunt_and_the_screen': ['i-voice', 'the example in the bug report box: the player is the one speaking'],
  /* second-person: a line that names the player because it must, each by name (Tyler 2026-12-21: errors and warnings keep the sentence they need) */
  'en depth.tip_preview': ['second-person', 'the owner\'s own heading or line for the Depth Guide and the Hunts window, word for word (Tyler 2026-12-22)'],
  'en depth.tip_preview_one': ['second-person', 'the owner\'s own heading or line for the Depth Guide and the Hunts window, word for word (Tyler 2026-12-22)'],
  'en depth.weakest': ['second-person', 'the owner\'s own heading or line for the Depth Guide and the Hunts window, word for word (Tyler 2026-12-22)'],
  'en depth.wisely': ['second-person', 'the owner\'s own heading or line for the Depth Guide and the Hunts window, word for word (Tyler 2026-12-22)'],
  'en depth.ideal': ['second-person', 'the owner\'s own heading or line for the Depth Guide and the Hunts window, word for word (Tyler 2026-12-22)'],
  'en crew.you': ['second-person', 'the language guide\'s rule 11: "your" and "You" stay in a label that tells this account\'s things from another player\'s, as Your Heroes does: the banner over this account\'s seats and its row on a board'],
  'en crew.in_your_party': ['second-person', 'the language guide\'s rule 11: "your" and "You" stay in a label that tells this account\'s things from another player\'s, as Your Heroes does: a friend in this party, not in another one'],
  'en shop.offer_alert': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en shop.offer_alert_many.one': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en shop.offer_alert_many.other': ['second-person', 'a notification to this player names the player as its object, the genre\'s system-message form'],
  'en bar.target_party_shield': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en bar.effect_heal_hp': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en bar.effect_alone': ['second-person', 'an ability\'s effect on the hero, the genre\'s tooltip voice for effects'],
  'en character.c_target_above': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero\'s own target, tank or healer'],
  'en character.c_target_below': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero\'s own target, tank or healer'],
  'en character.c_target_casting': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero\'s own target, tank or healer'],
  'en character.c_target_marked': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero\'s own target, tank or healer'],
  'en character.c_healer_mana_below': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero\'s own target, tank or healer'],
  'en character.c_tank_below': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero\'s own target, tank or healer'],
  'en character.c_healer_below': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero\'s own target, tank or healer'],
  'en character.c_self_hp_above': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero that wears it'],
  'en character.c_self_hp_below': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero that wears it'],
  'en character.c_self_mana_above': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero that wears it'],
  'en character.c_self_mana_below': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero that wears it'],
  'en character.c_attackers': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero that wears it'],
  'en character.c_own_shield': ['second-person', 'a clause of a Trait\'s sentence, in the language guide\'s own words (section 10): the hero that wears it'],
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
  'en refusal-words.js REFUSAL_VERB_WORDS.friend_link.used': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.not_friend': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.own_report': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.bad_slots': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
  'en refusal-words.js REFUSAL_WORDS.not_own_party': ['second-person', 'an error: says what the server refused, in the sentence an error needs'],
}));

/* OWED: lines CLAUDE.md §11's rules (question-heading, pronoun-label, your-heading) found on 2026-12-21, each to be re-worded by the UI
   overhaul lane that owns its surface (docs/design/ui-overhaul/OWNER-BRIEFS.md). It only shrinks: a row whose line no longer hits is red,
   and a new line is never added here. "<lang> <id>": rule. */
/* The lines the 2026-12-22 rules (i-voice, spaced-unit) found on the day they were written. HEARTHRISE-LANGUAGE-INVENTORY.md lists the
   new wording. Each row is a line's own words (many lines in src/net share one key), so a new line is never excused. The lane that rewords
   a line runs --shrink; nothing adds a row. */
const OWED_FILE = new URL('./plain-words.owed.json', import.meta.url);
export const OWED = Object.freeze(/** @type {Record<string, string>} */ ({
  ...JSON.parse(readFileSync(OWED_FILE, 'utf8')),
  "en bar.tip_target_line": "question-heading",
  "en bar.runes_when": "question-heading",
  "en bar.setup_when": "question-heading",
  "en hud-widgets.js HUD_WIDGETS.2.about": "question-heading",

}));

const owedRow = (/** @type {{ lang: string, text: string }} */ w) => w.lang + ' ' + JSON.stringify(w.text);

/** The English text of every OWED line, so a window that draws one is not red for it either (tests/window-rules.mjs). */
export async function owedTexts(root = ROOT) {
  return new Set((await playerWords(root)).filter((w) => OWED[w.lang + ' ' + w.id] || OWED[owedRow(w)]).map((w) => w.text.trim()));
}

/** The rules a drawn line is held to (tests/window-rules.mjs): a filled-in line has no key, so OWED can't excuse it. A rule marked
    screen: false joins once its owed lines are gone. */
export const SCREEN_RULES = RULES.filter((r) => r.screen !== false);

/** Every hit in `words`, and every ALLOW row that excuses nothing. Pure. */
export function judge(words, allow = ALLOW, owed = allow === ALLOW ? OWED : {}, rules = RULES) {
  const out = [], used = new Set(), paid = new Set(), cards = cardsOf(words);
  for (const w of words) for (const r of rules) {
    const f = r.hit[w.lang];
    if (!f || !f(plain(w.text), CARD.test(w.id) || cards.has(w.id), w.id)) continue;
    const key = w.lang + ' ' + w.id;
    if (allow[key] && allow[key][0] === r.id) { used.add(key); continue; }
    const row = [key, owedRow(w)].find((k) => owed[k] === r.id);
    if (row) { paid.add(row); continue; }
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
    for (const [lang, text, at = 'x'] of r.good) say(!judge([{ lang, id: at, text }], {}).some((h) => h.rule === r.id), `${r.id} passes ${lang} ${JSON.stringify(text)}`);
  }
  /* CLAUDE.md §11's own examples: the operational voice (labels, rows, a system message) and the narrative voice (a character's line) */
  for (const text of ['Entry Requirements', 'Level Range', '5–15', 'Party Eligibility', '✓ 4 / 4', 'Death Penalty', 'Blessings', 'Experience Loss', '3%*',
    '* of the experience required for the level', 'View Talents', 'Return to Town', 'Buy / Sell', 'Sold 22 Grayjaw Whisker. +803 gp.', 'Listing created. Fee 9 gp.',
    'Recommended Level', 'Heroes in Range', 'Sell Iron Sword for 200 gp?', 'Iron Sword sold for 200 gp.', 'Not enough gold. 1,200 gp short.', 'Consumed · 50% Less XP Lost', 'Reduces damage taken by 2.5% while an enemy is casting a spell against you.',
    'Webs the top of the cistern and waits underneath. Everyone looks up.']) say(!judge([{ lang: 'en', id: 'x', text }], {}).length, 'a line CLAUDE.md §11 or the guide holds up passes every rule: ' + text);
  /* the guide's terms: each passes as the guide writes it, was refused without its row, and shields nothing else in its line */
  const raw = (rule, text, lang) => /** @type {any} */ (RULES.find((r) => r.id === rule)).hit[lang](text, false, 'x');
  for (const [term, rule, lang = 'en'] of APPROVED) {
    say(raw(rule, term, lang) && !judge([{ lang, id: 'x', text: term }], {}).length, `the guide's "${term}" passes, and ${rule} would refuse it without its row`);
  }
  for (const [text, rule] of [['Gold reserve reached', 'jargon'], ['Gold Reserve: say when via the server', 'machinery'], ['When supplies run out', 'question-heading'], ['Upon death, a Blessing is consumed.', 'stiff'], ['Your heroes', 'your-heading']])
    say(judge([{ lang: 'en', id: 'x', text }], {}).some((h) => h.rule === rule), `no term shields ${JSON.stringify(text)}`);
  const OLD = { lang: 'en', id: 'auth.js', text: "I couldn't connect." }, PAID = { [owedRow(OLD)]: 'i-voice' };
  say(!judge([OLD], {}, PAID).length && judge([OLD, { ...OLD, text: "I couldn't sign in." }], {}, PAID).length === 1 && judge([], {}, PAID).length === 1,
    'an owed row excuses its own words, never another line under the same key, and is red once the line is gone');
  say(judge([{ lang: 'en', id: 'bag.say', text: 'I sold it.' }], {}).some((h) => h.rule === 'i-voice'), 'i-voice: only a say_ or said_ line may speak as "I"');
  say(SCREEN_RULES.length === RULES.length - 1, 'a drawn line is held to every rule but spaced-unit');
  /* a translated data sentence is a card when its English is one: the Path's line in Portuguese with "seu" is red, the same words elsewhere are not */
  const PATH_EN = { lang: 'en', id: 'the-path.js THE_PATH.1.line', text: 'Combat is automatic.' }, PT = (id) => ({ lang: 'pt-BR', id, text: 'Seu herói luta sozinho.' });
  say(judge([PATH_EN, PT('"Combat is automatic."')], {}).some((h) => h.rule === 'second-person' && h.lang === 'pt-BR') && !judge([PATH_EN, PT('"Some other line."')], {}).length,
    'second-person reads a translated Path line as a card, and only that one');
  for (const v of ['6.7% of your spells, abilities and heals land half again as hard', '4% of your basic blows also land on one more monster beside the target', 'It adds max HP and absorbs part of each blow']) say(valueSentence(v), 'a drawn row refuses the value ' + JSON.stringify(v));
  for (const v of ['6.7%', '+50%', '2% of Max Mana', 'Every hero in the party', 'Aldric ×3, Maela ×4, Odran ×2', 'Next Hunt with Rare Drops', 'Reduced by a Fixed Amount']) say(!valueSentence(v), 'a drawn row takes the value ' + JSON.stringify(v));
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
    else if (a === '--shrink') {
      const owed = JSON.parse(readFileSync(OWED_FILE, 'utf8')), words = await playerWords(ROOT);
      const still = new Set(judge(words, {}).map((h) => h.rule + ' ' + owedRow(h)));
      const kept = Object.fromEntries(Object.entries(owed).filter(([k, rule]) => still.has(rule + ' ' + k)));
      writeFileSync(OWED_FILE, JSON.stringify(kept, null, 1) + '\n');
      console.log(`plain-words: ${Object.keys(owed).length - Object.keys(kept).length} owed line(s) dropped, ${Object.keys(kept).length} left`);
    } else process.exitCode = a === '--selftest' ? await selftest() : (await gate()).hits.length ? 1 : 0;
  } catch (e) { console.error('plain-words harness error:', e && e.stack || e); process.exitCode = 2; }
}
