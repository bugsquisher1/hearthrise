#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/chest-signatures-db.mjs — THE HEARTH CHEST FINDS ITS THREE SIGNATURES ON THE SERVER'S DICE, ONCE A KEY, JOURNALLED, DARK WITH
//   ITS SWITCH, AND NEVER #40 (1159-chest-signatures-catalogue.generated.sql, 1161-chest-signatures.sql; lane/cloud-chest-signatures,
//   systems, 2026-12-05; 20-v030-the-roads.md 1.3, the rule src/core/chest-signatures.js, 13-security-list.md S-73). On the replayed chain.
//
//   node tests/chest-signatures-db.mjs            the guard
//   node tests/chest-signatures-db.mjs --mutate   the proof: each planted SQL defect turns its arm red (--mutant=<part of a name>)
//
// THE MEASURE: the replayed chain (PGlite) with its own switches (1139 lights `signatures`), one probe hero a case in its own rolled-back
// transaction, the real verb (hr_chest_open) as that hero. The database's prng secret is random every replay, so each case reads the
// hero's own stream first and picks the key indexes it needs (chest_luck.opens is the index the next key takes).
//   CS-DATA     the server's rows are the data's (src/core/chest-signatures.js chestHomes: lock, Signature, slot, base, item Level, chance);
//               the client can neither read the catalogue nor call the roll; the open takes the same six arguments (no chance, no
//               Signature, no base from the client)
//   CS-RATE     the server's Signature roll over 20,000 keys: each Gold band and the Bronze band at the chance the catalogue gives (within
//               4.5 standard deviations), on its own stream (beside the outfit's and the weapon's: never the same number, independent)
//   CS-FOUND    lit, through the verb: a Gold key in the first band finds #19, in the second #37, past both nothing; a Bronze key in its band
//               #16: each a trait_pieces Signature of its row (base, slot, item Level), found at the chest (step 0, depth 1, its kill the
//               key's index, its instance the press key), ONE signature_piece ledger row naming it, named in the key's answer and on its
//               chest_opens row with its roll; a press of three keys finds each key's own; the section lists each lock's Signatures at
//               their chance; a reload (hr_state_of) lists the pieces with their Signature
//   CS-DARK     the switch off: a Gold key in a band finds nothing and records no roll, the section lists none; on again, the next finds
//   CS-FORGED   the same press key answers its receipt and lands nothing more; another press under it is intent_mismatch; a key not held
//               is no_key; a Signature's name as a key is bad_key; a Catacomb key of the Gold metal at a Gold index finds nothing
//   CS-NEVER    Platinum and Silver keys at indexes a Gold key would find on: nothing, no roll recorded, never #40
//
// mutant-anchors: supabase/migrations/1161-chest-signatures.sql supabase/migrations/1159-chest-signatures-catalogue.generated.sql
// ci-step: in-page-9 | Hearth Chest Signatures - the server's dice, once a key, journalled, dark, forged refused, never the Cloak (1142)
// ci-run: node tests/chest-signatures-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/chest-signatures-db.mjs --mutate
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { chestHomes } from '../src/core/chest-signatures.js';

const UID = '000000c0-0000-4000-a000-00000000c142';
const CHEST = 'great_hearth';
const N = 20000;   // keys in CS-RATE
const Z = 4.5;     // the measurement's tolerance, in standard deviations
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
async function inTx(db, fn) {
  await db.query('begin');
  try { return await fn(); } finally { await db.query('rollback'); }
}

