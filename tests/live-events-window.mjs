#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/live-events-window.mjs — THE LIVE EVENTS IN THE GAME, IN A REAL CHROMIUM (lane/b-live-events-client; the mocks,
// .claude/coordination/mocks/2026-11-10/SPEC.md §2; the server, supabase/migrations/2027-03-22-live-events.sql, its own guard
// tests/live-events.mjs; the section's contract tests/envelope-contract.mjs).
//
//   node tests/live-events-window.mjs            the rules
//   node tests/live-events-window.mjs --mutate   every planted defect must turn a rule RED (--mutant=<part of a name>)
//
// mutant-anchors: src/session/live-event-sections.js src/session/boss-quote.js src/session/boss-intents.js src/shell/live-events-view.js src/shell/widgets/event-plate.js src/shell/windows/boss-call-pane.js src/shell/hud.js src/data/settings.js src/session/world-boss.js src/shell/windows/world-boss-pane.js src/shell/windows/hunt-detail.js src/styles/windows.css
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs), in UTC and en-US so the times read one way.
// The stub server states `now` (2026-11-18 18:00 UTC, a Wednesday) and the `live_events` section hr_live_events_view would
// (1043-hearthrise.sql: the Hearthrise sized by the fire, a world boss row with no dial; Open Halls is retired by D-7).
//   LW-OFF    SWITCHED OFF IS INVISIBLE: with the section null (every switch off), or not sent at all, there is no plate, no Hunts
//             line, no line on a ground's page, no line for the plate in HUD layout or Settings, and Call out is today's
//   LW-PLAY   THE HEARTHRISE END TO END (lit at +16%): the plate says what the server's row says ("+16% Level XP ends in 2d 12h",
//             the event's own words as the tooltip); a world-wide event writes no Hunts line; the ground's page says it; the next
//             answer's dial replaces the plate's percent (+22%); a reload with the switches off takes every piece away
//   LW-FREE   A FREE CALL CAN BE PRESSED (Call out costs no gold since 2026-11-20): the line and the warning say no gold, the confirm
//             sends ONE hr_boss_call at 0; quoteOf keeps a quote of 0 and callOut sends 0; a price under 0 is no quote and no ask
//   LW-NEXT   A QUIET WEEKEND SAYS WHAT COMES NEXT (D-7): one quiet plate, "Next: Hearthrise in 6 days" and what it gives, in its last week and from Level 10, and nothing in Hunts
//   LW-BOSS   A WORLD BOSS'S WEEKEND (no dial) names him on the plate, never as a gain, and writes no Hunts line
//   LW-POND   HIS PANEL OVER THE GROUNDS (src/shell/windows/world-boss-pane.js) says what the server's section says, that he pays no gold and no
//             loot, and offers Enter; at 1366x768 the picked ground keeps its name and the list a second ground; and he comes and goes on the
//             server's clock under an open page: past the edge ONE read, no reload
//   LW-GROUND A GROUND WEEKEND (MM-42) names its ground on the plate as a gain, writes one Hunts line, on its own ground, and says so on that
//             ground's page and no other's; its press opens Hunts there; days off, the quiet plate names it and what it gives; the day before, the
//             plate says what it gives and when, and from a week before so does its own ground's page
//   LW-JOIN   ONE EVENT IN TWO ROWS THAT MEET (the Christmas event) is one plate that ends when the last row does, on the ground's page and the
//             Character sheet's bonuses too; after the join the last row reads the same; an event this version has no words for shows nothing at all
//   LW-CLOCK  THE SERVER'S CLOCK: an event starting within a day is a quiet "starts" plate and nothing in Hunts; in its last hour it
//             counts down ("ends in 42m"); when the window closes on the server's clock the plate goes at once
//
// Exit: 0 green · 1 red · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-44, step "Live events window (play.html)"):
//  LIVE EVENTS IN THE GAME (lane/b-live-events-client): switched off is invisible; an event end to end (the plate, the Hunts
//  lines, the ground's page, a FREE Call out sent at the quoted 0); the server's clock (soon, the last hour, a window closing).
//  The server's half is tests/live-events.mjs, the section's shape tests/envelope-contract.mjs.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, serve, SDK_STUB, openFar } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { pressBar } from './_bar.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { FIRST_RED } from './_mutant-verdict.mjs';

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const clone = (o) => JSON.parse(JSON.stringify(o));
const NOW = Date.parse('2026-11-18T18:00:00Z');
const H = 3600000, MIN = 60000;
const iso = (ms) => new Date(ms).toISOString();
/* A row as hr_live_events_view sends it. */
const XP = (o = {}) => Object.assign({ id: 'hearthrise', type: 'xp_bonus', dial: 'xpPm', pm: 1160, scope: ['world'], starts: iso(NOW - 6 * H), ends: iso(NOW + 60 * H), live: true,
  sized: 'fire', lit: true, boss: null }, o);
const FIND = (o = {}) => Object.assign({ id: 'glade_weekend', type: 'ground_finds', dial: 'findPm', pm: 1250, scope: ['mosslight_glade'], starts: iso(NOW - 6 * H), ends: iso(NOW + 60 * H), live: true,
  sized: null, lit: false, boss: null }, o);
const BOSS = (o = {}) => Object.assign({ id: 'mossback', type: 'world_boss', dial: null, pm: 1000, scope: ['world'], starts: iso(NOW - 6 * H), ends: iso(NOW + 60 * H), live: true,
  sized: null, lit: false, boss: 'mossback' }, o);
/* The `world_boss` section as hr_world_boss_view sends it (1562-world-boss.sql): his window on, or `next` ahead of it */
const POND = (o = {}) => Object.assign({ hunt: 'mill_pond', min_level: 13, live: true, rehearsal: false, starts: iso(NOW - 6 * H), ends: iso(NOW + 60 * H), next: iso(NOW + 22 * 24 * H),
  pool: { size: 12000, left: 6480, fell: false }, points: 5478, marks: [{ mark: 1, points: 2000, claimed: false }, { mark: 2, points: 6000, claimed: false }, { mark: 3, points: 12000, claimed: false }], due: 1, buff_until: null }, o);
