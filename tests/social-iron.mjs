#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/social-iron.mjs — PARTY, FRIENDS, CLAN, LEADERBOARDS AND CHARACTER PROFILE UNDER THE NEW INTERFACE (?ui=iron; the owner approved their
// look 2026-12-22): src/shell/windows/party-iron.js, friends-iron.js, clan-iron.js, honor-iron.js, inspect-iron.js and social-iron/*, their sheet
// src/styles/iron-social.css. The scenes the server answers with are tests/_social-scenes.mjs.
//
//   node tests/social-iron.mjs               every rule, in the real page on a stub server
//   node tests/social-iron.mjs --mutate      every planted defect must turn its rule RED
//   ... --shots DIR                          the windows at each size, for the visual gate
//
//   SO-1  at 1366×768, 1600×900, 1911×936 and 1920×1080, and in a hunt at the two smallest: each window and tab is drawn from its own pictures, its foot in view, no press or name cut off
//   SO-2  Party: a removal, a guide's share and a disbanding ask first, Cancel sends nothing, the yes sends ONE intent; a typed name is invited;
//         an invitation joins with the heroes the server says can come, and one nobody can take says why with Join off
//   SO-3  Friends: a star and a note send that friend's mark once; a request is answered; a picked friend's heroes are read once; and a server that
//         sends no marks, clans or times shows none
//   SO-4  Clan: a rank, a removal and a hand-over ask first; a clan is founded only after its price is asked; a full clan can't be joined
//   SO-5  Leaderboards: a board pressed is the board read; the top three and this account's best stand; a name opens the Character Profile,
//         and one the server won't open says so without saying why
//   SO-6  the switch off: the live windows as they were, and the new sheet, code and drawings never asked for
//   SO-7  nothing the live windows had is gone: Report Player opens from Friends, the Character Profile, a party seat, a clan member and a chat name;
//         a full party says what an invite does before it is sent; a waiting invitation opens first; a member reads the choice the leader made and whom the
//         party waits for
//   SO-8  a name of twenty letters is whole and runs over nothing: on a party plate, in the friends list beside "In Your Party", and on the picked friend
//   SO-9  a friend asked into a full party: who makes room reads whole on its own seat, and the foot's line stands beside its presses, none cut
//   SO-10 the party's leader is this account's hero, on screen or not: Choose Hunting Ground stands and nobody is awaited; a friend's hero leads: the wait
//         and no press; and the party a refused Start left in town offers Hunts on its leader (town review T81, T83)
//   SO-13 the Clan Boss's tab (src/shell/windows/clan-boss-pane.js), in both looks: no section, no tab; the Call asks first and only for who may; Send Party, a claim,
//         a withdrawal and Collect Reward send ONE intent each, with the piece pressed; a member out of fight time reads why the press is off; an unlearned Counter reads Unknown
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-73 | Party, Friends, Clan and Leaderboards under the new interface - drawn and in view, removals and gold ask first
// ci-run: node tests/social-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/social-iron.mjs --mutate
//   SO-11 an invitation sent can be taken back (1706-party-invite-cancel.sql): on the seat it waits for and in Sent Invitations, each press ONE
//         intent naming that invitation, whole in all three languages; none for one this account may not take back
//   SO-13 a person the server names with no id (2124) stands in Sent Requests, Blocked and the clan's Sent Invitations as the one beside it does, and each
//         press sends what the server takes
//   SO-12 "Invite sent" goes once the invitation is answered, Leave Hunt asks by its own name, and a hero back in the party after leaving its hunt is in town
//   SO-16 the Party window in town at 1280x593 and in a hunt at 1366x641 and 1280x593, where the camp gives its room up: the plates' presses and the foot's stand apart, each whole and in reach
//   SO-14 the Town Crier muted from a crier's own mark in Chat (Tyler 2026-12-25): the menu's one entry, then the paid line is gone, the player's stays and
//         one line says where to turn it on; Chat Settings shows the switch off, and its press brings the line back
// mutant-anchors: src/shell/widgets/alerts.js src/shell/menu-providers.js src/shell/windows/chat-iron.js
// mutant-anchors: src/shell/windows/party.js src/shell/windows/party-iron.js src/shell/windows/friends-iron.js src/shell/windows/clan-iron.js src/shell/windows/honor-iron.js src/shell/windows/inspect-iron.js src/shell/windows/social-iron/door.js src/shell/windows/social-iron/parts.js src/styles/iron-social.css
// ════════════════════════════════════════════════════════════════════════
import { openWin, pageRun, plain, mutate, wait, pushEnvelope } from './_alpha-windows.mjs';
import { pressBar } from './_bar.mjs';
import { UID, waitWin } from './_client-harness.mjs';
import * as S from './_social-scenes.mjs';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const SMALL = { width: 1366, height: 768 }, SIZES = [SMALL, { width: 1920, height: 1080 }];
/* the screens between them, where a window has its tall form and less room than it asks for: the plain Party, Friends and Leaderboards are read there too */
const BETWEEN = [{ width: 1912, height: 936 }, { width: 1600, height: 900 }], TALL = [0, 2, 5];
const KEY = { 'hunt-party': 'y', friends: 'n', honor: 'z', clan: null };
const w = (id) => '[data-hs-win="' + id + '"] ';
const rich = (e) => { S.alone(e); e.gold = e.state.gold = 214300; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/* the iron social window's foot box the same on two frames, each box READ AFTER the frame's layout passes (requestAnimationFrame
   then a task), so the window's open or tab reflow has reached its fixed point (src/shell/settled-observer.js). A look taken right
   after reads a settled window, never one caught mid-open on a loaded runner — SO-1's CONTROL raced and timed out there (v0.3.63).
   Built on `wait`, so it returns true/false and never throws; a bounded wait on a correct predicate, not a blind fixed timeout. */
const footStable = (page, id, ms = 8000) => wait(page, (q) => new Promise((done) => {
  const box = () => { const f = document.querySelector(q + '.so .so-foot'); if (!f || getComputedStyle(f).display !== 'flex') return null;
    const r = f.getBoundingClientRect(); return r.height > 0 ? r.left + ',' + r.top + ',' + r.right + ',' + r.bottom : null; };
  const read = (cb) => requestAnimationFrame(() => setTimeout(() => cb(box()), 0));
  read((a) => read((b) => done(a !== null && a === b)));
}), w(id), ms);

/* The social server: every answer a window reads, and `got`, each intent as it came ([name, body]). `rpc` replaces an answer. */
function server(rpc, iron, lang) {
  const got = [], art = [], reads = { hr_guide_quote: S.GUIDE, hr_social_state: S.friends(false), hr_social_poll: S.friends(false), hr_inspect: S.profile, hr_friend_heroes: S.heroes, hr_clan_roster: S.roster('leader'),
    hr_clan_browser: S.clans, hr_clan_name_check: { ok: true }, hr_leaderboard: S.board, ...rpc };
  const intents = { hr_friend_mark: (b) => ({ ok: true, id: b.p_target, favorite: b.p_favorite === true, note: b.p_note || null }) };
  for (const n of ['hr_friend_answer', 'hr_friend_remove', 'hr_friend_request', 'hr_block_set', 'hr_clan_rank', 'hr_clan_kick', 'clan_kick', 'hr_clan_found', 'clan_join', 'hr_clan_request', 'hr_hunt_party_kick', 'hr_hunt_party_invite', 'hr_hunt_party_join_with',
    'hr_hunt_party_disband', 'hr_hunt_party_invite_cancel', 'hr_party_lead_give', 'hr_guide_hire', 'hr_guide_share']) intents[n] = { ok: true };
  const before = async (page) => {
    page.on('response', (r) => { if (/iron\/social\/.*png/.test(r.url()) && r.ok()) art.push(r.url()); });
    if (iron) await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    if (lang) await page.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang);
    for (const [name, answer] of Object.entries({ ...reads, ...intents })) {
      await page.route(new RegExp('/' + name + '(\\?|$)'), (r) => {
        const body = r.request().postDataJSON();
        got.push([name, body]);
        return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(typeof answer === 'function' ? answer(body) : answer) });
      });
    }
  };
  return { before, art, sent: (re) => got.filter(([n]) => re.test(n)) };
}