/* the probe hero, its bag room and its week lifted (the cases open more keys than six), both families' switches on for it */
async function hero(db) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [UID]);
  await db.query("insert into public.profiles (id, display_name) values ($1, 'Probe Lantern') on conflict (id) do nothing", [UID]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'chest-signatures-db') on conflict (user_id) do nothing", [UID]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [UID]);
  const c = await one(db, 'select public.hr_create_character(0)');
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  if (!c || c.ok !== true) throw new Error('HARNESS: the probe hero was refused: ' + JSON.stringify(c).slice(0, 200));
  await db.query('update public.player_state set bank_cap = 500 where user_id = $1 and slot = 0', [UID]);
  await db.query('update public.hr_chest_key_families set opens_per_week = 1000, held_max = greatest(held_max, 1000)');
  await db.query("update public.hr_feature_switches set scope = 'accounts', accounts = array[$1::uuid] where switch_id in ('burning_tower', 'unmarked_catacombs')", [UID]);
}
const itemOf = (db, key) => one(db, 'select item_id from public.hr_chest_keys where key_id = $1', [key]);
/* a key of `key` opened as the hero with the next index `n` (count keys, all held), its rate counters cleared first */
async function open(db, key, n, count = 1, id = idem()) {
  const item = await itemOf(db, key);
  if (item) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [UID, item, count]);
  if (n !== null) await db.query('insert into public.chest_luck (user_id, slot, opens) values ($1, 0, $2) on conflict (user_id, slot) do update set opens = excluded.opens', [UID, n - 1]);
  return call(db, key, count, id);
}
async function call(db, key, count, id) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [UID]);
  await db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [UID]);
  /* a refused statement aborts the transaction: its own error is the one told (the caller rolls back to its savepoint) */
  const r = await one(db, 'select public.hr_chest_open(0, $1, $2, $3, 0, $4::uuid)', [CHEST, key, count, id]);
  await db.query(`select set_config('request.jwt.claim.sub', '', true)`);
  return r;
}
const rowsOf = async (db, key) => q(db, 'select signature_id, slot, base, item_level, chance_ppm from public.hr_signature_chest_drops where key_id = $1 order by signature_id collate "C"', [key]);
/* the hero's Signature stream from 1 to `to`: [{ n, r }] */
const streamOf = async (db, to) => (await q(db, 'select n::int as n, public.hr_chest_signature_roll($1::uuid, 0, n) as r from generate_series(1, $2::int) n', [UID, to]));
/* the Signature a key with roll r finds on a lock's rows (stacked in id order), or null */
function bandOf(rows, r) { let cum = 0; for (const x of rows) { cum += x.chance_ppm; if (r < cum) return x.signature_id; } return null; }
const piecesOf = (db) => q(db, `select id::text, signature, slot, base, item_level, rarity, hunt_id, step, depth, instance_id::text, kill_unit, found_slot, jsonb_array_length(traits) as traits,
                                        (worn_slot is not null or worn_equip_slot is not null or worn_at is not null) as worn
                                 from public.trait_pieces where user_id = $1 order by kill_unit`, [UID]);
const journalOf = (db) => q(db, `select meta from public.player_ledger where user_id = $1 and kind = 'trait' and intent = 'signature_piece' order by (meta->>'n')::bigint`, [UID]);
const openRow = (db, n) => one(db, 'select jsonb_build_object(\'signature\', signature, \'roll\', signature_roll) from public.chest_opens where user_id = $1 and slot = 0 and n = $2', [UID, n]);

/* ── CS-DATA ──────────────────────────────────────────────────────────────── */
async function dataArm(db) {
  const bad = [];
  const homes = chestHomes();
  const want = Object.entries(homes).flatMap(([lock, xs]) => xs.map((x) => [lock, x.id, x.slot, x.base, x.iL, x.ppm].join(':'))).sort();
  const got = (await q(db, 'select key_id, signature_id, slot, base, item_level, chance_ppm from public.hr_signature_chest_drops'))
    .map((x) => [x.key_id, x.signature_id, x.slot, x.base, x.item_level, x.chance_ppm].join(':')).sort();
  if (JSON.stringify(got) !== JSON.stringify(want)) bad.push('CS-DATA the server\'s rows ' + JSON.stringify(got) + ' are not the data\'s ' + JSON.stringify(want));
  if (want.length !== 3) bad.push('CS-DATA the data homes ' + want.length + ' Signatures at the Chest (want the three: #16, #19, #37)');
  for (const role of ['anon', 'authenticated']) {
    if (await one(db, "select has_table_privilege($1, 'public.hr_signature_chest_drops', 'select')", [role])) bad.push('CS-DATA ' + role + ' reads the chest catalogue');
    if (await one(db, "select has_function_privilege($1, 'public.hr_chest_signature_roll(uuid,integer,bigint)', 'execute')", [role])) bad.push('CS-DATA ' + role + ' may call the roll');
  }
  const args = await one(db, "select pg_get_function_identity_arguments('public.hr_chest_open(integer,text,text,integer,integer,uuid)'::regprocedure)");
  if (args !== 'p_slot integer, p_chest text, p_key text, p_count integer, p_stokes integer, p_idem uuid') bad.push('CS-DATA the open takes ' + args);
  return bad;
}

