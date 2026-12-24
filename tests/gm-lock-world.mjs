#!/usr/bin/env node
// ci-step: in-page-63 | The Game Master's lock, played - set up, a code, a used code, a second device, shut off
// ci-run: node tests/gm-lock-world.mjs
// ════════════════════════════════════════════════════════════════════════
// tests/gm-lock-world.mjs — THE GAME MASTER'S LOCK, PLAYED: a real page against the local world's own auth server (tools/qa/local-world.mjs). The rules
// themselves are tests/gm-lock.mjs's.
//
//   node tests/gm-lock-world.mjs [--shots DIR]     exit 0 green, 1 red, 2 harness.
//
//   LW-1  an account with no authenticator sees the set-up and no tool, the tools off as the file leaves them; a wrong code is said; its first code turns codes on;
//         turned on in the dashboard, which takes that authenticator, a code opens them
//   LW-2  Lock Now brings the code back and takes the pages away; a code used is refused in words; the next one opens them
//   LW-3  a risky act asks for a new code over the page, and lands on it; put away, nothing happens
//   LW-4  a second page of the same account, signed in with the password alone, is locked
//   LW-5  at 922x423 the code page fits its sheet
//   LW-6  Shut Off All Tools asks once more, then the tools are off and the account is signed out
//   LW-7  no console error, nothing left the machine
// ════════════════════════════════════════════════════════════════════════
import { join, resolve as resolvePath } from 'node:path';
import { mkdirSync } from 'node:fs';
import { openWorld } from '../tools/qa/local-world.mjs';
import { gmSql } from '../tools/gm-allow.mjs';
import { pressBar, menuLines, groupOf } from './_bar.mjs';

const args = process.argv.slice(2), shots = args.includes('--shots') ? resolvePath(args[args.indexOf('--shots') + 1]) : null;
let reds = 0, n = 0;
const step = (name, ok, detail) => { console.log((ok ? '  ✓ ' : '  ✗ ') + name + (ok ? '' : ' — ' + JSON.stringify(detail))); if (!ok) reds++; };
const shot = async (page, name) => { if (!shots) return; mkdirSync(shots, { recursive: true }); await page.screenshot({ path: join(shots, String(++n).padStart(2, '0') + '-' + name + '.png') }); };
const WIN = '[data-hs-win="game-master"]', act = (a) => WIN + ' [data-hs-act="' + a + '"]';
const seen = (page, q) => page.waitForSelector(WIN + ' ' + q, { state: 'visible', timeout: 20000 }).then(() => true, () => false);
const said = (page, re) => page.waitForFunction(([w, src]) => new RegExp(src).test((document.querySelector(w + ' .gl-said') || {}).textContent || ''), [WIN, re.source], { timeout: 20000 }).then(() => true, () => false);
const isOpen = (page) => page.evaluate((w) => !!document.querySelector(w + ' .gl-tools:not([hidden]) .gm-page:not([hidden])'), WIN);
async function openWindow(page, o) {
  for (let i = 0; i < 30 && !(await menuLines(page, groupOf('game-master'), o).catch(() => [])).includes('game-master'); i++) await page.waitForTimeout(700);
  await pressBar(page, 'game-master', o);
  await page.waitForSelector(WIN + ' .gl-door');
}

