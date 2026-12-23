#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/early-iron.mjs — THE EARLY GAME'S WINDOWS UNDER THE NEW INTERFACE (?ui=iron; the owner's approved prototype, 2026-12-22):
// Recruit Heroes (src/shell/windows/recruit.js), the Cache (cache.js), the death card (death-iron.js), Welcome Back (src/shell/return-report.js), and
// what the Hunt Report leads to (report-next.js).
//
//   node tests/early-iron.mjs                 every rule, in the real page on a stub server
//   node tests/early-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                           the windows, for the visual gate
//
//   EI-1  Recruit Heroes: a row for each hero the server offers, its weapon saying the role; a bad name stops the press and says why; one ask
//   EI-2  the Cache: its price before it is paid, asked once; the three rewards wait with Keep off until one is chosen
//   EI-3  the death card: who fell and to what, the server's own XP lost and saved, Bless
//   EI-4  Welcome Back: the hunt's report tells the return of a hunt it holds, and no other (a job, training, another hunt, the switch off)
//   EI-5  the switch off: the live windows as they were, and the new stylesheet never asked for
//   EI-6  the first Hunt Report: no Town Tasks, gold or stamina on it (owner 2026-12-22: "i thought we were removing town tasks from this screen?");
//         the Recommended Hunt drawn, its Travel opening Hunts on that ground; Your Party Awaits with Recruit Heroes; the paid task; Close.
//         An unopened Rare holds that place until it is opened, a second hunt is not called the first, and the live report keeps its Town Tasks
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The early game under the new interface - recruits, Caches, the death card, Welcome Back, the first Hunt Report
// ci-run: node tests/early-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/early-iron.mjs --mutate
// mutant-anchors: src/shell/windows/recruit.js src/shell/windows/cache.js src/shell/windows/death-iron.js src/shell/windows/death.js src/shell/return-report.js src/shell/windows/report-next.js src/shell/windows/hunt-summary-iron.js src/shell/windows/report-stage.js src/shell/windows/hunt-summary.js
// ════════════════════════════════════════════════════════════════════════
import { wait, openWin, pushEnvelope, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';

const VIEW = { viewport: { width: 1366, height: 768 } };
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const inTown = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); e.gold = 5000; };
const text = (page, sel) => page.$eval(sel, (e) => e.innerText.replace(/\s+/g, ' ')).catch(() => '');
const off = (page, sel) => page.$eval(sel, (b) => b.disabled || b.hidden).catch(() => null);

const RECRUITS = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
const C = 'cache_mosslight_glade', OID = '22222222-2222-4222-8222-222222222222', FEE = 2060;
const QUOTE = { ok: true, caches: { [C]: { fee: FEE, coin: 6864 } }, offer: null, day: { done: 0, max: 60 }, press: 15 };
const OFFER = { id: OID, item: C, offers: [{ kind: 'gear', item: 'adept_belt_fine', qty: 1 }, { kind: 'coin', qty: 6864 }, { kind: 'trait', trait: 'last_light', rank: 1, slot: 'boots', base: 'iron_boots' }] };
const died = (e) => {
  const session = e.hunt.session_id;
  e.hunt = Object.assign({}, e.hunt, { hunt_id: 'millrace_sewer', ended: true, session: { end_reason: 'died', ended_at: e.now, phase: 'ended' } });
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
  e.blessings = { permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 0, held: false }] };
  e.death_log = [{ id: 777, at: e.now, hunt: 'millrace_sewer', session, monster: 'rat_king', xp: 1240, xp_lost: { melee: 40, level: 1200 }, saved: { level: 300 }, blessings: 1, level_from: 7, level_to: 7 }];
};

