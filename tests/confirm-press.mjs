#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/confirm-press.mjs — A QUESTION IS ASKED BEFORE, ANSWERED ON PURPOSE, AND GONE ONCE LEFT (QA pass 10 F3, F4, F15; the portraits F9, the paid supplies F10).
//
//   node tests/confirm-press.mjs                          the rules
//   node tests/confirm-press.mjs --mutate [--only=<name>] every planted defect must turn a NAMED rule red (stopping at the first; tests/_mutant-verdict.mjs),
//                                                         each over the blocks that read the rule its name starts with (tests/_alpha-windows.mjs runs)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-58 | Every way into a hunt asks by one rule, a confirm ends with its window and its price, a double-click answers nothing
// ci-run: node tests/confirm-press.mjs
// ci-run: node tools/mutant-gate.mjs node tests/confirm-press.mjs --mutate
//
// mutant-anchors: src/shell/room-death.js src/shell/windows/inventory/grid.js src/shell/windows/boss-call-pane.js src/shell/windows/boss-hall-pane.js src/shell/armed-ask.js src/shell/go-ask.js src/shell/press-ack.js src/shell/carry-on.js src/shell/shell.js src/shell/windows/hunt-summary.js src/shell/windows/company-pane.js src/shell/windows/away.js src/shell/widgets/alerts.js src/shell/windows/services.js src/shell/windows/shop.js src/shell/windows/inventory/state.js src/shell/windows/house.js src/session/hunt-sections.js src/shell/hero-face.js src/shell/bag-model.js src/shell/intent-words.js src/shell/windows/clan.js src/shell/windows/inventory/key-ring.js src/shell/windows/chat-crier.js src/shell/needs-you/press.js
//
// The real play.html on the alpha windows' harness (tests/_alpha-windows.mjs: supabase-js and the REST paths stubbed): the real buttons are pressed.
//   CP-GO     F3 (P1: a hero died on one press): over a ground above the hero, the end card's Hunt again, Hunts' Enter and Set as next hunt each ask first
//             and send nothing; the second press sends ONE intent; in range each still goes on the first
//   CP-DRY    with no Stamina left both ask first, naming the hero, and the next press goes (2026-12-23)
//   CP-AWAY   F3 on the surfaces of heroes not on screen, the real modules on the real DOM: the alert's Start again, the return card's Hunt again, Carry on
//             and Equip upgrades each ask, naming who stands under which floor; the next press goes
//   CP-TWICE  F15: a double-click on any of them answers nothing, and a held key is no second press
//   CP-LEAVE  F4: closed and opened again (at once, inside the slide-out, too) the Shop's stamina and Bless all, its sale, the bag's sale and its
//             two-handed Equip, and Hunt again read as if never asked, and one press sends nothing; a Shop tab left ends them too
//   CP-MOVED  F4: a question whose price or target moved is taken back: the stamina block's, the sale's, the house step's; nothing is sent
//   CP-WORDS  F4: free is said as free; a two-handed Equip that has asked reads Confirm
//   CP-AGE    QA pass 11 F4: every question stands one age (armed-ask.js ASK_STANDS_MS), then its button reads its first words and its press asks again; one in flight
//             does not age, a new question starts again
//   CP-BLESS  QA pass 11 F4: the end card's Bless asks before gold, by its own button and line
//   CP-ROOM   QA pass 11 F1 (P1: a Steady hero lost 170,019 Level XP in a called room whose panel said "Cost: no gold") and BR-1 (12-targets 15.2 parts 4, 6, 7):
//             a called room and a keyed hall read their room's own Risk (the plan's with no pick): on a safe one where the party falls back, on Bold what a death
//             takes, before the press and inside the confirm, in the engine's number with the server's Blessing cut. The pick sends ONE intent and moves only with
//             the envelope; a leader's press on Bold tells the other accounts' seats first, and asks nothing if that was refused; a member reads its leader's
//   CP-SWEEP  every window that draws or speaks a confirm holds it under its own id (armed-ask.js holdAsks), so the shell ends it
//   CP-GOLD   QA pass 12: gold for a service or a thing kept asks once, with what is left, before any of it goes: founding a clan (100,000 gp on a double-click), a title's
//             claim, a powder and a round, the Town Crier's line, the farm's soil, and every gift to the Works ("Give all 27,449 gp" left 0; live audit 2026-12-07: "Give 1,000 gp" went on one press).
//             QA pass 15 B: a clan's name is checked (its shape, then whether a clan has it) before the price is asked, and Make leader asks once, naming who gets it.
//             Security part D, D-2: the server's word on the name (hr_clan_name_check: a staff word like "Game Master", a taken name) is said before the price
//   CP-CLAN-NO Security part D, D-3: a clan invite's alert reads Accept and Decline; Decline sends ONE hr_clan_invite_decline naming the clan
//   CP-AGE-BAR QA pass 12: the bar's stamina question ages as every other (it stood 70 s)
//   CP-PAID   F10: the analyzer's supply lines never come to another sum than the store was paid
//   CP-FACE   F9: a Tower marker of a hero with colors is drawn in them
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { clone, pageRun, pushEnvelope, openWin, sent, wait, plain, mutate } from './_alpha-windows.mjs';
import { ROOT, waitWin, openFar } from './_client-harness.mjs';