/* ── CS-RATE ──────────────────────────────────────────────────────────────── */
async function rateArm(db) {
  const bad = [];
  const gold = await rowsOf(db, 'gold'), bronze = await rowsOf(db, 'bronze');
  if (gold.length !== 2 || bronze.length !== 1) return ['CS-RATE HARNESS: the Gold lock has ' + gold.length + ' rows and the Bronze ' + bronze.length];
  const c1 = gold[0].chance_ppm, c2 = gold[1].chance_ppm, cb = bronze[0].chance_ppm;
  const r = (await q(db, `select count(*) filter (where s < $2)::int as b1, count(*) filter (where s >= $2 and s < $2 + $3)::int as b2,
                                 count(*) filter (where s < $4)::int as bb, count(*) filter (where s = o or s = w)::int as same,
                                 count(*) filter (where s < 500000 and o < 500000)::int as jo, count(*) filter (where s < 500000 and w < 500000)::int as jw
                            from (select public.hr_chest_signature_roll($1::uuid, 0, n) as s, public.hr_chest_outfit_roll($1::uuid, 0, n) as o,
                                         (public.hr_chest_roll($1::uuid, 0, n, 0, null, array['x'])->>'roll')::int as w
                                    from generate_series(1, $5::int) n) x`, [UID, c1, c2, cb, N]))[0];
  const within = (k, p) => Math.abs(k / N - p) <= Z * Math.sqrt((p * (1 - p)) / N);
  if (!within(r.b1, c1 / 1e6)) bad.push(`CS-RATE the Gold lock's first band: ${r.b1} of ${N} (want ${c1} ppm)`);
  if (!within(r.b2, c2 / 1e6)) bad.push(`CS-RATE the Gold lock's second band: ${r.b2} of ${N} (want ${c2} ppm)`);
  if (!within(r.bb, cb / 1e6)) bad.push(`CS-RATE the Bronze lock's band: ${r.bb} of ${N} (want ${cb} ppm)`);
  if (r.same > 5) bad.push(`CS-RATE the Signature roll is not its own stream: it equals the outfit's or the weapon's on ${r.same} of ${N} keys`);
  if (!within(r.jo, 0.25) || !within(r.jw, 0.25)) bad.push(`CS-RATE the Signature roll leans on another stream: both under half on ${r.jo} (outfit) and ${r.jw} (weapon) of ${N} keys (want a quarter)`);
  return bad;
}

