#!/usr/bin/env node
// mutant-rule-functions: checks
// mutant-runner-functions: main
// ════════════════════════════════════════════════════════════════════════
// tests/alpha-windows-return.mjs — THE WAY HOME: THE HUNT SUMMARY, BACK IN TOWN AND THE SHOP'S SALE, IN A REAL CHROMIUM.
//
//   node tests/alpha-windows-return.mjs                the rules
//   node tests/alpha-windows-return.mjs --mutate       every planted defect must turn a rule RED
//   node tests/alpha-windows-return.mjs --mutate --only=<prefix>   just the mutants whose name starts so
//   node tests/alpha-windows-return.mjs --mutate --shard=K/N   the Kth of N shards, balanced by measured seconds (CI splits them)
//   node tests/alpha-windows-return.mjs --shard-plan   no browser: smoke.yml's shards cover every mutant once, each in budget
//   node tests/alpha-windows-return.mjs --shots <dir>  also write the visual-gate screenshots (1440x900 and 922x423)
//
// mutant-anchors: src/shell/windows/inventory/bury.js src/shell/press-ack.js src/shell/windows/inventory/grid.js src/shell/windows/shop.js src/shell/windows/hunts.js src/shell/launcher.js src/shell/launcher-coach.js src/styles/windows.css src/shell/shell.js src/shell/shell-hud.js src/shell/alerts.js src/shell/windows/hunt-summary.js src/data/shell-windows.js src/data/hunt-tutorial.js src/shell/windows/inventory/index.js src/styles/summary.css
// mutant-writes-tree: no — page mutants are served overrides (tests/_alpha-windows.mjs pageRun)
//
// One of the alpha windows' guards, split from tests/alpha-windows.mjs (2026-11-19, arch audit item 7): tests/_alpha-windows.mjs
// is the harness they share (play.html with supabase-js and the REST paths stubbed, the character's envelope
// tests/fixtures/alpha-envelope.json) and says which guard holds which window's rules.
//
// After a hunt: one gold press on the way home, the next buy and the first Risk pick, a seed's needs before its
// purchase, the clean return (the summary as the one notice, the card's next step, the sale in view, Services in the Shop),
// top loot in sight, the summary's answer line, and nothing lying on the press in hand.
//
//   AW-74 A SEED SAYS WHAT THE SERVER STILL NEEDS (coverage bot 2026-11-07; audit 2026-11-29 R-14: the Shop sold seeds no plot would take):
//         the server's `needs` on a row (1089-shop-seed-gate.sql) reads "Requires plot tier 2" and holds its Buy off with that why; a seed
//         the server sends no need for (the turnip, and a wheat on the same tier 1 land) names none and can be bought
//   AW-112 THE SHOP SELLS A RARE (fast-forward round 3: the Sell tab listed only stacks): the account's free pieces lead the Sell tab under
//         "Rares", in the server's order, each at the `pieces` section's `sell` (a worn or listed one never shows); a press asks, naming the piece
//         and its Traits, and sends nothing; the yes sends ONE hr_piece_sell at that price and the piece leaves with the answer's envelope; one
//         the store buys none of, or every one once the day's sales are spent, is off and says why
//   AW-111 THE SHOP NAMES THE GOAL (12-targets 26.5 SG-1): with a purse that holds the server's next hunting block, the Buy tab opens with
//         "For your gold" above the gear, the next buy and "Hunting block (53,616 gp)" each a Show link (the block's opens Services), and the
//         Buy lists still hold only the Shop's offers
//   AW-31 THE CLEAN RETURN (designer walk 2026-10-25 #5, #6; Tyler 2026-10-25 Services in the Shop): a hero leaving the
//         Cellar gets the summary as the one notice (no analyzer, party panel, hunt bar or "has ended" toast); its main press is
//         the tutorial card's next step ("Next: Sell what only pays coin", Hunt again second), which opens the Shop with
//         the card inside it while the hunt bar leaves with the summary; the ring walks the Sell tab -> Sell all loot ->
//         the confirmation's Sell, and the confirmation is in view inside the window (it sat under a long list); no
//         Services icon, and R opens the Shop on its Services tab (stamina and Blessings), closed or open
//   AW-66 THE SUMMARY'S ANSWER IS THE PRESS'S (party panel 2026-11-03): at 1366x620, on a card tall enough to scroll, the line lies on no press (it
//         stood on the gold "Next:" plate, whose foot read as a half-filled progress bar), "Setting out." goes once the hunt it set out on is over,
//         and every press is in reach as the window opens (door panel 2026-11-04: a hunt out of stamina opened with none in sight)
//   AW-67 NOTHING LIES ON THE PRESS IN HAND (newcomer panel 2026-11-03, 1366x768, the coach's line up): a stack in hand drops the last press's
//         result; its first press, and the bag line's Stop while the hero trains, take a real press at their middle, over the answer line and
//         inside the column (a fuel run's Burn all and Stop until the fuel runs left with the old Inner Flame skill, 2026-12-05); the
//         player's own scroll is not fought; the Shop's tabs stay whole at the top of a scrolled body; the All characters card's
//         figure says what it is (optimizer panel: "Bag 19,369 gp" beside "Your gold 51.7k")
//   AW-71 THE SAME CARD KEEPS ITS BOX AND ITS WORDS FOLLOW THE SERVER (door panel 2026-11-04): "You have 19 left" stood over a bar reading 6 for a whole hunt
//   AW-114 the task a tip names is brought into view in its window, also while the window fills, and never against the player's own scroll (Tyler 2026-12-26)
//   AW-72 A RING STANDS CLEAR OF THE ANSWER LINE (door panel 2026-11-04, a phone's Services): the next Bless lay behind "Blessing I is yours."
//   AW-106 A CARD THAT REPORTS OPENS AT ITS TOP (QA pass 11 B: "Next: Equip upgrades" opened the end card 258 px down, its ground, Level, XP, gold and
//         why off the top): the coach's ring lands on a row under the fold and the card stays where it opened
//   AW-107 A PRESS AND THE QUESTION IT ASKS, BOTH IN VIEW (QA pass 11 B: in a short away card the armed box lay on Enter Anyway): Carry on and a hero's
//         Hunt again, each pressed as it peeks over the foot: the words stand whole under the press, over the foot, and the press takes a press;
//         scrolled back up, the words go with the card and never lie over the press
//   AW-109 THE AWAY CARD'S SPANS (QA pass 11, qa-mid-1211): one span in its head for the whole party, the one every hero has (stamps one
//         pace apart are one: the 2026-12-11 render put "Away 12 h 16 min" on three lines under a head of 12 h 13 min), else the shortest (the
//         player's own), and a hero line longer by more than a stamp's pace says its own. A DAY OF TOWN WORK (qa-mid-1211: the viewed hero's
//         job sentence stood as the head, in caps, the other three under Details): the head is the span in the UI face, no what-ended line,
//         each job a row of the jobs table, no job's words in Details
//   AW-108 THE PLATES CLEAR THE BAR'S OWN PANEL (QA pass 11 B: an alert over the stamina panel's head, "5 online" over its Buy, the summary open beside):
//         nothing lies on the open panel; shut, the alert and the line stand where they stood
//   AW-105 THE NEXT GROUND LEADS AFTER A GROUND OUTGROWN (audit 2026-11-19 L2): the Cellar's Level 5 end's ONE gold press is the summary
//         foot's "Go to The Sewer", in view as the window opens at 1440x900, 1280x720 and 667x375, Hunt again gone
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, tradeJobsFixture, waitWin } from './_client-harness.mjs';
import { CROPS } from '../src/data/gathering.js';
import { barWindows } from './_bar.mjs';
import { LEVEL_5_XP, wait, pushEnvelope, openWin, sent, pageRun, plain, mutate, shardPlan } from './_alpha-windows.mjs';

