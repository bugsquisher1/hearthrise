#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/streamer-mode.mjs — STREAMER MODE HIDES WHAT A VIEWER MUST NOT READ (src/render/streamer.js; owner, 2026-12-24).
//
//   node tests/streamer-mode.mjs            the guard
//   node tests/streamer-mode.mjs --mutate   every planted defect must turn its named rule red
//
//   SM-0  the control, switch off: the email, the whisper, who sent it, the friend note and the Game Master's window are all on screen
//   SM-1  the press in Settings turns it on at once and this device keeps it; the page writes no email
//   SM-2  no whisper line and no sender anywhere: Chat's tabs, All, System, the alerts; one Whispers tab stands for them, its field shut
//   SM-3  the Game Master's window closes and the menu has no line for it
//   SM-4  the note on a friend is not drawn
//   SM-5  the sign-in screen's email is dots as it is typed, under both interfaces, and says why
//   SM-6  the switch off brings each of them back: nothing was deleted
// Exit: 0 green · 1 a rule is red · 2 harness error.
// ci-step: in-page-73 | Streamer Mode - no email, whisper, friend note or Game Master window on screen while it is on
// ci-run: node tests/streamer-mode.mjs
// ci-run: node tools/mutant-gate.mjs node tests/streamer-mode.mjs --mutate
// mutant-anchors: src/shell/play-prefs.js src/shell/launcher.js src/shell/private-chat.js src/shell/windows/friends-iron.js src/shell/windows/settings-iron/account.js src/styles/app.css
// ════════════════════════════════════════════════════════════════════════
import { mutate, openWin, plain, pageRun, wait } from './_alpha-windows.mjs';
import { groupOf, menuLines, pressBar } from './_bar.mjs';
import { UID } from './_client-harness.mjs';
import * as S from './_social-scenes.mjs';

