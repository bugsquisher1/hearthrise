#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/tally-window-pure.mjs — TAMSIN'S TALLY: THE RULES THAT NEED NO BROWSER, PROVEN IN NODE.
//
//   node tests/tally-window-pure.mjs                    the rules
//   node tests/tally-window-pure.mjs --mutate           every planted defect must turn a rule RED
//   node tests/tally-window-pure.mjs --mutate --only <words>   only the mutants whose name holds <words>
//
// ci-step: client-guards | Tally window rules that need no browser (the tally's pure half)
// ci-run: node tests/tally-window-pure.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-window-pure.mjs --mutate
//
// mutant-anchors: src/shell/windows/tally.js src/shell/tally-asks.js src/session/tally-sections.js src/session/tally-intents.js src/data/text/tally.js src/styles/windows.css
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// WHY (architecture audit item 8; lane/c-rules-in-node 2026-11-20). tests/tally-window.mjs was the fourth most expensive guard CI runs
// (the most expensive with rules to move after hunt-screen and client-boot: tests/perf-budget.mjs measures the page itself): nightly
// 44730692384 spent 4,131 job-seconds on it, and every one of its 61 mutants ran ALL its rules in a page (no stop at the first red),
// 52-121 s each. Twelve were planted where no page is needed: her words (src/data/text/tally.js), the stylesheets' `content:` text,
// the section reader and the HUD line (src/session/tally-sections.js), the Take intent's body (src/session/tally-intents.js) and the
// window's pure helpers (src/shell/windows/tally.js keeperSay, cutMarks, sharedPieces, takeWhyOf, suggestedWeight, faceOf). They cost
// 725 s of that nightly; here each is caught in about a second, by the rule id that caught it in the page (that run's log).
//
// THE SPLIT KEEPS EVERY CATCH. TW-9's source scan, TW-18's stylesheet scan and the pure halves of TW-15 and TW-17 never needed the
// page (they ran beside it, from the repository) and moved here whole; tests/tally-window.mjs keeps every page rule (what her window,
// the HUD and the Hunts list show, where, and what a press sends). Her words per state, the marks, the HUD line, the Take's body,
// the weight that suits and the fail-safe read run here through the readers the window calls, on the page's own fixture
// (tests/fixtures/alpha-envelope.json with the same `tally` section and board); a mirror of the window's composition is said where
// it is one (the marks per entry, the justPaid it hands keeperSay): a drift there is the page's red.
//
//   TW-9  HER WORDS in plain English: no string a player can read from her (data, window, HUD, refusals, alerts, the log) keeps the
//         riddles it replaced
//   TW-18 NO WORDS OR SEPARATORS DRAWN BY CSS: a `content:` text is invisible to page text, copy and screen readers (allowed: '', one
//         icon glyph alone on a control, the launcher's hover tip)
//   TW-1  her ledger entries cut the server's count in tenths (Gray Wolves 112 / 200: five of ten; the done Giant Rats: all ten)
//   TW-6  the HUD's tally and the hunt list read the server's count ("Gray Wolves 112/200")
//   TW-3  Take sends ONE hr_tally_accept with catalogue ids only (no count, no price)
//   TW-13 A FIRST VISIT: the weight that suits (the worn set's, else the role's) is said once, on her pick line; with nothing to go
//         on there is no guess, and her board says to pick a weight first
//   TW-14 HER LINE PER STATE: first visit, just taken, counting (hunting, and here), done in town and while hunting, just paid, the
//         day's pay used up, her board
//   TW-15 SHE GIVES IT ONCE: her answer's rows carry pick.kind (tally-intents.js boardRow) and sharedPieces reads that; the marks,
//         the reset, no line without a tally
//   TW-17 THE CREATURE'S HEAD: a creature in the head set has a face, one the set lacks none
//   TW-21 CRITIC 1 F8 and F21: a day whose pay is used up says "paid after reset" (the header's clock) on the Take rows, a done entry and the
//         HUD; a task far above the hero's Level says so on its row
//   TW-23 THE DAY ENDS UNDER A HERO IN TOWN: past the server's day_ends_at an open hero is read again (town-poll.js settleNewDay), spread over
//         the pages open at the reset, never in a hunt, slower each time, and no more once a new day is named (its page: tally-window.mjs TW-25)
//   TW-24 the first task, the game's own gift, goes with the Mill Cellar unsaid
//   TW-7  FAIL SAFE: with no tally section nothing is read and she says nothing
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const BASE_ENV = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
/* The page's fixture (tests/tally-window.mjs): her section and her board. */
const ORDER = ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'];
const TALLY = {
  held: [
    { place: 1, task: 'thicket_gray_wolves', hunt: 'meadowbrook_thicket', monster: 'gray_wolf', kills: 112, target: 200, keep: false, done: false, done_at: null, wait: null },
    { place: 2, task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', kills: 120, target: 120, keep: true, done: true, done_at: '2026-10-23T10:00:00.000Z', wait: null }],
  paid_today: 1, per_day: 3, held_max: 3, weight: 'light', order: ORDER, recent: [], day_ends_at: '2025-10-17T18:00:00.000Z',
};
const BOARD = { ok: true, hunting: false, tally: TALLY, board: [
  { task: 'cellar_giant_rats', hunt: 'mill_cellar', monster: 'rat', target: 120, gold: 100, party: false, band_min: 1, held: true, pick: { pick: 'material', item: 'slime_gel', qty: 4 } },
  { task: 'thicket_gray_wolves', hunt: 'meadowbrook_thicket', monster: 'gray_wolf', target: 200, gold: 480, party: false, band_min: 5, held: true, pick: { pick: 'piece', item: 'apprentice_body', qty: 1 } },
  { task: 'glade_poachers', hunt: 'mosslight_glade', monster: 'glade_poacher', target: 60, gold: 920, party: false, band_min: 16, held: false, pick: { pick: 'piece', item: 'adept_helmet', qty: 1 } },
  { task: 'wickstead_turncoats', hunt: 'wickstead', monster: 'turncoat', target: 50, gold: 780, party: false, band_min: 8, held: false, pick: { pick: 'piece', item: 'adept_helmet', qty: 1 } }] };
const TOWN = { hunt: null, state: Object.assign(clone(BASE_ENV.state), { active_kind: 'idle', active_id: null }), tally: TALLY };

/* TW-9 THE WORDS (Tyler 2026-10-24: "this is weird dialogue"; 2026-11-11: Tamsin in the first person, one line per state). */
const FIRST_LINE = 'Rats took over my mill, so now I pay people to hunt. Take a task, do it, and come back for your pay.';
const OLD_WORDS = /half of the stick|piece for your back|tally-keeper|picks for|her pick for you|tallies a day|you hold no tally|loads from the server|Tamsin has work/i;
const COPY_FILES = ['src/data/tally-tasks.js', 'src/data/text/tally.js', 'src/shell/windows/tally.js', 'src/session/tally-sections.js', 'src/shell/widgets/tally-hud.js',
  'src/data/refusal-words.js', 'src/data/alerts.js', 'src/shell/alerts.js', 'src/hunt-view/combat-log.js'];
/* TW-18 NO WORDS OR SEPARATORS DRAWN BY CSS (lane a-first-board-copy, 2026-11-13: "Paid today 0 of 3resets in 24 h", "Mill CellarLevel 1",
   "HuntsMill Cellar"): a dot, arrow-between-words or label is markup. Allowed: '' (a box), ONE icon glyph standing alone on a control (a
   fold triangle, a page chevron), and the launcher's hover tip, which repeats its button's own label (CSS_CONTENT_OK). */
const ICON_GLYPH = /^(?:\\(?:203[9A]|25B[48ACE]|25C[24])|[‹›▴▸▾◂])$/i;
/* the same launcher under ?ui=iron (src/shell/iron-dock.js wraps launcher.js's own button): its hover tip is the button's data-tip and its
   socket's corner the key, both said in the button's aria-label too */
const CSS_CONTENT_OK = new Set(['src/styles/shell.css|attr(data-tip) "  " attr(data-key)', 'src/styles/shell.css|attr(data-key)',
  'src/styles/iron-hud.css|attr(data-tip)', 'src/styles/iron-hud.css|attr(data-key)']);
function cssWords(base) {
  const out = [];
  const dir = join(base, 'src/styles');
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.css')).sort()) {
    const f = 'src/styles/' + name;
    const src = readFileSync(join(dir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of src.matchAll(/(?:^|[;{\s])content:\s*([^;}]+)/g)) {
      const v = m[1].trim();
      if (v === 'none' || v === 'normal' || /^(['"])\1$/.test(v) || CSS_CONTENT_OK.has(f + '|' + v)) continue;
      const lit = v.match(/^(['"])(.*)\1$/);
      if (lit && ICON_GLYPH.test(lit[2])) continue;
      out.push(f + ' draws ' + v + ' in CSS: make it text in the markup');
    }
  }
  return out;
}

/** The modules the rules read, from `base` (the repository, or a temp copy of src with a mutant planted). */
async function modulesOf(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  return { LINKS: [['en', (await imp('src/data/text/link.js')).LINK_TEXT], ['pt-BR', (await imp('src/data/text/pt-BR/link.js')).LINK], ['pl-PL', (await imp('src/data/text/pl-PL/link.js')).LINK]], TS: await imp('src/session/tally-sections.js'), TI: await imp('src/session/tally-intents.js'), TW: await imp('src/shell/windows/tally.js'), TA: await imp('src/shell/tally-asks.js'),
    HS: await imp('src/session/hunt-sections.js'), IS: await imp('src/session/item-sections.js'), PT: await imp('src/render/player-text.js'),
    TP: await imp('src/session/town-poll.js'), TH: await imp('src/shell/widgets/tally-hud.js'), BAR: await imp('src/shell/widgets/hunt-topbar.js'),
    IT: await imp('src/shell/widgets/iron-tasks.js'), L: await imp('src/data/lang.js') };
}
/** A character the readers read (the page's `open(sections)`: the fixture with these sections over it). */
const characterOf = (sections) => { const e = Object.assign(clone(BASE_ENV), clone(sections)); return { slot: 0, status: 'ready', read: (k) => e[k], load: async () => {} }; };

/* mutant-rules-start */
/** Every rule, in the page's order (its first red line names the rule the page's verdict did). */
async function pure(base) {
  const M = await modulesOf(base);
  const fails = [];

  /* TW-9 no string a player can read from her keeps the riddles (the strings only: a comment may tell her lore) */
  for (const f of COPY_FILES) {
    const strings = readFileSync(join(base, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').match(/'(?:[^'\\\n]|\\.)*'/g) || [];
    const hit = strings.find((s) => OLD_WORDS.test(s));
    if (hit) fails.push('TW-9 ' + f + ' still says ' + hit);
  }
  for (const f of cssWords(base)) fails.push('TW-18 ' + f);

  { // TW-1, TW-6, TW-3, TW-14 in town: the server's tallies, her ledger's marks, the HUD and hunt-list line, Take's body, her line
    const cs = characterOf(TOWN);
    const tally = M.TS.tallyOf(cs);
    const held = tally ? tally.held : [];
    /* the entries' marks: tally.js patchEntry cuts cutMarks(kills, target, done) of MARKS */
    const cut = held.map((h) => [h.task, M.TW.cutMarks(h.kills, h.target, h.done)]);
    if (JSON.stringify(cut) !== JSON.stringify([['thicket_gray_wolves', 5], ['cellar_giant_rats', 10]])) fails.push('TW-1 the entries\' marks read ' + JSON.stringify(cut) + ' (want the wolves five of ten, the done rats all ten)');
    const hud = held.map(M.TS.tallyLine);
    if (!hud.includes('Gray Wolves 112/200')) fails.push('TW-6 the HUD tally reads ' + JSON.stringify(hud));
    const card = M.TS.heldOn(tally, 'meadowbrook_thicket').map(M.TS.tallyLine);
    if (JSON.stringify(card) !== JSON.stringify(['Gray Wolves 112/200'])) fails.push('TW-6 the Thicket\'s hunt line reads ' + JSON.stringify(card));
    /* TW-3: Take sends ONE hr_tally_accept naming the slot, the task and the weight (none: the server keeps the hero's), and a key */
    const tk = [];
    const account = { server: { rpc: async (name, body) => { tk.push({ name, body }); return { ok: true, status: 200, body: { ok: true }, closed: false }; } } };
    await M.TI.takeTask(account, cs, 'glade_poachers', null);
    if (tk.length !== 1 || tk[0].name !== 'hr_tally_accept' || tk[0].body.p_task !== 'glade_poachers' || tk[0].body.p_slot !== 0 || tk[0].body.p_weight !== null
      || Object.keys(tk[0].body).sort().join() !== 'p_idem,p_slot,p_task,p_weight') fails.push('TW-3 Take sent ' + JSON.stringify(tk.map((c) => c.body)));
    /* TW-ALL: Abandon leaves the task on no own hero (playtest loop 18): this hero's drop, then each peer that holds it, never one that doesn't */
    const dr = [], peerOf = (slot, sections) => Object.assign(characterOf(sections), { slot });
    const acct = { server: { rpc: async (name, body) => { dr.push(name + ':' + body.p_slot + ':' + body.p_task); return { ok: true, status: 200, body: { ok: true }, closed: false }; } } };
    await M.TW.dropForAll(acct, cs, [cs, peerOf(1, TOWN), peerOf(2, { tally: null })], 'thicket_gray_wolves');
    if (dr.join() !== 'hr_tally_drop:0:thicket_gray_wolves,hr_tally_drop:1:thicket_gray_wolves') fails.push('TW-ALL Abandon sent ' + JSON.stringify(dr));
    const voice = M.TW.keeperSay(tally, false, false);
    if (voice !== 'That\'s all 120. Let me get your pay.') fails.push('TW-14 with a done task in town she says ' + JSON.stringify(voice));
    const hunting = M.TW.keeperSay(M.TS.tallyOf(characterOf({ tally: TALLY })), true, false);
    if (hunting !== 'That\'s all 120. Come back to town and I\'ll pay you.') fails.push('TW-14 done while hunting she says ' + JSON.stringify(hunting));
  }

  { // TW-13 A FIRST VISIT: the weight that suits said once (on her pick line, never again over her board); nothing to go on, no guess
    const fresh = Object.assign(clone(TALLY), { held: [], recent: [], weight: null, paid_today: 0 });
    /* tally.js patch: suggest = suggestedWeight(equipmentOf(cs), (settingsOf(cs) || {}).role), for a tally with no weight */
    const suggestOf = (cs) => M.TW.suggestedWeight(M.IS.equipmentOf(cs), (M.HS.settingsOf(cs) || {}).role);
    const cs = characterOf(Object.assign(clone(TOWN), { tally: fresh }));
    const tally = M.TS.tallyOf(cs), suggest = suggestOf(cs);
    const why = M.TW.takeWhyOf(tally, false, suggest);
    if (!suggest || suggest.weight !== 'medium') fails.push('TW-13 a first visit asked ' + JSON.stringify(suggest) + ' (want medium: the fixture\'s Leather Boots)');
    else if (why && why === suggest.words) fails.push('TW-13 the weight line is said twice: ' + JSON.stringify({ why, pick: suggest.words }));
    else if (why) fails.push('TW-13 a first visit reads ' + JSON.stringify({ why }));
    const bare = characterOf(Object.assign(clone(TOWN), { tally: fresh, equipment: { weapon: 'iron_sword' } }));
    /* a guess here has no role to word it by, so it can throw rather than return: either way it is a guess (the page's patch then fails too) */
    let none;
    try { none = suggestOf(bare); } catch (e) { none = { threw: String(e && e.message).slice(0, 160) }; }
    const bareWhy = none && none.threw ? '' : M.TW.takeWhyOf(M.TS.tallyOf(bare), false, none);
    if (none !== null || !/^Select an armor weight first/.test(bareWhy)) fails.push('TW-13 with no worn weight and no role her board reads ' + JSON.stringify({ guess: none, why: bareWhy }));
    /* the weight in the player's own word, in every language (half-screen look 2026-12-23: "Sugerowany: medium") */
    M.L.setLang('en');
    M.L.wordsInPlace([]);
    for (const [code, want] of [['en', 'Suggested: medium (most worn)'], ['pl-PL', 'Sugerowany: średni (noszony najczęściej)'], ['pt-BR', null]]) {
      const words = code === 'en' ? null : (await import(new URL('../src/data/text/' + code + '/tally.js', import.meta.url).href)).TALLY;
      M.L.setLang(code, words && { rows: Object.fromEntries(Object.entries(words).map(([k, v]) => ['tally.' + k, v])) });
      const said = suggestOf(cs).words;
      M.L.setLang('en');
      if (want ? said !== want : !said.includes(words.weight_medium.toLowerCase())) fails.push('TW-13 the weight that suits reads ' + JSON.stringify(said) + ' in ' + code);
    }
    /* TW-14 FIRST VISIT: her story (it outlives the weight's answer) */
    const first = M.TW.keeperSay(tally, false, false, true);
    if (first !== FIRST_LINE) fails.push('TW-14 on a first visit she says ' + JSON.stringify(first));
  }

  { // TW-14 HER LINE PER STATE (mocks 2026-11-11, Tyler: "plain / confusing / boring"): just taken, counting while hunting, just paid, the day's pay used up
    const held = (kills, target, task, hunt, monster, done = false) => ({ place: 1, task, hunt, monster, kills, target, keep: false, done, done_at: done ? '2025-10-17T11:00:00.000Z' : null, wait: null });
    const wolves = (kills, done) => held(kills, 200, 'thicket_gray_wolves', 'meadowbrook_thicket', 'gray_wolf', done);
    /* [name, hunting, justPaid (tally.js: a pay within PAID_FRESH_MS of the server's now), her section, her line] */
    const cases = [
      ['taken', false, false, { held: [wolves(0)], paid_today: 0 }, '200 Gray Wolves in Meadowbrook Thicket. Every kill counts, even while you\'re away, so off you go.'],
      ['hunting', true, false, { held: [wolves(112)], paid_today: 0 }, '112 down, 88 to go. Every one counts, even while you\'re away.'],
      ['here', true, false, { held: [held(9, 25, 'cellar_giant_rats', 'mill_cellar', 'rat')], paid_today: 0 }, '9 down, 16 to go. Every one counts, even while you\'re away.'],
      ['paid', false, true, { held: [], paid_today: 1, recent: [{ claim: 'c9', at: '2025-10-17T11:40:00.000Z', task: 'cellar_giant_rats', gold: 100, item: 'slime_gel', qty: 4, pick: 'material' }] },
        'There you go, 100 gp and 4 Slime Gel. Want another?'],
      ['none', false, false, { held: [], paid_today: 0, recent: [{ claim: 'c8', at: '2025-10-16T11:40:00.000Z', task: 'cellar_giant_rats', gold: 100, item: 'slime_gel', qty: 4, pick: 'material' }] },
        'Board\'s full of work. Take one and go hunt, and I\'ll pay you when you\'re back.'],
      ['capped', false, false, { held: [held(50, 50, 'wickstead_turncoats', 'wickstead', 'turncoat', true), wolves(140)], paid_today: 3 },
        'That\'s three today, and three\'s all I pay for. Bring the Turncoats back tomorrow.'],
      /* a named quarry's label carries its own article (critic 2026-12-13-fable: "Bring the The Rat King back tomorrow") */
      ['capped-named', false, false, { held: [held(5, 5, 'sewer_rat_king', 'millrace_sewer', 'rat_king', true)], paid_today: 3 },
        'That\'s three today, and three\'s all I pay for. Bring the Rat King back tomorrow.'],
    ];
    for (const [name, hunting, justPaid, section, want] of cases) {
      const tally = M.TS.tallyOf(characterOf({ tally: Object.assign(clone(TALLY), section) }));
      const got = M.TW.keeperSay(tally, hunting, justPaid);
      if (got !== want) fails.push('TW-14 [' + name + '] her window reads ' + JSON.stringify({ voice: got }));
    }
  }

  { // TW-15 the pure half of the once note: her answer's rows carry pick.kind (tally-intents.js boardRow), and sharedPieces reads that
    const both = M.TW.sharedPieces([{ pick: { kind: 'piece', item: 'adept_helmet', qty: 1 } }, { pick: { kind: 'piece', item: 'adept_helmet', qty: 1 } }, { pick: { kind: 'material', item: 'slime_gel', qty: 4 } }, { pick: { kind: 'material', item: 'slime_gel', qty: 4 } }]);
    if (both.size !== 1 || !both.has('adept_helmet')) fails.push('TW-15 sharedPieces over kind rows gives ' + JSON.stringify([...both]));
    /* ...and over her real answer, read by tally-intents.js tallyBoard (the 11-11 bug lived between the two) */
    const account = { server: { rpc: async () => ({ ok: true, status: 200, body: clone(BOARD), closed: false }) } };
    const board = await M.TI.tallyBoard(account, characterOf(TOWN));
    const fromBoard = board && board.ok ? M.TW.sharedPieces(board.board.filter((r) => !r.held)) : null;
    if (!fromBoard || fromBoard.size !== 1 || !fromBoard.has('adept_helmet')) fails.push('TW-15 sharedPieces over her answer gives ' + JSON.stringify(fromBoard && [...fromBoard]));
    const cuts = [M.TW.cutMarks(112, 200, false), M.TW.cutMarks(0, 25, false), M.TW.cutMarks(24, 25, false), M.TW.cutMarks(24, 25, true), M.TW.cutMarks(9, 25, false)].join();
    if (cuts !== '5,0,9,10,3') fails.push('TW-15 the marks cut ' + cuts);
    const now = Date.parse('2026-10-17T12:00:00Z');
    const reset = [M.TW.resetWords('2026-10-17T18:00:00Z', now), M.TW.resetWords('2026-10-17T12:20:00Z', now), M.TW.resetWords('2026-10-17T11:00:00Z', now), M.TW.resetWords(null, now)].join('|');
    if (reset !== '6h|20m||') fails.push('TW-15 the reset reads ' + reset);
    if (M.TW.keeperSay(null, false, false) !== '') fails.push('TW-15 with no tally she speaks');
    /* TW-19 (audit 2026-11-29 R-28): the once note names the piece two tasks share, and every board row says how long its count hunts,
       so 25 rats beside 200 wolves reads as two lengths of hunt, not random sizes */
    const once = M.TW.onceWords(new Set(['adept_helmet']));
    if (once !== 'First Completed Task Only: Adept Hat' || M.TW.onceWords(new Set()) !== '') fails.push('TW-19 the once note reads ' + JSON.stringify(once));
    /* ...and a held task that shares its piece says so in its own reward line (tutorial play 2026-12-28: three read "and Bronze Platelegs", one paid them) */
    const held = [M.TW.pickOnce({ kind: 'piece', item: 'adept_helmet', qty: 1 }, new Set(['adept_helmet'])), M.TW.pickOnce({ kind: 'piece', item: 'adept_helmet', qty: 1 }, new Set()), M.TW.pickOnce({ kind: 'material', item: 'slime_gel', qty: 4 }, new Set(['slime_gel']))].join('|');
    if (held !== 'an Adept Hat (first completed task only)|an Adept Hat|4 Slime Gel') fails.push('TW-19 a shared piece in a held task reads ' + JSON.stringify(held));
    const rats = M.TW.rowLevelParts({ task: 'cellar_giant_rats', bandMin: 1 }).join(' · '), poachers = M.TW.rowLevelParts({ task: 'glade_poachers', bandMin: 16 }).join(' · '),
      four = M.TW.rowLevelParts({ task: 'glade_poachers', bandMin: 16 }, { party: true }).join(' · ');
    if (rats !== 'Level 1, about 2m' || poachers !== 'Level 16, about 2h' || four !== 'Level 16, about 25m') fails.push('TW-19 the rows read ' + JSON.stringify([rats, poachers, four]));
    /* a half hour as every other screen writes it, never "1.5h" */
    const king = M.TW.rowLevelParts({ task: 'sewer_rat_king', bandMin: 5 }).join(' · ');
    if (king !== 'Level 5, about 1h 30m') fails.push('TW-19 an hour and a half reads ' + JSON.stringify(king));
  }

  { // TW-22 (1555, 2026-12-22): a task counted for a four says a time to a party and none to a hero alone, a paid cache is in her words, and
    // her board opens on the ground nearest the hero, daily board or not (played 2026-12-30: at Level 5 the one task in reach stood last of five)
    const row = { task: 'bellstone_deserters', bandMin: 24 }, alone = M.TW.rowLevelParts(row).join(' · '), four = M.TW.rowLevelParts(row, { party: true }).join(' · ');
    if (alone !== 'Level 24' || four !== 'Level 24, about 30m') fails.push('TW-22 a four\'s task reads ' + JSON.stringify([alone, four]));
    const pay = (cache) => M.TW.keeperSay(Object.assign({}, M.TS.tallyOf(characterOf({ tally: clone(TALLY) })), { held: [], paidToday: 1, recent: [{ claim: 'c', at: null, task: 'glade_poachers', gold: 4900, item: 'steel_helm', qty: 1, pick: 'piece', cache }] }), false, true, null, []);
    if (pay('cache_mosslight_glade') !== "There you go, 4,900 gp, a Steel Helm and a Poacher's Sack. Want another task?" || pay(null) !== 'There you go, 4,900 gp and a Steel Helm. Want another?') fails.push('TW-22 her pay line reads ' + JSON.stringify([pay('cache_mosslight_glade'), pay(null)]));
    const rows = [{ task: 'a', bandMin: 5 }, { task: 'b', bandMin: 24 }, { task: 'c', bandMin: 16 }], young = [{ task: 'a', bandMin: 8 }, { task: 'b', bandMin: 12 }, { task: 'c', bandMin: 5 }], at = (level, list = rows) => M.TW.foldBoard(list, level).near.map((r) => r.task).join('');
/* 2340: what the bag had no room for, named; a pay she could not make says both are full; the reader keeps only the pay's own ids */
    const sent = (stored, cache = 'cache_mosslight_glade') => { const row = { claim: 'c', at: null, task: 'glade_poachers', gold: 4900, item: 'steel_helm', qty: 1, pick: 'piece', cache, stored };
      const tl = M.TS.parseTally(Object.assign(clone(TALLY), { held: [], paid_today: 1, recent: [row] })); return M.TW.keeperSay(tl, false, true); };
    const told = [sent(['steel_helm', 'cache_mosslight_glade']), sent(['cache_mosslight_glade']), sent(['steel_helm'], null), sent(['not_paid'], null)];
    if (JSON.stringify(told) !== JSON.stringify(["There you go, 4,900 gp. Your bag was full, so I sent a Steel Helm and a Poacher's Sack to Storage.", "There you go, 4,900 gp and a Steel Helm. Your bag was full, so I sent a Poacher's Sack to Storage.",
      'There you go, 4,900 gp. Your bag was full, so I sent a Steel Helm to Storage.', 'There you go, 4,900 gp and a Steel Helm. Want another?'])) fails.push('TW-22 a pay sent to Storage reads ' + JSON.stringify(told));
    /* ...and the notice names it too, its press opening Storage; a pay the bag took whole keeps the kind's own press (the Inventory) */
    const lineOf = (stored) => M.TA.tallyPaidLines(characterOf({ tally: Object.assign(clone(TALLY), { recent: [{ claim: 'c', at: null, task: 'glade_poachers', gold: 4900, item: 'steel_helm', qty: 1, pick: 'piece', stored }] }) }), 'Brask')[0];
    const [went, stayed] = [lineOf(['steel_helm']), lineOf([])];
    if (!/ Sent to Storage: a Steel Helm\.$/.test(went.text) || went.action !== 'storage' || went.button !== 'Open Storage' || /Storage/.test(stayed.text) || 'action' in stayed) fails.push('TW-22 the notice of a pay sent to Storage reads ' + JSON.stringify([went, stayed]));
    if (at(16) !== 'cab' || at(5, young) !== 'cab') fails.push('TW-22 the board\'s order reads ' + JSON.stringify([at(16), at(5, young)]));
  }

  { // TW-21 (critic 1, 2026-12-13): F8, her day's pay used up says "paid after reset" on every board row, on a done entry and in the HUD, as
    // her header's "resets in 2 h" does (never "tomorrow" beside it); F21, a task far above the hero's Level (the Hunts list's rule) says so
    const capped = M.TS.tallyOf(characterOf({ tally: Object.assign(clone(TALLY), { paid_today: 3 }) }));
    const open = M.TS.tallyOf(characterOf({ tally: clone(TALLY) }));
    /* said once, over her board (Tyler 2026-12-19, say it once), while a Take is still open to this hero */
    const take = [capped, open].map((x) => M.TW.takeWhyOf(Object.assign({}, x, { weight: 'heavy', held: [] }), false, null));
    if (take[0] !== 'Daily paid task limit reached. Tasks pay again after the daily reset.' || take[1] !== '') fails.push('TW-21 over a capped day\'s board reads ' + JSON.stringify(take));
    /* what a new task would get of today's pay (playtest loop 11): the last one said, then none; the lesson held counts for nothing */
    const h = (task) => ({ task }), say = (held, paidToday) => M.TW.takeWhyOf(Object.assign({}, open, { weight: 'heavy', held, paidToday }), false, null);
    const spent = [say([h('glade_poachers')], 1), say([h('glade_poachers')], 2), say([h('cellar_giant_rats')], 2), say([h('cellar_giant_rats')], 1)];
    if (spent[0] !== 'You can take 1 more paid task today.' || !/^All three paid tasks taken today/.test(spent[1]) || spent[2] !== spent[0] || spent[3] !== '') fails.push('TW-21 today\'s last pay reads ' + JSON.stringify(spent));
    const done = capped.held.find((h) => h.done);
    const hud = M.TS.waitWords(capped, done, false, Date.parse('2025-10-17T16:00:00Z'));
    if (hud !== 'Tamsin pays for 3 tasks a day, so this one\'s paid after the reset in 2h.') fails.push('TW-21 the HUD reads ' + JSON.stringify(hud));
    /* the HUD's row says done itself, so the line under it never opens with that word again, in any of the three languages */
    for (const [lang, link] of M.LINKS) for (const [k, line] of Object.entries(link)) {
      if (/^done_/.test(k) && /^(Done|Concluída|Gotowe)\./.test(line)) fails.push('TW-6 the line under a done row says it twice (' + lang + '): ' + JSON.stringify(line));
    }
    const far = [M.TW.farAbove({ bandMin: 85 }, 7), M.TW.farAbove({ bandMin: 16 }, 7), M.TW.farAbove({ bandMin: 85 }, null), M.TW.farAbove({ bandMin: null }, 7)];
    const farRow = M.TW.rowLevelParts({ task: 'cellar_giant_rats', bandMin: 85 }, { level: 7 }).join(' · ');
    if (JSON.stringify(far) !== '[true,false,false,false]' || farRow !== 'Level 85, about 2m · Far Above Level') fails.push('TW-21 far above reads ' + JSON.stringify([far, farRow]));
  }

  { // TW-17 the pure half: a creature in the head set has a face, one the set lacks has none (the entry then draws no well and no broken image)
    const f = M.TW.faceOf;
    if (f('gray_wolf')?.src !== 'assets/icons-bundle/pixel/heads/gray_wolf.png' || f('farmhand') === null || f('not_a_creature') !== null || f(undefined) !== null) fails.push('TW-17 faceOf reads ' + JSON.stringify([f('gray_wolf'), f('not_a_creature')]));
  }

  { // TW-23 THE DAY ENDS UNDER A HERO IN TOWN (played 2026-12-23: 3 of 3 paid, a fourth task done, the page left open over the reset: no pay until a
    // reload): past the server's `day_ends_at` the hero is read again, spread, never in a hunt, slower each time, and no more once a new day is named
    const END = Date.parse(TALLY.day_ends_at);
    const heroAt = (sections, receivedAt) => { const e = Object.assign(clone(BASE_ENV), clone(sections)), st = { server: END - 60000, mono: 50000, loads: 0, e };
      st.cs = { slot: 0, status: 'ready', receivedAt, read: (k) => e[k], serverNow: () => st.server, now: () => st.mono, load: async () => { st.loads++; } };
      st.go = async (ms) => { st.server += ms; st.mono += ms; const asked = M.TP.settleNewDay(st.cs); for (let i = 0; i < 6; i++) await Promise.resolve(); return asked; };
      return st; };
    const h = heroAt(TOWN, 4000);
    if (await h.go(0) || await h.go(60500)) fails.push('TW-23 the hero was read again before the day ended');
    if (await h.go(4000)) fails.push('TW-23 every open page asks in the reset\'s first second (no spread)');
    if (!(await h.go(1000)) || h.loads !== 1) fails.push('TW-23 the day ended and the hero in town was never read again');
    let asks = 0;
    for (let i = 0; i < 4 * 60; i++) if (await h.go(250)) asks++;
    if (asks < 1 || asks > 4) fails.push('TW-23 with yesterday still named, a minute asked ' + asks + ' times (want 1 to 4)');
    h.e.tally = Object.assign(clone(TALLY), { paid_today: 0, day_ends_at: '2025-10-18T18:00:00.000Z' });
    const before = h.loads;
    for (let i = 0; i < 4 * 60; i++) await h.go(250);
    if (h.loads !== before) fails.push('TW-23 a new day was named and the hero is still read again');
    const out = heroAt({ tally: TALLY }, 0), none = heroAt(Object.assign(clone(TOWN), { tally: null }), 0);
    if (await out.go(120000)) fails.push('TW-23 a hero in a hunt was read again (its own answers bring the day)');
    if (await none.go(120000)) fails.push('TW-23 a hero with no tally section was read again');
  }

  /* TW-23 (played 2026-12-30 at 1280x720): only the lesson's own Take lets the page move, so the task it took and its reward stay in sight */
  if (!/sc\.hold = el\.hasAttribute\('data-coach-ring'\) \? null : holdNext\(el\);/.test(readFileSync(join(base, 'src/shell/windows/tally.js'), 'utf8'))) fails.push('TW-23 the lesson\'s Take holds the board under the pointer and hides the task it took');

  { // TW-24 (2026-12-23): the first task is the game's own gift, so its leaving with the Mill Cellar goes unsaid, whatever her board's answer lists
    const outgrew = Object.assign(clone(BOARD), { released: [{ task: 'cellar_giant_rats', hunt: 'mill_cellar', at: '2025-10-17T11:50:00.000Z' }] });
    const answer = /** @type {any} */ (await M.TI.tallyBoard({ server: { rpc: async () => ({ ok: true, status: 200, body: outgrew, closed: false }) } }, characterOf(TOWN)));
    const empty = M.TS.tallyOf(characterOf({ tally: Object.assign(clone(TALLY), { held: [], paid_today: 0, recent: [] }) }));
    const say = /** @type {any} */ (M.TW.keeperSay), said = say(empty, false, false, false, answer && answer.released);
    if (!answer || !answer.ok || !/^Board's full of work/.test(said)) fails.push('TW-24 once the first task went with the Cellar she says ' + JSON.stringify(said));
  }

  { // TW-28 (Tyler 2026-12-23): in the Call Out room of a task's boss each fight won counts for it, so the hunt bar, the Tally and the new UI's strip say so there; a
    //       task on another monster of his ground, or on another ground, does not count in the room
    const held = [{ place: 1, task: 'sewer_rat_king', hunt: 'millrace_sewer', monster: 'rat_king', kills: 2, target: 5, keep: false, done: false, done_at: null, wait: null },
      { place: 2, task: 'warrens_goblin_diggers', hunt: 'coppercap_warrens', monster: 'goblin_digger', kills: 3, target: 30, keep: false, done: false, done_at: null, wait: null }];
    const [king, digger] = held.map((h) => M.TS.parseTally(Object.assign(clone(TALLY), { held: [h] })).held[0]);
    const inHunt = (rows, huntId) => characterOf({ tally: Object.assign(clone(TALLY), { held: rows }), hunt: Object.assign(clone(BASE_ENV.hunt), { hunt_id: huntId, ended: null }) });
    const counts = ['millrace_sewer', 'millrace_sewer_called', 'coppercap_warrens_called', 'mill_cellar'].map((h) => [M.TS.countsIn(king, h), M.TS.countsIn(digger, h)]);
    if (JSON.stringify(counts) !== '[[true,false],[true,false],[false,false],[false,false]]') fails.push('TW-28 what counts where reads ' + JSON.stringify(counts));
    const bar = M.BAR.taskLine(inHunt(held, 'millrace_sewer_called'), 'millrace_sewer_called');
    if (bar !== 'The Rat King 2 of 5') fails.push('TW-28 the bar of his room reads ' + JSON.stringify(bar));
    if (M.TH.tallyInBar([king], { huntId: 'millrace_sewer_called', ended: null }) !== true || M.TH.tallyInBar([digger], { huntId: 'coppercap_warrens_called', ended: null }) !== false) fails.push('TW-28 the Tally says the bar\'s task again, or hides one the room does not count');
    const strip = [[held[0], 'millrace_sewer_called'], [held[1], 'coppercap_warrens_called']].map(([row, h]) => /hk-strip"[^>]*><i style="width:(\d+)%/.exec(M.IT.tasksIconHtml({ character: inHunt([row], h), peers: () => [] })));
    if (!strip[0] || strip[0][1] !== '40' || strip[1]) fails.push('TW-28 the new UI\'s strip reads ' + JSON.stringify(strip.map((x) => x && x[1])));
  }

  { // TW-7 FAIL SAFE: with no tally section nothing is read, so nothing is drawn or taken, and she says nothing
    const none = M.TS.tallyOf(characterOf({ tally: null }));
    if (none !== null) fails.push('TW-7 tallies were invented: ' + JSON.stringify(none));
    if (M.TW.keeperSay(none, false, false) !== '') fails.push('TW-7 she speaks with no tally from the server');
  }
  return fails;
}

/* The twelve mutants of tests/tally-window.mjs planted where no page is needed, moved here verbatim (lane/c-rules-in-node 2026-11-20).
   Each is caught by the rule the page's verdict named for it on nightly 44730692384. */
const MUTANTS = [
  ['the lesson\'s Take hides the task it took', 'src/shell/windows/tally.js', "el.hasAttribute('data-coach-ring') ? null : holdNext(el)", 'holdNext(el)'],
  ['Abandon leaves the task on the other heroes', 'src/shell/windows/tally.js', '  for (const o of (peers || []).filter(holds)) {', '  for (const o of [].filter(holds)) {'],
  ['a held lesson counts against the day\'s pays', 'src/shell/windows/tally.js', 'tally.held.filter((x) => x.task !== TALLY_TASKS[0].id).length', 'tally.held.length'],
  ['the last pay of the day is not said', 'src/shell/windows/tally.js', "left === 1 && tally.held.length ? t('tally.board_last') : ''", "''"],
  /* TW-9 and TW-18: the source and stylesheet scans */
  ['her first line is the riddle again', 'src/data/text/tally.js', "say_first: 'Rats took over my mill, so now I pay people to hunt. Take a task, do it, and come back for your pay.',",
    "say_first: 'Bring me your half of the stick when the count is done, and I pay. Coin, and a piece for your back.',"],
  ['a CSS content draws a separator again', 'src/styles/windows.css', '.hw-hunt-sep { font-weight: 400; color: var(--ink-3); }', ".hw-hunt-sep { font-weight: 400; color: var(--ink-3); }\n.hw-hunt-fit:not(:empty)::before { content: ' · '; }"],
  /* TW-1, TW-6, TW-3: the marks, the HUD line, Take's body */
  ['the marks cut a stroke ahead of the count', 'src/shell/windows/tally.js', "Math.floor((kills / target) * marks)", "Math.ceil((kills / target) * marks)"],
  ['the HUD shows one more kill than the server', 'src/session/tally-sections.js', ": t('link.tally')) + ' ' + h.kills + '/' + h.target;", ": t('link.tally')) + ' ' + (h.kills + 1) + '/' + h.target;"],
  ['take carries a count', 'src/session/tally-intents.js', "{ p_slot: cs.slot, p_task: task, p_weight: weight == null ? null : weight, p_idem: newIdem() }", "{ p_slot: cs.slot, p_task: task, p_weight: weight == null ? null : weight, p_count: 1, p_idem: newIdem() }"],
  /* TW-13 a first visit (fresh-account play 11-13) */
  ['the weight that suits is said twice', 'src/shell/windows/tally.js', "  if (!tally.weight) return suggest ? '' : t('tally.no_weight');", "  if (!tally.weight) return suggest ? suggest.words : t('tally.no_weight');"],
  ['a first Take guesses with nothing to go on', 'src/shell/windows/tally.js', "const weight = wears || suitedWeight(role, ITEMS[(worn || {}).weapon]);", "const weight = wears || suitedWeight(role, ITEMS[(worn || {}).weapon]) || 'heavy';"],
  /* TW-14: her line per state (mocks 2026-11-11) */
  ['her line counts one kill more than the server', 'src/shell/windows/tally.js', "{ down: whole(open.kills), left: whole(open.target - open.kills) }", "{ down: whole(open.kills + 1), left: whole(open.target - open.kills - 1) }"],
  ['her line is the same in every state', 'src/shell/windows/tally.js', "  const capped = tally.paidToday >= tally.perDay;\n  const done = tally.held.find((h) => h.done);", "  return t('tally.say_none');\n  const capped = tally.paidToday >= tally.perDay;\n  const done = tally.held.find((h) => h.done);"],
  /* TW-24: nothing held, and the first task gone with the Cellar */
  ['with nothing held she tells her story again', 'src/shell/windows/tally.js', "'tally.say_first' : 'tally.say_none'", "'tally.say_first' : 'tally.say_first'"],
  /* TW-15, TW-17: the once note's reader and the creature's head */
  ['the weight that suits stays English', 'src/shell/windows/tally.js', 'const said = lower(weightWord(weight));', 'const said = weight;'],
  ['sharedPieces reads pick.pick again (the 11-11 bug)', 'src/shell/windows/tally.js', "if (!r.pick || r.pick.kind !== 'piece') continue;", "if (!r.pick || r.pick.pick !== 'piece') continue;"],
  ['a held task promises a piece another held task takes', 'src/shell/windows/tally.js', '&& once && once.has(pick.item) ?', '&& false ?'],
  ['a creature with no head still gets a head path', 'src/shell/windows/tally.js', '  const src = headPathFor(monster);', "  const src = headPathFor(monster) || 'assets/icons-bundle/pixel/heads/' + monster + '.png';"],
  /* TW-22: the daily board */
  ['her pay line forgets Storage', 'src/shell/windows/tally.js', "if (justPaid && paid && (paid.stored || []).length) return paidStoredSay(paid);", ''],
  ['the notice of a pay in Storage opens the Inventory', 'src/shell/tally-asks.js', ", action: 'storage', button: t('away.needs_open_storage') }", ' }'],
  ['her pay line forgets the cache', 'src/shell/windows/tally.js', "paid.cache ? 'tally.say_paid_cache' : 'tally.say_paid'", "'tally.say_paid'"],
  ['the board stands in no order of Levels', 'src/shell/windows/tally.js', '  open.sort((a, b) => at(a) - at(b));', ''],
  ['a hero alone reads a four\'s time', 'src/shell/windows/tally.js', "const time = four ? (o.party ? ", "const time = four ? (true ? "],
  /* TW-23: the day that ends under an open page */
  ['a day that ended is never read again', 'src/session/town-poll.js', 'serverNow < ends + DAY_SLACK_MS) return false;', 'true) return false;'],
  ['every page asks in the reset\'s first second', 'src/session/town-poll.js', '% DAY_SPREAD_MS) return false;', '* 0) return false;'],
  ['a hero in a hunt is read again at the reset', 'src/session/town-poll.js', '  if (h && !h.ended) return false;\n', ''],
  ['an ended day is read four times a second', 'src/session/town-poll.js', 'now - a.at < Math.min(JOB_WAIT_MAX_MS, SESSION_CONFIG.townPollMs * a.n)', 'now - a.at < 0'],
  /* TW-28: the Call Out room */
  ['a called fight reads as counting for nothing', 'src/session/tally-sections.js', '(!!call && call.from === x.hunt && call.of === x.monster)', 'false'],
  ['every task on his ground counts in his room', 'src/session/tally-sections.js', ' && call.of === x.monster', ''],
  /* TW-7: fail safe */
  ['the reader invents a tally', 'src/session/tally-sections.js', "  if (!isObj(raw)) return null;\n  const had", "  if (!isObj(raw)) raw = { held: [], paid_today: 0, per_day: 3, held_max: 3, order: [] };\n  const had"],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/tally-window-pure.mjs', pure, mutants: MUTANTS,
  green: 'the tally\'s pure rules hold (TW-9, TW-18, TW-1, TW-6, TW-3, TW-14, TW-13, TW-15, TW-21, TW-23, TW-24, TW-28, TW-17, TW-7)' })
  .then((code) => process.exit(code));