const FAR = 'krells_hold', PLAN = 'coppercap_warrens', NEAR = 'mill_cellar', IN = 'mosslight_glade';
const UID_ME = 'eeeeeeee-0000-4000-8000-00000000f001', UID_KELL = 'eeeeeeee-0000-4000-8000-00000000f002';   // CP-HAND's clan: this account leads, Kell is a member
const INV_CLAN = 'eeeeeeee-0000-4000-8000-0000000000e2';   // CP-CLAN-NO: the clan whose invite waits for this account in the Clan window
const { charXpForLevel } = await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href);
const { levelDeathLoss } = await import(pathToFileURL(join(ROOT, 'src/core/action-rules.js')).href);
const { HUNT_INDEX } = await import(pathToFileURL(join(ROOT, 'src/data/hunts.js')).href);
const SERVICES = {
  time_blocks: { hunt: { kind: 'hunt', available: true, why: null, ms: 0, max_ms: 36000000, ceiling_ms: 50400000, block_ms: 7200000, price: 1400, n: 2, bought: 1, per_day: 2, level: 10 } },
  blessings: { held: [1], permille: 320, free_until: 30, tiers: [{ tier: 1, permille: 320, price: 110, held: true }, { tier: 2, permille: 630, price: 165, held: false }, { tier: 3, permille: 950, price: 220, held: false }] },
};
/* The fixture hero, home from a hunt on `ground`. */
const homeFrom = (ground) => (e) => {
  Object.assign(e, clone(SERVICES));
  e.hunt = Object.assign({}, e.hunt, { hunt_id: ground, ended: true, session: { id: e.hunt.session_id, hunt: ground, end_reason: 'left', preset: 0, entered_at: '2026-10-25T00:00:00Z', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  e.company = { wear_upgrades: false, if_one_falls: 'all_home', heroes: 1 };
  e.party = null;
  e.equipment = Object.assign({}, e.equipment, { shield: 'practice_shield' });
};

// ── the pure rules ──────────────────────────────────────────────────────────
/* CP-SWEEP: the modules whose markup draws a confirm, or that arm one, and the shared panes each window's scratch holds for. */
const HELD_BY = Object.freeze({
  /* the Game Master's pages: one page state, held on his window (game-master-parts.js pageState) */
  'src/shell/windows/game-master-players.js': 'src/shell/windows/game-master-parts.js',
  'src/shell/windows/hallmark-pane.js': 'src/shell/windows/work.js', 'src/shell/windows/time-rule-pane.js': 'src/shell/windows/work.js',
  /* a workstation tier's Buy asks once (1502-work-benches.sql), on the Work window's scratch (sc.benchAsk) */
  'src/shell/windows/work-bench.js': 'src/shell/windows/work.js',
  'src/shell/windows/character/faction.js': 'src/shell/windows/character/state.js', 'src/shell/windows/company-pane.js': 'src/shell/windows/hunts.js',
  'src/shell/windows/hunt-prep/setups.js': 'src/shell/windows/hunt-prep.js', 'src/shell/windows/hunt-prep/loadouts.js': 'src/shell/windows/hunt-prep.js', 'src/shell/windows/market/browse.js': 'src/shell/windows/market/state.js',
  /* the list that keeps up only looks whether a question stands on that scratch, and asks none */
  'src/shell/windows/market/current.js': 'src/shell/windows/market/state.js',
  /* Trade's Take asks before it pays, on the same scratch */
  'src/shell/windows/market/offers.js': 'src/shell/windows/market/state.js',
  /* the Weighhouse under ?ui=iron: its Buy asks on the same scratch */
  'src/shell/windows/market/iron-browse.js': 'src/shell/windows/market/state.js',
  'src/shell/windows/inventory/actions.js': 'src/shell/windows/inventory/state.js', 'src/shell/windows/inventory/grid.js': 'src/shell/windows/inventory/state.js',
  'src/shell/windows/inventory/index.js': 'src/shell/windows/inventory/state.js', 'src/shell/windows/inventory/outfit-bundle.js': 'src/shell/windows/inventory/state.js',
  /* a mold's panel under the bag, and the Great Hearth's Forge in both looks (2672-hearth-molds.sql) */
  'src/shell/windows/inventory/mold.js': 'src/shell/windows/inventory/state.js', 'src/shell/windows/hearth-forge.js': 'src/shell/windows/hearth.js',
  'src/shell/windows/party-roster.js': 'src/shell/windows/party.js',
  /* an opened Rare's Sell asks on the Hunt Report's stage, held under hunt-summary */
  'src/shell/windows/report-sell.js': 'src/shell/windows/report-stage.js',
  /* the new interface's Heroes markup: its rename asks on the window's own scratch */
  'src/shell/windows/characters-iron.js': 'src/shell/windows/characters.js',
  /* the new interface's Shop: its sales and services ask on the Shop's own scratch */
  'src/shell/windows/shop-iron/parts.js': 'src/shell/windows/shop.js', 'src/shell/windows/shop-iron/sell.js': 'src/shell/windows/shop.js',
  /* the new interface's Storage: Expand Storage asks on Storage's own scratch, Upgrade Bag beside it on the Inventory's */
  'src/shell/windows/storage-iron/over.js': 'src/shell/windows/storage.js', 'src/shell/windows/inventory/store-row.js': 'src/shell/windows/inventory/state.js',
  /* the new interface's Farm, House and Havora: one drawing of the question, held on each window's own scratch */
  'src/shell/windows/town-iron/frame.js': ['src/shell/windows/farm-body.js', 'src/shell/windows/house.js', 'src/shell/windows/havora/index.js', 'src/shell/windows/havora/works.js'],
  /* the new interface's Party and Clan: one drawing of the question in the foot, held on each window's own scratch */
  'src/shell/windows/social-iron/parts.js': ['src/shell/windows/party.js', 'src/shell/windows/clan.js'],
  /* the workbench's next tier and the new Shop's purchase over the player's own line ask on their windows' scratches (work.js benchAsk, shop.js ask) */
  'src/shell/windows/work-bench.js': 'src/shell/windows/work.js', 'src/shell/windows/shop-iron.js': 'src/shell/windows/shop.js',
  /* the new interface's Burning Tower: Leave Climb asks on the window's own scratch */
  'src/shell/windows/tower-iron/parts.js': 'src/shell/windows/tower.js',
  'src/shell/windows/character/titles.js': 'src/shell/windows/character/state.js',
  /* the new interface's Factions tab asks on the same scratch (sc.fxAsk, faction.js actFaction) */
  'src/shell/windows/character/iron-faction.js': 'src/shell/windows/character/state.js',
  'src/shell/windows/inventory/plan-copy.js': 'src/shell/windows/inventory/state.js', 'src/shell/windows/inventory/doll.js': 'src/shell/windows/inventory/state.js',
  'src/shell/windows/inventory/key-ring.js': 'src/shell/windows/inventory/state.js',
  /* lane/imbue-live: the slot line's replace question is asked on the Inventory's scratch */
  'src/shell/windows/inventory/imbue-line.js': 'src/shell/windows/inventory/state.js',
  /* Carry over's ask (1144-carry-over.sql) is armed on the Inventory's own scratch (st.sc) */
  'src/shell/windows/inventory/carry.js': 'src/shell/windows/inventory/state.js', 'src/shell/windows/inventory/upgrade.js': 'src/shell/windows/inventory/state.js',
  /* the reroll's ask (1368-trait-reroll.sql) and the party guide's (1369-party-guide.sql), each on its window's scratch */
  'src/shell/windows/inventory/reroll.js': 'src/shell/windows/inventory/state.js', 'src/shell/windows/party-guide.js': 'src/shell/windows/party.js',
  /* the end card's Go Alone asks on the end card's own scratch (goAlone's `sc`) */
  'src/shell/windows/hunt-alone.js': 'src/shell/windows/hunt-summary.js',
  /* a ground cache's ask (1438-ground-caches.sql), on the Inventory's scratch */
  'src/shell/windows/inventory/cache.js': 'src/shell/windows/inventory/state.js',
  /* a Rare's Give asks once (1267-piece-give.sql), armed on the Inventory's own scratch (st.sc.givePiece, held in state.js) */
  'src/shell/windows/inventory/piece-give.js': 'src/shell/windows/inventory/state.js',
  /* a free piece's Sell and Break ask first (1072-piece-verbs.sql), on the Inventory's scratch (st.sc.sellPiece / breakPiece; moved out of actions.js) */
  'src/shell/windows/inventory/piece-acts.js': 'src/shell/windows/inventory/state.js',
});
const ASKS = /\b(?:paysFirst|asksFirst)\(|\basking = [^;]*Words\(|class="[^"]*\bconfirm\b|class="[^"]*-confirm\b|hw-hallmark-ask|\barmAsk\(|\.(?:blessAsk|buyAsk|fxAsk|armingEquipped|disbandArmed|sellPiece|bundleArm)\b/;
export function sweep(read, files) {
  const out = [];
  let asking = 0;
  for (const f of files) {
    if (!ASKS.test(read(f).replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''))) continue;
    asking++;
    for (const by of [HELD_BY[f] || f].flat()) if (!/holdAsks\(/.test(read(by).replace(/import [^\n]*\n/g, ''))) out.push('CP-SWEEP ' + f + ' asks and ' + (by === f ? 'holds its ask under no window' : by + ' holds it under no window') + ' (armed-ask.js holdAsks): it outlives a close');
  }
  if (asking < 24) out.push('CP-SWEEP CONTROL: only ' + asking + ' modules ask');
  return out;
}
function windowFiles(dir = 'src/shell/windows', out = []) {
  for (const n of readdirSync(join(ROOT, dir)).sort()) { const p = dir + '/' + n; if (statSync(join(ROOT, p)).isDirectory()) windowFiles(p, out); else if (p.endsWith('.js')) out.push(p); }
  return out;
}

/* CP-AGE: the real module's text (it imports nothing), its clock planted */
async function ages(src) {
  const out = [];
  const A = await import('data:text/javascript;base64,' + Buffer.from(src + '\n// ' + Math.random()).toString('base64'));
  const S = A.ASK_STANDS_MS, sc = A.holdAsks('w', { msg: '', ask: null }, { ask: null });
  if (S !== 30000) out.push('CP-AGE a question stands ' + S + ' ms');
  A.armAsk(sc, 'k', 'Confirm');
  sc.ask = 'buy';
  A.ageAsks(1000);
  if (A.ageAsks(1000 + S - 1) || !A.askStands(sc, 'k') || sc.ask !== 'buy') out.push('CP-AGE a question ended under its age');
  if (!A.ageAsks(1000 + S) || A.askUp(sc) || sc.msg !== '' || sc.ask !== null) out.push('CP-AGE a question nobody answered still stands: ' + JSON.stringify(sc));
  sc.ask = 'buy'; A.ageAsks(5000); sc.pending = true;
  if (A.ageAsks(5000 + 3 * S) || sc.ask !== 'buy') out.push('CP-AGE a question in flight aged out');
  sc.pending = false; sc.ask = 'buy at another price'; A.ageAsks(5000 + 3 * S); A.ageAsks(5000 + 4 * S - 1);
  if (sc.ask !== 'buy at another price') out.push('CP-AGE a new question took the old one\'s age');
  /* what a window is open on is no question (Item Details' Rare, H113): it stands past the age and ends with the window */
  const on = A.holdAsks('o', { msg: '', ask: 'sell', piece: 'rare' }, { ask: null }, { piece: null });
  A.ageAsks(1000); A.ageAsks(1000 + S);
  if (on.piece !== 'rare' || on.ask !== null) out.push('CP-AGE a Rare being read ages out with its question: ' + JSON.stringify(on));
  A.leaveAsks('o');
  if (on.piece !== null) out.push('CP-AGE what a window was open on outlives it');
  return out;
}

async function pureRules(over = {}) {
  const fails = [];
  const read = (f) => (over[f] !== undefined ? over[f] : readFileSync(join(ROOT, f), 'utf8'));
  fails.push(...sweep(read, windowFiles().concat(windowFiles('src/shell/widgets'))));
  fails.push(...(await ages(read('src/shell/armed-ask.js'))));
  return fails;
}

// ── the page rules ──────────────────────────────────────────────────────────
async function checks(overrides, shots, opts = {}) {
  return pageRun(overrides, shots, opts, () => pureRules(), async ({ fails, open, shot, runs }) => {
    const S = '[data-hs-win="hunt-summary"] ', H = '[data-hs-win="hunts"] ', SHOP = '[data-hs-win="shop"] ', I = '[data-hs-win="inventory"] ';
    const press = async (page, sel, rule, o = {}) => { try { await (o.dbl ? page.dblclick(sel, { timeout: 2500 }) : page.click(sel, { timeout: 2500 })); await page.waitForTimeout(o.ms || 250); return true; } catch { fails.push(rule + ' could not press ' + sel); return false; } };
    const says = (page, btn, line) => page.evaluate(([b, l]) => [b, l].map((q) => { const e = document.querySelector(q); return e ? e.textContent : null; }).join(' | '), [btn, line]);
    /* close by its X and open again by its key: at once (the slide-out still running) or after it */
    const reopen = async (page, id, key, ms) => {
      await page.click('[data-hs-close="' + id + '"]');
      await page.waitForTimeout(ms);
      await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
      await page.keyboard.press(key);
      await page.waitForTimeout(400);   // a window opened again inside its slide-out is drawn by the display tick
      return waitWin(page, id, 4000);
    };
    /* the page's clock moved on, and a display tick for it */
    const older = async (page, ms) => { await page.evaluate((n) => { const real = Date.now.bind(Date); Date.now = () => real() + n; }, ms); await page.waitForTimeout(700); };
    /* two presses a moment apart, not a double-click */
    const apart = (page) => page.waitForTimeout(650);

    /* ── the end card, Hunts, the plan ── */
    if (runs('CP-GO', 'CP-DRY', 'CP-TWICE', 'CP-LEAVE', 'CP-AGE', 'CP-BLESS')) {
      const { ctx, page, errors, s, up } = await open({ mutateEnv: homeFrom(FAR) });
      if (!up) fails.push('CP-GO CONTROL: the page did not mount');
      else {
        if (!(await wait(page, () => document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="again"]'), null, 4000))) { await openWin(page, 'l', 'hunt-summary'); }
        const said = () => says(page, S + '[data-hs-act="again"]', S + '.hh-intent-msg');
        const entered = () => sent(s, 'hr_hunt_enter').length;
        if (await said() !== 'Hunt Again | ') fails.push('CP-GO CONTROL: the end card reads ' + JSON.stringify(await said()));
        /* CP-TWICE first: a double-click asks, and answers nothing */
        await press(page, S + '[data-hs-act="again"]', 'CP-TWICE', { dbl: true, ms: 700 });
        if (entered()) fails.push('CP-TWICE a double-click on Hunt Again walked the hero in');
        const asked = await said();
        if (!/^Enter Anyway \| \d+ Levels under this ground\. .*Press again to go\.$/.test(asked)) fails.push('CP-GO Hunt Again over a ground above the hero reads ' + JSON.stringify(asked) + ', and sent ' + entered());
        await shot(page, 'again-asked');
        /* CP-LEAVE: closed and opened, at once and after the slide-out */
        for (const ms of [30, 500]) {
          if (!(await reopen(page, 'hunt-summary', 'l', ms))) { fails.push('CP-LEAVE CONTROL: L did not open the summary'); break; }
          await page.waitForTimeout(200);
          if (await said() !== 'Hunt Again | ') fails.push('CP-LEAVE Hunt Again, closed and opened after ' + ms + ' ms, reads ' + JSON.stringify(await said()));
          await press(page, S + '[data-hs-act="again"]', 'CP-LEAVE');
          if (entered()) { fails.push('CP-LEAVE one press of Hunt Again after a reopen walked in'); break; }
          await apart(page);
        }
        await press(page, S + '[data-hs-act="again"]', 'CP-GO', { ms: 700 });
        if (entered() !== 1) fails.push('CP-GO the answer to Hunt Again sent ' + entered() + ' hr_hunt_enter');
        /* CP-BLESS: the end card's Bless asks before gold, as Services does (QA pass 11 F4: 14,635 gp on one press) */
        const B = S + '[data-hs-act="town"][data-step="bless"]', blessed = () => sent(s, 'hr_blessing_buy').length;
        await apart(page);
        if (!(await wait(page, (q) => { const e = document.querySelector(q); return e && !e.hidden && !e.disabled; }, B, 4000))) fails.push('CP-BLESS CONTROL: the end card offers no Bless');
        else {
          await press(page, B, 'CP-BLESS', { ms: 400 });
          const q = await says(page, B, S + '.hh-intent-msg');
          if (blessed() || !/^Confirm \| Bless [A-Z][a-z]+ for 385 gp\? The Blessing is consumed on death\.$/.test(q)) fails.push('CP-BLESS the end card\'s first Bless sent ' + blessed() + ' and reads ' + JSON.stringify(q));
          if ((await says(page, S + '[data-hs-act="again"]', S + '.hh-intent-msg')).startsWith('Enter Anyway')) fails.push('CP-BLESS the Blessing\'s question reads as Hunt Again\'s');
          await apart(page);
          await press(page, B, 'CP-BLESS', { ms: 500 });
          if (!blessed()) fails.push('CP-BLESS the answer to Bless sent nothing');
        }
        /* Hunts: Enter, and Set as next hunt, each asked by name, neither answering the other */
        if (await openWin(page, 'h', 'hunts')) {
          const before = entered();
          await openFar(page);
          await press(page, H + '.hw-hunt[data-hunt="' + FAR + '"] .hw-hunt-name', 'CP-GO');
          const enter = () => says(page, H + '.hw-hunt-enter', H + '.hh-intent-msg'), plan = () => says(page, H + '[data-hs-act="plan-here"]', H + '.hh-intent-msg');
          await press(page, H + '.hw-hunt-enter', 'CP-TWICE', { dbl: true, ms: 700 });
          if (entered() !== before) fails.push('CP-TWICE a double-click on Enter walked the hero in');
          if (!/^Enter Anyway \| /.test(await enter())) fails.push('CP-GO Enter over a ground above the hero reads ' + JSON.stringify(await enter()));
          await apart(page);
          /* (the plan's press shows on a ground the hero did not hunt last) */
          await press(page, H + '.hw-hunt[data-hunt="' + PLAN + '"] .hw-hunt-name', 'CP-GO');
          await press(page, H + '[data-hs-act="plan-here"]', 'CP-GO');
          if (sent(s, 'hr_hero_plan_set').length || await plan() !== 'Set Anyway | Press Set Anyway to plan it' || !/^Enter \|/.test(await enter())) fails.push('CP-GO Set as next hunt over a ground above the hero reads ' + JSON.stringify([await plan(), await enter()]) + ', and sent ' + sent(s, 'hr_hero_plan_set').length);
          await apart(page);
          await press(page, H + '.hw-hunt-enter', 'CP-GO', { ms: 500 });
          if (entered() !== before) fails.push('CP-GO Enter answered the plan\'s question');
          await apart(page);
          await press(page, H + '[data-hs-act="plan-here"]', 'CP-GO');
          await apart(page);
          await press(page, H + '[data-hs-act="plan-here"]', 'CP-GO', { ms: 600 });
          if (sent(s, 'hr_hero_plan_set').length !== 1) fails.push('CP-GO the answer to Set as next hunt sent ' + sent(s, 'hr_hero_plan_set').length);
          /* the held key: Enter (the keyboard's) kept down on the focused button asks, and goes no further */
          await press(page, H + '.hw-hunt[data-hunt="millrace_sewer"] .hw-hunt-name', 'CP-TWICE');
          await press(page, H + '.hw-hunt[data-hunt="' + FAR + '"] .hw-hunt-name', 'CP-TWICE');
          await page.focus(H + '.hw-hunt-enter');
          await page.keyboard.down('Enter'); await page.waitForTimeout(120); await page.keyboard.down('Enter'); await page.waitForTimeout(60); await page.keyboard.down('Enter'); await page.keyboard.up('Enter');
          await page.waitForTimeout(500);
          if (entered() !== before) fails.push('CP-TWICE a held Enter key walked the hero in');
          /* CP-AGE: Enter's question, past its age, is asked no more, and its press asks again */
          await press(page, H + '.hw-hunt[data-hunt="millrace_sewer"] .hw-hunt-name', 'CP-AGE');
          await press(page, H + '.hw-hunt[data-hunt="' + FAR + '"] .hw-hunt-name', 'CP-AGE');
          await apart(page);
          await press(page, H + '.hw-hunt-enter', 'CP-AGE', { ms: 500 });
          await older(page, 20000);
          if (!/^Enter Anyway \| /.test(await enter())) fails.push('CP-AGE CONTROL: Enter 20 s after it asked reads ' + JSON.stringify(await enter()));
          await older(page, 11000);
          if (await enter() !== 'Enter | ') fails.push('CP-AGE Enter 31 s after it asked reads ' + JSON.stringify(await enter()));
          await press(page, H + '.hw-hunt-enter', 'CP-AGE', { ms: 500 });
          if (entered() !== before) fails.push('CP-AGE one press of an Enter that asked 31 s ago walked in');
        } else fails.push('CP-GO H did not open Hunts');
        if (errors.length) fails.push('CP-GO console errors: ' + errors.join(' | ').slice(0, 300));
      }
      await ctx.close();
      /* in range: Hunt again goes on the first press, as ever */
      const near = await open({ mutateEnv: (e) => { homeFrom(IN)(e); e.state.level_xp = charXpForLevel(20); } });
      if (near.up) {
        if (!(await wait(near.page, () => document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="again"]'), null, 4000))) await openWin(near.page, 'l', 'hunt-summary');
        await press(near.page, S + '[data-hs-act="again"]', 'CP-GO', { ms: 700 });
        if (sent(near.s, 'hr_hunt_enter').length !== 1) fails.push('CP-GO CONTROL: Hunt Again on a ground in the hero\'s range sent ' + sent(near.s, 'hr_hunt_enter').length);
      }
      await near.ctx.close();
      /* CP-DRY: a hero with no Stamina is home at the first save, so both presses ask first and the next one goes (played 2026-12-23) */
      const tired = await open({ mutateEnv: (e) => { homeFrom(IN)(e); e.state.level_xp = charXpForLevel(20); e.stamina = { ...e.stamina, ms: 0 }; } });
      if (tired.up) {
        const went = () => sent(tired.s, 'hr_hunt_enter').length, dry = /^Enter Anyway \| .*\S ran out of stamina\. .*Press again to go\.$/;
        if (!(await wait(tired.page, () => document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="again"]'), null, 4000))) await openWin(tired.page, 'l', 'hunt-summary');
        await press(tired.page, S + '[data-hs-act="again"]', 'CP-DRY', { ms: 500 });
        const again = await says(tired.page, S + '[data-hs-act="again"]', S + '.hh-intent-msg');
        if (went() || !dry.test(again)) fails.push('CP-DRY Hunt Again with no Stamina sent ' + went() + ' and reads ' + JSON.stringify(again));
        if (await openWin(tired.page, 'h', 'hunts')) {
          await press(tired.page, H + '.hw-hunt[data-hunt="' + IN + '"] .hw-hunt-name', 'CP-DRY');
          await press(tired.page, H + '.hw-hunt-enter', 'CP-DRY', { ms: 500 });
          const enter = await says(tired.page, H + '.hw-hunt-enter', H + '.hh-intent-msg');
          if (went() || !dry.test(enter)) fails.push('CP-DRY Enter with no Stamina sent ' + went() + ' and reads ' + JSON.stringify(enter));
          await apart(tired.page);
          await press(tired.page, H + '.hw-hunt-enter', 'CP-DRY', { ms: 700 });
          if (went() !== 1) fails.push('CP-DRY the answer sent ' + went() + ' hr_hunt_enter');
        } else fails.push('CP-DRY H did not open Hunts');
      } else fails.push('CP-DRY CONTROL: the page did not mount');
      await tired.ctx.close();
    }

    /* ── CP-SEAT (QA pass 16, P1: the leader's Hunt again did nothing with a seat away, and the card threw 4 times a second): in range, the end card asks
       what Enter asks, "Mira is away", Go without Mira and Wait; Wait sends nothing; the answer is ONE hr_hunt_party_start; the page throws nothing ── */
    if (runs('CP-SEAT')) {
      const lead = await open({ mutateEnv: (e) => {
        homeFrom(IN)(e); e.state.level_xp = charXpForLevel(20);
        e.party = { id: 'eeeeeeee-0000-4000-8000-00000000aa16', self_seat: 0, leader_seat: 0, max: 4, hunt: null,
          members: [{ seat: 0, name: e.name || 'Tyler', level: 20, weapon: 'sword', hunting: false }, { seat: 1, name: 'Mira', level: 20, weapon: 'staff', hunting: false, away: true, seat_ms: 420000 }] };
      } });
      if (!lead.up) fails.push('CP-SEAT CONTROL: the page did not mount');
      else {
        const p = lead.page, W = '[data-hs-act="ask-wait"]';
        if (!(await wait(p, () => document.querySelector('[data-hs-win="hunt-summary"] [data-hs-act="again"]'), null, 4000))) await openWin(p, 'l', 'hunt-summary');
        await p.waitForTimeout(600);
        const card = () => p.evaluate(([q, w]) => { const b = document.querySelector(q + '[data-hs-act="again"]'), x = document.querySelector(q + w);
          return [b && b.textContent, (document.querySelector(q + '.hh-intent-msg') || {}).textContent, x && !x.hidden ? x.textContent : '-'].join(' | '); }, [S, W]);
        const starts = () => sent(lead.s, 'hr_hunt_party_start').length;
        if (await card() !== 'Hunt Again |  | -') fails.push('CP-SEAT CONTROL: the leader\'s card reads ' + JSON.stringify(await card()));
        await press(p, S + '[data-hs-act="again"]', 'CP-SEAT', { ms: 600 });
        if (await card() !== 'Go without Mira | Mira is away. | Wait' || starts()) fails.push('CP-SEAT the first Hunt Again with Mira away reads ' + JSON.stringify(await card()) + ' and started ' + starts());
        await press(p, S + W, 'CP-SEAT', { ms: 400 });
        if (await card() !== 'Hunt Again |  | -' || starts()) fails.push('CP-SEAT Wait reads ' + JSON.stringify(await card()) + ' and started ' + starts());
        await press(p, S + '[data-hs-act="again"]', 'CP-SEAT', { ms: 400 });
        await apart(p);
        await press(p, S + '[data-hs-act="again"]', 'CP-SEAT', { ms: 800 });
        if (starts() !== 1 || lead.s.calls.find((c) => c.name === 'hr_hunt_party_start').body.p_hunt !== IN) fails.push('CP-SEAT Go without Mira started ' + starts());
        if (lead.errors.length) fails.push('CP-SEAT console errors: ' + lead.errors.join(' | ').slice(0, 300));
      }
      await lead.ctx.close();
    }

    /* ── CP-SHORT (QA pass 16: 3,200 gp was asked "Pay 100,000 gp? · Gold left: 0", then refused; a Level 1 saw "Cry it: 1,000 gp" over "Requires Level 10"):
       a paid press the server's purse can't pay reads "Need <price>", off, and sends nothing (the clan's founding, the Key Ring); under the Crier's Level the
       bar offers no price, the requirement is its line ── */
    if (runs('CP-SHORT')) {
      const poor = await open({ mutateEnv: (e) => {
        homeFrom(NEAR)(e);
        e.state = Object.assign({}, e.state, { gold: 3200, level_xp: charXpForLevel(5) });
        e.key_ring = { unlocked: false, keys: [], offer: { offer: 'key_ring.0', gold: 25000 } };
      } });
      if (!poor.up) fails.push('CP-SHORT CONTROL: the page did not mount');
      else {
        const p = poor.page, K = '[data-hs-win="clan"] ', T = '[data-hs-win="chat"] ', I = '[data-hs-win="inventory"] ';
        await p.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
          const name = r.request().url().split('?')[0].split('/').pop(), ok = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
          if (/^hr_clan_(found|name_check)$|^hr_crier_send$/.test(name)) { poor.s.calls.push({ name, body: JSON.parse(r.request().postData() || '{}') }); return ok({ ok: true }); }
          if (name === 'hr_clan_roster') return ok({ ok: true, clan: null, price: 100000, invites: [] });
          if (name === 'hr_clan_browser') return ok({ ok: true, clans: [] });
          if (name === 'hr_town_sinks_view') return ok({ ok: true, powder: { n: 0, per_day: 5, price: 2000 }, round: { n: 0, per_day: 2, price: 5000 },
            crier: { n: 0, per_day: 3, price: 1000, min_level: 10, max_letters: 120, last_line: 'Selling hides', muted_until: null } });
          return r.fallback();
        });
        const spent = () => poor.s.calls.filter((c) => /^hr_clan_(found|name_check)$|^hr_crier_send$/.test(c.name) || (c.name === 'hr-accrue' && c.body.verb === 'unlock_buy')).length;
        const off = (q) => p.evaluate((s) => { const b = document.querySelector(s); return b ? (b.disabled ? 'off: ' : 'on: ') + b.textContent : 'none'; }, q);
        await press(p, '[data-hs-group="social"]', 'CP-SHORT');
        await press(p, '[data-hs-open="clan"]', 'CP-SHORT');
        if (!(await wait(p, (q) => /Need|Found/.test((document.querySelector(q) || {}).textContent || ''), K + '[data-hs-act="found"]'))) fails.push('CP-SHORT CONTROL: the clan quotes no price');
        else {
          await p.fill(K + '.hcl-fname', 'The Wardens'); await p.fill(K + '.hcl-ftag', 'WRD');
          await p.click(K + '[data-hs-act="found"]', { force: true, timeout: 1500 }).catch(() => null);
          await p.waitForTimeout(500);
          const f = await off(K + '[data-hs-act="found"]');
          if (f !== 'off: Need 100,000 gp' || spent()) fails.push('CP-SHORT founding a clan with 3,200 gp reads ' + JSON.stringify(f) + ', line ' + JSON.stringify(await says(p, K + '.hcl-msg', K + '.hcl-msg')) + ', and sent ' + spent());
        }
        if (await openWin(p, 'b', 'inventory')) {
          await press(p, I + '.hw-tab[data-tab="ring"]', 'CP-SHORT');
          await p.click(I + '[data-hs-act="ring-unlock"]', { force: true, timeout: 1500 }).catch(() => null);
          await p.waitForTimeout(500);
          const k = await off(I + '[data-hs-act="ring-unlock"]');
          if (k !== 'off: Need 25,000 gp' || spent()) fails.push('CP-SHORT the Key Ring with 3,200 gp reads ' + JSON.stringify(k) + ' and sent ' + spent());
        } else fails.push('CP-SHORT B did not open the bag');
        await openWin(p, 'Enter', 'chat');   // a new account's Chat starts small (8b.4): Enter opens it
        await p.evaluate((q) => { const b = document.querySelector(q + '[data-hs-act="crier"]'); if (b) b.click(); }, T);
        if (!(await wait(p, (q) => /Requires Level 10/.test((document.querySelector(q + '.hc-crier-msg') || {}).textContent || ''), T))) fails.push('CP-SHORT CONTROL: the Crier never says its Level');
        const bar = await p.evaluate((q) => { const d = document.querySelector(q + '.hc-crier-do'); return { shown: !!d && !d.hidden && d.getClientRects().length > 0, line: document.querySelector(q + '.hc-crier-msg').textContent }; }, T);
        if (bar.shown || !/^Requires Level 10 \(.+: Level 5\)$/.test(bar.line)) fails.push('CP-SHORT a Level 5 hero\'s Crier bar offers its price (' + bar.shown + ') over ' + JSON.stringify(bar.line));
        if (poor.errors.length) fails.push('CP-SHORT console errors: ' + poor.errors.join(' | ').slice(0, 300));
      }
      await poor.ctx.close();
    }

    /* ── the Shop and the bag ── */
    if (runs('CP-LEAVE', 'CP-MOVED', 'CP-TWICE', 'CP-WORDS', 'CP-AGE')) {
      const { ctx, page, s, up } = await open({ mutateEnv: homeFrom(NEAR) });
      if (!up) fails.push('CP-LEAVE CONTROL: the page did not mount');
      else {
        const asks = () => page.evaluate((q) => [...document.querySelectorAll(q + '.hw-confirm.is-on')].map((x) => x.querySelector('.hw-confirm-q').textContent), SHOP);
        const bought = () => sent(s, 'hr_time_buy').length + sent(s, 'hr_blessing_buy').length;
        await openWin(page, 'r', 'shop');
        for (const [name, act, yes, re] of [['the stamina block', 'stam-ask', 'stam-yes', /1,400 gp/], ['Bless all', 'bless-all', 'bless-yes', /^Bless/]]) {
          await press(page, SHOP + '[data-hs-act="' + act + '"]', 'CP-LEAVE');
          if (!re.test((await asks())[0] || '')) fails.push('CP-LEAVE CONTROL: ' + name + ' asks ' + JSON.stringify(await asks()));
          for (const ms of [30, 500]) {
            await reopen(page, 'shop', 'r', ms);
            await page.waitForTimeout(150);
            if ((await asks()).length) { fails.push('CP-LEAVE ' + name + ' still stands armed, the Shop closed and opened after ' + ms + ' ms: ' + JSON.stringify(await asks())); break; }
            await press(page, SHOP + '[data-hs-act="' + act + '"]', 'CP-LEAVE');
          }
          await press(page, SHOP + '.hw-tab[data-tab="buy"]', 'CP-LEAVE');
          await press(page, SHOP + '.hw-tab[data-tab="services"]', 'CP-LEAVE');
          if ((await asks()).length) fails.push('CP-LEAVE ' + name + ' still stands armed, its tab left and opened');
          await page.evaluate((q) => { const b = document.querySelector(q); if (b) b.click(); }, SHOP + '[data-hs-act="' + yes + '"]');
          await page.waitForTimeout(300);
          if (bought()) { fails.push('CP-LEAVE ' + name + ' was bought with its question gone'); break; }
        }
        /* CP-MOVED: the price the server quotes moves under the question */
        await press(page, SHOP + '[data-hs-act="stam-ask"]', 'CP-MOVED');
        s.env.time_blocks.hunt.price = 2100;
        await pushEnvelope(page, s);
        await page.waitForTimeout(300);
        if ((await asks()).length) fails.push('CP-MOVED the stamina question stands at another price: ' + JSON.stringify(await asks()));
        await page.evaluate((q) => { const b = document.querySelector(q); if (b) b.click(); }, SHOP + '[data-hs-act="stam-yes"]');
        await page.waitForTimeout(300);
        if (bought()) fails.push('CP-MOVED a moved price was paid on one press');
        /* the sale, its stack gone from under it */
        await press(page, SHOP + '.hw-tab[data-tab="sell"]', 'CP-MOVED');
        const row = await page.evaluate((q) => { const b = document.querySelector(q + '.hw-sell-list [data-hs-act="sell"]:not([disabled])'); return b ? b.getAttribute('data-item') : null; }, SHOP);
        if (!row) fails.push('CP-MOVED CONTROL: nothing to sell');
        else {
          await press(page, SHOP + '.hw-sell-list [data-hs-act="sell"][data-item="' + row + '"]', 'CP-MOVED');
          if (!(await asks()).length) fails.push('CP-MOVED CONTROL: the sale does not ask');
          const had = s.env.inventory[row];
          s.env.inventory[row] = had > 1 ? had - 1 : 0;
          await pushEnvelope(page, s);
          await page.waitForTimeout(300);
          if ((await asks()).length) fails.push('CP-MOVED the sale stands over a stack that moved: ' + JSON.stringify(await asks()));
        }
        /* the bag: the two-handed Equip and the sale */
        await openWin(page, 'b', 'inventory');
        const prim = () => says(page, I + '.hw-pick [data-hs-act="primary"]', I + '.hw-pick-why');
        const equips = () => sent(s, 'hr-accrue', 'equip').length;
        await press(page, '.hw-pocket[data-item="shortbow"]', 'CP-WORDS');
        if (!/^Equip \|/.test(await prim())) fails.push('CP-WORDS CONTROL: the bow reads ' + JSON.stringify(await prim()));
        await press(page, I + '.hw-pick [data-hs-act="primary"]', 'CP-TWICE', { dbl: true, ms: 500 });
        if (equips()) fails.push('CP-TWICE a double-click on Equip took the shield off');
        if (!/^Confirm \| This unequips .*Press Confirm to equip\.$/.test(await prim())) fails.push('CP-WORDS a two-handed Equip that has asked reads ' + JSON.stringify(await prim()));
        for (const ms of [30, 500]) {
          await reopen(page, 'inventory', 'b', ms);
          await page.waitForTimeout(150);
          if (!/^Equip \|/.test(await prim()) && (await prim()).trim() !== '|') fails.push('CP-LEAVE the two-handed Equip, the bag closed and opened after ' + ms + ' ms, reads ' + JSON.stringify(await prim()));
          if (!/Equip|Sure/.test(await prim())) await press(page, '.hw-pocket[data-item="shortbow"]', 'CP-LEAVE');
          await press(page, I + '.hw-pick [data-hs-act="primary"]', 'CP-LEAVE', { ms: 500 });
          if (equips()) { fails.push('CP-LEAVE one press of Equip after a reopen took the shield off'); break; }
          await apart(page);
        }
        /* another stack in hand and back: asked again */
        await press(page, '.hw-pocket[data-item="steel_sword"]', 'CP-LEAVE');
        await press(page, '.hw-pocket[data-item="shortbow"]', 'CP-LEAVE');
        if (!/^Equip \|/.test(await prim())) fails.push('CP-LEAVE the two-handed Equip, another stack picked between, reads ' + JSON.stringify(await prim()));
        /* CP-AGE: a spoken question (the bag's Equip) and two drawn ones (Bless all, the stamina block), past their age */
        await apart(page);
        await press(page, I + '.hw-pick [data-hs-act="primary"]', 'CP-AGE', { ms: 400 });
        const sure = await prim();
        await older(page, 31000);
        if (!/^Confirm/.test(sure) || !/^Equip \|/.test(await prim())) fails.push('CP-AGE the bag\'s Equip asked ' + JSON.stringify(sure) + ' and 31 s later reads ' + JSON.stringify(await prim()));
        await openWin(page, 'r', 'shop');
        await press(page, SHOP + '.hw-tab[data-tab="services"]', 'CP-AGE');
        await press(page, SHOP + '[data-hs-act="bless-all"]', 'CP-AGE');
        await press(page, SHOP + '[data-hs-act="stam-ask"]', 'CP-AGE', { ms: 400 });
        if ((await asks()).length !== 2) fails.push('CP-AGE CONTROL: asked ' + JSON.stringify(await asks()));
        await older(page, 31000);
        if ((await asks()).length) fails.push('CP-AGE 31 s later the Shop still asks ' + JSON.stringify(await asks()));
      }
      await ctx.close();
    }

    /* ── CP-GOLD: gold for a service or a thing kept (the server's quotes stubbed) ── */
    if (runs('CP-GOLD', 'CP-CLAN-NO')) {
      const { ctx, page, errors, s, up } = await open({ mutateEnv: (e) => {
        homeFrom(NEAR)(e);
        e.state = Object.assign({}, e.state, { gold: 127449 });
        e.titles = { worn: null, rows: [{ id: 'ratbane', words: 'Ratbane', have: 2500, kills: 2500, price: 1500, held: false, worn: false }] };
        e.key_ring = { unlocked: false, keys: [], offer: { offer: 'key_ring.0', gold: 25000 } };
      } });
      if (!up) fails.push('CP-GOLD CONTROL: the page did not mount');
      else {
        await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
          const name = r.request().url().split('?')[0].split('/').pop(), ok = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
          const money = { hr_clan_found: 1, hr_title_buy: 1, hr_town_show: 1, hr_town_works_give: 1, hr_crier_send: 1 };
          if (money[name]) { s.calls.push({ name, body: JSON.parse(r.request().postData() || '{}') }); return ok({ ok: false, error: 'rate_limited' }); }
          if (name === 'hr_clan_claim') { s.calls.push({ name, body: {} }); s.claimed = true; return ok({ ok: true, role: 'leader' }); }
          if (name === 'hr_clan_roster' && s.absent) return ok({ ok: true, role: s.claimed ? 'leader' : 'officer', me: UID_ME, price: null, invites: [], invited: [], requests: [],
            leadership: s.claimed ? null : { away_days: 15, can_claim: true, wait: null, officer_days: 14, member_days: 28 },
            clan: { id: 'eeeeeeee-0000-4000-8000-0000000000e1', name: 'The Wardens', tag: 'WRD', join_policy: 'open', members: 2, member_cap: 30, leader: 'Kell' },
            members: [{ id: UID_KELL, name: 'Kell', slot: 0, role: s.claimed ? 'officer' : 'leader', level: 9, online: false }, { id: UID_ME, name: 'Me', slot: 0, role: s.claimed ? 'leader' : 'officer', level: 8, online: true }] });
          if (name === 'hr_clan_rank') { s.calls.push({ name, body: JSON.parse(r.request().postData() || '{}') }); return ok({ ok: true }); }
          /* a clan of its own once CP-HAND plays: this account leads it, Kell is a member */
          if (name === 'hr_clan_roster') return ok(s.mine ? { ok: true, role: 'leader', me: UID_ME, price: null, invites: [], invited: [],
            clan: { id: 'eeeeeeee-0000-4000-8000-0000000000e1', name: 'The Wardens', tag: 'WRD', join_policy: 'open', members: 2, member_cap: 12, leader: 'Me' },
            members: [{ id: UID_ME, name: 'Me', role: 'leader', level: 20, online: true }, { id: UID_KELL, name: 'Kell', role: 'member', level: 18, online: true }] }
            : { ok: true, clan: null, price: 100000, invites: s.declined ? [] : [{ id: INV_CLAN, name: 'Old Guard', tag: 'OLD', join_policy: 'invite', members: 3, member_cap: 12, invited_by: 'Kell' }] });
          /* CP-CLAN-NO (Security part D, D-3): the invite's no */
          if (name === 'hr_clan_invite_decline') { s.calls.push({ name, body: JSON.parse(r.request().postData() || '{}') }); s.declined = true; return ok({ ok: true, clan_id: INV_CLAN, declined: 1 }); }
          /* QA pass 15 B: a taken name is said before the price; "Old Guard" is some clan's already */
          if (name === 'hr_clan_browser') {
            const q = String((JSON.parse(r.request().postData() || '{}') || {}).p_query || '').toLowerCase();
            return ok({ ok: true, clans: q && 'old guard'.includes(q) ? [{ id: 'eeeeeeee-0000-4000-8000-0000000000e2', name: 'Old Guard', tag: 'OLD', join_policy: 'open', members: 3, member_cap: 12 }] : [] });
          }
          /* ...the server's word on a name before the price (1129-clan-review-d.sql hr_clan_name_check): "Old Guard" is taken, "Game Master" is a
             staff word (Security part D, D-2) */
          if (name === 'hr_clan_name_check') {
            const q = String((JSON.parse(r.request().postData() || '{}') || {}).p_name || '').toLowerCase();
            s.calls.push({ name, body: JSON.parse(r.request().postData() || '{}') });
            return ok(q === 'old guard' ? { ok: false, error: 'name_taken' } : q === 'game master' ? { ok: false, error: 'name_reserved' } : { ok: true });
          }
          if (name === 'hr_town_sinks_view') return ok({ ok: true, powder: { n: 0, per_day: 5, price: 2000, seconds: 30, book_s: 600, booked_s: 0, last: null }, round: { n: 0, per_day: 2, price: 5000, seconds: 30, book_s: 600, booked_s: 0, last: null },
            crier: { n: 0, per_day: 3, price: 1000, min_level: 1, max_letters: 120, last_line: 'Selling hides', muted_until: null } });
          if (name === 'hr_town_works_view') return ok({ ok: true, project: 'weighhouse_hall', total: 0, goal: 250000, stage: 0, stage_at: [0, 25000], left: 250000, per_day: 78000, given_today: 0, left_today: 78000, max_gift: 78000, min_gift: 100,
            gold: 0, place: null, last_gift: null, finished: false, plaque: [] });
          return r.fallback();
        });
        const paid = () => s.calls.filter((c) => /hr_(clan_found|title_buy|town_show|town_works_give|crier_send)$/.test(c.name) || (c.name === 'hr-accrue' && c.body.verb === 'unlock_buy')).length;
        const says2 = (b, l) => says(page, b, l);
        /* each: the window is up, its press, its line; a double-click asks and pays nothing, the next press is the answer and sends ONE */
        const asks = async (what, btn, line, gp, word) => {
          const was = await says2(btn, line), before = paid();
          if (!(await press(page, btn, 'CP-GOLD', { dbl: true, ms: 700 }))) return;
          const now = await says2(btn, line), want = 'Confirm | Pay ' + gp.toLocaleString('en-US') + ' gp? You\'ll have ' + (127449 - gp).toLocaleString('en-US') + ' left.';
          if (paid() !== before || now !== want) { fails.push('CP-GOLD ' + what + ' (' + word + ') reads ' + JSON.stringify(was) + ', then sent ' + (paid() - before) + ' on a double-click and reads ' + JSON.stringify(now) + ', want ' + JSON.stringify(want)); return; }
          await apart(page);
          await press(page, btn, 'CP-GOLD', { ms: 500 });
          if (paid() !== before + 1) fails.push('CP-GOLD the answer to ' + what + ' sent ' + (paid() - before));
          await apart(page);
        };
        const K = '[data-hs-win="clan"] ', V = '[data-hs-win="havora"] ', C = '[data-hs-win="character"] ', T = '[data-hs-win="chat"] ';
        await press(page, '[data-hs-group="social"]', 'CP-GOLD');
        await press(page, '[data-hs-open="clan"]', 'CP-GOLD');
        if (!(await wait(page, (q) => { const b = document.querySelector(q); return b && !b.disabled; }, K + '[data-hs-act="found"]'))) fails.push('CP-GOLD CONTROL: the clan quotes no price');
        else {
          /* QA pass 15 B: the name is checked BEFORE the price: its shape, then whether a clan has it, each said with no "Confirm" and nothing sent */
          const FOUND = K + '[data-hs-act="found"]';
          for (const [nm, tg, want] of [['X', 'WRD', 'Name must be 3 to 24 letters or digits'], ['Old Guard', 'WRD', 'Clan name taken'], ['The Wardens', 'W', 'Tag must be 2 to 4 letters or digits'],
            ['Game Master', 'GM', 'That name is reserved. Pick another.']]) {
            await page.fill(K + '.hcl-fname', nm); await page.fill(K + '.hcl-ftag', tg);
            const before = paid();
            await press(page, FOUND, 'CP-GOLD', { ms: 700 });
            const now = await says2(FOUND, K + '.hcl-msg');
            if (paid() !== before || now !== 'Found for 100,000 gp | ' + want) fails.push('CP-GOLD the name ' + JSON.stringify(nm + ' [' + tg + ']') + ' reads ' + JSON.stringify(now) + ', want its fault before any price (QA 15 B)');
            await apart(page);
          }
          /* CP-CLAN-NO (Security part D, D-3): an invite waiting in the window reads Join and Decline; Decline sends ONE
             hr_clan_invite_decline naming that clan, says so, and the invite goes with the server's next roster */
          const NO = K + '[data-hs-act="decline"][data-id="' + INV_CLAN + '"]';
          if (!(await wait(page, (q) => !!document.querySelector(q), NO))) fails.push('CP-CLAN-NO the window\'s invite has no Decline (part-d D-3)');
          else {
            await press(page, NO, 'CP-CLAN-NO', { ms: 900 });
            const sentNo = s.calls.filter((c) => c.name === 'hr_clan_invite_decline');
            if (sentNo.length !== 1 || sentNo[0].body.p_clan !== INV_CLAN) fails.push('CP-CLAN-NO the window\'s Decline sent ' + JSON.stringify(sentNo));
            if (!(await wait(page, ([m, q]) => /Declined Old Guard/.test((document.querySelector(m) || {}).textContent || '') && !document.querySelector(q), [K + '.hcl-msg', NO])))
              fails.push('CP-CLAN-NO after Decline the window reads ' + JSON.stringify(await says2(NO, K + '.hcl-msg')));
            await apart(page);
          }
          await page.fill(K + '.hcl-fname', 'The Wardens'); await page.fill(K + '.hcl-ftag', 'WRD');
          await asks('founding a clan', FOUND, K + '.hcl-msg', 100000, 'Found');
          await shot(page, 'clan-asked');
          /* CP-HAND (QA pass 15 B): Make leader asks once, naming who gets the clan; the answer sends ONE hr_clan_rank */
          s.mine = true;   // the window's next read (a search re-reads the roster) finds the clan this account leads
          await press(page, K + '[data-hs-act="search"]', 'CP-GOLD', { ms: 900 });
          const HAND = K + '[data-hs-act="hand"][data-id="' + UID_KELL + '"]';
          const ranks = () => s.calls.filter((c) => c.name === 'hr_clan_rank').length;
          if (!(await wait(page, (q) => !!document.querySelector(q), HAND))) fails.push('CP-GOLD CONTROL: the roster shows no Make leader for Kell');
          else {
            await press(page, HAND, 'CP-GOLD', { dbl: true, ms: 700 });
            const asked = await says2(HAND, K + '.hcl-msg');
            if (ranks() !== 0 || asked !== 'Confirm | Transfer leadership to Kell? The current leader becomes an Officer.') fails.push('CP-GOLD Make leader sent ' + ranks() + ' on a double-click and reads ' + JSON.stringify(asked) + ' (QA 15 B: one click gave the clan away)');
            await apart(page);
            await press(page, HAND, 'CP-GOLD', { ms: 600 });
            const sent = s.calls.filter((c) => c.name === 'hr_clan_rank');
            if (sent.length !== 1 || sent[0].body.p_rank !== 'leader' || sent[0].body.p_target !== UID_KELL) fails.push('CP-GOLD the answer sent ' + JSON.stringify(sent));
            /* QA pass 16: Remove and a rank are actions on another player: each asks once, naming them; the answer sends ONE */
            for (const [act, rpc, ask] of [['kick', 'clan_kick', 'Remove Kell from the clan?'], ['rank', 'hr_clan_rank', 'Promote Kell to Officer?']]) {
              const B = K + '[data-hs-act="' + act + '"][data-id="' + UID_KELL + '"]', n0 = s.calls.filter((c) => c.name === rpc).length;
              await apart(page);
              await press(page, B, 'CP-GOLD', { dbl: true, ms: 700 });
              const q = await says2(B, K + '.hcl-msg');
              if (s.calls.filter((c) => c.name === rpc).length !== n0 || q !== 'Confirm | ' + ask) fails.push('CP-GOLD the clan\'s ' + act + ' on Kell sent ' + (s.calls.filter((c) => c.name === rpc).length - n0) + ' on a double-click and reads ' + JSON.stringify(q) + ' (QA 16: Remove went on one press)');
              await apart(page);
              await press(page, B, 'CP-GOLD', { ms: 600 });
              if (s.calls.filter((c) => c.name === rpc).length !== n0 + 1) fails.push('CP-GOLD the answer to the clan\'s ' + act + ' sent ' + (s.calls.filter((c) => c.name === rpc).length - n0));
            }
          }
        }
        /* 1572-clan-basics.sql: claiming a clan asks once, naming who steps down; the answer sends ONE hr_clan_claim and the button goes */
        if (s.mine) {
          s.absent = true;
          await press(page, K + '[data-hs-act="policy"]', 'CP-GOLD', { ms: 900 });
          const CLAIM = K + '[data-hs-act="claim"]', claims = () => s.calls.filter((c) => c.name === 'hr_clan_claim').length;
          const shown = (q) => { const b = document.querySelector(q); return !!b && !!b.offsetParent; };
          if (!(await wait(page, shown, CLAIM))) fails.push('CP-GOLD CONTROL: an officer of an absent leader has no Claim Leadership');
          else {
            await apart(page);
            await press(page, CLAIM, 'CP-GOLD', { dbl: true, ms: 700 });
            const q = await says2(CLAIM, K + '.hcl-msg');
            if (claims() !== 0 || q !== 'Confirm | Claim leadership of The Wardens? The current leader, Kell, becomes an Officer.') fails.push('CP-GOLD Claim Leadership sent ' + claims() + ' on a double-click and reads ' + JSON.stringify(q));
            await shot(page, 'clan-claim');
            await apart(page);
            await press(page, CLAIM, 'CP-GOLD', { ms: 900 });
            if (claims() !== 1 || await page.evaluate(shown, CLAIM)) fails.push('CP-GOLD the answer to Claim Leadership sent ' + claims() + ', and the button ' + (await page.evaluate(shown, CLAIM) ? 'stands' : 'is gone'));
          }
        }
        if (await openWin(page, 'x', 'havora')) {
          await page.waitForTimeout(600);
          await asks('a powder', V + '[data-hs-act="powder"]', V + '.hh-intent-msg', 2000, 'Throw');
          await press(page, V + '[data-tab="round"]', 'CP-GOLD');
          await asks('a round', V + '[data-hs-act="round"]', V + '.hh-intent-msg', 5000, 'Stand a round');
          await press(page, V + '[data-tab="works"]', 'CP-GOLD', { ms: 900 });
          /* live audit 2026-12-07: one press of "Give 1,000 gp" gave gold away; every gift asks first now */
          await asks('a small gift', V + '.hv-works-gifts [data-hs-act="works-give"][data-amount="1000"]', V + '.hh-intent-msg', 1000, 'Give 1,000 gp');
          await asks('a gift of most of the purse', V + '.hv-works-max', V + '.hh-intent-msg', 78000, 'Donate Remaining Limit');
          await shot(page, 'works-asked');
        } else fails.push('CP-GOLD X did not open Havora');
        if (await openWin(page, 'c', 'character')) {
          await press(page, C + '[data-tab="titles"]', 'CP-GOLD');
          await asks('a title', C + '[data-hs-act="title-go"][data-title="ratbane"]', C + '.hw-cs-titles .hh-intent-msg', 1500, 'Claim');
        } else fails.push('CP-GOLD C did not open Character');
        /* QA pass 16: the Key Ring took 25,000 gp on one press */
        if (await openWin(page, 'b', 'inventory')) {
          await press(page, '[data-hs-win="inventory"] .hw-tab[data-tab="ring"]', 'CP-GOLD');
          await asks('the Key Ring', '[data-hs-win="inventory"] [data-hs-act="ring-unlock"]', '[data-hs-win="inventory"] .hh-intent-msg', 25000, 'Unlock');
        } else fails.push('CP-GOLD B did not open the bag');
        if (!(await page.$(T.trim()))) await openWin(page, 'Enter', 'chat');   // a new account's Chat starts small (8b.4)
        await page.evaluate((q) => { const b = document.querySelector(q + '[data-hs-act="crier"]'); if (b) b.click(); }, T);
        await page.waitForTimeout(700);
        await page.fill(T + '.hc-field', 'Selling hides').catch(() => null);
        await asks('the Town Crier', T + '[data-hs-act="crier-go"]', T + '.hc-crier-msg', 1000, 'Cry it');
        if (errors.length) fails.push('CP-GOLD console errors: ' + errors.join(' | ').slice(0, 300));
      }
      await ctx.close();
    }

    /* ── CP-AGE-BAR: the bar's stamina question ── */
    if (runs('CP-AGE-BAR')) {
      const { ctx, page, s, up } = await open({ mutateEnv: homeFrom(NEAR) });
      if (!up) fails.push('CP-AGE-BAR CONTROL: the page did not mount');
      else {
        const go = () => page.evaluate(() => { const b = document.querySelector('.hb-buy .hb-buy-go'); return b ? b.textContent : null; });
        await press(page, '[data-hs-act="stam-buy"]', 'CP-AGE-BAR', { ms: 500 });
        const first = await go();
        await press(page, '.hb-buy .hb-buy-go', 'CP-AGE-BAR', { ms: 700 });
        const asked = await go();
        if (!first || first === asked || !/1,400 gp/.test(asked || '')) fails.push('CP-AGE-BAR CONTROL: the bar reads ' + JSON.stringify([first, asked]));
        await older(page, 31000);
        if (await go() !== first) fails.push('CP-AGE-BAR 31 s later the bar\'s stamina question still reads ' + JSON.stringify(await go()));
        await press(page, '.hb-buy .hb-buy-go', 'CP-AGE-BAR', { ms: 600 });
        if (sent(s, 'hr_time_buy').length) fails.push('CP-AGE-BAR one press bought on a question asked 31 s ago');
      }
      await ctx.close();
    }

    /* ── CP-INVIEW: a confirm opens where the hand is (QA pass 16: the bag's sale opened under the fold at 1280x720, the press looked dead) ── */
    if (runs('CP-INVIEW')) for (const viewport of [{ width: 1280, height: 720 }, { width: 1024, height: 600 }, { width: 844, height: 390 }]) {
      const at = viewport.width + 'x' + viewport.height;
      const { ctx, page, up } = await open({ viewport, mutateEnv: homeFrom(NEAR) });
      if (!up || !(await openWin(page, 'b', 'inventory'))) { fails.push('CP-INVIEW CONTROL ' + at + ': the bag did not open'); await ctx.close(); continue; }
      /* the Gear kind shows Sell all in the tools row, so a confirm drawn under the tools stands a row away from Sell selected (a phone picks it) */
      await page.evaluate(() => {
        const W = '[data-hs-win="inventory"] ', b = document.querySelector(W + '.hw-cat[data-cat="gear"]'), pick = document.querySelector(W + 'select.hw-catpick');
        if (b && b.getClientRects().length) b.click();
        else if (pick) { pick.value = 'gear'; pick.dispatchEvent(new Event('change', { bubbles: true })); }
      });
      await page.waitForTimeout(250);
      const items = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="inventory"] .hw-pocket[data-item]')).map((li) => li.getAttribute('data-item')));
      for (const id of items) await page.click(I + '.hw-pocket[data-item="' + id + '"]', { modifiers: ['Control'], timeout: 2500 }).catch(() => {});
      /* as a player opens it: every box the window scrolls at its top */
      await page.evaluate(() => { for (const e of document.querySelectorAll('[data-hs-win="inventory"], [data-hs-win="inventory"] *')) if (e.scrollTop) e.scrollTop = 0; });
      if (!(await press(page, I + '[data-hs-act="sell-sel"]', 'CP-INVIEW', { ms: 700 }))) { await ctx.close(); continue; }
      const g = await page.evaluate(() => {
        const cf = document.querySelector('[data-hs-win="inventory"] .hw-confirm.is-on'), bulk = document.querySelector('[data-hs-win="inventory"] .hw-bulk.is-on');
        if (!cf || !bulk) return null;
        /* what the player can see of it: every box that clips it, and the screen */
        let top = 0, bottom = innerHeight;
        for (let p = cf.parentElement; p; p = p.parentElement) {
          const cs = getComputedStyle(p);
          if (cs.display === 'contents' || !/auto|scroll|hidden|clip/.test(cs.overflowY)) continue;   // a phone's columns are display: contents, no box
          const b = p.getBoundingClientRect();
          top = Math.max(top, b.top); bottom = Math.min(bottom, b.bottom);
        }
        const c = cf.getBoundingClientRect();
        return { cf: [Math.round(c.top), Math.round(c.bottom)], bulk: Math.round(bulk.getBoundingClientRect().bottom), seen: [Math.round(top), Math.round(bottom)],
          tools: !!document.querySelector('[data-hs-win="inventory"] .hw-tools [data-hs-act="sell-cat"].is-on') };
      });
      if (!g) fails.push('CP-INVIEW CONTROL ' + at + ': Sell Selected asked nothing');
      else {
        if (!g.tools) fails.push('CP-INVIEW CONTROL ' + at + ': Sell All is not in the tools row');
        if (g.cf[0] < g.seen[0] - 1 || g.cf[1] > g.seen[1] + 1) fails.push('CP-INVIEW ' + at + ': the sale\'s confirm opened out of view ' + JSON.stringify(g));
        if (g.cf[0] - g.bulk > 16) fails.push('CP-INVIEW ' + at + ': the sale\'s confirm opened ' + (g.cf[0] - g.bulk) + ' px under the row that asked it ' + JSON.stringify(g));
      }
      await ctx.close();
    }

    /* ── the heroes not on screen: the alert, the return card, the portrait; the real modules on the real page's DOM ── */
    if (runs('CP-AWAY', 'CP-ROOM', 'CP-PAID', 'CP-FACE', 'CP-WORDS', 'CP-CLAN-NO')) {
      const { ctx, page, up } = await open({ mutateEnv: homeFrom(NEAR) });
      if (!up) fails.push('CP-AWAY CONTROL: the page did not mount');
      else {
        const got = await page.evaluate(async ([far]) => {
          const AL = await import('/src/shell/widgets/alerts.js'), AW = await import('/src/shell/windows/away.js');
          const sid = '5d1c0f2e-0000-4000-8000-0000000000f1', sent = [];
          const sections = { hunt: { session_id: sid, hunt_id: far, ended: true, hero: {}, session: { id: sid, hunt: far, end_reason: 'left', preset: 0, phase: 'ended' } }, level: { xp: 900, level: 6, into: 1, need: 99 }, name: 'Bevis' };
          const cs = { slot: 1, status: 'open', record: { residue: {} }, read: (k) => sections[k], timeline: null, serverNow: () => Date.now(), async load() {}, setResidue() {}, restartHunt: async (x) => { sent.push('restart:' + x); return { ok: false, error: 'network' }; } };
          const alert = { key: 'a1', slot: 1, kind: 'ended', session: sid, action: 'restart', button: 'Start again', text: 'Bevis’s hunt has ended.', msg: '', pending: false, glyph: 'uiHourglass' };
          const away = { key: 'a2', slot: 1, kind: 'away', session: sid, action: 'show', button: 'See the hunt', msg: '', pending: false, at: 0, ended: true, said: '', facts: { name: 'Bevis', hunt: far, idle: true, place: 'x' } };
          const list = [alert, away];
          const plan = { ok: true, go: 1, gold: 0, heroes: [{ slot: 1, state: 'go', name: 'Bevis', hunt: far }] };
          const account = { characters: () => [cs], character: (n) => (n === 1 ? cs : null), lastRoster: () => [], server: { rpc: async (name) => { sent.push(name); return { ok: true, body: name === 'hr_carry_on' ? Object.assign({}, plan, { went: 1 }) : plan }; } } };
          const ctx = { doc: document, glyphs: {}, character: cs, account, peers: () => [cs], now: () => Date.now(), isPhone: () => false, show() {}, goTo() {},
            alerts: { list: () => list, mark(k, p, m) { const a = list.find((x) => x.key === k); if (a) { a.pending = p; a.msg = m || ''; } }, dismiss() {}, subscribe: () => () => {} },
            /* the alert line is pressed first with no card up (while the card stands no line stands beside it: widgets/alerts.js), then the card */
            wm: { up: false, isOpen(id) { return id === 'away' && this.up; }, openIds() { return this.up ? ['away'] : []; }, open() {}, close() {}, subscribe: () => () => {} } };
          const out = {}, threw = [];
          window.addEventListener('unhandledrejection', (e) => threw.push(String((e.reason && e.reason.stack) || e.reason)));
          const click = { type: 'click' };
          /* the alert */
          const el = document.createElement('div'); document.body.appendChild(el);
          el.innerHTML = AL.renderAlerts(ctx); AL.renderAlerts.patch(el, ctx);
          /* the lines: the ended one, never the away one (that is the card's) */
          out.lines = Array.from(el.querySelectorAll('.hw-alert-text'), (x) => x.textContent);
          const go = () => el.querySelector('[data-hs-act="alert-do"]');
          await AL.renderAlerts.act(ctx, el, 'alert-do', click, go());
          out.alert = [go().textContent, el.querySelector('.hw-alert-text').textContent, sent.length];
          await AL.renderAlerts.act(ctx, el, 'alert-do', click, go());
          out.alertSent = sent.splice(0);
          /* the return card */
          ctx.wm.up = true;
          /* while the card stands, no line stands beside it (Tyler 2026-12-07: three toasts beside the card) */
          AL.renderAlerts.patch(el, ctx);
          out.beside = el.querySelectorAll('.hw-alert-text').length;
          const body = document.createElement('div'); document.body.appendChild(body);
          body.innerHTML = AW.renderAway(ctx); AW.renderAway.patch(body, ctx);
          const ago = () => body.querySelector('.haway-hero [data-hs-act="away-go"]');
          AW.renderAway.act(ctx, body, 'away-go', click, ago());
          await new Promise((ok) => setTimeout(ok, 50));
          out.away = [ago().getAttribute('data-go'), ago().textContent, body.querySelector('.haway-lead-msg').textContent, sent.length];   // the first hero's press is the card's one press: its question stands under it
          AW.renderAway.act(ctx, body, 'away-go', click, ago());
          await new Promise((ok) => setTimeout(ok, 50));
          out.awaySent = sent.splice(0);
          /* Carry on, its plan read as the card opens */
          AW.renderAway.follow(ctx, () => AW.renderAway.patch(body, ctx));
          await new Promise((ok) => setTimeout(ok, 80));
          sent.splice(0);
          const carry = () => body.querySelector('[data-hs-act="away-carry"]');
          AW.renderAway.act(ctx, body, 'away-carry', click, carry());
          await new Promise((ok) => setTimeout(ok, 50));
          out.carry = [carry().textContent, body.querySelector('.haway-lead-msg').textContent, sent.slice()];
          AW.renderAway.act(ctx, body, 'away-carry', click, carry());
          await new Promise((ok) => setTimeout(ok, 80));
          out.carrySent = sent.splice(0);
          /* Equip upgrades and go back in */
          const need = document.createElement('button'); need.setAttribute('data-slot', '1'); need.setAttribute('data-go', 'regear'); need.setAttribute('data-slots', '1');
          AW.renderAway.act(ctx, body, 'away-need', click, need);
          await new Promise((ok) => setTimeout(ok, 50));
          out.regear = [body.querySelector('.haway-needs-msg').textContent, sent.slice()];
          /* a portrait in a hero's colors */
          const HF = await import('/src/shell/hero-face.js');
          const c = document.createElement('canvas'); c.width = 22; c.height = 20; document.body.appendChild(c);
          const ink = () => Array.from(c.getContext('2d').getImageData(0, 0, 22, 20).data).filter((v, i) => i % 4 === 3 && v > 0).length;
          HF.paintFace(document, c, 'outfit_knight', null, [21, 21, 22, 20]);
          out.faceBare = ink();
          HF.paintFace(document, c, 'outfit_knight', '4.9.3.0', [21, 21, 22, 20]);
          for (let i = 0; i < 60 && !ink(); i++) await new Promise((ok) => setTimeout(ok, 100));
          const one = c.toDataURL();
          const ink1 = ink();
          HF.paintFace(document, c, 'outfit_knight', '12.2.3.0', [21, 21, 22, 20]);
          for (let i = 0; i < 60 && !ink(); i++) await new Promise((ok) => setTimeout(ok, 100));
          out.face = [ink1, ink(), one !== c.toDataURL()];
          /* Bless all over two heroes (one hero's free Blessing is bought unasked): nothing to pay, the next free and one priced, priced */
          const SV = await import('/src/shell/windows/services.js');
          const bless = (...prices) => {
            const two = prices.map((price, slot) => { const at = { tiers: [{ tier: 1, permille: 500, price, held: false }], held: [], permille: 0, free_until: 30 }; return { slot, status: 'open', record: { residue: {} }, read: (k) => (k === 'blessings' ? at : undefined) }; });
            const host = document.createElement('div'); document.body.appendChild(host);
            host.innerHTML = SV.servicesPaneHtml();
            const sx = { doc: document, glyphs: {}, character: two[0], account: { characters: () => two }, peers: () => two, now: () => Date.now() };
            SV.patchServicesPane(host, sx);
            SV.actServicesPane(sx, host, 'bless-all', click, host.querySelector('[data-hs-act="bless-all"]'));
            const q = host.querySelector('.hw-bless-confirm.is-on .hw-confirm-q');
            host.remove();
            return q ? q.textContent : null;
          };
          out.bless = [bless(0, 0), bless(0, 40), bless(40, 40)];
          el.remove(); body.remove(); c.remove();
          return threw.length ? { threw: threw[0] } : out;
        }, [FAR]).catch((e) => ({ threw: String(e).slice(0, 400) }));
        if (got.threw) fails.push('HARNESS CP-AWAY threw: ' + got.threw);
        else {
          const floor = HUNT_INDEX[FAR].band[0];
          if (JSON.stringify(got.lines) !== JSON.stringify(['Bevis’s hunt has ended.'])) fails.push('CP-AWAY the alerts read ' + JSON.stringify(got.lines) + ': the ended line alone, the away line is the card\'s');
          if (got.beside) fails.push('CP-AWAY ' + got.beside + ' line(s) stand beside the away card');
          if (got.alert[0] !== 'Enter Anyway' || !/Levels under .*Press again to go\.$/.test(got.alert[1]) || got.alert[2] !== 0) fails.push('CP-AWAY the alert\'s Start again over a ground above the hero: ' + JSON.stringify(got.alert));
          if (JSON.stringify(got.alertSent.map((x) => x.split(':')[0])) !== '["restart"]') fails.push('CP-AWAY the answer to Start again sent ' + JSON.stringify(got.alertSent));
          if (got.away[0] !== 'again' || got.away[1] !== 'Enter Anyway' || !/Levels under .*Press again to go\.$/.test(got.away[2]) || got.away[3] !== 0) fails.push('CP-AWAY the return card\'s Hunt Again: ' + JSON.stringify(got.away));
          if (JSON.stringify(got.awaySent.map((x) => x.split(':')[0])) !== '["restart"]') fails.push('CP-AWAY the answer to the return card\'s Hunt Again sent ' + JSON.stringify(got.awaySent));
          if (got.carry[0] !== 'Enter Anyway' || !new RegExp('Under Level ' + floor + '.*: Bevis \\(6\\)\\. Press again to go\\.$').test(got.carry[1]) || got.carry[2].includes('hr_carry_on')) fails.push('CP-AWAY Carry on over a ground above a hero: ' + JSON.stringify(got.carry));
          if (!got.carrySent.includes('hr_carry_on')) fails.push('CP-AWAY the answer to Carry on sent ' + JSON.stringify(got.carrySent));
          if (!new RegExp('Under Level ' + floor + '.*: Bevis \\(6\\)\\. Press again to go\\.$').test(got.regear[0]) || got.regear[1].length) fails.push('CP-AWAY Equip Upgrades and Hunt: ' + JSON.stringify(got.regear));
          if (JSON.stringify(got.bless) !== JSON.stringify(['Bless 2 heroes? Cost: Free. Each death uses up one Blessing.', 'Bless 2 heroes? Next Blessing: Free. Each death uses up one Blessing.', 'Bless 2 heroes? Cost: 40 gp. Each death uses up one Blessing.'])) fails.push('CP-WORDS Bless all asks ' + JSON.stringify(got.bless));
          if (got.faceBare !== 0 || !(got.face[0] > 40) || !(got.face[1] > 40) || !got.face[2]) fails.push('CP-FACE a portrait in a hero\'s colors draws ' + JSON.stringify([got.faceBare, got.face]));
        }
        /* CP-CLAN-NO (pre-EA Security review part D, D-3: a clan's invite alert had Accept and no way to say no): the line is made from the
           data row as the alert centre makes it, reads Accept and Decline; Decline sends ONE hr_clan_invite_decline naming the clan and the line
           goes; Accept is still the account's join */
        const no = await page.evaluate(async () => {
          const AL = await import('/src/shell/widgets/alerts.js'), AD = await import('/src/data/alerts.js');
          const kind = AD.ALERT_KINDS.find((k) => k.id === 'claninvite'), clanId = 'eeeeeeee-0000-4000-8000-0000000000e1', sent = [], gone = [];
          const cs = { slot: 0, status: 'open', record: { residue: {} }, read: () => undefined };
          const mk = (key) => ({ key, slot: 0, kind: 'claninvite', action: kind.action, button: kind.button, decline: kind.decline || null, clanId,
            text: 'Kell invited you to [WRD] The Wardens', msg: '', pending: false, glyph: kind.glyph });
          const list = [mk('c1'), mk('c2')];
          const account = { characters: () => [cs], server: { rpc: async (name, args) => { sent.push([name, args]); return { ok: true, body: { ok: true } }; } } };
          const ctx = { doc: document, glyphs: {}, character: cs, account, peers: () => [cs], now: () => Date.now(), isPhone: () => false, show() {}, goTo() {},
            alerts: { list: () => list.filter((a) => !gone.includes(a.key)), mark(k, p, m) { const a = list.find((x) => x.key === k); if (a) { a.pending = p; a.msg = m || ''; } },
              dismiss(k) { gone.push(k); }, subscribe: () => () => {} } };
          const el = document.createElement('div'); document.body.appendChild(el);
          el.innerHTML = AL.renderAlerts(ctx); el.setAttribute('data-shown', '2'); AL.renderAlerts.patch(el, ctx);
          const btn = (key, act) => el.querySelector('[data-hs-act="' + act + '"][data-alert="' + key + '"]');
          const out = { words: [btn('c1', 'alert-do').textContent, btn('c1', 'alert-no').textContent, btn('c1', 'alert-no').hidden] };
          await AL.renderAlerts.act(ctx, el, 'alert-no', { type: 'click' }, btn('c1', 'alert-no'));
          out.no = [sent.splice(0), gone.slice()];
          await AL.renderAlerts.act(ctx, el, 'alert-do', { type: 'click' }, btn('c2', 'alert-do'));
          out.yes = [sent.splice(0), gone.slice()];
          el.remove();
          return out;
        }).catch((e) => ({ threw: String(e).slice(0, 400) }));
        const ID = 'eeeeeeee-0000-4000-8000-0000000000e1';
        if (no.threw) fails.push('HARNESS CP-CLAN-NO threw: ' + no.threw);
        else {
          if (JSON.stringify(no.words) !== '["Accept","Decline",false]') fails.push('CP-CLAN-NO a clan invite\'s alert reads ' + JSON.stringify(no.words) + ', want Accept and Decline (part-d D-3: no way to say no)');
          if (JSON.stringify(no.no) !== JSON.stringify([[['hr_clan_invite_decline', { p_clan: ID }]], ['c1']])) fails.push('CP-CLAN-NO Decline sent ' + JSON.stringify(no.no) + ', want ONE hr_clan_invite_decline naming the clan, and the line gone');
          if (JSON.stringify(no.yes) !== JSON.stringify([[['clan_join', { p_clan_id: ID }]], ['c1', 'c2']])) fails.push('CP-CLAN-NO Accept sent ' + JSON.stringify(no.yes) + ', want the join');
        }
        /* CP-ROOM: the two boss rooms, the real panes on the real page's DOM, a hero with a Blessing on */
        const xp = charXpForLevel(90) + 1234, half = levelDeathLoss(xp) - Math.floor(levelDeathLoss(xp) / 2);
        const room = await page.evaluate(async ([levelXp]) => {
          const BC = await import('/src/shell/windows/boss-call-pane.js'), BH = await import('/src/shell/windows/boss-hall-pane.js'), HD = await import('/src/data/boss-halls.js');
          const hall = HD.hallFromGround('krells_hold');
          const ROOMS = { call: 'millrace_sewer_called', hall: 'krells_hold_hall' };
          let plan = { risk: 'careful', rooms: {} }, seats = [{ seat: 0, name: 'Bevis', level: 90 }, { seat: 1, name: 'Fenn', level: 90 }], leader = 0, refuse = false;
          const calls = [];
          const hero = (slot, name, held) => {
            const at = { level: { xp: levelXp, level: 90, into: 1, need: 99 }, name, inventory: { [hall.key]: 1 },
              blessings: { held: held ? [1] : [], permille: held ? 500 : 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 14635, held }] },
            };
            const read = (k) => (k === 'danger' ? { risk: plan.risk, rooms: plan.rooms, held: {}, playing: null }
              : k === 'party' ? { id: '5d1c0f2e-0000-4000-8000-00000000aa01', self_seat: slot, leader_seat: leader, max: 4, members: seats } : at[k]);
            return { slot, status: 'open', record: { residue: {} }, read, load: async () => {}, timeline: null, serverNow: () => Date.now() };
          };
          const me = hero(0, 'Bevis', true), fenn = hero(1, 'Fenn', false);
          const quote = { call: 'rat_king', available: true, why: null, who: null, price: 0, fight_fee: 0, fee_pm: 1000, event: null, fight_stamina_ms: 120000, max_fights: 3, limit_ms: 600000, stamina_ms: 28800000,
            covers: 3, heroes: 1, seats: 2, alone: false, drops: [], danger: { boss_level: 25, under: 0, lowest: 90, tank: true, healer: true, no_food: 0 }, totals: { fee: [0, 0, 0], stamina_ms: [120000, 240000, 360000] } };
          const ctx = { doc: document, glyphs: {}, character: me, peers: () => [me, fenn], now: () => Date.now(), refresh() {}, account: { characters: () => [me, fenn], server: { rpc: async (fn, body) => {
            calls.push([fn, body]);
            return fn === 'hr_hunt_party_warn' && refuse ? { ok: false, error: 'rate_limited', body: { ok: false, error: 'rate_limited' } } : { ok: true, body: { ok: true, quote, under: [], floor: null, envelope: {} } };
          } } } };
          const PS = await import('/src/session/party-sections.js');
          /* the panels' own module, by the URL they loaded it under */
          const AA = await import(new URL((await (await fetch('/src/shell/windows/boss-call-pane.js')).text()).match(/'([^']*armed-ask.js[^']*)'/)[1], location.origin + '/src/shell/windows/').href);
          const PANEL = { call: [BC.callHtml, BC.patchCall, BC.actCall, 'call-warn', 'millrace_sewer', 'call-no'], hall: [BH.hallHtml, BH.patchHall, BH.actHall, 'hall-warn', 'krells_hold', 'hall-no'] };
          /* one reading of a panel: the plan, the seats and who leads as the server says them; `pick` a press of the Risk */
          const read = async (k, o) => {
            const [html, patch, act, warn, hunt, no] = PANEL[k];
            plan = { risk: o.risk || 'steady', rooms: o.pick ? { [ROOMS[k]]: o.pick } : {} }; leader = o.leader || 0; refuse = !!o.refuse; calls.length = 0;
            seats = seats.slice(0, 2).concat(o.stranger ? [{ seat: 2, name: 'Oda', level: 90 }] : []);
            const host = document.createElement('div'); document.body.appendChild(host); host.innerHTML = html();
            const paint = () => patch(host, ctx, { hunt, party: PS.partyMembershipOf(me), now: null, pending: false, other: false });
            const settle = async () => { paint(); await new Promise((ok) => setTimeout(ok, 60)); paint(); };
            await settle();
            const lines = [...host.querySelectorAll('.hw-room-die li')];
            const above = host.querySelector('.hw-room-die').compareDocumentPosition(host.querySelector('.hw-call-press')) & 4 ? 'above' : 'below';
            const segs = [...host.querySelectorAll('[data-hs-act="room-risk"]')];
            const picked = () => segs.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-risk')).join();
            const out = { lines: lines.map((li) => li.textContent), red: lines.map((li) => li.classList.contains('is-short')).join(), above, picked: picked(), off: segs.every((b) => b.disabled), note2: host.querySelector('.hw-room-risk .hw-stance-note').textContent };
            if (o.press) { act(ctx, 'room-risk', paint, () => Promise.resolve({}), segs.find((b) => b.getAttribute('data-risk') === o.press)); await settle(); out.after = picked(); }
            else { act(ctx, warn, paint, () => Promise.resolve({}), null); await settle(); }
            const note = host.querySelector('.hw-call-warn.is-on .hw-room-note-die');
            out.note = note ? note.textContent.split('\n') : null;
            out.ends = note ? / retreats\n?$|Ends when the party retreats/.test(host.querySelector('.hw-call-warn.is-on').textContent) : null;
            out.sent = calls.filter((c) => c[0] !== 'hr_boss_call_view' && c[1].p_hunt !== null).map((c) => [c[0], c[1].p_hunt, c[1].p_risk || null]);
            /* the confirm, and a Start that waits for the friends told (1912-party-told-before-bold.sql): the telling stands while it is out, and goes once it is answered */
            if (o.wait) {
              let answer; const taken = async () => { const at = Date.now() + 60000; AA.ageAsks(at); AA.ageAsks(at + AA.TOLD_BACK_MS + 1); await new Promise((ok) => setTimeout(ok, 20)); return calls.filter((c) => c[0] === 'hr_hunt_party_warn' && c[1].p_hunt === null).length; };
              let ran = 0; act(ctx, k + '-go', paint, () => { ran += 1; return new Promise((ok) => { answer = ok; }); }, null);
              out.wait = [ran, await taken()]; answer({ ok: false, error: 'party_told' }); await settle(); out.wait.push(await taken());
            }
            act(ctx, no, paint, () => Promise.resolve({}), null);
            /* Not yet: what was told is taken back once the confirm has been over a moment (1115-far-pick-taken-back.sql) */
            if (o.back) { const at = Date.now() + 60000; AA.ageAsks(at); AA.ageAsks(at + AA.TOLD_BACK_MS + 1); await new Promise((ok) => setTimeout(ok, 20)); out.back = calls.filter((c) => c[0] === 'hr_hunt_party_warn' && c[1].p_hunt === null).length; }
            host.remove();
            return out;
          };
          const out = { seated: !!PS.partyMembershipOf(fenn) };
          for (const k of ['call', 'hall']) {
            /* no pick plays the default, whatever the plan's Depth Limit made its stance (3600-one-depth-rule.sql) */
            out[k] = { safe: await read(k, { pick: 'careful', stranger: true }), bold: await read(k, { risk: 'steady', pick: 'bold' }), plan: await read(k, { risk: 'bold', pick: 'steady' }), none: await read(k, { risk: 'bold' }),
              told: await read(k, { pick: 'bold', stranger: true, back: true }), untold: await read(k, { pick: 'bold', stranger: true, refuse: true }), press: await read(k, { pick: 'bold', press: 'steady' }), same: await read(k, { pick: 'bold', press: 'bold' }),
              member: await read(k, { pick: 'bold', stranger: true, leader: 2 }), wait: await read(k, { pick: 'bold', stranger: true, wait: true }) };
          }
          return Object.assign(out, { rooms: ROOMS });
        }, [xp]).catch((e) => ({ threw: String(e).slice(0, 400) }));
        if (room.threw) fails.push('HARNESS CP-ROOM threw: ' + room.threw);
        else for (const k of ['call', 'hall']) {
          const r = room[k], hunt = room.rooms[k], eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
          const want = ['Death: Possible', 'Death: about −' + half.toLocaleString('en-US') + ' Level XP + skill XP (with Blessings)', 'Blessings: 1 / 1 (−50% XP loss on death)']
            .concat(room.seated ? ['Death, Fenn: about −' + levelDeathLoss(xp).toLocaleString('en-US') + ' Level XP + skill XP'] : []);
          const says = (w, at, lines, red) => { if (!eq(at.lines, lines) || at.above !== 'above' || at.red !== lines.map(() => red).join()) fails.push('CP-ROOM the ' + k + ' on ' + w + ' says before its press (' + at.above + ', red ' + at.red + ') ' + JSON.stringify(at.lines)); };
          const asks = (w, at, lines, falls) => { if (!eq(at.note, lines) || at.ends !== falls) fails.push('CP-ROOM the ' + k + '\'s confirm on ' + w + ' says ' + JSON.stringify(at.note) + ', ends on a fall back: ' + at.ends); };
          const careful = ['Retreat: Below 45% Health (Tank 31%)'], steady = ['Retreat: Below 25% Health (Tank 17%)'];
          says('Careful', r.safe, careful, 'false'); asks('Careful', r.safe, careful, true);
          says('its own Bold pick', r.bold, want, 'true'); asks('its own Bold pick', r.bold, want, false);
          says('its own Steady pick over a Bold plan', r.plan, steady, 'false'); asks('its own Steady pick', r.plan, steady, true);
          says('no pick beside a Bold plan', r.none, steady, 'false');
          if ([r.safe.picked, r.bold.picked, r.plan.picked, r.none.picked].join() !== 'careful,bold,steady,steady') fails.push('CP-ROOM the ' + k + '\'s pick reads ' + [r.safe.picked, r.bold.picked, r.plan.picked, r.none.picked].join());
          /* a press on a Risk that can kill tells the other account's seat first, and only then asks; nobody is told on a safe Risk or in a party of this account's own */
          if (r.safe.sent.length || r.bold.sent.length) fails.push('CP-ROOM the ' + k + ' told somebody on a safe Risk or in its own party: ' + JSON.stringify([r.safe.sent, r.bold.sent]));
          if (!eq(r.told.sent, [['hr_hunt_party_warn', hunt, null]]) || !r.told.note) fails.push('CP-ROOM the ' + k + '\'s Bold press with another account seated sent ' + JSON.stringify(r.told.sent) + ', asked ' + !!r.told.note);
          if (r.told.back !== 1) fails.push('CP-ROOM the ' + k + '\'s Not yet took the telling back ' + r.told.back + ' times, want once');
          if (!eq(r.wait.wait, [1, 0, 1])) fails.push('CP-ROOM the ' + k + '\'s Start that waits for a told friend: ran, taken back while out, taken back after = ' + JSON.stringify(r.wait.wait));
          if (!eq(r.untold.sent, [['hr_hunt_party_warn', hunt, null]]) || r.untold.note) fails.push('CP-ROOM the ' + k + ' asks though the party was not told');
          /* the pick: one intent, moved only by the server's own section; the one it stands on sends nothing */
          if (!eq(r.press.sent, [['hr_hunt_room_risk_set', hunt, 'steady']]) || r.press.after !== 'bold' || r.press.note) fails.push('CP-ROOM the ' + k + '\'s Steady press sent ' + JSON.stringify(r.press.sent) + ', the pick reads ' + r.press.after);
          if (r.same.sent.length) fails.push('CP-ROOM the ' + k + '\'s standing Risk pressed again sent ' + JSON.stringify(r.same.sent));
          if (!eq(r.member.lines, ['Death: Bold Only']) || !r.member.off || r.member.picked !== '' || r.member.note2 !== 'Risk set by party leader') fails.push('CP-ROOM a member at the ' + k + ' reads ' + JSON.stringify([r.member.lines, r.member.off, r.member.picked, r.member.note2]));
        }
        if (!room.threw && !room.seated) fails.push('CP-ROOM CONTROL: the second hero is in no party');
        /* CP-PAID: the analyzer's lines are what was paid */
        const paid = await page.evaluate(async () => {
          const HS = await import('/src/session/hunt-sections.js');
          const cs = (store, gold, rows) => ({ read: (k) => (k === 'hunt_settings' ? { preset: 0, presets: [], slots: [], store: rows } : undefined), a: { hunt_ms: 1, hero: { kills: 1, xp: {}, supplies: { own: { cooked_shrimp: 2 }, store, store_gold: gold } } } });
          const row = (id, price) => ({ id, kind: 'heal', partner: 'cooked_shrimp', heals: 1, mana: 0, price });
          const of = (c) => { const v = HS.analyzerFrom(c, c.a).hero; return { lines: v.supplies.filter((x) => x.source === 'store').map((x) => x.gold), total: v.storePaid }; };
          const rows = [row('salted_shrimp', 4), row('thin_turnip_juice', 10)];
          return { moved: of(cs({ salted_shrimp: 217, thin_turnip_juice: 42 }, 1163, rows)), exact: of(cs({ salted_shrimp: 10, thin_turnip_juice: 2 }, 60, rows)), one: of(cs({ salted_shrimp: 386 }, 1270, rows)) };
        });
        if (JSON.stringify(paid) !== '{"moved":{"lines":[null,null],"total":1163},"exact":{"lines":[40,20],"total":null},"one":{"lines":[1270],"total":null}}') fails.push('CP-PAID the supplies used read ' + JSON.stringify(paid));
      }
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['CP-GO Hunt Again goes unasked', 'src/shell/windows/hunt-summary.js', "else if (how === 'enter' && !askedFirst(ctx, cs, sc, repaint, args.hunt, how)) runIntent(", "else if (how === 'enter') runIntent("],
  ['CP-GO the rule asks nobody', 'src/shell/go-ask.js', "  return !o.compared && rangeWords(r, level) ?", '  return false ?'],
  ['CP-DRY Enter goes unasked with no Stamina', 'src/shell/windows/hunts.js', 'dry: dryWords(sends, hunt), yard: yardWords(sends) });', 'yard: yardWords(sends) });'],
  ['CP-DRY Hunt again goes unasked with no Stamina', 'src/shell/windows/hunt-summary.js', 'dry: dryWords(heroes, hunt), yard: yardWords(heroes) });', 'yard: yardWords(heroes) });'],
  ['CP-GO the plan goes unasked', 'src/shell/windows/company-pane.js', 'if (!sc.pending && asksFirst(sc, undo ? null : planAskOf(cs, hunt))) {', 'if (false) {'],
  ['CP-GO the plan and Enter share one ask', 'src/shell/go-ask.js', "return ask ? { key: ask.key + ':plan',", 'return ask ? { key: ask.key,'],
  ['CP-AWAY Start again goes unasked', 'src/shell/widgets/alerts.js', 'if (asksFirst(asksOf(el), askOf(ctx, a), a.key)) {', 'if (false) {'],
  ['CP-AWAY the lines stand beside the away card', 'src/shell/widgets/alerts.js', "  if (ctx.wm && typeof ctx.wm.isOpen === 'function' && (ctx.wm.isOpen('away') || (ctx.wm.isOpen('hunt-summary') && returnOf(ctx)))) return [];\n", ''],
  ['CP-AWAY the away line is a line in the alerts too', 'src/shell/widgets/alerts.js', ".filter((a) => a.kind !== 'away')", ''],
  ['CP-AWAY the return card\'s Hunt Again goes unasked', 'src/shell/windows/away.js', 'if (againAsked(ctx, a)) renderAway.patch(body, ctx); else restart(ctx, body, a);', 'restart(ctx, body, a);'],
  ['CP-AWAY Carry on goes unasked', 'src/shell/carry-on.js', '  if (ask && !askStands(s, ask.key)) {', '  if (false) {'],
  ['CP-AWAY Equip upgrades goes unasked', 'src/shell/needs-you/press.js', '    ask: regearAsk,\n', ''],
  ['CP-TWICE a double-click answers', 'src/shell/press-ack.js', 'if (!(e.detail > 1) && !e.repeat) first =', 'if (!e.repeat) first ='],
  ['CP-TWICE a held key answers', 'src/shell/press-ack.js', 'if (!(e.detail > 1) && !e.repeat) first =', 'if (!(e.detail > 1)) first ='],
  ['CP-GO the first press goes', 'src/shell/armed-ask.js', '  armAsk(sc, ask.key, ask.words, at);\n  return true;', '  armAsk(sc, ask.key, ask.words, at);\n  return false;'],
  ['CP-LEAVE a close keeps the ask', 'src/shell/shell.js', 'offAsks = followAsks(wm, () => uiIron(doc));', 'offAsks = () => {};'],
  ['CP-LEAVE the spoken ask outlives its window', 'src/shell/armed-ask.js', '    dropAsk(sc);\n    Object.assign(sc, rest);', '    Object.assign(sc, rest);'],
  ['CP-LEAVE the drawn ask outlives its window', 'src/shell/armed-ask.js', '    dropAsk(sc);\n    Object.assign(sc, rest);', '    dropAsk(sc);'],
  ['CP-LEAVE a Shop tab keeps the ask', 'src/shell/windows/shop.js', "sc.tab = el.getAttribute('data-tab'); leaveAsks('shop');", "sc.tab = el.getAttribute('data-tab'); sc.confirm = null;"],
  ['CP-MOVED the stamina question stands at any price', 'src/shell/windows/services.js', '(!canStam || staminaAskWords(q) !== sc.confirm)', '!canStam'],
  ['CP-MOVED the sale stands over a stack that moved', 'src/shell/bag-model.js', ' || plan.lines.some((l) => !(have.get(l.item) >= l.qty));', ';'],
  ['CP-WORDS free costs 0 gp', 'src/shell/windows/services.js', "const cost = free ? t('shop.bless_cost_free') : !price ? t('shop.bless_cost_next_free') :", "const cost ="],
  ['CP-WORDS Equip still says Equip', 'src/shell/windows/inventory/state.js', "? 'controls.sure' : 'controls.equip')", "? 'controls.equip' : 'controls.equip')"],
  ['CP-PAID a line is the count at today\'s price', 'src/session/hunt-sections.js', 'gold: exact ? b.at : bought.length === 1 ? paid : null', 'gold: b.at'],
  ['CP-FACE the colors are never drawn', 'src/shell/hero-face.js', 'dyes: dyesOf(colors, doc), masks, crop', 'dyes: [], masks, crop'],
  ['CP-AGE what a window is open on ages out', 'src/shell/armed-ask.js', '  if (open) OPEN.set(sc, open);', '  if (open) Object.assign(rest, open);'],
  ['CP-AGE a question never ages', 'src/shell/shell.js', " ageAsks(Date.now());   // a question nobody answered ends on this pass, before the windows it stands in are patched\n", '\n'],
  ['CP-AGE a spoken question never ages', 'src/shell/armed-ask.js', 'else if (old(SPOKEN.get(sc.asked), now)) { dropAsk(sc); ended = true; }', ''],
  ['CP-AGE a drawn question never ages', 'src/shell/armed-ask.js', 'else if (old(up.at, now)) { sc[k] = rest[k]; seen.delete(k); ended = true; }', ''],
  ['CP-AGE a purchase in flight ages', 'src/shell/armed-ask.js', '    if (sc.pending) continue;\n', ''],
  ['CP-BLESS the end card\'s Bless goes unasked', 'src/shell/windows/hunt-summary.js', 'if (ask && !askStands(sc, ask.key)) { armAsk(', 'if (false) { armAsk('],
  ['CP-BLESS its question reads as Hunt Again\'s', 'src/shell/windows/hunt-summary.js', 'askUp(sc) && !blessAsked(sc) && !aloneUp ?', 'askUp(sc) && !aloneUp ?'],
  ['CP-ROOM the call says no death before its press', 'src/shell/windows/boss-call-pane.js', "  const r = patchRisk(box, ctx, { room: call.hunt, sc, party: v.party, now: v.now, off: v.pending });", "  const r = patchRisk(box, ctx, { room: call.hunt, sc, party: v.party, now: true, off: v.pending });"],
  ['CP-ROOM the call\'s confirm says no death', 'src/shell/windows/boss-call-pane.js', "r.lines.join('\\n')", "''"],
  ['CP-ROOM the hall says no death before its press', 'src/shell/windows/boss-hall-pane.js', "  const r = patchRisk(box, ctx, { room: hall.hunt, sc, party: v.party, now: v.now, off: v.pending });", "  const r = patchRisk(box, ctx, { room: hall.hunt, sc, party: v.party, now: true, off: v.pending });"],
  ['CP-ROOM the hall\'s confirm says no death', 'src/shell/windows/boss-hall-pane.js', "r.lines.join('\\n')", "''"],
  ['CP-ROOM the room forgets its own pick', 'src/session/room-risk.js', "(isObj(d.rooms) && Object.hasOwn(d.rooms, hunt) && stance(d.rooms[hunt])) || DEFAULT_RISK", "DEFAULT_RISK"],
  ['CP-ROOM the pick moves before the server', 'src/shell/windows/room-risk.js', "  sc.warned = false;\n  runIntent(", "  sc.warned = false;\n  el.parentElement.querySelectorAll('[data-risk]').forEach((b) => b.setAttribute('aria-pressed', String(b === el)));\n  if (false) runIntent("],
  ['CP-ROOM Bold tells nobody', 'src/shell/windows/room-risk.js', "!roomRiskKills(roomRiskOf(ctx.character, room)) || !strangersIn(ctx, party)", "true"],
  ['CP-ROOM the ask stands though nobody was told', 'src/shell/windows/room-risk.js', "if (r && r.ok) { toldDrawn(", "if (r) { toldDrawn("],
  ['CP-ROOM the telling is taken back under the Start that waits for it', 'src/shell/windows/room-risk.js', "() => !!sc.warned || !!sc.out,", "() => !!sc.warned,"],
  ['CP-ROOM Not yet leaves the party told', 'src/shell/windows/room-risk.js', "toldDrawn(sc, ctx.character, () => !!sc.warned || !!sc.out,", "toldDrawn(sc, ctx.character, () => true,"],
  ['CP-ROOM a safe Risk says a death', 'src/shell/room-death.js', "  if (RISKS[risk].breakOff !== false) return", "  if (false) return"],
  ['CP-ROOM the Blessing cuts nothing', 'src/shell/room-death.js', 'cut: b ? b.permille : 0', 'cut: 0'],
  ['CP-GOLD every gold ask goes unasked', 'src/shell/intent-words.js', "  return asksFirst(sc, { key: what + price,", "  return price < 0 && asksFirst(sc, { key: what + price,"],
  ['CP-GOLD a clan is founded on one press', 'src/shell/windows/clan.js', '    if (!askStands(st, key + r.price)) {', '    if (false) {'],
  /* QA pass 15 B: the name is checked before the price, and Make leader asks once */
  ['CP-GOLD a malformed clan name is asked the price first', 'src/shell/windows/clan.js', "    if (fault) { st.msg = refusalWords(fault, 'clan'); renderClan.patch(body, ctx); return true; }\n", ''],
  ['CP-GOLD a taken clan name is asked the price first', 'src/shell/windows/clan.js', "        if (refused) st.msg = refusalWords(refused, 'clan');\n        else paysFirst(st, ctx.character, key, r.price);", '        paysFirst(st, ctx.character, key, r.price);'],
  /* Security part D, D-2: the server's word on a name (a staff word, a taken name) is said before the price */
  ['CP-GOLD the server\'s word on a name is dropped', 'src/session/clan-intents.js', '  return !r.ok && NAME_FAULTS.has(r.error) ? r.error : null;', '  return null;'],
  /* Security part D, D-3: a clan's invite can be declined */
  ['CP-CLAN-NO a clan invite has no Decline', 'src/data/alerts.js', "action: 'clanjoin', button: 'Accept', decline: 'Decline' })", "action: 'clanjoin', button: 'Accept' })"],
  ['CP-CLAN-NO Decline accepts', 'src/shell/widgets/alerts.js', '(yes ? m.join(ctx.account, a.clanId) : m.decline(ctx.account, a.clanId))', 'm.join(ctx.account, a.clanId)'],
  ['CP-CLAN-NO Decline names no clan', 'src/session/clan-intents.js', "server.rpc('hr_clan_invite_decline', { p_clan: id })", "server.rpc('hr_clan_invite_decline', {})"],
  ['CP-CLAN-NO the window\'s invite has no Decline', 'src/shell/windows/clan.js', "      + '<button type=\"button\" class=\"hh-tool\" data-hs-act=\"decline\" data-id=\"' + esc(c.id) + '\">' + esc(t('clan.decline')) + '</button></span></li>'),", "      + '</span></li>'),"],
  ['CP-CLAN-NO the window\'s Decline joins', 'src/shell/windows/clan.js', 'settle(ctx, body, st, decline(ctx.account, id),', 'settle(ctx, body, st, join(ctx.account, id),'],
  /* QA pass 16: Hunt again with a seat away asks what Enter asks, and throws nothing */
  ['CP-SEAT Hunt Again with a seat away throws', 'src/shell/go-ask.js', "(range ? range.split('\\n') : [])", "range.split('\\n')"],
  ['CP-SEAT the end card offers no Wait', 'src/shell/windows/hunt-summary.js', "'hidden', trainAgain || !(armed && armed.without));", "'hidden', true);"],
  ['CP-SEAT Wait starts the party', 'src/shell/windows/hunt-summary.js', "  if (action === 'ask-wait') { dropAsk(sc); repaint(); return true; }\n", ''],
  /* QA pass 16: a price the purse can't pay is off, said as its need, and asks nothing */
  ['CP-SHORT a short purse is asked the price', 'src/shell/intent-words.js', '  return Number.isSafeInteger(purse) && Number.isSafeInteger(price) && price > purse;', '  return false;'],
  ['CP-SHORT the clan\'s founding is on for a short purse', 'src/shell/windows/clan.js', " || !quoted || purseShort(ctx.character, r.price));", ' || !quoted);'],
  ['CP-SHORT the Key Ring is on for a short purse', 'src/shell/windows/inventory/key-ring.js', " || (!!ring.offer && purseShort(st.cs, ring.offer.gold)));", ');'],
  ['CP-SHORT the Crier offers its price under its Level', 'src/shell/windows/chat-crier.js', "  prop(body.querySelector('.hc-crier-do'), 'hidden', !!need);\n", ''],
  ['CP-GOLD the Key Ring is unlocked on one press', 'src/shell/windows/inventory/key-ring.js', "  if (paysFirst(st.sc, st.cs, 'ring', shown)) { repaint(); return; }\n", ''],
  ['CP-GOLD a clan member is removed on one press', 'src/shell/windows/clan.js', "    if (asksFirst(st, { key: actKey(action, id, to),", '    if (false && asksFirst(st, { key: actKey(action, id, to),'],
  ['CP-GOLD Claim Leadership takes the clan on one click', 'src/shell/windows/clan.js', 'if (asksFirst(st, { key: \'claim\',', 'if (false && asksFirst(st, { key: \'claim\','],
  ['CP-GOLD Make leader hands the clan over on one click', 'src/shell/windows/clan.js', "    if (asksFirst(st, { key: handKey(id), words: t('clan.hand_ask', { name: m.name }) })) {", '    if (false) {'],
  ['CP-GOLD a title is claimed on one press', 'src/shell/windows/character/titles.js', '} else if (r.price && paysFirst(sc, cs, r.id, r.price)) repaint();', '} else if (false) repaint();'],
  ['CP-GOLD the purse goes to the Works on one press', 'src/shell/windows/havora/works.js', 'Number.isSafeInteger(amount) && amount > 0;', 'false;'],
  ['CP-GOLD a small gift goes on one press', 'src/shell/windows/havora/works.js', 'Number.isSafeInteger(amount) && amount > 0;', 'amount > 5000;'],
  ['CP-GOLD a powder is thrown on one press', 'src/shell/windows/havora/index.js', "if (paysFirst(sc, cs, 'powder', price)) {", 'if (false) {'],
  ['CP-GOLD a round is stood on one press', 'src/shell/windows/havora/index.js', "if (paysFirst(sc, cs, 'round', price)) {", 'if (false) {'],
  ['CP-GOLD the Crier cries on one press', 'src/shell/windows/chat-crier.js', "if (paysFirst(s, ctx.character, viaDraft ? 'cry' : 'again', s.quote.price)) {", 'if (false) {'],
  ['CP-AGE-BAR the bar\'s question is held nowhere', 'src/shell/widgets/stamina-buy.js', "asking: null }, { asking: null }); STATE", "asking: null }); STATE"],
  ['CP-SWEEP the bar\'s stamina question is held nowhere', 'src/shell/widgets/stamina-buy.js', "s = holdAsks('stamina', { open: false, pending: false, msg: '', off: null, asking: null }, { asking: null });", "s = { open: false, pending: false, msg: '', off: null, asking: null };"],
  ['CP-SWEEP the Farm asks and holds it nowhere', 'src/shell/windows/farm-body.js', "s = holdAsks('farm', {", "s = Object({"],
  ['CP-SWEEP a window holds its confirm nowhere', 'src/shell/windows/house.js', "s = holdAsks('house', { ask: null, pending: false, msg: '' }, { ask: null });", "s = { ask: null, pending: false, msg: '' };"],
  /* QA pass 16: a confirm opens where the hand is */
  ['CP-INVIEW a confirm opens where it is drawn', 'src/shell/press-ack.js', "    if (e.type === 'click' || e.type === 'keydown') askInView(t, setTimer);\n", ''],
  ['CP-INVIEW the sale asks under the tools', 'src/shell/windows/inventory/grid.js', "    + '<div class=\"hw-confirm\" role=\"alertdialog\"", "    + '<div class=\"hw-tools\"><button type=\"button\" class=\"hh-tool\" data-hs-act=\"select-outgrown\"></button><button type=\"button\" class=\"hh-tool\" data-hs-act=\"sell-cat\"></button></div>' + '<div class=\"hw-confirm\" role=\"alertdialog\""],
];
/* the structural rule is judged on the planted text, never the page */
const JUDGES = { 'CP-SWEEP': (over) => pureRules(over), 'CP-AGE a purchase in flight ages': (over) => pureRules(over), 'CP-AGE what a window is open on': (over) => pureRules(over) };

const G = { guard: 'tests/confirm-press.mjs', green: 'every way into a hunt asks once, a confirm ends with its window, its price and its target, and a double-click answers nothing',
  pure: () => pureRules(), checks, mutants: MUTANTS, companion: {}, judges: JUDGES };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