async function recruitRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, oneHero: true, mutateEnv: (e) => { inTown(e); e.recruits = RECRUITS; } }), R = '[data-hs-win="recruit"] ';
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('.char-tool.is-recruit'), null, 6000))) fails.push('EI-1 no Recruit Heroes press on the top bar');
  else {
    await o.page.click('.char-tool.is-recruit');
    if (!(await wait(o.page, (r) => document.querySelectorAll(r + '.rc-hero').length === 3, R, 6000))) fails.push('EI-1 not one row a recruit: ' + (await text(o.page, R)).slice(0, 200));
    else {
      await o.page.waitForTimeout(400);
      await shot(o.page, 'early-recruit');
      const roles = await o.page.$$eval(R + '.rc-role', (l) => l.map((x) => x.textContent));
      if (roles.join() !== 'Tank,Healer,Ranger') fails.push('EI-1 the offered weapons read ' + roles.join());
      await o.page.click(R + '.rc-hero >> nth=2 >> [data-set=mage]');
      await o.page.waitForTimeout(200);
      if ((await o.page.$$eval(R + '.rc-role', (l) => l.map((x) => x.textContent)))[2] !== 'Mage') fails.push('EI-1 a Wand does not make the third hero a Mage');
      await o.page.fill(R + '.rc-name input >> nth=0', 'Br');
      await o.page.click(R + '[data-hs-act="recruit-send"]');
      await o.page.waitForTimeout(500);
      const asked = () => sent(o.s, 'hr_recruit_company').length;
      if (asked() || !/3 to 20 characters/.test(await text(o.page, R + '.rc-fault'))) fails.push('EI-1 a name of two letters: ' + asked() + ' asks, says "' + (await text(o.page, R + '.rc-fault')) + '"');
      await o.page.fill(R + '.rc-name input >> nth=0', 'Brannoc');
      await o.page.click(R + '[data-hs-act="recruit-send"]');
      await o.page.waitForTimeout(700);
      if (asked() !== 1) fails.push('EI-1 the press asked ' + asked() + ' times');
      /* the heroes recruited elsewhere, or the window opened again on the old press: with no offer left it never stands empty (H59) */
      if (!(await o.page.$(R + '.rc'))) await o.page.click('.char-tool.is-recruit');
      delete o.s.env.recruits;
      await pushEnvelope(o.page, o.s);
      if (!(await wait(o.page, (r) => !document.querySelector(r + '.rc'), R, 4000))) fails.push('EI-1 with no hero left to recruit the window stands empty: ' + (await text(o.page, R)).slice(0, 120));
    }
  }
  if (o.errors.length) fails.push('EI-1 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

async function cacheRule({ fails, open, shot }) {
  let opened = false;
  const o = await open({ ...VIEW, before: async (pg) => { await iron(pg); }, mutateEnv: (e) => { inTown(e); e.inventory = Array.isArray(e.inventory) ? e.inventory.concat({ item_id: C, qty: 1 }) : Object.assign({}, e.inventory, { [C]: 1 }); } }), W = '[data-hs-win="cache"] ';
  o.s.answer = { hr_cache_quote: () => (opened ? { ...QUOTE, offer: OFFER } : QUOTE), hr_cache_open: () => { opened = true; return Object.assign({ ok: true, quote: { ...QUOTE, offer: OFFER }, envelope: o.s.next() }); } };
  await pushEnvelope(o.page, o.s);
  const cell = '.hw-pocket[data-item="' + C + '"]';
  if (!o.up || !(await openWin(o.page, 'b', 'inventory')) || !(await wait(o.page, (c) => !!document.querySelector(c), cell, 5000))) fails.push('EI-2 CONTROL: the bag shows no Cache');
  else {
    await o.page.click(cell);
    await o.page.click('.hw-pick .hw-primary');
    if (!(await wait(o.page, (w) => { const b = document.querySelector(w + '[data-hs-act="cb-open"]'); return !!b && /2,060/.test(b.textContent); }, W, 6000))) fails.push('EI-2 Open does not say its price: ' + (await text(o.page, W)).slice(0, 300));
    else {
      await o.page.click(W + '[data-hs-act="cb-open"]');
      await o.page.waitForTimeout(300);
      if (sent(o.s, 'hr_cache_open').length) fails.push('EI-2 the first press spends the gold');
      await o.page.click(W + '[data-hs-act="cb-open"]');
      if (!(await wait(o.page, (w) => document.querySelectorAll(w + '.cb-offer').length === 3, W, 6000))) fails.push('EI-2 not three rewards: ' + (await text(o.page, W)).slice(0, 300));
      else {
        const paid = sent(o.s, 'hr_cache_open').map((c) => c.body);
        if (paid.length !== 1 || paid[0].p_fee !== FEE) fails.push('EI-2 the open asked ' + JSON.stringify(paid));
        await shot(o.page, 'early-cache');
        if ((await off(o.page, W + '[data-hs-act="cb-keep"]')) !== true) fails.push('EI-2 Keep is on with nothing chosen');
        await o.page.click(W + '.cb-offer >> nth=1');
        await o.page.waitForTimeout(200);
        if ((await off(o.page, W + '[data-hs-act="cb-keep"]')) !== false) fails.push('EI-2 Keep stays off with a reward chosen');
      }
    }
  }
  if (o.errors.length) fails.push('EI-2 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

async function deathRule({ fails, open, shot }) {
  const o = await open({ ...VIEW, before: iron, mutateEnv: died });
  const W = '[data-hs-win="death"] ';
  if (!o.up || !(await wait(o.page, (w) => !!document.querySelector(w + '.dc'), W, 8000))) fails.push('EI-3 no death card');
  else {
    await o.page.waitForTimeout(400);
    await shot(o.page, 'early-death');
    const say = await text(o.page, W);
    for (const [what, re] of [['the killer', /was slain by Rat King/], ['the Level XP lost', /Level XP Lost −1,200/], ['the skill XP lost', /Melee XP Lost −40/], ['the Blessing', /Blessing Consumed/], ['the XP it saved', /Level XP Saved 300/]])
      if (!re.test(say)) fails.push('EI-3 the card leaves out ' + what + ': ' + say.slice(0, 400));
    if ((await off(o.page, W + '[data-hs-act="death-bless"]')) !== false) fails.push('EI-3 Bless is not offered');
  }
  if (o.errors.length) fails.push('EI-3 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* returnOf on the page's own module, over a hand-made alert centre: the summary's shape is summary-recorder.js's own store */
async function returnRule({ fails, open }) {
  const o = await open({ ...VIEW, before: iron });
  if (!o.up) { fails.push('EI-4 the page did not mount'); await o.ctx.close(); return; }
  const got = await o.page.evaluate(async () => {
    const RR = await import('/src/shell/return-report.js'), SR = await import('/src/hunt-view/summary-recorder.js');
    const S = 'aaaaaaaa-1111-4111-8111-111111111111';
    const cs = { slot: 0, read: () => null, record: { residue: { huntSummaries: [{ id: S, hunt: 'millrace_sewer', at: 1766400000000, ms: 3600000, kills: 5, xp: 10, gold: 1, loot: [], supplies: [] }] } }, subscribe: () => () => {} };
    const held = SR.summariesOf(cs)[0];
    const doc = (skin) => ({ documentElement: { getAttribute: (k) => (k === 'data-ui' ? skin : null), dataset: { ui: skin }, hasAttribute: () => !!skin } });
    const ask = (over, skin = 'iron') => { const a = Object.assign({ kind: 'away', slot: 0, key: 'k', session: held && held.id, facts: { hunt: 'millrace_sewer', gone: 7200000 } }, over);
      const r = RR.returnOf({ character: cs, doc: skin === 'iron' ? document : doc(null), alerts: { list: () => [a] } }); return r ? r.ms : null; };
    return { held: !!held, tells: ask({}), job: ask({ work: true }), idle: ask({ facts: { hunt: 'millrace_sewer', gone: 7200000, idle: true } }), other: ask({ session: 'bbbbbbbb-1111-4111-8111-111111111111' }), hero: ask({ slot: 2 }), off: ask({}, null) };
  }).catch((e) => ({ error: String(e).slice(0, 300) }));
  if (got.error || !got.held) fails.push('EI-4 CONTROL: no stored hunt to tell: ' + JSON.stringify(got));
  else {
    if (got.tells !== 7200000) fails.push('EI-4 the report does not tell the return of its own hunt: ' + JSON.stringify(got));
    for (const k of ['job', 'idle', 'other', 'hero', 'off']) if (got[k] !== null) fails.push('EI-4 the report tells a return that is not its hunt\'s (' + k + ')');
  }
  await o.ctx.close();
}

async function offRule({ fails, open }) {
  const o = await open({ ...VIEW, mutateEnv: died });
  if (!o.up || !(await wait(o.page, () => !!document.querySelector('[data-hs-win="death"] :is(.hdeath-title, .dc)'), null, 8000))) fails.push('EI-5 the live death card did not open');
  else {
    const r = await o.page.evaluate(() => ({ card: !!document.querySelector('.dc'), sheet: !!document.querySelector('link[href*="early.css"]') }));
    if (r.card || r.sheet) fails.push('EI-5 with the switch off the new death card shows: ' + JSON.stringify(r));
  }
  await o.ctx.close();
}

/* the first hunt's report, as the owner met it: a Level 5 hero alone, the Mill Cellar outgrown, one hunting task paid, three recruits offered */
const ENDED = Date.parse('2026-10-17T12:30:00Z'), RARE = '44444444-4444-4444-8444-444444444444';
const firstHunt = (over = {}) => {
  const id = '5d1c0f2e-0000-4000-8000-000000000001';   // the fixture hero's own hunt
  const card = Object.assign({ id, hunt: 'mill_cellar', at: ENDED, reason: 'outgrown', ms: 1260000, kills: 47, xp: 388, gold: 421, lootValue: 422, balance: 807, lvFrom: 1, lvTo: 5, ups: [['melee', 1, 4]], dealt: 1964, taken: 212,
    loot: [['rat_tail', 38]], supplies: [], bag: [], deaths: [], seen: true }, over.card);
  return { residue: { huntSummaries: [card, ...(over.before || [])] }, mutateEnv: (e) => {
    const h = e.hunt;
    if (h.session_id !== id) throw new Error('the fixture hunt is ' + h.session_id);
    inTown(e);
    e.hunt = Object.assign({}, h, { hunt_id: card.hunt, ended: true, session: { end_reason: card.reason, ended_at: new Date(ENDED).toISOString(), phase: 'ended' } });
    e.level = Object.assign({}, e.level, { level: 5 });
    e.recruits = RECRUITS;
    e.tally = Object.assign({}, e.tally, { held: [], paid_today: 1, per_day: 3, held_max: 3, recent: [{ claim: 'c1', at: new Date(ENDED).toISOString(), task: 'cellar_giant_rats', gold: 420, item: 'copper_ore', qty: 4 }] });
    if (over.rare) e.pieces = { pieces: [{ id: RARE, rarity: 'rare', unopened: true, found_by: 0, session: id, at_ms: ENDED }], sell_left: 60, give_left: 5, auto_open: false };
  } };
};
const HS = '[data-hs-win="hunt-summary"] ';
const openReport = async (o) => {
  await o.page.waitForTimeout(800);
  if (!(await o.page.$(HS))) await openWin(o.page, 'l', 'hunt-summary');
  return wait(o.page, (w) => { const h = document.querySelector(w + '.hsum-title'); return !!h && h.getClientRects().length > 0; }, HS, 8000);
};
const drawn = (page, sel) => page.evaluate((q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, sel);
async function reportRule({ fails, open, shot }) {
  let o = await open({ ...VIEW, before: iron, oneHero: true, ...firstHunt() });
  if (!o.up || !(await openReport(o))) fails.push('EI-6 the first Hunt Report did not open');
  else {
    const painted = await wait(o.page, (w) => { const c = document.querySelector(w + '.rn-view'); if (!c || !c.width) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n > d.length / 8; }, HS, 8000);
    if (!painted) fails.push('EI-6 the Recommended Hunt has no picture');
    await o.page.waitForTimeout(500);
    await shot(o.page, 'early-report');
    const say = await text(o.page, HS);
    if (/Town Tasks|Stamina|Sell Junk|Sell Spare/i.test(say) || (await drawn(o.page, HS + '.hsum-step'))) fails.push('EI-6 the report still lists Town Tasks: ' + say.slice(0, 900));
    for (const [what, re] of [['the first hunt', /First Hunt Complete/], ['the next ground', /Recommended Hunt Meadowbrook Thicket Travel to Meadowbrook Thicket/], ['its Levels', /Recommended Level 5–15/], ['the party against it', /Recommended Party 1 \/ 4 Heroes/],
      ['the recruits', /Tank Healer Ranger Your Party Awaits/], ['the Levels gained', /Hero Level 1 → 5/], ['the skill gained', /Melee Skill 1 → 4/], ['the paid task', /Giant Rats Defeated 420 gp, 4 Copper Ore Claimed/], ['the tasks left today', /Rewards Claimed Today 1 \/ 3/]])
      if (!re.test(say)) fails.push('EI-6 the report leaves out ' + what + ': ' + say.slice(0, 900));
    const cut = await o.page.evaluate((w) => { const box = document.querySelector(w.trim()).getBoundingClientRect(); return [...document.querySelectorAll(w + ':is(.rn-next, .rn-party, .rp-paid, .hsum-actions) *')].filter((e) => e.getClientRects().length && e.textContent.trim() && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.getBoundingClientRect().bottom > box.bottom)).map((e) => e.textContent.trim().slice(0, 40)); }, HS);
    if (cut.length) fails.push('EI-6 words cut or past the window: ' + cut.slice(0, 4).join(' | '));
    await o.page.click(HS + '.rn-recruit');
    if (!(await wait(o.page, () => document.querySelectorAll('[data-hs-win="recruit"] .rc-hero').length === 3, null, 6000))) fails.push('EI-6 Recruit Heroes on the report does not open the recruits');
    else await o.page.click('[data-hs-close="recruit"]');
    if (await openReport(o)) {
      await o.page.click(HS + '.rn-go');
      if (!(await wait(o.page, () => { const w = document.querySelector('[data-hs-win="hunts"]'); return !!w && /Meadowbrook Thicket/.test(w.innerText); }, null, 6000))) fails.push('EI-6 Travel does not open Hunts on the ground it names');
      else { await o.page.click('[data-hs-close="hunts"]'); await o.page.waitForTimeout(400); }
    } else fails.push('EI-6 the report did not open again after the recruits');
    if (await openReport(o)) {
      await o.page.click(HS + '.rp-close');
      if (!(await wait(o.page, (w) => !document.querySelector(w.trim() + ':not(.is-leaving)'), HS, 3000))) fails.push('EI-6 Close leaves the report open');
    }
  }
  if (o.errors.length) fails.push('EI-6 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  o = await open({ ...VIEW, before: iron, oneHero: true, ...firstHunt({ rare: true, card: { lvFrom: 4 } }) });
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => { const b = document.querySelector(w + '.rr-break'); return !!b && b.getClientRects().length > 0; }, HS, 8000))) fails.push('EI-6 a report with an unopened Rare does not offer to open it');
  else {
    if ((await drawn(o.page, HS + '.rn-next')) || (await drawn(o.page, HS + '.rn-party'))) fails.push('EI-6 the way on is drawn over an unopened Rare');
    if (/First Hunt/.test(await text(o.page, HS))) fails.push('EI-6 a hunt begun at Level 4 is called the first');
  }
  await o.ctx.close();
  o = await open({ ...VIEW, oneHero: true, ...firstHunt() });
  if (!o.up || !(await openReport(o)) || !(await wait(o.page, (w) => { const b = document.querySelector(w + '.hsum-step'); return !!b && b.getClientRects().length > 0; }, HS, 6000))) fails.push('EI-6 with the switch off the live report lost its Town Tasks');
  await o.ctx.close();
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async (k) => {
    for (const [id, rule] of [['EI-1', recruitRule], ['EI-2', cacheRule], ['EI-3', deathRule], ['EI-4', returnRule], ['EI-5', offRule], ['EI-6', reportRule]]) if (k.runs(id)) await rule(k);
  });
}

const MUTANTS = [
  ['EI-1 the window stands empty with no hero left to recruit (H59)', 'src/shell/windows/recruit.js', "if (!o) queueMicrotask(() => ctx.wm.close('recruit'));", ''],
  ['EI-1 a bad name is sent', 'src/shell/windows/recruit.js', 'if (bad >= 0 || sameTyped(p.names) >= 0) {', 'if (false) {'],
  ['EI-2 Keep is on with nothing chosen', 'src/shell/windows/cache.js', "press('cb-keep', v.step === 'open', sc.pick === null ? t('early.cb_choose_one')", "sc.pick ??= 0; press('cb-keep', v.step === 'open', sc.pick === null ? t('early.cb_choose_one')"],
  ['EI-3 the card leaves out what the Blessing saved', 'src/shell/windows/death-iron.js', "t('early.dc_saved')", "t('early.dc_level')"],
  ['EI-4 the report tells a hunt it does not hold', 'src/shell/return-report.js', 'top.id === a.session && ', ''],
  ['EI-4 the report tells a job', 'src/shell/return-report.js', 'a.work || ', ''],
  ['EI-5 the new death card is drawn for everyone', 'src/shell/windows/death.js', 'if (ctx && uiIron(ctx.doc)) return deathCardHtml();', 'if (ctx) return deathCardHtml();'],
  ['EI-6 the Town Tasks stand on the report again', 'src/shell/windows/hunt-summary-iron.js', 'list: [], primary:', 'list: town.steps, primary:'],
  ['EI-6 the way on lies over an unopened Rare', 'src/shell/windows/report-stage.js', 'open: !p, paid', 'open: true, paid'],
  ['EI-6 Travel goes nowhere', 'src/shell/windows/report-next.js', "attr(go, 'data-hs-goto', gotoKey(targetOf(g.place)));", ''],
  ['EI-6 every lone report is the first hunt', 'src/shell/windows/hunt-summary.js', '&& !!cur && cur.lvFrom === 1', ''],
  ['EI-6 the live report loses its Town Tasks', 'src/shell/windows/hunt-summary-iron.js', 'Object.assign({ list: town.steps }, town)', 'Object.assign({ list: [] }, town)'],
];

async function main() {
  const g = { guard: 'tests/early-iron.mjs', green: 'recruits by weapon with one ask; a Cache priced, asked, then chosen from; the death card on the server\'s row; Welcome Back only for the report\'s own hunt; the first Hunt Report leads to the next ground and the recruits, with no Town Tasks; the switch off leaves the live windows',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
