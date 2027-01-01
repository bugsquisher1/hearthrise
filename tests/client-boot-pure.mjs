#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/client-boot-pure.mjs — THE BOOT'S RULES THAT NEED NO BROWSER, PROVEN IN NODE.
//
//   node tests/client-boot-pure.mjs                    the rules
//   node tests/client-boot-pure.mjs --mutate           every planted defect must turn a rule RED
//   node tests/client-boot-pure.mjs --mutate --only <words>   only the mutants whose name holds <words>
//
// ci-step: client-guards | Client boot rules that need no browser (the boot's pure half)
// ci-run: node tests/client-boot-pure.mjs
// ci-run: node tools/mutant-gate.mjs node tests/client-boot-pure.mjs --mutate
//
// mutant-anchors: src/app/slot-offer.js src/app/character-list.js src/session/account-session.js src/session/roster-read.js src/session/server.js src/render/legal-html.js src/session/tab-bus.js src/session/page-away.js src/net/connection.js src/shell/launcher-coach.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// WHY (architecture audit item 8; lane/c-rules-in-node 2026-11-20). tests/client-boot.mjs was the second most expensive guard CI
// runs: nightly 44730692384 spent 4,930 job-seconds on it (137 plain + 4,794 across three --mutate shards), a page boot for each
// of its 109 mutants. Eight of them were planted in modules a page only hosts: the hero-slot offer (src/app/slot-offer.js,
// strings in, strings out), the account's admission read and the server link's keepalive and legal-page reads (src/session),
// and the legal reader's Markdown (src/render/legal-html.js, which B-20 already judged inside a page.evaluate). They
// cost 354 s of that nightly; here each is caught in about a second, by the rule id that caught it in the page.
//
// THE SPLIT KEEPS EVERY CATCH. tests/client-boot.mjs keeps every page rule (what the screens show, where, and what a press sends;
// B-11's clicks, B-11b's layout, B-7's notice, B-17's page leave, B-20's reader); B-20's two checks that only borrowed the page
// as a JavaScript runtime (legalHtml, readLegal) moved here whole. The answers come from a real AccountSession over a stub server
// that answers hr_load the way client-boot's stubServer does, so the roster rows are the ones the characters screen reads.
//
//   B-11 FOUR HERO SLOTS (Tyler 2026-11-21; 1036-four-starter-slots.sql): the line over the roster says how many play at once and
//        how many heroes are still to make, from the server's limit and roster; no slot is for sale, so the account holds no offer
//   B-9r ONE HERO FIRST (Tyler RD-Q6 a): the characters screen lists the heroes and no empty slot beside them; no hero: its first slot alone
//   B-9u AN ANSWER THAT DID NOT COME IS NOT "NO HERO" (QA pass 13 P1): no answer, a server error or a rate limit leaves a slot unknown: no empty
//        slot, no Create, what the server last said stands, the card says it asks again, and the account's own next read (backed off, at
//        once when the server is reached again) is the truth; a hero's first read is asked again before its open fails; one open a slot
//   B-9k A RELOAD WHILE THE HEROES STILL OPEN: the record of what was open names the ones on their way too
//   B-9b BACK ONLINE: the server out of reach, then back, every open hero re-reads once (a viewed hunter settles), bounded however the network flickers;
//        the page's line says which: no connection, slow, or a press being checked
//   B-7  ADMISSION: the door's answer is the server's word, in, closed, or unanswered: a failed read is never a no
//   B-17 THE AWAY STAMP OUTLIVES THE PAGE: a put asked to outlive it goes on a keepalive fetch (one under the browser's 64 KB cap)
//   B-20 THE LEGAL PAGES: the reader draws only what its rules allow (every character escaped, https and mailto links, the
//        owner's comments gone); the server link reads only the listed pages, with no request for any other path
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { withServerLevel } from './_server-level.mjs';
import { bootAnswer } from './_boot-answer.mjs';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const UID = '11111111-2222-3333-4444-555555555555';
/* Level 10's total on the shipped curve (src/core/xp.js), never typed. */
const LEVEL_10_XP = (await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href)).charXpForLevel(10);

/** The modules the rules read, from `base` (the repository, or a temp copy of src with a mutant planted). */
async function modulesOf(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  return { CL: await imp('src/app/character-list.js'), CN: await imp('src/net/connection.js'), LC: await imp('src/shell/launcher-coach.js'), TB: await imp('src/session/tab-bus.js'), A: await imp('src/session/account-session.js'), SO: await imp('src/app/slot-offer.js'), S: await imp('src/session/server.js'),
    LR: await imp('src/render/legal-html.js') };
}