const LINE = 'Meet me by the smithy at nine', NOTE = 'Good tank, plays most evenings.', SENDER = 'Osmund';
const row = () => ({ id: '00000000-0000-4000-8000-0000000000a1', from_id: '00000000-0000-4000-8000-0000000000a2', from_name: SENDER, from_slot: 0, from_level: 9, from_weapon: 'sword', to_id: UID, to_name: 'Me', body: LINE, created_at: new Date().toISOString() });
const answer = { hr_whispers_recent: () => ({ ok: true, lines: [row()] }), hr_social_state: () => S.friends(false), hr_social_poll: () => S.friends(false), hr_friend_heroes: S.heroes, hr_inspect: S.profile };
const PRIVACY = '[data-hs-win="settings"] [data-sid="account.streamer"]', GM = '[data-hs-win="game-master"]:not(.is-leaving)';
const text = (page) => page.evaluate(() => document.body.innerText);
const tabs = (page) => page.$$eval('[data-hs-win="chat"] [role="tab"]', (all) => all.map((b) => b.innerText.replace(/\s+/g, ' ').trim()));
const tab = async (page, word) => { await page.locator('[data-hs-win="chat"] [role="tab"]', { hasText: word }).click(); await page.waitForTimeout(400); };

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('SM-0', 'SM-1', 'SM-2', 'SM-3', 'SM-4', 'SM-6')) {
      const { ctx, page, up } = await open({ viewport: { width: 1440, height: 900 }, mutateEnv: (e) => { e.gm = true; }, answer, before: (p) => p.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')) });
      if (!up) fails.push('SM-0 CONTROL: the game was not up');
      const settings = async () => {
        if (!(await page.$('[data-hs-win="settings"]:not(.is-leaving)'))) await pressBar(page, 'settings');
        await wait(page, () => !!document.querySelector('[data-hs-win="settings"] .si'));
        await page.locator('[data-hs-win="settings"]').getByText('Account & Privacy').first().click();
        if (!(await wait(page, (q) => !!document.querySelector(q), PRIVACY))) fails.push('SM-1 Account & Privacy has no Streamer Mode switch');
        return (await page.$eval('[data-hs-win="settings"]', (w) => w.innerText)).includes('@');
      };
      const friend = async () => {
        await openWin(page, 'n', 'friends');
        await page.click('[data-hs-win="friends"] [data-hs-act="fr-pick"][data-id="' + S.ROOK + '"]');
        await page.waitForTimeout(500);
        return page.$$eval('[data-hs-win="friends"] textarea', (all) => all.map((a) => a.value).join());
      };
      const gmLine = async () => (await menuLines(page, groupOf('game-master'))).includes('game-master');

      /* SM-0 */
      if (!(await page.$('[data-hs-win="chat"]'))) await pressBar(page, 'chat');
      await wait(page, () => document.querySelectorAll('[data-hs-win="chat"] [role="tab"]').length > 4);
      const seen = { whisper: (await text(page)).includes(LINE), tab: (await tabs(page)).some((x) => x.startsWith(SENDER)), note: (await friend()).includes(NOTE), gm: await gmLine(), email: await settings() };
      if (Object.values(seen).some((v) => !v)) fails.push('SM-0 CONTROL: with the switch off not all of it is on screen: ' + JSON.stringify(seen));

      /* pressed in Settings; the Game Master's window, opened after it, is closed by a second press (another tab's, which this page hears) */
      await page.click(PRIVACY);
      await page.waitForTimeout(900);
      await shot(page, 'streamer-settings');

      /* SM-1 */
      const kept = await page.evaluate(() => localStorage.getItem('hr-streamer-mode'));
      if (kept !== 'on') fails.push('SM-1 this device kept ' + JSON.stringify(kept));
      if ((await page.$eval('[data-hs-win="settings"]', (w) => w.innerText)).includes('@')) fails.push('SM-1 Settings still writes the email');

      /* SM-3 */
      if (await gmLine()) fails.push('SM-3 the menu still has the Game Master line');
      const turn = (v) => page.evaluate((x) => { localStorage.setItem('hr-streamer-mode', x); window.dispatchEvent(new StorageEvent('storage', { key: 'hr-streamer-mode' })); }, v);
      await turn('off');
      await page.waitForTimeout(600);
      await pressBar(page, 'game-master');
      if (!(await wait(page, (q) => !!document.querySelector(q), GM))) fails.push('SM-0 CONTROL: the Game Master window did not open');
      await turn('on');
      if (!(await wait(page, (q) => !document.querySelector(q), GM, 3000))) fails.push('SM-3 the Game Master window stayed open');

      /* SM-4 */
      if ((await friend()).includes(NOTE)) fails.push('SM-4 the note on a friend is drawn');

      /* SM-2 */
      const now = await tabs(page);
      if (now.some((x) => x.startsWith(SENDER)) || now.filter((x) => x.startsWith('Whispers')).length !== 1) fails.push('SM-2 Chat has the tabs ' + now.join(' | '));
      for (const room of ['All', 'System', 'Whispers']) {
        if (!now.some((x) => x.startsWith(room))) continue;
        await tab(page, room);
        const t = await page.$eval('[data-hs-win="chat"]', (w) => w.innerText);
        if (t.includes(LINE) || t.includes(SENDER)) fails.push('SM-2 the ' + room + ' tab says ' + JSON.stringify(t.slice(0, 160)));
        if (room === 'Whispers' && !(await page.$eval('[data-hs-win="chat"] .hc-field', (f) => f.disabled))) fails.push('SM-2 the field of the hidden tab takes a line');
      }
      if ((await text(page)).includes('Whisper from')) fails.push('SM-2 an alert names who whispered');
      await shot(page, 'streamer-chat');

      /* SM-6 */
      await settings();
      await page.click(PRIVACY);
      await page.waitForTimeout(900);
      const mail = (await page.$eval('[data-hs-win="settings"]', (w) => w.innerText)).includes('@'), names = await tabs(page);
      if (!mail || !names.some((x) => x.startsWith(SENDER)) || !(await gmLine()) || !(await friend()).includes(NOTE)) fails.push('SM-6 the switch off did not bring all of it back: ' + JSON.stringify({ mail, names }));
      await ctx.close();
    }

    if (runs('SM-5')) for (const skin of ['iron', 'classic']) {
      const { ctx, page } = await open({ viewport: { width: 1440, height: 900 }, answer });
      await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('hr-streamer-mode', 'on'); localStorage.setItem('hr-ui-skin', s); }, skin);
      await page.goto(page.url().replace(/\?.*$/, ''), { waitUntil: 'domcontentloaded' });
      if (!(await wait(page, () => !!document.querySelector('input[name="email"]'), null, 15000))) fails.push('SM-5 CONTROL: no sign-in screen (' + skin + ')');
      else {
        const r = await page.evaluate(() => ({ drawn: getComputedStyle(document.querySelector('input[name="email"]')).webkitTextSecurity, said: /Hidden by Streamer Mode/i.test(document.body.innerText) }));
        if (r.drawn !== 'disc' || !r.said) fails.push('SM-5 the sign-in email (' + skin + ') is drawn ' + JSON.stringify(r));
      }
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['SM-1 the email row is written whole', 'src/shell/windows/settings-iron/account.js', 'shownEmail(maskedEmail(ctx.account.auth.email()))', 'maskedEmail(ctx.account.auth.email())'],
  ['SM-2 each conversation keeps its own tab', 'src/shell/private-chat.js', 'if (!all.length || !streamerOn()) return all;', 'return all;'],
  ['SM-2 System keeps who whispered', 'src/shell/private-chat.js', "return streamerOn() ? all.filter(", 'return false ? all.filter('],
  ['SM-3 the open window stays', 'src/shell/play-prefs.js', "if (streamerOn() && ctx.wm", 'if (false && ctx.wm'],
  ['SM-3 the menu keeps the line', 'src/shell/launcher.js', '(!gmOf(cs) || streamerOn())', '!gmOf(cs)'],
  ['SM-4 the note is drawn', 'src/shell/windows/friends-iron.js', 'f.note !== undefined && !streamerOn()', 'f.note !== undefined'],
  ['SM-5 the typed email reads', 'src/styles/app.css', ':root[data-streamer] input[type="email"]', ':root[data-streamer] input[type="none"]'],
];

async function main() {
  const g = { guard: 'tests/streamer-mode.mjs', green: 'no email, whisper, sender, friend note or Game Master window while it is on, at the sign-in too; off brings them back',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
