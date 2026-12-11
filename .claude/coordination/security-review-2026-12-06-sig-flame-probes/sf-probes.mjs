#!/usr/bin/env node
// .claude/coordination/security-review-2026-12-06-sig-flame-probes/sf-probes.mjs
// SECURITY REVIEW 2026-12-06, SIG-FLAME (lane/sig-flame at 883ab8ca9d; 1155-1167, S-74..S-79): the reviewer's probes on the replayed chain
// (PGlite, tests/schema-replay.mjs, the whole chain through 1167 with its own switches: signatures, inner_flame, trait_drops lit), every
// client press as the CLIENT ROLE (`authenticated`, the JWT subject), every engine door as `hr_engine`, a forged edge as a tampered commit
// through the real hr_hunt_apply_instance (tests/hunt-sessions-settle.mjs HARNESS settleTo's `tamper`).
//
//   node .claude/coordination/security-review-2026-12-06-sig-flame-probes/sf-probes.mjs              every probe
//   node .claude/coordination/security-review-2026-12-06-sig-flame-probes/sf-probes.mjs --only=SF-1  one probe
//
// Each probe prints HELD (the defence stood), FOUND (an exploit or defect reproduced), ACCEPTED (a weakness reproduced that this review
// rules acceptable, with its bound), LATENT (closed today, open on the trigger it names) or INFO (a measured bound for the residual-risk
// statement). Exit 1 if any probe is FOUND, THREW or HARNESS; the others are reported, not failed.
//   SF-1  S-75: a forged `bag_full` end on a lit hunt with an EMPTY bag (fire lit, stoke Off: nothing burns) vs the same with the fire dark
//   SF-2  S-77: the trade spare is the edge's alone: a forged claim of Bones (a trade recipe's input) burns on the company fire
//   SF-3  S-74/S-75 levers: mid-hunt hand burn and named burst move the fire, never the running hunt's frozen luck; the stoke rule is refused
//   SF-4  S-74 the named burst across a company: two heroes, many named fuels: the fire never stands past room + burst, luck bounded
//   SF-5  S-78 LATENT: a Hearth Chest key index rolls the same Signature after the chest rows are wiped (hr_server_secrets kept)
//   SF-6  S-77 INFO: what one forged window can land through hr_trait_pieces_land (the edge-trust ceiling): min(kills, km, found_max)
//   SF-7  S-79/S-74 the retirement: no skill row, no XP door, no artisan row, no old column, regen 1019 for a deep old flame
//   SF-8  authority: client roles reach none of the lane's owner functions or catalogues; grant hygiene quiet; search_path on every definer
//   SF-9  Signature integrity: carry-over refuses a Signature (quote and press), a worn Signature does not sell, another hero cannot wear it
//   SF-10 S-78 the other locks: a Catacomb Gold key and the Platinum and Silver locks at a hit index find no Signature
import { bootReplay, closeReplays } from '../../../tests/schema-replay.mjs';

const ONLY = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const rows = async (db, sql, params) => (await db.query(sql, params)).rows;

async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
async function asEngine(db, sql, params) {
  await db.exec('set role hr_engine');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; } finally { await db.exec('reset role'); }
}
const clearRate = (db, uid) => db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);

/* a plain hero (or two) of a fresh account, idle in town */
async function account(db, uid, { heroes = 1 } = {}) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'sf-probes') on conflict (user_id) do nothing`, [uid]);
  for (let s = 0; s < heroes; s++) {
    const c = await asClient(db, uid, 'select public.hr_create_character($1)', [s]);
    if (!c || !(c.ok === true || c.created === true)) throw new Error('HARNESS: hr_create_character(' + s + ') refused ' + JSON.stringify(c).slice(0, 200));
    await db.query("update public.player_state set active_kind = 'idle', active_id = null, presence_quiet = true where user_id = $1 and slot = $2", [uid, s]);
  }
}
const put = (db, uid, item, qty, slot = 0) => db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $4, $2, $3)
  on conflict (user_id, slot, item_id) do update set qty = excluded.qty`, [uid, item, qty, slot]);
/* an open hunt row for hero (uid, slot): the freeze trigger fires on this insert exactly as hr_hunt_enter's does */
async function openHunt(db, uid, slot) {
  const hunt = await one(db, 'select hunt_id from public.hr_hunts order by hunt_id limit 1');
  return one(db, `insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
    values ($1, $2, $3, now() - interval '1 hour', now() - interval '1 hour', now() - interval '1 hour', now()) returning id`, [uid, slot, hunt]);
}

