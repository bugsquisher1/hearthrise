#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hunt-ready.mjs — HUNT PREPARATION (src/shell/windows/hunt-ready.js, hunt-ready-hero.js, hunt-ready-pick.js; owner 2026-12-24: "it's not clear who
// i'm viewing", "that prep screen needs a rework", then "i like layout 1"). Played by presses in the real page on a stub server.
//
//   node tests/hunt-ready.mjs                 every rule
//   node tests/hunt-ready.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                           the window in town, in a hunt and at each size
//
//   HR-1  the four heroes side by side, each fact under its own hero: name, Level, Stamina, bag space; whole in the window with nothing to scroll at
//         1440x900 and 1366x768 but the rarer settings, the heroes standing where every line fits; no word cut in three languages; Start Hunt always in view
//   HR-2  a press answers for the hero whose column it stands in: the loadout, the after-hunt choice and the food each send one intent
//         with that hero's seat, and nothing for another
//   HR-3  Food pressed lists the hero's other food: the pick takes the slot's place on the Action Bar and keeps its rule
//   HR-4  "3 Upgrades" lists each piece with what it replaces and gains before anything is worn; Equip Upgrades then equips that hero's
//   HR-5  Set for All sends the choice for every own hero that has another one
//   HR-6  a hero at a job says the job and the time left under its name, and Start Without 1 Hero stands beside Start Hunt
//   HR-7  during a hunt: no Start and no Risk, the after-hunt plan is read-only, the party's lines still answer, a loadout of another weapon type is off
//   HR-8  it opens from Hunts and from Party Settings, Return to Map goes back to the map, and with today's look nothing of it is asked for
//   HR-9  a party with an open place offers the free hero by name there, and an Invite once none is free
//   HR-10 food only Storage holds counts as the hero's: its cell says what the start packs, and no line says None or offers a Withdraw
//   HR-11 each hero's imbuements stand under its own supplies with the hunted hours left, one that does nothing on this ground saying so
//   HR-13 one window starts a hunt: Preparation stands over the map beside the one Depth Limit and Start Hunt, the rarer settings behind More Settings and
//         Details; a new opening starts on the map, and a Depth Limit no plate stands for keeps its number
//   HR-12 the upgrades shown before Start hold what Start hands over from another hero's bag, named, and no press offers what only Start can do
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-71 | Hunt Preparation - four heroes side by side, each press for the hero it stands under, in town and in a hunt
// ci-run: node tests/hunt-ready.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hunt-ready.mjs --mutate
// mutant-anchors: src/shell/windows/hunt-start.js src/shell/windows/hunt-ready.js src/shell/windows/hunt-ready-hero.js src/shell/windows/hunt-ready-pick.js src/shell/windows/hunt-iron-prep.js src/styles/hunt-ready.css
// ════════════════════════════════════════════════════════════════════════
import { openWin, pageRun, plain, mutate, wait } from './_alpha-windows.mjs';
import { tradeJobsFixture } from './_client-harness.mjs';
import { charXpForLevel } from '../src/core/xp.js';

const W = '[data-hs-win="hunts"] ', R = '.rdy ', GROUND = 'coppercap_warrens';
const KIT = [['Fingerguns', 41, 'destruction', 'damage'], ['Pellow', 39, 'staff', 'healer'], ['Shoota', 40, 'bow', 'damage'], ['Ray Holt', 40, 'shield', 'tank']];