/* one window standing open with its body, its sheet and its answer in */
async function up(open, fails, rule, id, env, o = {}) {
  const srv = server(o.rpc || {}, o.iron !== false, o.lang), r = await open({ viewport: o.viewport || SMALL, before: srv.before, mutateEnv: env, shippedFonts: !!o.fonts, oneHero: false }), page = r.page;
  const opened = r.up && (KEY[id] ? await openWin(page, KEY[id], id) : (await pressBar(page, id), await waitWin(page, id, 25000)));
  const drawn = opened && (o.iron === false || (await wait(page, (q) => { const e = document.querySelector(q + '.so'), f = e && e.querySelector('.so-foot'); return !!f && getComputedStyle(f).display === 'flex' && e.innerText.length > 60; }, w(id), 12000) && await footStable(page, id, 12000)));
  if (!drawn) fails.push(rule + ' CONTROL: ' + id + ' did not open (' + (!r.up ? 'the game was not up' : !opened ? 'no window' : 'its foot or its sheet was missing') + ' at ' + JSON.stringify(o.viewport || SMALL) + ')');
  const click = async (q) => { await page.click(w(id) + q, { timeout: 4000 }).catch(() => fails.push(rule + ' ' + id + ' has no press ' + q)); await page.waitForTimeout(350); };
  const act = (a, more = '') => click('[data-hs-act="' + a + '"]' + more);
  const words = (q) => page.$eval(w(id) + q, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
  const has = async (q) => !!(await page.$(w(id) + q));
  const done = async () => { if (r.errors.length) fails.push(rule + ' console errors in ' + id + ': ' + r.errors.slice(0, 2).join(' | ')); await r.ctx.close(); };
  /* a press that must ask, send nothing on Cancel, and send one intent on the yes */
  const asks = async (press, line, re, want) => {
    const n = srv.sent(re).length;
    await press();
    const q = await words('.so-foot');
    if (!line.test(q) || srv.sent(re).length !== n) { fails.push(rule + ' the press asked ' + JSON.stringify(q) + ' and sent ' + (srv.sent(re).length - n)); return; }
    await act('so-no');
    if (srv.sent(re).length !== n) fails.push(rule + ' Cancel sent ' + JSON.stringify(srv.sent(re).slice(n)));
    await press();
    await act('so-yes');
    await page.waitForTimeout(400);
    const b = srv.sent(re).slice(n);
    if (b.length !== 1 || !want(b[0][1])) fails.push(rule + ' the yes sent ' + JSON.stringify(b));
  };
  return { ...r, ok: drawn, srv, click, act, words, has, done, asks };
}

/* the window as a player sees it: the foot inside it, nothing sideways, no press's words cut, its pictures loaded */
const LOOK = (q) => {
  const so = document.querySelector(q + '.so'), win = so.closest('.hs-win').getBoundingClientRect(), foot = so.querySelector('.so-foot').getBoundingClientRect(), vis = (e) => e.getClientRects().length > 0;
  const cut = [...so.querySelectorAll('button')].filter((b) => vis(b) && b.scrollWidth > b.clientWidth + 1).map((b) => b.innerText);
  const out = [...so.querySelectorAll('button, input, textarea')].filter((b) => vis(b) && !b.closest('.so-cl-list, .so-lb-scroll, .so-post, [data-short="hunt"] .so-lb-list')).filter((b) => { const r = b.getBoundingClientRect(); return r.right > win.right || r.left < win.left || r.bottom > win.bottom - 8; }).map((b) => b.innerText || b.name);
  /* the picked board in view in its list, which scrolls in a hunt on a short screen */
  const on = so.querySelector('.so-lb-b.is-on'), at = on && on.getBoundingClientRect(), list = on && on.parentElement.getBoundingClientRect();
  return { cut, out, seen: !on || (at.top >= list.top - 1 && at.bottom <= list.bottom + 1), foot: foot.height > 15 && foot.bottom < win.bottom - 8, wide: so.scrollWidth <= so.clientWidth + 1 && so.scrollHeight <= so.clientHeight + 1 };
};
async function looks(open, shot, fails) {
  const camp = S.party(), VIEWS = [['hunt-party', camp, {}, ['[data-tab="more"]', '[data-tab="invites"]']], ['hunt-party', S.invited, {}, ['[data-tab="invites"]']], ['friends', S.party(), {}, ['[data-tab="requests"]', '[data-tab="blocked"]']],
    ['clan', S.alone, {}, ['[data-tab="requests"]', '[data-tab="sent"]']], ['clan', rich, { hr_clan_roster: S.clanless }, ['[data-tab="found"]']], ['honor', S.alone, {}, ['[data-board="gold_given"]', '[data-board="trade:mining"]']],
    ['clan', S.clanBoss('idle'), {}, ['[data-tab="boss"]']], ['clan', S.clanBoss('live'), {}, ['[data-tab="boss"]']], ['clan', S.clanBoss('fell'), {}, ['[data-tab="boss"]']], ['clan', S.clanBoss('open'), {}, ['[data-tab="boss"]']]];
  /* town at each size, then a hunt at the two smallest: the window starts under the hunt's plate, 86 px shorter. Two pages at a time (each is a
     browser context of its own), so the sizes cost half the wait */
  const jobs = [...[...SIZES, ...BETWEEN].map((v) => [v, false]), [SMALL, true], [BETWEEN[1], true]].flatMap(([viewport, hunt]) => VIEWS.map((view, i) => ({ viewport, hunt, view, i })))
    .filter((j) => !BETWEEN.includes(j.viewport) || TALL.includes(j.i));
  const one = async ({ viewport, hunt, view: [id, env, rpc, tabs], i }) => {
    const r = await up(open, fails, 'SO-1', id, hunt ? S.inHunt(env === camp ? S.party({ hunting: true }) : env) : env, { viewport, rpc, fonts: true });
    /* Settings has a tab of its own on a short screen only */
    for (const tab of r.ok ? [null, ...(BETWEEN.includes(viewport) ? [] : tabs.filter((q) => viewport === SMALL || !/more/.test(q)))] : []) {
      if (tab) await r.click(tab);
      await r.page.waitForTimeout(300);
      for (let i = 0; i < 40 && !r.srv.art.length; i++) await r.page.waitForTimeout(100);   // the window's art, on a busy machine
      await footStable(r.page, id, 8000);
      const l = await r.page.evaluate(LOOK, w(id)), name = id + '-' + i + (hunt ? '-hunt' : '') + (tab ? '-' + tab.replace(/\W+/g, '') : '');
      await shot(r.page, 'social-iron-' + name + '-' + viewport.width);
      if (l.cut.length || l.out.length || !l.seen || !l.foot || !l.wide || !r.srv.art.length) fails.push('SO-1 ' + name + ' at ' + viewport.width + 'x' + viewport.height + ' reads ' + JSON.stringify({ ...l, art: r.srv.art.length }));
    }
    await r.done();
  };
  await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); }));
}

/* a letter's lines, one under the next inside the card, their words whole, none on the wax seal (letter.png: 196 to 234 across, 26 to 66 down) or under the presses */
const FITS = (l) => {
  const c = l.getBoundingClientRect(), ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const rows = [...l.querySelectorAll('.so-l-r')], parts = [...l.children].filter((e) => e.getClientRects().length && e.tagName !== 'HR'), bad = [];
  parts.forEach((e, i) => { const a = e.getBoundingClientRect(), b = i && parts[i - 1].getBoundingClientRect(); if (b && a.top < b.bottom - 1) bad.push('over: ' + e.innerText); if (a.bottom > c.bottom - 6) bad.push('off the card: ' + e.innerText); });
  if (l.querySelector('hr').getBoundingClientRect().height < 1) bad.push('its rule squeezed out');
  for (const e of l.querySelectorAll('h3, .so-l-r > *, .so-l-names > span, .so-l-faces > span')) { const k = ink(e); if (!k.width) continue; if (k.right > c.left + 238) bad.push('past the edge: ' + e.innerText);
    if (k.right > c.left + 197 && k.top + 4 < c.top + 68 && k.bottom > c.top + 26) bad.push('on the seal: ' + e.innerText); }
  return { bad, rows: rows.length, text: l.innerText.replace(/\s+/g, ' ') };
};
/* an invitation into a hunt under way names its Depth Limit, in warning red past the safe Depths, before Join (1911-party-hunt-risk.sql); one the server says none of
   names the last hunt, as before; today's window says it in words */
async function boldLetter(open, fails, shot) {
  const env = (e) => { S.invited(e); e.party_invites[0].risk = 'bold'; e.party_invites[1].hunt = 'mill_cellar'; };
  const v = await up(open, fails, 'SO-2', 'hunt-party', env);
  if (v.ok) {
    await v.click('[data-tab="invites"]');
    const [bold, said] = [await v.words('.so-letter:nth-of-type(1)'), await v.words('.so-letter:nth-of-type(2)')], red = await v.words('.so-letter:nth-of-type(1) .so-l-r.is-warn b');
    await shot(v.page, 'social-iron-letter-bold');
    if (!/Rook\s*Meadowbrook Thicket\s*Depth Limit\s*Over 25/i.test(bold) || !/Over 25/i.test(red) || /Last Hunt/i.test(bold)) fails.push('SO-2 an invitation into a hunt past Depth 25 reads ' + JSON.stringify([bold, red]));
    if (!/Last Hunt\s*Mill Cellar/i.test(said) || /Risk|Bold|Depth/i.test(said)) fails.push('SO-2 an invitation with no Depth Limit told reads ' + JSON.stringify(said));
  }
  await v.done();
  /* the fullest letter: a ground, a Depth Limit, its Levels, four heroes and a hunt they leave, whole on the card and clear of its seal, on a town screen and a
     small laptop's, with short names and with long; and one that names the last hunt */
  const full = (name, told) => (e) => { S.invited(e); const [i, j] = e.party_invites; S.party()(e); e.name = name; e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 });
    e.party_invites = [Object.assign(i, { hunt: 'coppercap_warrens', share: 4, can: [0, 1, 2, 3] }, told ? { risk: 'bold' } : {}), j]; };
  for (const viewport of [SMALL, { width: 1366, height: 641 }]) for (const [name, told] of [['Maela', true], ['Theodric', true], ['Bartholomew Ashgrove', true], ['Theodric', false]]) {
    const f = await up(open, fails, 'SO-2', 'hunt-party', full(name, told), { viewport, fonts: true });
    if (f.ok) {
      await f.click('[data-tab="invites"]');
      const r = await f.page.$eval(w('hunt-party') + '.so-letter', FITS);
      await shot(f.page, 'social-iron-letter-full-' + name.slice(0, 5) + (told ? '' : '-last') + '-' + viewport.height);
      if (r.bad.length || r.rows !== (told ? 4 : 3) || !/Recommended Level \d+–\d+/.test(r.text)) fails.push('SO-2 the fullest invitation (' + name + (told ? ', past Depth 25' : '') + ') at ' + viewport.width + 'x' + viewport.height + ' reads ' + JSON.stringify(r));
    }
    await f.done();
  }
  const o = await up(open, fails, 'SO-2', 'hunt-party', env, { iron: false });
  if (o.ok) {
    const rows = await o.page.$$eval(w('hunt-party') + '.hw-invites > li', (l) => l.map((e) => e.textContent.replace(/\s+/g, ' ')));
    if (rows.length !== 2 || !/Hunting: Meadowbrook Thicket\. This hunt goes past Depth 25\. Heroes can die\./.test(rows[0]) || !/Last Hunt: Mill Cellar/.test(rows[1]) || /Depth/.test(rows[1])) fails.push('SO-2 today\'s invitations read ' + JSON.stringify(rows));
  }
  await o.done();
}