/* ── CS-FOUND ─────────────────────────────────────────────────────────────── */
async function foundArm(db) {
  return inTx(db, async () => {
    const bad = [];
    await hero(db);
    const gold = await rowsOf(db, 'gold'), bronze = await rowsOf(db, 'bronze');
    const s = await streamOf(db, 3000);
    const used = new Set();
    const pick = (ok) => { const x = s.find((e) => !used.has(e.n) && ok(e.r)); if (x) used.add(x.n); return x; };
    const cases = [
      ['gold', pick((r) => bandOf(gold, r) === gold[0].signature_id), gold[0].signature_id],
      ['gold', pick((r) => bandOf(gold, r) === gold[1].signature_id), gold[1].signature_id],
      ['gold', pick((r) => bandOf(gold, r) === null && r < 900000), null],
      ['bronze', pick((r) => bandOf(bronze, r) === bronze[0].signature_id), bronze[0].signature_id],
      ['bronze', pick((r) => bandOf(bronze, r) === null && r < 600000), null],
    ];
    if (cases.some((c) => !c[1])) return ['CS-FOUND HARNESS: the stream gave no index for a case in 3000 keys'];
    for (const [key, at, want] of cases) {
      const id = idem();
      const v = await open(db, key, at.n, 1, id);
      const o = v && v.opens && v.opens[0];
      if (!v || v.ok !== true || !o) { bad.push(`CS-FOUND a ${key} key at index ${at.n} answered ${JSON.stringify(v).slice(0, 200)}`); continue; }
      if ((o.signature || null) !== want) { bad.push(`CS-FOUND a ${key} key at roll ${at.r} found ${o.signature} (want ${want})`); continue; }
      const row = await openRow(db, at.n);
      if (!row || row.signature !== want || row.roll !== at.r) bad.push(`CS-FOUND the ${key} key's chest_opens row reads ${JSON.stringify(row)} (want ${want}, roll ${at.r})`);
      const ps = (await piecesOf(db)).filter((p) => p.kill_unit === at.n);
      const js = (await journalOf(db)).filter((j) => Number(j.meta.n) === at.n);
      if (!want) {
        if (ps.length || js.length || o.piece) bad.push(`CS-FOUND a ${key} key past its bands landed ${ps.length} piece(s), ${js.length} journal row(s)`);
        continue;
      }
      const r = (key === 'gold' ? gold : bronze).find((x) => x.signature_id === want);
      const p = ps[0];
      if (ps.length !== 1 || !p || p.id !== o.piece || p.rarity !== 'signature' || p.signature !== want || p.base !== r.base || p.slot !== r.slot
          || p.item_level !== r.item_level || p.traits !== 0 || p.hunt_id !== CHEST || p.step !== 0 || p.depth !== 1 || p.instance_id !== id || p.found_slot !== 0 || p.worn !== false) {
        bad.push(`CS-FOUND the ${want} piece reads ${JSON.stringify(ps)} (want one of base ${r.base}, ${r.slot}, item Level ${r.item_level}, found at the chest, step 0, depth 1, its kill the key ${at.n}, unworn: the lever sweep's ACCEPTED trait_pieces row rests on it)`);
      }
      if (js.length !== 1 || js[0].meta.piece !== o.piece || js[0].meta.signature !== want || js[0].meta.key !== key || js[0].meta.roll !== at.r || js[0].meta.chest !== CHEST) {
        bad.push(`CS-FOUND the ${want} find is journalled ${js.length} time(s): ${JSON.stringify(js).slice(0, 200)}`);
      }
    }
    /* a press of three Gold keys: each key's own roll, each its own kill */
    const run = s.map((e) => e.n).find((n) => !used.has(n) && !used.has(n + 1) && !used.has(n + 2) && n + 2 <= s.length
      && [0, 1, 2].filter((k) => bandOf(gold, s[n - 1 + k].r)).length >= 2);
    if (!run) return [...bad, 'CS-FOUND HARNESS: no three keys in a row with two finds'];
    const before = (await piecesOf(db)).length;
    let v3;
    await db.query('savepoint press3');
    try { v3 = await open(db, 'gold', run, 3); } catch (e) {
      await db.query('rollback to savepoint press3');
      bad.push('CS-FOUND a press of three Gold keys threw: ' + String(e.message).slice(0, 160));
    }
    if (v3) {
      const want = [0, 1, 2].map((k) => bandOf(gold, s[run - 1 + k].r));
      const got = (v3.opens || []).map((o) => o.signature || null);
      const ps = (await piecesOf(db)).filter((p) => p.kill_unit >= run && p.kill_unit <= run + 2);
      if (v3.ok !== true || JSON.stringify(got) !== JSON.stringify(want) || ps.length !== want.filter(Boolean).length
          || (await piecesOf(db)).length - before !== want.filter(Boolean).length) {
        bad.push(`CS-FOUND a press of three Gold keys found ${JSON.stringify(got)} and landed ${ps.length} (want ${JSON.stringify(want)}): ${JSON.stringify(v3).slice(0, 160)}`);
      }
    }
    /* the section lists each lock's Signatures; a reload lists the pieces */
    const sec = v3 && v3.chest_section;
    for (const key of ['gold', 'bronze', 'silver', 'platinum']) {
      const k = sec && (sec.keys || []).find((x) => x.key === key);
      const rows = await rowsOf(db, key);
      const want = rows.map((x) => [x.signature_id, x.slot, x.base, x.chance_ppm]);
      const got = k && Array.isArray(k.signatures) ? k.signatures.map((x) => [x.signature, x.slot, x.base, x.ppm]) : null;
      if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`CS-FOUND the section lists the ${key} key's Signatures as ${JSON.stringify(got)} (want ${JSON.stringify(want)})`);
    }
    const env = await one(db, 'select public.hr_state_of($1::uuid, 0)', [UID]);
    const listed = ((env && env.pieces && env.pieces.pieces) || []).filter((p) => p.signature && p.ground === CHEST && p.depth === 1);
    if (listed.length !== (await piecesOf(db)).length || listed.length < 3) bad.push(`CS-FOUND a reload lists ${listed.length} chest Signature(s) of ${(await piecesOf(db)).length}`);
    return bad;
  });
}

