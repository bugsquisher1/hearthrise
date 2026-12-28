#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/fastforward/serve.mjs — A LOCAL WORLD WITH A FAST-FORWARD DOOR, FOR PLAYTESTS PAST THE FIRST HOURS (2026-12-06).
//
//   node tools/qa/fastforward/serve.mjs --port 8801        the game at http://127.0.0.1:8801/play.html, the door at http://127.0.0.1:8802
//   ... --token-ttl 120                                  sign-ins run out after 120 s, so an expired login or a sleeping tab is played in minutes
//
// tools/qa/local-world.mjs's `serve` (the real play.html, the real hr-accrue engine, the replayed chain in PGlite, nothing leaves the
// machine) plus a control door on port+1 that only this process's in-memory database hears:
//   GET  /boost?name=Hero&level=40[&way=tank][&gold=250000][&food=400]   a hero JUMPED to a Level: Level XP, the way's attack skill and
//        Defense at that Level, the account purse, the way's gear line at every tier up to the Level put in the bag (the player wears
//        it), food, the way's ammo or runes, Temper salts. Talent points follow the Level (TALENT_RULES.pointFrom). It FAKES progress:
//        what the jump skipped (drops, Traits, crafted gear) is earned in play after it. Answers what it wrote.
//   GET  /skip?minutes=N   /wait?minutes=N[&away=1]   /days?n=N      the world's own time skips (local-world.mjs header)
//   POST /sql {"q": "...", "p": [...]}                               any statement on the local database (reads for checks, writes for setups)
//   GET  /hero?name=Hero                                             the hero's server rows: state, skills, worn, bag top 40, purse
// A playtest drives the page with its own Playwright (a persistent profile per player); see tools/qa/fastforward/README in the brief.
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
import { createServer } from 'node:http';
import { openWorld } from '../local-world.mjs';
import { ITEMS } from '../../../src/data/items.js';
import { charXpForLevel, skillXpForLevel } from '../../../src/core/xp.js';
import { setGold } from '../../../tests/_gold.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const PORT = Number(opt('--port', 8801));

/* The way's lines: the weapon family, the off-hand, the armour line, the ammo. */
const WAYS = {
  tank: { skill: 'melee', weapon: (it) => it.weaponType === 'sword' && !it.twoHanded, shield: (id) => /shield|grate/.test(id), armor: 'plate', ammo: null },
  dual_axes: { skill: 'melee', weapon: (it) => it.weaponType === 'axe' && it.discipline !== 'scythe', armor: 'plate', ammo: null },
  club: { skill: 'melee', weapon: (it) => it.weaponType === 'hammer' && it.twoHanded, armor: 'plate', ammo: null },
  mage: { skill: 'magic', weapon: (it) => it.weaponType === 'magic' && !it.twoHanded && it.discipline !== 'grimoire', shield: (id) => /spellbook|codex|primer/.test(id), armor: 'cloth', ammo: 'rune' },
  ranger: { skill: 'ranged', weapon: (it) => it.weaponType === 'ranged' && it.discipline !== 'crossbow' && it.discipline !== 'javelin', armor: 'hide', ammo: 'arrows' },
  healer: { skill: 'magic', weapon: (it) => it.weaponType === 'magic' && it.twoHanded && !['grimoire', 'spirit_blades'].includes(it.discipline), armor: 'cloth', ammo: 'rune' },
  scythe: { skill: 'melee', weapon: (it) => it.discipline === 'scythe', armor: 'plate', ammo: null },
  javelin: { skill: 'ranged', weapon: (it) => it.discipline === 'javelin', shield: (id) => /shield|grate/.test(id), armor: 'hide', ammo: null },
  grimoire: { skill: 'magic', weapon: (it) => it.discipline === 'grimoire', armor: 'cloth', ammo: 'rune' },
  spirit_blades: { skill: 'magic', weapon: (it) => it.discipline === 'spirit_blades', armor: 'cloth', ammo: 'rune' },
};
const ARMOR = {
  plate: { helmet: '_helm', body: '_platebody', pants: '_platelegs', boots: '_boots', gloves: '_gauntlets', belt: '_belt', tiers: ['bronze', 'iron', 'steel', 'mithril', 'rune', 'ember', 'dawn', 'cobalt', 'wolfram'] },
  hide: { helmet: '_helmet', body: '_body', pants: '_pants', boots: '_boots', gloves: '_gloves', belt: '_belt', tiers: ['leather', 'studded', 'boarhide', 'snakeskin', 'wyvernhide', 'dragonhide', 'dawnhide', 'drakehide', 'eelskin'] },
  cloth: { helmet: '_helmet', body: '_body', pants: '_pants', boots: '_boots', gloves: '_gloves', belt: '_belt', tiers: ['apprentice', 'adept', 'scholar', 'warlock', 'sorcerer', 'archmage', 'duskweave', 'samite', 'cerecloth'] },
};
const lv = (id) => Number(ITEMS[id] && ITEMS[id].reqLv) || 0;
/* weapons: every line piece but the practice ones (lines above bronze are not 'common' rarity); the rest: commons */
const unpractised = (id) => !/practice/.test(id);
const plain = (id) => !/practice|^oak_practice/.test(id) && (ITEMS[id].rarity || 'common') === 'common';

