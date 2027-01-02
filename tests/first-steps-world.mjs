#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/first-steps-world.mjs — THE EIGHT FIRST STEPS, PLAYED BY SOMEONE WHO PRESSES ONLY WHAT THE GAME POINTS AT.
//
//   node tests/first-steps-world.mjs [--weapons club,ranger] [--shots DIR] [--size 1440x900] [--locale pt-BR] [--trace] [--phone]
//   node tests/first-steps-world.mjs --selftest [--part 1/2] [--plant NAME]   the faults that once reached players, planted: each must go red
//                                                                       exit 0 green, 1 red, 2 harness
//
// Tyler, 2026-12-31: "i've told you to fix things for the tutorial over and over and when i look at it i see obvious mistakes". Every fault
// planted below shipped past checks that read the code. This one plays: tools/qa/local-world.mjs (the real play.html and engine, a
// brand-new account a weapon), and the player knows nothing: it reads the card, presses the control inside the gold ring, and waits.
//   FS-1  every press the card asks for is on the list of what that step may ask for (WAYS), and the card says the words of that button, or the name of that icon
//   FS-2  it can be seen (its opacity with every box around it), it is on the screen, nothing covers it (four of five points in it), it is not switched off, the gold ring is drawn, and the
//         card's own words can be read
//   FS-3  a second press on the same spot never hits something that costs the player (COSTS): what stands under the pointer is watched after every press
//   FS-4  every step pays on the FIRST press of Claim, exactly what src/data/quests.js says to each hero, and as much lands in the bag or Storage, whatever a hunt drops meanwhile; eight steps, in order, then First Steps Complete
//   FS-9  no step is finished before the player did what it asks (DOES)
//   FS-10 the card is back after a reload at every new step (every second weapon; the others never reload)
//   FS-11 a sealed Rare in the first Sewer hunt leads on to "Your First Rare" and out of it (SEALED: it is random by drops, so one weapon always gets one)
//   FS-5  the card is never quiet for long: outside a fight something to press comes within QUIET_S
//   FS-8  Tasks, Sound and the gold stand in the corner or beside the Hunt Analyzer, never in mid air in the first fight (played 2026-12-31)
//   FS-6  no console errors, nothing left the machine, and the server refuses nothing. Three answers are no refusal of a press: the town's own look round told "hunting" while a hunt is open,
//         Stop Job told "no_job" with no job left on that hero, and up to three plain reads in a play told 409 (the page re-reads the hero by itself)
//   FS-12 the first boss's card names an ability that interrupts (Tyler, 2026-12-25: "teach the interrupt mechanic on the boss"), and it was on the screen with nothing over it (BOSS: the first hunt is played at its own pace with those weapons, and with any on a small laptop)
//   FS-13 --phone: the phone screens under a finger, upright or sideways by --size: all of the above, no part of the card out of its frame or over another,
//         and a double tap on what opens a page never reaches what the page puts under the finger
//   FS-7  every starting weapon the game has is played by one of the runs named here
// ci-step: in-page-91 | The first day, played with a sword, axes, a club and a wand - all eight First Steps, pressing only what the game points at
// ci-run: node tests/first-steps-world.mjs --shots tests/first-steps-shots --weapons tank,dual_axes,club,mage
// ci-step: in-page-92 | The first day, played with a bow, a staff, a javelin and a scythe
// ci-run: node tests/first-steps-world.mjs --shots tests/first-steps-shots --weapons ranger,healer,javelin,scythe
// ci-step: in-page-93 | The first day, played with a grimoire and spirit blades, and on a small laptop in Portuguese and Polish
// ci-run: node tests/first-steps-world.mjs --shots tests/first-steps-shots --weapons grimoire,spirit_blades
// ci-run: node tests/first-steps-world.mjs --shots tests/first-steps-shots --size 1366x768 --locale pt-BR --weapons ranger
// ci-run: node tests/first-steps-world.mjs --shots tests/first-steps-shots --size 1366x768 --locale pl-PL --weapons mage
// ci-step: in-page-94 | The first day, with the faults that once got through planted (first half)
// ci-run: node tools/mutant-gate.mjs node tests/first-steps-world.mjs --selftest --part 1/2
// ci-step: in-page-95 | The first day, with the faults that once got through planted (second half)
// ci-run: node tools/mutant-gate.mjs node tests/first-steps-world.mjs --selftest --part 2/2
// ci-step: in-page-96 | The first day on the new phone screens, held upright and sideways
// ci-run: node tests/first-steps-world.mjs --phone --shots tests/first-steps-shots --size 393x659 --weapons dual_axes
// ci-run: node tests/first-steps-world.mjs --phone --shots tests/first-steps-shots --size 734x343 --weapons dual_axes,club
// ci-run: node tools/mutant-gate.mjs node tests/first-steps-world.mjs --phone --selftest
// mutant-anchors: none — --selftest plants its own faults in the page's files as they are served
//
// NOT CHECKED HERE, and why: words in the colour of what is behind them, a ring cut by its window's edge (both need a reading of the picture itself: Tyler and a fresh
// player look at those); today's phone layout (tests/phone-first-day.mjs); whether a card's words are TRUE of the game (tests/quests.mjs holds its numbers).
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { STARTER_SETS } from '../src/data/start-kit.js';
import { ABILITIES } from '../src/data/abilities.js';
import { QUEST_BY_ID } from '../src/data/quests.js';
import { KITS } from './_quest-kits.mjs';

