#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/stress-scene.mjs — THE BUSIEST FIGHT THE GAME CAN SHOW, ON DEMAND, IN THE REAL GAME (the owner's readability test, 2026-12-25).
//
// Four heroes of the ground's own Level (36 at least) in full gear, finds and Talents (a tank, a bow, a wand, a staff) with full action bars, at Depth 25, against packs of eight and more or a
// ground's boss. The real play.html and engine over the replayed chain (tools/qa/local-world.mjs); only this process's own database is written.
//
//   node tools/qa/stress-scene.mjs [--ground wickstead] [--depth 25] [--sizes 1920x1080,1366x768,phone] [--secs 12] [--out DIR] [--boss]
//        films the fight at each size: DIR/<ground>-<size>.mp4 (real time, the frames the page drew) and a still of each. --boss calls the ground's boss out instead (the Sewer's
//        Rat King, the Warrens' Chief Coppercap): his attack warnings, his adds and the four of them in one room.
//   node tools/qa/stress-scene.mjs --serve [--ground ...] [--depth ...] [--boss]
//        sets the same fight up and leaves the world up; prints the link, the e-mail and the password a browser signs in with.
//   Node 23.6 or later (local-world.mjs strips the engine's types). ffmpeg for the clips; without it the frames stay as pictures.
//
//   import { openStress } from './stress-scene.mjs';
//   const s = await openStress({ ground: 'wickstead', depth: 25, boss: false, site: undefined });
//   const p = await s.watch('phone');            // SIZES' key, or { viewport, touch, scale }: the account signed in at that size, the fight on screen
//   await s.film(p, 12, 'DIR/name');             // { file, frames, fps, stillAt }
//   await s.close();                             // s.world, s.sql, s.uid for anything else (a setting's row, a second party)
// A helper and a tool, no guard. Not covered: a party of four different players, and the closed grounds' bosses.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from '../../tests/_is-main.mjs';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright';
import { launchOptions } from '../../tests/_chrome.mjs';
import { signIn } from '../../tests/_client-harness.mjs';
import { openWorld, LOCAL_PASSWORD } from './local-world.mjs';
import { moveSlot } from '../../src/shell/basic-setup.js';
import { HUNT_INDEX } from '../../src/data/hunts.js';
import { callFromGround } from '../../src/data/boss-calls.js';
import { ITEMS } from '../../src/data/items.js';
import { depthAt } from '../../src/core/bands.js';
import { DANGER_GROUNDS, DEEP, DEPTHS } from '../../src/data/danger.js';
import { autoSpend, buildProblems, cleanBuild } from '../../src/core/roads.js';

/** The three sizes the owner named: a full HD screen, a small laptop, a phone on its side. */
export const SIZES = Object.freeze({
  '1920x1080': { viewport: { width: 1920, height: 1080 }, touch: false, scale: 1 },
  '1366x768': { viewport: { width: 1366, height: 768 }, touch: false, scale: 1 },
  phone: { viewport: { width: 844, height: 390 }, touch: true, scale: 2 },
});