/* The server's quote (hr_boss_call_view, 2027-04-24-boss-call-series.sql): one fight's price, the slider's top and the bill of every count. */
const QUOTE = (o) => {
  const q = Object.assign({ call: 'rat_king', available: true, why: null, who: null, price: 50, fight_fee: 50, fee_pm: 1000, event: null, fight_stamina_ms: 120000, max_fights: 20,
    limit_ms: 600000, stamina_ms: 28800000, covers: 20, heroes: 1, seats: 1, alone: true }, o);
  q.totals = { fee: Array.from({ length: q.max_fights }, (_, i) => (i + 1) * q.price), stamina_ms: Array.from({ length: q.max_fights }, (_, i) => (i + 1) * q.fight_stamina_ms) };
  return q;
};
const FREE = (o) => QUOTE(Object.assign({ price: 0, fight_fee: 0 }, o));
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(clone(s.env), { version: ++s.version, ok: true, now: iso(NOW + (Date.now() - s.t0)) }))({ p_slot: slot })));
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(clone(s.env), { version: ++s.version, ok: true, now: iso(NOW + (Date.now() - s.t0)) }));
    if (name === 'hr_boss_call_view') return json({ ok: true, quote: typeof s.view === 'function' ? s.view() : s.view });
    if (name === 'hr_boss_call') return json({ ok: true, entered: 1, party: null, boss_call: typeof s.view === 'function' ? s.view() : s.view });
    return json({ ok: true });
  });
}

async function signInAndPlay(page, base) {
  /* the page's first load is the harness, not a rule (tests/boss-call-window.mjs) */
  await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 60000 });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}

/* `want`: a mutant's run plays the blocks of its rule alone and ends at the line that rule says, where it used to play every block: 98 s a mutant,
   and in-page-44 was cut off at its own limit with the last ones unplanted (runs 51486541999, 51508163379). */
