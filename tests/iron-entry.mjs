#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/iron-entry.mjs — WHAT THE FIRST SCREENS SAY IS THE GAME'S OWN (?ui=iron: src/app/iron/, owner-approved prototype 2026-12-22).
//
//   node tests/iron-entry.mjs                          the rules
//   node tests/iron-entry.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | The new first screens - sign-in answers, starting kits, hero names, a hero's time away
// ci-run: node tests/iron-entry.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-entry.mjs --mutate
//
// mutant-anchors: src/app/iron/account-forms.js src/app/iron/create.js src/app/iron/notices.js src/app/iron/servers.js src/shell/release-notes.js src/session/roster-visit.js src/render/hero-name.js src/data/text/entry.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   IE-OWNER   the owner's own sentences stand word for word
//   IE-TERMS   the age the Create Account screen says is the Terms' own, and the Terms count the heroes the game gives, in three languages
//   IE-WORDS   every answer of the sign-in service has this screen's line, and a wrong password never says which half was wrong
//   IE-KIT     each weapon's gear, abilities and supplies are the rows the server grants
//   IE-SAYS    every ability a hero can cast says what it does, and what it says is on its row: its shape, its element, what it lands
//   IE-NAME    a name's fault is said before it is sent, by the server's rule
//   IE-SERVERS nothing is claimed before an answer; maintenance is a length of time
//   IE-NOTES   the notice board reads the newest release of the real CHANGELOG.md, in the player's language: notes/<language>.md holds that
//              release, line for line
//   IE-AWAY    a hero's gains are counted from the server's mark of the last look; a reload is no absence, and another hunt's kills are not claimed
// Played in the real page by tests/iron-entry-world.mjs.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { newestNotes } from '../tools/build-site.mjs';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/iron-entry.mjs';
const NOW = Date.parse('2026-12-22T20:00:00Z'), HOUR = 3600000;
const OWNER = { tagline: 'Every adventure begins at the hearth.', genre: 'An idle MMORPG. Play solo or with friends.', rule_1: 'Your weapon determines how you fight.',
  rule_2: 'Train any combat skill and switch weapons freely in town.', rule_3: 'Your hero can master them all.',
  /* the four start together (Tyler 2026-12-26, "Party of four fights first") */
  party_grow: 'Three more heroes join before the first hunt.' };