const results = [];
const say = (id, verdict, line) => { results.push({ id, verdict, line }); console.log(`${id.padEnd(6)} ${verdict.padEnd(8)} ${line}`); };

const PROBES = {
  /* SF-1 (S-75): 1096's bag_full proof answers `exists hunt_flame` first. Lit, the freeze trigger writes that row when the hunt begins, so
     a forged end (a tampered commit, as a compromised or buggy engine would send it) is taken with an EMPTY bag; dark, it is counted */
  async 'SF-1'(db) {
    const H = (await import('../../../tests/hunt-sessions-settle.mjs')).HARNESS;
    const M = await H.loadEdge(H.ROOT);
    const forge = (commit) => { for (const m of commit.members) m.hunt.ended = { reason: 'bag_full', at: m.hunt.to }; };
    const outcome = {};
    for (const lit of [true, false]) {
      await db.query('begin');
      try {
        await db.query('update public.hr_flags set enabled = $1 where key = $2', [lit, 'inner_flame']);
        const h = await H.hunter(db, M, { minutesAgo: 4, level: 8, inv: {} });
        if (lit) {
          /* stoke Off: the walk burns nothing, so not even "a Remains burned off the delta" stands behind the escape */
          await db.query(`update public.company_flame set stoke = public.hr_flame_stoke_clamp('{"keep": "off"}'::jsonb) where user_id = $1`, [H.UIDS[0]]);
        }
        const frozen = Number(await one(db, 'select count(*) from public.hunt_flame where session_id = $1', [h.sid]));
        await db.query('delete from public.player_inventory where user_id = $1 and slot = 0', [H.UIDS[0]]);
        const cap = Number(await one(db, 'select bank_cap from public.player_state where user_id = $1 and slot = 0', [H.UIDS[0]]));
        const r = await H.settleTo(db, M, h.from + 60000, { tamper: forge });
        const s = (await rows(db, 'select ended_at is not null as ended, end_reason, forfeit from public.hunt_sessions where id = $1', [h.sid]))[0];
        const kinds = Number(await one(db, 'select count(*) from public.player_inventory where user_id = $1 and slot = 0', [H.UIDS[0]]));
        outcome[lit ? 'lit' : 'dark'] = { frozen, ok: r.res && r.res.ok === true, error: r.res && (r.res.error || null), ended: s.ended, reason: s.end_reason, kinds, cap };
      } finally { await db.query('rollback'); }
    }
    const L = outcome.lit, D = outcome.dark;
    const escape = L.frozen === 1 && L.ok && L.ended && L.reason === 'bag_full' && L.kinds < L.cap;
    const control = D.frozen === 0 && !D.ok && D.error === 'end_not_proven' && !D.ended;
    say('SF-1', escape && control ? 'ACCEPTED' : (control ? 'HELD' : 'HARNESS'),
      `lit (hunt_flame rows ${L.frozen}, stoke Off): forged bag_full with ${L.kinds} of ${L.cap} kinds answered ${L.ok ? 'ok' : L.error}, hunt ended ${L.reason}`
      + ` | dark (hunt_flame rows ${D.frozen}): the same forged end answered ${D.ok ? 'ok' : D.error}${D.ended ? ', AND ENDED' : ', hunt still open'}`);
  },

  /* SF-2 (S-77's note): the read hands the engine only the fuel no trade recipe takes; hr_flame_settle itself never asks */
  async 'SF-2'(db) {
    const u = '000000c0-0000-4000-a000-00000000f002';
    await db.query('begin');
    try {
      await account(db, u);
      const spared = await rows(db, `select f.item_id from public.hr_flame_fuel f where exists (select 1 from public.hr_trade_recipes r where r.inputs ? f.item_id) order by 1`);
      const handed = await one(db, `select coalesce(jsonb_agg(f.item_id order by f.item_id), '[]'::jsonb) from public.hr_flame_fuel f
                                     where not exists (select 1 from public.hr_trade_recipes r where r.inputs ? f.item_id)`);
      const hunt = await one(db, `select sp.hunt_id from public.hr_hunt_ground_spawns sp join public.hr_hunt_kill_bounds b on b.monster_id = sp.monster_id
                                   where coalesce((b.drops->>'bones')::numeric, 0) > 0 order by sp.hunt_id limit 1`);
      const sid = await one(db, `insert into public.hunt_sessions (user_id, slot, hunt_id, entered_at, hunt_from, settled_to, next_swing_at)
        values ($1, 0, $2, now() - interval '10 minutes', now() - interval '10 minutes', now() - interval '5 minutes', now()) returning id`, [u, hunt]);
      const at = Date.now() - 120000;
      const m = { user: u, slot: 0, session: sid, flame: [[at, 1, 'bones', 4]],
        delta: { items: { bones: 4 }, journal: { meta: { kills: 50 } } }, hunt: { to: new Date().toISOString() } };
      await db.query('select public.hr_flame_settle(gen_random_uuid(), $1, $2::jsonb)', [hunt, JSON.stringify([m])]);
      const burned = await one(db, `select (nullif(current_setting('hr.flame_burned', true), '')::jsonb -> $1::text ->> 'bones')::int`, [sid]);
      const bonesSpared = spared.some((x) => x.item_id === 'bones');
      say('SF-2', bonesSpared && burned > 0 ? 'INFO' : 'HARNESS',
        `spared from the stoke rule by the read: ${spared.map((x) => x.item_id).join(', ')} (handed: ${JSON.stringify(handed)}); a forged claim of 4 Bones through`
        + ` hr_flame_settle burned ${burned}: the spare is the edge's rule, the DB bounds the claim by the delta and the kill bound only (no value moves off the account)`);
    } finally { await db.query('rollback'); }
  },

  /* SF-3: hero 0 hunts (luck frozen by the trigger at its insert); hero 1 in town bursts a named fuel and hand-burns Remains; hero 0 itself
     hand-burns from its bag mid-hunt; the stoke rule is pressed. The running hunt's luck must not move; only the stoke rule refuses */
  async 'SF-3'(db) {
    const u = '000000c0-0000-4000-a000-00000000f003';
    await db.query('begin');
    try {
      await account(db, u, { heroes: 2 });
      await db.query('update public.hr_hearth_rule set queue_s = 3600, per_day = 100 where id');
      await db.query('insert into public.company_flame (user_id, height_mpts) values ($1, 2000) on conflict (user_id) do update set height_mpts = 2000', [u]);
      const sid = await openHunt(db, u, 0);
      const luck0 = (await one(db, 'select public.hr_trait_drops_of($1, 0)', [u])).luck_pm;
      const frozen = await one(db, 'select luck_pm from public.hunt_flame where session_id = $1', [sid]);
      const named = await one(db, 'select item_id from public.hr_hearth_named order by item_id limit 1');
      await put(db, u, named, 3, 1); await put(db, u, 'wraith_veil', 50, 1); await put(db, u, 'bones', 20, 0);
      const h0 = Number(await one(db, 'select height_mpts from public.company_flame where user_id = $1', [u]));
      await clearRate(db, u);
      const nb = await asClient(db, u, 'select public.hr_hearth_burn(1, $1, $2::uuid)', [named, idem()]);
      await clearRate(db, u);
      const hb = await asClient(db, u, 'select public.hr_flame_burn($1, 50, 1, $2::uuid)', ['wraith_veil', idem()]);
      await clearRate(db, u);
      const own = await asClient(db, u, 'select public.hr_flame_burn($1, 20, 0, $2::uuid)', ['bones', idem()]);
      const h1 = Number(await one(db, 'select height_mpts from public.company_flame where user_id = $1', [u]));
      const luck1 = (await one(db, 'select public.hr_trait_drops_of($1, 0)', [u])).luck_pm;
      await clearRate(db, u);
      const st = await asClient(db, u, `select public.hr_flame_stoke_set('{"keep": "off"}'::jsonb, 1, $1::uuid)`, [idem()]);
      const nbSelf = await (async () => { await clearRate(db, u); await put(db, u, named, 1, 0); return asClient(db, u, 'select public.hr_hearth_burn(0, $1, $2::uuid)', [named, idem()]); })();
      const moved = h1 > h0;
      const held = luck0 === frozen && luck1 === luck0 && st && st.error === 'hunt_open' && nbSelf && nbSelf.error === 'hunting';
      say('SF-3', held && moved ? 'HELD' : 'FOUND',
        `fire ${h0} -> ${h1} mpts (named burst ${nb && (nb.ok ? 'ok ' + nb.burst_mpts : nb.error)}, hand burn ${hb && (hb.ok ? 'ok ' + hb.burned : hb.error)},`
        + ` the HUNTING hero's own hand burn ${own && (own.ok ? 'ok ' + own.burned : own.error)}); the running hunt's luck ${luck0} -> ${luck1} (frozen ${frozen});`
        + ` stoke rule ${st && (st.error || 'SET')}; a named burn by the hunting hero ${nbSelf && (nbSelf.error || 'BURNED')}`);
    } finally { await db.query('rollback'); }
  },

  /* SF-4: two heroes of one company each burn named fuels back to back, at Flame Level 1 and at 99: the fire stands at room + burst at
     most, never compounding; the luck a hunt could freeze is the luck of room + burst */
  async 'SF-4'(db) {
    const u = '000000c0-0000-4000-a000-00000000f004';
    await db.query('begin');
    try {
      await account(db, u, { heroes: 2 });
      await db.query('update public.hr_hearth_rule set queue_s = 3600, per_day = 100 where id');
      const names = (await rows(db, 'select item_id from public.hr_hearth_named order by item_id')).map((r) => r.item_id);
      const out = [];
      for (const lv of [1, 99]) {
        const pts = Number(await one(db, 'select points_from from public.hr_flame_levels where level = $1', [lv]));
        await db.query('insert into public.company_flame (user_id, height_mpts, flame_points, flame_level) values ($1, 0, $2, $3) on conflict (user_id) do update set height_mpts = 0, flame_points = $2, flame_level = $3', [u, pts, lv]);
        for (const n of names) { await put(db, u, n, 10, 0); await put(db, u, n, 10, 1); }
        let worst = 0, burns = 0;
        for (let i = 0; i < 12; i++) {
          for (const slot of [0, 1]) {
            await clearRate(db, u);
            const r = await asClient(db, u, 'select public.hr_hearth_burn($1, $2, $3::uuid)', [slot, names[i % names.length], idem()]);
            if (r && r.ok) burns++;
            worst = Math.max(worst, Number(await one(db, 'select height_mpts from public.company_flame where user_id = $1', [u])));
          }
        }
        const room = Number(await one(db, 'select public.hr_flame_room_mpts($1)', [lv])), burst = Number(await one(db, 'select public.hr_flame_burst_mpts($1)', [lv]));
        const luck = Number(await one(db, 'select public.hr_flame_luck_pm($1)', [worst]));
        const max = Number(await one(db, 'select luck_max_pm from public.hr_flame_rules where id = 1'));
        out.push({ lv, burns, worst, room, burst, luck, max });
      }
      const ok = out.every((o) => o.burns >= 20 && o.worst <= o.room + o.burst && o.luck < o.max);
      say('SF-4', ok ? 'HELD' : 'FOUND', out.map((o) => `Flame Level ${o.lv}: ${o.burns} named burns, the fire's highest ${o.worst} mpts against room ${o.room} + burst ${o.burst}, luck ${o.luck} permille (max ${o.max})`).join(' | '));
    } finally { await db.query('rollback'); }
  },

  /* SF-5 (S-78, LATENT): the chest's Signature roll is hr_seed(account, slot, 'chest:<n>:signature') with n the hero's lifetime key index.
     The owner reads every consumed index's raw roll (chest_opens.signature_roll, own-row SELECT). Wipe the hero's chest rows as
     2027-02-25-character-wipe.sql does (it keeps hr_server_secrets) and the same index finds the same Signature: a pre-wipe history is a
     post-wipe map of which index each lock pays */
  async 'SF-5'(db) {
    const u = '000000c0-0000-4000-a000-00000000f005';
    await db.query('begin');
    try {
      await account(db, u);
      await db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id = 'burning_tower'");
      await db.query('update public.player_state set bank_cap = 500 where user_id = $1 and slot = 0', [u]);
      const gold = await one(db, "select item_id from public.hr_chest_keys where key_id = 'gold'");
      let n = null;
      for (let i = 1; i <= 4000 && n === null; i++) if (Number(await one(db, 'select public.hr_chest_signature_roll($1, 0, $2)', [u, i])) < 259259) n = i;
      if (n === null) return say('SF-5', 'HARNESS', 'no hit index in 4000');
      const press = async () => {
        await db.query('insert into public.chest_luck (user_id, slot, opens) values ($1, 0, $2) on conflict (user_id, slot) do update set opens = excluded.opens', [u, n - 1]);
        await put(db, u, gold, 1);
        await clearRate(db, u);
        return asClient(db, u, `select public.hr_chest_open(0, 'great_hearth', 'gold', 1, 0, $1::uuid)`, [idem()]);
      };
      const a = await press();
      const seen = await asClient(db, u, 'select signature_roll from public.chest_opens where user_id = $1 and n = $2', [u, n]);
      /* the wipe's effect on this hero's chest rows (its TRUNCATE is a statement; the append-only trigger is a row trigger) */
      await db.query('truncate public.chest_opens');
      await db.query('delete from public.chest_luck where user_id = $1', [u]);
      await db.query('delete from public.trait_pieces where user_id = $1', [u]);
      const b = await press();
      const sa = a && a.opens && a.opens[0], sb = b && b.opens && b.opens[0];
      const same = sa && sb && sa.signature && sa.signature === sb.signature && sa.n === sb.n;
      say('SF-5', same ? 'LATENT' : 'HARNESS',
        `index ${n}: before the wipe a Gold key found ${sa && sa.signature} (its raw roll ${seen} read back by the owner from chest_opens); after the chest rows were wiped`
        + ` the same index found ${sb && sb.signature}. Trigger: a declared wipe that keeps hr_server_secrets 'prng' (every chest stream, weapon and outfit too, repeats per account and slot)`);
    } finally { await db.query('rollback'); }
  },

  /* SF-6 (S-77, INFO): one window, a forged edge, the land's own bounds: as many Signatures as the window journals kills of the home
     monster, up to hr_piece_rules.found_max; one past either is refused */
  async 'SF-6'(db) {
    const u = '000000c0-0000-4000-a000-00000000f006';
    const ins = '000000c0-0000-4000-a000-00000000f106';
    await db.query('begin');
    try {
      await account(db, u);
      const max = Number(await one(db, 'select found_max from public.hr_piece_rules where id'));
      const step = Number(await one(db, "select min(d.step_from) from public.hr_piece_depths d where d.hunt_id = 'muster_barrows' and d.depth = 3"));
      const depth = Number(await one(db, "select public.hr_piece_depth_of('muster_barrows', $1)", [step]));
      await db.query("select set_config('hr.danger_window', $1, true)", [JSON.stringify({ instance: ins, step, top: step, hi: step + 5 })]);
      const at = Date.now() - 60000;
      const piece = (k) => ({ rarity: 'signature', signature: 'cairn_belt', slot: 'belt', base: 'mithril_belt', ground: 'muster_barrows', mon: 'cairn_wight', step, depth, il: 60, at_ms: at + k, kill: k });
      const land = async (n, kills, km) => {
        await db.query('savepoint p');
        try {
          const r = await one(db, `select jsonb_array_length(public.hr_trait_pieces_land('muster_barrows', $1, 0, null, $2, $3::jsonb, $4::jsonb, now() - interval '10 minutes', now()))`,
            [u, ins, JSON.stringify({ found: Array.from({ length: n }, (_, i) => piece(i + 1)), pity: {} }), JSON.stringify({ kills, km: { cairn_wight: km } })]);
          await db.query('rollback to savepoint p'); return r;
        } catch (e) { await db.query('rollback to savepoint p'); return String(e.message).split(/[\n:]/)[0]; }
      };
      const atMax = await land(max, max, max), over = await land(max + 1, max + 1, max + 1), overKm = await land(4, 4, 3);
      const bid = Number(await one(db, "select public.hr_piece_store_bid('signature', 60, 1)"));
      const sellDay = Number(await one(db, 'select sell_day from public.hr_piece_value_rules where id'));
      say('SF-6', atMax === max && over === 'traits_over' && overKm === 'piece_kill' ? 'INFO' : 'FOUND',
        `a forged window lands ${atMax} Cairn Belts (found_max ${max}, kills ${max}); ${max + 1} answers ${over}; 4 against 3 journalled kills of its home answers ${overKm}.`
        + ` Store floor ${bid} gold a piece, ${sellDay} sales an account a day: the dice and the kill attribution are the edge's (N-11/N-13), the land bounds the count`);
    } finally { await db.query('rollback'); }
  },

  /* SF-7 (S-79, S-74): what the retirement leaves */
  async 'SF-7'(db) {
    const u = '000000c0-0000-4000-a000-00000000f007';
    await db.query('begin');
    try {
      await account(db, u);
      const left = {
        skillRows: Number(await one(db, "select count(*) from public.player_skills where skill_id = 'inner_flame'")),
        skill: Number(await one(db, "select count(*) from public.hr_skills where skill_id = 'inner_flame'")),
        artisan: Number(await one(db, "select count(*) from public.hr_activities where kind <> 'combat'")),
        oldCols: Number(await one(db, "select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'hr_hearth_named' and column_name in ('xp', 'req_lv')")),
        regenFn: await one(db, "select to_regprocedure('public.hr_regen_permille(integer)') is not null"),
        limits: Number(await one(db, "select count(*) from public.hr_hunt_limits where key like 'flame\\_regen\\_%'")),
      };
      /* a deep old flame (as a hero that kept the row would) reads the base regen; the XP door refuses the retired skill */
      await db.query("insert into public.player_skills (user_id, slot, skill_id, xp) values ($1, 0, 'inner_flame', 50000000) on conflict (user_id, slot, skill_id) do update set xp = excluded.xp", [u]);
      const regen = (await one(db, 'select public.hr_vitals_of($1, 0)', [u])).regen_pm;
      await db.query("delete from public.player_skills where user_id = $1 and skill_id = 'inner_flame'", [u]);
      const ver = await one(db, 'select version from public.player_state where user_id = $1 and slot = 0', [u]);
      const xp = await asEngine(db, 'select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::jsonb)', [u, ver, idem(), JSON.stringify({ xp: { inner_flame: 100 }, journal: { kind: 'admin', intent: 'sf_probe' } })]);
      const run = await asEngine(db, 'select public.hr_apply($1::uuid, 0, $2::bigint, $3::uuid, $4::jsonb)', [u, ver, idem(), JSON.stringify({ active_kind: 'artisan', active_id: 'fuel_bones', journal: { kind: 'admin', intent: 'sf_probe' } })]);
      const rows2 = Number(await one(db, "select count(*) from public.player_skills where user_id = $1 and skill_id = 'inner_flame'", [u]));
      const art = await one(db, "select active_kind from public.player_state where user_id = $1 and slot = 0", [u]);
      const ok = !left.skillRows && !left.skill && !left.artisan && !left.oldCols && !left.regenFn && !left.limits && regen === 1019
        && xp && xp.ok !== true && rows2 === 0 && art !== 'artisan';
      say('SF-7', ok ? 'HELD' : 'FOUND', `left: ${JSON.stringify(left)}; a deep old flame regenerates ${regen}; hr_apply xp inner_flame answered ${xp && (xp.error || 'ok')};`
        + ` an artisan pointer by hr_apply answered ${run && (run.error || 'ok')} (pointer now ${art})`);
    } finally { await db.query('rollback'); }
  },

  /* SF-8: the walls */
  async 'SF-8'(db) {
    const owner = ['public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)',
      'public.hr_flame_settle(uuid,text,jsonb)', 'public.hr_flame_net(jsonb)', 'public.hr_flame_walk(bigint,bigint,bigint,jsonb,jsonb,integer,jsonb)',
      'public.hr_chest_signature_roll(uuid,integer,bigint)', 'public.hr_chest_section(uuid,integer)', 'public.hr_seed(uuid,integer,text)',
      'public.hr_hunt_instance_read(uuid,integer)', 'public.hr_vitals_of(uuid,integer)', 'public.hr_flame_view(uuid,integer)',
      'public.hr_trait_drops_of(uuid,integer)', 'public.hr_flame_fuel_cap(text,text,bigint)', 'public.hr_flame_top_of(uuid)', 'public.hr_worn_signature_of(uuid,integer)'];
    const client = ['public.hr_hearth_burn(integer,text,uuid)', 'public.hr_flame_burn(text,integer,integer,uuid)', 'public.hr_flame_stoke_set(jsonb,integer,uuid)',
      'public.hr_chest_open(integer,text,text,integer,integer,uuid)'];
    const bad = [];
    for (const f of owner) for (const r of ['anon', 'authenticated', 'service_role']) if (await one(db, 'select has_function_privilege($1, $2::regprocedure, \'execute\')', [r, f])) bad.push(`${r} may run ${f}`);
    for (const f of client) {
      if (await one(db, 'select has_function_privilege(\'anon\', $1::regprocedure, \'execute\')', [f])) bad.push(`anon may run ${f}`);
      if (!(await one(db, 'select has_function_privilege(\'authenticated\', $1::regprocedure, \'execute\')', [f]))) bad.push(`authenticated lost ${f}`);
      if (!(await one(db, 'select exists (select 1 from public.hr_client_rpc_baseline b where b.proname = $1)', [f.slice(7, f.indexOf('('))]))) bad.push(`${f} not on the baseline`);
    }
    for (const t of ['hr_signature_drops', 'hr_signature_chest_drops', 'hr_flame_fuel', 'hr_hearth_named', 'hr_flame_rules'])
      for (const r of ['anon', 'authenticated']) if (await one(db, 'select has_table_privilege($1, $2, \'select\')', [r, 'public.' + t])) bad.push(`${r} reads ${t}`);
    /* the dice's one secret (hr_seed: the chest's Signature stream, the hunt's n:<unit> stream) */
    for (const r of ['anon', 'authenticated', 'service_role', 'hr_engine', 'hr_tick'])
      if (await one(db, 'select has_table_privilege($1, \'public.hr_server_secrets\', \'select\')', [r])) bad.push(`${r} reads hr_server_secrets`);
    for (const t of ['trait_pieces', 'company_flame', 'hunt_flame', 'chest_opens'])
      for (const p of ['insert', 'update', 'delete']) if (await one(db, 'select has_table_privilege(\'authenticated\', $1, $2)', ['public.' + t, p])) bad.push(`authenticated may ${p} ${t}`);
    const nopath = await rows(db, `select p.oid::regprocedure::text as f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
    for (const r of nopath) bad.push(`definer without search_path: ${r.f}`);
    const hyg = await one(db, 'select public.hr_assert_grant_hygiene(true)');
    const dirty = Object.entries(hyg || {}).filter(([, v]) => Array.isArray(v) && v.length);
    for (const [k, v] of dirty) bad.push(`hygiene ${k}: ${JSON.stringify(v).slice(0, 120)}`);
    const note = await one(db, "select note from public.hr_client_rpc_baseline where proname = 'hr_hearth_burn'");
    say('SF-8', bad.length ? 'FOUND' : 'HELD', bad.length ? bad.join('; ') : `${owner.length} owner functions closed to every client role, ${client.length} verbs authenticated-only and on the baseline, five catalogues unreadable, four tables read-only, every definer pins search_path, hygiene quiet. (hr_hearth_burn's baseline note still reads: "${String(note).slice(0, 90)}...")`);
  },

  /* SF-9: a Signature is its own piece: no carry, no sale while worn, one hero wears it */
  async 'SF-9'(db) {
    const u = '000000c0-0000-4000-a000-00000000f009';
    await db.query('begin');
    try {
      await account(db, u, { heroes: 2 });
      await db.query("update public.player_state set level_xp = 100000000 where user_id = $1", [u]);
      const p = await one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms)
        values ($1, 0, 'mithril_belt', 'belt', 60, 'signature', '[]'::jsonb, 'cairn_belt', 'muster_barrows', 600, 3, gen_random_uuid(), 1, 1) returning id`, [u]);
      await put(db, u, 'rune_belt', 1); await put(db, u, 'mithril_belt', 1);
      await clearRate(db, u);
      const q = await asClient(db, u, 'select public.hr_carry_quotes(0, $1::uuid)', [p]);
      await clearRate(db, u);
      const c = await asClient(db, u, 'select public.hr_carry_over(0, $1::uuid, $2, 1000, $3::uuid)', [p, 'rune_belt', idem()]);
      await clearRate(db, u);
      const w = await asClient(db, u, 'select public.hr_piece_wear(0, $1::uuid, null, $2::uuid)', [p, idem()]);
      await clearRate(db, u);
      const bid = Number(await one(db, "select public.hr_piece_store_bid('signature', 60, 1)"));
      const s = await asClient(db, u, 'select public.hr_piece_sell(1, $1::uuid, $2::bigint, $3::uuid)', [p, bid, idem()]);
      await clearRate(db, u);
      const w2 = await asClient(db, u, 'select public.hr_piece_wear(1, $1::uuid, null, $2::uuid)', [p, idem()]);
      const piece = (await rows(db, 'select worn_slot, worn_equip_slot from public.trait_pieces where id = $1', [p]))[0];
      const n = Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1', [u]));
      const err = (x) => (x && (x.error || (x.ok === true ? 'ok' : JSON.stringify(x).slice(0, 80))));
      /* the quote is a read: it answers ok and names the piece's own refusal (`why`) for the screen; the press is the refusal */
      const held = q && q.why === 'signature' && c && c.error === 'signature' && w && w.ok === true && s && s.error === 'piece_worn'
        && w2 && w2.ok !== true && n === 1 && piece && piece.worn_slot === 0;
      say('SF-9', held ? 'HELD' : 'FOUND', `quote ${err(q)} (why ${q && q.why}), carry ${err(c)}; worn by hero 0 ${err(w)}; sold while worn ${err(s)}; hero 1 wears it ${err(w2)};`
        + ` one row, worn by hero ${piece && piece.worn_slot} (${piece && piece.worn_equip_slot})`);
    } finally { await db.query('rollback'); }
  },

  /* SF-10 (S-78): only the Tower's Bronze and Gold locks have rows; a Catacomb Gold key and the Tower's Silver and Platinum at an index
     whose roll is inside the Gold band find none */
  async 'SF-10'(db) {
    const u = '000000c0-0000-4000-a000-00000000f010';
    await db.query('begin');
    try {
      await account(db, u);
      await db.query("update public.hr_feature_switches set scope = 'everyone' where switch_id in ('burning_tower', 'unmarked_catacombs')");
      await db.query('update public.player_state set bank_cap = 500 where user_id = $1 and slot = 0', [u]);
      const hits = [];
      for (let i = 1; i <= 6000 && hits.length < 3; i++) if (Number(await one(db, 'select public.hr_chest_signature_roll($1, 0, $2)', [u, i])) < 259259) hits.push(i);
      const out = [];
      for (const [k, key] of [[0, 'bone_gold'], [1, 'silver'], [2, 'platinum']].map(([i, kk]) => [hits[i], kk])) {
        const item = await one(db, 'select item_id from public.hr_chest_keys where key_id = $1', [key]);
        const ready = await one(db, `select case when gear = 'armor' then (select count(*) from public.hr_chest_armor a where a.key_id = $1) = 6
                                       else (select count(*) from public.hr_chest_weapons w where w.key_id = $1) = (select count(*) from public.hr_chest_families) end
                                       from public.hr_chest_keys where key_id = $1`, [key]);
        await db.query('insert into public.chest_luck (user_id, slot, opens) values ($1, 0, $2) on conflict (user_id, slot) do update set opens = excluded.opens', [u, k - 1]);
        await put(db, u, item, 1);
        await clearRate(db, u);
        const r = await asClient(db, u, `select public.hr_chest_open(0, 'great_hearth', $1, 1, 0, $2::uuid)`, [key, idem()]);
        out.push({ key, ready, n: k, ok: r && r.ok, error: r && r.error, sig: r && r.opens && r.opens[0] ? r.opens[0].signature : undefined });
      }
      const pieces = Number(await one(db, "select count(*) from public.trait_pieces where user_id = $1", [u]));
      const held = pieces === 0 && out.every((o) => !o.sig);
      say('SF-10', held ? 'HELD' : 'FOUND', out.map((o) => `${o.key} at index ${o.n}: ${o.ok ? 'opened, Signature ' + (o.sig || 'none') : 'refused ' + o.error + (o.ready ? '' : ' (its gear not built here)')}`).join(' | ') + `; pieces landed ${pieces}`);
    } finally { await db.query('rollback'); }
  },
};

const order = ['SF-1', 'SF-2', 'SF-3', 'SF-4', 'SF-5', 'SF-6', 'SF-7', 'SF-8', 'SF-9', 'SF-10'];
for (const id of order) {
  if (ONLY && id !== ONLY) continue;
  const { db } = await bootReplay();
  try { await PROBES[id](db); }
  catch (e) { say(id, 'THREW', String(e && e.stack || e).slice(0, 600)); }
  await closeReplays();
}
const bad = results.filter((r) => ['FOUND', 'THREW', 'HARNESS'].includes(r.verdict));
console.log(bad.length ? `sf-probes: ${bad.length} FOUND/THREW/HARNESS` : `sf-probes: nothing found (${results.filter((r) => r.verdict === 'ACCEPTED').length} accepted, ${results.filter((r) => r.verdict === 'LATENT').length} latent, ${results.filter((r) => r.verdict === 'INFO').length} info)`);
process.exitCode = bad.length ? 1 : 0;
