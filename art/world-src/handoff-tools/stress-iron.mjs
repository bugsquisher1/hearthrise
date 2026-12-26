#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/stress-scene.mjs — THE BUSIEST FIGHT THE GAME CAN SHOW, ON DEMAND, IN THE REAL GAME (the owner's readability test, 2026-12-25).
//
// Four Level 36 heroes in full gear (a tank, a bow, a wand, a staff) with full action bars, on Bold at Depth 25, against packs of eight and more or a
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
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { openWorld, LOCAL_PASSWORD } from '/home/user/art-2/tools/qa/local-world.mjs';
import { suggestedConditions } from '/home/user/art-2/src/core/hunt/conditions.js';
import { moveSlot } from '/home/user/art-2/src/shell/basic-setup.js';
import { HUNT_INDEX } from '/home/user/art-2/src/data/hunts.js';
import { callFromGround } from '/home/user/art-2/src/data/boss-calls.js';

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
    gear: { cape: 'wyrmgilt_mantle', earrings: 'ember_earrings', necklace: 'ember_necklace', ring1: 'ember_ring', ring2: 'dawnforged_signet', weapon: 'ember_sword_fine', shield: 'ember_tower_shield', helmet: 'ember_helm_fine', body: 'ember_platebody_fine', gloves: 'ember_gauntlets_fine', belt: 'ember_belt_fine', pants: 'ember_platelegs_fine', boots: 'ember_boots_fine' } },
  { name: 'Wren', skill: 'ranged', bar: ['hunters_mark', 'barbed_arrow', 'raking_shot', 'flame_volley', 'arrowfall', 'precision_shot', 'bind_wounds'],
    gear: { cape: 'wyrmgilt_mantle', earrings: 'ember_earrings', necklace: 'ember_necklace', ring1: 'ember_ring', ring2: 'dawnforged_signet', weapon: 'runewood_bow_fine', ammo: 'rune_arrows', helmet: 'dragonhide_helmet_fine', body: 'dragonhide_body_fine', gloves: 'dragonhide_gloves_fine', belt: 'dragonhide_belt_fine', pants: 'dragonhide_pants_fine', boots: 'dragonhide_boots_fine' } },
  { name: 'Isolde', skill: 'destruction', bar: ['arcane_barrier', 'fireball', 'frost_lance', 'hailfall', 'ember_dart', 'hoarfrost'],
    gear: { cape: 'archmage_cloak', earrings: 'ember_earrings', necklace: 'ember_necklace', ring1: 'ember_ring', ring2: 'dawnforged_signet', weapon: 'runewood_wand_fine', shield: 'runewood_codex', helmet: 'archmage_helmet_fine', body: 'archmage_body_fine', gloves: 'archmage_gloves_fine', belt: 'archmage_belt_fine', pants: 'archmage_pants_fine', boots: 'archmage_boots_fine' } },
  { name: 'Tam', skill: 'restoration', bar: ['greater_mend', 'circle_of_renewal', 'protective_ward', 'nettle_field', 'thorn_ward', 'clear_spring'],
    gear: { cape: 'archmage_cloak', earrings: 'ember_earrings', necklace: 'ember_necklace', ring1: 'ember_ring', ring2: 'dawnforged_signet', weapon: 'runewood_staff_fine', helmet: 'archmage_helmet_fine', body: 'archmage_body_fine', gloves: 'archmage_gloves_fine', belt: 'archmage_belt_fine', pants: 'archmage_pants_fine', boots: 'archmage_boots_fine' } },
]);
const LEVEL = 36, SKILL = 95, levelOn = (ground) => Math.max(LEVEL, (HUNT_INDEX[ground].band || [0, 0])[1]),   // a ground above them asks for its own Levels
   DEPTH_1 = 30, DEPTH_STEP = (500 - 30) / 24;   // danger at Depth 1, and a depth's worth of it (Depth 25 is 500)
const ACCOUNT = 'stress';

/** The account's four heroes, geared and set; their Skills high enough that every move on the bar is open. */
async function settleParty(p, sql, level) {
  await p.createHero(PARTY[0].name);
  const uid = (await sql('select user_id from public.character_names where name = $1', [PARTY[0].name]))[0].user_id;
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
    for (const [at, item] of Object.entries(h.gear)) {
      if (!known.has(item)) throw new Error('stress-scene: no item ' + item + ' (PARTY names gear the game no longer has)');
      await sql('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, at, item]);
    }
    await sql("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'rune_arrows', 5000) on conflict do nothing", [uid, s]);
    for (const it of ['cooked_shark', 'goldenroot_tea']) await sql("insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, 400) on conflict do nothing", [uid, s, it]);
    const has = (await sql('select public.hr_hunt_settings_view($1, $2) v', [uid, s]))[0].v.slots || [];
    const slots = h.bar.map((id, i) => ({ id: 'm_' + i, ...moveSlot(id, h.skill) })).concat([['food_1','cooked_shark',{}],['drink_1','goldenroot_tea',{}]].map(([id, it]) => ({ id, action: { type: 'consume', id: it }, conditions: suggestedConditions({ type: 'consume', id: it }), join: 'and' })));
    await sql(`insert into public.player_action_sets (user_id, slot, preset, name, slots) values ($1, $2, public.hr_hunt_active_set($1, $2), 'Stress', $3::jsonb)
      on conflict (user_id, slot, preset) do update set slots = excluded.slots`, [uid, s, JSON.stringify(slots)]);
  }
  await sql('update public.account_wallet set gold = 412380 where user_id = $1', [uid]);
  return uid;
}