async function partyRules(open, fails, shot) {
  const r = await up(open, fails, 'SO-2', 'hunt-party', S.party());
  if (r.ok) {
    await r.click('[data-hs-act="so-pick"][data-i="2"]');
    await r.act('so-menu', ':visible');
    if (!/Inspect/.test(await r.page.evaluate(() => document.body.innerText))) fails.push('SO-2 the mark beside Promote opens no menu');
    await r.page.keyboard.press('Escape');
    await r.asks(() => r.act('lead-give', '[data-seat="2"]'), /Promote Rook to Party Leader\?/, /^hr_party_lead_give$/, (b) => b.p_seat === 2);
    await r.click('[data-tab="more"]');
    await r.asks(() => r.act('so-guide'), /Add a share for 6,480 gp\?/, /^hr_guide_(hire|share)/, () => true);
    await r.page.fill(w('hunt-party') + '.so-field input', 'Wren');
    await r.act('so-name');
    const inv = r.srv.sent(/^hr_hunt_party_invite$/);
    if (inv.length !== 1 || inv[0][1].p_name !== 'Wren') fails.push('SO-2 a typed name sent ' + JSON.stringify(inv));
    await r.asks(() => r.act('so-disband'), /Disband the party\?/, /^hr_hunt_party_disband/, () => true);
  }
  await r.done();
  /* a hero with no party: its own card stands at the fire, whole, and the ground is its to choose */
  const a = await up(open, fails, 'SO-2', 'hunt-party', S.alone);
  if (a.ok) {
    const seat = await a.words('.so-seat'), ground = await a.has('.so-foot [data-hs-act="party-hunts"]');
    if (!/Level\s*\d+/i.test(seat) || !/In Havora/.test(seat) || !ground) fails.push('SO-2 a hero with no party reads ' + JSON.stringify(seat) + (ground ? '' : ', with no Choose Hunting Ground'));
  }
  await a.done();
  const h = await up(open, fails, 'SO-2', 'hunt-party', S.party({ hunting: true }), { viewport: SIZES[1] });
  if (h.ok) await h.asks(async () => { await h.click('[data-hs-act="so-pick"][data-i="2"]'); await h.act('so-kick', '[data-seat="2"]'); }, /Remove Rook/, /^hr_hunt_party_kick/, (b) => b.p_seat === 2);
  await h.done();
  /* four heroes with the longest names: each whole, apart from the next and on its letter, above the presses (T127) */
  const n = await up(open, fails, 'SO-2', 'hunt-party', (e) => { S.invited(e); e.name = 'Bartholomew Ashgrove'; e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); Object.assign(e.party_invites[0], { share: 4, can: [0, 1, 2, 3] }); });
  if (n.ok) {
    await n.click('[data-tab="invites"]');
    const bad = await n.page.$eval(w('hunt-party') + '.so-letter', (l) => {
      const at = (e) => e.getBoundingClientRect(), card = at(l), acts = at(l.querySelector('.so-l-acts')), all = [...l.querySelectorAll('.so-l-names > span')], r = all.map(at), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom - 2 && b.top < a.bottom - 2;
      return all.length !== 4 || !all.every((e) => e.innerText === 'Bartholomew Ashgrove') || r.some((a, i) => a.right > card.right - 20 || a.bottom > acts.top || a.height > 24 || r.some((b, k) => k > i && hit(a, b))) || acts.bottom > card.bottom - 8 ? l.innerText.replace(/\s+/g, ' ') : '';
    });
    await shot(n.page, 'social-iron-letter-long-names');
    if (bad) fails.push('SO-2 the names on an invitation run together or off it: ' + bad);
  }
  await n.done();
  const v = await up(open, fails, 'SO-2', 'hunt-party', S.invited);
  if (v.ok) {
    await v.click('[data-tab="invites"]');
    const second = await v.words('.so-letter:nth-of-type(2)');
    if (!/Party Full/.test(second) || !(await v.has('.so-letter:nth-of-type(2) [data-hs-act="accept"]:disabled'))) fails.push('SO-2 an invitation to a full party reads ' + JSON.stringify(second));
    await v.act('accept');
    const j = v.srv.sent(/join_with/);
    if (j.length !== 1 || j[0][1].p_invite !== S.id(70)) fails.push('SO-2 Join Party sent ' + JSON.stringify(j));
  }
  await v.done();
  /* the tab counts them all, so all are there to answer (three invitations, two drawn) */
  const m = await up(open, fails, 'SO-2', 'hunt-party', (e) => { S.invited(e); e.party_invites.push({ id: S.id(72), hunt: 'mill_cellar', from: 'Vesper', share: 1, can: [0], bar: null }); });
  if (m.ok) {
    await m.click('[data-tab="invites"]');
    await shot(m.page, 'social-iron-three-letters');
    await m.click('.so-letter:nth-of-type(3) [data-hs-act="accept"]');
    const j = m.srv.sent(/join_with/), seen = await m.page.$eval(w('hunt-party') + '.so-letters', (l) => { const a = l.getBoundingClientRect(), b = l.lastElementChild.getBoundingClientRect(); return [l.children.length, b.left >= a.left - 1 && b.right <= a.right + 1 && b.bottom <= a.bottom + 1]; });
    if (j.length !== 1 || j[0][1].p_invite !== S.id(72) || seen.join() !== '3,true') fails.push('SO-2 the third invitation: Join sent ' + JSON.stringify(j) + ', drawn whole ' + JSON.stringify(seen));
  }
  await m.done();
  await boldLetter(open, fails, shot);
}

async function friendRules(open, fails) {
  const r = await up(open, fails, 'SO-3', 'friends', S.party());
  if (r.ok) {
    await r.click('[data-hs-act="fr-pick"][data-id="' + S.ROOK + '"]');
    await r.click('[data-hs-act="fr-pick"][data-id="' + S.WREN + '"]');
    await r.click('[data-hs-act="fr-pick"][data-id="' + S.ROOK + '"]');
    const asked = r.srv.sent(/^hr_friend_heroes/).filter(([, b]) => b.p_target === S.ROOK).length;
    if (asked !== 1) fails.push('SO-3 one friend\'s heroes were read ' + asked + ' times');
    await r.act('fr-star', '[data-id="' + S.ROOK + '"]');
    await r.page.fill(w('friends') + '.so-memo textarea', 'Good tank');
    await r.page.keyboard.press('Tab');
    await r.page.waitForTimeout(400);
    const marks = r.srv.sent(/^hr_friend_mark/).map(([, b]) => b);
    if (!same(marks, [{ p_target: S.ROOK, p_favorite: true, p_note: null }, { p_target: S.ROOK, p_favorite: null, p_note: 'Good tank' }])) fails.push('SO-3 a star and a note sent ' + JSON.stringify(marks));
    await r.click('[data-tab="requests"]');
    await r.act('fr-yes');
    /* the last request taken leads on to the new friend, never to an empty list (the sense audit 2026-12-27, 35) */
    if (!(await r.page.waitForSelector(w('friends') + '[data-tab="friends"].is-on', { timeout: 5000 }).catch(() => null))) fails.push('SO-3 the last request accepted leaves the player on an empty Requests tab');
    await r.click('[data-tab="requests"]');
    await r.act('fr-back');
    await r.click('[data-tab="blocked"]');
    await r.act('fr-unblock');
    const said = r.srv.sent(/^hr_(friend_answer|friend_remove|block_set)/);
    if (!same(said, [['hr_friend_answer', { p_target: S.id(5), p_accept: true }], ['hr_friend_remove', { p_target: S.id(6) }], ['hr_block_set', { p_target: S.id(9), p_on: false }]])) fails.push('SO-3 the answers sent ' + JSON.stringify(said));
    /* the notice of a request opens the tab that lists it (town review T142) */
    await r.page.keyboard.press('n');
    await r.page.waitForTimeout(500);
    const told = await r.page.evaluate(() => { const b = [...document.querySelectorAll('[data-hs-act="alert-do"]')].find((x) => /Open Friends/.test(x.textContent)); if (b) b.click(); return !!b; });
    await r.page.waitForTimeout(700);
    const tab = await r.page.evaluate((q) => { const e = document.querySelector(q + '.so-tabs [aria-selected="true"]'); return e && e.getAttribute('data-tab'); }, w('friends'));
    if (!told || tab !== 'requests') fails.push('SO-3 ' + (told ? 'the notice of a friend request opened ' + tab : 'CONTROL: no notice of a friend request'));
  }
  await r.done();
  const old = S.friends(true); old.friends[0].doing = S.TRAINS;
  const o = await up(open, fails, 'SO-3', 'friends', S.alone, { rpc: { hr_social_state: old, hr_social_poll: old, hr_friend_heroes: { ok: false, error: 'not_found' } } });
  if (o.ok) {
    /* a friend at the Training Yard trains; it doesn't hunt there (town review T161) */
    await o.click('[data-hs-act="fr-pick"][data-id="' + S.ROOK + '"]');
    const line = await o.words('[data-hs-act="fr-pick"][data-id="' + S.ROOK + '"]'), facts = await o.words('.so-facts');
    if (!/Training Melee/.test(line) || /Hunting/.test(line)) fails.push('SO-3 a friend who trains reads ' + JSON.stringify(line));
    if (!/Activity ?Training Melee/i.test(facts) || !/Location ?Training Yard/i.test(facts)) fails.push('SO-3 the facts of a friend who trains read ' + JSON.stringify(facts));
    const all = await o.words('.so');
    if (/EMBR|Emberwatch|No Clan|Good tank/.test(all) || await o.has('.so-star') || await o.has('.so-memo textarea')) fails.push('SO-3 a server that sends no marks shows ' + JSON.stringify(all));
  }
  await o.done();
}

