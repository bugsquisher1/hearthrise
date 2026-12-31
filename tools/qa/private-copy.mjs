#!/usr/bin/env node
// tools/qa/private-copy.mjs — A PRIVATE COPY TO PLAY BEFORE A RELEASE (Tyler 2026-12-29: "that way i can test it"): tools/qa/local-world.mjs's world, with one account ready.
//
//   node tools/qa/private-copy.mjs [--port 8790]     prints the address, and the sign-in of a party of four at Level 30, back after three hours of a nine hour hunt
//
// A new player's start is the sign-up screen, with any made-up email. The ready account shows what a new hero has not reached: the report a player comes
// back to, Rares and their Traits, the Talents. Its Levels, gear and gold are written to this process's own database and die with it; its hunt, Rares and
// XP are the real engine's. Time passes at the address the script prints last, then a reload.
// mutant-anchors: none — a helper to play with, no guard
import { randomUUID } from 'node:crypto';
import { charXpForLevel, skillXpForLevel } from '../../src/core/xp.js';
import { FIRST_ROAD } from '../../src/data/roads.js';
import { SKIP_STEPS } from '../../src/data/quests.js';
import { pressMade } from '../../tests/_slots.mjs';
import { chromium } from 'playwright';
import { launchOptions } from '../../tests/_chrome.mjs';
import { openWorld } from './local-world.mjs';

const arg = process.argv.indexOf('--port'), PORT = arg > 0 ? Number(process.argv[arg + 1]) : 8790;
const EMAIL = 'party@local-world.test', PASSWORD = 'party-of-four';   // this process's own throwaway account
const NEW_EMAIL = 'new@local-world.test', NEW_PASSWORD = 'new-player-1';   // no hero yet: no email arrives here, so Create Account stops at Confirm Email (Sign In then works)
const GROUND = 'bellstone_cut', LEVEL = 30, SEEN = 6, AWAY = 3;   // hours hunted before the last visit, and since
const cloth = (a) => ({ helmet: a + '_helmet', body: a + '_body', pants: a + '_pants', boots: a + '_boots' });
const HEROES = [
  { name: 'Edda', arm: 'shield', gear: { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' } },
  { name: 'Bram', arm: 'restoration', gear: { weapon: 'willow_staff', ...cloth('scholar') } },
  { name: 'Cole', arm: 'ranged', gear: { weapon: 'maple_bow', ammo: 'bronze_arrows', ...cloth('boarhide') } },
  { name: 'Dora', arm: 'destruction', gear: { weapon: 'willow_wand', shield: 'willow_spellbook', ...cloth('scholar') } },
];

/** A visit in the new interface that is left again: the page writes when the party was last seen, which a return is told from. */
async function visit(world) {
  const browser = await chromium.launch(launchOptions({ headless: true }));
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(world.url + '?ui=iron');
    await page.fill('input[name=email]', EMAIL);
    await page.fill('input[name=password]', PASSWORD);
    await page.keyboard.press('Enter');
    await page.click('text=Play ' + HEROES[0].name);
    await page.waitForSelector('[data-hs-act="leave"]');
    await page.waitForTimeout(8000);
    await page.goto('about:blank');   // left, not killed: a page writes as it goes
    await page.waitForTimeout(1500);
  } finally { await browser.close(); }
}

async function readyParty(world) {
  const q = async (s, p) => (await world.db.query(s, p)).rows;
  const post = async (path, body, token) => {
    const res = await fetch(world.origin + path, { method: 'POST', headers: { 'content-type': 'application/json', connection: 'close', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
    return res.json().catch(() => null);
  };
  for (const [email, password] of [[NEW_EMAIL, NEW_PASSWORD], [EMAIL, PASSWORD]]) await post('/auth/v1/signup', { email, password });
  const login = await post('/auth/v1/token?grant_type=password', { email: EMAIL, password: PASSWORD }), uid = login.user.id;
  const rpc = async (fn, args) => {
    await q('delete from public.hr_rate_counters where user_id = $1', [uid]);
    const r = await post('/rest/v1/rpc/' + fn, { ...args, p_idem: randomUUID() }, login.access_token);
    if (!r || r.ok !== true) throw new Error(fn + ': ' + JSON.stringify(r));
    return r;
  };
  await pressMade((s) => q(s), uid);
  await q('insert into public.account_wallet (user_id, gold) values ($1, 1500000) on conflict (user_id) do update set gold = excluded.gold', [uid]);
  for (const [s, h] of HEROES.entries()) {
    const make = () => rpc('hr_create_hero', { p_slot: s, p_name: h.name, p_colors: { head: s, body: s, legs: 0, feet: 0 } });
    await make().catch(async () => { await rpc('hr_buy_hero_slot', { p_slot_id: s, p_slot: 0 }); return make(); });
    await q('update public.player_state set level_xp = $3, hp = 1000000, stamina_ms = 43200000, stamina_at = now() where user_id = $1 and slot = $2', [uid, s, charXpForLevel(LEVEL)]);
    for (const k of ['melee', 'ranged', 'magic', 'defense']) await q('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, $4) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [uid, s, k, skillXpForLevel(k, LEVEL)]);
    await q('delete from public.player_equipment where user_id = $1 and slot = $2', [uid, s]);
    await q("update public.player_state set client_state = jsonb_set(coalesce(client_state, '{}'), array[$3], jsonb_build_object('on', true, 'at', 1)) where user_id = $1 and slot = $2", [uid, s, SKIP_STEPS.field]);
    for (const [slot, id] of Object.entries(h.gear)) await q('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, slot, id]);
  }
  for (const s of [1, 2, 3]) await rpc('hr_hunt_party_invite_own', { p_slot: 0, p_other_slot: s });
  for (const [s, h] of HEROES.entries()) await rpc('hr_talent_auto_set', { p_slot: s, p_weapon: h.arm, p_road: FIRST_ROAD[h.arm] });
  await rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: GROUND });
  await world.wait(SEEN * 60);
  await visit(world);
  await world.wait(AWAY * 60, { away: true });
}

const world = await openWorld({ port: PORT, tickMs: 10000, liveFiles: true, liveCalendar: true });
await world.db.query('update public.hr_market_config set enabled = true');   // the Weighhouse is open to players; a rebuilt database starts with it shut (2027-02-14-market-on.sql)
let ready = true;
await readyParty(world).catch((e) => { ready = false; console.log('private-copy: the ready party was not made (' + e.message.slice(0, 300) + '). A new account still plays.'); });
console.log('private-copy: open ' + world.url + '?ui=iron   (Ctrl-C ends it, nothing is kept)');
console.log('  a new player: ' + NEW_EMAIL + ' / ' + NEW_PASSWORD + '   (or Create Account with any made-up email, then Sign In)');
if (ready) console.log('  a party of four, Level ' + LEVEL + ', back after ' + AWAY + ' hours: ' + EMAIL + ' / ' + PASSWORD);
console.log('  eight hours later: open ' + world.origin + '/__world/wait?minutes=480&away=1 in another tab, wait for its answer, then reload the game');