const WORN = { cape: 'warband_bulwark', earrings: 'spidereye_studs', ring1: 'seam_jasper_band', ring2: 'copper_ring' };
/** The four: weapon, armor and the seven moves each fights with (every one an effect the fight should show). */
const PARTY = Object.freeze([
  { name: 'Aldric', skill: 'shield', bar: ['challenge', 'shield_bash', 'power_strike', 'frost_slam', 'flame_strike', 'iron_wall', 'stand_fast'],
    gear: { ...WORN, weapon: 'steel_sword_fine', shield: 'coppercap_shield', helmet: 'steel_helm_fine', body: 'steel_platebody_fine', gloves: 'steel_gauntlets_fine', belt: 'steel_belt', pants: 'steel_platelegs_fine', boots: 'steel_boots_fine', necklace: 'spidersilk_choker' } },
  { name: 'Wren', skill: 'ranged', bar: ['hunters_mark', 'barbed_arrow', 'raking_shot', 'flame_volley', 'arrowfall', 'precision_shot', 'bind_wounds'],
    gear: { ...WORN, weapon: 'willow_longbow', ammo: 'steel_arrows', helmet: 'boarhide_helmet_fine', body: 'boarhide_body_fine', gloves: 'boarhide_gloves', belt: 'boarhide_belt_fine', pants: 'boarhide_pants_fine', boots: 'boarhide_boots', necklace: 'wolfbone_torc' } },
  { name: 'Isolde', skill: 'destruction', bar: ['arcane_barrier', 'fireball', 'frost_lance', 'hailfall', 'ember_dart', 'hoarfrost'],
    gear: { ...WORN, weapon: 'willow_wand', shield: 'willow_spellbook', helmet: 'scholar_helmet', body: 'scholar_body_fine', gloves: 'scholar_gloves', belt: 'scholar_belt_fine', pants: 'scholar_pants_fine', boots: 'scholar_boots', necklace: 'wolfbone_torc' } },
  { name: 'Tam', skill: 'restoration', bar: ['greater_mend', 'circle_of_renewal', 'protective_ward', 'nettle_field', 'thorn_ward', 'clear_spring'],
    gear: { ...WORN, weapon: 'willow_staff', helmet: 'banded_robe_helmet', body: 'banded_robe_body', gloves: 'banded_robe_gloves', belt: 'banded_robe_belt', pants: 'banded_robe_pants', boots: 'banded_robe_boots', necklace: 'wolfbone_torc' } },
]);
/* What a player of a Level wears over the pieces above, best first: each hero's own line, its Fine cut where the game has one. A line a hero is
   too low for is passed by, so a party of any Level is dressed for it (Tyler, 2026-12-26: "stop using shitty gear and no talents"). */
const PLATE = ['helm', 'platebody', 'platelegs', 'boots', 'gauntlets', 'belt'], SOFT = ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'], AT = ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'];
const LINES = Object.freeze({
  Aldric: { armor: ['wolfram', 'cobalt', 'dawn', 'ember', 'rune', 'mithril', 'steel'], cut: PLATE, weapon: (t) => t + '_sword', shield: ['mithril_faced_shield', 'coppercap_shield'] },
  Wren: { armor: ['eelskin', 'drakehide', 'dawnhide', 'dragonhide', 'wyvernhide', 'snakeskin', 'boarhide'], cut: SOFT, wood: '_bow', ammo: ['mithril_arrows', 'steel_arrows'] },
  Isolde: { armor: ['cerecloth', 'samite', 'duskweave', 'archmage', 'sorcerer', 'warlock', 'scholar'], cut: SOFT, wood: '_wand', shield: ['maple_spellbook', 'willow_spellbook'] },
  Tam: { armor: ['cerecloth', 'samite', 'duskweave', 'archmage', 'sorcerer', 'warlock', 'scholar'], cut: SOFT, wood: '_staff' },
});
const WOODS = ['yew', 'maple', 'willow'];
/* the Road each follows, walked to its Vow from Level 30 */
const ROAD = Object.freeze({ Aldric: ['shield', 'vanguard'], Wren: ['ranged', 'arrow_storm'], Isolde: ['destruction', 'wildfire'], Tam: ['restoration', 'hearthkeeper'] });
/* the finds each has by then: [slot, its Traits] on the piece it wears there, two on the weapon */
const FINDS = Object.freeze({
  Aldric: [['weapon', ['snuffed', 'worrier']], ['gloves', ['scorched_grip']], ['body', ['first_rank']]], Wren: [['weapon', ['soft_scale', 'long_draw']], ['boots', ['ledge_footing']], ['helmet', ['hayloft']]],
  Isolde: [['weapon', ['file_breaker', 'rams_head']], ['helmet', ['full_wick']], ['belt', ['low_lamp']]], Tam: [['weapon', ['damped_down']], ['body', ['pyre_tender']], ['gloves', ['behind_the_bar']]],
});
function dressed(h, level) {
  const line = LINES[h.name], out = { ...h.gear }, best = (ids) => ids.flatMap((id) => [id + '_fine', id]).find((id) => ITEMS[id] && (Number(ITEMS[id].reqLv) || 0) <= level);
  line.cut.forEach((cut, i) => { const id = best(line.armor.map((t) => t + '_' + cut)); if (id) out[AT[i]] = id; });
  const weapon = best(line.wood ? WOODS.map((w) => w + line.wood) : line.armor.map(line.weapon)); if (weapon) out.weapon = weapon;
  for (const at of ['shield', 'ammo']) { const id = line[at] && best(line[at]); if (id) out[at] = id; }
  return out;
}
/** Every Talent point a hero of `level` has had, spent: its Road to the end, its Vow with it, the rest where auto-spend puts them. */
function talentsFor(h, level) {
  const [weapon, follow] = ROAD[h.name], spent = autoSpend(cleanBuild({ weapon, follow }), level), sworn = { ...spent, steps: { ...spent.steps, [follow]: spent.steps[follow] + 1 } };
  const b = buildProblems(sworn, level).length ? spent : sworn;
  return { weapons: { [weapon]: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus, follow } }, hearth: b.hearth };
}
const LEVEL = 36, SKILL = 60, levelOn = (ground) => Math.max(LEVEL, (HUNT_INDEX[ground].band || [0, 0])[1]),   // a ground above them asks for its own Levels
   /* the danger a Depth is on this ground: its own band to DEPTHS, then so many steps a Depth past its top */
   dangerAt = (ground, depth) => { let d = 0; while (depth <= DEPTHS && depthAt(ground, d) < depth) d++; return depth > DEPTHS ? DANGER_GROUNDS[ground].topStep + (depth - DEPTHS) * DEEP.stepsPerDepth : d; };