/* ── CS-DARK ──────────────────────────────────────────────────────────────── */
async function darkArm(db) {
  return inTx(db, async () => {
    const bad = [];
    await hero(db);
    const gold = await rowsOf(db, 'gold');
    const hits = (await streamOf(db, 2000)).filter((e) => bandOf(gold, e.r));
    if (hits.length < 2) return ['CS-DARK HARNESS: the stream gave no two finds in 2000 keys'];
    await db.query("update public.hr_flags set enabled = false where key = 'signatures'");
    const v = await open(db, 'gold', hits[0].n);
    const row = await openRow(db, hits[0].n);
    if (!v || v.ok !== true || v.opens[0].signature !== null || v.opens[0].piece !== null || !row || row.roll !== null || row.signature !== null
        || (await piecesOf(db)).length) bad.push(`CS-DARK a Gold key with the switch off answered ${JSON.stringify(v && v.opens).slice(0, 160)} and recorded ${JSON.stringify(row)}`);
    const k = v && v.chest_section && (v.chest_section.keys || []).find((x) => x.key === 'gold');
    if (!k || JSON.stringify(k.signatures) !== '[]') bad.push(`CS-DARK the section lists ${JSON.stringify(k && k.signatures)} with the switch off`);
    await db.query("update public.hr_flags set enabled = true where key = 'signatures'");
    const v2 = await open(db, 'gold', hits[1].n);
    if (!v2 || v2.ok !== true || v2.opens[0].signature !== bandOf(gold, hits[1].r)) bad.push(`CS-DARK the switch on again, a Gold key found ${JSON.stringify(v2 && v2.opens).slice(0, 160)}`);
    return bad;
  });
}

/* ── CS-FORGED ────────────────────────────────────────────────────────────── */
async function forgedArm(db) {
  return inTx(db, async () => {
    const bad = [];
    await hero(db);
    const gold = await rowsOf(db, 'gold');
    const hits = (await streamOf(db, 2000)).filter((e) => bandOf(gold, e.r));
    if (hits.length < 2) return ['CS-FORGED HARNESS: the stream gave no two finds in 2000 keys'];
    const id = idem();
    const v = await open(db, 'gold', hits[0].n, 1, id);
    if (!v || v.ok !== true || !v.opens[0].signature) return ['CS-FORGED HARNESS: the first open found nothing: ' + JSON.stringify(v).slice(0, 160)];
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 2) on conflict (user_id, slot, item_id) do update set qty = 2', [UID, await itemOf(db, 'gold')]);
    const again = await call(db, 'gold', 1, id);
    if (!again || JSON.stringify(again.opens) !== JSON.stringify(v.opens)) bad.push('CS-FORGED the same press key answered ' + JSON.stringify(again).slice(0, 160));
    const other = await call(db, 'gold', 2, id);
    if (!other || other.error !== 'intent_mismatch') bad.push('CS-FORGED another press under the key answered ' + JSON.stringify(other).slice(0, 160));
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2', [UID, await itemOf(db, 'gold')]);
    const none = await call(db, 'gold', 1, idem());
    if (!none || none.error !== 'no_key') bad.push('CS-FORGED a Gold key not held answered ' + JSON.stringify(none).slice(0, 160));
    const named = await call(db, gold[0].signature_id, 1, idem());
    if (!named || named.error !== 'bad_key') bad.push('CS-FORGED a Signature\'s name as a key answered ' + JSON.stringify(named).slice(0, 160));
    if ((await piecesOf(db)).length !== 1 || (await journalOf(db)).length !== 1) bad.push(`CS-FORGED a replay or a refusal landed a piece: ${(await piecesOf(db)).length} pieces, ${(await journalOf(db)).length} journal rows`);
    /* a Catacomb key of the Gold metal is another lock */
    const cat = await one(db, "select key_id from public.hr_chest_keys where key_family = 'catacomb' and weapon_tier = (select weapon_tier from public.hr_chest_keys where key_id = 'gold') order by key_id limit 1");
    if (!cat) return [...bad, 'CS-FORGED HARNESS: no Catacomb key of the Gold metal'];
    const vc = await open(db, cat, hits[1].n);
    const row = await openRow(db, hits[1].n);
    if (!vc || vc.ok !== true || vc.opens[0].signature !== null || !row || row.roll !== null || (await piecesOf(db)).length !== 1) {
      bad.push(`CS-FORGED a Catacomb key (${cat}) at a Gold index answered ${JSON.stringify(vc).slice(0, 160)} and recorded ${JSON.stringify(row)}`);
    }
    return bad;
  });
}