/** The fight, up and open: a world, the party on `ground` at `depth` on Bold. */
export async function openStress({ ground = 'wickstead', depth = 25, boss = false, site } = {}) {
  if (!HUNT_INDEX[ground]) throw new Error('stress-scene: no hunting ground ' + ground);
  const call = callFromGround(ground);
  if (boss && !call) throw new Error('stress-scene: no boss can be called out on ' + ground + ' (src/data/boss-calls.js)');
  const world = await openWorld({ site });
  const sql = async (q, v) => (await world.db.query(q, v || [])).rows;
  let p = await world.play({ account: ACCOUNT, ...SIZES['1366x768'] });
  const uid = await settleParty(p, sql, levelOn(ground));
  p.page.setDefaultTimeout(20000);
  await p.reload();
  await p.page.waitForSelector('.hs-launchers');
  await p.page.click('[data-app="invite-all"]');
  await p.page.waitForTimeout(2500);
  await sql('update public.player_state set stamina_ms = 28800000, stamina_at = now() where user_id = $1', [uid]);   // before the hunt opens: a change under an open one is refused
  await p.page.click('[data-hs-open="hunts"]');
  await p.page.locator('.hw-hunt[data-hunt="' + ground + '"]').first().click();
  const hunting = () => p.page.locator('[data-hs-act="leave"]:visible').first().isVisible().catch(() => false);
  const onGround = async () => {
    const row = p.page.locator('.hw-hunt[data-hunt="' + ground + '"]:visible').first();
    for (let i = 0; i < 4 && !(await row.isVisible().catch(() => false)); i++) { await p.page.click('[data-hs-open="hunts"]'); await p.page.waitForTimeout(1200); }   // the press closes a window already up
    await row.click();
  };
  /* Call Out, on Bold, until it asks no more (it warns once): the party stands in the boss's room */
  const callOut = async () => {
    await onGround();
    await p.page.locator('[data-hs-act="room-risk"][data-risk="bold"]:visible').first().click();
    for (let i = 0; i < 4 && !(await hunting()); i++) {
      await p.page.locator('[data-hs-act="call-go"]:visible, [data-hs-act="call-warn"]:visible, [data-hs-act="call-now"]:visible').first().click();
      await p.page.waitForTimeout(1500);
    }
  };
  /* Leave Hunt, which asks once */
  const leave = async () => { for (let i = 0; i < 4 && (await hunting()); i++) { await p.page.locator('[data-hs-act="leave"]:visible').first().click(); await p.page.waitForTimeout(1500); } };
  if (boss) {   // the wins that open the call, for all four; each `watch` calls him out afresh, so every film starts with him whole
    for (let i = 0; i < PARTY.length; i++) await sql(`insert into public.player_progress (user_id, slot, kind, key, value, period_key, state, updated_at)
      values ($1, $2, 'stat', $3, $4, '', 'done', now()) on conflict do nothing`, [uid, i, 'ev:kill_monster:' + call.of, call.wins]);
  } else {
    await onGround();
    await p.page.click('[data-hs-act="stance"][data-risk="bold"]');
    await p.page.click('[data-hs-act="enter"]');
    await p.page.waitForSelector('[data-hs-act="leave"]:not([hidden])');
    await sql('update public.hunt_instances set danger = $1, danger_top = $1 where id = (select id from public.hunt_instances order by created_at desc limit 1)', [Math.round(DEPTH_1 + DEPTH_STEP * (depth - 1))]);
  }
  return {
    world, sql, uid,
    /** The account signed in at one of SIZES (or a size of your own), the fight on its screen. The page before it closes: one session an account. */
    async watch(size) {
      if (boss) await leave();
      await p.close();
      p = await world.play({ account: ACCOUNT, ...(typeof size === 'string' ? SIZES[size] : size) });
      await p.page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
      await p.page.reload({ waitUntil: 'load' }); await p.page.waitForTimeout(6000);
      await p.page.getByText('Play Aldric', { exact: true }).first().click(); await p.page.waitForTimeout(9000);
      /* the coach's cards and toasts off the fight, as a player who has read them has them */
      await p.page.evaluate(() => { for (const b of document.querySelectorAll('.hs-pointer button')) if (/Got It/i.test(b.textContent)) b.click(); });
      return p;
    },
    film,
    close: () => world.close(),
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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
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