async function main() {
  const world = await openWorld({ tickMs: false }), { db } = world, sql = async (q, p) => (await db.query(q, p)).rows[0];
  try {
    const gm = await world.play({ account: 'warden', viewport: { width: 1440, height: 900 } }), page = gm.page;
    page.setDefaultTimeout(15000);
    await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    const id = (await sql(`select id from auth.users where email like 'warden@%'`)).id;
    await db.exec(gmSql(id, 'Game Master (played)', 'world.sql'));
    await gm.createHero('Warden');
    await gm.reload().catch(() => {});
    /* the half minute a code belongs to is moved, not waited for: the last code spent is put back a step */
    const nextCode = () => db.query('update public.hr_gm_unlocks set spent_at = spent_at - 60 where user_id = $1', [id]);

    await openWindow(page);
    const first = await seen(page, '.gl-first'), none = !(await isOpen(page));
    await page.click(WIN + ' .gl-first [data-hs-act="gl-new"]');
    const qr = await seen(page, '.gl-first .gl-qr');
    const drawn = await page.waitForFunction((w) => document.querySelector(w + ' .gl-first .gl-qr').naturalWidth > 0, WIN, { timeout: 5000 }).then(() => true, () => false);
    await shot(page, 'lock-set-up');
    await page.fill(WIN + ' .gl-first .gl-first-code', world.codeOf(id) === '000000' ? '111111' : '000000');
    const wrong = await said(page, /Wrong code/);
    await page.fill(WIN + ' .gl-first .gl-first-code', world.codeOf(id));
    const off = await seen(page, '.gl-off'), shutStill = !(await isOpen(page));
    await shot(page, 'lock-tools-off');
    /* the dashboard: a flip with nobody on the list takes the authenticator just set up */
    await db.query('update public.hr_gm_lock set tools_on = true where id');
    const listed = (await sql('select k.factors = array(select f.id from auth.mfa_factors f where f.user_id = $1) as same from public.hr_gm_lock k', [id])).same;
    await page.click(WIN + ' .gl-off [data-hs-act="gl-read"]'); await seen(page, '.gl-code-page');
    await page.fill(WIN + ' .gl-open-code', world.codeOf(id));
    const opened = await seen(page, '.gl-bar');
    await shot(page, 'lock-open');
    step('LW-1 set up while the tools are off, a wrong code said, on in the dashboard, then a code opens them', first && none && qr && drawn && wrong && off && shutStill && listed && opened && await isOpen(page), { first, none, qr, drawn, wrong, off, shutStill, listed, opened, said: await page.textContent(WIN + ' .gl-said') });

    /* LW-2 */
    await page.click(act('gl-lock'));
    const asks = await seen(page, '.gl-code-page'), gone = await page.evaluate((w) => !document.querySelector(w + ' .gl-tools').firstChild, WIN);
    await shot(page, 'lock-code');
    await db.query('update public.hr_gm_unlocks set spent_at = spent_at + 60 where user_id = $1', [id]);
    await page.fill(WIN + ' .gl-open-code', world.codeOf(id));
    const used = await said(page, /was used/);
    await db.query('update public.hr_gm_unlocks set spent_at = 0 where user_id = $1', [id]);
    await page.fill(WIN + ' .gl-open-code', world.codeOf(id));
    step('LW-2 Lock Now takes the pages away, a used code is said, the next one opens', asks && gone && used && await seen(page, '.gl-bar') && await isOpen(page), { asks, gone, used, said: await page.textContent(WIN + ' .gl-said') });

    /* LW-3: a player to ban */
    const p = await world.play({ account: 'marlow', viewport: { width: 1366, height: 768 } });
    await p.createHero('Marlow');
    const pid = (await sql(`select id from auth.users where email like 'marlow@%'`)).id, bans = async () => (await sql('select count(*)::int as n from public.hr_bans where user_id = $1', [pid])).n;
    await page.fill(WIN + ' .gm-find', 'Marlow'); await page.click(act('gm-look')); await seen(page, '.gm-hero');
    const ban = async () => { await page.fill(WIN + ' .gm-why', 'A played reason'); await page.click(act('gm-ban')); await page.click(act('gm-yes')); return seen(page, '.gl-fresh'); };
    const asked = await ban();
    await shot(page, 'lock-new-code');
    await page.click(act('gl-fresh-no'));
    await page.waitForFunction((w) => /two-step code/.test(document.querySelector(w + ' .gm-said').textContent), WIN, { timeout: 10000 }).catch(() => {});
    const away = await bans();
    const again = await ban();
    await nextCode();
    await page.fill(WIN + ' .gl-fresh-code', world.codeOf(id));
    await page.waitForFunction((w) => /banned/.test(document.querySelector(w + ' .gm-said').textContent), WIN, { timeout: 15000 }).catch(() => {});
    step('LW-3 a ban asks for a new code: put away, no ban; typed, one ban', asked && away === 0 && again && (await bans()) === 1, { asked, away, again, bans: await bans(), said: await page.textContent(WIN + ' .gm-said') });

    /* LW-4 + LW-5: another browser, the password alone */
    const two = await world.play({ account: 'warden', viewport: { width: 922, height: 423 }, touch: true });
    await two.page.waitForSelector('.char-row, .hs-launchers');
    if (await two.page.$('[data-app="play"][data-slot="0"]')) { await two.page.click('[data-app="play"][data-slot="0"]'); await two.page.waitForSelector('.hs-launchers'); }
    await openWindow(two.page, { tap: true });
    const shut = await seen(two.page, '.gl-code-page') && !(await isOpen(two.page));
    await shot(two.page, 'lock-phone');
    const r = await two.page.evaluate((w) => { const b = document.querySelector(w + ' [data-hs-act="gl-unlock"]').getBoundingClientRect(), box = document.querySelector(w + ' .gl-open-code').getBoundingClientRect(); return { bottom: b.bottom, high: innerHeight, left: box.left, right: box.right, wide: innerWidth }; }, WIN);
    step('LW-4 another page with the password alone is locked', shut, {});
    step('LW-5 on a phone the code and its button are on screen', r.bottom <= r.high && r.left >= 0 && r.right <= r.wide, r);

    /* LW-6 */
    await page.click(WIN + ' [data-hs-act="tab"][data-tab="record"]');
    await seen(page, '.gl-device');
    await shot(page, 'lock-access');
    await page.click(act('gl-shut'));
    const sure = await seen(page, '.gl-sure'), still = (await sql('select tools_on from public.hr_gm_lock')).tools_on;
    await page.click(act('gl-yes'));
    const out = await page.waitForSelector('input[name=email]', { timeout: 20000 }).then(() => true, () => false);
    step('LW-6 Shut Off All Tools asks, then all is off and the account is out', sure && still === true && out && (await sql('select tools_on from public.hr_gm_lock')).tools_on === false, { sure, still, out });
    const errors = [gm, p, two].flatMap((x) => x.errors).filter((e) => !/422|status of 4\d\d/.test(String(e)));
    step('LW-7 no console error, nothing left the machine', !errors.length && ![gm, p, two].some((x) => x.offsite && x.offsite.length), { errors });
  } finally { await world.close(); }
  console.log(reds ? 'gm-lock-world: ' + reds + ' red' : 'gm-lock-world: all green');
  process.exit(reds ? 1 : 0);
}
main().catch((e) => { console.error(e && e.stack || e); process.exit(2); });