const ACCOUNT = 'stress';

/** The account's four heroes, geared and set; their Skills high enough that every move on the bar is open. */
async function settleParty(rpc, sql, uid, level) {
  await sql("insert into public.account_quests (user_id, quest_id, slot, paid) select $1, q.quest_id, 0, '{0,1,2,3}' from public.hr_quests q on conflict do nothing", [uid]);   // done with its quests, so every window answers
  await rpc('hr_create_hero', { p_slot: 0, p_name: PARTY[0].name, p_colors: { head: 0, body: 0, legs: 0, feet: 0 } });
  const cols = (await sql("select column_name c from information_schema.columns where table_schema = 'public' and table_name = 'player_state' and is_generated = 'NEVER' order by ordinal_position"))
    .map((r) => r.c).filter((c) => c !== 'slot').join(', ');
  const known = new Set((await sql('select item_id from public.hr_items')).map((r) => r.item_id));
  for (let s = 0; s < PARTY.length; s++) {
    const h = PARTY[s];
    if (s) {
      await sql(`insert into public.player_state (slot, ${cols}) select $2::int, ${cols} from public.player_state where user_id = $1 and slot = 0 on conflict do nothing`, [uid, s]);
      await sql('insert into public.character_names (user_id, slot, name, canonical) values ($1, $2, $3, lower($3)) on conflict do nothing', [uid, s, h.name]);
    }
    await sql('update public.player_state set level_xp = public.hr_char_xp_for_level($2) where user_id = $1 and slot = $3', [uid, level, s]);
    for (const k of ['defense', 'magic', 'melee', 'ranged']) {
      await sql(`insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, public.hr_skill_xp_for_level($3, $4))
        on conflict (user_id, slot, skill_id) do update set xp = excluded.xp`, [uid, s, k, SKILL]);
    }
    await sql('delete from public.player_equipment where user_id = $1 and slot = $2', [uid, s]);
    const gear = dressed(h, level), talents = talentsFor(h, level);
    for (const [at, item] of Object.entries(gear)) {
      if (!known.has(item)) throw new Error('stress-scene: no item ' + item + ' (PARTY names gear the game no longer has)');
      await sql('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, at, item]);
    }
    for (const [at, traits] of FINDS[h.name]) {
      const base = gear[at].replace(/_fine$/, '');
      await sql('update public.player_equipment set item_id = $4 where user_id = $1 and slot = $2 and equip_slot = $3', [uid, s, at, base]);
      await sql(`insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, hunt_id, step, depth, instance_id, kill_unit, at_ms, worn_slot, worn_equip_slot, worn_at)
        values ($1, $2, $3, $4, $5, $6, $7::jsonb, 'wickstead', 60, 1, gen_random_uuid(), 1, $8, $2, $4, now())`,
      [uid, s, base, at, level, traits.length > 1 ? 'very_rare' : 'rare', JSON.stringify(traits.map((id) => ({ id, rank: 1 }))), Date.now()]);
    }
    if (gear.ammo) await sql('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 5000) on conflict do nothing', [uid, s, gear.ammo]);
    await sql(`insert into public.hero_talents (user_id, slot, weapons, hearth) values ($1, $2, $3::jsonb, $4::jsonb)
      on conflict (user_id, slot) do update set weapons = excluded.weapons, hearth = excluded.hearth`, [uid, s, JSON.stringify(talents.weapons), JSON.stringify(talents.hearth)]);
    const has = (await sql('select public.hr_hunt_settings_view($1, $2) v', [uid, s]))[0].v.slots || [];
    const slots = h.bar.map((id, i) => ({ id: 'm_' + i, ...moveSlot(id, h.skill) })).concat(has.filter((x) => x && x.action && x.action.type === 'consume'));
    await sql(`insert into public.player_action_sets (user_id, slot, preset, name, slots) values ($1, $2, public.hr_hunt_active_set($1, $2), 'Stress', $3::jsonb)
      on conflict (user_id, slot, preset) do update set slots = excluded.slots`, [uid, s, JSON.stringify(slots)]);
  }
  await sql('update public.account_wallet set gold = 412380 where user_id = $1', [uid]);
}

/** The fight, up and open: a world, the party on `ground` at `depth`. */
export async function openStress({ ground = 'wickstead', depth = 25, boss = false, site, liveFiles = false, level = levelOn(ground) } = {}) {
  if (!HUNT_INDEX[ground]) throw new Error('stress-scene: no hunting ground ' + ground);
  const call = callFromGround(ground);
  if (boss && !call) throw new Error('stress-scene: no boss can be called out on ' + ground + ' (src/data/boss-calls.js)');
  const world = await openWorld({ site, liveFiles });
  const sql = async (q, v) => (await world.db.query(q, v || [])).rows;
  const post = async (path, body, token) => (await fetch(world.origin + path, { method: 'POST', headers: { 'content-type': 'application/json', connection: 'close', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) })).json().catch(() => null);
  const email = ACCOUNT + '@local-world.test', password = LOCAL_PASSWORD;
  await post('/auth/v1/signup', { email, password });
  const login = await post('/auth/v1/token?grant_type=password', { email, password }), uid = login.user.id;
  /* the game's own server calls, as the page makes them */
  const rpc = async (fn, args) => {
    await sql('delete from public.hr_rate_counters where user_id = $1', [uid]);
    const r = await post('/rest/v1/rpc/' + fn, { ...args, p_idem: randomUUID() }, login.access_token);
    if (!r || r.ok !== true) throw new Error('stress-scene: ' + fn + ' ' + JSON.stringify(r).slice(0, 400));
    return r;
  };
  await settleParty(rpc, sql, uid, level);
  await sql('update public.player_state set hp = 1000000, stamina_ms = 28800000, stamina_at = now() where user_id = $1', [uid]);   // before the hunt opens: a change under an open one is refused
  for (let s = 1; s < PARTY.length; s++) await rpc('hr_hunt_party_invite_own', { p_slot: 0, p_other_slot: s });
  if (boss) {   // the wins that open the call, for all four; each `watch` calls him out afresh, so every film starts with him whole
    for (let i = 0; i < PARTY.length; i++) await sql(`insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values ($1, $2, 'stat', $3, $4, '', 'done', now()) on conflict do nothing`, [uid, i, 'ev:kill_monster:' + call.of, call.wins]);
  } else {
    await rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: ground });
    await sql('update public.hunt_instances set danger = $1, danger_top = $1 where id = (select id from public.hunt_instances order by created_at desc limit 1)', [dangerAt(ground, depth)]);
  }
  const callOut = async () => {
    await rpc('hr_hunt_leave', { p_slot: 0 }).catch(() => {});
    await rpc('hr_boss_call', { p_slot: 0, p_call: call.id, p_fights: 1, p_price: call.fight.fee });
  };
  const browser = await chromium.launch(launchOptions({ headless: true }));
  let page = null;
  return {
    world, sql, rpc, uid,
    /** The account signed in at one of SIZES (or a size of your own), the fight on its screen. The page before it closes: one session an account. A computer draws the new interface. */
    async watch(size, { call: called = true } = {}) {   // call: false waits in town, for `callOut` once the film runs
      if (page) await page.context().close();
      const z = typeof size === 'string' ? SIZES[size] : size;
      const ctx = await browser.newContext({ viewport: z.viewport, deviceScaleFactor: z.scale || 1, hasTouch: !!z.touch, isMobile: !!z.touch, reducedMotion: 'no-preference' });
      await ctx.route((u) => u.origin !== world.origin && u.protocol.startsWith('http'), (r) => r.abort());
      page = await ctx.newPage();
      page.setDefaultTimeout(40000);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(world.url + (z.touch ? '' : '?ui=iron'));
      await signIn(page, email, password);
      if (boss && called) await callOut();
      const play = z.touch ? page.locator('.char-row').first() : page.locator('text=Play ' + PARTY[0].name).first();
      await play.waitFor();
      await play.click();
      if (!called) { await page.waitForTimeout(3000); return { page, errors }; }
      await page.waitForSelector('[data-hs-act="leave"]', { state: 'attached' });
      await page.waitForTimeout(boss ? 1000 : 4000);
      /* the coach's cards and toasts off the fight, as a player who has read them has them */
      await page.evaluate(() => { for (const b of document.querySelectorAll('.hs-pointer button')) if (/Got It/i.test(b.textContent)) b.click(); });
      return { page, errors };
    },
    film, callOut,
    close: async () => { await browser.close(); await world.close(); },
  };
}