const args = process.argv.slice(2);
const opt = (name, or = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const SHOTS = opt('--shots') ? resolvePath(opt('--shots')) : null, TRACE = args.includes('--trace'), LOCALE = opt('--locale', 'en-US'), PHONE = args.includes('--phone');
const [W, H] = opt('--size', PHONE ? '393x659' : '1440x900').split('x').map(Number);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

/* the eight steps as Tyler approved them (2026-12-28), written here and not read from the game's own table: a step lost there is red here */
const STEPS = ['mill_cellar', 'bar', 'sewer', 'talents', 'task', 'meal', 'gear', 'again'];
/* the first hunt at its own pace, to the boss: one weapon in each of the runs above (what the card says with the others: tests/quests.mjs Q-47) */
const BOSS = ['club', 'ranger', 'grimoire'], BOSS_BY_S = 240;
const STOPS = Object.values(ABILITIES).filter((a) => a.interrupts === true).map((a) => a.n);
const QUIET_S = 25, SEEN = 0.6, LONGEST_S = 480, WATCH_MS = 1600;
/* what a second press must never reach: the end of the tutorial, the end of a hunt, a thing thrown away or sold, All Heroes over the whole screen */
const COSTS = '[data-hs-act="quest-skip"], [data-hs-act="leave"], [data-hs-act="sell"], [data-hs-act="salvage"], [data-hs-act="sign-out"], [data-x="clear"], [data-hs-act="rr-all"], [data-hs-act="stop-jobs"], .rp-ups';

/* what each step may point at. `says`: the card must say its words, or its name where it is a picture (NAME below) */
const row = (sel, says = false) => ({ sel, says });
const CLAIM = row('.hs-coach-claim'), HUNTS = row('[data-hs-open="hunts"]', true), PLACES = row('[data-hs-group="town"]', true), START = '[data-hs-act="enter"]';
const SHUT = row(':is([data-hs-close], .hs-close)'), STOP = row('[data-hs-act="stop-jobs"]', true);
/* the found gear on the hunt report: a piece, Equip, Equip All, then out */
const REPORT = [row('[data-hs-win="hunt-summary"] [data-hs-act="rare-loot"]'), row('[data-hs-win="hunt-summary"] [data-hs-act="rare-don"]', true), row('[data-hs-win="hunt-summary"] [data-hs-act="rare-don-all"]', true)];
const WAYS = {
  mill_cellar: [HUNTS, row('[data-hs-win="hunts"] [data-hunt="mill_cellar"]:not(' + START + ')', true), row(START + '[data-hunt="mill_cellar"]', true), ...REPORT, SHUT, CLAIM],
  bar: [row('.hb-slot.is-empty'), row('[data-hs-win="configure-action"] [data-x="pick"][data-type="ability"]'), row('[data-hs-win="configure-action"] [data-x="save"]', true), CLAIM],
  sewer: [HUNTS, row('[data-hs-win="hunts"] [data-hunt="millrace_sewer"]:not(' + START + ')', true), row(START + '[data-hunt="millrace_sewer"]', true), row('[data-hs-act="leave"]', true), row('[data-hs-win="hunt-summary"] [data-hs-act="rare-home"]', true), ...REPORT, SHUT, CLAIM],
  talents: [row('[data-hs-open="talents"]', true), row('[data-hs-win="talents"] .itl-three'), row('[data-hs-win="talents"] [data-hs-act="tl-auto-on"]', true), CLAIM],
  task: [PLACES, row('[data-hs-open="tally"]', true), row('[data-hs-win="tally"] [data-hs-act="take"]', true), SHUT, CLAIM],
  meal: [row('[data-hs-open="skills-trade"]', true), row('[data-hs-win="skills-trade"] :is([data-hs-act="work-go"], .wk-start)', true), row('[data-hs-win="skills-trade"] .wk-tool[data-trade="cooking"]'), SHUT, CLAIM],
  gear: [PLACES, row('[data-hs-open="shop"]', true), row('[data-hs-win="shop"] [data-hs-act="outfit"]', true), row('[data-hs-win="shop"] [data-hs-act="confirm-yes"]'), SHUT, CLAIM],
  again: [HUNTS, STOP, row('[data-hs-win="hunts"] [data-hs-act="pick"]'), row(START, true), SHUT, CLAIM],
};

/* a phone's own way to the same places: the hero's face, Menu, the box over the bottom, and a page's list before its details */
const PHONE_WAYS = [row('.ph-face'), row('.ph-nav[data-win="menu"]'), row('.ph-strip [data-ph="open"]', true), row('.ph-strip :is([data-ph="leave"], [data-ph="go"])', true), row('[data-hs-win="skills-trade"] .wk-job'), row('[data-hs-win="hunt-summary"] .rr-back')];
if (PHONE) for (const step of STEPS) WAYS[step].push(...PHONE_WAYS);
/* what is wrong with the card as drawn: a part out of its frame, or its title, words and Claim over one another */
const CARD = `(() => { const c = [...document.querySelectorAll('.hs-pointer')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').at(-1); if (!c) return '';
  const R = (e) => e.getBoundingClientRect(), f = R(c), on = (q) => [...c.querySelectorAll(q)].filter((e) => e.getClientRects().length);
  for (const e of on('.hs-coach-title, .hs-coach-text, button, .hs-quest-pays')) { const r = R(e); if (r.bottom > f.bottom + 1 || r.right > f.right + 1 || r.top < f.top - 1 || r.left < f.left - 1) return e.className + ' stands out of the card'; }
  const t = on('.hs-coach-title, .hs-coach-text, .hs-coach-claim'); for (const a of t) for (const b of t) if (a !== b && !a.contains(b) && !b.contains(a) && Math.min(R(a).right, R(b).right) - Math.max(R(a).left, R(b).left) > 2 && Math.min(R(a).bottom, R(b).bottom) - Math.max(R(a).top, R(b).top) > 2) return a.className + ' lies over ' + b.className;
  return ''; })()`;

/* the press that IS the step: its Claim before that press means the step finished by itself */
const DOES = { mill_cellar: START, bar: '[data-x="save"]', sewer: START, talents: '[data-hs-act="tl-auto-on"]', task: '[data-hs-act="take"]', meal: '[data-hs-act="work-go"]', gear: '[data-hs-act="outfit"]', again: START };
const all = Object.keys(STARTER_SETS), RELOADS = all.filter((_, i) => i % 2 === 0), SEALED = 'dual_axes';
/* the last Claim is pressed while the hunt runs: on this weapon's play the hunt's loot always lands between the two readings of the bags (2027-01-01: by luck it was red) */
const LOOT_LANDS = 'club';

/* what quest `q` pays the heroes of this account, from the game's own list and never from the server's tables: ["slot item qty"] */
const owedBy = (q, heroes, by) => QUEST_BY_ID[q].pays.flatMap(([who, what, qty]) => heroes.filter((h) => who === 'each' || h.slot === by).map((h) => h.slot + ' ' + (KITS[what] ? KITS[what][h.set] : what) + ' ' + qty)).sort();

/* the page as the player sees it: the card, what it rings, what else can be pressed */
const LOOK = `(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const drawn = (e) => { const r = box(e); return r.w > 1 && r.h > 1 && getComputedStyle(e).visibility !== 'hidden'; };
  const seen = (e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
  const at = (e) => { const r = box(e), x = r.x + r.w / 2, y = r.y + r.h / 2, mine = (fx, fy) => { const hit = document.elementFromPoint(r.x + r.w * fx, r.y + r.h * fy); return !!hit && e.contains(hit); };
    const own = mine(.5, .5), five = own + mine(.25, .3) + mine(.75, .3) + mine(.25, .7) + mine(.75, .7);
    return { x, y, on: x > 0 && y > 0 && x < innerWidth && y < innerHeight, top: own && five >= (${PHONE} && r.h > innerHeight * .4 ? 3 : 4), seen: seen(e), off: !!e.disabled || e.getAttribute('aria-disabled') === 'true',
      words: (e.innerText || '').replace(/\\s+/g, ' ').trim(), tag: e.outerHTML.slice(0, e.outerHTML.indexOf('>') + 1), win: (e.closest('[data-hs-win]') || { dataset: {} }).dataset.hsWin || '' }; };
  /* the ring as drawn: on the control, or on the pin's own press */
  const lit = (e) => { const c = getComputedStyle(e); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2 && !/^transparent$|, 0\\)$|\\/ 0\\)$/.test(c.outlineColor); };
  const nameOf = (e) => { const h = e.matches('.hw-hunt') ? (e.querySelector('b, .hw-name, h3, h4') || e).innerText : ''; return (h || e.dataset.tip || (e.matches('.hmap-pin') ? e.title.split(',')[0] : '')).split(' · ')[0].split('\\n')[0].trim(); };
  const hot = (e) => (drawn(e) ? e : e.querySelector('.hmap-hit'));
  const card = [...document.querySelectorAll('.hs-pointer')].filter(drawn).at(-1);
  const rings = [...document.querySelectorAll('[data-coach-ring]')].map((e) => { const h = hot(e); return h && drawn(h) ? { ...at(h), tag: e.outerHTML.slice(0, e.outerHTML.indexOf('>') + 1), words: h === e ? at(e).words : '', name: nameOf(e), lit: lit(e) || lit(h), fits: ROWS.map((s, i) => (e.matches(s) ? i : -1)).filter((i) => i >= 0) } : null; }).filter(Boolean);
  const own = card ? [...card.querySelectorAll('.hs-coach-got')].filter(drawn).map((e) => ({ ...at(e), own: true, fits: [] })) : [];
  const big = [...document.querySelectorAll(BIG)].filter((e) => drawn(e) && !e.disabled).map((e) => ({ ...at(e), own: true, fits: [] })).filter((b) => b.on && b.top);
  const text = card && [card.querySelector('.hs-coach-title'), card.querySelector('.hs-coach-text')].filter((e) => e && e.innerText.trim() && drawn(e)), cr = card && box(card);
  const read = !card ? '' : card.querySelector('.hs-quest-step') && text.length < 2 ? 'are missing' : text.some((e) => seen(e) < 0.6) ? 'cannot be seen' : cr.x < -1 || cr.y < -1 || cr.x + cr.w > innerWidth + 1 || cr.y + cr.h > innerHeight + 1 ? 'are partly off the screen'
    : text.some((e) => e.scrollHeight - e.clientHeight > 3 && getComputedStyle(e).overflowY !== 'visible') ? 'are cut' : text.some((e) => { const r = box(e), over = [[.1, .3], [.5, .3], [.1, .7], [.5, .7], [.9, .3]].filter(([fx, fy]) => { const h = document.elementFromPoint(r.x + r.w * fx, r.y + r.h * fy); return h && !card.contains(h) && !h.contains(card); }); return getComputedStyle(e).pointerEvents !== 'none' && over.length > 1; }) ? 'are covered' : '';
  return { read, claim: rings.concat(own).some((r) => /quest-claim/.test(r.tag)), card: card ? { id: card.dataset.coach || '', title: (card.querySelector('b') || {}).innerText || '', words: (card.querySelector('.hs-coach-text') || {}).innerText || '', step: ((card.querySelector('.hs-quest-step') || {}).innerText || '').replace(/\\D+/g, ' ').trim() } : null,
    rings, own, big, hunting: ${PHONE ? `!!document.querySelector('#panel-world[data-scene="hunt"]')` : `[...document.querySelectorAll('[data-hs-act="leave"]')].some(drawn)`}, done: !!document.querySelector('.fsd') };
})()`;
/* windows that lead by one lit button of their own, with no card beside them: the party's, a beaten boss's, a sealed Rare's, the first Rare's, First Steps Complete */
const BIG = '[data-hs-act="recruit-go"], [data-hs-act="recruit-send"], .bc-next, .rr-break:not([hidden]), [data-hs-act="rare-next"]:not([hidden]), .fr-act .is-primary, .yr [data-yr="on"], .fsd [data-fsd="claim"]' + (PHONE ? ', .rr-back:not([hidden]), [data-hs-act="rare-home"]:not([hidden])' : '');

/* does the card say that name? Polish bends a name in a sentence ("Wybierz Piwnicę Młyna"): there the start of each word is enough */
const saysIt = (words, said) => (LOCALE === 'pl-PL' ? said.split(' ').every((w) => words.toLowerCase().includes(w.slice(0, Math.max(3, w.length - 2)))) : words.toLowerCase().includes(said));

class Red extends Error {}

/* the create screen of the new interface: a name, the weapon, Enter */
async function create(page, name, set) {
  await page.fill('.id-win input', name);
  await page.click('[data-id-set="' + set + '"]');
  await page.click('[data-id-enter]');
  await page.waitForSelector('.hs-launchers', { state: 'attached' });
}

/* THE FAULTS THAT GOT THROUGH, each put back in the file it lived in as the page is served: [name, file, from, to, the rule that must catch it, how many steps to play] */
const swap = (from, to) => (text) => text.replace(from, () => to);
const css = (rule) => (text) => text + '\n' + rule + '\n';
/* a fault in the server's own function, put back afterwards */
const sql = (sig, from, to) => async (db) => { const was = (await db.query('select pg_get_functiondef($1::regprocedure) as d', [sig])).rows[0].d; if (!was.includes(from)) { console.error('PLANT NOT THERE: ' + from); process.exit(2); }
  await db.exec(was.replace(from, () => to)); return () => db.exec(was); };
const CLAIMS = 'public.hr_quest_claim(integer,text)', FACTS = 'public.hr_quest_fact(uuid,text,text,integer,integer)';
const LOCK = "perform pg_advisory_xact_lock(hashtextextended('hr:depot:' || v_uid::text, 0));";
/* the first `n` of these requests are told no, as the server says it */
const tells = (url, what, n, status, error) => async (page) => { let k = 0; await page.route(url, (r) => (what(r.request().postData() || '') && k++ < n ? r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ ok: false, error }) }) : r.fallback())); };
/* the server answers the first `n` of these presses with a refusal */
const refuse = (url, what, status, n) => async (page) => { let k = 0; await page.route(url, (r) => (what.test(r.request().postData() || '') && k++ < n ? r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'busy' }) }) : r.fallback())); };
const PLANTS = [
  ['the card says Leave Hunt while Start Hunt is ringed', 'src/data/text/quests.js', swap('then press **Start Hunt**. Your party sets out at once.', 'then press **Leave Hunt**. Your party sets out at once.'), 'FS-1', 1],
  ['the Action Bar step points at Talents', 'src/shell/quest-card.js', swap("if (win === CFG) return ['.hb-slot.is-empty.is-plus', '.hb-slot.is-empty'];", "if (win === CFG) return ['[data-hs-open=\"talents\"]', '[data-hs-open=\"hunts\"]'];"), 'FS-1', 2],
  ['the words stay on the pick while Save is ringed', 'src/shell/quest-card.js', swap('|| {}).n; if (ability)', '|| {}).name; if (ability)'), 'FS-1', 2],
  ['a Claim that is there and cannot be seen', 'src/styles/iron-hud.css', (text) => text + '\n:root .hs-coach-claim { opacity: .03 !important; }\n', 'FS-2', 1],
  ['Skip Tutorial where Claim was', null, { page: async (page) => {
    await planted(['the foot', 'src/shell/quest-card.js', (text) => text.replace('if (def.first && SC.shuts === top', 'if (false && SC.shuts === top').replace(/(\n {4}\+ '<span class="hs-coach-foot">') \+ (\(first && !last \? '<button[^\n]*: ''\))(\n {4}\+ \(first \? '<small[^\n]*: ''\))/, '$1$3\n    + $2')])(page);
    /* with that day's words, and the next card up while the window shuts: either change moves the button off the spot */
    await planted(['the words', 'src/data/text/quests.js', (text) => text.replace(/(\n {2}one_sewer_done: )'(?:[^'\\]|\\.)*'/, "$1'Your party held its own. Deeper in The Sewer, something wears a crown.'")])(page); } }, 'FS-3', 4],
  ['View Upgrades slides under Equip All', 'src/shell/windows/report-side.js', (text) => text.replace("prop(all, 'hidden', !worn && ", "prop(all, 'hidden', ").replace("'disabled', st.pending || sc.pending || Date.now() - (st.wornAt || 0) < STEADY_MS", "'disabled', false"), 'FS-3', 1],
  ['the gold floats beside no Analyzer', 'src/styles/iron-top.css', (text) => text.replace(/, \[data-first-fight\]/g, ''), 'FS-8', 1],
  ['a Claim that never pays', null, { page: refuse('**/rest/v1/rpc/hr_quest_claim*', /./, 200, 1e9) }, 'FS-', 1],
  /* an outside checker's faults that played green (2026-12-31) */
  ['the first press on Claim is refused', null, { page: refuse('**/rest/v1/rpc/hr_quest_claim*', /./, 200, 1) }, 'FS-', 1],
  ['the first Equip All is refused with a 409', null, { page: refuse('**/functions/v1/hr-accrue*', /company_wear|equip/, 409, 1) }, 'FS-6', 1],
  ['the first quest pays double', null, { db: sql(CLAIMS, 'values (v_uid, v_g.slot, v_g.item_id, v_g.qty)\n          on conflict', 'values (v_uid, v_g.slot, v_g.item_id, v_g.qty * 2)\n          on conflict') }, 'FS-4', 1],
  ['the first quest pays nothing', null, { db: sql(CLAIMS, 'from public.hr_quest_gives(v_uid, p_slot, p_quest, v_owed) g', 'from public.hr_quest_gives(v_uid, p_slot, p_quest, v_owed) g where false') }, 'FS-4', 1],
  ['the first quest pays the wrong item', null, { db: async (db) => { await db.exec("create table public.zz_pays as select * from public.hr_quest_pays; update public.hr_quest_pays set item_id = 'bronze_helm' where quest_id = 'mill_cellar' and item_id like '%belt'");
    return () => db.exec('delete from public.hr_quest_pays; insert into public.hr_quest_pays select * from public.zz_pays; drop table public.zz_pays'); } }, 'FS-4', 1],
  ['the ability step is done before the player does it', null, { db: sql(FACTS, "when 'bar' then return exists", "when 'bar' then return true or exists") }, 'FS-9', 2],
  ['the card says Shop while Hunts is ringed', 'src/data/text/quests.js', swap('Open **Hunts** and find the Mill Cellar', 'Open **Shop** and find the Mill Cellar'), 'FS-1', 1],
  ["the card's words cannot be seen", 'src/styles/iron-hud.css', css(':root .hs-pointer :is(.hs-coach-text, .hs-coach-title) { opacity: 0 !important; }'), 'FS-2', 1],
  ['the gold ring is never drawn', 'src/styles/iron-hud.css', css(':root [data-coach-ring][data-coach-ring], :root [data-coach-ring][data-coach-ring] * { outline: none !important; box-shadow: none !important; }'), 'FS-2', 1],
  ['no card after a reload', 'src/shell/quest-card.js', swap('  hear(ctx, quests);\n', "  hear(ctx, quests); if (performance.getEntriesByType('navigation')[0].type === 'reload') return null;\n"), 'FS-10|FS-5', 1],
  ['only the middle of Claim can be pressed', 'src/styles/iron-hud.css', css(':root .hs-coach-claim { clip-path: circle(7px at 50% 50%); }'), 'FS-2', 1],
  ["Claim lies under its own card's lid", 'src/styles/iron-hud.css', css(".hs-pointer.hs-pointer.hs-pointer:has(.hs-coach-claim)::after { content: '' !important; display: block !important; position: absolute !important; inset: 0 !important; width: auto !important; height: auto !important; z-index: 9999 !important; pointer-events: auto !important; opacity: 0 !important; }"), 'FS-2', 1],
  ['Save is off the screen on a small laptop', 'src/styles/iron-hud.css', css('@media (max-width: 1400px) { .hs-win[data-hs-win="configure-action"] [data-x="save"] { position: fixed !important; top: 3000px !important; left: 0 !important; } }'), 'FS-2', 2, '1366x768'],
  /* the checker's second round (2026-12-31): each of these six played green */
  ['the town view is refused "hunting" in town too', null, { page: tells('**/rest/v1/rpc/hr_town_view*', () => true, 1e9, 200, 'hunting') }, 'FS-6', 1],
  ['the first fifteen plain reads are refused', null, { page: tells('**/functions/v1/hr-accrue*', (b) => { try { return !JSON.parse(b).verb; } catch { return false; } }, 15, 409, 'version_conflict') }, 'FS-6', 1],
  ['every card says step 1 of 8', 'src/shell/quest-card.js', swap('n: FIRST_STEPS.findIndex((r) => r.id === q.id) + 1', 'n: 1'), 'FS-2', 2],
  ['a Claim also brings 500 Big Bones', null, { db: sql(CLAIMS, LOCK, LOCK + " insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, p_slot, 'big_bones', 500) on conflict (user_id, slot, item_id) do update set qty = pi.qty + 500;") }, 'FS-4', 1],
  /* one more of what the hunt is dropping at that moment: only the hunt's own journal tells it from loot */
  ['the last Claim also brings one of the bones the hunt drops', null, { db: sql(CLAIMS, LOCK, LOCK + " if p_quest = 'again' then insert into public.player_inventory as pi (user_id, slot, item_id, qty) values (v_uid, p_slot, 'bones', 1) on conflict (user_id, slot, item_id) do update set qty = pi.qty + 1; end if;") }, 'FS-4', 8],
  ["a dark box lies over the card's words", 'src/shell/quest-card.js', (text) => text + "\nsetInterval(() => { let d = document.getElementById('zz'); const h = [...document.querySelectorAll('.hs-pointer .hs-coach-text')].filter((e) => e.getClientRects().length).at(-1); if (!d) { d = document.createElement('div'); d.id = 'zz'; document.body.append(d); } if (!h) { d.style.display = 'none'; return; } const r = h.getBoundingClientRect(); d.style.cssText = 'position:fixed;z-index:99999;background:#111;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px'; }, 50);\n", 'FS-2', 1],
  ['a finished step shows its title and no words', 'src/data/text/quests.js', (text) => text.replace(/(\n {2}one_mill_cellar_done: )'(?:[^'\\]|\\.)*'/, "$1''"), 'FS-2', 1],
  ['the first boss names no ability', 'src/shell/quest-card.js', swap("text: boss ? bossSays(ctx) : t('quests.watch')", "text: boss ? 'It winds up before a heavy attack.' : t('quests.watch')"), 'FS-12', 1],
  ["the gold lies over the boss card's title on a small laptop", 'src/shell/hud-room.js', swap(', cornersOf(worldHud.ownerDocument))', ')'), 'FS-12', 1, '1366x768', 'pt-BR'],
];
/* and on a phone (played 2026-12-31): each of these stopped a first day there */
const LISTS = 'src/styles/phone-lists.css', LOW = '734x343';
const PHONE_PLANTS = [
  ['a double tap on Shop skips the tutorial', 'src/shell/widgets/phone-hud.js', (text) => text.replace('calm = e.timeStamp + 400;', () => 'calm = 0;').replace('const SPOT_MS = 12000;', () => 'const SPOT_MS = 0;'), 'FS-', 7],
  ['a HUD mounted afresh forgets where the finger was', 'src/shell/widgets/phone-hud.js', swap("  doc.addEventListener('click', onPress, true);", "  spot.at = -Infinity; doc.addEventListener('click', onPress, true);"), 'FS-3', 1],
  ['Leave Hunt asks again and the second press has no ring', 'src/shell/widgets/phone-hud.js', swap('.ph-strip :is([data-ph="leave"], [data-ph="go"]):not([hidden])', '.ph-strip [data-ph="leave"]:not([hidden])'), 'FS-', 3],
  ['sideways, Save leaves the page', LISTS, swap('.cfa-foot.cfa-foot { height: auto;', '.cfa-foot.cfa-foot { height: auto; margin-top: 200px;'), 'FS-2', 2, LOW],
  ['sideways, Claim hangs out of the card', 'src/styles/phone.css', swap('.hs-coach-foot:has(> .hs-coach-claim) > .hs-quest-step { display: none; }', '.hs-coach-foot:has(> .hs-coach-claim) > .hs-quest-step { display: none; }\n  :root[data-phone] .app .hs-coach-foot > .hs-coach-claim.hs-coach-claim { position: relative; left: 300px; }'), 'FS-13|FS-2', 3, LOW],
  ['a reward claimed in Talents lands on the next lesson', 'src/shell/quest-card.js', swap('strip && phoneLook(ctx.doc) && shutsAfter(id)', 'false'), 'FS-13', 5],
  ['sideways, the three trees run under the bottom', LISTS, swap('.itl .itl-pop > .itl-three { max-height: calc(100dvh - var(--ph-foot) - 128px);', '.itl .itl-pop > .itl-three { max-height: none;'), 'FS-2', 4, LOW],
  /* the browser moves a list only on a slow machine, so the fault moves it: with `true` in place of `false` the play is green */
  ['sideways, a list that moved by itself keeps the meal under its lesson', 'src/shell/launcher-coach.js', swap('landing(target, phoneLook(ctx.doc))', '(setTimeout(() => { for (let p = target.parentElement; p; p = p.parentElement) p.scrollTop += 200; }, 300), landing(target, false))'), 'FS-2', 6, LOW],
  ['sideways, the row of trades covers the meal', LISTS, swap('.wk:has(.wk-left [data-coach-ring]) > .wk-rack { display: none; }', '.wk:has(.wk-left [data-coach-ring]) > .wk-rack { min-height: 60vh; }'), 'FS-2', 6, LOW],
];

/* one sealed Rare for the hero in the Sewer, as a kill there leaves it: a piece of that ground with its own Trait */
async function sealRare(world, email) {
  const s = (await world.db.query("select s.id, s.user_id, s.slot, s.instance_id from public.hunt_sessions s join auth.users u on u.id = s.user_id where u.email = $1 and s.hunt_id = 'millrace_sewer' and s.ended_at is null order by s.slot limit 1", [email])).rows[0];
  if (!s) return false;
  const g = (await world.db.query("select b.item_id, b.slot, t.trait_id from public.hr_piece_bases b join public.hr_piece_traits t on t.source = b.hunt_id and t.slot = b.slot where b.hunt_id = 'millrace_sewer' order by (t.trait_id = 'sluice_rush') desc, b.item_id limit 1")).rows[0];
  await world.db.query("insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, session_id, kill_unit, at_ms) values ($1, $2, $3, $4, 12, 'rare', $5, 'millrace_sewer', 0, 1, $6, $7, 7777, (extract(epoch from now()) * 1000)::bigint)",
    [s.user_id, s.slot, g.item_id, g.slot, JSON.stringify([{ id: g.trait_id, rank: 1 }]), s.instance_id, s.id]);
  return true;
}

/* one play; its browser is closed however it ends (five left open starved the sixth) */
async function playWeapon(world, set, o = {}) {
  const own = {}; try { return await play(world, set, o, own); } finally { if (own.page) await own.page.context().close().catch(() => null); }
}
async function play(world, set, { shots = SHOTS, until = 8, plant = null, account = 'first-' + set.replace(/_/g, '-'), name = 'Ayla ' + set.replace(/_/g, ' ').slice(0, 8), size = [W, H], locale = LOCALE, watch = true }, own) {
  const t0 = Date.now(), did = [], refused = [], pressed = new Set(), reloads = RELOADS.includes(set); let reread = 0;
  const p = await world.play({ account, viewport: PHONE ? { width: 844, height: 390 } : { width: size[0], height: size[1] }, shots, locale, touch: PHONE, fresh: PHONE });
  /* every no the server gives, a 200 that says ok: false too. A plain read (it names no verb) may be told 409: the page re-reads the hero by itself (src/session/refusal.js) */
  const open = async (table, still) => (await world.db.query('select 1 from public.' + table + ' x join auth.users u on u.id = x.user_id where u.email = $1 and x.' + still, [p.email])).rows.length > 0;
  const asking = new Set(), ours = (r) => r.method() === 'POST' && (/quest_claim/.test(r.url()) || /"verb":/.test(r.postData() || ''));
  p.page.on('request', (r) => { if (ours(r)) asking.add(r); }); for (const e of ['requestfinished', 'requestfailed']) p.page.on(e, (r) => asking.delete(r));
  p.page.on('response', async (r) => {
    const url = new URL(r.url()), rpc = /^\/(rest\/v1\/rpc|functions\/v1)\//.test(url.pathname); if (!rpc && r.status() < 400) return;
    const said = await r.text().catch(() => ''), sent = r.request().postData() || ''; if (r.status() < 400 && !/^\{"ok": ?false/.test(said)) return;
    let verb = 'x'; try { verb = JSON.parse(sent).verb; } catch { /* not a press of ours */ }
    const line = r.status() + ' ' + url.pathname + ' ' + said.slice(0, 240) + ' for ' + sent.slice(0, 200);
    if (url.pathname === '/rest/v1/rpc/hr_town_view' || url.pathname === '/rest/v1/rpc/hr_town_move') { if (/"hunting"/.test(said) && await open('hunt_sessions', 'ended_at is null')) return; }   // the town's own look round and the walk to its gate, sent as the hero left for a hunt: no press
    if (url.pathname === '/rest/v1/rpc/hr_trade_job_end' && /"no_job"/.test(said) && !await open('trade_jobs', 'settled_at is null and x.slot = ' + Number(JSON.parse(sent).p_slot))) return;   // Stop Job on the very second the job ended: the page takes it as stopped (src/session/trade-intents.js)
    if (r.status() === 409 && url.pathname === '/functions/v1/hr-accrue' && !verb) { reread++; console.log('  a plain read was told ' + line); if (reread > 3) refused.push(reread + ' plain reads were told ' + line); } else refused.push(line);
  });
  const { page } = p; own.page = page;
  const sels = [...new Set(Object.values(WAYS).flat().map((r) => r.sel))];
  const look = () => page.evaluate(LOOK.replace('ROWS', JSON.stringify(sels)).replace('BIG', JSON.stringify(BIG)));
  const red = async (why) => { await p.shot('red'); throw new Red(set + ': ' + why + (did.length ? ' (after ' + did.slice(-3).join(', ') + ')' : '')); };
  if (PHONE) await page.setViewportSize({ width: size[0], height: size[1] });
  if (plant) await plant(page);
  /* held sideways, the list under the meal's lesson moves by itself as the page settles: no finger did, so the lesson brings its job back (a slow machine, 2027-01-01) */
  if (PHONE && size[0] > size[1]) await page.addInitScript(() => { let done = false; new MutationObserver(() => { const r = !done && document.querySelector('.wk-left [data-coach-ring]'); if (!r) return; done = true; setTimeout(() => { const l = r.closest('.wk-left'); if (l) l.scrollTop += 60; }, 1000); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-coach-ring'] }); });
  await page.goto(world.url + (PHONE ? '' : '?ui=iron'), { waitUntil: 'load' });
  await create(page, name, set);
  const most = new Map(), watches = watch && (BOSS.includes(set) || size[0] < 1440); let hunt0 = 0;
  let minutes = 0, last = '', since = Date.now(), asked = {}, finale = false, firstRare = false, boss = false, checked = 0, reloaded = '', fresh = false, sealed = set !== SEALED, before = null;
  /* what the account holds, by place: a hero's bag with what that hero wears (a reward can be put on at once), or Storage. `fell`: what the hunt's own journal says its
     monsters dropped since the reading `from`, read in the same statement, so a drop is in both or in neither */
  const holds = async (from = null) => {
    const rows = (await world.db.query("with me as (select id from auth.users where email = $1), h as (select 'bag ' || slot as at, item_id, qty from public.player_inventory where user_id = (select id from me) union all select 'bag ' || slot, item_id, 1 from public.player_equipment where user_id = (select id from me) and equip_slot <> 'ammo' union all select 'storage', item_id, qty from public.account_bank where user_id = (select id from me)) select at, item_id, sum(qty)::int as qty, 'has' as what from h where item_id is not null group by 1, 2 union all select 'bag ' || l.slot, i.key, sum(i.value::int)::int, 'fell' from public.player_ledger l, jsonb_each_text(l.meta->'delta'->'i') i where l.user_id = (select id from me) and l.id > $2::bigint and l.kind = 'combat' and l.intent = 'accrue' and i.value::int > 0 group by 1, 2 union all select '', '', (select coalesce(max(id), 0)::int from public.player_ledger), 'mark'", [p.email, from ? from.mark : null])).rows;
    const of = (what) => new Map(rows.filter((r) => r.what === what).map((r) => [r.at + ' ' + r.item_id, r.qty]));
    return Object.assign(of('has'), { fell: of('fell'), mark: rows.find((r) => r.what === 'mark').qty });
  };
  const payRight = async (q) => {
    const heroes = (await world.db.query("select ps.slot::int as slot, coalesce(k.set_id, 'tank') as set from public.player_state ps join auth.users u on u.id = ps.user_id left join public.account_kits k on k.user_id = ps.user_id and k.grant_key = 'hero:' || ps.slot where u.email = $1", [p.email])).rows;
    const got = (await world.db.query("select l.slot::int as slot, l.item_id, l.qty::int as qty, l.meta->>'to' as dest, (l.meta->>'by')::int as by from public.player_ledger l join auth.users u on u.id = l.user_id where u.email = $1 and l.intent = 'quest_pay:' || $2", [p.email, q])).rows;
    const want = owedBy(q, heroes, got.length ? got[0].by : 0), is = got.map((r) => r.slot + ' ' + r.item_id + ' ' + r.qty).sort();
    if (want.join() !== is.join()) return 'pays [' + is + '] where the game says [' + want + ']';
    const now = await holds(before), fell = (at) => now.fell.get(at) || 0, sum = new Map(); for (const r of got) { const at = (r.dest || 'bag ' + r.slot) + ' ' + r.item_id; sum.set(at, (sum.get(at) || 0) + r.qty); }
    for (const [at, qty] of sum) { const more = (now.get(at) || 0) - (before.get(at) || 0); if (more < qty || more > qty + fell(at)) return 'pays ' + qty + ' and ' + more + ' came (' + at + ')'; }
    /* (never more than that hero had before: a hunt hands back the arrows it did not use a moment after it ends, 49 of 50 on a Grimoire's play) */
    if (q !== 'gear') for (const [at, qty] of now) if (!sum.has(at) && qty > (before.get(at) || 0) + fell(at) && qty > (most.get(at) || 0) + fell(at)) return 'also brought ' + (qty - (before.get(at) || 0) - fell(at)) + ' that no reward names (' + at + ')';
    return '';
  };
  const paid = async () => (await world.db.query('select quest_id from public.account_quests q join auth.users u on u.id = q.user_id where u.email = $1', [p.email])).rows.map((r) => r.quest_id);
  for (;;) {
    if (Date.now() - t0 > LONGEST_S * 1000) await red('not done after ' + LONGEST_S + ' s, at ' + last);
    const s = await look(); finale ||= s.done;
    const quests = await paid();
    const count = STEPS.filter((q) => quests.includes(q)).length, step = STEPS[count];
    if (refused.length) await red('FS-6 the server refused a press: ' + refused[0]);
    for (; checked < count; checked++) { const wrong = quests.includes(STEPS[checked]) ? await payRight(STEPS[checked]) : 'was passed over'; if (wrong) await red('FS-4 ' + STEPS[checked] + ' ' + wrong); }
    if (!step || STEPS.indexOf(step) >= until) break;
    if (reloads && s.card && reloaded !== step) {
      reloaded = step; await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.hs-launchers', { state: 'attached' });
      /* the quests' own file comes a moment after the page: before it the older card may stand, so it is judged once that has landed */
      fresh = true; await page.waitForTimeout(4000);
      for (const t = Date.now(); !(await look()).card; await page.waitForTimeout(500)) if (Date.now() - t > QUIET_S * 1000) await red('FS-10 at ' + step + ' the page was loaded again and the card never came back');
      last = ''; continue;
    }
    if (!sealed && step === 'sewer' && s.hunting) sealed = await sealRare(world, p.email);
    if (s.hunting && !hunt0) hunt0 = Date.now();
    if (step === 'mill_cellar' && watches) {   // the fight is short: every frame of it is read, not the moments this loop looks
      const said = await page.evaluate(() => { if (!window.__boss) { window.__boss = []; const see = () => { const c = document.querySelector('.hs-pointer[data-coach="quest_watch_boss"]'), t = c && c.querySelector('.hs-coach-text'), w = t && t.innerText.trim();
          /* what lies over it: its title, its words, and the press that folds it */
          const lid = w && getComputedStyle(c).visibility !== 'hidden' ? [['title', '.hs-coach-title'], ['words', '.hs-coach-text'], ['fold', '.hs-coach-min']].filter(([, q]) => { const e = c.querySelector(q), b = e && e.getClientRects()[0]; if (!b) return false; const was = e.style.pointerEvents; e.style.pointerEvents = 'auto';   // the title lets presses through, so it is asked with them on
            const out = [[.1, .5], [.3, .5], [.5, .5], [.7, .5], [.9, .5]].filter(([x, y]) => { const h = document.elementFromPoint(b.x + b.width * x, b.y + b.height * y); return !h || !c.contains(h); }).length > 1; e.style.pointerEvents = was; return out; }).map((x) => x[0]).join(' and ') : '';
          /* half a second of it: a card on its way to its place is not judged */
          window.__lid = lid ? (window.__lid || 0) + 1 : 0;
          const line = w && [w, window.__lid > 30 ? lid : ''].join('|'); if (line && !window.__boss.includes(line)) window.__boss.push(line); requestAnimationFrame(see); }; see(); } return window.__boss; });
      for (const [words, lid] of said.map((x) => x.split('|'))) { if (!boss) console.log('  the boss card after ' + Math.round((Date.now() - hunt0) / 1000) + ' s: ' + words); boss = true; if (lid) await red('FS-12 the first boss\'s card stands under something: its ' + lid + ' cannot be read'); if (locale === 'en-US' && !STOPS.some((n) => words.includes(n))) await red('FS-12 the first boss names no ability that interrupts: "' + words + '"'); }
    }
    const key = step + '|' + (s.card ? s.card.id + ' ' + s.card.words : '') + '|' + s.rings.map((r) => r.tag.slice(0, 120)).join();
    if (key !== last) { last = key; since = Date.now(); asked = {}; await page.waitForTimeout(400); continue; }
    const quiet = (Date.now() - since) / 1000;
    if (s.hunting && DOES[step] === START) pressed.add(step);   // under way: only a player's press starts a hunt
    if (s.claim && !pressed.has(step)) await red('FS-9 ' + step + ' can be claimed and the player never did it: ' + did.filter((d) => d.startsWith(step)).join(', '));
    const bad = PHONE && s.card ? await page.evaluate(CARD) : ''; if (bad) await red('FS-13 at ' + step + ' "' + s.card.title + '": ' + bad);
    const good = (r) => r.on && r.top && !r.off && r.seen >= SEEN && (r.own || (r.lit && !s.read));
    const press = s.rings.find(good) || (!s.read && s.own.find(good)) || (!s.rings.length ? s.big.find(good) : null);
    if (!press) {
      if (s.hunting && quiet > 2 && !did.includes('box')) {
        did.push('box');
        const gap = PHONE ? 0 : await page.evaluate(() => { const b = document.querySelector('.hs-launchers').getBoundingClientRect(), a = document.querySelector('.hi-analyzer'), r = a && a.getClientRects().length ? a.getBoundingClientRect().left : innerWidth; return Math.round(r - b.right); });
        if (gap > 40) await red('FS-8 at ' + step + ' Tasks, Sound and the gold stand ' + gap + ' px from the corner and from the Analyzer');
      }
      if (s.read && quiet > 8) await red('FS-2 at ' + step + ' the card\'s words ' + s.read + ': "' + s.card.title + ' ' + s.card.words + '"');
      if (s.rings.length && quiet > 8) { const r = s.rings[0]; await red('FS-2 at ' + step + ' the card points at ' + (r.words || r.tag) + ' and it ' + (r.off ? 'is switched off' : !r.on ? 'is off the screen' : r.seen < SEEN ? 'cannot be seen (' + Math.round(r.seen * 100) + '% there)' : !r.top ? 'is covered' : 'has no gold ring drawn')); }
      if (s.hunting && quiet > 2) { if (step === 'mill_cellar' && watches && !boss && Date.now() - hunt0 < BOSS_BY_S * 1000) { await page.waitForTimeout(1000); since = Date.now() - 2000; continue; } await world.wait(0.5); minutes += 0.5; await page.waitForTimeout(900); if (minutes > 40) await red('FS-5 40 minutes of hunting and ' + step + ' is not over'); since = Date.now() - 2000; continue; }
      if (fresh && !s.card && quiet > QUIET_S) await red('FS-10 at ' + step + ' the page was loaded again and the card never came back');
      if (quiet > QUIET_S) await red('FS-5 nothing to press for ' + QUIET_S + ' s at ' + last.slice(0, 200));
      await page.waitForTimeout(300); continue;
    }
    const at = STEPS.indexOf(step) + 1 + ' ' + STEPS.length;
    if (s.card && s.card.step && s.card.step !== at) { if (quiet > 8) await red('FS-2 at ' + step + ' the card counts "' + s.card.step + '" where it is "' + at + '"'); await page.waitForTimeout(300); continue; }
    const tries = asked[press.tag] = (asked[press.tag] || 0) + 1;
    if (tries > 3) await red('FS-4 at ' + step + ' three presses on ' + (press.words || press.tag) + ' did nothing');
    if (!press.own) {
      const ways = (WAYS[step] || []).filter((r) => press.fits.includes(sels.indexOf(r.sel)));
      if (TRACE) console.log('  ' + step + (ways.length ? '' : ' NEW') + ' [' + press.win + '] ' + JSON.stringify(press.words.slice(0, 40)) + ' ' + press.tag.slice(0, 230) + ' :: ' + (s.card ? s.card.words : ''));
      else if (!ways.length) await red('FS-1 at ' + step + ' the card says "' + (s.card ? s.card.words : '') + '" and points at ' + (press.words || '') + ' ' + press.tag);
      const said = (press.name || (press.tag.includes('role="menuitem"') ? press.words.replace(/ \S$/, '') : press.words)).replace(/\s*\(.*$/, '').replace(/ (\d|—).*$/, '').toLowerCase();   // "Leave Hunt (All 4)", "Buy 8 Pieces for 1,080 gp"
      if (!TRACE && (s.card || !PHONE) && ways.length && ways.every((r) => r.says) && !saysIt((s.card || {}).words || '', said)) await red('FS-1 at ' + step + ' the card says "' + (s.card || {}).words + '" and the ring is on ' + press.words);
    }
    if (press.tag.includes(DOES[step].replace(/^\[|\]$/g, ''))) pressed.add(step);
    firstRare ||= press.tag.includes('data-yr');
    before = await holds(); fresh = false; for (const [at, qty] of before) most.set(at, Math.max(qty, most.get(at) || 0));
    if (set === LOOT_LANDS && press.tag.includes('data-fsd="claim"')) {
      for (let i = 0; !(await holds(before)).fell.size; i++) { if (i > 9) await red('HARNESS no loot landed before the last Claim'); await world.skip(3); await page.waitForTimeout(3000); }
    }
    did.push(step + ': ' + (press.words || press.tag.slice(0, 80)));
    await page.evaluate(([x, y, costs]) => { window.__under = []; window.__skip = false; window.__watch = true; const tick = () => { const e = document.elementFromPoint(x, y), b = e && e.closest(costs); if (b && !b.disabled && !b.closest('[data-coach-ring]')) { window.__under.push(b.innerText.trim() || b.className); window.__skip ||= b.matches('[data-hs-act="quest-skip"]'); } if (window.__watch) requestAnimationFrame(tick); }; setTimeout(tick, 60); }, [press.x, press.y, COSTS]);
    if (!PHONE) await page.mouse.click(press.x, press.y); else await page.touchscreen.tap(press.x, press.y);
    /* what a Claim paid rises clear of the next card's words and of the control it names (played 2026-12-31: claimed on a page that shuts, it lay on both) */
    if (PHONE && /quest-claim/.test(press.tag) && await page.waitForSelector('.hs-quest-paid', { state: 'attached', timeout: 5000 }).catch(() => null)) {
      await page.waitForTimeout(800);
      const over = () => page.evaluate(() => { const p = document.querySelector('.hs-quest-paid'), r = p && p.getBoundingClientRect(); return !r ? '' : [...document.querySelectorAll('.hs-pointer, [data-coach-ring]')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && b.left < r.right && b.right > r.left && b.top < r.bottom - 2 && b.bottom > r.top + 2; }).map((e) => e.innerText.trim().slice(0, 40)).join(' and '); });
      /* read until it has gone: on a slow machine the page under it shuts late, and one look was too early. Twice in a row, or a page still on its way out counts */
      let on = ''; for (let was = ''; !on && await page.$('.hs-quest-paid').catch(() => null);) { const now = await over(); if (now && was) on = now; was = now; await page.waitForTimeout(150); }
      if (on) await red('FS-13 at ' + step + ' the reward lies over ' + on);
    }
    /* a finger that taps twice: on what opens a page the second one goes nowhere; the pay after it says the tutorial still runs */
    const twice = PHONE && /data-ph="open"|data-hs-open=|"rare-home"/.test(press.tag); if (twice) { await page.waitForTimeout(120); await page.touchscreen.tap(press.x, press.y); }
    /* ...and Skip Tutorial drawn under that finger takes nothing: it is pressed there, at once, and the tutorial still runs */
    let held = false, tapped = false;
    const stay = async (ms) => {
      if (!PHONE || twice || tapped) { await page.waitForTimeout(ms); return; }
      if (!await page.waitForFunction(() => window.__skip, null, { timeout: ms, polling: 50 }).catch(() => null)) return;
      tapped = true;
      await page.evaluate(() => { window.__skipped = false; document.addEventListener('click', (e) => { window.__skipped ||= !!e.target.closest?.('[data-hs-act="quest-skip"]'); }); });   // a press the page swallows never gets here
      await page.touchscreen.tap(press.x, press.y); await page.waitForTimeout(Math.max(ms, 500));
      held = await page.evaluate(() => !window.__skipped);
    };
    await stay(WATCH_MS + 100);
    /* ...and on a slow machine until the server has answered this press and what comes next has been drawn: two planted faults came after the look had ended */
    if (asking.size) { for (const t = Date.now(); asking.size && Date.now() - t < 8000;) await stay(100); await stay(WATCH_MS); }
    if (PHONE && !tapped && await page.evaluate(() => window.__skip)) await stay(100);   // it came between the last wait and this look: pressed too
    const under = await page.evaluate(() => { window.__watch = false; return [...new Set(window.__under)]; });
    if (/quest-claim|data-fsd="claim"/.test(press.tag)) for (let i = 0; !(await paid()).includes(step); i++) { if (refused.length) break; if (i > 11) await red('FS-4 at ' + step + ' the first press on Claim did not pay'); await page.waitForTimeout(500); }
    if (under.length && !twice && !(held && under.length === 1)) await red('FS-3 after ' + (press.words || press.tag) + ' at ' + step + ', a second press on the same spot hits ' + under.join(' and '));
  }
  /* another hero's face mounts the phone's HUD afresh, as recruits who come late do: the finger's spot is still clear of Skip Tutorial, once (GitHub look 53244472119) */
  if (PHONE) {
    const face = await page.evaluate(() => { const f = [...document.querySelectorAll('.ph-base .ph-face')][1], r = f && f.getBoundingClientRect(); if (!r) return null; document.querySelector('.ph').id = 'hud-was'; return [r.left + r.width / 2, r.top + r.height / 2]; });
    if (!face) await red('HARNESS no second hero stands on the phone');
    await page.touchscreen.tap(...face);
    if (!await page.waitForFunction(() => document.querySelector('.ph') && !document.getElementById('hud-was'), null, { timeout: 6000 }).catch(() => null)) await red('HARNESS another hero\'s face did not mount the HUD afresh');
    await page.evaluate(([x, y]) => { const b = document.createElement('button'); b.setAttribute('data-hs-act', 'quest-skip'); b.style.cssText = 'position:fixed;z-index:99999;width:40px;height:40px;left:' + (x - 20) + 'px;top:' + (y - 20) + 'px'; window.__took = 0; b.addEventListener('click', (e) => { window.__took++; e.stopPropagation(); }); document.body.append(b); }, face);
    const took = []; for (let i = 0; i < 2; i++) { await page.touchscreen.tap(...face); await page.waitForTimeout(700); took.push(await page.evaluate(() => window.__took)); }
    if (took[0]) await red('FS-3 with another hero picked, a second press on the same spot takes Skip Tutorial'); if (took[1] !== 1) await red('FS-3 Skip Tutorial never takes a press: ' + took.join());
  }
  if (!boss && watches) await red('FS-12 the first boss was fought and no card taught the interrupt');
  if (until === 8 && !finale) await red('FS-4 all eight are paid and First Steps Complete never opened');
  if (set === SEALED && until === 8 && !firstRare) await red('FS-11 a sealed Rare was found and Your First Rare never opened');
  if (reread) p.errors = p.errors.filter((e) => !e.includes('status of 409'));
  if (p.errors.length) await red('FS-6 ' + p.errors.slice(0, 3).join(' | '));
  if (p.offsite.length) await red('FS-6 left the machine: ' + p.offsite[0]);
  return { did, minutes, s: Math.round((Date.now() - t0) / 1000) };
}

const weapons = (opt('--weapons') || all.join()).split(',');
const lost = weapons.filter((w) => !all.includes(w));
if (lost.length) { console.error('no starting weapon ' + lost.join()); process.exit(2); }
/* a style sheet is served with no space before a `{` (tools/lib/css-narrow.mjs); put back, a fault finds its rule as the source has it */
const spaced = (file, text) => (file.endsWith('.css') ? text.split('{').join(' {').split('  {').join(' {') : text);
/* the page's file with the fault in it; a plant that changes nothing is a harness fault, never a pass */
const planted = ([name, file, change]) => async (page) => {
  if (!file) return change.page && change.page(page);
  return page.route((u) => u.pathname === '/' + file, async (r) => {
    const got = await r.fetch(), was = spaced(file, await got.text()), now = change(was);
    if (now === was) { console.error('PLANT NOT THERE: ' + name); process.exit(2); }
    page.planted = true;
    await r.fulfill({ response: got, body: now });
  });
};
const named = [...readFileSync(new URL(import.meta.url), 'utf8').matchAll(/^\/\/ ci-run: node tests\/first-steps-world\.mjs --shots .*--weapons (\S+)$/gm)].flatMap((m) => m[1].split(','));
const idle = all.filter((w) => !named.includes(w));
if (idle.length) { console.error('✗ FS-7 no release run plays ' + idle.join(', ')); process.exit(1); }
const t0 = Date.now(), world = await openWorld({ tickMs: 2500, dayTurns: true });
let code = 0;
try {
  if (args.includes('--selftest')) {
    const only = opt('--plant'), [part, parts] = opt('--part', '1/1').split('/').map(Number), list = (PHONE ? PHONE_PLANTS : PLANTS).filter((r, i) => (!only || r[0].includes(only)) && i % parts === part - 1);
    for (const [n, r] of list.entries()) {
      const undo = r[2] && r[2].db ? await r[2].db(world.db) : null;
      const why = await playWeapon(world, 'club', { until: r[4], plant: planted(r), account: 'plant-' + n, name: 'Ayla ' + 'abcdefghijklmnopqrstuvwxyz'[n % 26].repeat(3 + Math.floor(n / 26)), shots: null, watch: r[3] === 'FS-12', ...(r[5] ? { size: r[5].split('x').map(Number) } : {}), ...(r[6] ? { locale: r[6] } : {}) }).then(() => '', (e) => { if (!(e instanceof Red)) throw e; return e.message; });
      if (undo) await undo();
      const right = r[3].split('|').some((id) => why.includes(': ' + id + (id.endsWith('-') ? '' : ' ')));
      if (!right) code = 1;
      console.log((right ? '✓ caught: ' : '✗ NOT CAUGHT by ' + r[3] + ': ') + r[0] + ' :: ' + (why || 'played green').slice(0, 420));
    }
  } else for (const w of weapons) {
    try { const r = await playWeapon(world, w); console.log('✓ ' + w + ': eight steps, ' + r.did.length + ' presses, ' + Math.round(r.minutes * 10) / 10 + ' minutes of hunting waited, ' + r.s + ' s'); }
    catch (e) { if (!(e instanceof Red)) throw e; code = 1; console.log('✗ ' + e.message); }
  }
} catch (e) { console.error(e); code = 2; } finally { await world.close(); }
console.log((code ? 'RED' : 'GREEN') + ' first-steps-world, ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(code);
