#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/early-iron.mjs — THE EARLY GAME'S WINDOWS UNDER THE NEW INTERFACE (?ui=iron; the owner's approved prototype, 2026-12-22):
// Recruit Heroes (src/shell/windows/recruit.js), the Cache (cache.js), the death card (death-iron.js), Welcome Back (src/shell/return-report.js).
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
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | The early game under the new interface - recruits, Caches, the death card, Welcome Back
// ci-run: node tests/early-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/early-iron.mjs --mutate
// mutant-anchors: src/shell/windows/recruit.js src/shell/windows/cache.js src/shell/windows/death-iron.js src/shell/windows/death.js src/shell/return-report.js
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

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async (k) => {
    for (const [id, rule] of [['EI-1', recruitRule], ['EI-2', cacheRule], ['EI-3', deathRule], ['EI-4', returnRule], ['EI-5', offRule]]) if (k.runs(id)) await rule(k);
  });
}

const MUTANTS = [
  ['EI-1 a bad name is sent', 'src/shell/windows/recruit.js', 'if (bad >= 0 || sameTyped(p.names) >= 0) {', 'if (false) {'],
  ['EI-2 Keep is on with nothing chosen', 'src/shell/windows/cache.js', "press('cb-keep', v.step === 'open', sc.pick === null ? t('early.cb_choose_one')", "sc.pick ??= 0; press('cb-keep', v.step === 'open', sc.pick === null ? t('early.cb_choose_one')"],
  ['EI-3 the card leaves out what the Blessing saved', 'src/shell/windows/death-iron.js', "t('early.dc_saved')", "t('early.dc_level')"],
  ['EI-4 the report tells a hunt it does not hold', 'src/shell/return-report.js', 'top.id === a.session && ', ''],
  ['EI-4 the report tells a job', 'src/shell/return-report.js', 'a.work || ', ''],
  ['EI-5 the new death card is drawn for everyone', 'src/shell/windows/death.js', 'if (ctx && uiIron(ctx.doc)) return deathCardHtml();', 'if (ctx) return deathCardHtml();'],
];

async function main() {
  const g = { guard: 'tests/early-iron.mjs', green: 'recruits by weapon with one ask; a Cache priced, asked, then chosen from; the death card on the server\'s row; Welcome Back only for the report\'s own hunt; the switch off leaves the live windows',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