/** `secs` of the page as it drew itself, in real time, as `to`.mp4 (H.264, plays on a phone) and `to`.png at the middle; the raw frames go when the clip is made. */
export async function film(p, secs, to) {
  const dir = to + '-frames', shots = [];
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const cdp = await p.page.context().newCDPSession(p.page);
  cdp.on('Page.screencastFrame', (f) => {
    const file = dir + '/' + String(shots.length).padStart(5, '0') + '.jpg';
    writeFileSync(file, Buffer.from(f.data, 'base64'));
    shots.push([file, f.metadata.timestamp]);
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });
  await p.page.waitForTimeout(secs * 1000);
  await cdp.send('Page.stopScreencast');
  await cdp.detach();
  if (shots.length < 2) throw new Error('stress-scene: the page drew ' + shots.length + ' frames in ' + secs + ' s');
  const list = shots.map(([file, at], i) => "file '" + resolve(file) + "'\nduration " + ((i + 1 < shots.length ? shots[i + 1][1] - at : 0.05)).toFixed(4)).join('\n');
  writeFileSync(dir + '/list.txt', 'ffconcat version 1.0\n' + list + '\n');
  const run = promisify(execFile);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', dir + '/list.txt', '-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', to + '.mp4']);
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', shots[shots.length >> 1][0], to + '.png']);
  rmSync(dir, { recursive: true, force: true });
  return { file: to + '.mp4', frames: shots.length, fps: Math.round((shots.length - 1) / (shots[shots.length - 1][1] - shots[0][1])) };
}

