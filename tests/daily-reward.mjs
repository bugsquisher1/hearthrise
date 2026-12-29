#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/daily-reward.mjs — THE PREMIUM DAILY REWARD: ITS LIST, WHAT THE PAGE READS, AND THE WINDOW A PLAYER CLAIMS FROM (Tyler 2026-12-29, "Premium only").
//
//   DR-1  the server's catalogue is src/data/daily-rewards.js row for row (3593-daily-rewards.sql, whose own §5 plays the claim)
//   DR-2  28 rewards in order, each an item of the game at every Level from 1 to 120; training weapons are the bound ones; no Gold or Platinum Key (their chests
//         hold weapons of Level 60 and up, and Premium is bought)
//   DR-3  the section: switched off, without Premium or malformed reads null; the 29th is the first again; past the day's end it is ready
//   DR-4  one press is one intent that names the reward it saw; a refusal comes back as one, and a bad number or pick never leaves the page
//   DR-5  Ready Now lists it while one waits: never claimed, never without the section, never during First Steps
//   DR-6  drawn in English, Portuguese and Polish on a computer, a small laptop and a phone: 28 places, every word whole, inside the window, 12 px or more;
//         a training weapon's day claims only after a choice, and Claim sends that choice; claimed, the one paid stays in view with the time to the next
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-70 | The Premium daily reward - its list, its claim and its window
// ci-run: node tests/daily-reward.mjs
// ci-run: node tools/mutant-gate.mjs node tests/daily-reward.mjs --mutate
// mutant-anchors: src/data/daily-rewards.js src/session/daily-reward.js src/shell/ready-marks.js src/shell/windows/daily.js src/styles/daily.css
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
  return [...SQL.slice(from, SQL.indexOf(';', from)).matchAll(/\((\d+), '([a-z]*)', (\d+), '([a-z0-9_]+)', (\d+)\)/g)].map((m) => [+m[1], m[2], +m[3], m[4], +m[5]].join());
}

async function pure(base = ROOT) {
  const fails = [], load = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (id, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(id + ' reads ' + JSON.stringify(got) + ', not ' + JSON.stringify(want)); };
  const D = await load('src/data/daily-rewards.js'), S = await load('src/session/daily-reward.js'), { ITEMS } = await load('src/data/items.js'), R = await load('src/shell/ready-marks.js');
  const rows = D.DAILY_REWARDS.flatMap((r) => r.pick ? Object.entries(D.DAILY_PICKS).map(([s, item]) => [r.day, s, 0, item, r.qty].join())
    : (r.ladder ? D.DAILY_LADDERS[r.ladder] : [r.item]).map((item, step) => [r.day, '', step, item, r.qty].join())), held = sqlRows();
  if (held.length < 100) fails.push('DR-1 CONTROL: only ' + held.length + ' rows read from the server file');
  const odd = [...rows.filter((r) => !held.includes(r)), ...held.filter((r) => !rows.includes(r))];
  if (odd.length) fails.push('DR-1 the server and the page differ: ' + odd.slice(0, 4).join(' | '));

  is('DR-2 the days', D.DAILY_REWARDS.map((r) => r.day), Array.from({ length: 28 }, (_, i) => i + 1));
  for (const r of D.DAILY_REWARDS) for (let lv = 1; lv <= 120; lv++) for (const g of D.dailyGives(r, lv)) {
    const at = 'DR-2 day ' + r.day + ' at Level ' + lv;
    if (!ITEMS[g.item]) fails.push(at + ' pays ' + g.item + ', no item');
    if (r.pick && !/_12h_bound$/.test(g.item)) fails.push(at + ' pays ' + g.item + ', a training weapon that can be sold');
    if (/key_(gold|platinum)/.test(g.item)) fails.push(at + ' pays ' + g.item);
    if (fails.length > 6) return fails;
  }

  const cs = (daily, more = {}) => ({ slot: 0, status: 'live', record: {}, read: (k) => ({ daily, ...more }[k] ?? null), load: async () => {} });
  is('DR-3 switched off', S.dailyOf(cs(null), NOW), null);
  is('DR-3 no count', S.dailyOf(cs(section({ n: 0 })), NOW), null);
  const last = S.dailyOf(cs(section({ n: 29, ready: false })), NOW);
  is('DR-3 the 29th', [last.n, last.day, last.pick, last.ready, last.gives.length], [29, 1, true, false, 4]);
  is('DR-3 past the day', S.dailyOf(cs(section({ ready: false })), NOW + DAY).ready, true);
  is('DR-3 what was paid', S.dailyOf(cs(section({ last: { item: 'tower_key_bronze', qty: 1 } })), NOW).last, { item: 'tower_key_bronze', qty: 1 });

  const calls = [], account = (body) => ({ server: { rpc: async (name, args) => { calls.push([name, args]); return { ok: true, body }; } }, sessions: new Map(), characters: [] });
  is('DR-4 a press', await S.claimDaily(account({ ok: true }), cs(section()), 1, 'melee'), { ok: true });
  is('DR-4 what it sends', calls.splice(0), [['hr_daily_claim', { p_slot: 0, p_n: 1, p_pick: 'melee' }]]);
  const no = await S.claimDaily(account({ ok: false, error: 'already_claimed' }), cs(section()), 1, 'melee');
  is('DR-4 a refusal', [no.ok, no.error, calls.splice(0).length], [false, 'already_claimed', 1]);
  for (const [n, pick] of [[0, ''], [1.5, ''], [1, "x'"]]) is('DR-4 a bad press ' + n + pick, [(await S.claimDaily(account({ ok: true }), cs(section()), n, pick)).ok, calls.splice(0).length], [false, 0]);

  const marks = (daily) => { const on = cs(daily, { now: new Date(NOW).toISOString() }); return R.readyOf({ character: on, peers: () => [on], account: null }).some((r) => r.id === 'daily'); };
  is('DR-5 one waits', marks(section()), true);
  is('DR-5 claimed', marks(section({ ready: false })), false);
  is('DR-5 switched off', marks(null), false);
  return fails;
}