/* SO-13: a person the server names with no id (2124) stands in each list as the one beside it does, and each press sends what the server takes */
async function named(open, fails) {
  const who = { id: null, name: 'Bram Holt', slot: null }, asked = S.friends(false); asked.outgoing.push(who); asked.blocks.push(who);
  const row = (r, act) => r.page.evaluate(([q, a]) => [...document.querySelectorAll(q + '[data-hs-act="' + a + '"]')].map((b) => { const l = b.closest('.so-lan, .so-asks'); return [l.innerText.replace(/\s+/g, ' ').replace(/Petra|Bram Holt|Grendel|Corin/, 'NAME'), b.innerText, b.disabled]; }), [w(r.id), act]);
  const alike = async (r, act, n) => { const rows = await row(r, act); if (rows.length !== n || rows.some((x) => !same(x, rows[0]))) fails.push('SO-13 ' + r.id + ': the rows of ' + act + ' read ' + JSON.stringify(rows)); };
  const f = Object.assign(await up(open, fails, 'SO-13', 'friends', S.alone, { rpc: { hr_social_state: asked, hr_social_poll: asked } }), { id: 'friends' });
  if (f.ok) {
    await f.click('[data-tab="requests"]'); await alike(f, 'fr-back', 2);
    await f.act('fr-back', '[data-id="Bram Holt"]');
    const back = f.srv.sent(/^hr_friend_remove/).map(([, b]) => b.p_target);
    if (!same(back, ['Bram Holt'])) fails.push('SO-13 Cancel Request sent ' + JSON.stringify(back));
    await f.click('[data-tab="blocked"]'); await alike(f, 'fr-unblock', 2);
    await f.act('fr-unblock', '[data-id="Bram Holt"]');
    const free = f.srv.sent(/^hr_block_set/).map(([, b]) => [b.p_target, b.p_on]);
    if (!same(free, [['Bram Holt', false]])) fails.push('SO-13 Unblock sent ' + JSON.stringify(free));
  }
  await f.done();
  const crew = S.roster('leader'), clan = typeof crew === 'function' ? crew({}) : crew; clan.invited.push({ id: null, name: 'Bram Holt', invite: S.id(77), expires_ms: null });
  const c = Object.assign(await up(open, fails, 'SO-13', 'clan', S.alone, { rpc: { hr_clan_roster: clan, clan_invite_revoke: { ok: true } } }), { id: 'clan' });
  if (c.ok) {
    await c.click('[data-tab="sent"]'); await alike(c, 'cl-revoke', 2);
    await c.act('cl-revoke', '[data-id="' + S.id(77) + '"]');
    const off = c.srv.sent(/^clan_invite_revoke/).map(([, b]) => b.p_user_id);
    if (!same(off, [S.id(77)])) fails.push('SO-13 Cancel Invitation sent ' + JSON.stringify(off));
    /* Chat over the Clan window on a small laptop hides what it lies on: their words printed over each other (the second party audit, 2026-12-27) */
    await c.page.setViewportSize({ width: 1366, height: 641 }); await pressBar(c.page, 'chat'); await c.page.waitForTimeout(800);
    const lies = await c.page.evaluate((q) => { const chat = document.querySelector('[data-hs-win="chat"]:not(.is-leaving)'), a = chat && chat.getBoundingClientRect(), b = document.querySelector(q.trim()).getBoundingClientRect(); return chat ? { over: a.right > b.left && a.top < b.bottom, plate: getComputedStyle(chat).backgroundColor } : null; }, w('clan'));
    if (!lies || !lies.over || !/^rgb\(/.test(lies.plate)) fails.push('SO-13 Chat over the Clan window reads ' + JSON.stringify(lies));
  }
  await c.done();
}

async function clanRules(open, fails) {
  const r = await up(open, fails, 'SO-4', 'clan', S.alone), pick = '[data-hs-act="cl-pick"][data-id="' + S.id(20) + '"]';
  if (r.ok) {
    const wren = await r.words('[data-hs-act="cl-pick"][data-id="' + S.id(24) + '"]');
    if (!/Training Melee/.test(wren) || /Hunting/.test(wren)) fails.push('SO-4 a member who trains reads ' + JSON.stringify(wren));
    await r.click(pick);
    await r.asks(() => r.act('cl-rank'), /Demote Ysolde to Member\?/, /^hr_clan_rank/, (b) => JSON.stringify(b).includes(S.id(20)) && JSON.stringify(b).includes('member'));
    if (!(await r.has('[data-hs-act="cl-hand"]'))) await r.click(pick);
    await r.asks(() => r.act('cl-hand'), /Transfer leadership to Ysolde\?/, /^hr_clan_rank/, (b) => JSON.stringify(b).includes('leader'));
    if (!(await r.has('[data-hs-act="cl-kick"]'))) await r.click(pick);
    await r.asks(() => r.act('cl-kick'), /Remove Ysolde from the clan\?/, /clan_kick/, (b) => JSON.stringify(b).includes(S.id(20)));
  }
  await r.done();
  const n = await up(open, fails, 'SO-4', 'clan', rich, { rpc: { hr_clan_roster: S.clanless } });
  if (n.ok) {
    await n.click('[data-hs-act="cl-pick"][data-id="' + S.id(82) + '"]');
    const foot = await n.words('.so-foot');
    if (!/Clan Full/.test(foot) || await n.has('.so-foot [data-hs-act="cl-join"]:not(:disabled)')) fails.push('SO-4 a full clan\'s foot reads ' + JSON.stringify(foot));
    await n.click('[data-tab="found"]');
    await n.page.fill(w('clan') + '[name="name"]', 'Ash Company');
    await n.page.fill(w('clan') + '[name="tag"]', 'ash');
    await n.asks(async () => { await n.act('cl-found'); await n.page.waitForTimeout(400); }, /Found Ash Company for 100,000 gp\?/, /^hr_clan_found/, (b) => JSON.stringify(b).includes('Ash Company') && JSON.stringify(b).includes('100000'));
  }
  await n.done();
  /* played 2026-12-24: with no clan in the world the first look was an empty list, the way to found one behind a tab */
  const e = await up(open, fails, 'SO-4', 'clan', rich, { rpc: { hr_clan_roster: { ...S.clanless, invites: [], requests: [] }, hr_clan_browser: { ...S.clans, clans: [] } } });
  if (e.ok) {
    if (!(await wait(e.page, (q) => { const x = document.querySelector(q); return !!x && x.getClientRects().length > 0; }, w('clan') + '[name="tag"]', 6000))) fails.push('SO-4 with no clan to browse the window opens on ' + JSON.stringify((await e.words('.so')).slice(0, 200)));
    await e.click('[data-tab="find"]');
    if (!/No clans/i.test(await e.words('.so-cl-list'))) fails.push('SO-4 Browse can\'t be opened with no clan in it: ' + JSON.stringify(await e.words('.so-cl-list')));
  }
  await e.done();
}

const RPC_OK = Object.fromEntries(['call', 'enter', 'claim', 'collect'].map((v) => ['hr_clan_boss_' + v, v === 'collect' ? { ok: true, paid: { item: 'cache_hasks_ford', qty: 1 } } : { ok: true }]));
async function bossRules(open, fails, shot) {
  const at = async (stand, o = {}, more = {}) => {
    const r = await up(open, fails, 'SO-13', 'clan', S.clanBoss(stand, more), { rpc: RPC_OK, ...o });
    /* his attacks ship switched off (foe-attacks.js ATTACK_SWITCH); off, tests/other-browsers.mjs OB-4 holds the page */
    if (r.ok) await r.page.evaluate(() => { const v = (performance.getEntriesByType('resource').find((e) => /foe-attacks\.js/.test(e.name)) || {}).name; return import(v).then((m) => { m.ATTACK_SWITCH.live = true; }); });
    if (r.ok && o.iron !== false) await r.click('[data-tab="boss"]');
    return r;
  };
  const one = async (r, press, re, want, what) => {
    const n = r.srv.sent(re).length;
    await press();
    await r.page.waitForTimeout(400);
    const b = r.srv.sent(re).slice(n);
    if (b.length !== 1 || !want(b[0][1])) fails.push('SO-13 ' + what + ' sent ' + JSON.stringify(b));
  };
  const plain = await up(open, fails, 'SO-13', 'clan', S.alone);
  if (plain.ok && await plain.has('[data-tab="boss"]')) fails.push('SO-13 the tab stands with no section from the server');
  await plain.done();

  const c = await at('idle');
  if (c.ok) await c.asks(() => c.act('cb-call'), /Call the Rat King\?/, /^hr_clan_boss_call$/, (b) => b.p_slot === 0 && !!b.p_idem);
  await c.done();
  const m = await at('idle', {}, { can_call: false });
  if (m.ok && await m.has('[data-hs-act="cb-call"]')) fails.push('SO-13 a member who may not call has the press');
  await m.done();

  const l = await at('live', {}, { min_level: 1 });
  if (l.ok) {
    const page = await l.words('.so-cb');
    for (const re of [/Broken by Wren/, /310 \/ 500/, /Mace Swing Counter: Unknown/, /Heroes Fighting 12/, /Rat King Defeats 4 \/ 6/, /41%/]) if (!re.test(page)) fails.push('SO-13 the fight reads ' + JSON.stringify(page) + ', no ' + re);
    await shot(l.page, 'social-iron-clan-boss-send');
    await one(l, () => l.act('cb-enter'), /^hr_clan_boss_enter$/, (b) => b.p_slot === 0 && !!b.p_idem, 'Send');
  }
  await l.done();
  /* a hero at a job: Stop Job stands beside the reason, as at the Tower (2026-12-27) */
  const set = S.clanBoss('live', { min_level: 1 }), held = await up(open, fails, 'SO-13', 'clan', (e) => { set(e); e.trade_jobs = { trades: {}, job: { id: '00000000-0000-4000-a000-0000000000b6', recipe: 'ore_b0', name: 'Mine Copper Ore', count: 5, started_at: new Date(Date.parse(e.now) - 36e5).toISOString(), ends_at: new Date(Date.parse(e.now) + 18e6).toISOString() } }; }, { rpc: { ...RPC_OK, hr_trade_job_end: { ok: true } } });
  if (held.ok) {
    await held.click('[data-tab="boss"]');
    if (!/Mine Copper Ore/.test(await held.words('.so-foot')) || !await held.has('[data-hs-act="cb-enter"]:disabled') || !await held.has('.so-foot [data-hs-act="cb-stop-jobs"]')) fails.push('SO-13 with a hero at a job the foot reads ' + JSON.stringify(await held.words('.so-foot')));
    else await one(held, () => held.act('cb-stop-jobs'), /^hr_trade_job_end$/, () => true, 'Stop Job');
    await shot(held.page, 'social-iron-clan-boss-held');
  }
  await held.done();
  const spent = await at('live', {}, { min_level: 1, mine: { ms: 8 * 3600000, points: 1, heroes: 1, may_claim: false, piece: null } });
  if (spent.ok && (!/No fight time left this week/.test(await spent.words('.so-foot')) || !await spent.has('[data-hs-act="cb-enter"]:disabled'))) fails.push('SO-13 a member out of fight time reads ' + JSON.stringify(await spent.words('.so-foot')));
  await spent.done();

  /* he has fallen and his room is still open: who plays late can be sent, and nothing can be claimed yet */
  const p = await at('open', {}, { min_level: 1, mine: null });
  if (p.ok) {
    const page = await p.words('.so-cb');
    for (const re of [/Defeated/, /Claims Open In 1d 7h/, /2 pieces for every 3 full parties/]) if (!re.test(page)) fails.push('SO-13 the open room reads ' + JSON.stringify(page) + ', no ' + re);
    if (await p.has('[data-hs-act="cb-claim"]') || /No pieces/.test(page)) fails.push('SO-13 the open room offers a claim, or says there are no pieces');
    await one(p, () => p.act('cb-enter'), /^hr_clan_boss_enter$/, () => true, 'Send after the fall');
  }
  await p.done();

  const f = await at('fell');
  if (f.ok) {
    await one(f, () => f.act('cb-claim', '[data-n="2"]'), /^hr_clan_boss_claim$/, (b) => b.p_piece === 2, 'Claim');
    await one(f, () => f.act('cb-claim', '[data-n="none"]'), /^hr_clan_boss_claim$/, (b) => 'p_piece' in b && b.p_piece === null, 'Withdraw');
    await one(f, () => f.act('cb-collect'), /^hr_clan_boss_collect$/, () => true, 'Collect Reward');
    if (!/Sent to Storage: Hask's Toll Chest ×1/.test(await f.words('.so-foot'))) fails.push('SO-13 Collect Reward says ' + JSON.stringify(await f.words('.so-foot')));
  }
  await f.done();
  /* a member who claimed nothing is entered, or passes */
  const n = await at('fell', {}, { mine: { ms: 8 * 3600000, points: 1, heroes: 1, falls: 40, passed: false, may_claim: true, piece: null } });
  if (n.ok) {
    if (!/Claimed Piece Automatic/.test(await n.words('.so-cb'))) fails.push('SO-13 a member with no claim reads ' + JSON.stringify(await n.words('.so-cb')));
    await one(n, () => n.act('cb-claim', '[data-n="none"]'), /^hr_clan_boss_claim$/, (b) => b.p_piece === null, 'Pass on Spoils');
  }
  await n.done();
  /* today's window (phones): the same facts and presses over the members */
  const o = await at('fell', { iron: false });
  if (o.ok) {
    const page = await o.words('.hcl-boss');
    if (!/Barrow Knight's Blade/.test(page) || !/Claims Close In/.test(page)) fails.push('SO-13 today\'s window reads ' + JSON.stringify(page));
    await one(o, () => o.act('cb-claim', '[data-n="2"]'), /^hr_clan_boss_claim$/, (b) => b.p_piece === 2, 'a claim in today\'s window');
    await shot(o.page, 'social-today-clan-boss');
  }
  await o.done();
}

async function honorRules(open, fails) {
  const r = await up(open, fails, 'SO-5', 'honor', S.alone);
  if (r.ok) {
    const all = await r.words('.so');
    if (!/VARRIC/i.test(all) || !/HESPER/i.test(all) || !/SUNNIVA/i.test(all) || !/10th Petra ?You/.test(await r.words('.so-mine'))) fails.push('SO-5 the board reads ' + JSON.stringify(all.slice(0, 400)));
    await r.click('[data-board="gold_given"]');
    if ((await r.page.$$eval(w('honor') + '.so-lb-b.is-on', (l) => l.map((e) => e.getAttribute('data-board')).join())) !== 'gold_given') fails.push('SO-5 the picked board is not the one marked');
    const read = r.srv.sent(/leaderboard/).map(([, b]) => b.p_board);
    if (read[read.length - 1] !== 'gold_given' || !/Gold Given This Month/.test(await r.words('.so-foot'))) fails.push('SO-5 Gold Given read ' + JSON.stringify(read));
    await r.click('[data-hs-act="who"][data-rank="1"]');
    if (!(await wait(r.page, (q) => { const e = document.querySelector(q); return !!e && /EQUIPMENT/i.test(e.innerText) && /Emberwatch/.test(e.innerText); }, w('inspect') + '.so-pf', 6000))) fails.push('SO-5 a name opens no Character Profile');
  }
  await r.done();
  const g = await up(open, fails, 'SO-5', 'honor', S.alone, { rpc: { hr_inspect: { ok: false, error: 'no_character' } } });
  if (g.ok) {
    await g.click('[data-hs-act="who"][data-rank="1"]');
    if (!(await wait(g.page, (q) => { const e = document.querySelector(q); return !!e && /Player unavailable/.test(e.innerText); }, w('inspect') + '.so-pf', 6000))) fails.push('SO-5 a hero who hides reads ' + JSON.stringify(await g.page.$eval(w('inspect') + '.so-pf', (e) => e.innerText).catch(() => '')));
  }
  await g.done();
  /* the profile's own key, with no player picked: this account's hero as others see it, asked once (H107: an empty window) */
  const asked = [], own = await up(open, fails, 'SO-5', 'honor', S.alone, { rpc: { hr_inspect: (b) => { asked.push(b); return typeof S.profile === 'function' ? S.profile(b) : S.profile; } } });
  if (own.ok) {
    await own.page.keyboard.press('i');
    if (!(await wait(own.page, (q) => { const e = document.querySelector(q); return !!e && /EQUIPMENT/i.test(e.innerText); }, w('inspect') + '.so-pf', 6000)) || asked.length !== 1 || !asked[0].p_target) fails.push('SO-5 the I key opens ' + JSON.stringify([asked, await own.page.$eval(w('inspect'), (e) => e.innerText).catch(() => 'nothing')]));
  }
  await own.done();
}

/* A press on a player's Report (the menu `opens` leaves up) opens the Report Player window for that player. */
async function reports(r, fails, from, name, opens) {
  await opens();
  await r.page.waitForTimeout(250);
  const said = await r.page.evaluate(() => { const b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim() === 'Report' && x.getClientRects().length); if (b) b.click(); return !!b; });
  const up = said && await wait(r.page, (n) => { const e = document.querySelector('[data-hs-win="report-player"]'); return !!e && e.innerText.includes(n); }, name, 6000);
  if (!up) fails.push('SO-7 Report from ' + from + (said ? ' opened no Report Player window for ' + name : ' is not in the menu'));
  await r.page.evaluate(() => { const c = document.querySelector('[data-hs-close="report-player"]'); if (c) c.click(); });
  await r.page.waitForTimeout(300);
}
const CHAT = { ok: true, party: null, clan: null, lines: [{ id: S.id(60), channel: 'global', from_id: S.ROOK, from_name: 'Rook', from_slot: 0, name: 'Rook', body: 'Anyone for the Cellar?', level: 15, created_at: '2026-12-22T18:00:00Z' }] };
async function crierMuted(open, fails, shot) {
  const lines = [...CHAT.lines, { ...CHAT.lines[0], id: S.id(61), body: 'Selling Steel Hatchets', crier: true, created_at: '2026-12-22T18:01:00Z' }];
  const srv = server({ hr_chat_recent: { ...CHAT, lines } }, true), r = await open({ viewport: SMALL, before: srv.before, mutateEnv: S.party(), oneHero: false }), page = r.page;
  const seen = (paid) => wait(page, (want) => { const b = document.querySelector('.hk-chat .hc-log.is-on'), s = b ? b.innerText : ''; return s.includes('Anyone for the Cellar?') && s.includes('Selling Steel Hatchets') === want; }, paid, 8000);
  if (r.up && !(await page.$('.hk-chat'))) await pressBar(page, 'chat');
  if (!r.up || !(await seen(true))) { fails.push('SO-14 CONTROL: Chat shows no paid line beside a player\'s'); await r.ctx.close(); return; }
  const press = (q) => page.click(q, { timeout: 4000 }).catch(() => fails.push('SO-14 nothing to press at ' + q));
  await press('.hk-chat .hc-crier-mark');
  const menu = await page.$$eval('.hw-menu [role="menuitem"]', (l) => l.map((b) => b.textContent.trim())).catch(() => []);
  if (menu.join() !== 'Mute Town Crier') fails.push('SO-14 the mark\'s menu holds ' + JSON.stringify(menu));
  await shot(page, 'crier-menu');
  await press('.hw-menu [data-hs-act="crier-mute"]');
  const says = await page.waitForSelector('body > .char-strip-note.is-on', { timeout: 2500 }).then((e) => e.textContent()).catch(() => '');
  if (!/Settings/.test(says)) fails.push('SO-14 the mute says ' + JSON.stringify(says) + ', not where to turn it on');
  await shot(page, 'crier-note');
  if (!(await seen(false))) fails.push('SO-14 muted, and the paid line still shows, or the player\'s went too');
  await shot(page, 'crier-muted');
  await press('.hk-chat .hk-cog');
  await page.waitForTimeout(300);
  const sw = '.hk-set [data-hs-act="chat-crier"]';
  if ((await page.getAttribute(sw, 'aria-checked').catch(() => null)) !== 'false') fails.push('SO-14 Chat Settings does not read the Town Crier as off');
  await shot(page, 'crier-switch');
  await press(sw);
  if (!(await seen(true))) fails.push('SO-14 on again, the paid line did not come back');
  if (r.errors.length) fails.push('SO-14 console errors: ' + r.errors.slice(0, 2).join(' | '));
  await r.ctx.close();
}
async function kept(open, fails) {
  const press = (r, q, button) => () => r.page.click(q, { button, timeout: 4000 }).catch(() => fails.push('SO-7 nothing to press at ' + q)), right = (r, q) => press(r, q, 'right');
  const f = await up(open, fails, 'SO-7', 'friends', S.party(), { rpc: { hr_chat_recent: CHAT } });
  if (f.ok) {
    await f.click('[data-hs-act="fr-pick"][data-id="' + S.ROOK + '"]');
    await reports(f, fails, 'a friend', 'Rook', () => f.act('fr-menu'));
    await f.act('fr-profile');
    await wait(f.page, (q) => !!document.querySelector(q), w('inspect') + '[data-hs-act="more"]', 6000);
    await reports(f, fails, 'the Character Profile', 'Rook', press(f, w('inspect') + '[data-hs-act="more"]', 'left'));
    await reports(f, fails, 'a chat name', 'Rook', right(f, '.hc-name'));
  }
  await f.done();
  const p = await up(open, fails, 'SO-7', 'hunt-party', S.party());
  if (p.ok) {
    await reports(p, fails, 'a party seat', 'Rook', right(p, w('hunt-party') + '.so-seat:nth-child(3)'));
    await openWin(p.page, KEY['hunt-party'], 'hunt-party');
    await p.page.focus(w('hunt-party') + '.so-field input');
    const says = await p.page.$eval(w('hunt-party') + '.so-field-says', (e) => (getComputedStyle(e).visibility === 'visible' ? e.innerText : ''));
    if (!/Party full/.test(says)) fails.push('SO-7 a full party says before an invite ' + JSON.stringify(says));
  }
  await p.done();
  const m = await up(open, fails, 'SO-7', 'hunt-party', S.party({ friendLeads: true }));
  if (m.ok) {
    const waits = await m.words('.so-foot');
    if (!/Awaiting Rook/.test(waits)) fails.push('SO-7 a member in town reads ' + JSON.stringify(waits));
    await m.click('[data-tab="more"]');
    const rule = await m.words('.so-set');
    if (!/When Stamina or Supplies Run Out Keep Hunting(?! Everyone)/.test(rule) || !/When a Hero Dies or a Bag Fills Keep Hunting(?! Everyone)/.test(rule) || await m.has('.so-seg')) fails.push('SO-7 a member reads the leader\'s choice as ' + JSON.stringify(rule));
  }
  await m.done();
  const i = await up(open, fails, 'SO-7', 'hunt-party', S.invited);
  if (i.ok && !(await i.has('.so-letter [data-hs-act="accept"]'))) fails.push('SO-7 a waiting invitation does not open first');
  await i.done();
  const c = await up(open, fails, 'SO-7', 'clan', S.alone);
  if (c.ok) await reports(c, fails, 'a clan member', 'Ysolde', right(c, w('clan') + '[data-hs-act="cl-pick"][data-id="' + S.id(20) + '"]'));
  await c.done();
}

async function switchOff(open, fails) {
  for (const [id, live] of [['hunt-party', '.hw-party'], ['friends', '.hw-friends'], ['clan', '.hw-clan'], ['honor', '.hw-honor']]) {
    const r = await up(open, fails, 'SO-6', id, S.party(), { iron: false });
    await r.page.waitForTimeout(700);
    const o = await r.page.evaluate((q) => ({ is: (document.querySelector(q + '.hs-win-body') || {}).innerHTML ? document.querySelector(q + '.hs-win-body').innerText.length : 0, so: document.querySelectorAll('.so, .so-host, .is-iron').length,
      asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-social|(party|friends|clan|honor|inspect)-iron|social-iron\/(?!door)|assets\/ui\/iron\/social|text\/late\/crew/.test(u)) }), w(id));
    if (o.is < 20 || o.so || o.asked.length) fails.push('SO-6 with the switch off ' + id + ' (' + live + ') reads ' + JSON.stringify(o));
    await r.done();
  }
}

