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
//         the Recommended Hunt drawn, its Travel opening Hunts on that ground; Your Party Awaits with Recruit Heroes over what the hunt raised; no task list and no empty Seals row (H65, H03); Close.
//         An unopened Rare holds that place until it is opened, a second hunt is not called the first, and the live report keeps its Town Tasks
//   EI-7  the report's foot (review 2026-12-23 H26, H31): Hunt Again says why it waits, for the party still on its way home or for Stamina; Sell Spare Gear
//         has its price, asks first and sells once for each hero; no press moves as the party comes home or while the question stands
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The early game under the new interface - recruits, Caches, the death card, Welcome Back, the first Hunt Report
// ci-run: node tests/early-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/early-iron.mjs --mutate
// mutant-anchors: src/shell/windows/recruit.js src/shell/windows/cache.js src/shell/windows/death-iron.js src/shell/windows/death.js src/shell/return-report.js src/shell/windows/report-next.js src/shell/windows/hunt-summary-iron.js src/shell/windows/report-stage.js src/shell/windows/hunt-summary.js src/shell/windows/report-foot.js src/styles/report.css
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
    if (/Town Tasks|Hunting Task|Claimed|Seals|Stamina|Sell Junk|Sell Spare/i.test(say) || (await drawn(o.page, HS + '.hsum-step'))) fails.push('EI-6 the report still lists tasks, Seals or stamina: ' + say.slice(0, 900));
    for (const [what, re] of [['the first hunt', /First Hunt Complete/], ['the next ground', /Recommended Hunt Meadowbrook Thicket Travel to Meadowbrook Thicket/], ['its Levels', /Recommended Level 5–15/], ['the party against it', /Recommended Party 1 \/ 4 Heroes/],
      ['the recruits', /Tank Healer Ranger Your Party Awaits/], ['the Levels gained', /Hero Level 1 → 5/], ['the skill gained', /Melee Skill 1 → 4/], ['the first task', /Giant Rats Defeated 9 \/ 9/]])
      if (!re.test(say)) fails.push('EI-6 the report leaves out ' + what + ': ' + say.slice(0, 900));
    const cut = await o.page.evaluate((w) => { const box = document.querySelector(w.trim()).getBoundingClientRect(); return [...document.querySelectorAll(w + ':is(.rn-next, .rn-party, .hsum-actions) *')].filter((e) => e.getClientRects().length && e.textContent.trim() && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' || e.getBoundingClientRect().bottom > box.bottom)).map((e) => e.textContent.trim().slice(0, 40)); }, HS);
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

/* EI-7 THE FOOT with an own party of four home from the ground it left (review 2026-12-23 H26, H31): one hero in the browser's four slots, as the stub answers them */
const PARTY = 'aaaaaaaa-0000-4000-8000-0000000000a7';
const homeParty = (hunting) => ({ id: PARTY, leader_seat: 0, self_seat: 0, max: 4, hunt: hunting ? 'meadowbrook_thicket' : null, leave_together: true, invited: [],
  members: ['Tyler', 'Mira', 'Wren', 'Bram'].map((name, seat) => ({ seat, name, level: 20, role: 'tank', hunting: hunting && seat > 0, away: false, online: true })) });
const presses = (page) => page.$$eval(HS + '.hsum-actions > button', (l) => l.filter((b) => b.getClientRects().length).map((b) => { const r = b.getBoundingClientRect(); return b.textContent.trim() + ' @' + Math.round(r.left) + '-' + Math.round(r.right) + (b.disabled ? ' off' : ''); }));
const until = async (ok, ms = 4000) => { for (let i = 0; i < ms / 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 100)); return ok(); };
const homeReport = (hunting, stamina) => {
  const f = firstHunt({ card: { reason: 'left', lvFrom: 4, hunt: 'meadowbrook_thicket', preset: 0, hoursLimit: null } });
  return { ...VIEW, before: iron, residue: f.residue, mutateEnv: (e) => {
    f.mutateEnv(e); delete e.recruits;
    e.level = Object.assign({}, e.level, { level: 20 });
    e.inventory = Object.assign({}, e.inventory, { bronze_helm: 1, bronze_platelegs: 1 });
    f.residue.huntSummaries[0].at = Date.parse(e.now) - 4000;
    e.party = homeParty(hunting); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 });
    e.stamina = { ms: stamina, at: e.now, max_ms: 36000000, hunting: false };
  } };
};
const dressed = (page) => wait(page, (w) => { const f = document.querySelector(w + '.hsum-foot'); return !!f && !!f.querySelector('.rp-purse') && getComputedStyle(f).visibility === 'visible'; }, HS, 8000);
async function footRule({ fails, open, shot }) {
  let o = await open(homeReport(true, 15120000));
  if (!o.up || !(await openReport(o))) fails.push('EI-7 the report did not open');
  else {
    const foot = () => text(o.page, HS + '.hsum-foot'), row = async () => (await presses(o.page)).map((x) => x.replace(/ off$/, '')).join(' | '), names = (l) => l.map((x) => x.replace(/ @[-0-9]+/, '')).join(' | ');
    const sold = () => sent(o.s, 'hr-accrue', 'vendor_sell_many').length, tall = () => o.page.$eval(HS.trim(), (w) => w.getBoundingClientRect().height);
    await dressed(o.page);
    /* the party is still coming home: the press has its name already, off, and says why */
    if (!(await wait(o.page, (w) => /Party Returning to Town/.test(document.querySelector(w + '.hsum-foot').innerText), HS, 6000))) fails.push('EI-7 Hunt Again does not wait for the party: ' + (await foot()));
    await o.page.waitForTimeout(700);   // the spare gear waits on the store's prices
    const first = await presses(o.page), at = await row();
    if (names(first) !== 'Sell Spare Gear for 72 gp | Return to Town | Hunt Again off') fails.push('EI-7 the presses read ' + names(first));
    if (!/Stamina Remaining 4h 12m/.test(await foot())) fails.push('EI-7 the foot leaves out the Stamina left: ' + (await foot()));
    await shot(o.page, 'early-foot');
    o.s.env.party = homeParty(false);
    await pushEnvelope(o.page, o.s); await o.page.waitForTimeout(400);
    if (names(await presses(o.page)) !== 'Sell Spare Gear for 72 gp | Return to Town | Hunt Again') fails.push('EI-7 with the party home the presses read ' + names(await presses(o.page)));
    /* its facts stand level with the presses (review 2026-12-23: with no answer to say they sat 12 px high, on the foot's rail) */
    const level = await o.page.evaluate((w) => { const mid = (e) => { const r = document.querySelector(w + e).getBoundingClientRect(); return (r.top + r.bottom) / 2; }; return Math.round(mid('.rp-purse') - mid('.hsum-actions')); }, HS);
    if (Math.abs(level) > 2) fails.push('EI-7 the foot\'s facts stand ' + level + ' px from the presses');
    if ((await row()) !== at) fails.push('EI-7 a press moved as the party came home: ' + at + ' to ' + (await row()));
    /* H31: the sale is asked first, for every hero's pieces, and nothing moves while it is */
    const before = await tall(), where = (l) => l.map((x) => x.split('@')[1]).join();
    const was = where(await presses(o.page));
    await o.page.click(HS + '.rp-spare'); await o.page.waitForTimeout(350);
    if (sold()) fails.push('EI-7 the first press on Sell Spare Gear sells ' + sold() + ' times');
    if (!/Sell 4 spare pieces for 72 gp\? Outgrown: Shortbow/.test(await foot()) || names(await presses(o.page)) !== 'Sure? | Return to Town | Hunt Again') fails.push('EI-7 the sale is not asked: ' + (await foot()));
    const near = (x, y) => x.split(/[-,]/).every((n, i) => Math.abs(Number(n) - Number(y.split(/[-,]/)[i])) <= 1);
    if (!near(where(await presses(o.page)), was) || Math.abs((await tall()) - before) > 1) fails.push('EI-7 the question moves the presses or the window: ' + was + ' to ' + where(await presses(o.page)) + ', ' + before + ' to ' + (await tall()));
    await o.page.waitForTimeout(500);
    await o.page.click(HS + '.rp-spare');
    if (!(await until(() => sold() === 4))) fails.push('EI-7 the answer sells for ' + sold() + ' heroes, want 4');
  }
  if (o.errors.length) fails.push('EI-7 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
  /* out of Stamina: the figure is red, Hunt Again is off and says so, and Return to Town is the one gold press */
  o = await open(homeReport(false, 0));
  if (!o.up || !(await openReport(o)) || !(await dressed(o.page))) fails.push('EI-7 the report did not open with no Stamina left');
  else {
    await o.page.waitForTimeout(500);
    const out = await o.page.evaluate((w) => { const q = (x) => document.querySelector(w + x); return { red: q('.rp-stam').classList.contains('is-out'), off: q('[data-hs-act="again"]').disabled, main: [...document.querySelectorAll(w + '.hsum-actions .is-primary')].filter((b) => b.getClientRects().length).map((b) => b.textContent).join() }; }, HS);
    if (!out.red || !out.off || out.main !== 'Return to Town' || !/Stamina Remaining 0m .*No Stamina Remaining/.test(await text(o.page, HS + '.hsum-foot'))) fails.push('EI-7 out of Stamina the foot reads ' + JSON.stringify(out) + ' ' + (await text(o.page, HS + '.hsum-foot')));
    await shot(o.page, 'early-foot-out');
  }
  if (o.errors.length) fails.push('EI-7 console errors with no Stamina: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async (k) => {
    for (const [id, rule] of [['EI-1', recruitRule], ['EI-2', cacheRule], ['EI-3', deathRule], ['EI-4', returnRule], ['EI-5', offRule], ['EI-6', reportRule], ['EI-7', footRule]]) if (k.runs(id)) await rule(k);
  });
}

