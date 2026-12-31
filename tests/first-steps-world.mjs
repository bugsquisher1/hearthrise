#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/first-steps-world.mjs — THE EIGHT FIRST STEPS, PLAYED BY SOMEONE WHO PRESSES ONLY WHAT THE GAME POINTS AT.
//
//   node tests/first-steps-world.mjs [--weapons club,ranger] [--shots DIR] [--size 1440x900] [--trace]
//   node tests/first-steps-world.mjs --selftest [--plant NAME]          the faults that once reached players, planted: each must go red
//                                                                       exit 0 green, 1 red, 2 harness
//
// Tyler, 2026-12-31: "i've told you to fix things for the tutorial over and over and when i look at it i see obvious mistakes". Every fault
// planted below shipped past checks that read the code. This one plays: tools/qa/local-world.mjs (the real play.html and engine, a
// brand-new account a weapon), and the player knows nothing: it reads the card, presses the control inside the gold ring, and waits.
//   FS-1  every press the card asks for is on the list of what that step may ask for (WAYS), and where it is a button with words, the card says those words
//   FS-2  it can be seen (its opacity with every box around it), it is on the screen, nothing covers it, and it is not switched off
//   FS-3  a second press on the same spot never hits something that costs the player (COSTS): what stands under the pointer is watched after every press
//   FS-4  every step pays: its Claim leaves its row on the server and the next step comes; eight steps, in order, then First Steps Complete
//   FS-5  the card is never quiet for long: outside a fight something to press comes within QUIET_S
//   FS-8  Tasks, Sound and the gold stand in the corner or beside the Hunt Analyzer, never in mid air in the first fight (played 2026-12-31)
//   FS-6  no console errors, nothing left the machine
//   FS-7  every starting weapon the game has is played by one of the runs named here
// ci-step: in-page-91 | The first day, played with a sword, axes, a club and a wand - all eight First Steps, pressing only what the game points at
// ci-run: node tests/first-steps-world.mjs --weapons tank,dual_axes,club,mage
// ci-step: in-page-92 | The first day, played with a bow, a staff, a javelin and a scythe
// ci-run: node tests/first-steps-world.mjs --weapons ranger,healer,javelin,scythe
// ci-step: in-page-93 | The first day, played with a grimoire and spirit blades, and the faults that once got through, planted
// ci-run: node tests/first-steps-world.mjs --weapons grimoire,spirit_blades
// ci-run: node tools/mutant-gate.mjs node tests/first-steps-world.mjs --selftest
// mutant-anchors: none — --selftest plants its own faults in the page's files as they are served
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { openWorld } from '../tools/qa/local-world.mjs';
import { STARTER_SETS } from '../src/data/start-kit.js';