/* twenty letters, the most a hero's name holds, in a party of four and among the friends (the town review's T33) */
async function longNames(open, shot, fails) {
  const LONG = 'Bartholomew Ironwood';
  const env = (e) => { S.party()(e); for (const m of e.party.members) if (m.name !== 'Maela') m.name = LONG; for (const p of e.party_people) p.name = p.player = LONG; };
  /* and an ordinary name of two words under the leader's crown (T59) */
  const two = (e) => { S.party()(e); e.name = e.party.members[0].name = 'Ada Thorn'; };
  const people = S.friends(false); for (const f of people.friends) f.name = LONG;
  const CUT = (q) => [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).flatMap((e) => {
    const r = document.createRange(); r.selectNodeContents(e);
    const t = r.getBoundingClientRect(), b = e.getBoundingClientRect(), says = e.innerText;
    const over = [...e.parentElement.closest('.so-seat, .so-ban, .so-lan, .so-stand, .so-who-r').querySelectorAll('b, small, em, i.so-crown, .so-seat-l, .so-lan-w > span')].filter((o) => o !== e && !o.contains(e) && !e.contains(o) && o.getClientRects().length)
      .filter((o) => { const x = document.createRange(); x.selectNodeContents(o); const u = o.childNodes.length ? x.getBoundingClientRect() : o.getBoundingClientRect(); return u.width > 0 && u.left < t.right - 1 && u.right > t.left + 1 && u.top < t.bottom - 3 && u.bottom > t.top + 3; });
    return [e.scrollWidth > e.clientWidth + 1 && t.right > b.right + 1 ? 'cut: ' + says : '', ...over.map((o) => says + ' over ' + o.innerText)].filter(Boolean);
  });
  for (const viewport of SIZES) for (const [id, at, scene] of [['hunt-party', '.so-seat-n > span:first-child, .so-ban > b > span', env], ['hunt-party', '.so-seat-n > span:first-child', two], ['friends', '.so-lan-w > b, .so-name-h, .so-stand-n', env]]) {
    const r = await up(open, fails, 'SO-8', id, scene, { viewport, fonts: true, rpc: { hr_social_state: people, hr_social_poll: people, hr_friend_heroes: (b) => ({ ok: true, id: b.p_target, clan: null, heroes: S.heroes(b).heroes.map((h) => ({ ...h, name: LONG })) }) } });
    if (r.ok && id === 'friends') { await r.act('fr-pick'); await r.page.waitForTimeout(400); }
    const bad = r.ok ? await r.page.evaluate(CUT, at.split(', ').map((q) => w(id) + q).join(', ')) : [];
    await shot(r.page, 'social-iron-long-' + id + (scene === two ? '-two-' : '-') + viewport.width);
    if (bad.length) fails.push('SO-8 ' + id + ' at ' + viewport.width + ': ' + JSON.stringify(bad.slice(0, 4)));
    await r.done();
  }
}

