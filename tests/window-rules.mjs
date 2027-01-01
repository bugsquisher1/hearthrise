#!/usr/bin/env node
// ci-step: in-page-63 | Window rules - every window opened, read and pressed, on a desktop and a phone
// ci-run: node tests/window-rules.mjs
// ci-run: node tools/mutant-gate.mjs node tests/window-rules.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// tests/window-rules.mjs — THE DESIGN RULES, HELD ON THE SCREEN (docs/DESIGN_STANDARDS.md §3; Tyler 2026-12-20: "it's not just the language it's also how
// you implement some of the UI/UX and design").
//
//   node tests/window-rules.mjs [--only shop,farm]   the gate, in the real game (tools/qa/local-world.mjs, Node 23.6+)
//   node tests/window-rules.mjs --write                           the density baseline, from this tree (say in the commit what grew and why)
//   node tests/window-rules.mjs --mutate                          every rule goes red on a defect planted in a real window, and green without it
//
// A NEW HERO, then a settled one (tools/qa/settled-hero.mjs), opens every window and every tab of it at 1440×900 and 844×390 (tests/_window-rules-page.mjs):
//   one-gold        at most one gold press that works: one next step
//   headline        the window says what it is
//   details-closed  what is tucked away starts tucked away
//   said-twice      no sentence stands on the screen twice
//   plain words     tests/plain-words.mjs's rules on the lines AS DRAWN, where pieces that each pass are strung into one that doesn't
//   value-sentence  no label and value row holds a sentence where its value belongs (owner, 2026-12-23)
//   broken-line     no line with a part that came out empty or raw: "Makes 20 . Takes", {count}, undefined, "Done. · Reward"
//   cut-text        no words cut off with no way to read the rest
//   small-type      nothing under 12 px
//   on-screen       the window is all on the glass · sideways: nothing in it scrolls sideways but a strip of tabs · hidden-row: no list folds a row away over an empty strip · covered: no press lies under another
//   dead-press      each kind of press, pressed once: something moves, opens, asks or answers within 1.2 s
//   density         words + numbers + 3 × presses as it opens stays near its baseline: a window may not quietly fill up again. A number
//                   counts as one word, no more (HEARTHRISE-LANGUAGE-GUIDE.md §2: a labeled value replaces a sentence, so rows must not read as filling up)
// A CREATURE'S PAGE opens only from a link, so no walk of the icons reads one: for every item with three uses or more (Bones, Grave Dust), the page of
// a creature that drops it (a phone, the older windows) or its own page in the Book (a computer) is opened and must show every use.
// NOT JUDGED HERE: whether it looks good or reads well. That is docs/QUALITY_CHECKLIST.md's self-review and tests/read-receipts.mjs. Not covered: windows as
// they stand mid-hunt, in a party or a clan, a press whose words say sign out, delete or reload, Portuguese and Polish on screen.
// Exit: 0 green · 1 a rule broke · 2 harness error.
// mutant-anchors: none — every mutant is planted in the open page
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { settleHero } from '../tools/qa/settled-hero.mjs';
import { SHELL_WINDOWS } from '../src/data/shell-windows.js';
import { readWindows } from './_window-rules-page.mjs';
import { winDrawn } from './_client-harness.mjs';
import { judge, owedTexts, valueSentence, SCREEN_RULES } from './plain-words.mjs';
import { MONSTERS } from '../src/data/monsters.js';
import { isMet, monsterFactsOf } from '../src/shell/monster-facts.js';
import { usePlaces } from '../src/shell/item-lore.js';
import { factsTarget, gotoKey } from '../src/shell/goto.js';

const OWED_TEXTS = await owedTexts();   // lines CLAUDE.md §11 found and an overhaul lane owes a re-word (plain-words OWED): not red on screen either

const BASE = new URL('./window-rules.baseline.json', import.meta.url);
const argv = process.argv.slice(2), opt = (n) => { const i = argv.indexOf(n); return i < 0 ? '' : argv[i + 1]; };
const SIZES = /** @type {const} */ ([['desktop', 1440, 900], ['phone', 844, 390]]);
/* excused only in some runs, so never called stale: Tower once a press of the walk has changed the plan, Chat once a crier's random pick
   (src/shell/town-criers.js pickCry) falls on a line that says "I" */
const SOME_RUNS = new Set(['details-closed tower', 'i-voice chat']);
const LEAVES = 'sign.?out|delete|wipe|reset|reload';   // a press that ends the walk
const only = opt('--only') ? opt('--only').split(',') : null;
const IDS = SHELL_WINDOWS.map((w) => w.id).filter((id) => !only || only.includes(id));

