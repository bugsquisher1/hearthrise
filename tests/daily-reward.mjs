#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/daily-reward.mjs — THE PREMIUM DAILY REWARD (FEED THE HEARTH): ITS WEEK, WHAT THE PAGE READS, AND THE WINDOW A PLAYER CLAIMS FROM (Tyler 2026-12-29).
//
//   DR-1  the server's catalogue is src/data/daily-rewards.js row for row (3593-daily-rewards.sql, whose own §5 plays the claim)
//   DR-2  seven days in order, each a choice of three or more by a flame of the Hearth's own, no two alike; an item of the game at every Level from 1 to 120; day 1 the
//         four bound training weapons; no Gold or Platinum Key (their chests hold weapons of Level 60 and up, and Premium is bought)
//   DR-3  the section: switched off, without Premium or malformed reads null; the 8th is the first again; past the day's end it is ready
//   DR-4  one press is one intent that names the reward it saw; a refusal comes back as one, and a bad number or pick never leaves the page
//   DR-5  Ready Now lists it while one waits: never claimed, never without the section, never during First Steps
//   DR-6  drawn in English, Portuguese and Polish on a computer, a small laptop and a phone: every word whole, inside the window, 12 px or more; the press waits for a
//         choice and sends that choice; the fire takes the choice's flame; claimed, the reward paid stands in the fire with the time to the next, its day burnt in; the wolf pup by the
//         fire with the rewards it has grown by, and at the hero's heels in town (tests/wolf-pup.mjs holds how it walks)
//   DR-7  a gift, never a wage: the dearest choice every day comes to at most 1.5 hours of wage a week at every Level, at book value (a key has none)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-70 | The Premium daily reward - its list, its claim and its window
// ci-run: node tests/daily-reward.mjs
// ci-run: node tools/mutant-gate.mjs node tests/daily-reward.mjs --mutate
// mutant-anchors: src/data/daily-rewards.js src/session/daily-reward.js src/shell/ready-marks.js src/shell/windows/daily.js src/shell/windows/town-iron/brush.js src/shell/windows/town-iron/havora-scene.js src/styles/daily.css src/world/world-boot.js
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { wait, pageRun, plain, mutate, sent } from './_alpha-windows.mjs';
import { ROOT, planted } from './_pure-guard.mjs';

const SQL = await readFile(join(ROOT, 'supabase/migrations/3593-daily-rewards.sql'), 'utf8');
const DAY = 86400000, NOW = 1760702400000, WIN = '[data-hs-win="daily"] ';
const section = (over = {}) => ({ n: 1, ready: true, level: 30, last: null, ends_at: new Date(NOW + DAY / 2).toISOString(), ...over });

function sqlRows() {
  const at = SQL.indexOf('insert into public.hr_daily_rewards ('), from = SQL.indexOf('values', at);
  return [...SQL.slice(from, SQL.indexOf(';', from)).matchAll(/\((\d+), '([a-z]+)', (\d+), '([a-z0-9_]+)', (\d+)\)/g)].map((m) => [+m[1], m[2], +m[3], m[4], +m[5]].join());
}