if (isMain(import.meta.url)) {
  const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
  const ground = arg('ground', 'wickstead'), out = arg('out', 'art/review/stress'), sizes = arg('sizes', Object.keys(SIZES).join(',')).split(',');
  const bad = sizes.find((s) => !SIZES[s]);
  if (bad) { console.error('stress-scene: no size ' + bad + ' (' + Object.keys(SIZES).join(', ') + ')'); process.exit(2); }
  const s = await openStress({ ground, depth: Number(arg('depth', 25)), boss: process.argv.includes('--boss') });
  if (process.argv.includes('--serve')) {
    console.log('stress-scene: ' + s.world.url + '\n  e-mail ' + ACCOUNT + '@local-world.test, password ' + LOCAL_PASSWORD + '\n  Ctrl+C ends it.');
  } else {
    mkdirSync(out, { recursive: true });
    for (const size of sizes) {
      const p = await s.watch(size), got = await s.film(p, Number(arg('secs', 12)), out + '/' + ground + '-' + size);
      console.log('  ' + size + ': ' + got.file + ' (' + got.frames + ' frames, about ' + got.fps + ' a second)' + (p.errors.length ? ', page errors: ' + p.errors.slice(0, 3).join(' | ') : ''));
    }
    await s.close();
    process.exit(0);
  }
}