async function pure(base) {
  const fails = [], imp = (p) => import(pathToFileURL(join(base, p)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  await imp('src/data/text/late/entry.js');
  const { ENTRY_TEXT } = await imp('src/data/text/entry.js');

  for (const [k, v] of Object.entries(OWNER)) is('IE-OWNER', ENTRY_TEXT[k], v, k);

  { // IE-TERMS
    const { HERO_SLOTS } = await imp('src/data/shops.js'), four = { '': 'four characters', 'pt-BR/': 'quatro personagens', 'pl-PL/': 'cztery postacie' };
    is('IE-TERMS', HERO_SLOTS.count, 4, 'the heroes an account has');
    for (const [dir, words] of Object.entries(four)) {
      const age = (/\n  age: '([^']+)'/.exec(readFileSync(join(base, 'src/data/text', dir, 'entry.js'), 'utf8')) || [])[1] || '';
      const terms = readFileSync(join(ROOT, 'legal', dir, 'TERMS_OF_SERVICE.md'), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      const n = (/\d+/.exec(age) || [])[0], first = (/\n## 1\.[\s\S]*?(\d+)/.exec(terms) || [])[1];
      is('IE-TERMS', n, first, dir + ' the age to play');
      if (!terms.includes(words)) fails.push('IE-TERMS ' + dir + ' Terms do not say ' + words);
    }
  }
  { // IE-WORDS
    const { wordsFor } = await imp('src/app/iron/account-forms.js'), { AUTH_COPY } = await imp('src/net/auth.js');
    is('IE-WORDS', wordsFor(AUTH_COPY.signInFailed), 'Incorrect email or password.', 'a wrong password');
    for (const k of ['badEmail', 'signInFailed', 'notConfirmed', 'rateLimited', 'network', 'shortPassword', 'leakedPassword', 'weakPassword', 'samePassword', 'mismatch', 'signUpsClosed', 'emailRefused', 'emailLimit', 'signUpFailed', 'linkSent', 'passwordFailed', 'linkExpired']) {
      const said = wordsFor(AUTH_COPY[k]);
      if (typeof AUTH_COPY[k] !== 'string' || !said || said === AUTH_COPY[k] || /[{}]/.test(said)) fails.push('IE-WORDS ' + k + ' has no line here: ' + JSON.stringify(said));
    }
    is('IE-WORDS', [wordsFor(''), wordsFor('Something new.')], ['', 'Something new.'], 'no answer, and one with no line');
  }

  { // IE-KIT
    const C = await imp('src/app/iron/create.js'), K = await imp('src/data/start-kit.js'), { ITEMS } = await imp('src/data/items.js');
    for (const set of Object.keys(K.STARTER_SETS)) {
      const gear = C.firstGear(set), casts = C.firstAbilities(set);
      if (!K.STARTER_SETS[set].concat(K.START_BODY[set]).every((id) => gear.includes(id))) fails.push('IE-KIT ' + set + ' leaves out gear the server grants');
      for (const id of gear) if (!ITEMS[id]) fails.push('IE-KIT ' + set + ' shows ' + id + ', no item');
      if (!casts.length) fails.push('IE-KIT ' + set + ' has no ability at Level 1');
      for (const a of casts) if (a.unlock) fails.push('IE-KIT ' + set + ' lists ' + a.id + ', which waits for Level ' + a.unlock);
      if (casts.some((a, i) => a.universal && casts.slice(i).some((b) => !b.universal))) fails.push('IE-KIT ' + set + ' lists an every-weapon ability before its own');
    }
    is('IE-KIT', C.firstGear('ranger').includes('bronze_arrows'), true, 'the Bow\'s arrows');
    is('IE-KIT', C.firstGear('ranger').includes('bronze_bolts'), true, 'the Crossbow\'s bolts');
    /* the supplies are the lines the server pays that set (the newest generated kit file; hr_create_character__as) */
    const kitFile = readdirSync(join(ROOT, 'supabase/migrations')).filter((f) => /kit-lines\.generated\.sql$/.test(f)).sort().pop();
    const lines = [...readFileSync(join(ROOT, 'supabase/migrations', kitFile), 'utf8').matchAll(/^ {2}\('(\w+)','(account|hero)',(\d+),[^\n]*?(?:null|array\[([^\]]*)\]::text\[\])\)[,;]$/gm)];
    for (const set of Object.keys(K.STARTER_SETS)) is('IE-KIT', C.firstSupplies(set).map(String).sort(), lines.filter((l) => !l[4] || l[4].includes("'" + set + "'")).map((l) => l[1] + ',' + l[3]).sort(), set + '\'s supplies');
  }

  { // IE-SAYS
    const { abilitySays, statusRows } = await imp('src/shell/ability-says.js'), { ABILITY_TEXT } = await imp('src/data/text/ability.js'), A = await imp('src/data/abilities.js'), { MONSTER_ROLES } = await imp('src/data/monster-roles.js'), { STATUSES: S } = await imp('src/data/statuses.js'), { ALWAYS_ON } = await imp('src/data/roads.js');
    const live = Object.values(A.ABILITIES).filter((a) => a.active);
    /* (the nine of a sword used alone keep their lines while that weapon type is archived: spirit-blades.js SWORD_ALONE) */
    const { SWORD_ALONE } = await imp('src/data/spirit-blades.js'), KEPT = SWORD_ALONE.archived ? ['lunge', 'kindled_edge', 'cross_cut', 'reprisal', 'parry', 'press_on', 'rimed_edge', 'half_moon', 'measured_guard', 'through_the_ranks'].map((id) => 'does_' + id) : [];
    is('IE-SAYS', Object.keys(ABILITY_TEXT).filter((k) => k.startsWith('does_') && !KEPT.includes(k)).sort(), live.concat(Object.values(ALWAYS_ON)).map((a) => 'does_' + a.id).sort(), 'the lines and the abilities');
    /* a word in a line and the fact of the row it stands on: neither without the other */
    const HOLDS = [[/\bfire(ball)?\b|flam/, (a) => a.element === 'ember'], [/\bice\b|frost/, (a) => a.element === 'frost'], [/poison/, (a) => a.element === 'poison'], [/Chill/, (a) => a.status === 'chill' || (a.vsStatus && a.vsStatus.status === 'chill') || (S[a.selfStatus] || {}).edges === 'chill'],
      [/Sick/, (a) => a.status === 'sickness'], [/inflict(s|ing) Bleed/, (a) => a.status === 'bleed'], [/Burning/, (a) => (S[a.status] || {}).key === 'burning' || (S[a.selfStatus] || {}).edges === 'burning'], [/shield/, (a) => A.shells(a) || (S[a.selfStatus] || {}).shellsPm > 0], [/interrupts/, (a) => a.interrupts === true],
      [/adjacent enem/, (a) => a.target === 'ring' && !(a.r > 1) && !a.drains], [/ line\b/, (a) => a.target === 'line'], [/surrounding|around/, (a) => a.target === 'area'], [/nearby party members|every ally within/, (a) => a.target === 'party'],
      [/estores (\d|health)|\b[Hh]eal(s|ing)?\b/, (a) => A.heals(a) || a.leechPm > 0 || (S[a.selfStatus] || {}).drinksPm > 0 || (S[a.selfStatus] || {}).feedsPm > 0 || (S[a.selfStatus] || {}).bitesPm > 0 || a.spendsSaved > 0 || a.feeds > 0 || a.drinksPm > 0], [/rioritizes/, (a) => Array.isArray(a.prefers) || !!(a.slams || a.rides || a.hexes) || !!(S[a.selfStatus] || {}).shoves || !!(S[a.selfStatus] || {}).inks]];
    for (const a of live) {
      const says = ABILITY_TEXT['does_' + a.id] ? abilitySays(a.id) : '';
      if (/[{}]|undefined|NaN/.test(says)) fails.push('IE-SAYS ' + a.id + ' names a number its row has not: ' + says);
      if (/this hero|a few|several|Best /i.test(says)) fails.push('IE-SAYS ' + a.id + ' is in the old voice (language guide, section 10): ' + says);
      for (const [word, fact] of HOLDS) if (word.test(says) !== !!fact(a)) fails.push('IE-SAYS ' + a.id + ' ' + (fact(a) ? 'leaves out ' : 'claims ') + word.source + ': ' + says);
      /* how often a boss can be interrupted is a row under the line, not a sentence on every one of them (Tyler 2026-12-27) */
      if (statusRows(a, 1).includes('Boss Interrupt Limit') !== (a.interrupts === true)) fails.push('IE-SAYS ' + a.id + ': the limit on a boss: ' + statusRows(a, 1));
      for (const id of a.prefers || []) if (!says.includes(MONSTER_ROLES[id].name)) fails.push('IE-SAYS ' + a.id + ' does not name ' + MONSTER_ROLES[id].name);
    }
  }

  { // IE-NAME
    const { nameProblem } = await imp('src/render/hero-name.js');
    for (const ok of ['', 'Bob', 'Aldric Vane', "O'Rourke", 'a'.repeat(20)]) is('IE-NAME', nameProblem(ok), '', JSON.stringify(ok));
    for (const no of ['ab', 'a'.repeat(21), 'Zoë', ' -Bob', 'Bob-']) if (!nameProblem(no)) fails.push('IE-NAME ' + JSON.stringify(no) + ' passes');
    if (!nameProblem('Bob', ['bob'])) fails.push('IE-NAME a name in use passes');
  }

  { // IE-SERVERS
    const { serverWords } = await imp('src/app/iron/servers.js');
    const say = (up, notice = null) => { const w = serverWords({ up, notice }, NOW); return [w.kind, w.words]; };
    is('IE-SERVERS', say(null), ['', ''], 'before any answer');
    is('IE-SERVERS', [say(true), say(false)], [['on', 'Servers Online'], ['off', 'Servers Offline']], 'an answer');
    is('IE-SERVERS', say(true, { phase: 'soon', at: NOW + 20 * 60000 }), ['soon', 'Maintenance in 20m'], 'maintenance ahead');
    is('IE-SERVERS', say(true, { phase: 'now' })[0], 'off', 'maintenance underway');
  }

  { // IE-NOTES
    const { notesOf, notesIn } = await imp('src/app/iron/notices.js'), text = readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8'), n = notesOf(text);
    is('IE-NOTES', n && n.version, (/^## v(\d+\.\d+\.\d+)/m.exec(text) || [])[1], 'the newest release');
    const two = notesOf('# x\n\n## v1.0.1 — 2026-12-22 (Two)\n\n**Bold.** Rest\nof it.\n\nPlain.\n\n## v1.0.0 — 2026-12-21 (One)\n\nOld.\n');
    is('IE-NOTES', two && [two.title, two.lines], ['Two', [['Bold.', 'Rest of it.'], ['', 'Plain.']]], 'one release alone');
    is('IE-NOTES', notesOf(''), null, 'no file');
    is('IE-NOTES', notesOf('## v1.0.1 — 2026-12-22 (Two)\n\n**Fixes.**\n- One\n  more.\n- Two.\n').lines, [['Fixes.', ''], ['', '• One more.'], ['', '• Two.']], 'a list');
    for (const { value } of (await imp('src/data/lang.js')).LANGUAGES.filter((l) => l.value !== 'en')) {
      const own = notesOf(readFileSync(join(ROOT, 'notes', value + '.md'), 'utf8'));
      is('IE-NOTES', own && [own.version, own.date, own.lines.map(([b]) => !!b)], [n.version, n.date, n.lines.map(([b]) => !!b)], value + ' holds the newest release, line for line');
      is('IE-NOTES', notesIn(text, readFileSync(join(ROOT, 'notes', value + '.md'), 'utf8')), own, value + ' is read');
    }
    is('IE-NOTES', [notesIn(text, null), notesIn(text, two && '## v0.0.1 — 2026-12-22 (Old)\n\nOld.\n')], [n, n], 'English while their own is missing or an older release');
    is('IE-NOTES', notesOf(newestNotes(text)), n, 'the file as the site serves it');
  }

  { // IE-AWAY
    const { visitOf } = await imp('src/session/roster-visit.js'), { detailHtml, doingOf } = await imp('src/app/iron/select.js');
    const env = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
    is('IE-AWAY', [visitOf(null), visitOf({ ok: false })], [null, null], 'no answer');
    const body = Object.assign({ ok: true }, env, { now: new Date(NOW).toISOString() });
    const lv = (await imp('src/session/character-sections.js')).levelOf({ read: (k) => body[k], serverNow: () => NOW });
    const seen = (ago, more) => visitOf(Object.assign({}, body, { watched: Object.assign({ at: NOW - ago, xp: lv.xp - 500, lv: lv.level - 1, s: 'another hunt', kills: 0, gold: 0, sp: 0 }, more) }));
    const v = seen(2 * HOUR);
    is('IE-AWAY', v.away && [v.away.ms, v.away.xp, v.away.level, v.away.kills, v.away.gold], [2 * HOUR, 500, [lv.level - 1, lv.level], null, null], 'two hours away, another hunt since');
    is('IE-AWAY', seen(5 * 60000).away, null, 'a reload five minutes on');
    is('IE-AWAY', seen(2 * HOUR, { xp: lv.xp }).away, null, 'nothing gained');
    /* the page's own stamp is the later look: a hunt started and left inside a minute never moves the server's mark */
    const own = (stamp) => visitOf(Object.assign({}, body, { client_state: { awaySeen: stamp }, watched: { at: NOW - 3 * HOUR, xp: lv.xp - 500, lv: lv.level - 1, s: 'the hunt before', kills: 0, gold: 0, sp: 0 } })).away;
    is('IE-AWAY', (({ ms, xp }) => [ms, xp])(own({ s: 'this-hunt', at: NOW - HOUR, xp: lv.xp - 400, lv: lv.level })), [HOUR, 400], 'the later look is the page\'s own');
    is('IE-AWAY', (({ ms, xp }) => [ms, xp])(own({ s: 'idle', at: NOW - HOUR })), [HOUR, 500], 'an idle stamp moves the time only');
    is('IE-AWAY', (({ ms, xp }) => [ms, xp])(own({ s: 'old', at: NOW - 4 * HOUR, xp: lv.xp - 900 })), [3 * HOUR, 500], 'an older stamp says nothing');
    const h = detailHtml(v);
    if (!h.includes('While Away (2h') || !h.includes('+500')) fails.push('IE-AWAY the list says ' + h);
    if (detailHtml(null) !== '' || doingOf(null).text !== '') fails.push('IE-AWAY a hero with no answer is said to do something');
  }
  return fails;
}

const MUTANTS = [
  ['IE-TERMS another age than the Terms', 'src/data/text/entry.js', 'at least 13 years', 'at least 12 years'],
  ['IE-OWNER a rewritten tagline', 'src/data/text/entry.js', "tagline: 'Every adventure begins at the hearth.'", "tagline: 'Every adventure starts at the hearth.'"],
  ['IE-WORDS an answer dropped from the list', 'src/app/iron/account-forms.js', "'notConfirmed', 'rateLimited',", "'rateLimited',"],
  ['IE-KIT a Wand is promised whetstones', 'src/app/iron/create.js', "['tank', 'club', 'dual_axes', 'scythe', 'spirit_blades'].includes(set)", 'true'],
  ['IE-KIT no arrows beside the Bow', 'src/app/iron/create.js', "set === 'ranger' ? ['bronze_arrows', 'bronze_bolts'] : []", '[]'],
  ['IE-SAYS an ability with no line', 'src/data/text/ability.js', "  does_harrow: '", "  does_harow: '"],
  ['IE-SAYS no interrupt names the limit on a boss', 'src/shell/ability-says.js', 'r.interrupts === true ?', 'false ?'],
  ['IE-SAYS a line that claims a Chill', 'src/data/text/ability.js', 'powerful burst of fire.', 'powerful burst of fire and applies Chill.'],
  ['IE-KIT abilities above Level 1 listed', 'src/app/iron/create.js', 'a.active && !a.unlock &&', 'a.active &&'],
  ['IE-NAME any length passes', 'src/render/hero-name.js', 'v.length < 3 || v.length > 20', 'v.length < 1'],
  ['IE-SERVERS online before an answer', 'src/app/iron/servers.js', 'state.up === true ?', 'state.up !== false ?'],
  ['IE-NOTES an older release in the player\'s language stands', 'src/shell/release-notes.js', '(!n || own.version === n.version)', 'true'],
  ['IE-NOTES a list runs together', 'src/shell/release-notes.js', '|\\n(?=- )', ''],
  ['IE-NOTES every release at once', 'src/shell/release-notes.js', 'end < 0 ? rest :', 'end !== -2 ? rest :'],
  ['IE-AWAY a reload is an absence', 'src/session/roster-visit.js', 'AWAY_FROM_MS = 10 * 60 * 1000', 'AWAY_FROM_MS = 1000'],
  ['IE-AWAY only the server\'s mark is read', 'src/session/roster-visit.js', 'const was = lastLookOf(cs, page)', 'const was = watchedOf(cs)'],
  ['IE-AWAY another hunt\'s kills claimed', 'src/session/roster-visit.js', 'h && h.sessionId === was.s ? analyzerOf', 'h ? analyzerOf'],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'every line of the first screens is the game\'s own', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