/* four of your own, and a friend asked in: who makes room stands on the seats, the foot says it beside its presses (the town review's T60) */
const GUEST = 'Bartholomew Ashgrove';   // twenty letters, so the foot's line needs its second row
async function foot(r, fails, at) {
  const l = await r.page.evaluate(LOOK, w('hunt-party')), s = await r.page.evaluate((q) => { const e = document.querySelector(q + '.so-say'); return { say: e ? e.textContent : '', cut: !e || e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2 }; }, w('hunt-party'));
  if (!s.say.includes(GUEST) || s.cut || l.cut.length || l.out.length) fails.push('SO-9 the foot' + at + ' reads ' + JSON.stringify({ ...s, press: l.cut, out: l.out }));
}
async function fullParty(open, shot, fails) {
  const env = (e) => { S.party({ invited: [GUEST] })(e); e.party_people = e.party.members.map((m) => ({ seat: m.seat, user: UID, slot: m.seat, name: m.name })); };
  for (const viewport of [SMALL, SIZES[1]]) {
    const r = await up(open, fails, 'SO-9', 'hunt-party', env, { viewport, fonts: true }), at = ' at ' + viewport.width;
    if (r.ok) {
      await r.page.fill(w('hunt-party') + '.so-field input', GUEST);
      await r.act('so-name');
      await r.page.waitForTimeout(400);
      await shot(r.page, 'social-iron-full-' + viewport.width);
      await foot(r, fails, at);
      const s = await r.page.evaluate((q) => {
        const goes = [...document.querySelectorAll(q + '.so-goes')];
        const box = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        return { goes: goes.length,
          over: goes.filter((e) => { const b = box(e), seat = e.closest('.so-seat').getBoundingClientRect(), st = [...e.closest('.so-seat').querySelectorAll('.so-seat-r, .so-seat-b .ik-bar')].filter((x) => x.textContent.trim()).pop().getBoundingClientRect(); return b.right > seat.right || b.left < seat.left || b.bottom > seat.bottom + 1 || b.top < st.bottom - 2; }).length };
      }, w('hunt-party'));
      if (s.goes !== 2 || s.over) fails.push('SO-9 who makes room' + at + ' reads ' + JSON.stringify(s));
/* the longest answer the foot has: that hero sits in another party */
      await r.page.route(/\/hr_hunt_party_invite(\?|$)/, (q) => q.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":false,"error":"already_in_party"}' }));
      await r.page.fill(w('hunt-party') + '.so-field input', GUEST);
      await r.act('so-name');
      await r.page.waitForTimeout(400);
      await shot(r.page, 'social-iron-refused-' + viewport.width);
      await foot(r, fails, at);
    }
    await r.done();
  }
}

/* what the window says stands no longer than what it says it about: an invitation answered retires "Invite sent", a hunt is left by one name */
async function said(open, fails) {
  let r = null;
  r = await up(open, fails, 'SO-12', 'hunt-party', S.party({ size: 2 }));
  if (r.ok) {
    const line = () => r.words('.so-foot');
    await r.page.fill(w('hunt-party') + '.so-field input', 'Wren');
    await r.act('so-name');
    await wait(r.page, (q) => /Invite sent to Wren/.test(document.querySelector(q).innerText), w('hunt-party') + '.so-foot', 4000);
    if (!/Invite sent to Wren/.test(await line())) fails.push('SO-12 an invitation sent reads ' + JSON.stringify(await line()));
    r.s.env.party.invited = ['Wren'];
    await pushEnvelope(r.page, r.s);
    if (!/Invite sent to Wren/.test(await line())) fails.push('SO-12 the answer goes while the invitation stands: ' + JSON.stringify(await line()));
    r.s.env.party.invited = [];
    await pushEnvelope(r.page, r.s);   // well before the line's own time is up (ANSWER_STANDS_MS)
    const gone = await wait(r.page, (q) => !/Invite sent/.test(document.querySelector(q).innerText), w('hunt-party') + '.so-foot', 5000);
    if (!gone) fails.push('SO-12 Wren declined, and the window still reads ' + JSON.stringify(await line()));
  }
  await r.done();
  r = await up(open, fails, 'SO-12', 'hunt-party', S.inHunt(S.party({ size: 2, hunting: true })));
  if (r.ok) {
    await r.act('so-home');
    const yes = await r.words('.so-foot [data-hs-act="so-yes"]');
    if (!/^leave hunt$/i.test(yes)) fails.push('SO-12 Leave Hunt asks with a press named ' + JSON.stringify(yes));
  }
  await r.done();
  r = await up(open, fails, 'SO-12', 'hunt-party', (e) => { S.party({ size: 2 })(e); e.party.members[0].hunting = false; e.party.members[0].ended = { why: 'left', at: e.now }; e.party.members[1].hunting = true; });
  if (r.ok) { const seat = await r.words('.so-seat'); if (!/In Havora/.test(seat)) fails.push('SO-12 a hero back in the party after leaving its hunt reads ' + JSON.stringify(seat)); }
  await r.done();
}
/* SO-16 the Party window in a browser on a small laptop (the 50-party audit, 2026-12-26: Promote to Leader lay on Leave Party and the gold press) */
async function low(open, shot, fails) {
  for (const [width, height, lang, hunt] of [[1280, 593, 'pt-BR', false], [1280, 593, 'pl-PL', false], [1366, 641, 'en', true], [1280, 593, 'en', true]]) {
    const at = ' in ' + lang + ' at ' + width + 'x' + height + (hunt ? ' in a hunt' : ''), env = S.party(hunt ? { hunting: true } : {}), r = await up(open, fails, 'SO-16', 'hunt-party', hunt ? S.inHunt(env) : env, { fonts: true, lang, viewport: { width, height } });
    if (r.ok) {
      await r.page.waitForTimeout(500);
      await shot(r.page, 'social-iron-party-low-' + width + '-' + lang);
      const l = await r.page.evaluate(LOOK, w('hunt-party')), laid = () => r.page.evaluate((q) => [...document.querySelectorAll(q + '.so-foot button, ' + q + '.so-seat-a:not(.is-quiet) button')].filter((b) => b.getClientRects().length).filter((b) => { const x = b.getBoundingClientRect(), e = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); return !e || !b.contains(e); }).map((b) => b.innerText), w('hunt-party')), under = await laid();
      const cut = await r.page.evaluate((q) => [...document.querySelectorAll(q + '.so-foot *')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.innerText), w('hunt-party'));
      if (l.cut.length || l.out.length || !l.foot || under.length || cut.length) fails.push('SO-16 the Party window' + at + ' reads ' + JSON.stringify({ ...l, under, cut }));
      /* a screen this low gives the camp's room to the heroes and the foot */
      const camp = await r.page.evaluate((q) => { const p = document.querySelector(q + '.so-party'); return { low: p.hasAttribute('data-low'), camp: p.querySelector('.so-camp').getClientRects().length > 0 }; }, w('hunt-party'));
      if (camp.low && camp.camp) fails.push('SO-16 the camp takes the heroes\' room' + at);
      /* Disband's own question: its two answers lay under the heroes (the second party audit, 2026-12-27) */
      if (!hunt) {
        await r.act('so-disband'); await r.page.waitForTimeout(300);
        await shot(r.page, 'social-iron-disband-low-' + width + '-' + lang);
        const asked = await laid(), two = await r.page.evaluate((q) => [...document.querySelectorAll(q + '.so-foot button')].filter((b) => b.getClientRects().length).length, w('hunt-party'));
        if (asked.length || two < 2) fails.push('SO-16 Disband asks' + at + ' and its answers read ' + JSON.stringify({ asked, two }));
      }
    }
    await r.done();
  }
}
/* SO-15 a full set of long names on a small laptop: each is whole in its own row (the 50-party audit, 2026-12-26: three lines lay over the next slot's name) */
const LONG_SET = [['helmet', 'iron_helm_fine'], ['necklace', 'wolfbone_torc'], ['earrings', 'copper_studs'], ['cape', 'woolen_cloak'], ['weapon', 'iron_warhammer_fine'], ['ring1', 'copper_ring'], ['body', 'iron_platebody_fitted'], ['ring2', 'copper_ring'],
  ['gloves', 'iron_gauntlets_fine'], ['belt', 'bronze_belt'], ['pants', 'iron_platelegs_fine'], ['boots', 'iron_boots_fitted']];