/* A hit that is right as it stands: "<rule> <window or window/tab>": why. A row that excuses nothing is red (a whole walk only). */
const ALLOW = Object.freeze({
  'i-voice tally': 'Tamsin\'s own words on her board: a character may say "I" (HEARTHRISE-LANGUAGE-GUIDE.md §2 rule 10). A drawn line has no key; plain-words still holds every other line of the window by its key',
  'i-voice faction-join': 'Ellie and Venn in their own words: a character may say "I"',
  'i-voice chat': 'The town criers in their own words (src/data/text/criers.js: the smith, Tamsin at her board): a character may say "I". plain-words holds every other line of Chat by its key',
  'we-voice faction-join': 'Venn speaks for the company in the faction\'s own words: a character in the world, the narrative voice (CLAUDE.md §11; plain-words ALLOW)',
  'said-twice hunts/loot': 'the label of the second row of each find\'s own block (its odds at the first and the deepest Depth): one label, other numbers beside it, as Per Kill above it is',
  'i-voice havora/tavern': 'The tavern\'s keeper in her own words: a character may say "I"',
  'second-person hunt-party': 'the banner over the player\'s own heroes, where the others carry their players\' names',
  'said-twice credits': 'one row a font: each names its own license and its own authors, as the licenses ask',
  'details-closed tower': 'the plan for when the hunt ends opens itself when it is more than waiting in town: a yard\'s fee is gold, never folded away (DESIGN_STANDARDS 3)',
});

/* ...and where a row is for one line of its window, that line: any other hit of its rule there is still one. */
const ONLY_LINE = Object.freeze({ 'said-twice hunts/loot': /^\d+ times: "At Depth \d+ and \d+"$/ });
/** The ALLOW row that excuses this hit, or undefined. Pure. */
const excuse = (rule, view, what) => [rule + ' ' + view, rule + ' ' + view.split('/')[0]].find((k) => ALLOW[k] && (!ONLY_LINE[k] || ONLY_LINE[k].test(what)));

/** The pages of the items with three uses or more, each of which must be said: { id, link, uses }. The older windows say an item's uses on its creature's own page
 *  (`old`), in monster-facts' words; the Book on the item's, a line for each job, house and tempering that spends it. */
const longUses = (old) => {
  const seen = new Set(), pages = new Map();
  for (const m of Object.keys(MONSTERS).filter(isMet)) for (const d of monsterFactsOf(m).drops) {
    if (d.uses.length < 3 || seen.has(d.id)) continue;
    seen.add(d.id);
    const link = old ? gotoKey(factsTarget(m)) : gotoKey({ win: 'wiki', tab: 'items', find: d.id });
    const uses = old ? d.uses.map((u) => u.words) : usePlaces(d.id).filter((p) => p.place && ['job', 'house', 'temper'].includes(p.place.kind)).map((p) => p.words);
    if (uses.length) pages.set(link, [...(pages.get(link) || []), ...uses]);
  }
  return [...pages].map(([link, uses]) => ({ id: old ? 'monster' : 'wiki', link, uses }));
};

/** Over its baseline by more than a short line and a press? Pure. */
export const tooDense = (score, was) => was === undefined || score > was * 1.15 + 10;

const t0 = Date.now(), took = () => Math.round((Date.now() - t0) / 1000) + ' s';
const world = await openWorld({ tickMs: false });
let code = 0;
try {
  const sql = async (q, a) => (await world.db.query(q, a)).rows;
  /* a computer draws the new windows; a phone, all touch, still draws the older ones */
  const seat = (width, height) => world.play({ account: 'settled', viewport: { width, height }, touch: width < 1000 });
  let p = await seat(1440, 900);
  const read = async (o) => {
    await p.page.evaluate('window.__winDrawn = ' + winDrawn);
    return p.page.evaluate(readWindows, { ids: IDS, skip: LEAVES, ...o });
  };
  const town = async () => {
    await p.reload();
    const play = await p.page.$('[data-app="play"][data-slot="0"]');
    if (play) await play.click();
    await p.page.waitForSelector('.hs-launchers');
    await p.page.waitForTimeout(2000);
  };
  if (argv.includes('--mutate')) { await settleHero(p, sql); await town(); code = await mutate(read); } else {
    const walks = [];
    await settleHero(p, sql, async () => {
      await p.page.waitForSelector('.hs-launchers');
      await p.page.waitForTimeout(1500);
      walks.push(['new hero', await read({})]);
    });
    await town();
    console.log('a new hero read, the settled one standing in town: ' + took());
    for (const [size, width, height] of SIZES) {
      if (size === 'phone') { await p.page.context().close(); p = await seat(width, height); }
      await town();   // each size from a fresh page: no tab left open
      /* a town crier speaks when and what chance picks, so Chat is scored without them; the first and the last walk read them */
      await p.page.evaluate(() => { const s = new CSSStyleSheet(); s.replaceSync('.hc-line.is-npc { display: none !important; }'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, s]; });
      walks.push([size, await read({})]);
      if (IDS.includes('monster')) walks.push([size + ' creature', await creatures(read, size === 'phone')]);
      console.log(size + ' read: ' + took());
    }
    /* the presses last: one may put the heroes in a party or leave a tab open, and the scores above are of the account as it was settled */
    await p.page.context().close(); p = await seat(1440, 900);
    await town();
    walks.push(['pressed', await read({ press: true })]);
    console.log('every press pressed: ' + took());
    code = gate(walks);
  }
} catch (e) { console.error('window-rules harness error:', e && e.stack || e); code = 2; } finally { await world.close().catch(() => {}); }
process.exit(code);