/* ── CS-NEVER ─────────────────────────────────────────────────────────────── */
async function neverArm(db) {
  return inTx(db, async () => {
    const bad = [];
    await hero(db);
    const gold = await rowsOf(db, 'gold');
    const hits = (await streamOf(db, 2000)).filter((e) => bandOf(gold, e.r)).slice(0, 12);
    if (hits.length < 12) return ['CS-NEVER HARNESS: the stream gave no twelve finds in 2000 keys'];
    for (const [i, h] of hits.entries()) {
      const key = i % 2 ? 'silver' : 'platinum';
      const v = await open(db, key, h.n);
      const row = await openRow(db, h.n);
      if (!v || v.ok !== true || v.opens[0].signature !== null || !row || row.roll !== null) {
        bad.push(`CS-NEVER a ${key} key at a Gold index answered ${JSON.stringify(v && (v.opens || v)).slice(0, 160)} and recorded ${JSON.stringify(row)}`);
        break;
      }
    }
    if ((await piecesOf(db)).length || (await journalOf(db)).length) bad.push(`CS-NEVER a Platinum or Silver key found a Signature: ${JSON.stringify(await piecesOf(db)).slice(0, 200)}`);
    if (await one(db, "select count(*)::int from public.trait_pieces where signature = 'hearth_masons_cloak'")) bad.push('CS-NEVER #40 Hearth Mason\'s Cloak dropped');
    return bad;
  });
}

const ARMS = { data: dataArm, rate: rateArm, found: foundArm, dark: darkArm, forged: forgedArm, never: neverArm };
const OPEN = 'public.hr_chest_open(integer,text,text,integer,integer,uuid)';
const MUTANTS = [
  { name: 'the Signature rides the outfit stream', arm: 'rate', want: /^CS-RATE the Signature roll is not its own stream/, fn: 'public.hr_chest_signature_roll(uuid,integer,bigint)',
    find: "':signature'", replace: "':outfit'" },
  { name: 'a lock\'s rows cover twice their chance', arm: 'found', want: /^CS-FOUND/, fn: OPEN,
    find: 'v_scum := v_scum + v_srow.chance_ppm;', replace: 'v_scum := v_scum + 2 * v_srow.chance_ppm;' },
  { name: 'the open does not read the switch', arm: 'dark', want: /^CS-DARK a Gold key with the switch off/, fn: OPEN,
    find: "v_sig_on := public.hr_flag_on('signatures') and exists", replace: 'v_sig_on := exists' },
  { name: 'the section lists the Signatures while dark', arm: 'dark', want: /^CS-DARK the section lists/, fn: 'public.hr_chest_section(uuid,integer)',
    find: "'signatures', case when v_sig then", replace: "'signatures', case when true then" },
  { name: 'a lock with no row rolls', arm: 'never', want: /^CS-NEVER/, fn: OPEN,
    find: 'exists (select 1 from public.hr_signature_chest_drops d where d.key_id = v_k.key_id);', replace: 'exists (select 1 from public.hr_signature_chest_drops d);' },
  { name: 'every lock rolls the Gold lock\'s rows', arm: 'forged', want: /^CS-FORGED a Catacomb key/, fn: OPEN,
    find: 'where d.key_id = v_k.key_id order by d.signature_id collate "C" loop', replace: 'where d.key_id = \'gold\' order by d.signature_id collate "C" loop',
    also: ['exists (select 1 from public.hr_signature_chest_drops d where d.key_id = v_k.key_id);', 'exists (select 1 from public.hr_signature_chest_drops d);'] },
  { name: 'the catalogue gives #40 on the Platinum lock', arm: 'never', want: /^CS-NEVER/,
    sql: "insert into public.hr_signature_chest_drops (signature_id, n, key_id, slot, base, item_level, chance_ppm) values ('hearth_masons_cloak', 40, 'platinum', 'cape', 'ember_cape', 140, 999999)",
    undo: "delete from public.hr_signature_chest_drops where signature_id = 'hearth_masons_cloak'" },
  { name: 'the server\'s row drifts from the data', arm: 'data', want: /^CS-DATA the server's rows/,
    sql: "update public.hr_signature_chest_drops set chance_ppm = chance_ppm * 2 where key_id = 'bronze'",
    undo: "update public.hr_signature_chest_drops set chance_ppm = chance_ppm / 2 where key_id = 'bronze'" },
  { name: 'a find is journalled under another intent', arm: 'found', want: /^CS-FOUND the \w+ find is journalled 0/, fn: OPEN,
    find: "'trait', 'signature_piece', v_srow.base", replace: "'trait', 'chest_piece', v_srow.base" },
  { name: 'every key of a press is one kill', arm: 'found', want: /^CS-FOUND a press of three Gold keys/, fn: OPEN,
    find: 'null, v_n::int, v_at_ms)', replace: 'null, 0, v_at_ms)' },
  { name: 'the find is not on its key\'s row', arm: 'found', want: /^CS-FOUND the \w+ key's chest_opens row/, fn: OPEN,
    find: 'v_sig, v_sroll);', replace: 'null, v_sroll);' },
  { name: 'the piece is found on a ground', arm: 'found', want: /^CS-FOUND the \w+ piece reads/, fn: OPEN,
    find: 'v_srow.signature_id, p_chest, 0, 1, p_idem,', replace: "v_srow.signature_id, 'muster_barrows', 0, 1, p_idem," },
  { name: 'the piece\'s base is not its row\'s', arm: 'found', want: /^CS-FOUND the \w+ piece reads/, fn: OPEN,
    find: 'values (v_uid, p_slot, v_srow.base, v_srow.slot,', replace: "values (v_uid, p_slot, 'adept_body', v_srow.slot," },
  /* the lever sweep ACCEPTS hr_chest_open's trait_pieces write because the piece lands unworn: a worn one would move a settle mid-hunt */
  { name: 'the piece lands worn', arm: 'found', want: /^CS-FOUND the \w+ piece reads/, fn: OPEN,
    find: 'returning id into v_spiece;', replace: 'returning id into v_spiece; update public.trait_pieces set worn_slot = p_slot, worn_equip_slot = v_srow.slot, worn_at = now() where id = v_spiece;' },
];