async function pure(base = ROOT) {
  const fails = [], load = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (id, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(id + ' reads ' + JSON.stringify(got) + ', not ' + JSON.stringify(want)); };
  const D = await load('src/data/daily-rewards.js'), S = await load('src/session/daily-reward.js'), { ITEMS } = await load('src/data/items.js'), R = await load('src/shell/ready-marks.js');
  const rows = D.DAILY_REWARDS.flatMap((r) => r.choices.flatMap((c) => (c.ladder ? D.DAILY_LADDERS[c.ladder] : [c.item]).map((item, step) => [r.day, c.pick, step, item, c.qty].join()))), held = sqlRows();
  const { wage } = await load('src/data/wage.js');
  for (let level = 1; level <= 120; level++) {
    const week = D.DAILY_REWARDS.reduce((n, r) => n + Math.max(...D.dailyGives(r, level).map((g) => ((ITEMS[g.item] || {}).v || 0) * g.qty)), 0), hours = week / wage(level);
    if (!(hours > 0.1 && hours <= 1.5)) { fails.push('DR-7 at Level ' + level + ' the dearest week is ' + hours.toFixed(2) + ' hours of wage'); break; }
  }
  if (held.length < 70) fails.push('DR-1 CONTROL: only ' + held.length + ' rows read from the server file');
  const odd = [...rows.filter((r) => !held.includes(r)), ...held.filter((r) => !rows.includes(r))];
  if (odd.length) fails.push('DR-1 the server and the page differ: ' + odd.slice(0, 4).join(' | '));

  is('DR-2 the days', D.DAILY_REWARDS.map((r) => r.day), Array.from({ length: 7 }, (_, i) => i + 1));
  const { FLAMES } = await load('src/data/hearth.js'), { SHOW_FLAMES } = await load('src/data/gold-sinks.js');
  for (const r of D.DAILY_REWARDS) {
    const by = r.choices.map((c) => c.pick), pays = r.choices.map((c) => c.item || c.ladder);
    if (by.length < 3 || new Set(by).size !== by.length || new Set(pays).size !== pays.length) fails.push('DR-2 day ' + r.day + ' is no choice of three: ' + by + ' / ' + pays);
    for (const f of by) if (!FLAMES[f] && !SHOW_FLAMES[f]) fails.push('DR-2 day ' + r.day + ' burns ' + f + ', no flame of the Hearth');
  }
  is('DR-2 day 1', D.DAILY_REWARDS[0].choices.length, 4);
  for (const r of D.DAILY_REWARDS) for (let lv = 1; lv <= 120; lv++) for (const g of D.dailyGives(r, lv)) {
    const at = 'DR-2 day ' + r.day + ' at Level ' + lv;
    if (!ITEMS[g.item]) fails.push(at + ' pays ' + g.item + ', no item');
    if (/^training_|_12h/.test(g.item) !== (r.day === 1)) fails.push(at + ' pays ' + g.item);
    if (r.day === 1 && !/_12h_bound$/.test(g.item)) fails.push(at + ' pays ' + g.item + ', a training weapon that can be sold');
    if (/key_(gold|platinum)/.test(g.item)) fails.push(at + ' pays ' + g.item);
    if (fails.length > 6) return fails;
  }

  const cs = (daily, more = {}) => ({ slot: 0, status: 'live', record: {}, read: (k) => ({ daily, ...more }[k] ?? null), load: async () => {} });
  is('DR-3 switched off', S.dailyOf(cs(null), NOW), null);
  is('DR-3 no count', S.dailyOf(cs(section({ n: 0 })), NOW), null);
  const last = S.dailyOf(cs(section({ n: 8, ready: false })), NOW);
  is('DR-3 the 8th', [last.n, last.day, last.ready, last.gives.map((g) => g.pick)], [8, 1, false, ['cinnabar', 'borax', 'marsh', 'quicklime']]);
  is('DR-3 past the day', S.dailyOf(cs(section({ ready: false })), NOW + DAY).ready, true);
  is('DR-3 what was paid', S.dailyOf(cs(section({ last: { pick: 'marsh', item: 'tower_key_bronze', qty: 1 } })), NOW).last, { pick: 'marsh', item: 'tower_key_bronze', qty: 1 });

  const calls = [], account = (body) => ({ server: { rpc: async (name, args) => { calls.push([name, args]); return { ok: true, body }; } }, sessions: new Map(), characters: [] });
  is('DR-4 a press', await S.claimDaily(account({ ok: true }), cs(section()), 1, 'marsh'), { ok: true });
  is('DR-4 what it sends', calls.splice(0), [['hr_daily_claim', { p_slot: 0, p_n: 1, p_pick: 'marsh' }]]);
  const no = await S.claimDaily(account({ ok: false, error: 'already_claimed' }), cs(section()), 1, 'marsh');
  is('DR-4 a refusal', [no.ok, no.error, calls.splice(0).length], [false, 'already_claimed', 1]);
  for (const [n, pick] of [[0, 'marsh'], [1.5, 'marsh'], [1, ''], [1, "x'"]]) is('DR-4 a bad press ' + n + pick, [(await S.claimDaily(account({ ok: true }), cs(section()), n, pick)).ok, calls.splice(0).length], [false, 0]);

  const marks = (daily) => { const on = cs(daily, { now: new Date(NOW).toISOString() }); return R.readyOf({ character: on, peers: () => [on], account: null }).some((r) => r.id === 'daily'); };
  is('DR-5 one waits', marks(section()), true);
  is('DR-5 claimed', marks(section({ ready: false })), false);
  is('DR-5 switched off', marks(null), false);
  return fails;
}