/* the creatures' pages with the longest rows, each showing every use its rows name: a page that opened empty would prove nothing */
async function creatures(read, old) {
  const pages = longUses(old), r = await read({ ids: [], links: pages });
  if (!pages.length) throw new Error('no creature drops an item with three uses: this walk reads nothing');
  for (const p of pages) {
    const v = r.views.find((x) => x.view === p.link.split('|').filter(Boolean).join('/')), lines = v ? v.lines.join('\n') : '';
    for (const u of p.uses) if (!lines.includes(u)) throw new Error('the page ' + p.link + ' does not say ' + JSON.stringify(u) + (v ? '' : ' (it did not open)'));
  }
  return r;
}

function gate(walks) {
  const base = argv.includes('--write') ? {} : JSON.parse(readFileSync(BASE, 'utf8'));
  const used = new Set(), out = new Map();
  let views = 0, pressed = 0;
  const hit = (size, view, rule, what) => {
    const key = excuse(rule, view, what);
    if (key) { used.add(key); return; }
    const line = rule.padEnd(15) + view + '  ' + what;
    out.set(line, [...(out.get(line) || []), size]);
  };
  for (const [size, r] of walks) {
    const aside = size === 'new hero' || size === 'pressed' || size.endsWith(' creature');   // walks with no baseline of their own
    if (!r.views.length || (!aside && !only && r.views.length < 50)) throw new Error(size + ': only ' + r.views.length + ' windows opened');
    views += r.views.length; pressed += r.pressed;
    const told = new Set();
    for (const v of r.views) {
      for (const h of v.hits) hit(size, v.view, h.rule, h.what);
      for (const h of judge(v.lines.filter((l) => !told.has(l) && !OWED_TEXTS.has(l.trim())).map((text) => ({ lang: 'en', id: v.view, text })), {}, {}, SCREEN_RULES)) hit(size, v.view, h.rule, JSON.stringify(h.text));
      for (const [k, x] of v.rows) if (valueSentence(x)) hit(size, v.view, 'value-sentence', JSON.stringify(k + '   ' + x));
      v.lines.forEach((l) => told.add(l));
      if (aside) continue;
      if (only) console.log(`${size} ${v.view}: ${v.score} (${v.words} words, ${v.numbers} numbers, ${v.presses} presses), the baseline is ${(base[size] || {})[v.view] ?? 'not set'}`);
      if (argv.includes('--write')) (base[size] ??= {})[v.view] = v.score;
      else if (!only && tooDense(v.score, (base[size] || {})[v.view])) {
        console.log('  what ' + size + ' ' + v.view + ' says: ' + v.lines.join(' / ').slice(0, 3000));   // 193 for 158 once in three runs, and its own answer did not say of what (52732340734)
        hit(size, v.view, 'density', `scores ${v.score}, the baseline is ${(base[size] || {})[v.view] ?? 'not set (--write)'}: put the rest behind Details, or cut it`);
      }
    }
  }
  if (!only) for (const k of Object.keys(ALLOW)) if (!used.has(k) && !SOME_RUNS.has(k)) out.set('stale-allow    ' + k + '  excuses nothing: drop the row', []);
  if (argv.includes('--write')) { writeFileSync(BASE, JSON.stringify(base, null, 1) + '\n'); console.log('window-rules: baseline written'); }
  for (const [line, sizes] of out) console.log('  ' + line.slice(0, 260) + '  (' + sizes.join(', ') + ')');
  console.log(`window-rules: ${views} views read, ${pressed} presses pressed, ${out.size} hit(s), ${took()}`);
  return out.size ? 1 : 0;
}