/** Every piece of the way's lines a hero of `level` may wear, best last per slot (the jump puts the best two tiers in the bag). */
export function kitFor(way, level) {
  const w = WAYS[way] || WAYS.tank;
  const out = [];
  const best = (ids) => ids.filter((id) => lv(id) <= level).sort((a, b) => lv(a) - lv(b)).slice(-2);
  out.push(...best(Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'weapon' && unpractised(id) && w.weapon(ITEMS[id]))));
  if (w.shield) out.push(...best(Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'shield' && unpractised(id) && w.shield(id))));
  const a = ARMOR[w.armor];
  for (const slot of ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt']) out.push(...best(a.tiers.map((t) => t + a[slot]).filter((id) => ITEMS[id])));
  for (const slot of ['cape', 'earrings', 'necklace', 'ring']) out.push(...best(Object.keys(ITEMS).filter((id) => ITEMS[id].slot === slot && plain(id))).slice(-1));
  if (w.ammo === 'arrows') out.push(...best(Object.keys(ITEMS).filter((id) => /_arrows$/.test(id))).slice(-1));
  if (w.ammo === 'rune') out.push(...best(Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'ammo' && /_rune$/.test(id))).slice(-6));
  return [...new Set(out)];
}

const world = await openWorld({ port: PORT, tickMs: args.includes('--no-tick') ? false : 10000, liveFiles: true, liveCalendar: true,
  tokenTtlS: args.includes('--token-ttl') ? Number(args[args.indexOf('--token-ttl') + 1]) : undefined });   // a sign-in that runs out after N seconds, pushes and all
const q = async (s, p = []) => (await world.db.query(s, p)).rows;
const heroOf = async (name) => {
  const r = await q(`select user_id, slot from public.character_names where lower(name) = lower($1)`, [name]);
  if (!r.length) throw new Error('no hero named ' + name);
  return r[0];
};
const give = (uid, slot, item, qty) => q(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1,$2,$3,$4)
  on conflict (user_id, slot, item_id) do update set qty = player_inventory.qty + excluded.qty`, [uid, slot, item, qty]);

async function boost(u) {
  const name = u.searchParams.get('name');
  const level = Math.max(1, Math.min(200, Number(u.searchParams.get('level') || 40)));
  const way = u.searchParams.get('way') || 'tank';
  const goldN = Number(u.searchParams.get('gold') || Math.round(2000 * level * level / 10 + 20000));
  const food = Number(u.searchParams.get('food') || 400);
  const { user_id: uid, slot } = await heroOf(name);
  const w = WAYS[way] || WAYS.tank;
  await q('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [uid, slot, charXpForLevel(level)]);
  for (const sk of [w.skill, 'defense']) {
    await q(`insert into public.player_skills (user_id, slot, skill_id, xp) values ($1,$2,$3,$4)
      on conflict (user_id, slot, skill_id) do update set xp = greatest(player_skills.xp, excluded.xp)`, [uid, slot, sk, skillXpForLevel(sk, level)]);
  }
  await setGold(q, uid, slot, goldN);
  const kit = kitFor(way, level);
  for (const id of kit) await give(uid, slot, id, ITEMS[id].slot === 'ammo' ? 2000 : 1);
  const foodId = ['cooked_shark', 'cooked_trout', 'cooked_shrimp'].find((id) => ITEMS[id]);
  if (foodId && food > 0) await give(uid, slot, foodId, food);
  if (level >= 40 && ITEMS.fine_temper_salts) await give(uid, slot, 'fine_temper_salts', 30);
  return { ok: true, name, uid, slot, level, way, gold: goldN, kit, food: foodId + ' x' + food, note: 'the hero must reload (F5) to see it; wear the kit from the bag' };
}

const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body, null, 1)); };
const readBody = (req) => new Promise((ok) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => ok(s)); });
createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname === '/boost') return send(res, 200, await boost(u));
    if (u.pathname === '/skip') return send(res, 200, await world.skip(Number(u.searchParams.get('minutes'))));
    if (u.pathname === '/wait') return send(res, 200, await world.wait(Number(u.searchParams.get('minutes')), { away: u.searchParams.get('away') === '1' }));
    if (u.pathname === '/days') return send(res, 200, await world.days(Number(u.searchParams.get('n'))));
    if (u.pathname === '/sql') { const b = JSON.parse(await readBody(req) || '{}'); return send(res, 200, await q(b.q, b.p || [])); }
    if (u.pathname === '/hero') {
      const { user_id: uid, slot } = await heroOf(u.searchParams.get('name'));
      const st = await q('select * from public.player_state where user_id = $1 and slot = $2', [uid, slot]);
      const sk = await q('select skill_id, xp from public.player_skills where user_id = $1 and slot = $2', [uid, slot]);
      const bag = await q('select item_id, qty from public.player_inventory where user_id = $1 and slot = $2 order by qty desc limit 40', [uid, slot]);
      return send(res, 200, { uid, slot, state: st[0], skills: sk, bag });
    }
    send(res, 404, { error: 'boost | skip | wait | days | sql | hero' });
  } catch (e) { send(res, 500, { error: String(e && e.message || e) }); }
}).listen(PORT + 1, '127.0.0.1');
console.log('fastforward: game ' + world.url + '   door http://127.0.0.1:' + (PORT + 1) + '   (Ctrl-C ends the world; nothing is kept)');