const LANGS = {
  en: { light: 'Light the Fire', next: 'Next Reward', day: 'Day 7', pup: 'Wolf Pup' },
  'pt-BR': { light: 'Acender o Fogo', next: 'Próxima Recompensa', day: 'Dia 7', pup: 'Filhote de Lobo' },
  'pl-PL': { light: 'Rozpal ogień', next: 'Następna nagroda', day: 'Dzień 7', pup: 'Wilcze Szczenię' },
};
const read = (page) => page.evaluate((w) => {
  const root = document.querySelector(w + '.dr'), win = document.querySelector(w.trim()).getBoundingClientRect(), range = document.createRange(), q = (s) => root.querySelector(s), plain = (x) => (x || '').replace(/[\s\u00a0]+/g, ' ').trim();
  const leaves = [...root.querySelectorAll('b, .dr-when, button, .dr-pick > span, i')].filter((e) => e.textContent && e.getClientRects().length);
  const cut = leaves.filter((e) => { range.selectNodeContents(e); const x = range.getBoundingClientRect(); return x.left < win.left - 1 || x.right > win.right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'; }).map((e) => e.textContent);
  const go = q('[data-hs-act="daily-claim"]'), shown = (e) => !!e && e.getClientRects().length > 0;
  return { text: plain(root.innerText), go: shown(go), off: go.disabled, days: root.querySelectorAll('.dr-day').length, taken: root.querySelectorAll('.dr-day.is-taken').length, now: plain((q('.dr-day.is-now') || {}).textContent), won: shown(q('.dr-won')) ? plain(q('.dr-won').textContent) : '',
    picks: [...root.querySelectorAll('.dr-pick')].filter(shown).length, fire: q('.dr-fire').getAttribute('data-sig').split(',')[2], drawn: root.querySelectorAll('.dr-fire canvas').length, cut, small: leaves.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.textContent) };
}, WIN);

/* as a player does: the menu, then its line (a computer) or its square (a phone) */
async function openDaily(page, phone) {
  const [menu, line] = phone ? ['.ph-nav[data-win="menu"]', '.ph-cell[data-hs-open="daily"]'] : ['.hs-launchers [data-hs-group="menu"]', '.hs-launch-menu [data-hs-open="daily"]'];
  for (const q of [menu, line]) {
    if (!(await wait(page, (x) => { const e = document.querySelector(x); return !!e && e.getClientRects().length > 0; }, q, 12000))) return false;
    await page.evaluate((x) => document.querySelector(x).click(), q);
  }
  return true;
}

async function drawnRule({ fails, open, shot }) {
  for (const [lang, width, height] of [['en', 1440, 900], ['pt-BR', 1366, 641], ['pl-PL', 1366, 641], ['pt-BR', 844, 390], ['pl-PL', 390, 844]]) {
    const W = LANGS[lang], phone = width < 900, at = 'DR-6 ' + lang + ' ' + width + 'x' + height;
    const o = await open({ viewport: { width, height }, touch: phone, oneHero: true, shippedFonts: true, mutateEnv: (e) => { delete e.hunt; delete e.hunt_analyzer; e.state = { ...e.state, active_kind: 'idle', active_id: null }; e.daily = section({ n: 2 }); e.pup = { slot: 0, stage: 1 }; },
      before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (matchMedia('(pointer: coarse)').matches) localStorage.setItem('hr-phone-look', 'new'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang) });
    const s = o.s;
    s.answer = { hr_daily_claim: (body) => {
      if (body.p_n !== 2 || body.p_pick !== 'marsh') return { ok: false, error: 'bad_reward' };
      s.env.daily = section({ n: 3, ready: false, last: { pick: 'marsh', item: 'fine_temper_salts', qty: 10 } });
      return { ok: true, ...s.next(0) };
    } };
    if (!o.up || !(await openDaily(o.page, phone)) || !(await wait(o.page, (q) => !!document.querySelector(q), WIN + '.dr-day', 12000))) { fails.push(at + ' never opened: ' + o.errors.slice(0, 2).join(' | ')); await o.ctx.close(); continue; }
    const words = (r, list) => { for (const x of list) if (!r.text.toLowerCase().includes(x.toLowerCase())) fails.push(at + ' leaves out ' + x + ': ' + r.text.slice(0, 200)); if (r.cut.length || r.small.length) fails.push(at + ' cuts or shrinks ' + [...r.cut, ...r.small].join(' | ')); };
    let r = await read(o.page);
    words(r, [W.light, W.day, W.pup, '1 / 14']);
    if (r.days !== 7 || r.now !== '2' || r.taken !== 1 || r.picks !== 3 || r.won) fails.push(at + ' shows ' + JSON.stringify([r.days, r.now, r.taken, r.picks, r.won]));
    if (!r.off || r.fire) fails.push(at + ' lights the fire for a reward nobody chose');
    if (!(await wait(o.page, (q) => document.querySelectorAll(q).length > 2, WIN + '.dr-fire canvas', 8000))) fails.push(at + ' draws no fire with the pup by it');
    /* the square lies under the fire wherever the page is opened: with no other town window opened first, its corners were bare black */
    if (!(await o.page.evaluate((q) => { const c = document.querySelector(q); return c.getContext('2d').getImageData(1, c.height - 2, 1, 1).data[3] === 255; }, WIN + '.dr-fire canvas'))) fails.push(at + ' stands the fire over bare black');
    if (lang === 'en' && !(await wait(o.page, () => { const w = window.__world && window.__world.stats().walk; return !!w && w.units.some((u) => u.id === 'pup_1'); }, null, 8000))) fails.push(at + ' has no pup beside the hero in town');
    await o.page.click(WIN + '[data-pick="marsh"]');
    if (!(await wait(o.page, (q) => !document.querySelector(q).disabled, WIN + '[data-hs-act="daily-claim"]', 5000))) { fails.push(at + ' never lets a chosen reward be claimed'); await o.ctx.close(); continue; }
    if ((await read(o.page)).fire !== 'marsh') fails.push(at + ' burns another flame than the one chosen');
    await shot(o.page, 'daily-' + lang + '-' + width);
    await o.page.click(WIN + '[data-hs-act="daily-claim"]');
    if (!(await wait(o.page, (q) => !!document.querySelector(q), WIN + '.dr.is-claimed', 6000))) fails.push(at + ' never reads as claimed');
    const asked = sent(s, 'hr_daily_claim').map((c) => c.body.p_n + ' ' + c.body.p_pick).join();
    if (asked !== '2 marsh') fails.push(at + ' sent ' + asked);
    r = await read(o.page);
    words(r, [W.next, W.pup, '2 / 14']);
    if (r.go || r.picks || r.taken !== 2 || r.now || !/^10 /.test(r.won) || r.fire !== 'marsh') fails.push(at + ' after the claim reads ' + JSON.stringify([r.go, r.picks, r.taken, r.now, r.won, r.fire]));
    if (!(await wait(o.page, (q) => document.querySelectorAll(q).length > 4, WIN + '.dr-fire canvas', 3000))) fails.push(at + ' never flares');
    await shot(o.page, 'daily-' + lang + '-' + width + '-claimed');
    if (o.errors.length) fails.push(at + ' console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

/* DR-8 THE FOUR CHOICES OF THE FIRST DAY ON A LOW PHONE (reviews, 2026-12-31): no name runs into the next, and the line under them says a reward is chosen first */
async function firstDay({ fails, open, shot }) {
  const o = await open({ viewport: { width: 844, height: 390 }, touch: true, oneHero: true, shippedFonts: true, mutateEnv: (e) => { delete e.hunt; delete e.hunt_analyzer; e.state = { ...e.state, active_kind: 'idle', active_id: null }; e.daily = section({ n: 1 }); }, before: (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')) });
  if (!o.up || !(await openDaily(o.page, false)) || !(await wait(o.page, (q) => !!document.querySelector(q), WIN + '.dr-pick', 12000))) fails.push('DR-8 never opened: ' + o.errors.slice(0, 2).join(' | '));
  else {
    const r = await o.page.evaluate((w) => {
      const root = document.querySelector(w + '.dr'), box = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, list = [...root.querySelectorAll('.dr-pick > span:last-child')].map(box);
      const meet = list.some((a, i) => list.slice(i + 1).some((b) => a.left < b.right + 3 && b.left < a.right + 3 && a.top < b.bottom && b.top < a.bottom));
      return { n: list.length, meet, when: root.querySelector('.dr-when').textContent };
    }, WIN);
    await shot(o.page, 'daily-first-844');
    if (r.n !== 4 || r.meet || r.when !== 'Choose a Reward') fails.push('DR-8 the first day on a low phone shows ' + JSON.stringify(r));
  }
  await o.ctx.close();
}

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, () => pure(), async (k) => { await drawnRule(k); await firstDay(k); });
const DATA = 'src/data/daily-rewards.js', SES = 'src/session/daily-reward.js', PAGE = 'src/shell/windows/daily.js';
const MUTANTS = [
  ['DR-1 the page promises more than the server pays', DATA, "ladder: 'meal', qty: 150", "ladder: 'meal', qty: 160"],
  ['DR-2 a weapon that can be sold', DATA, 'trainingGearId(s, DAILY_HOURS, true)', 'trainingGearId(s, DAILY_HOURS, false)'],
  ['DR-2 one reward twice on a day', DATA, "blue({ item: ESSENCE, qty: 15 })", "blue({ item: CINDERS, qty: 15 })"],
  ['DR-7 a reward worth a night of hunting', DATA, "ladder: 'drink', qty: 75", "ladder: 'drink', qty: 750"],
  ['DR-3 the week ends at the 7th', DATA, '(n - 1) % DAILY_REWARDS.length', 'Math.min(n - 1, DAILY_REWARDS.length - 1)'],
  ['DR-3 the next day never comes', SES, ' || (Number.isFinite(endsAt) && now !== null && now >= endsAt)', ''],
  ['DR-4 the press names no reward', SES, 'p_n: n,', 'p_n: null,'],
  ['DR-4 a refusal reads as paid', SES, 'ans.body && ans.body.ok === true)', 'ans.body)'],
  ['DR-4 a press with no choice is sent', SES, ' || !PICK.test(pick)', ''],
  ['DR-5 a claimed day still waits', 'src/shell/ready-marks.js', 'd && d.ready && !', 'd && !'],
  ['DR-6 the press works before a choice', PAGE, '|| !SC.pick); attr(', '); attr('],
  ['DR-6 another choice is sent', PAGE, 'cs, d.n, SC.pick)', 'cs, d.n, d.gives[0].pick)'],
  ['DR-6 the fire keeps its color', PAGE, 'won ? won.pick : SC.pick || null', 'null'],
  ['DR-6 nothing rises from the fire', PAGE, 'd.ready ? null : d.last', 'null'],
  ['DR-6 the fire never flares', 'src/shell/windows/town-iron/havora-scene.js', 'if (near && flare)', 'if (false)'],
  ['DR-6 no pup by the fire', PAGE, 'if (size) drawPup(', 'if (false) drawPup('],
  ['DR-6 the pup counts tomorrow\'s reward', PAGE, 'pupHtml(size, d.n - 1)', 'pupHtml(size, d.n)'],
  ['DR-6 no pup in town', 'src/world/world-boot.js', 'f.hero.pup = heroPup(character);', ''],
  ['DR-6 the square is missing under the fire', 'src/shell/windows/town-iron/brush.js', "['common', 'hearth', 'pup', 'props']", "['hearth', 'pup']"],
  ['DR-6 a long language runs out of the window', 'src/styles/daily.css', '.dr-pick { --fl: var(--k-title); display: grid;', '.dr-pick { --fl: var(--k-title); display: grid; white-space: nowrap; width: 330px;'],
  ['DR-6 the numbers shrink', 'src/styles/daily.css', 'font: 600 var(--t-small)/1 var(--f-ui); color: var(--k-count); }', 'font: 600 10px/1 var(--f-ui); color: var(--k-count); }'],
  ['DR-8 four names side by side on a low phone', 'src/styles/daily.css', 'padding: 4px 2px; font-size: var(--t-micro); overflow-wrap: anywhere; }', 'padding: 4px 2px; white-space: nowrap; font-size: var(--t-lead); }'],
  ['DR-8 no word that a reward is chosen first', PAGE, "!SC.pick ? t('daily.choose') : ", ''],
];
const g = { guard: 'tests/daily-reward.mjs', green: 'seven days of choices, the server\'s rows, one claim a press, drawn whole in three languages', pure: () => pure(), checks, mutants: MUTANTS, companion: {},
  judges: Object.fromEntries(['DR-1', 'DR-2', 'DR-3', 'DR-4', 'DR-5', 'DR-7'].map((k) => [k, (over) => planted(over, pure)])) };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