/**
 * An account the way client-boot's stubServer states one: { heroes: { slot: name }, slots, purse, goldV, lag: { slot: { gold, v } },
 * ladder: { slot: price } }. Each hero's hr_load answer states the ACCOUNT purse (a lagging hero an older wallet version), the owned
 * slots and the next slot on sale. -> an AccountSession over it.
 */
function accountOf(M, o) {
  const answer = (body) => ({ ok: true, status: 200, body, closed: false });
  const server = {
    rpc: async (name, args) => {
      if (o.reads) o.reads.push(name);
      /* the roster is ONE read (hr_boot, 1183-boot-one-read.sql): every owned slot's hr_load answer in it */
      if (name === 'hr_boot') return answer(bootAnswer(args, (slot) => loadOf(slot)));
      if (name !== 'hr_load') return answer({ ok: false, error: 'unknown' });
      return answer(loadOf(args.p_slot));
    },
    accrue: async () => answer({ ok: false }),
  };
  function loadOf(slot) {
      const slots = o.slots;
      const next = Object.keys(o.ladder).map(Number).find((k) => !slots.includes(k));
      const account = { max_concurrent: 4, hero_slots_max: 4, hero_slot_offer: next === undefined ? null : { slot_id: next, cost_gold: o.ladder[next] } };
      if (!o.heroes[slot]) return { ok: false, error: 'no_character', hero_slots: slots, account };
      const lag = o.lag && o.lag[slot];
      return withServerLevel({ ok: true, version: 1, now: '2026-10-17T00:00:00Z', name: o.heroes[slot], skills: {}, inventory: {}, hero_slots: slots, account,
        ...('recruits' in o ? { recruits: o.recruits } : {}),
        state: { active_kind: 'idle', gold: lag ? lag.gold : o.purse, gold_v: lag ? lag.v : o.goldV, level_xp: LEVEL_10_XP } });
  }
  return new M.A.AccountSession({ auth: { userId: () => UID, token: () => 'jwt', signOut: async () => {} }, server, tab: null, channel: null, ...(o.more || {}) });
}