async function names(open, shot, fails) {
  for (const lang of ['en', 'pt-BR', 'pl-PL']) {
    const r = await up(open, fails, 'SO-15', 'honor', S.alone, { fonts: true, lang, viewport: { width: 1366, height: 641 }, rpc: { hr_inspect: (b) => ({ ...S.profile(b), gear: LONG_SET.map(([slot, item]) => ({ slot, item, temper: 0 })) }) } });
    if (r.ok) {
      await r.page.keyboard.press('i');
      if (!(await wait(r.page, (q) => document.querySelectorAll(q).length > 9, w('inspect') + '.so-gear b', 6000))) fails.push('SO-15 CONTROL: no profile in ' + lang);
      await r.page.waitForTimeout(400);
      await shot(r.page, 'social-iron-profile-' + lang);
      const bad = await r.page.evaluate((q) => { const win = document.querySelector(q.trim()).getBoundingClientRect(), rows = [...document.querySelectorAll(q + '.so-gear')], ink = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        return rows.flatMap((e) => { const b = e.getBoundingClientRect(), t = ink(e.querySelector(':scope > span:last-child')); return t.top < b.top - 1 || t.bottom > b.bottom + 1 || t.right > b.right + 1 || b.bottom > win.bottom - 20 ? [e.innerText.replace(/\s+/g, ' ') + ' ' + Math.round(t.height) + ' px'] : []; }); }, w('inspect'));
      if (bad.length) fails.push('SO-15 names out of their rows in ' + lang + ': ' + bad.join(', '));
    }
    await r.done();
  }
}
async function unask(open, shot, fails) {
  const [MINE, THEIRS] = ['33333333-0000-4000-8000-00000000000a', '33333333-0000-4000-8000-00000000000b'], P = w('hunt-party'), press = '[data-hs-act="so-unask"]';
  const env = S.party({ size: 2, invited: [GUEST, 'Joss'], invites: [{ id: MINE, name: GUEST, can: true }, { id: THEIRS, name: 'Joss', can: false }] });
  for (const lang of ['en', 'pt-BR', 'pl-PL']) {
    const r = await up(open, fails, 'SO-11', 'hunt-party', env, { fonts: true, lang });
    if (r.ok) {
      const at = ' in ' + lang, seen = (q) => r.page.$$eval(P + q, (all) => all.filter((b) => b.getClientRects().length && getComputedStyle(b).visibility === 'visible').map((b) => b.getAttribute('data-invite') + (b.scrollWidth > b.clientWidth + 1 ? ' cut' : '')));
      const seats = await seen('.so-seat ' + press);
      if (!same(seats, [MINE])) fails.push('SO-11 the seats offer' + at + ' ' + JSON.stringify(seats));
      const long = await r.page.$$eval(P + ' .so-seat.is-empty .so-seat-n', (all) => all.filter((b) => [...b.childNodes].some((n) => { const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect().right > b.closest('.so-seat').getBoundingClientRect().right; })).map((b) => b.textContent));
      if (long.length) fails.push('SO-11 a name runs past its seat' + at + ': ' + long);
      const look = await r.page.evaluate(LOOK, P);
      if (look.cut.length || look.out.length || !look.foot) fails.push('SO-11 the window' + at + ' ' + JSON.stringify(look));
      await shot(r.page, 'social-iron-unask-' + lang);
      await r.click('.so-seat ' + press);
      await r.click('[data-tab="invites"]');
      const sent = await seen('.so-sent ' + press), words = await r.words('.so-sent');
      if (!same(sent, [MINE]) || !words.includes(GUEST) || !words.includes('Joss')) fails.push('SO-11 Sent Invitations' + at + ' offers ' + JSON.stringify(sent) + ' and reads ' + JSON.stringify(words));
      const names = await r.page.$$eval('.so-sent .so-row > span', (all) => all.filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent));
      if (names.length) fails.push('SO-11 a name in Sent Invitations is cut' + at + ': ' + names);
      await shot(r.page, 'social-iron-unask-list-' + lang);
      await r.click('.so-sent ' + press);
      const got = r.srv.sent(/^hr_hunt_party_invite_cancel$/);
      if (got.length !== 2 || got.some(([, b]) => b.p_invite !== MINE || typeof b.p_idem !== 'string' || Object.keys(b).length !== 3)) fails.push('SO-11 two presses sent' + at + ' ' + JSON.stringify(got));
    }
    await r.done();
  }
}

