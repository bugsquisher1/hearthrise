// tools/qa/two-parties.mjs — TWO PLAYERS WITH FOUR HEROES EACH, IN A LOCAL WORLD ONLY (tools/qa/local-world.mjs): the setup tests/two-parties-db.mjs and a
// played check share. Levels, gear and gold are written straight to that process's own database; every hunt and party step after it goes through the real verbs.
// mutant-anchors: none — a helper, no guard
import { randomUUID } from 'node:crypto';
import { charXpForLevel, skillXpForLevel } from '../../src/core/xp.js';
import { pressMade } from '../../tests/_slots.mjs';

const PASSWORD = 'local-world-password';   // local-world's own throwaway: these accounts die with the process
export const idem = () => randomUUID();
const ROLES = ['tank', 'healer', 'ranger', 'mage'];
const cloth = (a) => ({ helmet: a + '_helmet', body: a + '_body', pants: a + '_pants', boots: a + '_boots' });
const KIT = {
  tank: { weapon: 'steel_sword', shield: 'coppercap_shield', helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots' },
  healer: { weapon: 'willow_staff', ...cloth('scholar') },
  ranger: { weapon: 'maple_bow', ammo: 'bronze_arrows', ...cloth('boarhide') },
  mage: { weapon: 'willow_wand', shield: 'willow_spellbook', ...cloth('scholar') },
};
export const NAMES = { tyler: ['Maela', 'Orrin', 'Sable', 'Wick'], andy: ['Brannoc', 'Ysolde', 'Tamber', 'Quill'] };

/** An account signed up on `world` with four geared heroes of `level`, seated together. `{ uid, names, rpc, fresh, party }`. */
export async function playerOf(world, account, { level = 32, names = NAMES[account], password = PASSWORD } = {}) {
  const q = async (s, p) => (await world.db.query(s, p)).rows;
  const post = async (path, body, token) => {
    const res = await fetch(world.origin + path, { method: 'POST', headers: { 'content-type': 'application/json', connection: 'close', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body) });
    return res.json().catch(() => null);
  };
  const email = account + '@local-world.test';
  await post('/auth/v1/signup', { email, password });
  const login = await post('/auth/v1/token?grant_type=password', { email, password });
  const uid = login.user.id, token = login.access_token;
  const fresh = () => q('delete from public.hr_rate_counters where user_id = $1', [uid]);
  const rpc = async (fn, args) => { await fresh(); return post('/rest/v1/rpc/' + fn, args, token); };
  await pressMade((s) => q(s), uid);
  await q('insert into public.account_wallet (user_id, gold) values ($1, 100000000) on conflict (user_id) do update set gold = excluded.gold', [uid]);
  for (let s = 0; s < 4; s++) {
    const make = () => rpc('hr_create_hero', { p_slot: s, p_name: names[s], p_colors: { head: s, body: s, legs: 0, feet: 0 }, p_idem: idem() });
    let r = await make();
    if (!r || r.ok !== true) { await rpc('hr_buy_hero_slot', { p_slot_id: s, p_slot: 0, p_idem: idem() }); r = await make(); }
    if (!r || r.ok !== true) throw new Error(account + ' hero ' + s + ': ' + JSON.stringify(r));
    await q('update public.player_state set level_xp = $3, hp = 1000000, stamina_ms = 43200000, stamina_at = now() where user_id = $1 and slot = $2', [uid, s, charXpForLevel(level)]);
    for (const k of ['melee', 'ranged', 'magic', 'defense']) {
      await q('insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, $2, $3, $4) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp', [uid, s, k, skillXpForLevel(k, level)]);
    }
    await q('delete from public.player_equipment where user_id = $1 and slot = $2', [uid, s]);
    for (const [eq, id] of Object.entries(KIT[ROLES[s]])) await q('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, $2, $3, $4)', [uid, s, eq, id]);
  }
  for (const s of [1, 2, 3]) await rpc('hr_hunt_party_invite_own', { p_slot: 0, p_other_slot: s, p_idem: idem() });
  await q('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()) on conflict (user_id) do update set seen_at = now()', [uid]);
  return { account, uid, names, rpc, fresh, party: async () => (await q('select public.hr_hunt_party_view($1, 0) as v', [uid]))[0].v };
}