/* four own heroes in one party; `now` the ground they hunt, `job` the seat of the one at a job, `seats` how many of them are in the party */
const party = ({ now = null, job = null, seats = 4 } = {}) => (e, slot = 0) => {
  const [name, lv] = KIT[slot] || KIT[0], xp = charXpForLevel(lv);
  if (!now) for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events']) delete e[k]; else e.hunt.hunt_id = now;
  Object.assign(e, { hero_slots: [0, 1, 2, 3], account: { ...e.account, max_concurrent: 4 }, name, gold: 198913, level: { xp, level: lv, into: 10, need: 900 }, skills: { ...e.skills, level: xp } });
  e.state = { ...e.state, level_xp: xp, gold: 198913, bank_cap: 60, ...(now ? {} : { active_kind: 'idle', active_id: null }) };
  e.stamina = { ms: [9, 12, 11.5, 1.5][slot] * 3600e3, at: e.now, max_ms: 12 * 3600e3, hunting: !!now };
  if (slot < seats) e.party = { id: '11111111-1111-4111-8111-111111111111', hunt: now, max: 4, leader_seat: 0, self_seat: slot, leader: 1, self: 1, open: true, leave_together: false, fall_together: false, invited: [],
    members: KIT.slice(0, seats).map(([n, l, weapon, role], i) => ({ seat: i, unit: null, name: n, level: l, weapon, role, hunting: !!now, away: false, hp: 200, hp_max: 220, mana: 50, mana_max: 60, stamina_ms: 9 * 3600e3 })) };
  else delete e.party;
  e.hunt_after = { choice: slot === 2 ? 'train' : 'wait', skill: slot === 2 ? 'melee' : null, grace_s: 60, job: { kind: 'trade_job', id: 'shaft_b0', left: 20 }, now: now ? { session: 's1', choice: slot === 2 ? 'train' : 'wait', skill: slot === 2 ? 'melee' : null } : null, last: null };
  e.company = { wear_upgrades: true, keep_going: false, if_one_falls: 'all_home', heroes: 4 };
  e.danger = { risk: 'steady', limit: 25, held: {}, deepest: {}, deaths: {} };
  e.hunt_settings.gold_floor = 5000;
  const OWN = e.hunt_settings.discipline = 'shield';
  e.hunt_presets = [{ preset: 0, name: 'Hunt', gear: {}, discipline: OWN }, { preset: 1, name: 'Mana train', gear: { weapon: 'iron_sword' }, discipline: OWN }, { preset: 2, name: 'Archer', gear: { weapon: 'short_bow' }, discipline: 'ranged' }];

  if (slot === job) e.trade_jobs = { ...tradeJobsFixture(e.now), job: { id: '33333333-3333-4333-8333-333333333333', recipe: 'chop_normal', count: 10, level: 3, started_at: e.now, ends_at: new Date(Date.parse(e.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false } };
};

/* what the window says, a column an own hero */
const LOOK = (w) => {
  const q = (e, x) => { const n = e && e.querySelector(x); return n && n.getClientRects().length ? n.textContent.trim() : ''; }, root = document.querySelector(w), win = root.closest('.hs-win').getBoundingClientRect(), page = root.querySelector('.rdy-page'), side = root.closest('.hw-hunts');
  const at = (line, i) => root.querySelector(line).children[i], shown = (e) => e.getClientRects().length > 0;
  const words = [...root.querySelectorAll('h3, p, b, i, small, span, button')].filter((e) => shown(e) && !e.closest('.hf-risk') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
  return {
    heroes: [0, 1, 2, 3].map((i) => ({ name: q(at('.rdy-who', i), 'h3'), level: q(at('.rdy-who', i), '.rdy-name > span'), stamina: q(at('.rdy-who', i), '.rdy-st > b'), bag: q(at('.rdy-who', i), '.rdy-bag > b'), work: q(at('.rdy-who', i), '.rdy-work'),
      slot: at('.rdy-sups', i).getAttribute('data-slot'), after: q(at('.rdy-afters', i), '.rdy-lock'), ups: q(at('.rdy-loads', i), '.rdy-ups') })),
    aligned: ['.rdy-loads', '.rdy-sups', '.rdy-afters'].every((l) => [0, 1, 2, 3].every((i) => Math.abs(at(l, i).getBoundingClientRect().left - at('.rdy-who', i).getBoundingClientRect().left) < 1.5)),
    scroll: page.scrollHeight - page.clientHeight, standing: root.querySelectorAll('.rdy-stage canvas').length && shown(root.querySelector('.rdy-stage')),
    start: (() => { const b = side.querySelector('.hw-hunt-enter'), r = b.getBoundingClientRect(); return shown(b) && r.bottom <= win.bottom + 1 && r.bottom <= innerHeight; })(), risk: shown(side.querySelector('.hf-risk')),
    ground: q(side, '.hw-hd-name'), long: words.filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline').map((e) => e.className + ' ' + e.textContent.trim()).slice(0, 5),
  };
};
const MENU = () => { const m = document.querySelector('.hw-menu'); return m && m.getClientRects().length ? [...m.children].map((e) => [...e.childNodes].map((n) => n.textContent.trim()).filter(Boolean).join(' ')) : []; };
/* the stub's answer to the bar and the after-hunt verbs: yes */
const SAYS = { hr_action_set_options: () => ({ ok: true }), hr_hunt_after_set: () => ({ ok: true }) };

/* the long words' scene: a Blessing each and a hero that shoots, so the supplies are four wide */
const BLESS = (e, slot) => { e.blessings = { held: [], permille: 0, free_until: 30, tiers: [{ tier: 1, permille: 500, price: 110, held: false }] }; if (slot === 2) { e.equipment = { ...e.equipment, weapon: 'oak_bow' }; e.hunt_settings.discipline = 'ranged'; } };
/* the words side by side in `row` closer than 4 px */
const NEAR = ([row, word]) => [...document.querySelectorAll(row)].filter((c) => c.getClientRects().length).flatMap((c) => [...c.querySelectorAll(word)].flatMap((e) => { const g = document.createRange(); g.selectNodeContents(e); return [...g.getClientRects()].map((q) => [e.textContent, q, e]); }).sort((a, b) => a[1].left - b[1].left)
  .flatMap(([n, q, e], i, l) => l.slice(0, i).filter(([, p, o]) => o !== e && p.top < q.bottom - 2 && p.bottom > q.top + 2 && q.left - p.right < 4).map(([m, p]) => m + '|' + n + ' ' + (q.left - p.right).toFixed(1))));

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;   // while a rule is written
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async ({ fails, open, shot, runs }) => {
    const show = async (id, o = {}, viewport = { width: 1440, height: 900 }) => {
      const each = (e, slot) => { if (o.pinned) e.now = new Date(Date.parse(e.now) + 1).toISOString();   // the server's clock stands too (_alpha-windows.mjs moves only the first answer's own)
        party(o)(e, slot); if (o.each) o.each(e, slot || 0); };
      const at = await open({ viewport, shippedFonts: true, mutateEnv: (e) => each(e, 0), each, answer: { ...SAYS, ...(o.answer || {}) }, before: async (p) => { if (o.pinned) await p.clock.setFixedTime(Date.now()); if (!o.today) await p.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')); if (o.lang) await p.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), o.lang); } }), { page } = at;
      let ok = at.up && await openWin(page, 'h', 'hunts') && await wait(page, (w) => document.querySelectorAll(w + '[data-hs-act="pick"]').length > 2, W, 30000), step = ok ? '' : 'Hunts';
      if (ok && !o.today) {
        await page.evaluate((s) => document.querySelector(s).click(), W + '[data-hs-act="pick"][data-hunt="' + GROUND + '"]').catch(() => { ok = false; step = 'the ground'; });
        await page.waitForTimeout(300);
        at.read = await page.evaluate(NEAR, [W + '.hd-read', 'i']);   // the ground's Multipliers, on the way
        await page.click(W + '[data-hs-act="to-ready"]').catch(() => { ok = false; step = step || 'the press to Hunt Preparation'; });
        ok = ok && await wait(page, (r) => { const e = document.querySelector(r + '.hp-cell'); return !!e && e.getClientRects().length > 0; }, R, 30000);
        if (!ok) step = step || 'its supplies';
        await page.waitForTimeout(500);
        /* the rarer settings open, as every rule but the closed look's reads them */
        at.shutScroll = ok ? await page.$eval(R + '.rdy-page', (e) => e.scrollHeight - e.clientHeight) : 0;   // as it opens, its rarer settings away
        if (ok && !o.closed) { await page.click(R + '[data-hs-act="prep-more"]').catch(() => { ok = false; step = 'More Settings'; }); await page.waitForTimeout(200); }
      }
      if (!ok) fails.push(id + ' CONTROL: the window did not open at ' + viewport.width + (o.lang ? ' in ' + o.lang : '') + ', stuck at ' + step);
      return Object.assign(at, { ok });
    };
    const done = async (id, { ctx, errors }) => { if (errors.length) fails.push(id + ' console errors: ' + errors.slice(0, 2).join(' | ')); await ctx.close(); };
    /* the intents sent since `from`, reads left out */
    const sent = (s, from) => s.calls.slice(from).filter((c) => /_set|_apply|_options|party|company|start|equip|wear|bank/.test(c.name) && !/view|state_of|load|poll/.test(c.name)).map((c) => c.name + ' ' + JSON.stringify(c.body));
    const settle = async (page, s, from) => { for (let i = 0; i < 40 && !sent(s, from).length; i++) await page.waitForTimeout(100); await page.waitForTimeout(400); return sent(s, from); };
    const col = (line, i) => R + line + ' > :nth-child(' + (i + 1) + ') ';

    const only = (id, what, got, want) => { if (got.length !== 1 || !want.test(got[0])) fails.push(id + ' ' + what + ' sent ' + JSON.stringify(got)); };

    if (runs('HR-1')) await Promise.all([[1440, 900], [1366, 768], [1366, 768, 'pt-BR'], [1366, 768, 'pl-PL']].map(async ([width, height, lang]) => {
      const at = ' at ' + width + (lang ? ' in ' + lang : ''), it = await show('HR-1', { lang, pinned: true, closed: true, each: lang && BLESS }, { width, height }), { page } = it;
      if (it.ok) {
        await wait(page, () => document.querySelector('.rdy').classList.contains('is-tall'), null, 5000);   // the heroes stand once the window has its size
        const shut = await page.evaluate(LOOK, '.rdy');
        await shot(page, 'hunt-ready-' + width + '-closed' + (lang ? '-' + lang : ''));
        if (shut.scroll > 1) fails.push('HR-1 the window scrolls by ' + shut.scroll + at);
        if (!lang && !shut.standing) fails.push('HR-1 the heroes do not stand' + at);   // with a Blessing each and the longer words a face takes their place: nothing may scroll
        const past = await page.evaluate((r) => [...document.querySelectorAll(r + '.hp-cell > :not(.ik-sock)')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().right > e.closest('.rdy-at').getBoundingClientRect().right + 1).map((e) => e.textContent), R);
        if (past.length) fails.push('HR-1 what a supply restores runs off its hero' + at + ': ' + past.join());
        await page.click(R + '[data-hs-act="prep-more"]', { timeout: 6000 }).catch(() => fails.push('HR-1 More Settings takes no press' + at)); await page.waitForTimeout(400);
        const r = await page.evaluate(LOOK, '.rdy');
        await shot(page, 'hunt-ready-' + width + (lang ? '-' + lang : ''));
        /* the page's clock stands still here (pinned), so no minute in town passes before the look, however slow the machine */
        if (!lang && JSON.stringify(r.heroes.map((h) => [h.name, h.level, h.stamina, h.bag, h.slot])) !== JSON.stringify(KIT.map(([n, l], i) => [n, 'Level ' + l, ['9h', '12h', '11h 30m', '1h 30m'][i], '17 / 60', String(i)]))) fails.push('HR-1 the columns read ' + JSON.stringify(r.heroes));
        if (!r.aligned) fails.push('HR-1 a fact stands under another hero' + at);
        if (!r.start || !r.risk) fails.push('HR-1 Start Hunt or the Risk is out of view' + at);
        const near = (await page.evaluate(NEAR, [R + '.hp-cells', '.hp-cell > i'])).concat(it.read);
        if (near.length) fails.push('HR-1 words side by side touch' + at + ': ' + near.slice(0, 3).join(', '));
        if (r.long.length) fails.push('HR-1 words cut' + at + ': ' + r.long.join(' | '));
      }
      await done('HR-1', it);
    }));

    if (runs('HR-2', 'HR-3', 'HR-4', 'HR-5')) {
      const it = await show('HR-2'), { page, s } = it;
      if (it.ok) {
        const go = async (f) => { const from = s.calls.length; await f().catch((e) => fails.push('HR-2 ' + e.message.split('\n')[0])); return settle(page, s, from); };
        only('HR-2', 'the third hero\'s loadout', await go(() => page.selectOption(col('.rdy-loads', 2) + 'select', '1')), /^hr_hunt_preset_apply .*"p_slot":2,"p_preset":1/);
        const boxes = await page.evaluate((w) => [...document.querySelectorAll(w + 'input.hh-num')].filter((e) => e.getClientRects().length && e.labels[0]).map((e) => [e.value, !!e.closest('.rdy-party'), e.labels[0].textContent]), R);
        if (JSON.stringify(boxes) !== '[["5,000",true,"Gold ReserveAll Heroesgp"]]') fails.push('HR-2 the Gold Reserve is one box for the account, in Party Settings: ' + JSON.stringify(boxes));
        only('HR-2', 'the Gold Reserve', await go(async () => { await page.fill(R + '.hw-after-gold input', '7000'); await page.keyboard.press('Tab'); }), /^hr_company_line_set .*"p_line":"gold_reserve","p_value":"7000"/);
        /* a minus and a typing left with Escape save nothing and the saved number stands again; a grouped number is that number (studio screens check, 2027-01-01) */
        const now = () => page.inputValue(R + '.hw-after-gold input'), stood = await now();
        for (const [what, typed, key] of [['-5', '-5', 'Tab'], ['a word', 'abc', 'Tab'], ['a number left with Escape', '123', 'Escape']]) {
          const got = await go(async () => { await page.click(R + '.hw-after-gold input'); await page.fill(R + '.hw-after-gold input', typed); await page.keyboard.press(key); });
          const still = await page.evaluate((r) => !!document.querySelector(r), R + '.hw-after-gold');
          if (got.length || !still || await now() !== stood) fails.push('HR-2 a Gold Reserve of ' + what + ' sent ' + JSON.stringify(got) + ' and reads ' + (still ? await now() : 'nothing: the window shut') + ', was ' + stood);
        }
        only('HR-2', 'a Gold Reserve typed with its comma', await go(async () => { await page.fill(R + '.hw-after-gold input', '9,000'); await page.keyboard.press('Tab'); }), /^hr_company_line_set .*"p_value":"9000"/);
        only('HR-2', 'a Gold Reserve past the most', await go(async () => { await page.fill(R + '.hw-after-gold input', '150000'); await page.keyboard.press('Tab'); }), /^hr_company_line_set .*"p_value":"100000"/);
        only('HR-2', 'the fourth hero\'s after-hunt choice', await go(() => page.selectOption(col('.rdy-afters', 3) + 'select', 'job')), /^hr_hunt_after_set .*"p_slot":3,"p_choice":"job"/);
        /* HR-3 */
        const was = s.env.hunt_settings.slots, eats = (x) => !!x && !!x.action && x.action.type === 'consume';
        await page.click(col('.rdy-sups', 1) + '.hp-cell[data-k="food"]');
        await page.waitForTimeout(200);
        const menu = await page.evaluate(MENU);
        await shot(page, 'hunt-ready-food');
        if (menu[0] !== 'Pellow · Food' || !/^Cooked Shrimp \+\d+ HP 5$/.test(menu[1] || '') || menu.at(-1) !== 'Configure Action') fails.push('HR-3 Food offers ' + JSON.stringify(menu));
        const put = await go(() => page.click('.hw-menu [data-id="cooked_shrimp"]'));
        only('HR-3', 'the picked food', put, /^hr_action_set_options .*"p_slot":1,/);
        const body = (s.calls.filter((c) => c.name === 'hr_action_set_options').at(-1) || { body: { p_opts: {} } }).body.p_opts.slots || [], i = body.findIndex((x) => x && x.action && x.action.id === 'cooked_shrimp');
        const foods = was.map((x, n) => [x, n]).filter(([x]) => eats(x)).map(([, n]) => n);
        if (i < 0 || !foods.includes(i) || body.filter(eats).length !== foods.length || JSON.stringify(body[i].conditions) !== JSON.stringify(was[i].conditions)) fails.push('HR-3 the pick stands at ' + JSON.stringify([i, foods, body[i], was[foods[0]]]));
        /* HR-4 */
        const from = s.calls.length;
        await page.click(col('.rdy-loads', 1) + '.rdy-ups');
        await page.waitForTimeout(200);
        const ups = await page.evaluate(MENU);
        await shot(page, 'hunt-ready-upgrades');
        if (ups[0] !== 'Pellow · Available Upgrades' || !ups.some((x) => /Replaces Iron Sword/.test(x) && /\+\d+ Attack/.test(x)) || ups.length < 5 || sent(s, from).length) fails.push('HR-4 the upgrades read ' + JSON.stringify([ups, sent(s, from)]));
        await page.click('.hw-menu [data-hs-act="equip"]');
        await page.waitForTimeout(600);
        const wore = s.calls.slice(from).filter((c) => /equip|wear/.test(c.name + JSON.stringify(c.body || {})) && c.body);
        if (!wore.length || wore.some((c) => (c.body.p_slot ?? c.body.slot) !== 1)) fails.push('HR-4 Equip Upgrades sent ' + JSON.stringify(wore.map((c) => [c.name, c.body])));
        /* HR-5 */
        const all = await go(async () => { await page.selectOption(R + '.rdy-all', 'job'); await page.waitForTimeout(1500); });
        if (all.map((x) => (/"p_slot":(\d),"p_choice":"job"/.exec(x) || [])[1]).join() !== '0,1,2,3') fails.push('HR-5 Set for All sent ' + JSON.stringify(all));
      }
      await done('HR-2', it);
    }

    if (runs('HR-6')) {
      const it = await show('HR-6', { job: 1 }), { page } = it;
      if (it.ok) {
        const r = await page.evaluate(LOOK, '.rdy'), acts = await page.$$eval(W + '.hw-hd-foot button', (l) => l.filter((b) => b.getClientRects().length).map((b) => b.textContent.trim()));
        await shot(page, 'hunt-ready-working');
        if (!/ · [34]h/.test(r.heroes[1].work) || r.heroes.filter((h) => h.work).length !== 1) fails.push('HR-6 the hero at a job reads ' + JSON.stringify(r.heroes.map((h) => h.work)));
        if (!acts.some((x) => /^Start Without/.test(x)) || !acts.includes('Start Hunt')) fails.push('HR-6 the foot offers ' + JSON.stringify(acts));
      }
      await done('HR-6', it);
    }

    if (runs('HR-7', 'HR-8')) {
      const it = await show('HR-7', { now: GROUND }, { width: 1366, height: 768 }), { page, s } = it;
      if (it.ok) {
        const r = await page.evaluate(LOOK, '.rdy');
        await shot(page, 'hunt-ready-hunting');
        const shut = await page.$eval(W + '.hw-hunt-enter', (b) => b.disabled);
        if (!shut || r.ground !== 'Coppercap Warrens' || it.shutScroll > 1) fails.push('HR-7 during a hunt the window shows ' + JSON.stringify([shut, r.ground, it.shutScroll]));
        if (r.heroes.map((h) => h.after).join('|') !== 'Wait in Town|Wait in Town|Train Melee at the Training Yard|Wait in Town' || await page.$$eval(R + '.rdy-afters select', (l) => l.some((e) => e.getClientRects().length))) fails.push('HR-7 the plan of a running hunt reads ' + JSON.stringify(r.heroes.map((h) => h.after)));
        const off = await page.$$eval(col('.rdy-loads', 0) + 'option', (l) => l.map((o) => o.textContent + (o.disabled ? ' off' : '')));
        if (!/^Hunt,Mana train,Archer · .*bow.* off$/.test(off.join())) fails.push('HR-7 the loadouts of a running hunt read ' + JSON.stringify(off));
        const from = s.calls.length;
        await page.click(R + '[data-hs-act="after-down"][data-value="off"]').catch((e) => fails.push('HR-7 ' + e.message.split('\n')[0]));
        only('HR-7', 'Everyone Returns', await settle(page, s, from), /^hr_party_fall_together_set .*"p_on":true/);
        /* HR-8: from the party's cards */
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
        await page.click('.hp-set-go').catch((e) => fails.push('HR-8 ' + e.message.split('\n')[0]));
        await page.click('.hp-manage [data-hs-act="hunt-ready"]').catch((e) => fails.push('HR-8 ' + e.message.split('\n')[0]));
        if (!(await wait(page, () => { const e = document.querySelector('.rdy .hp-cell'); return !!e && e.getClientRects().length > 0; }, null, 6000))) fails.push('HR-8 Party Settings does not open it');
        await shot(page, 'hunt-ready-from-party');
      }
      await done('HR-7', it);
    }
    if (runs('HR-8')) {
      const it = await show('HR-8'), { page } = it;
      if (it.ok) {
        await page.click(R + '[data-hs-act="prep-shut"]');
        if (!(await wait(page, (w) => { const e = document.querySelector(w + '.hi-map'); return !document.querySelector('.rdy') && !!e && getComputedStyle(e).visibility === 'visible'; }, W, 6000))) fails.push('HR-8 Return to Map does not bring the map back');
      }
      await done('HR-8', it);
      const old = await show('HR-8', { today: true });
      if (old.ok && await old.page.evaluate(() => !!document.querySelector('[data-hs-act="to-ready"]') || performance.getEntriesByType('resource').some((r) => /hunt-ready/.test(r.name)))) fails.push('HR-8 today\'s look has the press or asks for the window');
      await done('HR-8', old);
    }

    if (runs('HR-13')) {
      /* one window to start a hunt (owner 2027-01-01): what stands at once, what waits behind Details and More Settings, and where a new opening starts */
      const seen = () => page.evaluate((w) => { const on = (x) => [...document.querySelectorAll(w + x)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible').length;
        return { start: on('.hw-hunt-enter'), limits: on('.hf-risks'), plates: on('.hf-risk-go'), step: on('.hw-limit-set'), scale: on('.dp-bar') + on('.hd-read') + on('.hd-trip') + on('.hd-guide'), loadouts: on('.rdy-loads'), afters: on('.rdy-afters'), gold: on('.hw-after-gold'), two: on('.hw-after-party'), food: on('.hp-cell[data-k="food"]'), map: on('.hmap-frame'), windows: document.querySelectorAll('.hs-win .hw-hunt-enter').length }; }, W);
      const it = await show('HR-13', { closed: true }), { page } = it;
      if (it.ok) {
        const say = async (what, want) => { const got = await seen(), off = Object.keys(want).filter((k) => got[k] !== want[k]); if (off.length) fails.push('HR-13 ' + what + ': ' + off.map((k) => k + ' ' + got[k] + ', want ' + want[k]).join(', ')); };
        await say('Preparation opens', { start: 1, windows: 1, limits: 1, plates: 3, step: 0, scale: 0, loadouts: 0, afters: 0, gold: 0, two: 2, food: 4, map: 0 });
        await page.click(R + '[data-hs-act="prep-more"]'); await page.click(W + '[data-hs-act="depth-open"]'); await page.waitForTimeout(300);
        await say('More Settings and Details', { start: 1, limits: 1, step: 1, scale: 4, loadouts: 1, afters: 1, gold: 1, two: 2 });
        await page.click(W + '[data-hs-act="depth-open"]');
        await page.click(W + '[data-hs-act="to-ready"]'); await page.waitForTimeout(300);
        await say('the press again', { map: 1, food: 0, scale: 0, step: 0 });
        await page.click(W + '[data-hs-act="to-ready"]'); await page.waitForTimeout(300);
        await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        if (!(await openWin(page, 'h', 'hunts'))) fails.push('HR-13 CONTROL: Hunts did not open again');
        await page.waitForTimeout(600);
        await say('a new opening', { map: 1, food: 0 });
      }
      await done('HR-13', it);
      /* a limit no plate stands for keeps its number in view */
      const odd = await show('HR-13', { closed: true, each: (e) => { e.danger.limit = 30; e.danger.deepest = { [GROUND]: 3 }; } });   // a ground never hunted starts at 25 whatever the limit
      if (odd.ok && !(await odd.page.evaluate((w) => { const e = document.querySelector(w + '.hw-limit-set'); return !!e && e.getClientRects().length > 0 && e.querySelector('input').value === '30'; }, W))) fails.push('HR-13 a Depth Limit of 30 is nowhere to read');
      await done('HR-13', odd);
    }
    if (runs('HR-9')) {
      const read = (page) => page.$$eval(R + '.rdy-who .is-open', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
      const it = await show('HR-9', { seats: 3 }), { page, s } = it;
      if (it.ok) {
        const says = await read(page), from = s.calls.length;
        await shot(page, 'hunt-ready-open');
        if (says.length !== 1 || !/^Open Spot Bring Ray Holt$/.test(says[0])) fails.push('HR-9 the open place reads ' + JSON.stringify(says));
        await page.click(R + '.rdy-who [data-hs-act="bring"]').catch((e) => fails.push('HR-9 ' + e.message.split('\n')[0]));
        const went = await settle(page, s, from);
        if (!went.some((x) => /^hr_hunt_party_invite_own .*"p_other_slot":3/.test(x))) fails.push('HR-9 Bring sent ' + JSON.stringify(went));
      }
      await done('HR-9', it);
    }
    if (runs('HR-10')) {
      /* every food on the bar is Storage's; for the first two heroes the store's stands behind it */
      const eat = (id, count) => ({ usable: true, enabled: true, count, conditions: [], action: { type: 'consume', id } });
      const it = await show('HR-10', { each: (e, slot) => { for (const id of ['cooked_trout', 'cooked_shrimp', 'goldenroot_tea']) delete e.inventory[id]; e.hunt_settings.slots = [eat('cooked_lobster', 149), ...(slot < 2 ? [eat('salted_lobster', null)] : [])].concat(Array.from({ length: 18 }, () => ({ empty: true }))); } }), { page } = it;
      if (it.ok) {
        const r = await page.evaluate((w) => [...document.querySelectorAll(w + '.rdy-sups > .rdy-at')].map((e) => [e.querySelector('.hp-cell[data-k="food"] > small').textContent, [...e.querySelectorAll('.hi-lines > li')].map((l) => l.innerText.replace(/\s+/g, ' ')).join(' | ')]), R);
        if (r.length !== 4 || !r.every(([n, lines]) => n === '149' && !/Food|Lobster|Withdraw/.test(lines))) fails.push('HR-10 food in Storage reads ' + JSON.stringify(r));
      }
      await done('HR-10', it);
    }
    if (runs('HR-11')) {
      /* Might works on every monster; nothing in the Warrens is a Human */
      const worn = (imbue, h) => ({ imbue, band: 25, quality: 'plain', ms_left: h * 3600e3 });
      const it = await show('HR-11', { each: (e, slot) => { e.imbues = { worn: slot === 0 ? { weapon: worn('might_1', 12) } : slot === 1 ? { weapon: worn('human_slayer_1', 3) } : {}, fees: {}, wearable: {} }; } }), { page } = it;
      if (it.ok) {
        await shot(page, 'hunt-ready-imbues');
        const r = await page.evaluate((w) => [...document.querySelectorAll(w + '.rdy-sups > .rdy-at')].map((e) => [...e.querySelectorAll('.rdy-imbs > li')].map((l) => [l.children[0].textContent, l.children[1].textContent, l.getAttribute('data-tone') || ''].join(' | ')).join()), R);
        if (r.join(' / ') !== 'Might I | 12h |  / Human Slayer I | 3h, does nothing here | warn /  / ') fails.push('HR-11 the imbuements read ' + JSON.stringify(r));
      }
      await done('HR-11', it);
    }
    if (runs('HR-12')) {
      /* the second hero holds two helms: it wears one at Start, and the leader the other */
      const it = await show('HR-12', { each: (e, slot) => { e.hunt_presets = []; e.inventory = slot === 1 ? { steel_helm: 2 } : {}; } }), { page, s } = it;
      if (it.ok) {
        const says = await page.evaluate((w) => [...document.querySelectorAll(w + '.rdy-ups')].map((b) => (b.hidden ? '' : b.textContent)), R);
        await page.click(col('.rdy-loads', 0) + '.rdy-ups').catch(() => {});
        await page.waitForTimeout(200);
        const menu = await page.evaluate(MENU);
        await shot(page, 'hunt-ready-handed');
        if (says.join() !== '1 Upgrade,1 Upgrade,,' || !/^Steel Helm From Pellow \+/.test(menu.find((x) => /Steel Helm/.test(x)) || '') || menu.includes('Equip Upgrades')) fails.push('HR-12 what Start hands over reads ' + JSON.stringify([says, menu]));
      }
      await done('HR-12', it);
    }
  });
}

const HERO = 'src/shell/windows/hunt-ready-hero.js', WIN = 'src/shell/windows/hunt-ready.js', PICK = 'src/shell/windows/hunt-ready-pick.js';
const MUTANTS = [
  ['HR-1 the bag space is not said', HERO, "prop(bag, 'hidden', !room);", "prop(bag, 'hidden', true);"],
  ['HR-1 the heroes never stand', WIN, "  cls(root, 'is-tall', true);", "  cls(root, 'is-tall', false);"],
  ['HR-1 the page takes the foot out of the window', 'src/styles/hunt-ready.css', 'min-height: 0; overflow: hidden auto;', 'flex-shrink: 0; min-height: 900px; overflow: hidden;'],
  ['HR-2 every press answers for the leader', WIN, "(at && ctx.peers().find((o) => String(o.slot) === at.getAttribute('data-slot'))) || ctx.character", 'ctx.character'],
  ['HR-2 a Gold Reserve past the most goes back to what it was', 'src/shell/prep-draft.js', 'return Math.max(GOLD_FLOOR.min, Math.min(GOLD_FLOOR.max, Math.round(Number(digits))));', 'return Number(digits) > GOLD_FLOOR.max ? null : Math.round(Number(digits));'],
  ['HR-2 a minus is read as no reserve at all', 'src/shell/prep-draft.js', "if (!/^\\d+(\\.\\d+)?$/.test(digits)) return null;", 'if (!Number.isFinite(parseFloat(digits))) return null; if (Number(digits) < 0) return 0;'],
  ['HR-2 Escape saves the half-typed reserve', 'src/shell/windows/hunts.js', "action === 'pick' ? pickByKey(body, ev, el) : keyAfter(shown, action, ev, el)", "action === 'pick' ? pickByKey(body, ev, el) : false"],
  ['HR-1 a Polish word touches the next', 'src/styles/hunt-ready.css', '.hp-cell[data-k="bless"] { grid-column: 1 / -1; }', '.hp-cell[data-k="bless"] { grid-column: auto; }'],
  ['HR-3 the picked food goes on as a new one', PICK, "if (!was || was.action.type !== 'consume') return", 'if (was || !was) return'],
  ['HR-4 the upgrades go on unseen', WIN, 'openUpgrades(ctx, o.h, plan, o.el, o.sc, o.repaint)', 'plan.go()'],
  ['HR-5 Set for All sets one hero', WIN, 'c.options.some((x) => x.value === value); }) : [];', 'c.options.some((x) => x.value === value); }).slice(0, 1) : [];'],
  ['HR-6 a hero at a job says nothing', HERO, "text(el.querySelector('.rdy-work'), work || s.busy || '');", "text(el.querySelector('.rdy-work'), '');"],
  ['HR-7 the running hunt\'s plan can be changed', WIN, 'fill(root, ctx, { cs, hunt, party, peers, seats, own: seats.filter((s) => s.cs).map((s) => s.cs), out,', 'fill(root, ctx, { cs, hunt, party, peers, seats, own: seats.filter((s) => s.cs).map((s) => s.cs), out: false,'],
  ['HR-7 a loadout of another weapon type can be picked', HERO, "prop(o, 'disabled', !!off);", "prop(o, 'disabled', false);"],
  ['HR-8 Party Settings has no way to it', 'src/shell/widgets/iron-party.js', 'if (action === READY) {', 'if (false) {'],
  ['HR-10 food in Storage is offered as a Withdraw', 'src/shell/windows/hunt-iron-prep.js', '(row.more && !(l.take && l.take.length))', 'row.more || (l.take && l.take.length)'],
  ['HR-11 an imbuement that does nothing here says nothing', HERO, 'const idle = idleOn(x.id, v.hunt),', 'const idle = false,'],
  ['HR-12 a piece out of another hero\'s bag goes unsaid', PICK, 'if (!heroes.length || !startsDressed(heroes[0])) return out;', 'return out;'],
  ['HR-13 the rarer settings stand open', 'src/styles/hunt-ready.css', '.rdy.is-in:not(.is-more) :is(', '.rdy.is-in:not(.is-in) :is('],
  ['HR-13 the Depth scale stands open', 'src/shell/windows/hunt-start.js', "cls(det, 'is-deep', phone || !!sc.deep);", "cls(det, 'is-deep', true);"],
  ['HR-13 a new opening is still on Preparation', 'src/shell/windows/hunt-start.js', 'sc.prep = PREP.includes(sc.sent);', 'sc.prep = !!sc.prep || PREP.includes(sc.sent);'],
  ['HR-13 a typed Depth Limit is hidden', 'src/shell/windows/hunt-start.js', '!LIMIT_PLATES.includes(limit)', 'false'],
  ['HR-9 an open place offers nobody', HERO, 'if (bring[at]) does.push(', 'if (false) does.push('],
];

async function main() {
  const g = { guard: 'tests/hunt-ready.mjs', green: 'four heroes side by side in town and in a hunt; each press answers for the hero it stands under; upgrades seen before they are worn; the new look alone asks for it',
    checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