const LANGS = {
  en: { list: 'All Rewards', weapon: '12h Training Weapon', choose: 'Choose a Training Weapon', claim: 'Claim', claimed: 'Claimed', next: 'Next Reward' },
  'pt-BR': { list: 'Todas as Recompensas', weapon: 'Arma de Treino de 12h', choose: 'Escolha uma Arma de Treino', claim: 'Receber', claimed: 'Recebido', next: 'Próxima Recompensa' },
  'pl-PL': { list: 'Wszystkie nagrody', weapon: 'Broń treningowa 12h', choose: 'Wybierz broń treningową', claim: 'Odbierz', claimed: 'Odebrano', next: 'Następna nagroda' },
};
const read = (page) => page.evaluate((w) => {
  const root = document.querySelector(w + '.dr'), win = document.querySelector(w.trim()).getBoundingClientRect(), range = document.createRange(), q = (s) => root.querySelector(s);
  const leaves = [...root.querySelectorAll('small, b, .dr-what > span, button, .dr-pick > span, h3, i')].filter((e) => e.textContent && e.getClientRects().length);
  const cut = leaves.filter((e) => { range.selectNodeContents(e); const x = range.getBoundingClientRect(); return x.left < win.left - 1 || x.right > win.right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'; }).map((e) => e.textContent);
  const go = q('[data-hs-act="daily-claim"]');
  return { text: root.innerText.replace(/[\s\u00a0]+/g, ' '), name: q('.dr-what > b').textContent.replace(/\u00a0/g, ' '), go: go.textContent, off: go.disabled, cells: root.querySelectorAll('.dr-cell').length, taken: root.querySelectorAll('.dr-cell.is-taken').length,
    next: (q('.dr-cell.is-next > i') || {}).textContent, coming: ((q('.dr-cell.is-next') || {}).title || '').replace(/\u00a0/g, ' '), picks: root.querySelectorAll('.dr-pick').length, cut, small: leaves.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.textContent) };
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
    const o = await open({ viewport: { width, height }, touch: phone, oneHero: true, shippedFonts: true, mutateEnv: (e) => { delete e.hunt; delete e.hunt_analyzer; e.daily = section(); },
      before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (matchMedia('(pointer: coarse)').matches) localStorage.setItem('hr-phone-look', 'new'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang) });
    const s = o.s;
    s.answer = { hr_daily_claim: (body) => {
      if (body.p_n !== 1 || body.p_pick !== 'ranged') return { ok: false, error: 'bad_reward' };
      s.env.daily = section({ n: 2, ready: false, last: { item: 'training_bow_12h_bound', qty: 1 } });
      return { ok: true, ...s.next(0) };
    } };
    if (!o.up || !(await openDaily(o.page, phone)) || !(await wait(o.page, (q) => !!document.querySelector(q), WIN + '.dr-cell', 12000))) { fails.push(at + ' never opened: ' + o.errors.slice(0, 2).join(' | ')); await o.ctx.close(); continue; }
    const words = (r, list) => { for (const x of list) if (!r.text.toLowerCase().includes(x.toLowerCase())) fails.push(at + ' leaves out ' + x + ': ' + r.text.slice(0, 200)); if (r.cut.length || r.small.length) fails.push(at + ' cuts or shrinks ' + [...r.cut, ...r.small].join(' | ')); };
    let r = await read(o.page);
    words(r, [W.list, W.weapon, W.choose, W.claim]);
    if (r.cells !== 28 || r.next !== '1' || r.taken || r.picks !== 4) fails.push(at + ' lists ' + JSON.stringify([r.cells, r.next, r.taken, r.picks]));
    if (!r.off) fails.push(at + ' claims a training weapon nobody chose');
    await shot(o.page, 'daily-' + lang + '-' + width);
    await o.page.click(WIN + '[data-pick="ranged"]');
    if (!(await wait(o.page, (q) => !document.querySelector(q).disabled, WIN + '[data-hs-act="daily-claim"]', 5000))) { fails.push(at + ' never lets a chosen weapon be claimed'); await o.ctx.close(); continue; }
    await o.page.click(WIN + '[data-hs-act="daily-claim"]');
    if (!(await wait(o.page, (q) => !!document.querySelector(q), WIN + '.dr.is-claimed', 6000))) fails.push(at + ' never reads as claimed');
    const asked = sent(s, 'hr_daily_claim').map((c) => c.body.p_n + ' ' + c.body.p_pick).join();
    if (asked !== '1 ranged') fails.push(at + ' sent ' + asked);
    r = await read(o.page);
    words(r, [W.claimed, W.next]);
    if (!r.off || r.picks || r.taken !== 1 || r.next !== '2' || r.name === W.weapon || r.name === r.coming) fails.push(at + ' after the claim reads ' + JSON.stringify([r.off, r.picks, r.taken, r.next, r.name, r.coming]));
    await shot(o.page, 'daily-' + lang + '-' + width + '-claimed');
    if (o.errors.length) fails.push(at + ' console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
}

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, () => pure(), async (k) => { await drawnRule(k); });
const DATA = 'src/data/daily-rewards.js', SES = 'src/session/daily-reward.js', PAGE = 'src/shell/windows/daily.js';
const MUTANTS = [
  ['DR-1 the page promises more than the server pays', DATA, 'qty: 100 + 50 * w', 'qty: 200 + 50 * w'],
  ['DR-2 a weapon that can be sold', DATA, 'trainingGearId(s, DAILY_HOURS, true)', 'trainingGearId(s, DAILY_HOURS, false)'],
  ['DR-3 the list ends at the 28th', DATA, '(n - 1) % DAILY_REWARDS.length', 'Math.min(n - 1, DAILY_REWARDS.length - 1)'],
  ['DR-3 the next day never comes', SES, ' || (Number.isFinite(endsAt) && now !== null && now >= endsAt)', ''],
  ['DR-4 the press names no reward', SES, 'p_n: n,', 'p_n: null,'],
  ['DR-4 a refusal reads as paid', SES, 'ans.body && ans.body.ok === true)', 'ans.body)'],
  ['DR-5 a claimed day still waits', 'src/shell/ready-marks.js', 'd && d.ready && !', 'd && !'],
  ['DR-6 Claim works before a choice', PAGE, '|| (asks && !SC.pick)', ''],
  ['DR-6 the choice is not sent', PAGE, "d.pick ? SC.pick : ''", "''"],
  ['DR-6 the claimed reward turns into the next', PAGE, 'd.last || d.gives[0]', 'd.gives[0]'],
  ['DR-6 a long language runs out of the window', 'src/styles/daily.css', '.dr-pick { display: grid;', '.dr-pick { display: grid; white-space: nowrap; width: 260px;'],
  ['DR-6 the numbers shrink', 'src/styles/daily.css', 'font: 500 var(--t-micro)/1 var(--f-ui); font-style', 'font: 500 10px/1 var(--f-ui); font-style'],
];
const g = { guard: 'tests/daily-reward.mjs', green: '28 rewards, the server\'s rows, one claim a press, drawn whole in three languages', pure: () => pure(), checks, mutants: MUTANTS, companion: {},
  judges: Object.fromEntries(['DR-1', 'DR-2', 'DR-3', 'DR-4', 'DR-5'].map((k) => [k, (over) => planted(over, pure)])) };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
