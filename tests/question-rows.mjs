#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/question-rows.mjs — A QUESTION AND AN ANSWER MOVE NO ROW (QA pass 13, player A, 3 times).
//
//   node tests/question-rows.mjs                          the rules
//   node tests/question-rows.mjs --mutate [--only=<name>] every planted defect must turn a NAMED rule red (stopping at the first; tests/_mutant-verdict.mjs)
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-58 | A question, its answer and a job's start move no row under the hand, and Enter clears Tamsin's board off the hunt
// ci-run: node tests/question-rows.mjs
// ci-run: node tools/mutant-gate.mjs node tests/question-rows.mjs --mutate
//
// mutant-anchors: src/styles/windows.css src/shell/windows/work-jobs.js src/shell/windows/hunts.js src/shell/windows/work.js src/shell/launcher-coach.js
//
// The real play.html on the alpha windows' harness (tests/_alpha-windows.mjs): the real buttons are pressed, the real boxes measured, at 1440x900 and 844x390.
//   QR-SELL   the Shop's sale pushed every row 91 to 147 px, so another stack's Sell stood under the cursor: asked on the first row and on one scrolled to, no
//             row moves, and the question stands whole in the window, under its tabs, with its Sell in reach
//   QR-ASK    the same for the stamina block's question (the Blessings under it) and the town work block's (the jobs under it) and stands in view, its answer whole and pressable
//   QR-START  a job's Start and its Stop moved the list 35 to 68 px (the running line, the why and the quotes came and went): no row moves
//             (QA pass 14 / lane inpage-timeouts: the bought hours over the jobs moved them 94 px at 844x390; with work left they are not over the jobs)
//   QR-ENTER  Tamsin's board, opened by its own key, is off the screen once Enter's hunt runs (the coach's first hunt: it lay over the hero)
// ════════════════════════════════════════════════════════════════════════
import { clone, pageRun, pushEnvelope, openWin, sent, wait, plain, mutate } from './_alpha-windows.mjs';
import { tradeJobsFixture, waitWin } from './_client-harness.mjs';

const block = (kind) => ({ kind, available: true, why: null, ms: 0, max_ms: 36000000, ceiling_ms: 50400000, block_ms: 7200000, price: 1400, n: 1, bought: 0, per_day: 4, level: 10 });
const town = (e) => {
  for (const k of ['hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.hunt = Object.assign({}, e.hunt, { ended: true, session: { id: e.hunt.session_id, hunt: e.hunt.hunt_id, end_reason: 'left', preset: 0, entered_at: '2026-10-25T00:00:00Z', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, bank_cap: 40, gold: 90000 });
  e.inventory = Object.assign({}, e.inventory, { shrimp: 30, bones: 5, rat_tail: 9, slime_gel: 4, small_fang: 3, wheat: 6, copper_ore: 8, normal_logs: 5 });
  e.work_day = { cap_ms: 36000000, today_ms: 7200000, left_ms: 28800000, premium: false };
  e.trade_jobs = tradeJobsFixture(e.now, { cooking: 3, smithing: 5 });
  /* a second row under the first, so a quote that went would move it */
  e.trade_jobs.recipes.push({ id: 'imbuement_fire_ward', name: 'Make Fire Ward', trade: 'artificing', kind: 'imbuement', band: 0, face: 'fire_ward', r_level: 1, inputs: { bones: 4 }, quote: { ok: false, error: 'band_locked' } });
  e.time_blocks = { hunt: block('hunt'), work: block('work') };
  e.blessings = { held: [], permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 320, price: 110, held: false }, { tier: 2, permille: 630, price: 165, held: false }] };
};
const SIZES = [['desk', { width: 1440, height: 900 }], ['phone', { width: 844, height: 390 }]];
const WIN = (id) => '[data-hs-win="' + id + '"] ';