const MUTANTS = [
  ['EI-1 a bad name is sent', 'src/shell/windows/recruit.js', 'if (bad >= 0 || sameTyped(p.names) >= 0) {', 'if (false) {'],
  ['EI-2 Keep is on with nothing chosen', 'src/shell/windows/cache.js', "press('cb-keep', v.step === 'open', sc.pick === null ? t('early.cb_choose_one')", "sc.pick ??= 0; press('cb-keep', v.step === 'open', sc.pick === null ? t('early.cb_choose_one')"],
  ['EI-3 the card leaves out what the Blessing saved', 'src/shell/windows/death-iron.js', "t('early.dc_saved')", "t('early.dc_level')"],
  ['EI-4 the report tells a hunt it does not hold', 'src/shell/return-report.js', 'top.id === a.session && ', ''],
  ['EI-4 the report tells a job', 'src/shell/return-report.js', 'a.work || ', ''],
  ['EI-7 the foot\'s facts sit on its rail', 'src/styles/report.css', '.hsum-foot:has(> .hh-intent-msg:empty) > .hsum-actions { grid-row: 1; }', '.hsum-foot:has(> .hh-intent-msg:empty) > .hsum-actions { }'],
  ['EI-5 the new death card is drawn for everyone', 'src/shell/windows/death.js', 'if (ctx && uiIron(ctx.doc)) return deathCardHtml();', 'if (ctx) return deathCardHtml();'],
  ['EI-6 the Town Tasks stand on the report again', 'src/shell/windows/hunt-summary-iron.js', 'list: [], primary:', 'list: town.steps, primary:'],
  ['EI-6 a row of empty Seal squares', 'src/shell/windows/report-side.js', "prop(seals, 'hidden', !any);", "prop(seals, 'hidden', false);"],
  ['EI-6 the way on lies over an unopened Rare', 'src/shell/windows/report-stage.js', 'open: !p, paid', 'open: true, paid'],
  ['EI-6 Travel goes nowhere', 'src/shell/windows/report-next.js', "attr(go, 'data-hs-goto', gotoKey(targetOf(g.place)));", ''],
  ['EI-6 every lone report is the first hunt', 'src/shell/windows/hunt-summary.js', '&& !!cur && cur.lvFrom === 1', ''],
  ['EI-6 the live report loses its Town Tasks', 'src/shell/windows/hunt-summary-iron.js', 'Object.assign({ list: town.steps }, town)', 'Object.assign({ list: [] }, town)'],
  ['EI-7 a sale asks nothing', 'src/shell/windows/hunt-summary.js', 'if (ask && !askStands(sc, ask.key)) { armAsk(sc, ask.key, ask.words); repaint(); return; }', ''],
  ['EI-7 Hunt Again forgets the party on its way', 'src/shell/windows/hunt-summary-iron.js', "if (!own && partyComing(ctx, cs, cur, route)) return t('summary.rp_coming');", ''],
  ['EI-7 Hunt Again is on with no Stamina', 'src/shell/windows/hunt-summary-iron.js', "? t('summary.rp_tired') : '';", "? '' : '';"],
  ['EI-7 the question moves the presses', 'src/shell/windows/report-foot.js', "style(spare, 'min-width', spare.offsetWidth + 'px');", ''],
];

async function main() {
  const g = { guard: 'tests/early-iron.mjs', green: 'recruits by weapon with one ask; a Cache priced, asked, then chosen from; the death card on the server\'s row; Welcome Back only for the report\'s own hunt; the first Hunt Report leads to the next ground and the recruits, with no Town Tasks; the switch off leaves the live windows',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