async function runArm(db, name) {
  try { return await ARMS[name](db); } catch (e) { return [/HARNESS/.test(String(e.message)) ? String(e.message) : 'THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}
async function plantFn(db, fn, edits) {
  const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).split('\r').join('');
  let next = def;
  for (const [find, replace] of edits) {
    if (next.split(find).length !== 2) throw new Error(`HARNESS: ${fn} has no single ${JSON.stringify(find.slice(0, 70))}`);
    next = next.replace(find, () => replace);
  }
  await db.exec(next);
  return def;
}

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('chest-signatures-db: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  try {
    if (process.argv.includes('--mutate') || process.argv.includes('--selftest')) {
      const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
      const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
      let escaped = 0;
      for (const m of list) {
        let got = [];
        let def = null;
        try {
          if (m.fn) def = await plantFn(db, m.fn, [[m.find, m.replace], ...(m.also ? [m.also] : [])]);
          if (m.sql) await db.exec(m.sql);
        } catch (e) { console.error(String(e.message)); process.exitCode = 2; return; }
        try { got = await runArm(db, m.arm); } finally {
          if (def) await db.exec(def);
          if (m.undo) await db.exec(m.undo);
        }
        if (got.some((p) => /HARNESS/.test(p))) { console.error(`HARNESS ${m.name}: ${got.find((p) => /HARNESS/.test(p))}`); process.exitCode = 2; return; }
        const hit = got.some((x) => m.want.test(x));
        if (!hit) escaped++;
        console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got.find((x) => m.want.test(x)) || got[0] || 'every check held').slice(0, 160)}`);
      }
      console.log(escaped ? `chest-signatures-db --mutate: ${escaped} ESCAPED` : `chest-signatures-db --mutate: ${list.length}/${list.length} caught`);
      process.exitCode = escaped ? 1 : 0;
      return;
    }
    const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
    const bad = [];
    for (const name of Object.keys(ARMS)) {
      if (only && name !== only) continue;
      const got = await runArm(db, name);
      console.log((got.length ? '✗ ' : '✓ ') + name);
      bad.push(...got);
    }
    for (const p of bad) console.log('FAIL  ' + p);
    if (bad.some((p) => /HARNESS/.test(p))) { process.exitCode = 2; return; }
    console.log(bad.length ? `chest-signatures-db: ${bad.length} FAILED`
      : 'chest-signatures-db: green (the data\'s three on the server\'s dice at their chance, found once a key and journalled, dark with the switch, replay and forgery land nothing, never #40)');
    process.exitCode = bad.length ? 1 : 0;
  } finally { await closeReplays(); }
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