/* each defect planted in an open window of the real game */
async function mutate(read) {
  const add = (html) => ({ html });
  const PLANTS = /** @type {[string, { html?: string, css?: string, blank?: string }][]} */ ([
    ['one-gold', add('<button class="hh-tool is-primary">Buy</button><button class="hh-tool is-primary">Sell</button>')],
    ['headline', { blank: '.hs-win-title, [data-hs-title], h1, h2' }],
    ['details-closed', add('<details open><summary>Details</summary><p>The rest</p></details>')],
    ['said-twice', add('<p>Rats took over my mill last week.</p><p>Rats took over my mill last week.</p>')],
    ['dot-chain', add('<p><span>Party came home</span><span> · 3 heroes</span><span> · No XP lost</span></p>')],
    ['value-sentence', add('<dl><dt>Surge</dt><dd>6.7% of your spells, abilities and heals land half again as hard</dd></dl>')],
    ['value-sentence', add('<div class="ik-row"><span>Heavy Armor</span><b>It adds max HP and absorbs part of each blow</b></div>')],
    ['broken-line', add('<p>Makes 20 . Takes 3 h</p>')],
    ['broken-line', add('<p>Done. She pays after the reset. · Reward: 780 gp</p>')],
    ['cut-text', add('<p data-css="width:60px;overflow:hidden;white-space:nowrap">A long line nobody can finish reading</p>')],
    ['small-type', add('<p data-css="font-size:9px">The small print</p>')],
    ['on-screen', { css: 'position:fixed;left:-300px;top:0' }],
    ['sideways', add('<div data-css="width:120px;overflow-x:auto"><div data-css="width:600px">Wide as a barn</div></div>')],
    ['hidden-row', add('<div><div data-css="height:60px;overflow-y:auto"><div data-css="height:200px">The boss stands below</div></div><p data-css="margin:100px 0 0">Enter</p></div>')],
    ['covered', add('<div data-css="position:relative;height:60px"><button data-css="position:absolute;left:0;top:0;width:90px;height:40px">Buy</button><button data-css="position:absolute;left:0;top:0;width:90px;height:40px">Sell</button></div>')],
    ['dead-press', add('<button type="button" class="hh-tool">Nothing happens</button>')],
  ]);
  let bad = 0;
  const say = (ok, what) => { console.log((ok ? '  ok    ' : '  FAILED ') + what); if (!ok) bad++; };
  const rulesOf = (r) => new Set(r.views.flatMap((v) => [...v.hits.map((h) => h.rule), ...(v.rows.some((r) => valueSentence(r[1])) ? ['value-sentence'] : []), ...judge(v.lines.map((text) => ({ lang: 'en', id: v.view, text })), {}, {}, SCREEN_RULES).map((h) => h.rule)]));
  const clean = rulesOf(await read({ ids: ['chat'], plant: {} }));
  say(!clean.size, 'the window as it ships breaks no rule' + (clean.size ? ': ' + [...clean] : ''));
  for (const [rule, plant] of PLANTS) {
    const got = rulesOf(await read({ ids: ['chat'], plant, press: rule === 'dead-press' }));
    say(got.has(rule), rule + ' catches its planted defect' + (got.has(rule) ? '' : ', got: ' + [...got]));
  }
  /* the same words said by a town crier add nothing to how full Chat is; on any other line they do */
  const full = async (kind) => (await read({ ids: ['chat'], plant: add('<ol><li class="hc-line ' + kind + '">' + 'The mill wheel turns again. '.repeat(12) + '</li></ol>') })).views[0].score;
  const [crier, other] = [await full('is-npc'), await full('is-system')];
  say(other - crier >= 50, 'density leaves out a town crier\'s line and counts any other: ' + crier + ' and ' + other);
  say(tooDense(200, 120) && !tooDense(125, 120) && tooDense(5, undefined), 'density: 120 to 200 is red, 120 to 125 is not, a window with no baseline is red');
  say(!!excuse('said-twice', 'hunts/loot', '2 times: "At Depth 1 and 25"') && !excuse('said-twice', 'hunts/loot', '2 times: "Rats took over my mill last week."') && !!excuse('said-twice', 'credits', '2 times: "By the same hand as above."'),
    'the Loot tab may say its odds\' label twice and nothing else');
  console.log(bad ? `window-rules --mutate: ${bad} FAILED` : `window-rules --mutate: every planted defect caught, ${took()}`);
  return bad ? 1 : 0;
}