/* mutant-rules-start */
/** Every rule, in the page's order. Fail lines carry the page rule's id. */
async function pure(base) {
  const M = await modulesOf(base);
  const fails = [];

  { // B-22 (audit 2026-11-29 R-22) A SECOND TAB HEARS THE SERVER MOVE: a tab tells its login's other tabs each new envelope version; a tab
    // holding an older one reads the server ONCE after its own push has had its time, and one not behind (or a forged shape) reads nothing
    const reads = [], posted = [], timers = [];
    let hear = null;
    const tabBus = { post: (m) => posted.push(m), listen: (fn) => { hear = fn; }, close: () => {} };
    const acct = accountOf(M, { heroes: { 0: 'Tester' }, slots: [0], purse: 10, goldV: 1, ladder: {}, reads,
      more: { tabBus, timers: { setTimer: (fn) => { timers.push(fn); return timers.length; }, clearTimer: () => {} } } });
    await acct.roster();
    const opened = await acct.open(0);
    const run = async () => { while (timers.length) timers.shift()(); await new Promise((r) => setTimeout(r, 20)); };
    await run();
    const loads = () => reads.filter((n) => n === 'hr_load').length;
    if (!opened.ok || !hear || !posted.some((m) => m.slot === 0 && m.v === 1)) fails.push('B-22 the tab told no version: ' + JSON.stringify({ ok: opened.ok, posted }));
    const before = loads();
    hear({ slot: 0, v: 1, p: 1 }); hear({ slot: 'x', v: 9 }); hear(null);
    await run();
    if (loads() !== before) fails.push('B-22 news this tab already holds (or a forged one) read the server');
    hear({ slot: 0, v: 5, p: 4 });
    await run();
    if (loads() !== before + 1) fails.push('B-22 a newer version heard read the server ' + (loads() - before) + ' times, want once');
    const r = M.TB.heardNews({ slot: 1, v: 3, p: 7 }, { held: () => null, purseV: 2, anySlot: 0 });
    if (!r || r.slot !== 0) fails.push('B-22 a newer wallet for a hero not open here reads nothing: ' + JSON.stringify(r));
  }

  { // B-20 THE PRIVACY POLICY AND THE TERMS: the reader draws only what its rules allow; the server link reads only the listed pages
    const drawn = M.LR.legalHtml('# T\n\n<img src=x onerror=alert(1)> **b** [ok](https://a.example/x) [bad](javascript:alert(1))\n\n<!-- note -->\n\n* one\n* two', { dropTitle: true });
    if (/<img|href="javascript|note/.test(drawn) || !/<strong>b<\/strong>/.test(drawn) || !/href="https:\/\/a\.example\/x"/.test(drawn) || !/<ul><li>one<\/li><li>two<\/li><\/ul>/.test(drawn)) fails.push('B-20 the reader drew: ' + drawn);
    const here = 'http://127.0.0.1:8080/play.html';
    const asked = [];
    const stub = async (u) => { asked.push(String(u)); return { ok: true, text: async () => 'page' }; };
    const link = { ok: await M.S.readLegal('legal/PRIVACY_POLICY.md', here, stub), bad: [] };
    for (const p of ['src/build-info.js', 'legal/../src/build-info.js', 'legal/PRIVACY_POLICY.md?x=1', 'https://evil.example/legal/PRIVACY_POLICY.md', '/legal/PRIVACY_POLICY.md', 'legal/EULA.md', '']) link.bad.push(await M.S.readLegal(p, here, stub));
    link.asked = asked;
    if (link.ok !== 'page' || link.bad.some((x) => x !== null) || link.asked.length !== 1 || !/\/legal\/PRIVACY_POLICY\.md$/.test(link.asked[0])) fails.push('B-20 the server link read a path outside its list, or refused one on it: ' + JSON.stringify(link));
  }

  { // B-17 the away stamp goes on a fetch that outlives the page (src/session/server.js: keepalive under the browser's 64 KB cap)
    const inits = [];
    const link = M.S.createServerLink({ url: 'https://nezapsylztqbbwuwembx.supabase.co', publishableKey: 'anon', token: () => 'jwt',
      fetch: async (u, init) => { inits.push(init); return { ok: true, status: 200, json: async () => ({ ok: true }), text: async () => '{"ok":true}' }; } });
    await link.rpc('hr_put_client_states', { p_puts: { 0: { awaySeen: { at: 1 } } } }, { keepalive: true });
    await link.rpc('hr_put_client_states', { p_puts: { 0: { awaySeen: { at: 1 } } } });
    await link.rpc('hr_put_client_states', { p_puts: { 0: { big: 'x'.repeat(70000) } } }, { keepalive: true });
    const kept = inits.map((i) => !!(i && i.keepalive));
    if (kept.join() !== 'true,false,false') fails.push('B-17 the stamp was not sent on a fetch that outlives the page: ' + JSON.stringify(kept) + ' (want a keepalive put, a plain one, and one over 64 KB plain)');
  }

  { // B-11 four hero slots from the start: the line says the play limit and the heroes still to make; nothing is for sale
    const o = { heroes: { 0: 'Tester', 1: 'Fennick' }, slots: [0, 1, 2, 3], purse: 14100, goldV: 7, ladder: {} };
    let acct = accountOf(M, o);
    let rows = await acct.roster();
    const lead = M.SO.playLineOf(acct.statedLimit(), acct.limit(), rows);
    if (rows.length !== 4 || lead !== 'Room for 2 more heroes') fails.push('B-11 the line over two heroes of four reads ' + JSON.stringify(lead) + ' over ' + rows.length + ' slots');
    if ('slotOffer' in acct || typeof acct.buySlot === 'function') fails.push('B-11 the account still holds a slot offer or a purchase');
    Object.assign(o, { heroes: { 0: 'Tester', 1: 'Fennick', 2: 'Wren', 3: 'Moss' } });
    acct = accountOf(M, o);
    rows = await acct.roster();
    const full = M.SO.playLineOf(acct.statedLimit(), acct.limit(), rows);
    if (full !== '') fails.push('B-11 the line over four heroes reads ' + JSON.stringify(full));
    if (M.SO.playLineOf(null, 4, rows) !== '') fails.push('B-11 the line speaks before the server has stated its limit');
  }

  { // B-9r ONE HERO FIRST (Tyler RD-Q6 a, 2026-11-22): the screen lists the heroes and no empty slot beside them; an account with no hero sees its
    // first slot alone; a hero the server holds unnamed is listed with them (its press names it)
    const shown = async (heroes, unnamed) => {
      const acct = accountOf(M, { heroes, slots: [0, 1, 2, 3], purse: 0, goldV: 0, ladder: {} });
      const rows = await acct.roster();
      return M.SO.rowsShown(rows.map((r) => (unnamed && unnamed.includes(r.slot) ? Object.assign({}, r, { unnamed: true }) : r))).map((r) => r.slot);
    };
    const one = await shown({ 0: 'Tester' });
    if (JSON.stringify(one) !== '[0]') fails.push('B-9r one hero lists slots ' + JSON.stringify(one) + ', want the hero alone');
    const none = await shown({});
    if (JSON.stringify(none) !== '[0]') fails.push('B-9r an account with no hero lists slots ' + JSON.stringify(none) + ', want its first slot alone');
    const later = await shown({ 2: 'Wren' });
    if (JSON.stringify(later) !== '[2]') fails.push('B-9r a hero in slot 2 lists slots ' + JSON.stringify(later));
    const named = await shown({ 0: 'Tester' }, [1]);
    if (JSON.stringify(named) !== '[0,1]') fails.push('B-9r a hero and an unnamed one list slots ' + JSON.stringify(named));
  }

  { // B-9a ANY COMPANY UNDER FOUR HAS A DOOR (lane/recruit-any-count; 1136-recruit-any-count.sql): one, two or three heroes the server's press fills
    // see the press named in the line (their count, its Level) and no empty slot; a company the server says no press fills sees its empty
    // slots up to the play-at-once limit, each a Create hero; a read that carried no word on the press opens nothing
    const screen = async (heroes, recruits) => {
      const acct = accountOf(M, Object.assign({ heroes, slots: [0, 1, 2, 3], purse: 0, goldV: 0, ladder: {} }, recruits === undefined ? {} : { recruits }));
      const rows = await acct.roster();
      const shown = M.SO.rowsShown(rows, acct.statedLimit());
      const card = M.CL.characterListHtml({ roster: rows, open: new Set(), email: 'a@b.c', stated: acct.statedLimit(), limit: acct.limit(), note: '', failed: '' });
      return { slots: shown.map((r) => r.slot).join(), line: M.SO.playLineOf(acct.statedLimit(), acct.limit(), shown), creates: (card.match(/data-app="create"/g) || []).length };
    };
    const offer = (slots, ready) => ({ ready, at: 5, level: 5, first: 0, slots, sets: ['tank', 'healer', 'ranger'].slice(0, slots.length) });
    const names = { 0: 'Tester', 1: 'Fennick', 2: 'Wren' };
    for (const n of [1, 2, 3]) {
      const heroes = Object.fromEntries(Object.entries(names).slice(0, n));
      const free = [1, 2, 3].slice(n - 1);
      for (const ready of [false, true]) {
        const got = await screen(heroes, offer(free, ready));
        const want = 'Heroes: ' + n + ' of 4. ' + (ready ? 'Open Heroes in the game to recruit more.' : 'You recruit more at Level 5.');
        if (got.slots !== Object.keys(heroes).join() || got.line !== want || got.creates) fails.push('B-9a ' + n + ' heroes, the press ' + (ready ? 'ready' : 'waiting') + ': ' + JSON.stringify(got) + ', want the heroes alone and ' + JSON.stringify(want));
      }
    }
    const byHand = await screen({ 0: 'Tester', 1: 'Fennick' }, null);
    if (byHand.slots !== '0,1,2,3' || byHand.creates !== 2 || byHand.line !== 'Room for 2 more heroes') fails.push('B-9a two heroes no press fills show ' + JSON.stringify(byHand) + ', want their two empty slots to create');
    const unsaid = await screen({ 0: 'Tester', 1: 'Fennick' });
    if (unsaid.slots !== '0,1' || unsaid.creates) fails.push('B-9a a roster that carried no word on the press opens empty slots: ' + JSON.stringify(unsaid));
  }

  { // B-9u an answer that did not come is not "no hero"
    const LOST = [{ ok: false, status: 0, error: 'network', closed: false }, { ok: false, status: 500, body: { message: 'boom' }, error: 'network', closed: false },
      { ok: true, status: 200, body: { ok: false, error: 'rate_limited' }, closed: false }];
    const tick = () => new Promise((r) => setImmediate(r));
    const card = (rows) => M.CL.characterListHtml({ roster: rows, open: new Set(), email: 'a@b.c', stated: 4, limit: 4, note: '', failed: '' });
    for (const lost of LOST) {
      const waits = [];
      const acct = accountOf(M, { heroes: { 0: 'Tester', 1: 'Fennick' }, slots: [0, 1, 2, 3], purse: 5, goldV: 1, ladder: {}, more: { timers: { setTimer: (fn, ms) => { waits.push({ fn, ms }); return waits.length; }, clearTimer: () => {} } } });
      const said = acct.server.rpc;
      let down = () => true;
      /* the one read lost (slot 0, the roster's own word), or carrying no word on a slot it lost */
      acct.server = { ...acct.server, rpc: async (name, args) => {
        if (name !== 'hr_boot') return said(name, args);
        if (down(0)) return lost;
        const ans = await said(name, args);
        for (const k of Object.keys(ans.body.heroes)) if (down(Number(k))) delete ans.body.heroes[k];
        return ans;
      } };
      let told = 0;
      acct.subscribe((why) => { if (why === 'roster') told++; });
      let rows = await acct.roster();
      const what = lost.error || lost.body.error;
      if (rows.some((r) => !r.unknown || r.exists) || M.SO.rowsShown(rows).length) fails.push('B-9u ' + what + ': the first read unanswered reads as ' + JSON.stringify(rows) + ' and shows ' + JSON.stringify(M.SO.rowsShown(rows)));
      if (/data-app="create"|Empty Slot/.test(card(rows)) || !/Couldn't connect/.test(card(rows).replace(/&#39;|&#x27;/g, "'"))) fails.push('B-9u ' + what + ': the card offers a hero, or says nothing: ' + card(rows));
      if (acct.lastRoster() !== null || told) fails.push('B-9u ' + what + ': an unanswered read was kept as the roster');
      if (waits.length !== 1 || !(waits[0].ms > 0 && waits[0].ms <= 2000)) fails.push('B-9u ' + what + ': the read is not asked again by itself soon: ' + JSON.stringify(waits.map((w) => w.ms)));
      if (!waits.length) continue;
      await acct.roster();
      if (waits.length !== 1) fails.push('B-9u ' + what + ': two reads wait to ask again');
      down = () => false;
      waits[0].fn(); await tick(); await tick(); await tick();
      if (told !== 1 || acct.lastRoster().some((r) => r.unknown) || acct.lastRoster().filter((r) => r.exists).length !== 2) fails.push('B-9u ' + what + ': answered again, the roster is ' + JSON.stringify(acct.lastRoster()) + ' (told ' + told + ')');
      /* one slot's answer lost: that hero stands as it was, the others are the server's now, and no slot is counted as a hero still to make */
      down = (slot) => slot === 1;
      rows = await acct.roster();
      const it = rows.find((r) => r.slot === 1);
      if (!it.unknown || !it.exists || it.name !== 'Fennick' || rows.find((r) => r.slot === 0).unknown) fails.push('B-9u ' + what + ': one slot unanswered reads ' + JSON.stringify(rows.map((r) => [r.slot, r.name, r.exists, !!r.unknown])));
      if (!/Fennick/.test(card(rows)) || /Empty Slot|Room for|Heroes:/.test(card(rows))) fails.push('B-9u ' + what + ': the card over it reads ' + card(rows));
      /* ...nor while a hero the press fills stands beside it: how many heroes there are is not known */
      const pressed = card(rows.map((r) => (r.slot === 0 ? { ...r, recruits: { ready: true, at: 5, level: 5, first: 0, slots: [2, 3], sets: ['healer', 'ranger'] } } : r)));
      if (/Heroes:|Room for/.test(pressed)) fails.push('B-9u ' + what + ': the card counts heroes over an unanswered slot: ' + pressed);
      if (acct.notOpen().map((r) => r.name).join() !== 'Tester,Fennick') fails.push('B-9u ' + what + ': the strip dropped the hero: ' + JSON.stringify(acct.notOpen()));
      if (M.LC.coachFactsOf({ record: null, read: () => undefined, slot: 0 }, acct).slotsOwned !== null) fails.push('B-9u ' + what + ': the coach counts a slot it does not know');
      /* reached again: asked at once, not at the end of the wait */
      down = () => false;
      const before = waits.length;
      acct.backOnline(); await tick(); await tick(); await tick();
      if (acct.lastRoster().some((r) => r.unknown) || before < 2) fails.push('B-9u ' + what + ': the server reached again did not ask at once');
    }
    { /* the server's own "no character" IS an empty slot */
      const acct = accountOf(M, { heroes: {}, slots: [0, 1, 2, 3], purse: 0, goldV: 0, ladder: {} });
      const rows = await acct.roster();
      if (!/data-app="create"/.test(card(rows)) || rows.some((r) => r.unknown)) fails.push('B-9u a new account cannot make its first hero: ' + card(rows));
    }
    { /* a hero's first read is asked again before its open fails, one open a slot */
      const acct = accountOf(M, { heroes: { 0: 'Tester' }, slots: [0], purse: 5, goldV: 1, ladder: {}, more: { timers: { setTimer: (fn, ms) => { if (ms <= 8000) setImmediate(fn); return 1; }, clearTimer: () => {} } } });
      const said = acct.server.rpc;
      let lose = 2, asks = 0;
      acct.server = { ...acct.server, rpc: async (name, args) => { if (name !== 'hr_load') return said(name, args); asks++; return lose-- > 0 ? LOST[0] : said(name, args); } };
      const [one, two] = await Promise.all([acct.open(0), acct.open(0).then((r) => Object.assign({ at: r.session && r.session.status }, r))]);
      if (!one.ok || !two.ok || one.session !== two.session || two.at !== 'ready') fails.push('B-9u a hero whose first read was lost twice did not open: ' + JSON.stringify([one.ok, two.ok, one.reason]));
      lose = 99;
      acct.close(0);
      asks = 0;
      const no = await acct.open(0);
      if (no.ok || no.reason !== 'error' || asks < 3 || asks > 8) fails.push('B-9u a server that never answers: the open ended ' + JSON.stringify(no) + ' after ' + asks + ' asks');
    }
  }

  { // B-9k A RELOAD WHILE THE HEROES STILL OPEN BRINGS THEM ALL BACK: the record names the ones on their way, and drops the one that never opened
    const kept = new Map(), device = { get: (k) => kept.get(k) ?? null, set: (k, v) => { kept.set(k, v); }, remove: (k) => { kept.delete(k); } };
    const acct = accountOf(M, { heroes: { 0: 'Tester', 1: 'Fennick' }, slots: [0, 1, 2], purse: 5, goldV: 1, ladder: {}, more: { device } });
    const said = () => { const d = acct.lastOpen(); return d ? d.slots.slice().sort().join() + ' on ' + d.viewed : 'nothing'; };
    await acct.roster();
    acct.comes([1, 0, 2]);
    await acct.open(1); acct.view(1);
    if (said() !== '0,1,2 on 1') fails.push('B-9k with one hero open and two on their way the device remembers ' + said());
    await acct.openOthers([1, 0, 2]);
    if (said() !== '0,1 on 1') fails.push('B-9k with both heroes open the device remembers ' + said());
  }

  { // B-9b back online
    const reads = [], waits = [];
    let now = 50000;
    const acct = accountOf(M, { heroes: { 0: 'Tester', 1: 'Fennick' }, slots: [0, 1], purse: 5, goldV: 1, ladder: {}, reads, more: { timers: { setTimer: (fn, ms) => { waits.push({ fn, ms }); return 1; }, clearTimer: () => {}, now: () => now } } });
    await acct.roster();
    await acct.open(0); await acct.open(1);
    const loads = () => reads.filter((x) => x === 'hr_load').length;
    const tick = () => new Promise((r) => setImmediate(r));
    const before = loads(), boots = () => reads.filter((x) => x === 'hr_boot').length, first = boots();
    acct.backOnline(); await tick(); await tick();
    if (boots() !== first + 1 || loads() !== before) fails.push('B-9b two open heroes re-read as ' + (boots() - first) + ' reads of both and ' + (loads() - before) + ' of one, want one read of both');
    for (let i = 0; i < 20; i++) { now += 50; acct.backOnline(); await tick(); }
    if (boots() > first + 1 || loads() > before + 4) fails.push('B-9b a network that flickers read ' + (loads() - before) + ' times');
    /* the page's one line */
    const seen = [];
    const c = M.CN.connection;
    const off = c.subscribe((s) => seen.push(s));
    const id = c.asked(); c.failed(id); c.hold(true); c.hold(false); c.online(); c.hold(true); c.hold(false);
    off();
    if (seen.join() !== 'lost,held,lost,ok,held,ok') fails.push('B-9b the page line went ' + seen.join());
    for (const k of ['lost', 'slow', 'held']) if (!M.CN.CONNECTION_WORDS[k]) fails.push('B-9b no words for ' + k);
  }

  { // B-7 Check again is the server's word: in, closed, or unanswered (a failed read is not a no)
    const said = async (ans) => {
      const a = accountOf(M, { heroes: { 0: 'Tester' }, slots: [0], purse: 0, goldV: 0, ladder: {} });
      a.server = { rpc: async () => ans };
      return a.admission();
    };
    const no = await said({ ok: false, status: 403, body: { code: 'hr_closed' }, closed: true });
    const yes = await said({ ok: true, status: 200, body: { ok: true }, closed: false });
    const failed = await said({ ok: false, status: 0, error: 'network', closed: false });
    if (no !== 'closed') fails.push('B-7 a no does not say why: ' + JSON.stringify(no));
    if (failed !== 'unanswered') fails.push('B-7 a failed check reads as ' + JSON.stringify(failed) + ' (a failed read is not a no)');
    if (yes !== 'in') fails.push('B-7 once admitted, Check again reads ' + JSON.stringify(yes));
  }

  { // N-2 the front page's link preview is the size a large card asks for, and its opening day names its time zone (audit 2026-12-18)
    const page = await readFile(join(ROOT, 'index.html'), 'utf8');
    const at = (/og:image" content="https:\/\/hearthrise\.net\/([^"]+)"/.exec(page) || [])[1];
    const jpg = await readFile(join(ROOT, at || 'index.html'));
    let size = '';
    for (let o = 2; o + 9 < jpg.length && jpg[o] === 0xff; o += 2 + jpg.readUInt16BE(o + 2)) if (jpg[o + 1] === 0xc0 || jpg[o + 1] === 0xc2) { size = jpg.readUInt16BE(o + 7) + 'x' + jpg.readUInt16BE(o + 5); break; }
    if (size !== '1200x630') fails.push('N-2 the link preview ' + at + ' is ' + (size || 'no picture') + ', want 1200x630');
    const time = { textContent: '', setAttribute() {} };
    const line = { hidden: true, getAttribute: () => '2999-12-19T18:00:00Z', querySelector: () => time };
    new Function('document', 'window', await readFile(join(ROOT, 'src/platform/front-day.js'), 'utf8'))({ querySelectorAll: () => [line] }, {});
    const zone = new Intl.DateTimeFormat(undefined, { hour: 'numeric', timeZoneName: 'short' }).formatToParts(new Date('2999-12-19T18:00:00Z')).find((x) => x.type === 'timeZoneName').value;
    if (line.hidden || !time.textContent.includes(zone)) fails.push('N-2 the opening day names no time zone: ' + JSON.stringify(time.textContent));
  }

  { // B-7d the beta's doors: a day before to a day past names itself (late doors never read "Invite only"), the rest of time is the plain notice, and the front page holds the same instant
    const { DOORS_OPEN_AT, doorsAt } = await import(pathToFileURL(join(base, 'src/data/beta-doors.js')).href);
    const at = Date.parse(DOORS_OPEN_AT), H = 3600e3;
    const got = [at - 24 * H - 1, at - 24 * H, at - 1, at, at + H, at + 24 * H - 1, at + 24 * H].map(doorsAt).join();
    if (got !== ',soon,soon,late,late,late,') fails.push('B-7d the doors read ' + JSON.stringify(got));
    if (!(await readFile(join(ROOT, 'index.html'), 'utf8')).includes('data-until="' + DOORS_OPEN_AT + '" hidden')) fails.push('B-7d the front page\'s day is not the doors\' instant, or its line is not hidden in the markup');
  }
  return fails;
}

/* The mutants of tests/client-boot.mjs planted in modules a page only hosts, moved here (lane/c-rules-in-node 2026-11-20); the four
   on the hero-slot offer left with the offer (FB-5, 2026-11-21), two on the line that replaced it took their place. */
const MUTANTS = [
  ['the doors stay "soon" past the hour (B-7d)', 'src/data/beta-doors.js', "return now < AT ? 'soon' : 'late';", "return 'soon';"],
  ['doors an hour late read "Invite only" again (B-7d)', 'src/data/beta-doors.js', 'now < AT + DAY_MS', 'now < AT + 3600000'],
  ['the doors open on another day than the front page says (B-7d)', 'src/data/beta-doors.js', "DOORS_OPEN_AT = '2026-12-19T18:00:00Z'", "DOORS_OPEN_AT = '2026-12-20T18:00:00Z'"],
  ['the line forgets the heroes still to make (B-11)', 'src/app/slot-offer.js', "  return empty ? t('slots.play_to_make', { count: empty }) : '';", "  return '';"],
  ['the line counts a made hero as one to make (B-11)', 'src/app/slot-offer.js', '.filter((r) => r && !r.exists).length', '.length'],
  /* one hero first (Tyler RD-Q6 a): no empty slot beside a hero the press fills, the first one alone before any */
  ['the empty slots stand beside the first hero again (B-9r)', 'src/app/slot-offer.js', '  if (!held.length) return all.slice(0, 1);', '  return all;'],
  ['an account with no hero sees no slot to make one in (B-9r)', 'src/app/slot-offer.js', '  if (!held.length) return all.slice(0, 1);', '  if (!held.length) return held;'],
  /* any company under four has a door (lane/recruit-any-count): the press for one to three heroes, empty slots where no press fills them */
  ['the empty slots stand beside the press (B-9a)', 'src/app/slot-offer.js', 'heroes.every((r) => r.recruits === null)', 'true'],
  ['a read with no word on the press opens empty slots (B-9a)', 'src/app/slot-offer.js', 'heroes.every((r) => r.recruits === null)', 'heroes.every((r) => !r.recruits)'],
  ['a company no press fills has no slot to make one in (B-9a)', 'src/app/slot-offer.js', '.slice(0, Math.max(0, party - held.length))', '.slice(0, 0)'],
  ['the line names the press only for one hero (B-9a)', 'src/app/slot-offer.js', "  if (offer && most > 1)", "  if (offer && held.length === 1 && most > 1)"],
  ['the roster row drops the server\'s word on the press (B-9a)', 'src/session/roster-read.js', "recruits: 'recruits' in body ? recruitsOf(read) : undefined }", 'recruits: undefined }'],
  /* an answer that did not come is not "no hero" (B-9u, QA pass 13) */
  ['a failed load reads as no hero (B-9u)', 'src/session/roster-read.js', 'heroOf(null), had, { unknown: true });', 'heroOf(null));'],
  ['a rate limited read reads as no hero (B-9u)', 'src/session/roster-read.js', "  return !!b && (b.ok === true || b.error === 'no_character' || b.error === 'needs_name');", '  return !!b;'],
  ['an unanswered slot shows as the empty one (B-9u)', 'src/app/slot-offer.js', '  if (all.some((r) => r.unknown)) return held;\n', ''],
  ['an unanswered slot forgets its hero (B-9u)', 'src/session/roster-read.js', 'heroOf(null), had, { unknown: true })', 'heroOf(null), { unknown: true })'],
  ['an unanswered roster is never asked again (B-9u)', 'src/session/account-session.js', '    if (this._rosterWaits || this._ending) return;', '    if (this) return;'],
  ['the card says nothing of a read the server did not answer (B-9u)', 'src/app/character-list.js', "    + (unsure ? line(t('slots.no_answer'), true) + WAIT_BAR : '')", ''],
  ['the heroes still to make are counted over an unanswered slot (B-9u)', 'src/app/character-list.js', 'const play = !unsure && shown', 'const play = shown'],
  ['the coach counts an unanswered slot as one to fill (B-9u)', 'src/shell/launcher-coach.js', 'rows && !rows.some((r) => r.unknown) ? rows.length : null', 'rows ? rows.length : null'],
  ['a reload while the heroes open forgets the ones on their way (B-9k)', 'src/session/account-session.js', '.concat(this._coming)', ''],
  ['a hero that never opened stays in the record (B-9k)', 'src/session/account-session.js', 'this.comes([]); this._keepOpen(); return', 'return'],
  ['one lost first read fails the open (B-9u)', 'src/session/account-session.js', 'for (let n = 0; n < FIRST_READ_TRIES && ', 'for (let n = 0; n < 0 && '],
  ['a second press opens the hero twice over (B-9u)', 'src/session/account-session.js', '    if (!this._opening.has(slot)) this._opening.set', '    this._opening.set'],
  ['the server reached again asks nothing at once (B-9u)', 'src/session/account-session.js', '    this._again.wake();\n    this._together.online(', '    this._together.online('],
  ['a screen from before the outage stands (B-9b)', 'src/session/account-session.js', '    this._together.online(Array.from(this._chars.values()));', ''],
  ['back online each hero reads itself (B-9b)', 'src/session/together.js', 'one = close ? [] :', 'one = true ? [] :'],
  ['a flickering network floods the reads (B-9b)', 'src/session/page-away.js', 'backHello(cs); else cs.resync();', 'backHello(cs); else cs.load();'],
  ['a press being checked says nothing (B-9b)', 'src/net/connection.js', "  const shown = () => (held > 0 ? 'held' : state());", '  const shown = () => state();'],
  ['an old failure outlives the network coming back (B-9b)', 'src/net/connection.js', '    online() { lostUntil = 0; check(); },', '    online() { check(); },'],
  /* a second tab hears the server move (B-22, audit 2026-11-29 R-22) */
  ['a tab tells its other tabs nothing (B-22)', 'src/session/account-session.js', '    this._bus.post({ slot: cs.slot, v, p: this._purse ? this._purse.v : null });', '    void v;'],
  ['a tab behind reads nothing on the news (B-22)', 'src/session/account-session.js', '    set(() => { const news = behind(); if (news) this._nudged(news.slot); },', '    set(() => {},'],
  ['a tab not behind reads anyway (B-22)', 'src/session/tab-bus.js', '    if (mine !== null && mine < msg.v) return { slot: msg.slot };', '    if (mine !== null) return { slot: msg.slot };'],
  /* the closed notice's Check again: a failed read is not a no (B-7) */
  ['a failed read reads as a no (B-7)', 'src/session/account-session.js', "return ans.closed ? 'closed' : ans.ok ? 'in' : 'unanswered';", "return ans.ok ? 'in' : 'closed';"],
  /* the away stamp outlives the page (B-17) */
  ['the keepalive never reaches the fetch (B-17)', 'src/session/server.js', '...(keep && body.length < KEEPALIVE_MAX_BYTES ? { keepalive: true } : {}),', ''],
  /* the legal pages (B-20) */
  ['the server link reads any path it is given (B-20)', 'src/session/server.js', 'if (!LEGAL_PATHS.includes(path)) return null;', ''],
  ['the reader shows the owner\'s notes to players (B-20)', 'src/render/legal-html.js', ".replace(/<!--[\\s\\S]*?-->/g, '')", ''],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/client-boot-pure.mjs', pure, mutants: MUTANTS,
  green: 'the boot\'s pure rules hold (B-20, B-17, B-11, B-9, B-7)' })
  .then((code) => process.exit(code));