const args = process.argv.slice(2);
const opt = (name, or = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const SHOTS = opt('--shots') ? resolvePath(opt('--shots')) : null, TRACE = args.includes('--trace');
const [W, H] = opt('--size', '1440x900').split('x').map(Number);
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

/* the eight steps as Tyler approved them (2026-12-28), written here and not read from the game's own table: a step lost there is red here */
const STEPS = ['mill_cellar', 'bar', 'sewer', 'talents', 'task', 'meal', 'gear', 'again'];
const QUIET_S = 25, SEEN = 0.6, LONGEST_S = 420, WATCH_MS = 1600;
/* what a second press must never reach: the end of the tutorial, the end of a hunt, a thing thrown away or sold, All Heroes over the whole screen */
const COSTS = '[data-hs-act="quest-skip"], [data-hs-act="leave"], [data-hs-act="sell"], [data-hs-act="salvage"], [data-hs-act="sign-out"], [data-x="clear"], [data-hs-act="rr-all"], [data-hs-act="stop-jobs"], .rp-ups';

/* what each step may point at. `says`: a button with words of its own, and the card must say them */
const row = (sel, says = false) => ({ sel, says });
const CLAIM = row('.hs-coach-claim'), HUNTS = row('[data-hs-open="hunts"]'), PLACES = row('[data-hs-group="town"]'), START = '[data-hs-act="enter"]';
const SHUT = row(':is([data-hs-close], .hs-close)'), STOP = row('[data-hs-act="stop-jobs"]', true);
/* the found gear on the hunt report: a piece, Equip, Equip All, then out */
const REPORT = [row('[data-hs-win="hunt-summary"] [data-hs-act="rare-loot"]'), row('[data-hs-win="hunt-summary"] [data-hs-act="rare-don"]', true), row('[data-hs-win="hunt-summary"] [data-hs-act="rare-don-all"]', true)];
const WAYS = {
  mill_cellar: [HUNTS, row('[data-hs-win="hunts"] [data-hunt="mill_cellar"]:not(' + START + ')'), row(START + '[data-hunt="mill_cellar"]', true), ...REPORT, SHUT, CLAIM],
  bar: [row('.hb-slot.is-empty'), row('[data-hs-win="configure-action"] [data-x="pick"][data-type="ability"]'), row('[data-hs-win="configure-action"] [data-x="save"]', true), CLAIM],
  sewer: [HUNTS, row('[data-hs-win="hunts"] [data-hunt="millrace_sewer"]:not(' + START + ')'), row(START + '[data-hunt="millrace_sewer"]', true), row('[data-hs-act="leave"]', true), row('[data-hs-win="hunt-summary"] [data-hs-act="rare-home"]', true), ...REPORT, SHUT, CLAIM],
  talents: [row('[data-hs-open="talents"]'), row('[data-hs-win="talents"] .itl-three'), row('[data-hs-win="talents"] [data-hs-act="tl-auto-on"]', true), CLAIM],
  task: [PLACES, row('[data-hs-open="tally"]'), row('[data-hs-win="tally"] [data-hs-act="take"]', true), SHUT, CLAIM],
  meal: [row('[data-hs-open="skills-trade"]'), row('[data-hs-win="skills-trade"] :is([data-hs-act="work-go"], .wk-start)', true), row('[data-hs-win="skills-trade"] .wk-tool[data-trade="cooking"]'), SHUT, CLAIM],
  gear: [PLACES, row('[data-hs-open="shop"]'), row('[data-hs-win="shop"] [data-hs-act="outfit"]', true), row('[data-hs-win="shop"] [data-hs-act="confirm-yes"]'), SHUT, CLAIM],
  again: [HUNTS, STOP, row('[data-hs-win="hunts"] [data-hs-act="pick"]'), row(START, true), SHUT, CLAIM],
};

/* the page as the player sees it: the card, what it rings, what else can be pressed */
const LOOK = `(() => {
  const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
  const drawn = (e) => { const r = box(e); return r.w > 1 && r.h > 1 && getComputedStyle(e).visibility !== 'hidden'; };
  const seen = (e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
  const at = (e) => { const r = box(e), x = r.x + r.w / 2, y = r.y + r.h / 2, hit = document.elementFromPoint(x, y);
    return { x, y, on: x > 0 && y > 0 && x < innerWidth && y < innerHeight, top: !!hit && (e.contains(hit) || hit.contains(e)), seen: seen(e), off: !!e.disabled || e.getAttribute('aria-disabled') === 'true',
      words: (e.innerText || '').replace(/\\s+/g, ' ').trim(), tag: e.outerHTML.slice(0, e.outerHTML.indexOf('>') + 1), win: (e.closest('[data-hs-win]') || { dataset: {} }).dataset.hsWin || '' }; };
  const hot = (e) => (drawn(e) ? e : e.querySelector('.hmap-hit'));
  const card = [...document.querySelectorAll('.hs-pointer')].filter(drawn).at(-1);
  const rings = [...document.querySelectorAll('[data-coach-ring]')].map((e) => { const h = hot(e); return h && drawn(h) ? { ...at(h), tag: e.outerHTML.slice(0, e.outerHTML.indexOf('>') + 1), words: h === e ? at(e).words : '', fits: ROWS.map((s, i) => (e.matches(s) ? i : -1)).filter((i) => i >= 0) } : null; }).filter(Boolean);
  const own = card ? [...card.querySelectorAll('.hs-coach-got')].filter(drawn).map((e) => ({ ...at(e), own: true, fits: [] })) : [];
  const big = [...document.querySelectorAll(BIG)].filter((e) => drawn(e) && !e.disabled).map((e) => ({ ...at(e), own: true, fits: [] })).filter((b) => b.on && b.top);
  return { card: card ? { id: card.dataset.coach || '', title: (card.querySelector('b') || {}).innerText || '', words: (card.querySelector('.hs-coach-text') || {}).innerText || '', step: ((card.querySelector('.hs-quest-step') || {}).innerText || '').replace(/\\D+/g, ' ').trim() } : null,
    rings, own, big, hunting: [...document.querySelectorAll('[data-hs-act="leave"]')].some(drawn), done: !!document.querySelector('.fsd') };
})()`;
/* windows that lead by one lit button of their own, with no card beside them: the party's, a beaten boss's, a sealed Rare's, the first Rare's, First Steps Complete */
const BIG = '[data-hs-act="recruit-go"], [data-hs-act="recruit-send"], .bc-next, .rr-break:not([hidden]), .fr-act .is-primary, .fsd [data-fsd="claim"]';

class Red extends Error {}

/* the create screen of the new interface: a name, the weapon, Enter */
async function create(page, name, set) {
  await page.fill('.id-win input', name);
  await page.click('[data-id-set="' + set + '"]');
  await page.click('[data-id-enter]');
  await page.waitForSelector('.hs-launchers');
}

/* THE FAULTS THAT GOT THROUGH, each put back in the file it lived in as the page is served: [name, file, from, to, the rule that must catch it, how many steps to play] */
const swap = (from, to) => (text) => text.replace(from, () => to);
const PLANTS = [
  ['the card says Leave Hunt while Start Hunt is ringed', 'src/data/text/quests.js', swap('then press **Start Hunt**. Your party sets out at once.', 'then press **Leave Hunt**. Your party sets out at once.'), 'FS-1', 1],
  ['the Action Bar step points at Talents', 'src/shell/quest-card.js', swap("if (win === CFG) return ['.hb-slot.is-empty.is-plus', '.hb-slot.is-empty'];", "if (win === CFG) return ['[data-hs-open=\"talents\"]', '[data-hs-open=\"hunts\"]'];"), 'FS-1', 2],
  ['the words stay on the pick while Save is ringed', 'src/shell/quest-card.js', swap('|| {}).n; if (ability)', '|| {}).name; if (ability)'), 'FS-1', 2],
  ['a Claim that is there and cannot be seen', 'src/styles/iron-hud.css', (text) => text + '\n:root .hs-coach-claim { opacity: .03 !important; }\n', 'FS-2', 1],
  ['Skip Tutorial where Claim was', 'src/shell/quest-card.js', (text) => text.replace(/(\n {4}\+ '<span class="hs-coach-foot">') \+ (\(first && !last \? '<button[^\n]*: ''\))(\n {4}\+ \(first \? '<small[^\n]*: ''\))/, '$1$3\n    + $2'), 'FS-3', 4],
  ['View Upgrades slides under Equip All', 'src/shell/windows/report-side.js', (text) => text.replace("prop(all, 'hidden', !worn && ", "prop(all, 'hidden', ").replace("'disabled', st.pending || sc.pending || Date.now() - (st.wornAt || 0) < STEADY_MS", "'disabled', false"), 'FS-3', 1],
  ['the gold floats beside no Analyzer', 'src/styles/iron-top.css', (text) => text.replaceAll(', [data-first-fight]', ''), 'FS-8', 1],
  ['a Claim that never pays', null, null, 'FS-4', 1],
];

async function playWeapon(world, set, { shots = SHOTS, until = 8, plant = null, account = 'first-' + set.replace(/_/g, '-'), name = 'Ayla ' + set.replace(/_/g, ' ').slice(0, 8) } = {}) {
  const t0 = Date.now(), did = [], refused = [];
  const p = await world.play({ account, viewport: { width: W, height: H }, shots });
  p.page.on('response', async (r) => { if (r.status() >= 400) refused.push(r.status() + ' ' + new URL(r.url()).pathname + ' ' + (await r.text().catch(() => '')).slice(0, 160) + ' for ' + (r.request().postData() || '').slice(0, 160)); });
  const { page } = p, sels = [...new Set(Object.values(WAYS).flat().map((r) => r.sel))];
  const look = () => page.evaluate(LOOK.replace('ROWS', JSON.stringify(sels)).replace('BIG', JSON.stringify(BIG)));
  const red = async (why) => { await p.shot('red'); throw new Red(set + ': ' + why + (did.length ? ' (after ' + did.slice(-3).join(', ') + ')' : '')); };
  if (plant) await plant(page);
  await page.goto(world.url + '?ui=iron', { waitUntil: 'load' });
  await create(page, name, set);
  let minutes = 0, last = '', since = Date.now(), asked = {}, finale = false;
  const paid = async () => (await world.db.query('select quest_id from public.account_quests q join auth.users u on u.id = q.user_id where u.email = $1', [p.email])).rows.map((r) => r.quest_id);
  for (;;) {
    if (Date.now() - t0 > LONGEST_S * 1000) await red('not done after ' + LONGEST_S + ' s, at ' + last);
    const s = await look(); finale ||= s.done;
    const quests = await paid();
    const step = STEPS[STEPS.filter((q) => quests.includes(q)).length];
    if (!step || STEPS.indexOf(step) >= until) break;
    const key = step + '|' + (s.card ? s.card.id + ' ' + s.card.words : '') + '|' + s.rings.map((r) => r.tag.slice(0, 120)).join();
    if (key !== last) { last = key; since = Date.now(); asked = {}; await page.waitForTimeout(400); continue; }
    const quiet = (Date.now() - since) / 1000;
    const good = (r) => r.on && r.top && !r.off && r.seen >= SEEN;
    const press = s.rings.find(good) || s.own.find(good) || (!s.rings.length ? s.big.find(good) : null);
    if (!press) {
      if (s.hunting && quiet > 2 && !did.includes('box')) {
        did.push('box');
        const gap = await page.evaluate(() => { const b = document.querySelector('.hs-launchers').getBoundingClientRect(), a = document.querySelector('.hi-analyzer'), r = a && a.getClientRects().length ? a.getBoundingClientRect().left : innerWidth; return Math.round(r - b.right); });
        if (gap > 40) await red('FS-8 at ' + step + ' Tasks, Sound and the gold stand ' + gap + ' px from the corner and from the Analyzer');
      }
      if (s.rings.length && quiet > 8) { const r = s.rings[0]; await red('FS-2 at ' + step + ' the card points at ' + (r.words || r.tag) + ' and it ' + (r.off ? 'is switched off' : !r.on ? 'is off the screen' : r.seen < SEEN ? 'cannot be seen (' + Math.round(r.seen * 100) + '% there)' : 'is covered')); }
      if (s.hunting && quiet > 2) { await world.wait(0.5); minutes += 0.5; await page.waitForTimeout(900); if (minutes > 40) await red('FS-5 40 minutes of hunting and ' + step + ' is not over'); since = Date.now() - 2000; continue; }
      if (quiet > QUIET_S) await red('FS-5 nothing to press for ' + QUIET_S + ' s at ' + last.slice(0, 200));
      await page.waitForTimeout(300); continue;
    }
    const tries = asked[press.tag] = (asked[press.tag] || 0) + 1;
    if (tries > 3) await red('FS-4 at ' + step + ' three presses on ' + (press.words || press.tag) + ' did nothing');
    if (!press.own) {
      const ways = (WAYS[step] || []).filter((r) => press.fits.includes(sels.indexOf(r.sel)));
      if (TRACE) console.log('  ' + step + (ways.length ? '' : ' NEW') + ' [' + press.win + '] ' + JSON.stringify(press.words.slice(0, 40)) + ' ' + press.tag.slice(0, 230) + ' :: ' + (s.card ? s.card.words : ''));
      else if (!ways.length) await red('FS-1 at ' + step + ' the card says "' + (s.card ? s.card.words : '') + '" and points at ' + (press.words || '') + ' ' + press.tag);
      const said = press.words.replace(/\s*\(.*$/, '').replace(/ (\d|—).*$/, '').toLowerCase();   // "Leave Hunt (All 4)", "Buy 8 Pieces for 1,080 gp"
      if (!TRACE && ways.length && ways.every((r) => r.says) && !(s.card.words || '').toLowerCase().includes(said)) await red('FS-1 at ' + step + ' the card says "' + s.card.words + '" and the ring is on ' + press.words);
    }
    did.push(step + ': ' + (press.words || press.tag.slice(0, 80)));
    await page.evaluate(([x, y, costs, ms]) => { window.__under = []; const end = performance.now() + ms, tick = () => { const e = document.elementFromPoint(x, y), b = e && e.closest(costs); if (b && !b.disabled && !b.closest('[data-coach-ring]')) window.__under.push(b.innerText.trim() || b.className); if (performance.now() < end) requestAnimationFrame(tick); }; setTimeout(tick, 60); }, [press.x, press.y, COSTS, WATCH_MS]);
    await page.mouse.click(press.x, press.y);
    await page.waitForTimeout(WATCH_MS + 100);
    const under = await page.evaluate(() => [...new Set(window.__under)]);
    if (under.length) await red('FS-3 after ' + (press.words || press.tag) + ' at ' + step + ', a second press on the same spot hits ' + under.join(' and '));
  }
  if (until === 8 && !finale) await red('FS-4 all eight are paid and First Steps Complete never opened');
  /* a 409 from the engine is its own answer to a page one step behind (src/session/refusal.js re-reads the hero); any other refusal is a fault */
  if (refused.length && refused.every((r) => r.startsWith('409 /functions/v1/hr-accrue '))) p.errors = p.errors.filter((e) => !e.includes('status of 409'));
  if (p.errors.length) await red('FS-6 ' + p.errors.slice(0, 3).join(' | ') + ' :: ' + refused.slice(0, 3).join(' | '));
  if (p.offsite.length) await red('FS-6 left the machine: ' + p.offsite[0]);
  await page.context().close();
  return { did, minutes, s: Math.round((Date.now() - t0) / 1000) };
}

const all = Object.keys(STARTER_SETS), weapons = (opt('--weapons') || all.join()).split(',');
const lost = weapons.filter((w) => !all.includes(w));
if (lost.length) { console.error('no starting weapon ' + lost.join()); process.exit(2); }
/* the page's file with the fault in it; a plant that changes nothing is a harness fault, never a pass */
const planted = ([name, file, change]) => async (page) => {
  if (!file) return page.route('**/rest/v1/rpc/hr_quest_claim*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'busy' }) }));
  return page.route((u) => u.pathname === '/' + file, async (r) => {
    const got = await r.fetch(), was = await got.text(), now = change(was);
    if (now === was) { console.error('PLANT NOT THERE: ' + name); process.exit(2); }
    page.planted = true;
    await r.fulfill({ response: got, body: now });
  });
};
const named = [...readFileSync(new URL(import.meta.url), 'utf8').matchAll(/^\/\/ ci-run: node tests\/first-steps-world\.mjs --weapons (\S+)$/gm)].flatMap((m) => m[1].split(','));
const idle = all.filter((w) => !named.includes(w));
if (idle.length) { console.error('✗ FS-7 no release run plays ' + idle.join(', ')); process.exit(1); }
const t0 = Date.now(), world = await openWorld({ tickMs: 2500, dayTurns: true });
let code = 0;
try {
  if (args.includes('--selftest')) {
    const only = opt('--plant'), list = PLANTS.filter((r) => !only || r[0].includes(only));
    for (const [n, r] of list.entries()) {
      const why = await playWeapon(world, 'club', { until: r[4], plant: planted(r), account: 'plant-' + n, name: 'Ayla ' + 'abcdefgh'[n].repeat(3), shots: null }).then(() => '', (e) => { if (!(e instanceof Red)) throw e; return e.message; });
      const right = why.includes(': ' + r[3] + ' ');
      if (!right) code = 1;
      console.log((right ? '✓ caught: ' : '✗ NOT CAUGHT by ' + r[3] + ': ') + r[0] + ' :: ' + (why || 'played green').slice(0, 260));
    }
  } else for (const w of weapons) {
    try { const r = await playWeapon(world, w); console.log('✓ ' + w + ': eight steps, ' + r.did.length + ' presses, ' + r.minutes + ' minutes of hunting waited, ' + r.s + ' s'); }
    catch (e) { if (!(e instanceof Red)) throw e; code = 1; console.log('✗ ' + e.message); }
  }
} catch (e) { console.error(e); code = 2; } finally { await world.close(); }
console.log((code ? 'RED' : 'GREEN') + ' first-steps-world, ' + Math.round((Date.now() - t0) / 1000) + ' s');
process.exit(code);