async function checks(overrides, want = null) {
  const fails = [];
  if (want) fails.push = function (...a) { Array.prototype.push.apply(this, a); if (a.some((l) => want.test(l))) throw FIRST_RED; return this.length; };
  const runs = (...ids) => !want || ids.some((id) => want.source.includes(id));
  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  /* A hero in town, alone, with these events (`events`: the section, or undefined for none sent) and this quote. */
  const open = async (events, view, level = null, boss = undefined, viewport = { width: 1440, height: 900 }, more = null) => {
    const ctx = await browser.newContext({ viewport, timezoneId: 'UTC', locale: 'en-US' });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/400|404/.test(m.text())) errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const env = Object.assign(clone(BASE_ENV), { hunt: null, party: null, hunt_track: null, hunt_events: null, hunt_analyzer: null, hunt_server_now_ms: null });
    if (events !== undefined) env.live_events = events;
    if (level) env.level = { ...env.level, level };
    if (boss !== undefined) env.world_boss = boss;
    env.state = Object.assign({}, env.state, { active_kind: 'idle', active_id: null });
    if (more) Object.assign(env, more);
    const s = { env, version: 1, calls: [], view, t0: Date.now() };
    await stub(page, s);
    await signInAndPlay(page, 'http://127.0.0.1:' + port);
    await page.waitForTimeout(300);
    return { ctx, page, errors, s };
  };
  const sent = (s, n) => s.calls.filter((c) => c.name === n);
  const read = (page) => page.evaluate(() => {
    const vis = (e) => !!e && e.offsetParent !== null;
    const box = document.querySelector('[data-hs-widget="events"]');
    const q = (sel) => document.querySelector(sel);
    return {
      plateShown: vis(box),
      plates: Array.from(document.querySelectorAll('.hs-event')).filter(vis).map((b) => ({ head: b.querySelector('b').textContent, when: b.querySelector('.hs-event-when').textContent,
        title: b.getAttribute('title'), soon: b.classList.contains('is-soon'), gain: b.classList.contains('is-gain'), ending: b.classList.contains('is-ending') })),
      rows: Object.fromEntries(Array.from(document.querySelectorAll('.hw-hunt')).map((li) => [li.getAttribute('data-hunt'), Array.from(li.querySelectorAll('.hw-hunt-event')).filter(vis).map((e) => e.textContent)])),
      picked: (q('.hw-hunt.is-picked') || { getAttribute: () => null }).getAttribute('data-hunt'),
      page: Array.from(document.querySelectorAll('.hw-hd-event')).filter(vis).map((p) => ({ text: p.textContent, plain: p.classList.contains('is-plain') })),
      line: (q('.hw-hd-call .hw-call-line') || {}).textContent || null,
      press: (q('.hw-call-press') || {}).textContent || null,
      off: q('.hw-call-press') ? q('.hw-call-press').disabled : null,
      warn: vis(q('.hw-call-warn')) ? { q: q('.hw-call-warn .hw-confirm-q').textContent, cost: q('.hw-call-f-cost').textContent, total: q('.hw-call-f-total').textContent,
        stamina: q('.hw-call-f-stamina').textContent, go: q('[data-hs-act="call-go"]').textContent } : null,
      msg: (q('.hw-hunts .hh-intent-msg') || {}).textContent || '',
    };
  });
  const hunts = async (page, hunt = 'millrace_sewer') => {
    if (!await page.$('.hw-hunts')) await page.click('[data-hs-open="hunts"]');
    await openFar(page);
    await page.click('.hw-hunt[data-hunt="' + hunt + '"]');
    await page.waitForTimeout(500);
    await wait(page, () => { const e = document.querySelector('.hw-hd-call .hw-call-line'); return !!e && !!e.textContent && !/^Checking/.test(e.textContent); }, null, 20000);   // the price asked of the server is in (a loaded machine: over 6 s, 2026-12-23)
  };
  const press = async (page, sel, rule) => { try { await page.click(sel, { timeout: 1500 }); return true; } catch { fails.push(rule + ' could not press ' + sel); return false; } };
  /* The plate's own settings: its line in HUD layout (key U) and its toggle in Settings, Interface. */
  const settingsLines = async (page) => {
    await page.keyboard.press('u');
    await page.waitForTimeout(400);
    const hud = await page.evaluate(() => !!document.querySelector('[data-hs-wshow="events"]'));
    await pressBar(page, 'settings');
    await wait(page, () => !!document.querySelector('[data-row^="panel."]:not([hidden])'), null, 8000);   // its rows are in (a loaded machine: over half a second, and the plate's line was never looked for)
    await page.waitForTimeout(500);
    const settings = await page.evaluate(() => { const r = document.querySelector('[data-row="panel.events"]'); return !!r && !r.hasAttribute('hidden'); });
    return { hud, settings };
  };
  try {
    /* LW-OFF: null (every switch off) and not sent (an older server): nothing new anywhere */
    if (runs('LW-OFF')) for (const [label, events] of [['a null section', null], ['no section', undefined]]) {
      const { ctx, page, errors } = await open(events, QUOTE({}));
      await hunts(page);
      const r = await read(page);
      if (r.plateShown || r.plates.length) fails.push('LW-OFF ' + label + ': the plate shows ' + JSON.stringify(r.plates));
      const lines = Object.entries(r.rows).filter(([, l]) => l.length);
      if (lines.length) fails.push('LW-OFF ' + label + ': Hunts lines say ' + JSON.stringify(lines));
      if (r.page.length) fails.push('LW-OFF ' + label + ': the page says ' + JSON.stringify(r.page));
      if (r.press !== 'Call Out the Rat King' || r.line !== 'A fight costs 2m of stamina and 50 gp.' || r.off !== false) fails.push('LW-OFF ' + label + ': Call out reads ' + JSON.stringify({ line: r.line, press: r.press, off: r.off }));
      const set = await settingsLines(page);
      if (set.hud || set.settings) fails.push('LW-OFF ' + label + ': the plate\'s setting is listed ' + JSON.stringify(set));
      if (errors.length) fails.push('LW-OFF console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    /* LW-PLAY + LW-FREE: the Hearthrise lit at +16%, end to end, beside a Call out that costs no gold */
    if (runs('LW-FREE', 'LW-PLAY')) {
      const { ctx, page, errors, s } = await open([XP()], FREE({}));
      let r = await read(page);
      if (!r.plateShown || r.plates.length !== 1 || r.plates[0].head !== '+16% Level XP' || r.plates[0].when !== 'ends in 2d 12h' || !r.plates[0].gain || r.plates[0].soon)
        fails.push('LW-PLAY the plates read ' + JSON.stringify(r.plates));
      if (!r.plates[0] || r.plates[0].title !== '+16% Level XP on every hunt. Ends in 2d 12h.')
        fails.push('LW-PLAY the XP plate\'s tooltip reads ' + JSON.stringify(r.plates[0] && r.plates[0].title));
      await hunts(page);
      r = await read(page);
      const others = Object.entries(r.rows).filter(([, l]) => l.length);
      if (others.length) fails.push('LW-PLAY a world-wide XP event writes on every line: ' + JSON.stringify(others));
      const pageWant = [{ text: '+16% Level XP this weekend Ends in 2d 12h', plain: false }];
      if (JSON.stringify(r.page) !== JSON.stringify(pageWant)) fails.push('LW-PLAY the page reads ' + JSON.stringify(r.page));
      if (r.line !== 'A fight costs 2m of stamina and no gold.') fails.push('LW-PLAY Call out\'s line reads ' + JSON.stringify(r.line));
      if (r.press !== 'Call Out the Rat King') fails.push('LW-PLAY the press reads ' + JSON.stringify(r.press));
      if (r.off !== false) fails.push('LW-FREE a free call\'s press is off');
      await press(page, '[data-hs-act="call-warn"]', 'LW-PLAY');
      await page.waitForTimeout(200);
      r = await read(page);
      if (sent(s, 'hr_boss_call').length) fails.push('LW-PLAY the first press called');
      if (!r.warn || r.warn.q !== 'Call Out the Rat King?' || r.warn.go !== 'Call Out Once' || r.warn.cost !== 'Cost: no gold'
        || r.warn.stamina !== 'Stamina: 2m a fight' || r.warn.total !== 'Total: 2m of stamina')
        fails.push('LW-PLAY the warning reads ' + JSON.stringify(r.warn));
      /* the next answer (the load after the call) carries a moved dial: the plate shows the server's, not the data's */
      s.env.live_events = [XP({ pm: 1220 })];
      await press(page, '[data-hs-act="call-go"]', 'LW-FREE');
      await page.waitForTimeout(800);
      const calls = sent(s, 'hr_boss_call');
      if (calls.length !== 1 || calls[0].body.p_price !== 0 || calls[0].body.p_fights !== 1 || calls[0].body.p_call !== 'rat_king') fails.push('LW-FREE the confirm sent ' + JSON.stringify(calls.map((c) => c.body)));
      r = await read(page);
      if (!/The Rat King answers, heading in/.test(r.msg)) fails.push('LW-PLAY the answer reads ' + JSON.stringify(r.msg));
      if (!r.plates.some((p) => p.head === '+22% Level XP')) fails.push('LW-PLAY the next answer\'s dial is not shown: ' + JSON.stringify(r.plates));
      const set = await settingsLines(page);
      if (!set.hud || !set.settings) fails.push('LW-PLAY switched on, the plate\'s setting is not listed ' + JSON.stringify(set));
      /* the switches go off: a reload shows nothing new */
      s.env.live_events = null;
      s.view = QUOTE({});
      await page.reload({ waitUntil: 'load' });
      await wait(page, () => document.querySelector('.hs-launchers'));
      await page.waitForTimeout(400);
      await hunts(page);
      r = await read(page);
      if (r.plateShown || Object.values(r.rows).some((l) => l.length) || r.page.length || r.line !== 'A fight costs 2m of stamina and 50 gp.')
        fails.push('LW-PLAY switched off after a reload, still shows ' + JSON.stringify({ plates: r.plates, page: r.page, line: r.line }));
      if (errors.length) fails.push('LW-PLAY console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    /* LW-FREE: the readers themselves, as this page serves them (a mutant's text included) */
    if (runs('LW-FREE')) {
      const { ctx, page } = await open(null, QUOTE({}));
      const r = await page.evaluate(async () => {
        /* (they load with a ground's boss panels, src/shell/windows/boss-door.js: no preload names them, so they are asked for at the page's own stamp) */
        const hrefOf = (name) => { const all = Array.from(document.querySelectorAll('link[rel="modulepreload"]'), (l) => l.href); return all.find((h) => h.includes(name)) || new URL('/src/session' + name + new URL(all[0]).search, location.href).href; };
        const Q = await import(hrefOf('/boss-quote.js'));
        const I = await import(hrefOf('/boss-intents.js'));
        const asked = [];
        const account = { server: { rpc: (n, b) => { asked.push(b); return Promise.resolve({ ok: true, body: { ok: true, boss_call: null } }); } } };
        /* a hero in town in no party: what callOut reads of a character (partyPeersOf, settleTownActivity, the reload after) */
        const cs = { slot: 0, status: 'ready', read: () => undefined, load: () => Promise.resolve() };
        let free = null, zero = null, below = null;
        const shape = { available: true, event: null, fight_stamina_ms: 120000, limit_ms: 600000, max_fights: 3, covers: 3, totals: { fee: [0, 0, 0], stamina_ms: [120000, 240000, 360000] } };
        try { free = Q.quoteOf({ price: 0, ...shape }); } catch (e) { free = 'threw ' + e.message; }
        try { below = Q.quoteOf({ price: -1, ...shape }); } catch (e) { below = 'threw ' + e.message; }
        try { zero = await I.callOut(account, cs, 'rat_king', 1, 0); } catch (e) { zero = { threw: String(e && e.message) }; }
        let neg = null, none = null;
        try { neg = await I.callOut(account, cs, 'rat_king', 1, -5); } catch (e) { neg = { threw: String(e && e.message) }; }
        /* ...and a count under one fight is no ask either */
        try { none = await I.callOut(account, cs, 'rat_king', 0, 50); } catch (e) { none = { threw: String(e && e.message) }; }
        return { free, below, zero: zero && (zero.ok === false ? zero.error : 'sent'), neg: neg && (neg.ok === false ? neg.error : 'sent'), none: none && (none.ok === false ? none.error : 'sent'),
          asked: asked.map((b) => b.p_price), counts: asked.map((b) => b.p_fights) };
      });
      if (!r.free || r.free.price !== 0 || r.free.available !== true) fails.push('LW-FREE quoteOf drops a free quote: ' + JSON.stringify(r.free));
      if (r.below !== null) fails.push('LW-FREE a price under 0 is a quote: ' + JSON.stringify(r.below));
      if (r.zero === 'bad_intent' || !r.asked.includes(0)) fails.push('LW-FREE callOut refuses a price of 0: ' + JSON.stringify(r));
      if (r.neg !== 'bad_intent' || r.asked.includes(-5)) fails.push('LW-FREE callOut sends a price under 0: ' + JSON.stringify(r));
      if (r.none !== 'bad_intent' || r.counts.includes(0)) fails.push('LW-FREE callOut sends a count under one fight: ' + JSON.stringify(r));
      await ctx.close();
    }
    /* LW-JOIN: the Christmas event as the server lists it before its join, after it, and an event a later version named */
    if (runs('LW-JOIN')) {
      const first = XP({ id: 'christmas', pm: 1250, sized: null, lit: false, starts: iso(NOW - 6 * H), ends: iso(NOW + 60 * H) });
      const rest = (o) => XP({ id: 'christmas_rest', pm: 1250, sized: null, lit: false, starts: iso(NOW + 60 * H), ends: iso(NOW + 156 * H), live: false, ...o });
      for (const [when, events, ends] of [['before the join', [first, rest()], '6d 12h'], ['after it', [rest({ starts: iso(NOW - 6 * H), ends: iso(NOW + 60 * H), live: true })], '2d 12h'],
        ['with an event it has no words for', [XP({ id: 'zz_later_event', pm: 1250, sized: null, lit: false })], null]]) {
        const { ctx, page, errors } = await open(events, QUOTE({}), 10);
        const p = (await read(page)).plates;
        await hunts(page);
        const pages = (await read(page)).page;
        if (ends === null ? p.length || pages.length : p.length !== 1 || p[0].head !== '+25% Level XP' || p[0].when !== 'ends in ' + ends || !p[0].gain || p[0].title !== '+25% Level XP on every hunt. Ends in ' + ends + '.'
          || JSON.stringify(pages) !== JSON.stringify([{ text: '+25% Level XP Ends in ' + ends, plain: false }])) fails.push('LW-JOIN ' + when + ' the game reads ' + JSON.stringify([p, pages]));
        if (errors.length) fails.push('LW-JOIN ' + when + ' console errors: ' + errors.join(' | ').slice(0, 300));
        await ctx.close();
      }
    }
    /* LW-NEXT: a quiet weekend still says what comes next (D-7: the banner always does), and nothing else */
    if (runs('LW-NEXT')) {
      const { ctx, page, errors } = await open([XP({ starts: iso(NOW + 6 * 24 * H - 6 * H), ends: iso(NOW + 9 * 24 * H - 6 * H), live: false, lit: false, pm: 1100 })], QUOTE({}), 10);
      await hunts(page);
      const r = await read(page);
      if (r.plates.length !== 1 || r.plates[0].head !== 'Next: Hearthrise in 6 days' || !r.plates[0].soon || r.plates[0].gain || r.plates[0].when !== '+10–25% Level XP for 3 days')
        fails.push('LW-NEXT a quiet weekend reads ' + JSON.stringify(r.plates));
      if (Object.values(r.rows).some((l) => l.length) || r.page.length) fails.push('LW-NEXT an event not on yet writes in Hunts: ' + JSON.stringify({ rows: r.rows, page: r.page }));
      if (errors.length) fails.push('LW-NEXT console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    /* ...under Level 10, or more than a week off, it is not news yet: no plate (2026-12-18: "in 28 days" over a Level 1 hero's first hunt) */
    if (runs('LW-NEXT')) for (const [who, level, days] of [['a Level 9 hero, 6 days off', 9, 6], ['a Level 10 hero, 8 days off', 10, 8]]) {
      const { ctx, page } = await open([XP({ starts: iso(NOW + days * 24 * H - 6 * H), ends: iso(NOW + (days + 3) * 24 * H - 6 * H), live: false, lit: false, pm: 1100 })], QUOTE({}), level);
      const r = await read(page);
      if (r.plates.length) fails.push('LW-NEXT ' + who + ' reads ' + JSON.stringify(r.plates));
      await ctx.close();
    }
    /* LW-BOSS: a world boss's weekend (no dial) names him on the plate, never as a gain, and writes no Hunts line */
    if (runs('LW-BOSS')) {
      const { ctx, page } = await open([BOSS()], QUOTE({}));
      await hunts(page);
      const r = await read(page);
      if (r.plates.length !== 1 || r.plates[0].head !== 'Mossback' || r.plates[0].gain || r.plates[0].soon || r.plates[0].title !== 'Mossback is at the Mill Pond. Leaves in 2d 12h.')
        fails.push('LW-BOSS the boss weekend reads ' + JSON.stringify(r.plates));
      if (Object.values(r.rows).some((l) => l.length) || r.page.length) fails.push('LW-BOSS the boss writes in Hunts: ' + JSON.stringify({ rows: r.rows, page: r.page }));
      await ctx.close();
    }
    /* LW-POND: his panel, at the commonest laptop size */
    const pond = (page) => page.evaluate(() => {
      const box = document.querySelector('.hw-boss'), say = (e) => (e && e.offsetParent !== null ? e.textContent : null);
      if (!box || box.offsetParent === null) return null;
      const whole = (e, host) => { const a = e.getBoundingClientRect(), b = host.getBoundingClientRect(); return a.top >= b.top - 1 && a.bottom <= b.bottom + 1; };
      const list = document.querySelector('.hw-hunt-list'), name = document.querySelector('.hw-hd-name');
      return { facts: Object.fromEntries(Array.from(box.querySelectorAll('.hw-boss-rows > div'), (d) => [d.children[0].textContent, d.children[1].textContent])),
        marks: Array.from(box.querySelectorAll('.hw-boss-marks li'), (li) => Array.from(li.children, (e) => e.textContent).join('|')),
        kind: say(box.querySelector('.hw-boss-kind')), tip: (box.querySelector('.hw-boss-rows > div[title]') || { title: '' }).title, why: say(box.querySelector('.hw-boss-why')), bar: say(box.querySelector('.hw-boss-bar')) !== null,
        after: (() => { const p = box.querySelector('[data-hs-act="after"]'); return p && p.offsetParent !== null ? p.value + ' of ' + Array.from(p.options, (o) => o.textContent).join('|') : null; })(),
        marksShown: say(box.querySelector('.hw-boss-marks')) !== null, enter: say(box.querySelector('[data-hs-act="boss-enter"]')), claim: say(box.querySelector('[data-hs-act="boss-claim"]')),
        grounds: Array.from(list.querySelectorAll('.hw-hunt')).filter((li) => whole(li, list)).length, title: whole(name, name.closest('.hw-hd-page') || name.parentElement) };
    });
    if (runs('LW-AFTER', 'LW-POND')) {
      const { ctx, page, errors, s } = await open([BOSS()], QUOTE({}), 20, POND(), { width: 1366, height: 768 },
        { hunt_after: { choice: 'job', skill: null, grace_s: 60, job: { kind: 'trade_job', id: 'ore_b0', left: 1 }, now: null, last: null } });
      await page.click('[data-hs-open="hunts"]');
      await wait(page, () => document.querySelector('.hw-boss-rows > div'));
      await page.waitForTimeout(300);
      const r = await pond(page);
      const facts = { 'Required Level': '13', 'Ends In': '2d 12h', 'Boss Health': '54%', 'Event Points': '5,478', 'Gold and Loot': 'None', Supplies: 'Free' };
      if (!r || JSON.stringify(r.facts) !== JSON.stringify(facts)) fails.push('LW-POND his facts read ' + JSON.stringify(r && r.facts));
      if (r && (r.enter !== 'Enter' || r.claim !== 'Claim Rewards' || r.marks[0] !== "2,000 Points|+5% Damage, 7 days, Mossback's Claw (first time)|Ready")) fails.push('LW-POND his presses and rewards read ' + JSON.stringify(r));
      if (r && (r.kind !== 'World Boss · The Mill Pond' || r.tip !== 'Earned each time Mossback falls. A stronger Mossback pays more.')) fails.push('LW-POND his place and what a point is read ' + JSON.stringify([r.kind, r.tip]));
      /* "When the hunt ends", picked where he is entered (played 2026-12-23: only another ground's page had it, and the event's end runs it) */
      if (r && r.after !== 'job of Repeat: Mine Copper Ore|Wait in Town') fails.push('LW-AFTER the choice beside Enter reads ' + JSON.stringify(r.after));
      await page.selectOption('.hw-boss [data-hs-act="after"]', { label: 'Wait in Town' }).catch(() => fails.push('LW-AFTER the choice cannot be picked'));
      await page.waitForTimeout(400);
      const set = s.calls.filter((c) => c.name === 'hr_hunt_after_set').map((c) => c.body.p_choice);
      if (set.join() !== 'wait') fails.push('LW-AFTER picking Wait in Town sent ' + JSON.stringify(set));
      if (r && (r.grounds < 2 || !r.title)) fails.push('LW-POND at 1366x768 his panel leaves ' + r.grounds + ' whole ground(s) on the list, the picked ground\'s name ' + (r.title ? 'whole' : 'cut'));
      if (errors.length) fails.push('LW-POND console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    /* a hero at a job: his reason with Stop Job beside it, and the press reaches the server (2026-12-27) */
    if (runs('LW-HELD')) {
      const { ctx, page, errors, s } = await open([BOSS()], QUOTE({}), 20, POND(), { width: 1366, height: 768 },
        { trade_jobs: { trades: {}, job: { id: '00000000-0000-4000-a000-0000000000b6', recipe: 'ore_b0', name: 'Mine Copper Ore', count: 5, started_at: iso(NOW - H), ends_at: iso(NOW + 5 * H) } } });
      await page.click('[data-hs-open="hunts"]');
      await wait(page, () => document.querySelector('.hw-boss-rows > div'));
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => { const box = document.querySelector('.hw-boss'), why = box.querySelector('.hw-boss-why').textContent, on = [...box.querySelectorAll('.hw-boss-stops button')].filter((b) => b.offsetParent && !b.disabled); return { why, off: box.querySelector('[data-hs-act="boss-enter"]').disabled, on: on.map((b) => b.textContent) }; });
      if (!/Mine Copper Ore/.test(r.why) || !r.off || r.on.join() !== 'Stop Job') fails.push('LW-HELD his door with a hero at a job reads ' + JSON.stringify(r));
      if (await press(page, '.hw-boss-stops [data-hs-act="boss-stop-jobs"]', 'LW-HELD')) { await page.waitForTimeout(500); if (!s.calls.some((c) => /^hr_trade_job_end$/.test(c.name))) fails.push('LW-HELD Stop Job sent ' + s.calls.slice(-4).map((c) => c.name).join()); }
      if (errors.length) fails.push('LW-HELD console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    /* ...and he comes under an open page: a hero in town gets no answers, so the edge asks for ONE */
    if (runs('LW-POND')) {
      /* a phone's sheet is one scroll, his panel then the grounds (played 2026-12-23: the list under him had no height at all) */
      const { ctx, page } = await open([BOSS()], QUOTE({}), 20, POND(), { width: 922, height: 423 });
      await page.click('[data-hs-open="hunts"]');
      await wait(page, () => document.querySelector('.hw-boss-rows > div') && [...document.querySelectorAll('.hw-hunt')].filter((e) => e.offsetParent).length > 1);
      const last = await page.evaluate(() => { const box = document.querySelector('.hw-hunts'), of = [...document.querySelectorAll('.hw-hunt')].filter((e) => e.offsetParent); of[1].scrollIntoView({ block: 'center' });
        const b = of[1].getBoundingClientRect(), h = box.getBoundingClientRect(); return b.height >= 40 && b.top >= h.top - 1 && b.bottom <= h.bottom + 1 && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('.hw-hunt') === of[1]; });
      if (!last) fails.push('LW-POND on a phone the grounds under his panel cannot be reached');
      await ctx.close();
    }
    if (runs('LW-POND')) for (const due of [0, 1]) {
      /* his three weeks away: where and when, and no more, unless a reward still waits */
      const { ctx, page } = await open([], QUOTE({}), 20, POND({ live: false, starts: null, ends: null, due }), { width: 1366, height: 768 });
      await hunts(page);
      const r = await pond(page), few = r && Object.keys(r.facts).join() === 'Required Level,Starts In' && !r.marksShown && r.claim === null;
      if (!r || r.enter !== null || r.after !== null || r.bar || (due ? Object.keys(r.facts).join() !== 'Required Level,Starts In,Event Points,Rewards Expire In' || r.claim !== 'Claim Rewards' || !r.marksShown : !few)) fails.push('LW-POND away with ' + due + ' reward(s) waiting his panel reads ' + JSON.stringify(r));
      await ctx.close();
    }
    if (runs('LW-POND')) {
      /* driven off with days left: he still falls and pays, so nothing here reads as over, and until when is said; a hero under his Level is told */
      const { ctx, page } = await open([BOSS()], QUOTE({}), 12, POND({ pool: { size: 12000, left: 0, fell: true } }), { width: 1366, height: 768 });
      await hunts(page);
      const r = await pond(page), facts = { 'Required Level': '13', 'Boss Health': 'Defeated', 'Event Points': '5,478', 'Scoring Ends In': '2d 12h', 'Gold and Loot': 'None', Supplies: 'Free' };
      if (!r || JSON.stringify(r.facts) !== JSON.stringify(facts) || r.bar || r.enter !== 'Enter') fails.push('LW-POND after he is driven off his panel reads ' + JSON.stringify(r));
      if (!r || !/ is below Level 13$/.test(String(r.why)) || r.after !== null) fails.push('LW-POND a Level 12 hero at his door reads ' + JSON.stringify(r && [r.why, r.after]));
      await ctx.close();
    }
    if (runs('LW-POND')) for (const late of [false, true]) {
      /* `late`: the server still names the edge it is past, so the page may ask once and must not ask again on the next pass */
      const soon = iso(NOW + 12000), { ctx, page, s } = await open([BOSS({ starts: soon })], QUOTE({}), 20, POND({ live: false, starts: null, ends: null, next: soon, pool: null, points: 0, due: 0 }));
      await hunts(page);
      const before = await pond(page), loads = sent(s, 'hr_load').length;
      if (!before || before.enter !== null || !before.facts['Starts In']) fails.push('LW-POND before he comes his panel reads ' + JSON.stringify(before));
      if (!late) s.env.world_boss = POND({ starts: soon, pool: null, points: 0, due: 0 });
      const came = late ? await page.waitForTimeout(Math.max(0, s.t0 + 16000 - Date.now())).then(() => false)
        : await wait(page, () => { const b = document.querySelector('.hw-boss [data-hs-act="boss-enter"]'); return !!b && b.offsetParent !== null; }, null, 24000);
      await page.waitForTimeout(1500);
      const asked = sent(s, 'hr_load').length - loads;
      if (came === late || asked !== 1) fails.push('LW-POND he came under an open page' + (late ? ' and the server was late' : '') + ', Enter ' + (came ? 'showed' : 'never showed') + ' after ' + asked + ' read(s)');
      await ctx.close();
    }
    /* LW-GROUND: the chances its page prints on any other day, on now, then six days off */
    const rareOdds = (page) => page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('.hw-hd-rares .hw-hd-rare'), (li) => [li.getAttribute('data-item'), parseFloat(li.querySelector('.hw-hd-odds').textContent)])));
    let plain = {};
    if (runs('LW-GROUND')) {
      const { ctx, page } = await open([], QUOTE({}), 10);
      await hunts(page);
      await page.click('.hw-hunt[data-hunt="mosslight_glade"]').catch(() => fails.push('LW-GROUND the Glade is not on the list'));
      await page.waitForTimeout(300);
      plain = await rareOdds(page);
      await ctx.close();
    }
    if (runs('LW-GROUND')) {
      const { ctx, page, errors } = await open([FIND()], QUOTE({}), 10);
      await press(page, '[data-hs-act="event-open"]', 'LW-GROUND');
      await wait(page, () => !!document.querySelector('.hw-hd-event'));
      const r = await read(page);
      const p = r.plates[0] || {};
      if (r.plates.length !== 1 || p.head !== 'Mosslight Glade: +25% Rare Drop Chance' || !p.gain || p.soon || p.when !== 'ends in 2d 12h'
        || p.title !== '+25% Rare, Very Rare and Signature drop chance in Mosslight Glade. Ends in 2d 12h.') fails.push('LW-GROUND the plate reads ' + JSON.stringify(r.plates));
      const lines = Object.entries(r.rows).filter(([, l]) => l.length);
      if (JSON.stringify(lines) !== JSON.stringify([['mosslight_glade', ['+25% Rare Drop Chance this weekend']]])) fails.push('LW-GROUND Hunts lines read ' + JSON.stringify(lines));
      if (r.page.length !== 1 || r.page[0].text !== '+25% Rare Drop Chance this weekend Ends in 2d 12h') fails.push('LW-GROUND the press opened a page that reads ' + JSON.stringify(r.page));
      const odds = await rareOdds(page), rows = Object.keys(odds);
      if (!rows.length || !rows.some((id) => plain[id] && Math.abs(odds[id] / plain[id] - 1.25) < 0.04) || rows.some((id) => plain[id] && odds[id] / plain[id] > 1.3)) fails.push('LW-GROUND the page prints ' + JSON.stringify(odds) + ', any other day ' + JSON.stringify(plain));
      await page.click('.hw-hunt[data-hunt="millrace_sewer"]').catch(() => fails.push('LW-GROUND the Sewer is not on the list'));
      await page.waitForTimeout(200);
      const other = await read(page);
      if (other.page.length) fails.push('LW-GROUND the Sewer\'s page reads ' + JSON.stringify(other.page));
      if (errors.length) fails.push('LW-GROUND console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    if (runs('LW-GROUND')) {
      const { ctx, page } = await open([FIND({ starts: iso(NOW + 6 * 24 * H - 6 * H), ends: iso(NOW + 9 * 24 * H - 6 * H), live: false })], QUOTE({}), 10);
      await hunts(page);
      const r = await read(page);
      if (r.plates.length !== 1 || r.plates[0].head !== 'Next: Mosslight Glade Weekend in 6 days' || r.plates[0].when !== '+25% Rare Drop Chance for 3 days' || r.plates[0].gain) fails.push('LW-GROUND six days off reads ' + JSON.stringify(r.plates));
      if (Object.values(r.rows).some((l) => l.length)) fails.push('LW-GROUND a weekend not on yet writes in the Hunts list: ' + JSON.stringify(r.rows));
      /* WHAT IT GIVES, BEFORE IT STARTS (played 2026-12-23: the sign and the Glade's page the day before said only when): its page says so from a week before, and no other's does */
      const pageOf = async (id) => { await page.click('.hw-hunt[data-hunt="' + id + '"]').catch(() => fails.push('LW-GROUND ' + id + ' is not on the list')); await page.waitForTimeout(200); return (await read(page)).page; };
      const glade = await pageOf('mosslight_glade'), sewer = await pageOf('millrace_sewer');
      if (glade.length !== 1 || glade[0].text !== '+25% Rare Drop Chance Starts in 5d 18h' || sewer.length) fails.push('LW-GROUND six days off the pages read ' + JSON.stringify([glade, sewer]));
      await ctx.close();
    }
    if (runs('LW-GROUND')) {
      /* the day before (the sign), and eight days off (nothing yet) */
      const { ctx, page } = await open([FIND({ starts: iso(NOW + 17 * H), ends: iso(NOW + 77 * H), live: false })], QUOTE({}), 10);
      const p = (await read(page)).plates[0] || {};
      if (p.head !== 'Mosslight Glade Weekend' || p.when !== '+25% Rare Drop Chance, starts in 17h' || !p.soon || p.gain
        || p.title !== '+25% Rare, Very Rare and Signature drop chance in Mosslight Glade. Starts in 17h.') fails.push('LW-GROUND the day before the plate reads ' + JSON.stringify(p));
      await ctx.close();
      const far = await open([FIND({ starts: iso(NOW + 8 * 24 * H), ends: iso(NOW + 11 * 24 * H), live: false })], QUOTE({}), 10);
      await hunts(far.page);
      await far.page.click('.hw-hunt[data-hunt="mosslight_glade"]').catch(() => fails.push('LW-GROUND the Glade is not on the list'));
      await far.page.waitForTimeout(200);
      const early = (await read(far.page)).page;
      if (early.length) fails.push('LW-GROUND eight days off the Glade\'s page reads ' + JSON.stringify(early));
      await far.ctx.close();
    }
    /* LW-CLOCK: soon, the last hour, and a window closing on the server's clock */
    if (runs('LW-CLOCK')) {
      const { ctx, page, errors } = await open([XP({ starts: iso(NOW + 17 * H), ends: iso(NOW + 89 * H), live: false, lit: false, pm: 1130 })], QUOTE({}));
      await hunts(page);
      const r = await read(page);
      if (r.plates.length !== 1 || r.plates[0].head !== 'Hearthrise' || r.plates[0].when !== 'starts in 17h' || !r.plates[0].soon || r.plates[0].gain
        || r.plates[0].title !== 'Hearthrise starts in 17h')
        fails.push('LW-CLOCK soon reads ' + JSON.stringify(r.plates));
      if (Object.values(r.rows).some((l) => l.length) || r.page.length) fails.push('LW-CLOCK an event not on yet writes in Hunts: ' + JSON.stringify({ rows: r.rows, page: r.page }));
      if (errors.length) fails.push('LW-CLOCK console errors: ' + errors.join(' | ').slice(0, 300));
      await ctx.close();
    }
    if (runs('LW-CLOCK')) {
      const { ctx, page } = await open([XP({ ends: iso(NOW + 42 * MIN) })], QUOTE({}));
      await hunts(page);
      const r = await read(page);
      if (r.plates.length !== 1 || r.plates.some((p) => p.when !== 'ends in 42m' || !p.ending)) fails.push('LW-CLOCK the last hour reads ' + JSON.stringify(r.plates));
      if (!r.page.some((p) => p.text === '+16% Level XP this weekend Ends in 42m')) fails.push('LW-CLOCK the page in the last hour reads ' + JSON.stringify(r.page));
      await ctx.close();
    }
    if (runs('LW-CLOCK')) {
      /* the Hearthrise closes 10 s after the sign-in starts (4 s ran out before the page stood on a busy machine): the plate goes on the server's clock, before any envelope says so */
      const { ctx, page } = await open([XP({ ends: iso(NOW + 10000) })], QUOTE({}));
      await hunts(page);
      let r = await read(page);
      if (!r.plates.length) fails.push('LW-CLOCK before the close reads ' + JSON.stringify({ plates: r.plates }));
      const gone = await wait(page, () => !document.querySelector('.hs-event'), null, 16000);
      if (!gone) fails.push('LW-CLOCK the plate outlived its window');
      r = await read(page);
      if (r.page.length || Object.values(r.rows).some((l) => l.length)) fails.push('LW-CLOCK after the close reads ' + JSON.stringify({ page: r.page }));
      await ctx.close();
    }
  } catch (e) {
    if (e !== FIRST_RED) throw e;
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

const MUTANTS = [
  { name: 'a free quote is no quote (the P2)', file: 'src/session/boss-quote.js', from: '!Number.isSafeInteger(q.price) || q.price < 0) return null;', to: '!Number.isSafeInteger(q.price) || q.price < 1) return null;', want: /LW-FREE/ },
  { name: 'a free call is refused before it is sent (the P2)', file: 'src/session/boss-intents.js', from: '!Number.isSafeInteger(price) || price < 0 || ', to: '!Number.isSafeInteger(price) || price < 1 || ', want: /LW-FREE/ },
  { name: 'a count under one fight is sent', file: 'src/session/boss-intents.js', from: ' || !Number.isSafeInteger(fights) || fights < 1) return', to: ') return', want: /LW-FREE/ },
  { name: 'the plate takes room with nothing on', file: 'src/shell/widgets/event-plate.js', from: "cls(el, 'is-quiet', !lines.length);", to: "cls(el, 'is-quiet', false);", want: /LW-OFF/ },
  { name: 'the percent is the data\'s, not the server\'s', file: 'src/shell/live-events-view.js', from: 'const vars = { pct: dec(pctOf(x.e.pm)),', to: 'const vars = { pct: dec(pctOf(1250)),', want: /LW-PLAY/ },
  { name: 'an event not on yet reads as on', file: 'src/shell/live-events-view.js', from: "return e.startsMs - now <= LIVE_EVENT_SHOWN.soonMs ? 'soon' : 'later';", to: "return e.startsMs - now <= LIVE_EVENT_SHOWN.soonMs ? 'on' : 'later';", want: /LW-CLOCK/ },
  { name: 'a closed window stays until the next envelope', file: 'src/shell/live-events-view.js', from: '  if (now >= e.endsMs) return null;\n', to: '', want: /LW-CLOCK/ },
  { name: 'a world XP event writes on every Hunts line', file: 'src/shell/live-events-view.js', from: "if (ON.has(x.state) && gains(x.e) && x.e.scope.includes(hunt))", to: "if (ON.has(x.state) && x.e.dial === 'xpPm' && reaches(x.e, hunt))", want: /LW-PLAY/ },
  { name: 'the first of two rows that meet ends at the join', file: 'src/session/live-event-sections.js', from: 'head.endsMs = e.endsMs; ', to: '', want: /LW-JOIN/ },
  { name: 'a quiet weekend says nothing', file: 'src/shell/live-events-view.js', from: '  if (out.length) return out;\n', to: '  return out;\n', want: /LW-NEXT/ },
  { name: 'a world boss reads as an XP gain', file: 'src/shell/live-events-view.js', from: "soon, gain: gains(e), ending: ending(x),", to: 'soon, gain: true, ending: ending(x),', want: /LW-BOSS/ },
  { name: 'the day before, the sign says only when', file: 'src/shell/live-events-view.js', from: "e.dial === 'findPm' ? 'events.plate_starts_finds' : 'events.plate_starts'", to: "'events.plate_starts'", want: /LW-GROUND the day before/ },
  { name: 'before it starts its ground says nothing', file: 'src/shell/live-events-view.js', from: "x.e.dial === 'findPm' && x.e.startsMs - x.ref <= LIVE_EVENT_SHOWN.nextDays * DAY_MS", to: 'false', want: /LW-GROUND six days off the pages/ },
  { name: 'its ground says it months before', file: 'src/shell/live-events-view.js', from: "x.e.dial === 'findPm' && x.e.startsMs - x.ref <= LIVE_EVENT_SHOWN.nextDays * DAY_MS", to: "x.e.dial === 'findPm'", want: /LW-GROUND eight days off/ },
  { name: 'Stop Job at his door does nothing', file: 'src/shell/windows/world-boss-pane.js', from: "stopAtDoor(ctx, action.slice('boss-'.length), run);", to: '', want: /LW-HELD Stop Job sent/ },
  { name: 'he comes and an open page never asks', file: 'src/shell/windows/world-boss-pane.js', from: '  settleBossEdge(cs);\n', to: '', want: /LW-POND he came/ },
  { name: 'an open page asks for his edge on every pass', file: 'src/session/world-boss.js', from: 'if (a.busy || now - a.at < Math.min(EDGE_WAIT_MAX_MS, SESSION_CONFIG.townPollMs * a.n)) return false;', to: '', want: /LW-POND he came/ },
  { name: 'the finished event keeps its rows for three weeks', file: 'src/shell/windows/world-boss-pane.js', from: 'const awayLong = (b, now) => !b.live', to: 'const awayLong = (b, now) => false && !b.live', want: /LW-POND away with 0/ },
  { name: 'the page prints any day\'s chances under +25%', file: 'src/shell/windows/hunt-detail.js', from: 'size, findMult: findsOn(ctx.character)[r.hunt] }', to: 'size }', want: /LW-GROUND the page prints/ },
  { name: 'his panel says nothing of gold and loot', file: 'src/shell/windows/world-boss-pane.js', from: "    !away && !gone ? { id: 'loot', l: t('boss.loot'), v: t('boss.loot_none') } : null,\n", to: '', want: /LW-POND his facts/ },
  { name: 'the choice for after the hunt is off his panel', file: 'src/shell/windows/world-boss-pane.js', from: 'c = on ? afterChoices(cs) : null;', to: 'c = null;', want: /LW-AFTER the choice beside Enter/ },
  { name: 'the event over, his health still stands there', file: 'src/shell/windows/world-boss-pane.js', from: 'left !== null && !away && !gone ?', to: 'left !== null && !away ?', want: /LW-POND away with 1/ },
  { name: 'driven off, nothing says the points stay open', file: 'src/shell/windows/world-boss-pane.js', from: "    fell ? { id: 'until',", to: "    false ? { id: 'until',", want: /LW-POND after he is driven off/ },
  { name: 'nothing says what his supplies cost', file: 'src/shell/windows/world-boss-pane.js', from: "    !away && !gone ? { id: 'supplies', l: t('boss.supplies'), v: t('boss.supplies_free') } : null,\n", to: '', want: /LW-POND his facts/ },
  { name: 'his facts stand one under another again', file: 'src/styles/windows.css', from: '.hw-boss-rows { display: flex; flex-wrap: wrap;', to: '.hw-boss-rows { display: grid;', want: /LW-POND at 1366x768/ },
  { name: 'on a phone his panel leaves the grounds no room', file: 'src/styles/windows.css', from: '.hw-hunts:not(.is-paged):has(> .hw-boss-host:not([hidden])) { display: block; overflow-y: auto; }', to: '', want: /LW-POND on a phone/ },
  { name: 'a fight keeps its fee\'s words when it costs no gold', file: 'src/shell/windows/boss-call-pane.js', from: 'callWords(free ? S.eachFree : S.each, call, one)', to: 'callWords(S.each, call, one)', want: /LW-PLAY/ },
  { name: 'HUD layout lists the plate with the switches off', file: 'src/shell/hud-settings.js', from: "return ctx.hud.rows().filter((row) => !row.section || ", to: 'return ctx.hud.rows().filter((row) => true || ', want: /LW-OFF/ },
  { name: 'Settings lists the plate with the switches off', file: 'src/data/settings.js', from: "...('section' in w && w.section ? { visibleWhen:", to: "...(false ? { visibleWhen:", want: /LW-OFF/ },
];

async function main() {
  if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
    if (process.env.HR_MUTANT_CONTROL) { const f = await checks(); console.log('live-events-window --mutate: control ran the clean tree: ' + (f.join('; ') || 'green')); process.exit(0); }
    let escaped = 0;
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9), list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    for (const m of list) {
      const src = (await readFile(join(ROOT, m.file), 'utf8')).replace(/\r\n/g, '\n');
      if (src.split(m.from).length !== 2) throw new Error('anchor: ' + m.name);
      let got;
      try { got = await checks({ [m.file]: src.replace(m.from, () => m.to) }, m.want); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 160)]; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + String(got.find((p) => m.want.test(p)) || got[0] || 'every rule held').slice(0, 130));
    }
    console.log(escaped ? `live-events-window --mutate: ${escaped} ESCAPED` : `live-events-window --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const fails = await checks();
  for (const f of fails) console.log('FAIL  ' + f);
  console.log(fails.length ? 'live-events-window: ' + fails.length + ' FAILED' : 'live-events-window: green (switched off is invisible, the Hearthrise end to end, a free call, the next event, a world boss, the server clock)');
  process.exit(fails.length ? 1 : 0);
}

main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