/* The page rules, in the monolith's order (a mutant is caught by the first rule that goes red: tests/_alpha-windows.mjs pageRun). */
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    /* mutant-rules-start */
    if (runs('AW-78', 'AW-31', 'AW-98', 'AW-105', 'AW-105b', 'AW-105c')) { // AW-78 ONE GOLD PRESS ON THE WAY HOME (UX flow audit 2026-11-11, flow C; Tyler: after 4 h the summary's gold button was still the first tutorial card)
      /* The AW-31 hero (Level 5, no gear in the bag, the bar's lessons read) comes home from the Cellar with the fixture's loot plan: Rat Tail and
         Slime Gel marked Sell, Sticky Core marked Sell but locked. The card waiting is "Sell what only pays coin". */
      const home5 = (e) => {
        e.state = Object.assign({}, e.state, { level_xp: LEVEL_5_XP });
        for (const id of ['bronze_sword', 'steel_sword', 'iron_helm', 'iron_platebody', 'shortbow']) delete e.inventory[id];
        e.hunt_settings = Object.assign({}, e.hunt_settings, { slots: [], bar: [] });
      };
      const { ctx, page, s, errors, up } = await open({ mutateEnv: home5, residue: { coach: { read: ['bar_intro'] } } });
      if (!up) fails.push('AW-78 the page did not mount');
      else {
        /* the ended session as hr_hunt_view sends it, with the action set it ran on (`preset`): with none the card reads Hunt again off ("Hunt
           settings not saved"), and a greyed press is never the gold one (QA pass 15 B, hunt-summary.js), so the sale's gold Hunt Again needs it */
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: true, session: { end_reason: 'left', preset: 0, ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        s.env.state = Object.assign({}, s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(page, s);
        await waitWin(page, 'hunt-summary', 3000);
        /* the ring is drawn on the card's own tick, which a busy machine runs late */
        await page.waitForFunction(() => document.querySelector('[data-coach-ring]'), null, { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(300);
        const look = () => page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]');
          const shown = (b) => !b.hidden && b.getClientRects().length > 0;
          const q = (sel) => w.querySelector(sel);
          const row = q('.hsum-step[data-step="sell"]');
          return {
            gold: Array.from(w.querySelectorAll('button.is-primary')).filter(shown).map((b) => b.getAttribute('data-hs-act') + ':' + (b.getAttribute('data-step') || '')),
            steps: Array.from(w.querySelectorAll('.hsum-step')).map((li) => li.getAttribute('data-step') + (li.classList.contains('is-done') ? ':done' : '')),
            title: row ? row.querySelector('b').textContent : null, words: row ? row.querySelector('small').textContent : null,
            done: row ? (row.querySelector('.hsum-done').hidden ? '' : row.querySelector('.hsum-done').textContent) : null,
            next: q('[data-hs-act="coach-next"]') && shown(q('[data-hs-act="coach-next"]')) ? q('[data-hs-act="coach-next"]').textContent : null,
            ring: Array.from(document.querySelectorAll('[data-coach-ring]')).map((e) => (e.getAttribute('data-hs-act') || '') + ':' + (e.getAttribute('data-step') || '')),
          };
        });
        const before = await look();
        /* the Sell step is the one gold press: its count and value are the server's (31 Rat Tail at 6, 12 Slime Gel at 5), the locked Sticky Core left out;
           the coach's next step is a press, not the gold one, and the card rings the row it is about */
        /* (the rows after it are Deposit Materials, Tyler 2026-12-23: what is left in the bag for the crafts; the Next ground line, a Level 5 back from the Cellar: the Hunts list recommends the Sewer, tests/hunt-summary.mjs T6; and the Next buy
           line, this hero's bare helmet slot and where its weight's helmet comes from, AW-98's row; neither is ever gold) */
        if (JSON.stringify(before.gold) !== '["town:sell"]' || JSON.stringify(before.steps) !== '["sell","materials","ground","buy"]') fails.push('AW-78 the gold presses on the summary are ' + JSON.stringify(before));
        if (before.title !== 'Sell Junk for 246 gp' || before.words !== 'Marked Sell: Rat Tail and Slime Gel') fails.push('AW-78 the Sell row reads ' + JSON.stringify([before.title, before.words]));
        if (before.next !== 'Next: Sell Junk') fails.push('AW-78 the card\'s next step is not a press on the summary: ' + JSON.stringify(before.next));
        if (JSON.stringify(before.ring) !== '["town:sell"]') fails.push('AW-78 the return card rings ' + JSON.stringify(before.ring) + ', want the summary\'s Sell row');
        if (shots) await shot(page, 'alpha-1440x900-back-in-town');
        /* the press: ONE vendor_sell_many naming the plan's stacks whole; the server's answer (the stacks gone) turns the row to Done, and Hunt again is gold */
        s.onEdge = (body) => { if (body.verb === 'vendor_sell_many') { delete s.env.inventory.rat_tail; delete s.env.inventory.slime_gel; } };
        await page.click('[data-hs-win="hunt-summary"] [data-hs-act="town"][data-step="sell"]');
        await wait(page, () => { const w = document.querySelector('[data-hs-win="hunt-summary"]'); return w && w.querySelector('.hsum-step[data-step="sell"].is-done'); }, null, 4000);
        await page.waitForTimeout(200);
        const sales = sent(s, 'hr-accrue', 'vendor_sell_many');
        if (sales.length !== 1 || JSON.stringify(sales[0].body.lines) !== '[{"item":"rat_tail","qty":31},{"item":"slime_gel","qty":12}]') fails.push('AW-78 the Sell step sent ' + JSON.stringify(sales.map((c) => c.body.lines)));
        const after = await look();
        if (JSON.stringify(after.steps) !== '["sell:done","materials","ground","buy"]' || after.done !== 'Done' || after.title !== 'Sell Junk for 246 gp') fails.push('AW-78 after the sale the row reads ' + JSON.stringify(after));
        if (JSON.stringify(after.gold) !== '["again:"]') fails.push('AW-78 after the sale the gold presses are ' + JSON.stringify(after.gold) + ', want Hunt again alone');
        if (shots) await shot(page, 'alpha-1440x900-back-in-town-done');
        if (errors.length) fails.push('AW-78 console errors: ' + errors.join(' | ').slice(0, 300));
      }
      await ctx.close();
      /* WHAT TO DO NEXT IS IN VIEW ON A SHORT SCREEN (2026-12-18: at 1366x657 Back in town opened under the fold, below Top loot) */
      const low = await open({ viewport: { width: 1366, height: 657 }, mutateEnv: home5, residue: { coach: { read: ['bar_intro'] } } });
      if (!low.up) fails.push('AW-78 the 1366x657 page did not mount');
      else {
        low.s.env.hunt = Object.assign({}, low.s.env.hunt, { ended: true, session: { end_reason: 'left', preset: 0, ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        low.s.env.state = Object.assign({}, low.s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(low.page, low.s);
        await waitWin(low.page, 'hunt-summary', 3000);
        await low.page.waitForTimeout(300);
        const at = await low.page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]'), body = w.querySelector('[data-hs-body]').getBoundingClientRect(), foot = w.querySelector('.hsum-foot').getBoundingClientRect();
          const step = w.querySelector('.hsum-step').getBoundingClientRect(), loot = w.querySelector('.hsum-h-loot').getBoundingClientRect();
          return { inView: step.height > 0 && step.top >= body.top && step.bottom <= Math.min(foot.top, body.bottom) + 2, overLoot: !loot.height || step.bottom <= loot.top, step: [step.top, step.bottom].map(Math.round), end: Math.round(Math.min(foot.top, body.bottom)) };
        });
        if (!at.inView || !at.overLoot) fails.push('AW-78 at 1366x657 the first step home is out of sight: ' + JSON.stringify(at));
        await shot(low.page, 'summary-back-in-town-1366x657');
      }
      await low.ctx.close();
      /* on a phone the same list, stacked: the first open step's gold press stands under the reason, before the numbers, in view as the sheet opens */
      const phone = await open({ viewport: { width: 922, height: 423 }, mutateEnv: home5, residue: { coach: { read: ['bar_intro'] } } });
      if (!phone.up) fails.push('AW-78 the phone page did not mount');
      else {
        phone.s.env.hunt = Object.assign({}, phone.s.env.hunt, { ended: true, session: { end_reason: 'left', preset: 0, ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        phone.s.env.state = Object.assign({}, phone.s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(phone.page, phone.s);
        await waitWin(phone.page, 'hunt-summary', 3000);
        await phone.page.waitForTimeout(300);
        const sheet = await phone.page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]');
          const box = w.querySelector('[data-hs-body]').getBoundingClientRect();
          const gold = Array.from(w.querySelectorAll('button.is-primary')).filter((b) => !b.hidden && b.getClientRects().length);
          const r = gold.length === 1 ? gold[0].getBoundingClientRect() : null;
          const stats = w.querySelector('.hsum-stats').getBoundingClientRect(), reason = w.querySelector('.hsum-reason').getBoundingClientRect();
          return { gold: gold.map((b) => b.getAttribute('data-hs-act') + ':' + (b.getAttribute('data-step') || '')), inView: !!r && r.top >= box.top && r.bottom <= Math.min(box.bottom, window.innerHeight),
            order: !!r && r.top >= reason.bottom && r.bottom <= stats.top };
        });
        if (JSON.stringify(sheet.gold) !== '["town:sell"]' || !sheet.inView || !sheet.order) fails.push('AW-78 on a phone the Sell step reads ' + JSON.stringify(sheet) + ', want its gold press alone, in view, under the reason and before the numbers');
        if (shots) await shot(phone.page, 'alpha-922x423-back-in-town');
      }
      await phone.ctx.close();

      /* AW-105 THE NEXT GROUND LEADS AFTER A GROUND OUTGROWN (audit 2026-11-19 L2, played at 1440x900: the Cellar's Level 5 end opened on a greyed
         Hunt Again and "Hunt Again off: Ground outgrown", and the Next ground row lay under the sticky foot, below the window's edge). The same
         Level 5 hero, its Cellar hunt ended `outgrown`: the window's ONE gold press is the foot's "Go to The Sewer", inside the window as it
         opens at 1440x900, 1280x720, 667x375 and 750x342 (a phone's sticky foot that one press alone), Hunt Again gone; the press opens Hunts on that ground (the Next ground row's own link) */
      for (const [vp, tag] of [[{ width: 1440, height: 900 }, '1440x900'], [{ width: 1280, height: 720 }, '1280x720'], [{ width: 667, height: 375 }, '667x375'], [{ width: 750, height: 342 }, '750x342']]) {
        const o = await open({ viewport: vp, mutateEnv: home5, residue: { coach: { read: ['bar_intro'] } } });
        if (!o.up) { fails.push('AW-105 the page did not mount at ' + tag); await o.ctx.close(); continue; }
        o.s.env.hunt = Object.assign({}, o.s.env.hunt, { ended: true, session: { end_reason: 'outgrown', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        o.s.env.state = Object.assign({}, o.s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(o.page, o.s);
        await waitWin(o.page, 'hunt-summary', 3000);
        await o.page.waitForTimeout(300);
        const lead = await o.page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]');
          const box = w.querySelector('[data-hs-body]').getBoundingClientRect();
          const shown = (b) => !b.hidden && b.getClientRects().length > 0;
          const gold = Array.from(w.querySelectorAll('button.is-primary')).filter(shown);
          const r = gold.length === 1 ? gold[0].getBoundingClientRect() : null;
          const again = w.querySelector('[data-hs-act="again"]');
          return { gold: gold.map((b) => b.getAttribute('data-hs-act') + ':' + b.textContent + ':' + b.getAttribute('data-hs-goto')),
            inView: !!r && r.top >= box.top && r.bottom <= Math.min(box.bottom, window.innerHeight) && r.right <= window.innerWidth,
            again: shown(again), msg: w.querySelector('.hh-intent-msg').textContent,
            /* ...and on a short screen the sticky foot is that one press, never a stack over the result (blind newcomer audit v0.3.10: 166 of 248 px at 750x342) */
            foot: Math.round(w.querySelector('.hsum-foot').getBoundingClientRect().height) };
        });
        if (JSON.stringify(lead.gold) !== '["next-ground:Go to The Sewer:hunts|millrace_sewer|"]' || !lead.inView || lead.again || /You outgrew this ground|settings weren't saved|A hunt is already running|picks the hunt|hunting somewhere else/.test(lead.msg)
          || (vp.height < 540 && lead.foot > 64))
          fails.push('AW-105 at ' + tag + ' the outgrown card leads with ' + JSON.stringify(lead) + ', want Go to The Sewer alone, in view, no Hunt Again, a phone\'s foot one press high');
        if (shots) await shot(o.page, 'alpha-' + tag + '-outgrown-next-ground');
        if (tag === '1440x900') {
          await o.page.click('[data-hs-win="hunt-summary"] [data-hs-act="next-ground"]');
          await waitWin(o.page, 'hunts', 3000);
          await o.page.waitForTimeout(200);
          const on = await o.page.evaluate(() => { const w = document.querySelector('[data-hs-win="hunts"]'); return w ? w.textContent.includes('The Sewer') : false; });
          if (!on) fails.push('AW-105 Go to did not open Hunts on The Sewer');
        }
        if (o.errors.length) fails.push('AW-105 console errors at ' + tag + ': ' + o.errors.join(' | ').slice(0, 300));
        await o.ctx.close();
      }
      /* AW-105c TWO FRIENDS OFF THE CELLAR SEE THE NEXT GROUND TOGETHER (friends playthrough 2026-12-22 F3: the leader's card said Go to The Sewer,
         the friend's a Hunt Again for the ground both had outgrown). The leader's one gold press is that ground; the friend's card keeps the Next
         ground row, has no Hunt Again, and names the leader who picks it; neither is told to recruit a party. */
      for (const [self, want] of [[0, { gold: ['next-ground'], msg: '' }], [1, { gold: null, msg: 'Bramwell leads the party and picks the hunt.' }]]) {
        const o = await open({ viewport: { width: 1280, height: 720 }, mutateEnv: home5, residue: { coach: { read: ['bar_intro'] } } });
        if (!o.up) { fails.push('AW-105c the page did not mount'); await o.ctx.close(); continue; }
        const seat = (n, name) => ({ seat: n, unit: null, hunting: false, name, level: 5, weapon: 'club', hp: 100, hp_max: 100, away: false, seat_ms: null });
        o.s.env.party = { id: '00000000-0000-4000-a000-0000000000aa', hunt: null, max: 4, leader_seat: 0, self_seat: self, members: [seat(0, 'Bramwell'), seat(1, 'Brannoc')] };
        o.s.env.hunt = Object.assign({}, o.s.env.hunt, { hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'outgrown', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        o.s.env.state = Object.assign({}, o.s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(o.page, o.s);
        await wait(o.page, () => document.querySelector('[data-hs-win="hunt-summary"] [data-step="ground"]'), null, 4000);
        await o.page.waitForTimeout(300);
        const got = await o.page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]');
          if (!w) return null;
          const shown = (b) => !b.hidden && b.getClientRects().length > 0;
          const row = w.querySelector('[data-step="ground"]');
          return { gold: Array.from(w.querySelectorAll('.hsum-actions button.is-primary')).filter(shown).map((b) => b.getAttribute('data-hs-act')), again: shown(w.querySelector('[data-hs-act="again"]')),
            row: row ? row.textContent : '', msg: w.querySelector('.hh-intent-msg').textContent, recruit: /Recruit your party/.test(w.textContent) };
        });
        if (!got || got.again || got.recruit || !/^Next Hunting Ground\s*The Sewer · /.test(got.row) || got.msg !== want.msg || (want.gold ? got.gold.join() !== want.gold.join() : got.gold.length))
          fails.push('AW-105c the ' + (self ? 'friend\'s' : 'leader\'s') + ' card after a shared Cellar reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want));
        await o.ctx.close();
      }
      /* AW-105b RECRUIT YOUR PARTY LEADS THE SAME WAY (art review 2026-11-21 #2, FB-5; Tyler RD-Q6 a): the Cellar outgrown on an account of ONE hero
         whose server section says the recruit press is ready. The window's one gold press is the foot's "Recruit your party", in view at 1280x720,
         a link to All characters (where the press is); no Hunt Again, no "Hunt Again off"; the party row's own press is not gold */
      {
        const o = await open({ viewport: { width: 1280, height: 720 }, mutateEnv: home5, oneHero: true, residue: { coach: { read: ['bar_intro'] } } });
        if (!o.up) fails.push('AW-105b the page did not mount');
        else {
          o.s.env.hunt = Object.assign({}, o.s.env.hunt, { hunt_id: 'mill_cellar', ended: true, session: { end_reason: 'outgrown', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
          o.s.env.state = Object.assign({}, o.s.env.state, { active_kind: 'idle', active_id: null });
          o.s.env.recruits = { ready: true, at: 5, level: 5, first: 0, slots: [1, 2, 3], sets: ['tank', 'healer', 'ranger'] };
          await pushEnvelope(o.page, o.s);
          await wait(o.page, () => document.querySelector('[data-hs-win="hunt-summary"] [data-step="party"]'), null, 4000);
          await o.page.waitForTimeout(300);
          const lead = await o.page.evaluate(() => {
            const w = document.querySelector('[data-hs-win="hunt-summary"]');
            if (!w) return null;
            const box = w.querySelector('[data-hs-body]').getBoundingClientRect();
            const shown = (b) => !b.hidden && b.getClientRects().length > 0;
            const gold = Array.from(w.querySelectorAll('button.is-primary')).filter(shown);
            const r = gold.length === 1 ? gold[0].getBoundingClientRect() : null;
            return { gold: gold.map((b) => b.getAttribute('data-hs-act') + ':' + b.textContent + ':' + b.getAttribute('data-hs-goto')),
              inView: !!r && r.top >= box.top && r.bottom <= Math.min(box.bottom, window.innerHeight) && r.right <= window.innerWidth,
              again: shown(w.querySelector('[data-hs-act="again"]')), msg: w.querySelector('.hh-intent-msg').textContent, row: !!w.querySelector('[data-step="party"]'),
              /* ...and no "Next: Sell junk" beside it (blind newcomer audit v0.3.10: the coach's Next line argued with the gold press) */
              next: shown(w.querySelector('[data-hs-act="coach-next"]')) ? w.querySelector('[data-hs-act="coach-next"]').textContent : null };
          });
          if (!lead || !lead.row || JSON.stringify(lead.gold) !== '["next-ground:Recruit Party:characters||"]' || !lead.inView || lead.again || /You outgrew this ground|settings weren't saved|A hunt is already running|picks the hunt|hunting somewhere else/.test(lead.msg) || lead.next !== null)
            fails.push('AW-105b the outgrown card of a one-hero account leads with ' + JSON.stringify(lead) + ', want Recruit Party alone, in view, no Hunt Again, no Next line');
        }
        await o.ctx.close();
      }
    }

    if (runs('AW-98', 'AW-78')) { // AW-98 THE NEXT BUY (lane/a-next-steps; audit 2026-11-15 F12/F20: gold piled up and Back in town said nothing once the bag was sorted)
      /* The AW-78 hero with its loot sold and nothing to deposit or bless, the Shop offering a Leather Belt for an empty belt slot: the card names that ONE buy,
         last, its press a Show that is never gold, and the Show opens the Shop's Buy tab. On a phone the row stays inside the sheet. The hero wears Leather
         Boots, so its weight is medium: a heavy Bronze Belt is never its buy (the full-game audit's A11; tests/hunt-summary.mjs T5 holds that rule). */
      const sorted = (e) => {
        e.state = Object.assign({}, e.state, { level_xp: LEVEL_5_XP });
        for (const id of ['bronze_sword', 'steel_sword', 'iron_helm', 'iron_platebody', 'shortbow', 'rat_tail', 'slime_gel', 'bronze_belt', 'leather_belt']) delete e.inventory[id];
        e.hunt_settings = Object.assign({}, e.hunt_settings, { slots: [], bar: [] });
        e.shop = Object.assign({}, e.shop, { offers: e.shop.offers.concat([{ offer: 'gear.leather_belt', item: 'leather_belt', kind: 'gear', price: 110 }]) });
      };
      for (const [vp, tag] of [[{ width: 1440, height: 900 }, '1440x900'], [{ width: 922, height: 423 }, '922x423']]) {
        const { ctx, page, s, errors, up } = await open({ viewport: vp, mutateEnv: sorted, residue: { coach: { read: ['bar_intro'] } } });
        if (!up) { fails.push('AW-98 the page did not mount at ' + tag); await ctx.close(); continue; }
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: true, session: { end_reason: 'left', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        s.env.state = Object.assign({}, s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(page, s);
        await waitWin(page, 'hunt-summary', 3000);
        await page.waitForTimeout(300);
        const row = await page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]');
          const li = w.querySelector('.hsum-step[data-step="buy"]');
          const b = li && li.querySelector('button');
          const body = w.querySelector('[data-hs-body]').getBoundingClientRect(), r = li ? li.getBoundingClientRect() : null;
          return { steps: Array.from(w.querySelectorAll('.hsum-step')).map((x) => x.getAttribute('data-step')), title: li ? li.querySelector('b').textContent : null,
            words: li ? li.querySelector('small').textContent : null, verb: b ? b.textContent : null, gold: b ? b.classList.contains('is-primary') : null,
            go: b ? b.getAttribute('data-hs-goto') : null, inside: !!r && r.left >= body.left - 1 && r.right <= body.right + 1 };
        });
        if (JSON.stringify(row.steps.slice(-1)) !== '["buy"]' || row.title !== 'Next Purchase: Leather Belt (110 gp)' || row.words !== '+1 Medium Armor, +0.2% Critical Chance, empty belt slot'
          || row.verb !== 'Show' || row.gold !== false || row.go !== 'shop|buy|leather_belt' || !row.inside) fails.push('AW-98 at ' + tag + ' the next buy reads ' + JSON.stringify(row));
        if (shots) await shot(page, 'alpha-' + tag + '-back-in-town-buy');
        if (tag === '1440x900') {
          await page.click('[data-hs-win="hunt-summary"] .hsum-step[data-step="buy"] button');
          await waitWin(page, 'shop', 3000);
          await page.waitForTimeout(200);
          const shop = await page.evaluate(() => { const tb = document.querySelector('[data-hs-win="shop"] .hw-tab[aria-selected="true"]'); return tb ? tb.getAttribute('data-tab') : null; });
          if (shop !== 'buy') fails.push('AW-98 Show opened ' + JSON.stringify(shop) + ', want the Shop on its Buy tab');
          if (shots) await shot(page, 'alpha-1440x900-back-in-town-buy-shop');
        }
        if (errors.length) fails.push('AW-98 console errors at ' + tag + ': ' + errors.join(' | ').slice(0, 300));
        await ctx.close();
      }
    }

    if (runs('AW-99')) { // AW-99 THE FIRST DEPTH LIMIT (re-aimed from the first Dangerous run, which left with the tiers: lane/retire-tier-chain 2026-11-26,
      /* 12-targets 8.4 item 4; hunt-tutorial.js risk_pick). A Level 10 hero home from the Sewer with no Risk picked, every other card read, meets the
         one card in town; Hunts opens on the first ground of the scale at its Level (the Thicket, band 8 to 14: at 10 the Sewer is outgrown), the
         card's and never the advice's (beta audit 2026-12-18), its ring on that page's Enter; another ground pressed, the ring moves to the Thicket's
         line. (Level 10: the advice is a ground of its own there.) */
      const TUT = (await import(pathToFileURL(join(ROOT, 'src/data/hunt-tutorial.js')).href)).HUNT_TUTORIAL;
      const L8 = (await import(pathToFileURL(join(ROOT, 'src/core/xp.js')).href)).charXpForLevel(10);
      const dressed = (e) => {
        e.state = Object.assign({}, e.state, { level_xp: L8, active_kind: 'idle', active_id: null });
        e.equipment = Object.assign({}, e.equipment, { helmet: 'bronze_helm', body: 'bronze_platebody' });
        e.hunt = Object.assign({}, e.hunt, { hunt_id: 'millrace_sewer', ended: true, session: { end_reason: 'left', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        /* the server's Risk section: no stance picked yet (the card's done is the server's pick, risk_set) */
        e.danger = { risk: null, held: {}, playing: null };
        /* one hero on the account: a second past the first hour would already know (the card is `knowledge`, and the stub answers every slot with this hero) */
        e.hero_slots = [0];
      };
      const { ctx, page, errors, up } = await open({ mutateEnv: dressed, residue: { coach: { read: TUT.map((r) => r.id).filter((id) => id !== 'risk_pick') } } });
      if (!up) fails.push('AW-99 the page did not mount');
      else {
        for (let i = 0; i < 4 && await page.evaluate(() => document.querySelectorAll('[data-hs-win]:not(.is-leaving):not([data-hs-win="chat"])').length > 0); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
        await page.waitForTimeout(300);
        const card = await page.evaluate(() => { const p = document.querySelector('.hs-pointer[data-tutorial]'); return p ? { id: p.getAttribute('data-tutorial'), text: (p.querySelector('.hs-coach-text') || {}).textContent || null } : null; });
        if (!card || card.id !== 'risk_pick' || !/Depth Limit/.test(card.text)) fails.push('AW-99 in town the coach shows ' + JSON.stringify(card));
        if (shots) await shot(page, 'alpha-1440x900-first-risk');
        if (!(await openWin(page, 'h', 'hunts'))) fails.push('AW-99 Hunts did not open');
        else {
          await page.waitForTimeout(400);
          /* the ring and the page it stands on: the ringed Steady press, and the ground the open page is */
          const ringed = () => page.evaluate(() => {
            const go = document.querySelector('[data-hs-win="hunts"] .hw-hunt-detail .hw-hunt-enter');
            return { page: go ? go.getAttribute('data-hunt') : null,
              on: Array.from(document.querySelectorAll('[data-hs-win="hunts"] [data-coach-ring]')).map((e) => (e.classList.contains('hw-hunt-enter') ? 'enter:' : e.classList.contains('hw-hunt') ? 'line:' : e.className + ':') + (e.getAttribute('data-hunt') || '')) };
          });
          const first = await ringed();
          if (JSON.stringify(first.on) !== '["enter:meadowbrook_thicket"]' || first.page !== 'meadowbrook_thicket') fails.push('AW-99 in Hunts the ring stands on ' + JSON.stringify(first) + ', want the Thicket\'s page, the ring on its Enter');
          if (shots) await shot(page, 'alpha-1440x900-first-risk-hunts');
          const other = 'wickstead';
          await page.click('[data-hs-win="hunts"] .hw-hunt[data-hunt="' + other + '"]');
          await page.waitForTimeout(500);
          const picked = await ringed();
          if (picked.page !== other || JSON.stringify(picked.on) !== '["enter:' + other + '"]') fails.push('AW-99 a ground picked by hand reads ' + JSON.stringify(picked) + ', want ' + other + '\'s page with the ring on its Start Hunt (the Depth Limit is set on whichever ground is picked, 2026-12-26)');
        }
        if (errors.length) fails.push('AW-99 console errors: ' + errors.join(' | ').slice(0, 300));
      }
      await ctx.close();
    }

    if (runs('AW-74')) { // AW-74 a seed says what the server still needs before it sells it, and its Buy is off (1089-shop-seed-gate.sql, audit 2026-11-29 R-14)
      const seeds = (e) => {
        /* the server's own `needs`: the carrot at its Farming, short of the plot tier; the wheat sent with none (the server sells it) on the
           same tier 1 land, so the row reads the SERVER's gate and never a sum of its own over the client's data */
        e.shop = Object.assign({}, e.shop, { offers: e.shop.offers.concat([{ offer: 'supply.turnip_seed', item: 'turnip_seed', kind: 'seed', price: 5 },
          { offer: 'supply.carrot_seed', item: 'carrot_seed', kind: 'seed', price: 10, needs: { plot_tier: { need: 2, have: 1 } } },
          { offer: 'supply.wheat_seed', item: 'wheat_seed', kind: 'seed', price: 12 }]) });
        e.trade_jobs = tradeJobsFixture(e.now, { farming: CROPS.carrot.req });
        delete e.skills.farming;
        e.farm_land = { cap: 2, plot_level: 1, deeds: 0, upgrade: { level: 2, gold: 500, deeds: 1, farming: 5 }, plots: [] };
      };
      const { ctx, page, up } = await open({ mutateEnv: seeds });
      if (up && await openWin(page, 'v', 'shop')) {
        await page.waitForTimeout(150);
        const said = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('.hw-shop [data-pane="buy"] .hw-line'))
          .map((l) => { const b = l.querySelector('[data-hs-act="buy"]'); return [l.getAttribute('data-item'), { row: l.querySelector('small').textContent, off: b.disabled, why: b.getAttribute('data-off-why') }]; })));
        const c = said.carrot_seed || {};
        if (!/, Requires plot tier 2$/.test(c.row || '') || /Farming/.test(c.row || '') || c.off !== true || c.why !== 'Requires plot tier 2') fails.push('AW-74 the carrot seed the server holds shut reads ' + JSON.stringify(c));
        for (const id of ['turnip_seed', 'wheat_seed']) {
          const s = said[id] || {};
          if (!s.row || /Requires/.test(s.row) || s.off !== false) fails.push('AW-74 the ' + id + ' the server sells reads ' + JSON.stringify(s));
        }
      } else fails.push('AW-74 the Shop did not open');
      await ctx.close();
    }

    if (runs('AW-111')) { // AW-111 THE SHOP NAMES THE GOAL (12-targets 26.5 SG-1: the Buy tab "sells the starting band and names none of the goals")
      /* The fixture's hero with a purse that holds the server's next hunting block (its `time_blocks` quote): the Buy tab opens with "For your gold"
         above the gear, its rows the next buy and the block, each a Show (a link, sending nothing) to where it is bought; the block's opens the
         Services tab. The gear, tool and seed lists still hold only the Shop's offers. */
      const goal = (e) => {
        e.state = Object.assign({}, e.state, { gold: 60000 });
        e.time_blocks = { hunt: { kind: 'hunt', available: true, price: 53616, block_ms: 2 * 3600000, n: 1, bought: 0, per_day: 2 } };
      };
      const { ctx, page, errors, up } = await open({ mutateEnv: goal });
      if (up && await openWin(page, 'v', 'shop')) {
        await page.waitForTimeout(200);
        const said = await page.evaluate(() => {
          const pane = document.querySelector('.hw-shop [data-pane="buy"]');
          const head = pane.querySelector('.hw-goal-head'), list = pane.querySelector('.hw-goal');
          const first = pane.querySelector('.hw-ledger-head.is-on');
          return { head: head && head.classList.contains('is-on') ? head.textContent : null, headFirst: first === head,
            rows: Array.from(list.querySelectorAll('.hw-goal-row')).map((r) => ({ kind: r.getAttribute('data-goal'), title: r.querySelector('b').textContent,
              words: r.querySelector('small').textContent, verb: r.querySelector('button').textContent, go: r.querySelector('button').getAttribute('data-hs-goto'),
              off: r.querySelector('button').disabled })),
            stray: Array.from(pane.querySelectorAll('.hw-buy-list > li')).filter((l) => !l.querySelector('[data-hs-act="buy"]')).length };
        });
        const blk = said.rows.find((r) => r.kind === 'block');
        if (said.head !== 'Next Purchase' || !said.headFirst) fails.push('AW-111 the Buy tab opens with ' + JSON.stringify(said.head) + (said.headFirst ? '' : ', not first'));
        if (!blk || blk.title !== 'Hunting block (53,616 gp)' || blk.words !== '+2h of stamina' || blk.verb !== 'Show' || blk.go !== 'shop|services|' || blk.off)
          fails.push('AW-111 the block row reads ' + JSON.stringify(blk));
        /* ...or, for two pieces and more, the party's one buy in the gear row's place (playtest loop 4), its button the total */
        const buyAll = (r) => r.kind === 'outfit' && /^Buy \d+ for [\d,]+ gp$/.test(r.verb) && !r.go;
        if (said.rows.length > 2 || said.rows.some((r) => !buyAll(r) && (r.verb !== 'Show' || !r.go || !/^Next Purchase: /.test(r.title) && r.kind !== 'block'))) fails.push('AW-111 the goal rows read ' + JSON.stringify(said.rows));
        if (said.stray) fails.push('AW-111 ' + said.stray + ' row(s) in the Buy lists are not the Shop\'s offers');
        if (shots) await shot(page, 'alpha-1440x900-shop-goal');
        if (blk) {
          await page.click('.hw-shop .hw-goal-row[data-goal="block"] button');
          await page.waitForTimeout(250);
          const tab = await page.evaluate(() => (document.querySelector('[data-hs-win="shop"] .hw-tab[aria-selected="true"]') || {}).dataset?.tab);
          if (tab !== 'services') fails.push('AW-111 the block\'s Show opened the tab ' + JSON.stringify(tab) + ', want Services');
        }
        if (errors.length) fails.push('AW-111 console errors: ' + errors.join(' | ').slice(0, 300));
      } else fails.push('AW-111 the Shop did not open');
      await ctx.close();
    }

    if (runs('AW-112')) { // AW-112 THE SHOP SELLS A RARE (fast-forward round 3: the Sell tab listed only stacks, a found piece could not be sold there)
      /* The account's pieces as hr_trait_pieces_view sends them: a free Rare, a worn one, a listed one, a free Signature, a free Rare the store
         buys none of. The Sell tab lists the free ones first, in the server's order, each at the section's `sell`; a press asks, naming the
         piece; the yes sends ONE hr_piece_sell at that price, and the piece leaves only with the answer's envelope. The day's sales spent,
         every Sell is off and says so. */
      const P = (id, o) => Object.assign({ id, base: 'mithril_sword', slot: 'weapon', rarity: 'rare', traits: [{ id: 'file_breaker', rank: 1 }], signature: null, il: 60,
        ground: 'muster_barrows', depth: 3, found_by: 0, session: null, at_ms: 1_700_000_000_000, worn: null, escrow: null, sell: 15109 }, o);
      const R1 = 'aaaaaaaa-0000-4000-8000-000000000112', RW = 'aaaaaaaa-0000-4000-8000-000000000113', RE = 'aaaaaaaa-0000-4000-8000-000000000114';
      const S1 = 'aaaaaaaa-0000-4000-8000-000000000115', N1 = 'aaaaaaaa-0000-4000-8000-000000000116';
      const pieces = (e) => {
        e.pieces = { sell_left: 19, pieces: [P(R1), P(RW, { base: 'steel_platebody', slot: 'body', worn: { slot: 0, equip_slot: 'body' } }), P(RE, { escrow: 'market' }),
          P(S1, { base: 'mithril_belt', slot: 'belt', rarity: 'signature', traits: [], signature: 'cairn_belt', sell: 22000 }), P(N1, { sell: null })] };
      };
      const { ctx, page, s, errors, up } = await open({ mutateEnv: pieces });
      if (up && await openWin(page, 'v', 'shop')) {
        await page.click('.hw-shop .hw-tab[data-tab="sell"]');
        await page.waitForTimeout(250);
        const look = () => page.evaluate(() => {
          const pane = document.querySelector('.hw-shop [data-pane="sell"]'), on = (q) => { const e = pane.querySelector(q); return !!e && e.classList.contains('is-on'); };
          const cf = pane.querySelector('.hw-confirm');
          return { head: on('.hw-sell-pieces-head') ? pane.querySelector('.hw-sell-pieces-head').textContent : null, bag: on('.hw-sell-stacks-head'),
            rows: Array.from(pane.querySelectorAll('.hw-sell-pieces > li')).map((li) => ({ id: li.getAttribute('data-piece'), name: li.querySelector('b').textContent,
              words: li.querySelector('small').textContent, press: li.querySelector('button').textContent, off: li.querySelector('button').disabled })),
            ask: cf.classList.contains('is-on') ? [cf.querySelector('.hw-confirm-q').textContent, cf.querySelector('.hw-confirm-note').textContent, cf.querySelector('[data-hs-act="confirm-yes"]').textContent] : null,
            line: (document.querySelector('.hw-shop > .hw-shop-foot > .hh-intent-msg') || {}).textContent || '' };
        });
        const a = await look();
        const want = [[R1, 'Rare Mithril Sword', 'Sell for 15,109 gp', false], [S1, 'Signature Cairn Belt', 'Sell for 22,000 gp', false], [N1, 'Rare Mithril Sword', "The shop does not buy this item", true]];
        if (a.head !== 'Rares' || !a.bag) fails.push('AW-112 the Sell tab\'s heads read ' + JSON.stringify([a.head, a.bag]));
        if (JSON.stringify(a.rows.map((r) => [r.id, r.name, r.press, r.off])) !== JSON.stringify(want)) fails.push('AW-112 the Rares read ' + JSON.stringify(a.rows));
        else if (a.rows[0].words !== 'File Breaker I · Item Level 73' || a.rows[1].words !== 'Item Level 93')   /* (a Rare is 13 over its base, a Signature 33: gear-steps.js rarityLevels) */
          fails.push('AW-112 a Rare\'s line reads ' + JSON.stringify(a.rows[0].words));
        if (shots) await shot(page, 'alpha-1440x900-shop-rares');
        /* the press asks first and sends nothing; the yes sends ONE hr_piece_sell at the section's price, the answer's envelope takes it away */
        s.answer = { hr_piece_sell: (body) => {
          if (body.p_piece === R1 && body.p_gold === 15109) { s.env.pieces = { sell_left: 18, pieces: s.env.pieces.pieces.filter((p) => p.id !== R1) }; return Object.assign({ ok: true }, s.next()); }
          return { ok: false, error: 'quote_changed' };
        } };
        await page.click('.hw-sell-pieces [data-hs-act="sell-piece"][data-piece="' + R1 + '"]');
        await page.waitForTimeout(200);
        const b = await look();
        if (sent(s, 'hr_piece_sell').length) fails.push('AW-112 the first press on a Rare\'s Sell sold it');
        if (JSON.stringify(b.ask) !== JSON.stringify(['Sell Rare Mithril Sword · File Breaker I?', 'Store sales left today: 19', 'Sell for 15,109 gp'])) fails.push('AW-112 the sale asks ' + JSON.stringify(b.ask));
        await page.click('.hw-shop [data-pane="sell"] [data-hs-act="confirm-yes"]');
        await wait(page, (id) => !document.querySelector('.hw-sell-pieces > li[data-piece="' + id + '"]'), R1, 4000);
        await page.waitForTimeout(200);
        const sold = sent(s, 'hr_piece_sell'), c = await look();
        if (sold.length !== 1 || sold[0].body.p_piece !== R1 || sold[0].body.p_gold !== 15109 || sold[0].body.p_slot !== 0 || typeof sold[0].body.p_idem !== 'string')
          fails.push('AW-112 the yes sent ' + JSON.stringify(sold.map((x) => x.body)));
        if (c.rows.some((r) => r.id === R1) || c.rows.length !== 2 || c.line !== 'Sold for 15,109 gp.') fails.push('AW-112 after the sale the Rares read ' + JSON.stringify(c));
        /* the day's sales spent (the server's sell_left): every Sell is off and says why */
        s.env.pieces = Object.assign({}, s.env.pieces, { sell_left: 0 });
        await pushEnvelope(page, s);
        await page.waitForTimeout(250);
        const d = await look();
        if (d.rows.length !== 2 || d.rows.some((r) => !r.off || r.press !== (r.id === N1 ? "The shop does not buy this item" : "Daily shop limit reached"))) fails.push('AW-112 with no sales left the Rares read ' + JSON.stringify(d.rows));
        if (errors.length) fails.push('AW-112 console errors: ' + errors.join(' | ').slice(0, 300));
      } else fails.push('AW-112 the Shop did not open');
      await ctx.close();
    }

    if (runs('AW-31', 'AW-78')) { // AW-31 THE CLEAN RETURN (designer walk 2026-10-25 #5), THE CARD'S NEXT STEP, THE SALE IN VIEW (#6), SERVICES IN THE SHOP
      /* A Level 5 hero in the Cellar with loot and no gear in its bag (the bar's lessons read, a bar with nothing left to
         teach), so the card waiting in town is "Sell what only pays coin"; 25 more priced loot stacks make the Sell list
         run past the Shop's fold. */
      const MORE = ['small_fang', 'giant_rat_hide', 'venom_sac', 'hive_wasp_stinger', 'goblin_ear', 'goblin_totem', 'magic_essence', 'rune_frag', 'coal',
        'bat_wing', 'night_fang', 'oak_log', 'iron_ore', 'spider_eye', 'bear_claw', 'dire_fang', 'alpha_fang', 'willow_log', 'troll_hide', 'iron_bar',
        'steel_bar', 'hell_ember', 'dark_sigil', 'brute_plate', 'cracked_spellstone'];
      const back5 = (e) => {
        e.state = Object.assign({}, e.state, { level_xp: LEVEL_5_XP });
        for (const id of ['bronze_sword', 'steel_sword', 'iron_helm', 'iron_platebody', 'shortbow']) delete e.inventory[id];
        for (const id of MORE) { e.inventory[id] = 3; e.shop.bids[id] = 2; }
        e.hunt_settings = Object.assign({}, e.hunt_settings, { slots: [], bar: [] });
        /* this hunt's loot holds Bones too (a skill's offering, never coin) */
        e.hunt = Object.assign({}, e.hunt, { loot: e.hunt.loot.concat([{ item: 'bones', count: 8 }]) });
      };
      const { ctx, page, s, errors, up } = await open({ mutateEnv: back5, residue: { coach: { read: ['bar_intro'] } } });
      if (!up) fails.push('AW-31 the page did not mount');
      else {
        const look = () => page.evaluate(() => {
          const btn = (q) => document.querySelector('[data-hs-win="hunt-summary"] ' + q);
          return { analyzer: !!document.querySelector('[data-hs-widget="analyzer"]'), party: !!document.querySelector('[data-hs-widget="party"]'),
            bar: !!document.querySelector('[data-hs-widget="hunt-topbar"]'), summary: !!document.querySelector('[data-hs-win="hunt-summary"]:not(.is-leaving)'),
            toast: /has ended|hunt in .+ ended/.test((document.querySelector('[data-hs-widget="alerts"]') || {}).textContent || ''),
            next: btn('[data-hs-act="coach-next"]') && !btn('[data-hs-act="coach-next"]').hidden ? btn('[data-hs-act="coach-next"]').textContent : null,
            againMain: btn('[data-hs-act="again"]') ? btn('[data-hs-act="again"]').classList.contains('is-primary') : null };
        });
        const ringed = () => page.evaluate(() => Array.from(document.querySelectorAll('[data-coach-ring]')).map((e) => e.getAttribute('data-hs-open') || e.getAttribute('data-tab')
          || e.getAttribute('data-coach-hook') || e.getAttribute('data-hs-act') || e.className));
        const inHunt = await look();
        if (!inHunt.analyzer || !inHunt.bar) fails.push('AW-31 the fixture hunt shows no hunt widgets: ' + JSON.stringify(inHunt));
        /* the hero leaves the Cellar: the summary is the one notice; no analyzer, no party panel, no "has ended" toast */
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: true, session: { end_reason: 'left', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        s.env.state = Object.assign({}, s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(page, s);
        await waitWin(page, 'hunt-summary', 3000);
        await page.waitForTimeout(300);
        const town = await look();
        /* ...and no hunt bar: with the summary open it would hold only a Summary press for it (first-hour playtest 10-29 #10) */
        if (town.analyzer || town.party || town.bar || town.toast || !town.summary) fails.push('AW-31 back in town the screen holds more than the summary: ' + JSON.stringify(town));
        /* the card's next step is a press on the summary, never its gold one (AW-78): the Back in town Sell step is gold here, Hunt again is not */
        if (town.next !== 'Next: Sell Junk' || town.againMain !== false) fails.push('AW-31 the summary\'s presses read ' + JSON.stringify(town) + ', want "Next: Sell junk" shown and Hunt Again not gold');
        if (shots) await shot(page, 'alpha-1440x900-return-summary');
        /* pressed: the summary goes, the hunt bar leaves with it, and the Shop opens with the card inside it, the Sell tab ringed */
        await page.click('[data-hs-win="hunt-summary"] [data-hs-act="coach-next"]');
        const inShop = await (await waitWin(page, 'shop', 3000)) && await wait(page, () => !document.querySelector('[data-hs-win="hunt-summary"]:not(.is-leaving)'), null, 3000);
        await page.waitForTimeout(400);
        const after = await look();
        const card = await page.evaluate(() => { const p = document.querySelector('[data-hs-win="shop"] > .hs-win-coach .hs-pointer'); return p ? p.getAttribute('data-tutorial') : null; });
        if (!inShop || after.bar || card !== 'sell_loot') fails.push('AW-31 the next step left ' + JSON.stringify({ inShop, bar: after.bar, card }) + ', want the Shop open with "Sell what only pays coin" in it and no hunt bar');
        const r0 = await ringed();
        if (r0.join() !== 'sell') fails.push('AW-31 in the Shop the ring is on ' + JSON.stringify(r0) + ', want the Sell tab');
        await page.click('[data-hs-win="shop"] .hw-tab[data-tab="sell"]');
        await page.waitForTimeout(400);
        if ((await ringed()).join() !== 'sell-loot') fails.push('AW-31 on the Sell tab the ring is on ' + JSON.stringify(await ringed()) + ', want Sell All loot');
        /* the confirmation is in view inside the window (it sat under the list, below the fold), by the Shop's own doing:
           measured in the same task as the press, before the coach's ring (which scrolls to what it rings) can land */
        const cf = await page.evaluate(() => {
          document.querySelector('[data-hs-win="shop"] [data-hs-act="sell-loot"]').click();
          const c = document.querySelector('[data-hs-win="shop"] [data-pane="sell"] .hw-confirm');
          /* in view = inside the window's body box AND on the screen (a body taller than the screen still hides it) */
          const w = c.closest('[data-hs-win]').querySelector('[data-hs-body]').getBoundingClientRect(), r = c.getBoundingClientRect();
          return { on: c.classList.contains('is-on'), top: Math.round(r.top), bottom: Math.round(r.bottom), boxTop: Math.round(Math.max(0, w.top)),
            boxBottom: Math.round(Math.min(window.innerHeight, w.bottom)), lines: document.querySelectorAll('[data-hs-win="shop"] .hw-sell-list > li').length };
        });
        if (!cf.on || cf.top < cf.boxTop || cf.bottom > cf.boxBottom) fails.push('AW-31 the sale\'s confirmation is out of view: ' + JSON.stringify(cf));
        await page.waitForTimeout(400);
        if ((await ringed()).join() !== 'sell-confirm') fails.push('AW-31 with the confirmation open the ring is on ' + JSON.stringify(await ringed()) + ', want its Sell');
        if (shots) await shot(page, 'alpha-1440x900-shop-sell-confirm');
        /* "Decide once" rings a loot rule on a stack that only pays coin, never on Bones (played 2026-10-25) */
        await openWin(page, 'b', 'inventory');
        await page.click('[data-hs-win="inventory"] .hw-tab[data-tab="hunt"]');
        await page.waitForTimeout(300);
        const coinRows = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="inventory"] [data-rule-item]')).map((s) => s.getAttribute('data-rule-item') + (s.hasAttribute('data-coin') ? ':coin' : '')));
        if (!coinRows.includes('rat_tail:coin') || coinRows.some((x) => /^bones:coin/.test(x))) fails.push('AW-31 the loot-rule rows read ' + JSON.stringify(coinRows) + ' (want Rat Tail marked as coin, never Bones)');
        await openWin(page, 'v', 'shop');
        await page.click('[data-hs-win="shop"] .hw-tab[data-tab="sell"]');
        await page.waitForTimeout(200);
        /* SERVICES IN THE SHOP (Tyler 2026-10-25): no Services icon; R opens the Shop on its Services tab, from the Sell tab too */
        const icons = await barWindows(page);
        if (icons.includes('services') || !icons.includes('shop')) fails.push('AW-31 the top bar reaches ' + icons.join(','));
        await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
        /* at once, in the same task as the key (not at the next display tick) */
        const atOnce = await page.evaluate(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }));
          return (document.querySelector('[data-hs-win="shop"] .hw-tab[aria-selected="true"]') || {}).dataset?.tab; });
        if (atOnce !== 'services') fails.push('AW-31 R over the open Shop did not switch it to Services at once (it shows ' + atOnce + ')');
        await page.waitForTimeout(300);
        const svc = () => page.evaluate(() => ({ tab: (document.querySelector('[data-hs-win="shop"] .hw-tab[aria-selected="true"]') || {}).dataset?.tab,
          pane: !!document.querySelector('[data-hs-win="shop"] [data-pane="services"].is-on .hw-services .hw-bless'),
          stam: !!document.querySelector('[data-hs-win="shop"] [data-pane="services"].is-on [data-hs-act="stam-ask"]') }));
        const v1 = await svc();
        if (v1.tab !== 'services' || !v1.pane || !v1.stam) fails.push('AW-31 R over the open Shop shows ' + JSON.stringify(v1) + ', want its Services tab');
        await openWin(page, 'r', 'shop');
        await page.waitForTimeout(200);
        const v2 = await svc();
        if (v2.tab !== 'services' || !v2.pane) fails.push('AW-31 R with the Shop closed opens ' + JSON.stringify(v2) + ', want the Shop on Services');
        if (shots) await shot(page, 'alpha-1440x900-shop-services');
        /* ...and the summary was the one notice in the System tab too: an end the card on screen says is no System line (qa13-ui: an end
           another hero's card says is one, so the toast's own filter (`log`) no longer witnesses the quiet line; this read does) */
        const sysTab = '[data-hs-win="chat"] [data-hs-act="tab"][data-tab="system"]';
        if (!(await page.evaluate((q) => !!document.querySelector(q), sysTab))) fails.push('HARNESS AW-31 the chat holds no System tab');
        else {
          await page.click(sysTab);
          const sysSaid = await wait(page, () => document.querySelector('[data-hs-win="chat"] .hc-log[data-log="system"].is-on'), null, 2000)
            ? await page.evaluate(() => document.querySelector('[data-hs-win="chat"] .hc-log[data-log="system"]').textContent) : null;
          if (sysSaid === null) fails.push('HARNESS AW-31 the System tab never showed its lines');
          else if (/has ended|hunt in .+ ended/.test(sysSaid)) fails.push('AW-31 the System tab says the end its summary said: ' + JSON.stringify(sysSaid.slice(0, 200)));
        }
      }
      if (errors.length) fails.push('AW-31 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }

    if (runs('AW-95', 'AW-66')) { // AW-95 TOP LOOT IN SIGHT (first-30 play 2026-11-12): the loot list sat under the sticky foot, so a first gear drop went unseen
      const card = { id: '11111111-0000-4000-8000-000000000095', hunt: 'mill_cellar', at: Date.parse('2026-10-17T12:30:00Z'), reason: 'left', ms: 910000, kills: 111, xp: 2327, gold: 111,
        lootValue: 325, balance: 426, balanceH: 1685, rawXpH: 8153, died: 0, loot: [['rat_tail', 29], ['bones', 13], ['slime_gel', 9], ['sticky_core', 4]],
        supplies: [['cooked_trout', 'own', 2]], preset: 0, hoursLimit: null, bag: [], deaths: [] };
      const { ctx, page, up } = await open({ viewport: { width: 1440, height: 900 }, mutateEnv: (e) => {
        e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
        for (const k of ['hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        e.hunt.ended = true;
        e.hunt.session = Object.assign({}, e.hunt.session, { hunt: 'mill_cellar', preset: 0, bag: [], end_reason: 'left', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' });
      }, residue: { huntSummaries: [card] } });
      if (!up) fails.push('AW-95 the town did not mount');
      else if (!(await openWin(page, 'l', 'hunt-summary'))) fails.push('AW-95 the summary did not open');
      else {
        await page.waitForTimeout(300);
        /* the ended envelope records its own (lootless) card first: pick the one with the loot, as AW-66 does */
        if (await page.$('[data-hs-win="hunt-summary"] .hsum-past [data-hs-act="pick"]')) { await page.click('[data-hs-win="hunt-summary"] .hsum-past [data-hs-act="pick"]'); await page.waitForTimeout(200); }
        const loot = await page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]');
          w.querySelector('[data-hs-body]').scrollTop = 0;
          const body = w.querySelector('[data-hs-body]').getBoundingClientRect();
          const first = w.querySelector('.hsum-loot li'), stats = w.querySelector('.hsum-stats').getBoundingClientRect();
          if (!first) return { rows: 0 };
          const r = first.getBoundingClientRect();
          return { rows: w.querySelectorAll('.hsum-loot li').length, inView: r.top >= body.top && r.bottom <= Math.min(body.bottom, window.innerHeight), aboveStats: r.bottom <= stats.top };
        });
        if (!loot.rows || !loot.inView || !loot.aboveStats) fails.push('AW-95 the summary\'s Top loot is out of sight: ' + JSON.stringify(loot));
      }
      await ctx.close();
      /* SIX FINDS AS IT OPENS (audit 2026-12-18): the loot list, the supplies and the rares shared a tag and a first class, so window-fit.js cut the
         whole loot list as one row and the card ended on its bare head. The first line stands whole in the body's box, over the sticky foot. */
      const six = Object.assign({}, card, { loot: [['rat_tail', 29], ['bones', 13], ['slime_gel', 9], ['sticky_core', 4], ['copper_ore', 3], ['shrimp', 2]] });
      for (const [w, h] of [[1440, 900], [1366, 768]]) {
        const at = w + 'x' + h;
        const p = await open({ viewport: { width: w, height: h }, mutateEnv: (e) => {
          e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
          for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        }, residue: { huntSummaries: [Object.assign({}, six, { id: '11111111-0000-4000-8000-000000000096', at: six.at + 3600000, loot: [] }), six] } });
        if (!p.up) fails.push('AW-95 the town did not mount at ' + at);
        else if (!(await openWin(p.page, 'l', 'hunt-summary'))) fails.push('AW-95 the summary did not open at ' + at);
        else {
          await p.page.waitForTimeout(300);
          /* on a card with no steps home: on the newest the steps stand over the loot (AW-78, the owner's first hour 2026-12-18) */
          await p.page.click('[data-hs-win="hunt-summary"] .hsum-past [data-hs-act="pick"]');
          /* opened afresh the report is the newest hunt's again (H92), so the older one is drawn anew as it comes back from the Inventory */
          /* from a press inside the report: by its key the Inventory just closes and the report stays shut (tests/shell-core.mjs W45) */
          await p.page.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-hs-act', 'bag'); document.querySelector('[data-hs-win="hunt-summary"] .hsum-foot').append(b); b.click(); b.remove(); });
          if (!(await wait(p.page, () => !document.querySelector('[data-hs-win="hunt-summary"]'), null, 4000))) fails.push('AW-95 CONTROL: the Inventory did not take the report\'s place at ' + at);
          await p.page.keyboard.press('Escape');
          await wait(p.page, () => !!document.querySelector('[data-hs-win="hunt-summary"] .hsum-title'), null, 4000);
          await p.page.waitForTimeout(400);
          const got = await p.page.evaluate(() => {
            const win = document.querySelector('[data-hs-win="hunt-summary"]'), body = win.querySelector('[data-hs-body]');
            const b = body.getBoundingClientRect(), rows = win.querySelectorAll('.hsum-loot li'), foot = win.querySelector('.hsum-foot').getBoundingClientRect();
            if (!rows.length) return { rows: 0 };
            const r = rows[0].getBoundingClientRect(), end = Math.min(b.bottom, window.innerHeight, foot.height && foot.top < b.bottom ? foot.top : Infinity);
            return { rows: rows.length, scrolled: body.scrollTop, whole: r.height > 0 && r.top >= b.top - 0.5 && r.bottom <= end + 0.5, row: [Math.round(r.top), Math.round(r.bottom)], box: [Math.round(b.top), Math.round(end)] };
          });
          if (got.rows !== 6 || got.scrolled || !got.whole) fails.push('AW-95 at ' + at + ' six finds open with the first one out of sight: ' + JSON.stringify(got));
          await shot(p.page, 'summary-six-finds-' + at);
        }
        await p.ctx.close();
      }
    }

    if (runs('AW-66')) { // AW-66 the summary's answer line and its width
      const W66 = '[data-hs-win="hunt-summary"] ';
      const OVER = { hunt: 'mill_cellar', preset: 0, bag: [], end_reason: 'party_member_left', end_by: 'Bramwell', end_by_why: 'left', ended_at: '2026-10-17T12:30:00Z', phase: 'ended' };
      const past = (id, at) => ({ id, hunt: 'mill_cellar', at, reason: 'party_member_left', by: 'Bramwell', why: 'left', ms: 3600000, kills: 1336, xp: 12176, gold: 1135, lootValue: 2243, balance: 3378, balanceH: 1944, rawXpH: 7009, died: 0, loot: [], supplies: [], preset: 0, hoursLimit: null, bag: [], deaths: [] });
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 620 }, mutateEnv: (e) => {
        e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null });
        for (const k of ['hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        e.hunt.ended = true;
        e.hunt.session = Object.assign({}, e.hunt.session, OVER);
      }, residue: { huntSummaries: [past('11111111-0000-4000-8000-000000000001', Date.parse('2026-10-17T12:30:00Z')), past('11111111-0000-4000-8000-000000000002', Date.parse('2026-10-17T11:00:00Z'))] } });
      if (!up) fails.push('AW-66 the town did not mount');
      else {
        if (!(await openWin(page, 'l', 'hunt-summary'))) fails.push('AW-66 the summary did not open');
        else {
          await page.waitForTimeout(300);
          /* The card with every number on it: the presses are pushed down to the window's foot. */
          await page.click(W66 + '.hsum-past [data-hs-act="pick"]');
          await page.waitForTimeout(200);
          /* The press's line, as this hero's scratch holds it: its words go with the hunt they were said about. */
          await page.evaluate((w) => { const b = document.querySelector(w + '[data-hs-act="again"]'); if (b) { b.disabled = false; b.click(); } }, W66);
          await page.waitForTimeout(700);
          const said = await page.evaluate((w) => {
            const body = document.querySelector(w + '[data-hs-body]'), m = document.querySelector(w + '.hh-intent-msg');
            body.scrollTop = 0;   // the window as it opens: reaching Earlier hunts scrolled it past the presses
            const r = m.getBoundingClientRect();
            /* It stands under every press, wherever the window is scrolled: stuck to the foot it lay on one, or over one still below the fold. */
            const on = Array.from(document.querySelectorAll(w + '.hsum-actions button')).filter((x) => !x.hidden && x.getClientRects().length)
              .filter((x) => r.top < x.getBoundingClientRect().bottom - 1).map((x) => x.textContent);
            /* ...and every press is in reach as the window opens, whatever the reason and the numbers above them weigh (door panel 2026-11-04). */
            const br = body.getBoundingClientRect();
            const cut = Array.from(document.querySelectorAll(w + '.hsum-actions button')).filter((x) => !x.hidden && x.getClientRects().length)
              .filter((x) => { const b = x.getBoundingClientRect(); return b.bottom > br.bottom + 1 || b.top < br.top - 1; }).map((x) => x.textContent);
            const foot = document.querySelector(w + '.hsum-foot').getBoundingClientRect();
            return { text: m.textContent, scrolls: body.scrollHeight - body.clientHeight, on, cut, gap: Math.round(br.bottom - foot.bottom) };
          }, W66);
          if (said.cut.length) fails.push('AW-66 under the summary\'s fold as it opens: ' + said.cut.join(', '));
          if (Math.abs(said.gap) > 1) fails.push('AW-66 the numbers read on ' + said.gap + ' px under the summary\'s presses');
          if (!/^Setting out/.test(said.text)) fails.push('AW-66 CONTROL: Hunt Again did not say it set out: ' + JSON.stringify(said));
          if (said.scrolls <= 0) fails.push('AW-66 CONTROL: the card does not scroll at this size, so the line has nothing to lie on');
          if (said.on.length) fails.push('AW-66 the summary\'s answer stands over ' + said.on.join(', '));
          s.env.hunt = Object.assign({}, s.env.hunt, { ended: false, session_id: '5d1c0f2e-0000-4000-8000-000000000066', session: Object.assign({}, s.env.hunt.session, { end_reason: null, ended_at: null, phase: 'hunting' }) });
          await pushEnvelope(page, s);
          s.env.hunt = Object.assign({}, s.env.hunt, { ended: true, session: Object.assign({}, s.env.hunt.session, OVER) });
          await pushEnvelope(page, s);
          await page.waitForTimeout(400);
          const home = await page.evaluate((w) => { const m = document.querySelector(w + '.hh-intent-msg'); return m ? m.textContent : null; }, W66);
          if (/Setting out/.test(home || '')) fails.push('AW-66 the hero is home and the summary still says ' + JSON.stringify(home));
          /* On a phone's sheet the presses come right under the reason and lie on none of the numbers: on the older card again, for the report
             that opened as the hunt ended is the newest (H92), and its steps stand over the presses. */
          await page.click(W66 + '.hsum-past [data-hs-act="pick"]');
          await page.evaluate((w) => { document.querySelector(w + '[data-hs-body]').scrollTop = 0; }, W66);
          await page.setViewportSize({ width: 844, height: 390 });
          await page.waitForTimeout(400);
          /* a busy machine is still laying the turned sheet out after 400 ms: what counts is where the presses come to rest */
          await wait(page, (w) => { const b = document.querySelector(w + '[data-hs-body]').getBoundingClientRect(); return Array.from(document.querySelectorAll(w + '.hsum-actions button')).filter((x) => !x.hidden && x.getClientRects().length).every((x) => x.getBoundingClientRect().bottom <= b.bottom + 1); }, W66, 5000);
          const sheet = await page.evaluate((w) => {
            const body = document.querySelector(w + '[data-hs-body]'), stats = document.querySelector(w + '.hsum-stats').getBoundingClientRect();
            body.scrollTop = 0;
            const br = body.getBoundingClientRect();
            const on = Array.from(document.querySelectorAll(w + '.hsum-actions button')).filter((x) => !x.hidden && x.getClientRects().length).map((x) => x.getBoundingClientRect());
            return { n: on.length, inReach: on.every((b) => b.bottom <= br.bottom + 1 && b.top >= br.top - 1), clear: on.every((b) => b.bottom <= stats.top + 1) };
          }, W66);
          if (!sheet.n || !sheet.inReach || !sheet.clear) fails.push('AW-66 the summary on a phone: ' + JSON.stringify(sheet));
        }
      }
      if (errors.length) fails.push('AW-66 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('AW-67', 'AW-93', 'AW-100', 'AW-71', 'AW-72', 'AW-114')) { // AW-67 nothing lies on the press in hand
      const W67 = '[data-hs-win="inventory"] ';
      const town = (e) => {
        for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        /* a training session the server holds: the bag line names it with its Stop (bury.js buryLine) */
        e.state = Object.assign({}, e.state, { active_kind: 'training', active_id: 'yard' });
        e.inventory = Object.assign({}, e.inventory, { bones: 23 });
        /* Services as the server sends it (1071's time_blocks.hunt with its rule, the one Blessing, stamina's ms / max_ms): the shared
           fixture has none of them, so the tab drew its loading lines, and with the label sweep's shorter lines it stopped scrolling
           at this size (the CONTROL went red on set/v0.2.144, run 45974870746). Measured: 418 px of content in a 263 px body. */
        e.stamina = { ms: 27780000, max_ms: 36000000, at: new Date().toISOString(), hunting: false };
        e.time_blocks ={ hunt: { kind: 'hunt', available: true, why: null, ms: 27780000, max_ms: 36000000, ceiling_ms: 43200000, block_ms: 7200000, price: 1400, n: 1, bought: 0, per_day: 2, level: 10, auto: null } };
        e.blessings = { held: [], permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 0, held: false }] };
      };
      /* The press takes a real click at its middle: nothing lies on it, and it is inside the column's view. */
      const takes = (page, sel) => page.evaluate((q) => {
        const b = document.querySelector(q);
        if (!b || !b.getClientRects().length) return { hit: false, why: 'not on screen' };
        const r = b.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2), low = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2);
        const on = (n) => !!n && (n === b || b.contains(n));
        return { hit: on(top) && on(low), top: top && (top.className || top.tagName), low: low && (low.className || low.tagName) };
      }, sel);
      /* 560 tall: on a short World a window now rises over the bar to fit (AW-93), so the columns these controls need to overflow do so only here */
      const { ctx, page, errors, s, up } = await open({ viewport: { width: 1366, height: 560 }, mutateEnv: town });
      s.onCall = (name, b) => { if (name === 'hr-accrue' && b.verb === 'set_activity') Object.assign(s.env.state, b.activity && b.activity.kind ? { active_kind: b.activity.kind, active_id: b.activity.id } : { active_kind: 'idle', active_id: null }); };
      if (!up) fails.push('AW-67 the town did not mount');
      else {
        await openWin(page, 'b', 'inventory');
        await page.waitForTimeout(300);
        await page.evaluate((w) => { const m = document.querySelector(w + '.hh-intent-msg'); m.textContent = 'Put on 1 piece.'; }, W67);
        await page.click(W67 + '.hw-pocket[data-item="bones"]');
        await page.waitForTimeout(250);
        /* the column: the one beside the doll, which scrolls on its own while the doll stands still (AW-100) */
        const col = await page.evaluate((w) => { const c = document.querySelector(w + '.hw-inv-side'); return c.scrollHeight - c.clientHeight; }, W67);
        if (col <= 0) fails.push('AW-67 CONTROL: the column does not overflow at this size, so this proves nothing');
        const first = await takes(page, W67 + '.hw-pick [data-hs-act="primary"]');
        if (!first.hit) fails.push('AW-67 the stack\'s first press does not take a press with the stack in hand: ' + JSON.stringify(first));
        await wait(page, (w) => document.querySelector(w + '.hw-burying.is-on'), W67, 4000);
        const line = await page.evaluate((w) => { const b = document.querySelector(w + '.hw-burying'); return b && b.classList.contains('is-on') ? b.textContent : ''; }, W67);
        const stop = await takes(page, W67 + '[data-hs-act="bury-stop"]');
        if (!stop.hit) fails.push('AW-67 Stop does not take a press while the hero trains (line ' + JSON.stringify(line) + '): ' + JSON.stringify(stop));
        /* The player's own scroll stands: the next patch does not pull the column back. */
        await page.evaluate((w) => { document.querySelector(w + '.hw-inv-side').scrollTop = 0; }, W67);
        await page.waitForTimeout(700);
        if ((await page.evaluate((w) => document.querySelector(w + '.hw-inv-side').scrollTop, W67)) !== 0) fails.push('AW-67 the column fights the player\'s own scroll');
        /* The Shop's tabs on a scrolled body. */
        await openWin(page, 'v', 'shop');
        await page.waitForTimeout(300);
        await page.click('[data-hs-win="shop"] .hw-tab:last-child');
        await page.waitForTimeout(250);
        const tabs = await page.evaluate(() => {
          const b = document.querySelector('[data-hs-win="shop"] [data-hs-body]'), t = document.querySelector('[data-hs-win="shop"] .hw-tabs');
          b.scrollTop = 40;
          const br = b.getBoundingClientRect(), r = t.getBoundingClientRect();
          return { scrolled: b.scrollTop, whole: r.top >= br.top - 1 && r.bottom <= br.bottom, gap: Math.round(r.top - br.top) };
        });
        if (!tabs.scrolled) fails.push('AW-67 CONTROL: the Shop does not scroll at this size');
        if (!tabs.whole) fails.push('AW-67 the Shop\'s tabs are cut on a scrolled body: ' + JSON.stringify(tabs));
        if (tabs.gap > 1) fails.push('AW-67 the list reads on ' + tabs.gap + ' px above the Shop\'s stuck tabs');
        /* A tab opens at its top: a carried-over scroll laid its first press behind the stuck tabs. */
        /* the press itself, not Playwright's: its click scrolls the page to the tab first */
        const topped = await page.evaluate(async () => {
          const b = document.querySelector('[data-hs-win="shop"] [data-hs-body]');
          /* this fixture's other tabs are short and would clamp a kept scroll to 0: a floor under them keeps it */
          const floor = document.createElement('div'); floor.style.height = '1500px'; b.append(floor);
          b.scrollTop = 40;
          const was = b.scrollTop;
          document.querySelector('[data-hs-win="shop"] .hw-tab:first-child').click();
          await new Promise((r) => setTimeout(r, 200));
          const now = b.scrollTop;
          floor.remove();
          return { was, now };
        });
        if (!topped.was) fails.push('AW-67 CONTROL: the Shop does not scroll before its tab is pressed');
        if (topped.now !== 0) fails.push('AW-67 the Shop\'s tab opened scrolled down by ' + topped.now);
        /* The card's figure is what the bag would fetch, never a purse (Tyler 10-23: one purse per account). */
        await openWin(page, 'o', 'characters');
        /* the figure lands with the hero's own read; one that never lands is still red below */
        await page.waitForFunction(() => (document.querySelector('.hw-char .hw-char-bag') || {}).textContent, null, { timeout: 5000 }).catch(() => {});
        const bagWords = await page.evaluate(() => (document.querySelector('.hw-char .hw-char-bag') || {}).textContent);
        if (!/^Inventory Value /.test(bagWords || '')) fails.push('AW-67 the All characters card reads ' + JSON.stringify(bagWords));
        /* AW-71 THE SAME CARD KEEPS ITS BOX AND ITS WORDS FOLLOW THE SERVER (door panel 2026-11-04: "You have 19 left" over a bar reading 6, for the whole hunt). */
        const coachNow = await page.evaluate(async () => {
          const { placeCoach } = await import(location.origin + '/src/shell/launcher-coach.js');
          const box = document.createElement('div');
          const card = (n) => '<p class="hs-pointer" data-coach="first_eat"><b>Your hero just ate</b> <span class="hs-coach-text">You have ' + n + ' left.</span></p>';
          placeCoach(box, card(19));
          const first = box.querySelector('.hs-pointer');
          placeCoach(box, card(19));
          placeCoach(box, card(6));
          /* ...and its TITLE follows, open and folded, with the labels that name it (play-fix-state 2026-11-28: the Depth card read
             "Depth 1 of 20" beside the top bar's "Depth 5 of 20" for a whole party hunt; a reload drew it at 5) */
          const open = (n) => '<p class="hs-pointer" data-coach="depth"><button class="hs-coach-min" aria-label="Minimize Depth ' + n + ' of 20"></button><b>Depth ' + n + ' of 20</b> <span class="hs-coach-text">Depth climbs by itself</span></p>';
          const shut = (n) => '<p class="hs-pointer is-min" data-coach="depth:new"><button class="hs-coach-tab" aria-label="Show Depth ' + n + ' of 20">Depth ' + n + ' of 20<i class="hs-coach-new"></i></button></p>';
          const boxOpen = document.createElement('div'), boxShut = document.createElement('div');
          placeCoach(boxOpen, open(1));
          const was = boxOpen.querySelector('.hs-pointer');
          placeCoach(boxOpen, open(5));
          placeCoach(boxShut, shut(1));
          const wasShut = boxShut.querySelector('.hs-pointer'), tab = wasShut.querySelector('.hs-coach-tab');
          placeCoach(boxShut, shut(5));
          return { same: box.querySelector('.hs-pointer') === first, one: box.children.length === 1, words: first.querySelector('.hs-coach-text').textContent,
            title: boxOpen.querySelector('.hs-pointer') === was ? was.querySelector('b').textContent + ' | ' + was.querySelector('.hs-coach-min').getAttribute('aria-label') : 'redrawn',
            tab: boxShut.querySelector('.hs-pointer') === wasShut ? tab.textContent + ' | ' + tab.getAttribute('aria-label') + ' | ' + !!tab.querySelector('.hs-coach-new') : 'redrawn' };
        });
        if (!coachNow.same || !coachNow.one || coachNow.words !== 'You have 6 left.') fails.push('AW-71 the same card over a new number reads ' + JSON.stringify(coachNow));
        if (coachNow.title !== 'Depth 5 of 20 | Minimize Depth 5 of 20' || coachNow.tab !== 'Depth 5 of 20 | Show Depth 5 of 20 | true') {
          fails.push('AW-71 the same card over a new title reads ' + JSON.stringify(coachNow));
        }
        /* AW-72 A RING STANDS CLEAR OF THE ANSWER LINE (door panel 2026-11-04, a phone's Services: the next Bless behind "Blessing I is yours."). */
        const clear = await page.evaluate(async () => {
          const { revealInWindow } = await import(location.origin + '/src/shell/widgets/bits.js');
          const win = document.createElement('div'); win.setAttribute('data-hs-win', 'x');
          win.innerHTML = '<div class="box" style="overflow:auto;height:200px"><div style="height:150px"></div><button style="height:40px;display:block">Bless</button><div style="height:300px"></div>'
            + '<p class="hh-intent-msg" style="position:sticky;bottom:0;margin:0;height:40px">Said.</p></div>';
          document.body.append(win);
          const b = win.querySelector('button');
          revealInWindow(b);
          const out = { press: Math.round(b.getBoundingClientRect().bottom), line: Math.round(win.querySelector('.hh-intent-msg').getBoundingClientRect().top) };
          win.remove();
          return out;
        });
        if (clear.press > clear.line) fails.push('AW-72 a ring landed under the answer line: ' + JSON.stringify(clear));
        /* AW-114 THE TASK A TIP NAMES IS BROUGHT INTO VIEW (Tyler 2026-12-26, 1366x768: the Rat King's Take lay under the fold of the Task Board), also while the
           board is still filling, and never against the player's own scroll */
        const lands = await page.evaluate(async () => {
          const { ringCoach } = await import(location.origin + '/src/shell/launcher-coach.js');
          const win = document.createElement('div'); win.setAttribute('data-hs-win', 'tally');
          win.innerHTML = '<div class="box" style="overflow:auto;height:200px"><div class="over" style="height:300px"></div><button style="height:40px;display:block">Take</button><div style="height:600px"></div></div>';
          document.body.append(win);
          const box = win.querySelector('.box'), b = win.querySelector('button'), card = { id: 'sewer_task', door: true, rings: ['[data-hs-win="tally"] button'] };
          const ctx = { wm: { isOpen: (id) => id === 'tally' } }, ring = () => { ringCoach(ctx, card, [win]); const w = box.getBoundingClientRect(), t = b.getBoundingClientRect(); return t.top >= w.top && t.bottom <= w.bottom; };
          const out = { opened: ring() };
          win.querySelector('.over').style.height = '700px';
          out.filled = ring();
          box.scrollTop = 0;
          out.theirs = !ring() && box.scrollTop === 0;
          win.remove();
          /* a report stays at its top, but a press just under its edge comes up (played 2026-12-30: Equip All behind the foot at 1280x593) */
          for (const [name, px] of [['edge', 200], ['deep', 420]]) {
            const w2 = document.createElement('div'); w2.setAttribute('data-hs-win', 'hunt-summary');
            w2.innerHTML = '<div class="box" style="overflow:auto;height:200px"><div style="height:' + px + 'px"></div><button style="height:40px;display:block">Equip All</button><div style="height:600px"></div></div>';
            document.body.append(w2);
            ringCoach({ wm: { isOpen: (id) => id === 'hunt-summary' } }, { id: 'talent_point', door: true, rings: ['[data-hs-win="hunt-summary"] button'] }, [w2]);
            out[name] = Math.round(w2.querySelector('.box').scrollTop);
            w2.remove();
          }
          return out;
        });
        if (!(lands.edge >= 40) || lands.deep !== 0) fails.push('AW-114 a report\'s press just under its edge, and one far down: ' + JSON.stringify(lands));
        if (!lands.opened || !lands.filled || !lands.theirs) fails.push('AW-114 a tip\'s task under the fold of its window: ' + JSON.stringify(lands));
      }
      if (errors.length) fails.push('AW-67 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('AW-106', 'AW-107', 'AW-108', 'AW-109')) { // AW-106 a card that reports opens at its top, AW-107 a press and its question, AW-108 the plates clear the bar's panel: one hero, home in town
      const home = (e) => {
        e.state = Object.assign({}, e.state, { level_xp: LEVEL_5_XP });
        for (const id of ['bronze_sword', 'steel_sword', 'iron_helm', 'iron_platebody', 'shortbow']) delete e.inventory[id];
        e.hunt_settings = Object.assign({}, e.hunt_settings, { slots: [], bar: [] });
        e.party = null;
        e.time_blocks = { hunt: { kind: 'hunt', available: true, why: null, ms: 0, max_ms: 36000000, ceiling_ms: 50400000, block_ms: 7200000, price: 1400, n: 1, bought: 0, per_day: 2, level: 10 } };
      };
      const { ctx, page, s, errors, up } = await open({ viewport: { width: 1280, height: 480 }, mutateEnv: home, residue: { coach: { read: ['bar_intro'] } } });
      if (!up) fails.push('AW-106 the page did not mount');
      else {
        s.env.hunt = Object.assign({}, s.env.hunt, { ended: true, session: { end_reason: 'left', ended_at: '2026-10-25T00:20:00Z', phase: 'ended' } });
        s.env.state = Object.assign({}, s.env.state, { active_kind: 'idle', active_id: null });
        await pushEnvelope(page, s);
        await wait(page, () => document.querySelector('[data-hs-win="hunt-summary"] [data-coach-ring]'), null, 4000);
        await page.waitForTimeout(400);
        const top = await page.evaluate(() => {
          const w = document.querySelector('[data-hs-win="hunt-summary"]'), b = w && w.querySelector('[data-hs-body]'), ring = w && w.querySelector('[data-coach-ring]');
          if (!ring) return null;
          const at = ring.getBoundingClientRect(), box = b.getBoundingClientRect(), foot = w.querySelector('.hsum-foot').getBoundingClientRect(), title = w.querySelector('.hsum-title').getBoundingClientRect();
          return { scrolled: b.scrollTop, under: at.bottom > box.bottom, at: [at.top, at.bottom, box.bottom, foot.top].map(Math.round), title: title.top >= box.top && title.bottom <= foot.top };
        });
        if (!top || !top.under) fails.push('AW-106 CONTROL: no coach ring under the fold of the end card: ' + JSON.stringify(top));
        else if (top.scrolled !== 0 || !top.title) fails.push('AW-106 the end card opened scrolled ' + top.scrolled + ' px to the coach\'s row, its title ' + (top.title ? 'in' : 'out of') + ' view');

        /* AW-108, on the same screen with the summary still open: an alert (a party invite) and the players online under the bar's stamina panel */
        await page.setViewportSize({ width: 1440, height: 900 });
        s.env.party_invites = [{ id: '0b1e5a7c-0000-4000-8000-000000000006', from: 'Bramwell', hunt: 'mill_cellar' }];
        await pushEnvelope(page, s);
        await wait(page, () => document.querySelector('.hw-alert-do'), null, 4000);
        await page.waitForTimeout(500);
        const plates = () => page.evaluate(() => {
          const rect = (q) => { const e = document.querySelector(q); if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
          const b = document.querySelector('.hb-buy.is-on'), on = new Set();
          if (b) { const q = b.getBoundingClientRect(); for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const e = document.elementFromPoint(q.left + q.width * i / 14, q.top + q.height * j / 14); if (e && !b.contains(e)) on.add(e.className || e.tagName); } }
          return { buy: b ? rect('.hb-buy.is-on') : null, alert: rect('[data-hs-widget="alerts"] .hw-alert-list'), online: rect('.hs-online'), on: [...on] };
        });
        const shut = await plates();
        await page.evaluate(() => document.querySelector('.hb-stam-buy').click());
        await wait(page, () => document.querySelector('.hb-buy.is-on'), null, 3000);
        await page.waitForTimeout(500);
        const opened = await plates();
        const lay = (p, q) => !!p && !!q && p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
        if (!opened.buy || !(lay(shut.alert, opened.buy) || lay(shut.online, opened.buy))) fails.push('AW-108 CONTROL: no plate stood where the stamina panel opens: ' + JSON.stringify({ shut, opened }));
        if (opened.on.length || lay(opened.alert, opened.buy) || lay(opened.online, opened.buy)) fails.push('AW-108 on the open stamina panel lies ' + JSON.stringify(opened));
        await page.evaluate(() => document.querySelector('.hb-stam-buy').click());
        await page.waitForTimeout(500);
        const back = await plates();
        if (JSON.stringify([back.alert, back.online]) !== JSON.stringify([shut.alert, shut.online])) fails.push('AW-108 the panel shut, the plates stand ' + JSON.stringify(back) + ', not ' + JSON.stringify(shut));

        /* AW-107 the real card in a short frame: its presses, pressed as they peek over the foot */
        const asked = await page.evaluate(async () => {
          const AW = await import('/src/shell/windows/away.js');
          const far = 'krells_hold', sid = '5d1c0f2e-0000-4000-8000-0000000000f1';
          const heroAt = (slot, name) => { const sections = { hunt: { session_id: sid, hunt_id: far, ended: true, hero: {}, session: { id: sid, hunt: far, end_reason: 'left', preset: 0, phase: 'ended' } }, level: { xp: 900, level: 6, into: 1, need: 99 }, name };
            return { slot, status: 'open', record: { residue: {} }, read: (k) => sections[k], timeline: null, serverNow: () => Date.now(), async load() {}, setResidue() {}, restartHunt: async () => ({ ok: false, error: 'network' }) }; };
          const all = [heroAt(1, 'Bevis'), heroAt(2, 'Corra')];
          const list = all.map((cs) => ({ key: 'a' + cs.slot, slot: cs.slot, kind: 'away', session: sid, action: 'show', button: 'See the hunt', msg: '', pending: false, at: 0, ended: true, said: '', facts: { name: cs.read('name'), hunt: far, idle: true, place: 'x', gone: 3600000 } }));
          const plan = { ok: true, go: 2, gold: 0, heroes: all.map((cs) => ({ slot: cs.slot, state: 'go', name: cs.read('name'), hunt: far })) };
          const account = { characters: () => all, character: (n) => all.find((o) => o.slot === n) || null, lastRoster: () => [], server: { rpc: async () => ({ ok: true, body: plan }) } };
          const ctx = { doc: document, glyphs: {}, character: all[0], account, peers: () => all, now: () => Date.now(), isPhone: () => false, show() {}, goTo() {},
            alerts: { list: () => list, mark() {}, dismiss() {}, subscribe: () => () => {} }, wm: { isOpen: (id) => id === 'away', openIds: () => ['away'], open() {}, close() {}, subscribe: () => () => {} } };
          const host = document.createElement('div');
          host.className = 'hs-shell'; host.style.cssText = 'position:fixed;left:200px;top:60px;width:420px;height:320px;z-index:999';
          host.innerHTML = '<section class="hs-win" data-hs-win="away" style="position:absolute;inset:0;display:flex;flex-direction:column"><div class="hs-win-body" data-hs-body style="flex:1 1 auto;min-height:0;overflow-y:auto"></div></section>';
          document.body.append(host);
          const body = host.querySelector('[data-hs-body]');
          body.innerHTML = AW.renderAway(ctx); AW.renderAway.patch(body, ctx);
          body.querySelector('.haway-each').open = true;   // the heroes' own presses stand under Details (Tyler 2026-12-07: one press leads)
          const off = AW.renderAway.follow(ctx, () => AW.renderAway.patch(body, ctx));
          await new Promise((ok) => setTimeout(ok, 120));
          const foot = body.querySelector('.haway-foot'), out = [];
          for (const [what, q, m] of [['Carry on', '[data-hs-act="away-carry"]', '.haway-lead-msg'], ['Hunt Again', '.haway-hero:last-child [data-hs-act="away-go"]', '.haway-hero:last-child .haway-msg']]) {
            const b = body.querySelector(q);
            /* it peeks: its lower half is under the foot */
            body.scrollTop += b.getBoundingClientRect().top + 20 - foot.getBoundingClientRect().top;
            AW.renderAway.act(ctx, body, q.includes('carry') ? 'away-carry' : 'away-go', { type: 'click' }, b);
            await new Promise((ok) => setTimeout(ok, 120));
            const p = b.getBoundingClientRect(), l = body.querySelector(m).getBoundingClientRect(), f = foot.getBoundingClientRect(), box = body.getBoundingClientRect();
            const at = document.elementFromPoint(p.left + p.width / 2, p.top + p.height / 2);
            /* ...and as the player scrolls the card back up, the question goes with the card: it never comes to lie over its press (a question
               pinned to the window's foot did, the press sliding under it) */
            const was = body.scrollTop, msgEl = body.querySelector(m);
            let over = null;
            for (let y = was; y >= 0 && !over; y -= 4) {
              body.scrollTop = y;
              const pp = b.getBoundingClientRect(), ll = msgEl.getBoundingClientRect();
              if (ll.top < pp.bottom - 1 && ll.bottom > pp.top + 1) over = { scrollTop: y, press: [pp.top, pp.bottom].map(Math.round), words: [ll.top, ll.bottom].map(Math.round) };
            }
            body.scrollTop = was;
            out.push({ what, reads: b.textContent, words: body.querySelector(m).textContent.length > 0, whole: l.bottom <= Math.min(f.top, box.bottom) + 1 && p.top >= box.top - 1,
              clear: l.top >= p.bottom - 1 || l.bottom <= p.top + 1, hit: !!at && b.contains(at), over, rects: [p.top, p.bottom, l.top, l.bottom, f.top].map(Math.round) });
          }
          off();
          /* AW-109 (the docked card's rise over a short World's bar) left with the docked card: the return is a centred card since 2026-12-07 */
          /* one span in the head for the party, and a hero's own on its line where it is longer */
          const spans = [];
          for (const gone of [[37380000, 37350000], [44160000, 43980000], [37380000, 1800000]]) {
            list.forEach((a, i) => { a.facts.gone = gone[i]; });
            AW.renderAway.patch(body, ctx);
            spans.push([body.querySelector('.haway-gone').textContent, ...Array.from(body.querySelectorAll('.haway-place'), (e) => e.textContent)].join(' | '));
          }
          /* A DAY OF TOWN WORK (qa-mid-1211): the head is the party's span, no hero's job; each job a row, none in Details */
          list.splice(0, list.length, ...all.map((cs, i) => ({ key: 'w' + cs.slot, slot: cs.slot, kind: 'away', work: 'town:job:j' + cs.slot, session: null, action: 'show', button: 'See your hero',
            msg: '', pending: false, at: 0, facts: { name: cs.read('name'), gone: 86460000, body: cs.read('name') + ' at work: Cook Shrimp · Job done', job: 'Cook Shrimp', left: i ? 600000 : null,
              made: i ? null : 292, item: 'Cooked Shrimp', xp: i ? null : 502, trade: 'Cooking' } })));
          AW.renderAway.patch(body, ctx);
          const lead = body.querySelector('.haway-lead'), shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
          const work = [body.querySelector('.haway-gone').textContent, getComputedStyle(body.querySelector('.haway-gone')).fontFamily.includes('Cinzel') ? 'Cinzel' : 'UI', shown(lead) ? lead.textContent : '(none)',
            ...Array.from(body.querySelectorAll('.haway-rows > li'), (li) => Array.from(li.children, (c) => c.textContent).filter(Boolean).join(' / ')),
            Array.from(body.querySelectorAll('.haway-why'), (e) => e.textContent).join('') || '(no job words in Details)'];
          /* a hero no line tells stood idle while the player was away, and the card says so (review 2026-12-31: nine hours lost, and it read "Ready") */
          list.pop();
          const readAs = all[1].read;
          all[1].read = (k) => (k === 'state' ? { active_kind: 'idle' } : readAs(k));
          AW.renderAway.patch(body, ctx);
          const idle = Array.from(body.querySelectorAll('.haway-rows > li'), (li) => Array.from(li.children, (c) => c.textContent).filter(Boolean).join(' / ')).slice(1).join(' | ');
          host.remove();
          return { out, spans, work, idle };
        });
        const SPANS = ['Away 10h 23m | x | x', 'Away 12h 16m | x | x', 'Away 30m | x · Away 10h 23m | x'];
        if (JSON.stringify(asked.spans) !== JSON.stringify(SPANS)) fails.push('AW-109 the spans read ' + JSON.stringify(asked.spans));
        const WORK = ['Away 24h 1m', 'UI', '(none)', 'Bevis / Cook Shrimp. Finished with 292 Cooked Shrimp and 502 Cooking XP.', 'Corra / Cook Shrimp. Time Remaining: 10m', '(no job words in Details)'];
        if (JSON.stringify(asked.work) !== JSON.stringify(WORK)) fails.push('AW-109 a day of town work reads ' + JSON.stringify(asked.work));
        if (asked.idle !== 'Corra / Idle in Town') fails.push('AW-109 a hero idle in town reads ' + JSON.stringify(asked.idle));
        for (const a of asked.out) {
          if (a.reads !== 'Enter Anyway' || !a.words) fails.push('AW-107 CONTROL: ' + a.what + ' asked nothing: ' + JSON.stringify(a));
          else if (!a.clear || !a.hit || !a.whole) fails.push('AW-107 ' + a.what + '\'s question covers its press or is cut: ' + JSON.stringify(a));
          else if (a.over) fails.push('AW-107 ' + a.what + '\'s question lies over its press as the card scrolls back up: ' + JSON.stringify(a.over));
        }
        if (errors.length) fails.push('AW-106 console errors: ' + errors.slice(0, 2).join(' | '));
      }
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['AW-109 a hero idle all night is not told', 'src/shell/windows/away.js', 'own)).concat(stood), {', 'own)), {'],
  /* fast-forward round 3: the Shop sells a Rare */
  ['AW-112 the Sell tab lists no Rares', 'src/shell/windows/shop.js', '  patchPieceSales(root, st, ctx, sales);\n', ''],
  ['AW-112 a worn or listed Rare is offered for sale', 'src/shell/windows/shop.js', 'freePiecesOf(cs).map((p) => ({ piece: p,', 'sec.pieces.map((p) => ({ piece: p,'],
  ['AW-112 a Rare sells on its first press', 'src/shell/windows/shop.js', '    sc.confirm = s && !s.why ? { piece: s.piece.id, total: s.price } : null;\n', '    if (s && !s.why) sellPiece(ctx.account, cs, s.piece);\n'],
  ['AW-112 the Sell names a price of its own', 'src/shell/windows/shop.js', 'return { left: sec.sellLeft, pieces: freePiecesOf(cs).map((p) => ({ piece: p, price: p.sell,', 'return { left: sec.sellLeft, pieces: freePiecesOf(cs).map((p) => ({ piece: p, price: p.sell + 1,'],
  ['AW-112 the day\'s sales spent, a Rare still sells', 'src/shell/windows/shop.js', "sec.sellLeft <= 0 ? t('bag.piece_sales_spent') : null", 'null'],
  /* QA pass 11 B */
  ['AW-106 the coach scrolls the end card to its row', 'src/shell/launcher-coach.js', 'target && !onReport(target) ? LANDED', 'target ? LANDED'],
  ['AW-107 the question sticks over its press', 'src/styles/summary.css', '.haway .hh-intent-msg:not(:empty) { position: static; }\n', ''],
  ['AW-109 the head says the longest absence, not the player\'s', 'src/shell/return-report.js', 'return most - least < ONE_SPAN_MS ? most : least;', 'return most;'],
  ['AW-109 no line says its own span', 'src/shell/windows/away.js', "[b.place, goneOf(a) - one >= ONE_SPAN_MS ? awayFor(goneOf(a)) : '']", '[b.place]'],
  ['AW-109 stamps a few minutes apart read as two absences', 'src/shell/away-recap.js', 'const ONE_SPAN_MS = STAMP_EVERY_MS + LEAVE_EVERY_MS;', 'const ONE_SPAN_MS = 60000;'],
  ['AW-109 a day of town work heads the card with one hero\'s job (qa-mid-1211)', 'src/shell/away-party.js', "  if (!hunts.length) return '';", "  if (!hunts.length) { const w = (list || []).find((a) => a && a.work); return w ? w.facts.body : ''; }"],
  ['AW-109 the jobs are no rows, each job said under Details (qa-mid-1211)', 'src/shell/windows/away.js', "text(li.querySelector('.haway-why'), a.work || shared || b.yardOver ? '' : b.why);", "text(li.querySelector('.haway-why'), shared ? '' : b.why); prop(root.querySelector('.haway-rows'), 'hidden', true);"],
  ['AW-109 the head is set in Cinzel again (qa-mid-1211)', 'src/styles/summary.css', '.haway-gone { margin: 2px 2px 10px; font-weight: 700;', '.haway-gone { margin: 2px 2px 10px; font-family: var(--f-display); font-weight: 700;'],
  ['AW-107 the question lands under the foot', 'src/shell/windows/away.js', '  showAnswer(body);\n', ''],
  ['AW-108 a plate lies on the stamina panel', 'src/shell/hud-room.js', 'return panels.concat(opened, windowsUp()', 'return panels.concat(windowsUp()'],
  ['AW-108 the plates never hear the panel open', 'src/shell/shell.js', ' for (const p of el.querySelectorAll(BAR_PANELS)) sized.ro.observe(p); }', ' }'],
  ['AW-103 the foot stands beside the doll again', 'src/styles/windows.css', '[data-hs-win="inventory"] .hw-inv > .hw-inv-cols { flex: 1 1 auto; min-height: 0; }', '[data-hs-win="inventory"] .hw-inv > .hw-inv-cols { flex: 1 1 auto; min-height: 0; flex-wrap: wrap; } [data-hs-win="inventory"] .hw-inv > .hw-inv-foot { order: -1; }'],
  ['AW-62 the foot scrolls off', 'src/styles/windows.css', '.hs-win[data-hs-win="inventory"] .hs-win-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }\n', ''],
  ['AW-66 "Setting out." outlives its hunt', 'src/shell/windows/hunt-summary.js', "  if (sc.huntNow !== huntNow) { if (!sc.pending) sc.msg = ''; sc.huntNow = huntNow; }\n", ''],
  ['AW-66 the summary\'s answer lies on its presses', 'src/styles/windows.css', '.hs-win .hsum-foot > .hh-intent-msg:not(:empty) { position: static; }\n', '.hs-win .hsum-foot > .hh-intent-msg:not(:empty) { position: absolute; top: 0; pointer-events: none; }\n'],
  ['AW-66 the summary\'s presses sit under the fold', 'src/styles/summary.css', '.hsum-foot { position: sticky; bottom: -12px; z-index: 2;', '.hsum-foot {'],
  ['AW-66 the numbers read on under the summary\'s presses', 'src/styles/summary.css', 'position: sticky; bottom: -12px;', 'position: sticky; bottom: 0;'],
  ['AW-67 the Shop\'s last row reads on above its tabs', 'src/styles/windows.css', 'position: sticky; top: -10px; margin-top: -10px; padding-top: 10px;', 'position: sticky; top: 0;'],
  ['AW-67 a Shop tab keeps the last tab\'s scroll', 'src/shell/windows/shop.js', "sc.wear = false; body.scrollTop = 0; for (const p of body.querySelectorAll('.hw-pane')) p.scrollTop = 0; repaint(); return true; }", "sc.wear = false; repaint(); return true; }"],
  ['AW-74 a seed the land cannot grow yet is sold with no word', 'src/shell/windows/shop.js', "need: need ? ', ' + need : ''", "need: ''"],
  /* lane/next-buy (AW-111, 12-targets 26.5 SG-1): the Shop names the goal */
  ['AW-111 the Buy tab names no goal', 'src/shell/windows/shop.js', '  patchGoals(root, st, ctx);\n', ''],
  ['AW-111 a goal\'s Show opens nothing', 'src/shell/windows/shop.js', " else attr(b, 'data-hs-goto', gotoKey(targetOf(g.place)));", ''],
  ['AW-114 a report\'s press stays under its foot', 'src/shell/launcher-coach.js', ' && underFloor(el) > 72', ''],
  ['AW-114 a tip\'s task stays under the fold', 'src/shell/launcher-coach.js', 'if (land && Date.now() < land.ends) { revealInWindow(target);', 'if (land && Date.now() < land.ends) {'],
  ['AW-114 the list is pulled back from the player', 'src/shell/launcher-coach.js', 'if (land && scrollOf(target) !== land.at) land.ends = 0;', ''],
  ['AW-72 a ring lands under the answer line', 'src/shell/press-ack.js', 'return { box: p, top: b.top, floor };', 'return { box: p, top: b.top, floor: b.bottom };'],
  ['AW-66 the summary\'s presses lie on a phone\'s numbers', 'src/styles/summary.css', '  .hsum-card.is-on { display: flex; flex-direction: column; }\n', ''],
  ['AW-105b Recruit your party falls under the fold behind a greyed Hunt Again (art review #2)', 'src/shell/windows/hunt-summary.js', "const way = !home && (town.primary === 'ground' || town.primary === 'party') ? town.steps.find((s) => s.id === town.primary) : null;", "const way = town.primary === 'ground' ? town.steps.find((s) => s.id === town.primary) : null;"],
  ['AW-71 the same card keeps its first number', 'src/shell/launcher-coach.js', '  else if (key) sameCardWords(have, html);\n', ''],
  ['AW-71 the same card keeps its first title (play-fix-state 2026-11-28)', 'src/shell/launcher-coach.js', '  if (head && headNow && head.textContent !== headNow.textContent) head.textContent = headNow.textContent;\n', ''],
  ['AW-71 the folded card keeps its first title', 'src/shell/launcher-coach.js', '  if (tab && tabNow && tab.data !== tabNow.data) tab.data = tabNow.data;\n', ''],
  /* ('AW-67 the stack on the fire is refused in words' retired with the fuel runs, lane/cloud-retire-flame-skill 2026-12-05) */
  ['AW-67 the card reads as a purse', 'src/data/text/heroes.js', "  bag_worth: 'Inventory Value {gold}',", "  bag_worth: 'Value {gold}',"],
  ['AW-67 the press in hand stays under the answer', 'src/shell/windows/inventory/index.js', '  if (over > 0) col.scrollTop += over + 4;\n', ''],
  ['AW-67 the column fights the player', 'src/shell/windows/inventory/index.js', '  if (st.sc.clearSig === sig) return;\n', ''],
  ['AW-67 the Shop\'s tabs slice', 'src/styles/windows.css', '.hw-shop > .hw-tabs { position: sticky; top: -10px; margin-top: -10px; padding-top: 10px; z-index: 1; background: var(--bg-1); }\n', ''],
  /* lane/b-back-in-town (AW-78): one gold press on the way home */
  /* the loot list cut as one row of three lists: no class order can do it since window-fit.js looks into a list (PART), which tests/alpha-windows-frame.mjs's AW-93 mutant proves */
  ['AW-78 the steps home stand under Top loot again', 'src/styles/summary.css', '.hsum-town.is-on { display: block; }', '.hsum-town.is-on { display: block; }\n.hsum-card.is-on { display: flex; flex-direction: column; }\n.hsum-card > * { order: 1; }\n.hsum-card > .hsum-town { order: 2; }'],
  ['AW-78 Hunt Again stays gold beside an open step', 'src/shell/windows/hunt-summary.js', "cls(go, 'is-primary', town.primary === 'again' && !barred);", "cls(go, 'is-primary', !barred);"],
  ['AW-78 the coach takes the gold press again', 'src/shell/windows/hunt-summary.js', '<button type="button" class="hh-tool is-link" data-hs-act="coach-next" hidden>', '<button type="button" class="hh-tool is-primary" data-hs-act="coach-next" hidden>'],
  ['AW-78 a step pressed never reads Done', 'src/shell/windows/hunt-summary.js', 'const mark = (r) => { if (r && (r.ok || r.moved > 0)) {', 'const mark = (r) => { if (false) {'],
  /* audit 2026-11-19 L2 (AW-105): the outgrown card leads with Go to the next ground, in view on a phone too */
  ['AW-105 the outgrown card leads with a greyed Hunt Again again', 'src/shell/windows/hunt-summary.js', "    const way = !home && (town.primary === 'ground' || town.primary === 'party') ? town.steps.find((s) => s.id === town.primary) : null;", '    const way = null;'],
  ['AW-105c a friend\'s card offers Hunt Again on the ground both outgrew', 'src/shell/windows/hunt-summary.js', "else prop(go, 'hidden', !!cur.live || (!!way && !town.beside) || follows || home || treesWait(cs));", "else prop(go, 'hidden', !!cur.live || (!!way && !town.beside) || home || treesWait(cs));"],
  ['AW-105c a hero in a party is told to recruit one', 'src/shell/after-hunt.js', "if (next === 'away.next_outgrown' && h.partied)", 'if (false)'],
  ['AW-105 a phone stacks the Go to press under the steps', 'src/styles/summary.css', '  .hsum-card.is-onward > .hsum-foot { order: 0; position: sticky;', '  .hsum-card.is-onward > .hsum-foot { order: 1; position: static;'],
  ['AW-78 the steps are not the newest card\'s', 'src/shell/windows/hunt-summary.js', "cur === list[0] && !huntOpen ? townIn(ctx, cs, sc, cur.id) : { steps: [], primary: 'again' }", "{ steps: [], primary: 'again' }"],
  ['AW-78 the return card rings the Shop, never the summary\'s row', 'src/data/hunt-tutorial.js', "      hooks: ['[data-hs-win=\"hunt-summary\"] [data-hs-act=\"town\"][data-step=\"sell\"]',\n        '[data-hs-win=\"shop\"] .hw-tab[data-tab=\"sell\"]',", "      hooks: ['[data-hs-win=\"shop\"] .hw-tab[data-tab=\"sell\"]',"],
  /* ('Bury debits the bag before the server answers' and 'the Burying line ignores the server pointer' retired with the fuel runs: the
     bag's Burn all and its Burying line left bury.js with them, lane/cloud-retire-flame-skill; re-read by lane/sig-flame, GitHub 47617974531) */
  ['a new player gets no pointer to Hunts', 'src/shell/launcher.js', "+ (ctx.hud && ctx.hud.isShown('hunt-topbar') ? '' : pointerFor(ctx)) + '</nav>'", "+ '</nav>'"],
  ['coach: the card leaves when its window opens (AW-17b, playtest 2026-10-24)', 'src/shell/coach-ring.js', "placeCoach(slot, win && slot.parentElement.getAttribute('data-hs-win') === win ? windowCoachHtml(ctx, card) : '');", "placeCoach(slot, '');"],
  ['coach: nothing inside a window is ringed (AW-17b)', 'src/shell/coach-ring.js', 'const ring = ringCoach(ctx, card, roots);', 'const ring = null;'],
  ['coach: the ring is on a control nobody can see (AW-17b)', 'src/shell/launcher-coach.js', "const shown = (el) => el.getClientRects().length > 0 && !el.closest('[hidden]');", 'const shown = () => true;'],
  /* lane/b-tutorial-rings (AW-31): the clean return, the card's next step, the sale in view, Services in the Shop */
  ['coach: the analyzer and the party panel stay in town after the hunt (AW-31)', 'src/shell/shell-hud.js', '    if (!h || !h.ended) return true;\n', '    return true;\n'],
  ['coach: the hunt\'s "has ended" toast shows over its summary (AW-31)', 'src/shell/alerts.js', '    if (c.quiet) return false;\n', ''],
  ['coach: Hunt Again stays the summary\'s main press over the card (AW-31)', 'src/shell/windows/hunt-summary.js', 'const card = huntOpen || way || back || home ? null : heldStep(ctx),', 'const card = null,'],
  ['coach: the sale\'s confirmation sits under the list, out of view (AW-31)', 'src/shell/windows/shop.js', '  if (opening) revealInWindow(cf);\n', ''],
  ['coach: the sale\'s confirmation is never ringed (AW-31)', 'src/shell/windows/shop.js', ' data-coach-hook="sell-confirm"', ''],
  ['coach: R opens nothing once Services left the icon row (AW-31)', 'src/data/shell-windows.js', ", tabKeys: Object.freeze({ r: 'services' }) }),", ' }),'],
  ['coach: "Decide once" rings Bones for the shop (AW-31)', 'src/shell/windows/inventory/grid.js', "attr(sel, 'data-coin', coin.has(l.item) ? '' : null);", "attr(sel, 'data-coin', '');"],
  ['coach: R over the open Shop never switches it to Services (AW-31)', 'src/shell/shell.js', '    for (const id of wm.openIds()) if (wm.wantsTab(id) || wm.wantsFind(id) || wm.wantsCaret(id)) refresh(id);', '    void 0;'],
  ['coach: an ended hunt\'s bar stays over its open summary (AW-31)', 'src/shell/shell-hud.js', " && !wm.isOpen('hunt-summary');", ';'],
  ['AW-25 the page shows the first ground, not the pick', 'src/shell/windows/hunts.js', '  const r = list.find((x) => x.hunt === sc.pick) || null;', '  const r = list[0] || null;'],
  ['AW-29 the pick resets after a hunt', 'src/shell/windows/hunts.js', '  if (followsAdvice(sc) && list.length) {', '  if ((!sc.pick || sc.auto || (h && h.ended)) && list.length) {'],
  ['AW-25b a pick by hand is replaced by the advice', 'src/shell/windows/hunts.js', "    sc.pick = hunt; sc.auto = false; sc.msg = ''; sc.paged = true; sc.chartRegion = null; repage();", "    sc.pick = hunt; sc.msg = ''; sc.paged = true; sc.chartRegion = null; repage();"],
];

const COMPANION = {
  /* today's Shop: the confirmation after the list AND no reveal (either alone keeps it in view) */
  'coach: the sale\'s confirmation sits under the list, out of view (AW-31)': ['src/shell/windows/shop.js',
    `    + '<div class="hw-sell-ask"><div class="hw-confirm" role="alertdialog" aria-label="' + t('town.confirm_the_sale') + '"><p class="hw-confirm-q"></p><p class="hw-confirm-note"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="confirm-yes" data-coach-hook="sell-confirm"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="confirm-no">' + t('controls.cancel') + '</button></div></div></div>'
    + '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="sell-loot"></button><button type="button" class="hh-tool" data-hs-act="sell-spare" hidden></button><p class="hs-note hw-sell-spare-say" hidden></p></div>' + moreHtml('<ul class="hw-sell-note"></ul>', 'hw-sell-more')
    + '<ul class="hw-ledger hw-sell-list"></ul><p class="hh-empty hw-sell-none">' + t('town.nothing_to_sell') + '</p></section>'`,
    `    + '<div class="hw-tools"><button type="button" class="hh-tool" data-hs-act="sell-loot"></button><button type="button" class="hh-tool" data-hs-act="sell-spare" hidden></button><p class="hs-note hw-sell-spare-say" hidden></p></div>' + moreHtml('<ul class="hw-sell-note"></ul>', 'hw-sell-more')
    + '<ul class="hw-ledger hw-sell-list"></ul><p class="hh-empty hw-sell-none">' + t('town.nothing_to_sell') + '</p>'
    + '<div class="hw-sell-ask"><div class="hw-confirm" role="alertdialog" aria-label="' + t('town.confirm_the_sale') + '"><p class="hw-confirm-q"></p><p class="hw-confirm-note"></p>'
    + '<div class="hw-confirm-do"><button type="button" class="hw-primary" data-hs-act="confirm-yes" data-coach-hook="sell-confirm"></button>'
    + '<button type="button" class="hh-tool" data-hs-act="confirm-no">' + t('controls.cancel') + '</button></div></div></div></section>'`] };

const GUARD = 'tests/alpha-windows-return.mjs';
/* A mutant whose name starts so is judged by that pure rule function on a planted copy of src (tickerMutant), never the page. */
const JUDGES = {
};

async function main() {
  const g = { guard: GUARD, green: 'one gold press home; the next ground after one outgrown; the next buy; the first Risk pick; a seed says its needs; the clean return; top loot in sight; the summary’s answer is the press’s; nothing lies on the press in hand', pure: null, checks: checks, mutants: MUTANTS, companion: COMPANION, judges: JUDGES };
  if (process.argv.includes('--shard-plan')) return shardPlan(g);
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