/* who chooses the ground, read from the sections alone: two heroes of one account and a friend's, `lead` the seat that leads. `base` the tree to judge. */
async function leadRule(base) {
  const fails = [], imp = (p) => import(pathToFileURL(join(base, p)).href);
  const [P, O] = await Promise.all([imp('src/shell/windows/party-iron.js'), imp('src/shell/own-party.js')]);
  const hero = (slot, lead) => {
    const e = {}; S.party({ size: 3 })(e);
    Object.assign(e.party, { self_seat: slot, leader_seat: lead });
    return { slot, status: 'ready', record: { residue: {} }, read: (k) => e[k] };
  };
  for (const [lead, who] of [[0, 'the hero on screen'], [1, 'a hero of the account not on screen'], [2, 'a friend\'s hero']]) {
    const all = [hero(0, lead), hero(1, lead)], ctx = { account: { characters: () => all } }, html = P.pressesHtml(ctx, all[0], P.campOf(ctx, all[0]), { pending: false });
    const press = /data-hs-act="party-hunts"/.test(html), waits = /Awaiting (\w+)/.exec(html);
    if (lead === 2 ? press || !waits || waits[1] !== 'Rook' : !press || waits) fails.push('SO-10 ' + who + ' leads and the foot has ' + (press ? 'Choose Hunting Ground' : 'no press') + (waits ? ', ' + waits[0] : ''));
    if (lead === 2) continue;
    const s = { lead: all[lead], heroes: all, hunt: null }, [iron, live] = [true, false].map((x) => O.groupedLine(s, { ok: false, seated: true }, 'Not enough gold.', x));
    if (!iron || iron.text !== 'Not enough gold. Party formed.' || iron.action !== 'hunts' || iron.button !== 'Open Hunts' || iron.go !== lead) fails.push('SO-10 the party stands in town and the notice is ' + JSON.stringify(iron));
    if (!live || live.action || live.button || !/Start Hunt/.test(live.text)) fails.push('SO-10 with the switch off the notice changed: ' + JSON.stringify(live));
  }
  /* another player's hero wears an outfit drawn without a scythe, a javelin or a grimoire: the party shows the weapon it holds, never its way's usual one */
  const guest = (weapon) => { const h = hero(0, 0), p = h.read('party'); Object.assign(p.members[2], { weapon, outfit: 'grave_warden' }); return P.campOf({ account: { characters: () => [h] } }, h).seats[2].look.sprite; };
  for (const [weapon, sprite] of [['scythe', 'outfit_reaper'], ['javelin', 'outfit_javelin'], ['grimoire', 'outfit_grimoire']]) if (guest(weapon) !== sprite) fails.push('SO-10 a friend\'s hero holding a ' + weapon + ' is drawn as ' + guest(weapon));
  return fails;
}
/* a planted src judged by that rule alone, in a copy of its own */
async function plantedLead(over) {
  const dir = await mkdtemp(join(tmpdir(), 'social-iron-'));
  try {
    await cp(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
    await writeFile(join(dir, 'package.json'), await readFile(join(ROOT, 'package.json')));
    for (const [f, text] of Object.entries(over)) await writeFile(join(dir, f), text);
    return await leadRule(dir);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

/* `--only SO-1[,SO-2,…]`: run (and clean-control) just those rules' blocks while a rule is written or proven (the same scoping flag
   tests/iron-top.mjs carries). CI passes no such flag, so ONLY is null there and behaviour is unchanged. */
const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async ({ fails, open, shot, runs }) => {
    const all = [];
    if (runs('SO-1')) all.push(() => looks(open, shot, fails));
    if (runs('SO-2')) all.push(() => partyRules(open, fails, shot));
    if (runs('SO-3')) all.push(() => friendRules(open, fails));
    if (runs('SO-4')) all.push(() => clanRules(open, fails));
    if (runs('SO-13')) all.push(() => bossRules(open, fails, shot));
    if (runs('SO-5')) all.push(() => honorRules(open, fails));
    if (runs('SO-6')) all.push(() => switchOff(open, fails));
    if (runs('SO-7')) all.push(() => kept(open, fails));
    if (runs('SO-14')) all.push(() => crierMuted(open, fails, shot));
    if (runs('SO-10')) fails.push(...await leadRule(ROOT));
    if (runs('SO-11')) all.push(() => unask(open, shot, fails));
    if (runs('SO-16')) all.push(() => low(open, shot, fails));
    if (runs('SO-15')) all.push(() => names(open, shot, fails));
    if (runs('SO-13')) all.push(() => named(open, fails));
    if (runs('SO-12')) all.push(() => said(open, fails));
    if (runs('SO-9')) all.push(() => fullParty(open, shot, fails));
    if (runs('SO-8')) all.push(() => longNames(open, shot, fails));
    for (const f of all) await f();
  });
}

const MUTANTS = [
  ['SO-13 the Clan window reads through Chat', 'src/shell/shell.js', '(at.max !== null && at.max < minH) || onWindow(w, layer)', 'at.max !== null && at.max < minH'],
  ['SO-3 the last request leaves an empty list', 'src/shell/windows/friends-iron.js', "if (action === 'fr-yes' && r && r.ok !== false", "if (false && r"],
  ['SO-13 a sent request with no id has no name to be taken back by', 'src/shell/windows/friends-iron.js', "right: act(atOf(p), ['fr-back'", "right: act(p.id, ['fr-back'"],
  ['SO-13 a block with no id cannot be lifted', 'src/shell/windows/friends-iron.js', "act: 'fr-unblock', off: st.pending, attrs: { 'data-id': atOf(p) }", "act: 'fr-unblock', off: st.pending, attrs: { 'data-id': p.id }"],
  ['SO-13 a clan invitation with no id cannot be taken back', 'src/shell/windows/clan-iron.js', "attrs: { 'data-id': p.at }", "attrs: { 'data-id': p.id }"],
  ['SO-1 the foot hangs under the window', 'src/styles/iron-social.css', '.so-foot { flex: none; display: flex;', '.so-foot { flex: none; display: flex; position: relative; top: 60px;'],
  ['SO-1 a window keeps its full height on a middling screen', 'src/styles/iron-social.css', '.so { flex: 0 1 auto; position', '.so { flex: none; position'],
  ['SO-1 a hunt gets the town\'s form', 'src/shell/windows/social-iron/parts.js', "form = room >= tall ? 'tall' : room >= SHORT_PX ? 'short' : 'hunt'", "form = 'tall'"],
  ['SO-2 a hero with no party has no card', 'src/shell/windows/party-iron.js', 'c.p && x.seat === c.r.leaderSeat ? 6 : 9', 'x.seat === c.r.leaderSeat ? 6 : 9'],
  ['SO-2 an invitation keeps the Depth Limit of its hunt to itself', 'src/shell/windows/party-iron.js', "(i.risk ? line(t('depth.limit')", "(false ? line(t('depth.limit')"],
  ['SO-2 a full letter keeps its faces, and runs off the card', 'src/shell/windows/party-iron.js', "(apart && (i.risk || come.length > 2) ? ' is-full' : '')", "''"],
  ['SO-2 the letter leaves out its ground\'s Levels', 'src/shell/windows/party-iron.js', '(i.hunt && HUNT_INDEX[i.hunt] || {}).band', '(i.hunt && HUNT_INDEX[i.hunt] || {}).bands'],
  ['SO-2 today\'s invitation says nothing of a hunt past Depth 25', 'src/shell/windows/party.js', "(i.risk === 'bold' ? '. '", "(false ? '. '"],
  ['SO-2 long names stand under their pictures, one over the next', 'src/shell/windows/party-iron.js', 'names.some((n) => n.length > 7)', 'false'],
  ['SO-2 a press goes through unasked', 'src/shell/windows/social-iron/parts.js', 'sc.yes = { key, verb, run }; armAsk(sc, key, words); }', 'run(); }'],
  ['SO-3 the notice of a request opens the friends', 'src/shell/widgets/alerts.js', "if (a.kind === 'friend' && ctx.wm && uiIron(ctx.doc))", 'if (false)'],
  ['SO-3 a note saves over the star', 'src/shell/windows/friends-iron.js', 'mark(ctx.account, id, { note })', 'mark(ctx.account, id, { note, favorite: false })'],
  ['SO-3 a friend who trains hunts in the Training Yard', 'src/shell/windows/friends-iron.js', "return byWords(d, (trainingPhrase(d.hunt) || {}).doing || ", 'return byWords(d, '],
  ['SO-3 the facts of a friend who trains say Hunting', 'src/shell/windows/friends-iron.js', "hunting ? byWords(d, (trainingPhrase(d.hunt) || {}).doing || ", 'hunting ? byWords(d, '],
  ['SO-4 a member who trains hunts in the Training Yard', 'src/shell/windows/clan-iron.js', "return (trainingPhrase(d.hunt) || {}).doing || ", 'return '],
  ['SO-13 the tab stands without a section', 'src/shell/windows/clan-boss-pane.js', 'return !!b && (b.clan || !!b.owed);', 'return true;'],
  ['SO-13 a withdrawal claims the piece again', 'src/shell/windows/clan-boss-pane.js', "{ 'data-n': s.n } : { 'data-n': 'none', title: t('clanboss.auto_tip') } })", "{ 'data-n': s.n } : { 'data-n': s.n } })"],
  ['SO-13 Stop Job on the Clan Boss page does nothing', 'src/shell/windows/clan-boss-pane.js', "stopAtDoor(ctx, action.slice('cb-'.length), (send, busy, done) => run(send(), done));", ';'],
  ['SO-13 a member out of fight time is sent', 'src/shell/windows/clan-boss-pane.js', "if (b.mine && b.mine.ms >= b.capMs) return { why: refusalWords('clan_boss_hours'), holds: [] };", ''],
  ['SO-13 every member may call', 'src/shell/windows/clan-boss-pane.js', "m.call = b.canCall ? { off: false } : null;", 'm.call = { off: false };'],
  ['SO-4 the first look is an empty list of clans', 'src/shell/windows/clan-iron.js', "!st.query && !r.invites.length ? 'found' : 'find'", "!st.query && !r.invites.length ? 'find' : 'find'"],
  ['SO-4 a full clan can be joined', 'src/shell/windows/clan-iron.js', "if (isFull(c)) return no + IK.btn(t('clan.full'), { off: true });", ''],
  ['SO-5 the wrong board is read', 'src/shell/windows/honor-iron.js', "pick(el.getAttribute('data-board'));", "pick('skill:magic');"],
  ['SO-6 the new windows are drawn for everyone', 'src/shell/windows/social-iron/door.js', 'on: (doc) => uiIron(doc),', 'on: () => true,'],
  ['SO-7 a full party keeps quiet until the invite is out', 'src/shell/windows/party-iron.js', ', fullWords(ctx.account, cs, t(\'crew.room_made\')));', ');'],
  ['SO-5 the profile\'s key opens it empty', 'src/shell/windows/inspect-iron.js', 'if (!v && askOwn(ctx, root)) return;', ''],
  ['SO-14 the menu mutes nothing', 'src/shell/menu-providers.js', 'setSwitch(ctx.account.characters(), CRIER_SHOWN, false,', 'setSwitch([], CRIER_SHOWN, false,'],
  ['SO-14 Chat Settings turns nothing back on', 'src/shell/windows/chat-iron.js', 'setSwitch(peersOf(ctx), CRIER_SHOWN, !switchOn(', 'setSwitch([], CRIER_SHOWN, !switchOn('],
  ['SO-7 the profile lost its Actions', 'src/shell/windows/inspect-iron.js', "(ready && !who.mine ? IK.btn(t('crew.actions')", "(false ? IK.btn(t('crew.actions')"],
  ['SO-2 the lead is given on one press', 'src/shell/windows/party-iron.js', "if (action === 'lead-give') {", "if (action === 'lead-gave') {"],
  ['SO-10 the party waits for the account\'s own hero', 'src/shell/windows/party-iron.js', 'c.r.isLeader || c.own.has(c.r.leaderSeat)', 'c.r.isLeader'],
  ['SO-10 the notice names a press that isn\'t there', 'src/shell/own-party.js', "t(iron ? 'party.split_formed' : 'party.split_home')", "t('party.split_home')"],
  ['SO-10 a friend\'s hero is drawn with another weapon', 'src/shell/windows/party-iron.js', 'weapon: (worn.get(m.seat) || {}).weapon, ', ''],
  ['SO-10 the notice leads nowhere', 'src/shell/own-party.js', "hunts = !!s && iron &&", 'hunts = false &&'],
  ['SO-11 an invitation this account can\'t take back has the press', 'src/shell/windows/party-iron.js', 'x.name === name && x.can)', 'x.name === name)'],
  ['SO-16 the camp stands whatever the room', 'src/styles/iron-social.css', '.so-party[data-low] .so-camp { display: none; }', '.so-party[data-low] .so-camp { }'],
  ['SO-15 the longer languages leave the names no room', 'src/styles/iron-social.css', ':root[data-ui="iron"]:not(:lang(en)) .so-pf { grid-template-columns: 200px 168px 1fr;', ':root[data-ui="iron"]:not(:lang(en)) .so-pf { grid-template-columns: 200px 260px 1fr;'],
  ['SO-11 the seat doesn\'t offer it', 'src/shell/windows/party-iron.js', "press: cancelPress(c, asked[k], sc) }", '}'],
  ['SO-11 a long name runs into the next seat', 'src/shell/windows/party-iron.js', "longName(w.name, 12)", "''"],
  ['SO-11 the list\'s press is too long for its row', 'src/shell/windows/party-iron.js', "sc, t('controls.cancel'))", 'sc)'],
  ['SO-12 "Invite sent" stands after a decline', 'src/session/party-sections.js', 'was.some((n) => !asked.includes(n))', 'false'],
  ['SO-12 the answer goes with the next envelope', 'src/session/party-sections.js', 'was.some((n) => !asked.includes(n))', "was.join() !== asked.join()"],
  ['SO-12 Leave Hunt asks by another name', 'src/shell/windows/party-iron.js', "t('crew.leave_hunt'), () => runIntent", "t('hunts.return_town'), () => runIntent"],
  ['SO-12 a hero back in the party reads as gone', 'src/shell/windows/party-iron.js', "m.ended.why === 'left' ?", "m.ended.why === 'lefts' ?"],
  ['SO-11 the press does nothing', 'src/shell/windows/party-iron.js', "action === 'so-unask'", "action === 'so-unasked'"],
  ['SO-9 the foot\'s presses give way to its line', 'src/styles/iron-social.css', '.so-foot > :is(.hh-tool, .hw-primary) { flex: none; }', '.so-foot > :is(.hh-tool, .hw-primary) { flex: 0 1 auto; }'],
  ['SO-9 the foot\'s line is cut', 'src/styles/iron-social.css', 'line-height: 18px; white-space: normal; text-wrap: balance;', 'line-height: 18px; white-space: nowrap;'],
  ['SO-9 who leaves runs over the next seat', 'src/styles/iron-social.css', 'color: var(--k-gold); text-wrap: balance; }', 'color: var(--k-gold); white-space: nowrap; font-size: 22px; }'],
  ['SO-8 a plate keeps the Level beside a long name', 'src/shell/windows/party-iron.js', 'under = c.seats.some(', 'under = [].some('],
  ['SO-8 the party\'s word stands on the name', 'src/shell/windows/friends-iron.js', "(low ? ' is-low' : '')", "''"],
];

async function main() {
  const g = { guard: 'tests/social-iron.mjs', green: 'Party, Friends, Clan, Leaderboards and the Character Profile are drawn and in view at both sizes; removals and gold ask first and send once; what the server doesn\'t send is left out; Report Player opens from every place it did; the switch off is the live game',
    pure: () => leadRule(ROOT), checks, mutants: MUTANTS, companion: {}, judges: { 'SO-10': plantedLead } };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