async function checks(overrides, shots, opts = {}) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot }) => {
    /* every row's top and what moved between two reads, by its own words */
    const tops = (page, q) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && !e.closest('.hw-confirm')).map((e, i) => [i + ' ' + (e.querySelector('b') || e).textContent.slice(0, 24), Math.round(e.getBoundingClientRect().top)]), q);
    const moved = (a, b) => { const m = new Map(a); return b.filter(([k, y]) => m.has(k) && Math.abs(m.get(k) - y) > 1).map(([k, y]) => k + ' ' + (y - m.get(k)) + ' px'); };
    /* pressed where it stands: no scroll of the press's own */
    const tap = (page, q, n = 0) => page.evaluate(([sel, i]) => { const b = document.querySelectorAll(sel)[i]; if (!b || b.disabled) return false; b.click(); return true; }, [q, n]);
    const holds = async (page, rule, what, q, press) => {
      const a = await tops(page, q);
      if (!a.length) { fails.push(rule + ' CONTROL: ' + what + ' has no row'); return; }
      if (!(await press())) { fails.push(rule + ' CONTROL: ' + what + ' could not be pressed'); return; }
      await page.waitForTimeout(700);
      const m = moved(a, await tops(page, q));
      if (m.length) fails.push(rule + ' ' + what + ' moved ' + m.length + ' row(s): ' + m.slice(0, 3).join(', '));
    };
    /* ...and the question stands in view: its answer whole in the box that scrolls it (the job list on a phone, else the window's body) and the
       press its centre finds (press-ack.js askToView lifts a question drawn over the rows rather than scroll them; QA pass 16: a question under
       the fold read as a dead press) */
    const answered = async (page, rule, what, q) => {
      const r = await page.evaluate((sel) => { const y = document.querySelector(sel), win = y && y.closest('[data-hs-win]');
        if (!y || !win || !y.getClientRects().length) return 'is not drawn';
        let box = y.parentElement;
        while (box !== win && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
        const a = y.getBoundingClientRect(), b = box.getBoundingClientRect(), hit = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2);
        return a.top < b.top - 1 || a.bottom > b.bottom + 1 ? 'has its answer ' + Math.round(Math.max(b.top - a.top, a.bottom - b.bottom)) + ' px out of its box' : !hit || !hit.closest(sel) ? 'has its answer covered' : ''; }, q);
      if (r) fails.push(rule + ' ' + what + ' ' + r);
    };
    for (const [tag, viewport] of SIZES) {
      const { ctx, page, s, errors, up } = await open({ viewport, mutateEnv: town });
      if (!up) { fails.push('QR-SELL [' + tag + '] CONTROL: the page did not mount'); await ctx.close(); continue; }
      { // QR-SELL
        const W = WIN('shop'), list = W + '.hw-sell-list li', body = W + '.hs-win-body';
        await openWin(page, 'v', 'shop');
        await page.click(W + '.hw-tab[data-tab="sell"]');
        await page.waitForTimeout(400);
        for (const [what, at] of [['the sale of the first stack', 0], ['the sale of a stack scrolled to', 1]]) {
          /* scrolled in the box that scrolls the list (the window body on a desk, the Sell pane on a phone), so the sticky question is pinned */
          if (at) { await page.evaluate((q) => { let b = document.querySelector(q); while (b && !(b.scrollHeight > b.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(b).overflowY))) b = b.parentElement; if (b) b.scrollTop = Math.min(90, b.scrollHeight); }, list); await page.waitForTimeout(250); }
          await holds(page, 'QR-SELL', '[' + tag + '] ' + what, list, () => tap(page, list + ' [data-hs-act="sell"]:not([disabled])', at ? 3 : 0));
          const r = await page.evaluate(([q, scrolled]) => {
            const box = (x) => { const e = document.querySelector(q + x); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; };
            const c = box('[data-pane="sell"] .hw-confirm'), t = box('.hw-tabs'), b = box('.hs-win-body'), y = box('[data-hs-act="confirm-yes"]');
            if (!c || !y) return 'is not drawn';
            const hit = document.elementFromPoint(y.left + y.width / 2, y.top + y.height / 2);
            /* ...and, scrolled past, pinned flush to the top of what shows the list (the tabs on a desk, the Sell pane's top on a phone),
               never floated down over the rows (the phone's sticky top read 40 px and the question hung 40 px into the list) */
            let s = document.querySelector(q + '.hw-sell-list');
            while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
            const top = Math.max(t.bottom, s ? s.getBoundingClientRect().top : t.bottom), over = scrolled ? Math.round(c.top - top) : 0;
            return c.top < t.bottom - 3 ? 'stands ' + Math.round(t.bottom - c.top) + ' px under the tabs' : c.bottom > b.bottom + 1 ? 'ends under the window\'s foot' : !hit || !hit.closest('[data-hs-act="confirm-yes"]') ? 'has its Sell covered' : over > 3 ? 'hangs ' + over + ' px below the top of the list it is pinned to' : '';
          }, [W, at]);
          if (r) fails.push('QR-SELL [' + tag + '] the question of ' + what + ' ' + r);
          await shot(page, 'question-rows-sell-' + tag + at);
          await tap(page, W + '[data-hs-act="confirm-no"]');
          await page.waitForTimeout(250);
        }
      }
      { // QR-ASK
        const W = WIN('shop'), under = W + '.hw-services > *:not(.hw-confirm), ' + W + '.hw-bless li';
        await page.click(W + '.hw-tab[data-tab="services"]');
        await page.waitForTimeout(400);
        await holds(page, 'QR-ASK', '[' + tag + '] the stamina block\'s question', under, () => tap(page, W + '[data-hs-act="stam-ask"]'));
        await answered(page, 'QR-ASK', '[' + tag + '] the stamina block\'s question', W + '[data-hs-act="stam-yes"]');
        await openWin(page, 'g', 'skills-trade');
        await wait(page, (w) => document.querySelectorAll(w + '.hw-job').length > 0, WIN('skills-trade'));
        await page.waitForTimeout(500);
      }
      { // QR-START: the server takes the job, then ends it (the stub moves its own record, as hr_trade_job_start and _end do)
        const W = WIN('skills-trade');
        s.onCall = (name, b) => {
          const tj = s.env.trade_jobs;
          if (name === 'hr_trade_job_start') tj.job = { id: '11111111-1111-4111-8111-111111111111', recipe: b.p_recipe, name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', band: 0, count: b.p_count, fee: b.p_fee,
            started_at: s.env.now, ends_at: new Date(Date.parse(s.env.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false };
          if (name === 'hr_trade_job_end') { tj.last = { id: tj.job.id, recipe: tj.job.recipe, name: tj.job.name, face: tj.job.face, settled_at: s.env.now, result: { end: 'early', attempts: 2, plain: 2, fine: 0, master: 0, xp: 1440 } }; tj.job = null; }
        };
        const quote = () => page.evaluate((w) => { const q = [...document.querySelectorAll(w + '.hw-job-quote')].find((e) => e.textContent); return q ? getComputedStyle(q).visibility : null; }, W);
        if (await quote() !== 'visible') fails.push('QR-START [' + tag + '] CONTROL: no quote stands before a job: ' + await quote());
        /* with work left the bought hours are not over the jobs (work.js is-spent: they show once the day is spent, QR-ASK's spent day below). Set
           v0.3.9 (CI 48933289250): since the Work sheet's room rules (lane/phone-reads) a spent sheet hides the list, so a Start no longer moved the
           rows under bought hours shown on a day with work left; the rule is read where it stands, before the Start */
        const overWithWork = await page.evaluate((w) => { const b = document.querySelector(w + '.hw-work-blocks'), j = document.querySelector(w + '.hw-jobs-detail');
          return !!b && !!j && !b.hidden && b.getClientRects().length > 0 && b.getBoundingClientRect().bottom <= j.getBoundingClientRect().top + 1; }, W);
        if (overWithWork) fails.push('QR-START [' + tag + '] with work left the bought hours stand over the jobs (they show once the day is spent)');
        await holds(page, 'QR-START', '[' + tag + '] a job\'s Start', W + '.hw-job', () => tap(page, W + '[data-hs-act="work-go"]:not([disabled])'));
        if (sent(s, 'hr_trade_job_start').length !== 1) fails.push('QR-START [' + tag + '] CONTROL: Start sent ' + sent(s, 'hr_trade_job_start').length);
        await wait(page, (w) => document.querySelector(w + '.hw-jobs-now.is-on'), W, 3000);
        if (await quote() === 'visible') fails.push('QR-START [' + tag + '] a quote still reads while the job runs');
        await shot(page, 'question-rows-job-' + tag);
        await holds(page, 'QR-START', '[' + tag + '] a job\'s Stop', W + '.hw-job', () => tap(page, W + '[data-hs-act="tjob-stop"]'));
      }
      { // QR-ASK on a spent day: the bought hours stand over the jobs (work.js; with work left they are the list's foot) and their question pushes none of them
        const W = WIN('skills-trade');
        s.onCall = null;
        s.env.work_day = { cap_ms: 36000000, today_ms: 36000000, left_ms: 0, premium: false };
        await pushEnvelope(page, s);
        const over = await wait(page, (w) => { const b = document.querySelector(w + '.hw-work-blocks'), j = document.querySelector(w + '.hw-jobs-detail');
          /* the Jobs board (work-jobs.js): the bought hours over the picked job's card */
          return !!b && !!j && !b.hidden && b.getClientRects().length > 0 && b.getBoundingClientRect().bottom <= j.getBoundingClientRect().top + 1; }, W, 3000);
        if (!over) fails.push('QR-ASK [' + tag + '] CONTROL: on a spent day the bought hours do not stand over the jobs');
        else {
          await page.waitForTimeout(300);
          await holds(page, 'QR-ASK', '[' + tag + '] the town work block\'s question', W + '.hw-job', () => tap(page, W + '[data-hs-act="wblock-ask"]'));
          await answered(page, 'QR-ASK', '[' + tag + '] the town work block\'s question', W + '[data-hs-act="wblock-yes"]');
          await tap(page, W + '[data-hs-act="wblock-no"]');
          await page.waitForTimeout(300);
        }
      }
      if (tag === 'desk') { // QR-ENTER, with Keep several windows open (src/data/the-path.js STACK_WINDOWS): one window at a time, the default,
        // shuts the board when Hunts opens, so only here does Enter's own clearing keep it off the hunt (run 50818132047, after lane/one-window)
        const { ctx, page, s, up } = await open({ viewport, mutateEnv: town, residue: { stackWindows: { on: true, at: 1 } } });
        if (!up) fails.push('QR-ENTER CONTROL: the page did not mount with several windows open');
        else {
          s.onCall = null;
          const hunting = clone(s.env);
          await openWin(page, 'q', 'tally');
          await page.keyboard.press('h');
          await waitWin(page, 'hunts', 3000);
          await page.click(WIN('hunts') + '.hw-hunt[data-hunt="millrace_sewer"]');
          await page.waitForTimeout(400);
          if (!(await page.$(WIN('tally')))) fails.push('QR-ENTER CONTROL: Tamsin\'s board is not open');
          Object.assign(s.env, { hunt: Object.assign({}, hunting.hunt, { ended: false, hunt_id: 'millrace_sewer', session: { id: hunting.hunt.session_id, hunt: 'millrace_sewer', phase: 'hunt', entered_at: s.env.now } }),
            state: Object.assign({}, hunting.state, { active_kind: 'combat', active_id: 'millrace_sewer' }) });
          await tap(page, WIN('hunts') + '.hw-hunt-enter');
          await page.waitForTimeout(400);
          await pushEnvelope(page, s);
          const gone = await wait(page, () => !document.querySelector('[data-hs-win="hunts"]:not(.is-leaving)') && !document.querySelector('[data-hs-win="tally"]:not(.is-leaving)'), null, 4000);
          if (!gone) fails.push('QR-ENTER after Enter ' + JSON.stringify(await page.evaluate(() => ({ open: [...document.querySelectorAll('[data-hs-win]:not(.is-leaving)')].map((e) => e.getAttribute('data-hs-win')), msg: (document.querySelector('[data-hs-win="hunts"] .hh-intent-msg') || {}).textContent }))));
        }
        await ctx.close();
      }
      if (errors.length) fails.push('QR [' + tag + '] console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['QR-SELL a tip\'s ring takes the list back to its button while the player scrolls', 'src/shell/launcher-coach.js', 'if (land && !land.hand && scrollOf(target) !== land.at) land.ends = 0;', ''],
  ['QR-SELL the sale\'s question pushes the rows', 'src/styles/windows.css', ':is(.hw-sell-ask, .hw-services, .hw-work-blocks) > .hw-confirm:not(.hw-bless-confirm) { position: absolute;', '.hw-none-such { position: absolute;'],
  ['QR-SELL the sale\'s question stays at the list\'s top', 'src/styles/windows.css', '.hw-sell-ask { position: sticky; top: 32px;', '.hw-sell-ask { position: relative; top: 0;'],
  ['QR-SELL a phone\'s question lies under its tabs', 'src/styles/windows.css', '  .hw-sell-ask { top: 0; }\n', '  .hw-sell-ask { top: 40px; }\n'],
  ['QR-ASK the stamina question pushes the Blessings', 'src/styles/windows.css', ':is(.hw-sell-ask, .hw-services, .hw-work-blocks) >', ':is(.hw-sell-ask, .hw-work-blocks) >'],
  ['QR-ASK the work block\'s question pushes the jobs', 'src/styles/windows.css', ':is(.hw-sell-ask, .hw-services, .hw-work-blocks) >', ':is(.hw-sell-ask, .hw-services) >'],
  ['QR-ASK a question drawn over the rows opens cut at the fold', 'src/shell/press-ack.js', "    if (lift > 0) c.style.setProperty('translate', '0 ' + -Math.ceil(lift) + 'px');\n", ''],
  ['QR-ASK a question drawn over the rows scrolls them', 'src/shell/press-ack.js', "  if (c.ownerDocument.defaultView.getComputedStyle(c).position === 'absolute') {", '  if (false) {'],
  ['QR-START the quotes go as the job starts', 'src/shell/windows/work-jobs.js', "style(quote, 'visibility', v.job ? 'hidden' : '');", "style(quote, 'visibility', '');"],
  ['QR-START the running line has no room of its own', 'src/styles/windows.css', '.hw-jobs-now { display: flex; min-height: 52px; }', ''],
  /* the hold line ("Tess can't hunt while a job runs") stands before a job and during it, out of the rows' way (the card's line on a desktop,
     laid over the rows on a sheet: work.css); let into the flow once a job runs, it comes with the Start and goes with the Stop */
  ['QR-START the why comes and goes', 'src/shell/windows/work-jobs.js', "'is-hold', !!v.hold);", "'is-hold', !!v.hold && !v.job);"],
  ['QR-START the bought hours stand over the jobs', 'src/shell/windows/work.js', "cls(root.querySelector('.hw-jobs'), 'is-spent', !!day && leftMs <= 0);", "cls(root.querySelector('.hw-jobs'), 'is-spent', true);"],
  ['QR-ENTER Tamsin\'s board stays over the hunt', 'src/shell/windows/hunts.js', " ctx.wm.close('tally'); if (ctx.wm.clearWay) ctx.wm.clearWay(); });", ' });'],
];

const G = { guard: 'tests/question-rows.mjs', green: 'a question, its answer and a job\'s start move no row, and Enter clears Tamsin\'s board', pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
