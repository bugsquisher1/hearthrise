#!/usr/bin/env node
// .claude/coordination/security-review-2026-12-05-carry-over-probes/co-probes.mjs
// SECURITY REVIEW 2026-12-05, CARRY-OVER (1143-carry-over-catalogue.generated.sql, 1144-carry-over.sql; S-73): the reviewer's exploit
// probes on the replayed chain (PGlite, tests/schema-replay.mjs), every press as the CLIENT ROLE (`authenticated`, the JWT subject).
//
//   node .claude/coordination/security-review-2026-12-05-carry-over-probes/co-probes.mjs            every probe
//   node .claude/coordination/security-review-2026-12-05-carry-over-probes/co-probes.mjs --only=PR-3  one probe
//
// Each probe prints HELD (the defence stood), FOUND (the exploit or defect reproduced) or LATENT (closed on today's catalogue, open on a
// catalogue/dial change it names). Exit 1 if any probe FOUND something; LATENT is reported, not failed.
//   PR-1  a piece worn by ANOTHER hero of the account, carried by hero 0                       want piece_worn, nothing moved
//   PR-2  carry by hero 0, then hero 1 wears the carried piece and takes it off                   want no plain copy of either base
//   PR-3  a Very Rare whose two Traits call the two Catacomb wings home (one shared part list)    want the parts counted once
//   PR-4  forged fee, base and piece                                                              want each refused, nothing moved
//   PR-5  a key reused: another base, another verb, another hero                                  want intent_mismatch, nothing moved
//   PR-6  the day fuse is the ACCOUNT's (two heroes)                                              want carry_day_cap on the third
//   PR-7  carry then sell to the store: never more gold than selling the piece as found          today's dials; LATENT on a dial
//   PR-8  the take map when the base is also a part (catalogue overlap)                          LATENT: the base overwrites the parts
//   PR-9  the plan goes stale before the take (a Storage unit leaves after the plan)              want a clean refusal, nothing moved
//   PR-10 lighting: the chain end's switches                                                      trait_pieces lit => carry-over live
//   PR-11 a carried piece against its find ground (hr_piece_bases)                                informational
import { bootReplay, closeReplays } from '../../../tests/schema-replay.mjs';

const ONLY = (process.argv.find((x) => x.startsWith('--only=')) || '').slice(7);
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });
const STEEL = 'steel_platebody', MITHRIL = 'mithril_platebody', RUNE = 'rune_platebody', WOLFRAM = 'wolfram_platebody', SWORD = 'mithril_sword';
const MUSTER = 'muster_barrows';
const idem = () => crypto.randomUUID();
const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };

async function asClient(db, uid, sql, params) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; }
  finally {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claims', '', false)");
  }
}
const quotes = (db, uid, slot, piece) => asClient(db, uid, 'select public.hr_carry_quotes($1, $2::uuid)', [slot, piece]);
const carry = (db, uid, slot, piece, base, fee, key = idem()) => asClient(db, uid, 'select public.hr_carry_over($1, $2::uuid, $3, $4::bigint, $5::uuid)', [slot, piece, base, fee, key]);
const wear = (db, uid, slot, piece, eq = null, key = idem()) => asClient(db, uid, 'select public.hr_piece_wear($1, $2::uuid, $3, $4::uuid)', [slot, piece, eq, key]);
const sell = (db, uid, slot, piece, gold, key = idem()) => asClient(db, uid, 'select public.hr_piece_sell($1, $2::uuid, $3::bigint, $4::uuid)', [slot, piece, gold, key]);

let KILL = 1000;
async function plant(db, uid, o) {
  return one(db, `insert into public.trait_pieces (user_id, found_slot, base, slot, item_level, rarity, traits, signature, hunt_id, step, depth, instance_id, kill_unit, at_ms, escrow)
                  values ($1, 0, $2, $3, $4, $5, $6::jsonb, $7, $8, 600, 3, gen_random_uuid(), $9, $10, $11) returning id`,
    [uid, o.base || STEEL, o.slot || 'body', o.il ?? 40, o.rarity || 'rare', JSON.stringify(o.traits || [{ id: 'first_rank', rank: 2 }]), o.signature || null, o.hunt || MUSTER,
      KILL++, Date.now() + KILL, o.escrow || null]);
}
const pieceOf = async (db, id) => (await db.query('select * from public.trait_pieces where id = $1', [id])).rows[0] || null;
const bagOf = async (db, uid, item, slot = 0) => Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = $3 and item_id = $2), 0)', [uid, item, slot]));
const storeOf = async (db, uid, item) => Number(await one(db, 'select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)', [uid, item]));
const purseOf = async (db, uid) => Number(await one(db, 'select public.hr_purse_of($1)', [uid]));
const put = (db, uid, item, qty, slot = 0) => (qty > 0
  ? db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $4, $2, $3) on conflict (user_id, slot, item_id) do update set qty = excluded.qty', [uid, item, qty, slot])
  : db.query('delete from public.player_inventory where user_id = $1 and slot = $3 and item_id = $2', [uid, item, slot]));
const stash = (db, uid, item, qty) => (qty > 0
  ? db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, $3) on conflict (user_id, item_id) do update set qty = excluded.qty', [uid, item, qty])
  : db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [uid, item]));
/* every unit of `item` the account holds anywhere: bags, Storage, equipment (a worn piece's base counted as the piece) and piece bases */
async function book(db, uid, item) {
  return {
    bag: Number(await one(db, 'select coalesce(sum(qty), 0) from public.player_inventory where user_id = $1 and item_id = $2', [uid, item])),
    store: await storeOf(db, uid, item),
    equipped: Number(await one(db, 'select count(*) from public.player_equipment where user_id = $1 and item_id = $2', [uid, item])),
    pieces: Number(await one(db, 'select count(*) from public.trait_pieces where user_id = $1 and base = $2', [uid, item])),
  };
}
async function snapshot(db, uid) {
  return JSON.stringify({
    purse: await purseOf(db, uid),
    bag: (await db.query('select slot, item_id, qty from public.player_inventory where user_id = $1 order by 1, 2', [uid])).rows,
    store: (await db.query('select item_id, qty from public.account_bank where user_id = $1 order by 1', [uid])).rows,
    equip: (await db.query('select slot, equip_slot, item_id from public.player_equipment where user_id = $1 order by 1, 2', [uid])).rows,
    pieces: (await db.query('select id, base, item_level, traits, worn_slot, worn_equip_slot from public.trait_pieces where user_id = $1 order by id', [uid])).rows,
    heroes: (await db.query('select slot, version, work_day, work_ms from public.player_state where user_id = $1 order by slot', [uid])).rows,
    ledger: Number(await one(db, 'select count(*) from public.player_ledger where user_id = $1', [uid])),
  });
}

/* the carry-over-db fixture: two accounts, a Level 60 hero 0 in the steel set; `second` adds account a's hero 1 at Level 60 */
async function heroes(db, { second = false, gold = 10000000 } = {}) {
  const H = (await import('../../../tests/hunt-sessions-settle.mjs')).HARNESS;
  const M = await H.loadEdge(H.ROOT);
  const [a, b] = H.UIDS;
  await db.query('begin');
  for (const uid of [a, b]) {
    await H.character(db, M, uid, { level: 60, gold });
    for (const [k, item] of Object.entries(GEAR)) {
      await db.query('insert into public.player_equipment (user_id, slot, equip_slot, item_id) values ($1, 0, $2, $3) on conflict (user_id, slot, equip_slot) do update set item_id = excluded.item_id', [uid, k, item]);
    }
  }
  if (second) {
    const c = await asClient(db, a, 'select public.hr_create_character(1)');
    if (!c || (c.ok !== true && c.created !== true)) throw new Error('HARNESS: a second hero refused ' + JSON.stringify(c).slice(0, 160));
    await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [a]);
    await db.query('update public.player_state p set level_xp = q.level_xp from public.player_state q where p.user_id = $1 and p.slot = 1 and q.user_id = $1 and q.slot = 0', [a]);
    await db.query('delete from public.player_inventory where user_id = $1 and slot = 1', [a]);
    await db.query('delete from public.player_equipment where user_id = $1 and slot = 1', [a]);
  }
  await db.query('commit');
  return { a, b };
}
const feeOf = async (db, uid, slot, piece, base) => {
  const q = await quotes(db, uid, slot, piece);
  const t = q && q.ok ? q.targets.find((x) => x.base === base) : null;
  return t ? t.quote : { ok: false, read: q };
};

const results = [];
const say = (id, verdict, line) => { results.push({ id, verdict, line }); console.log(`${id.padEnd(6)} ${verdict.padEnd(7)} ${line}`); };

const PROBES = {
  /* PR-1: hero 1 wears the piece; hero 0 presses its carry */
  async 'PR-1'(db) {
    const { a } = await heroes(db, { second: true });
    const p = await plant(db, a, {});
    await put(db, a, MITHRIL, 1); await put(db, a, 'coffin_nail', 9);
    const fee = (await feeOf(db, a, 0, p, MITHRIL)).fee;
    const w = await wear(db, a, 1, p);
    if (!w || w.ok !== true) return say('PR-1', 'HARNESS', 'hero 1 could not wear the piece: ' + JSON.stringify(w).slice(0, 160));
    const before = await snapshot(db, a);
    const r = await carry(db, a, 0, p, MITHRIL, fee);
    const moved = (await snapshot(db, a)) !== before;
    say('PR-1', r && r.error === 'piece_worn' && !moved ? 'HELD' : 'FOUND', `hero 0 carrying hero 1's worn piece answered ${r && (r.error || r.ok)}${moved ? ', AND MOVED SOMETHING' : ', nothing moved'}`);
  },

  /* PR-2: the carry lands, hero 1 then wears the carried piece and takes it off (the only unequip doors are hr_apply's equip ops) */
  async 'PR-2'(db) {
    const { a } = await heroes(db, { second: true });
    const p = await plant(db, a, {});
    await put(db, a, MITHRIL, 1); await put(db, a, 'coffin_nail', 9);
    const b0 = { steel: await book(db, a, STEEL), mithril: await book(db, a, MITHRIL) };
    const q = await feeOf(db, a, 0, p, MITHRIL);
    const r = await carry(db, a, 0, p, MITHRIL, q.fee);
    if (!r || r.ok !== true) return say('PR-2', 'HARNESS', 'the carry refused ' + JSON.stringify(r).slice(0, 160));
    const w = await wear(db, a, 1, p);
    const eq1 = await one(db, "select item_id from public.player_equipment where user_id = $1 and slot = 1 and equip_slot = 'body'", [a]);
    /* off again through hr_apply's equip op, as the edge's equip verb sends it (owner context, the hero's own claim) */
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [a]);
    const ver = Number(await one(db, 'select version from public.player_state where user_id = $1 and slot = 1', [a]));
    const off = await one(db, `select public.hr_apply($1::uuid, 1, $2::bigint, $3::uuid, '{"equip": {"body": null}, "journal": {"kind": "equip", "intent": "probe_off"}}'::jsonb)`, [a, ver, idem()]);
    await db.query("select set_config('request.jwt.claim.sub', '', false)");
    const b1 = { steel: await book(db, a, STEEL), mithril: await book(db, a, MITHRIL) };
    const pc = await pieceOf(db, p);
    /* before: STEEL 1 (the piece) + hero 0's worn plate; MITHRIL 1 plain. After: STEEL only hero 0's plate; MITHRIL 1 (the piece), no plain */
    const ok = w && w.ok === true && eq1 === MITHRIL && off && off.ok === true && pc.worn_slot === null && pc.base === MITHRIL
      && b1.mithril.bag === 0 && b1.mithril.store === 0 && b1.mithril.equipped === 0 && b1.mithril.pieces === 1
      && b1.steel.pieces === 0 && b1.steel.bag === b0.steel.bag && b1.steel.equipped === b0.steel.equipped;
    say('PR-2', ok ? 'HELD' : 'FOUND', `wear ${w && (w.ok || w.error)}, slot held ${eq1}, off ${off && (off.ok || off.error)}; MITHRIL ${JSON.stringify(b0.mithril)} -> ${JSON.stringify(b1.mithril)}, STEEL ${JSON.stringify(b0.steel)} -> ${JSON.stringify(b1.steel)}`);
  },

  /* PR-3: a Very Rare helmet, Full Wick I (the Bone Wing) + Keeper's Carry I (the Flooded Wing): one shared part list, 3 + 3 */
  async 'PR-3'(db) {
    const { a } = await heroes(db);
    const helm = await one(db, `select min(s.item_id) from public.hr_item_slots s join public.hr_item_levels l on l.item_id = s.item_id
      where s.equip_slot = 'helmet' and l.item_level >= 80 and not exists (select 1 from public.hr_piece_fixed f where f.item_id = s.item_id)
        and not exists (select 1 from public.hr_piece_signatures g where g.signature_id = s.item_id)`);
    const traits = [{ id: 'full_wick', rank: 1 }, { id: 'keepers_carry', rank: 1 }];
    const parts = (await db.query("select item_id from public.hr_carry_parts where hunt_id = 'catacomb_bone_wing' order by 1")).rows.map((x) => x.item_id);
    const lines = [];
    let bad = false;
    for (const [name, setup, want] of [
      ['six of one stack', async () => { await put(db, a, 'lime_mortar', 6); }, { ok: true, take: { lime_mortar: 6 } }],
      ['five of one stack', async () => { await put(db, a, 'lime_mortar', 5); }, { error: 'short_parts' }],
      ['three in the bag, three in Storage', async () => { await put(db, a, 'lime_mortar', 3); await stash(db, a, 'owing_tag', 3); }, { ok: true, take: { lime_mortar: 3, owing_tag: 3 } }],
    ]) {
      for (const it of parts) { await put(db, a, it, 0); await stash(db, a, it, 0); }
      await setup();
      await db.query('update public.player_state set work_ms = 0 where user_id = $1', [a]);
      const p = await plant(db, a, { slot: 'helmet', base: 'steel_helm', il: 60, rarity: 'very_rare', traits });
      await put(db, a, helm, 1);
      const q = await feeOf(db, a, 0, p, helm);
      const before = await snapshot(db, a);
      const r = await carry(db, a, 0, p, helm, q.fee);
      const led = (await db.query(`select meta from public.player_ledger where user_id = $1 and intent = $2`, [a, 'carry_over:' + p + ':' + helm])).rows[0];
      const left = Object.fromEntries(await Promise.all(parts.map(async (it) => [it, await bagOf(db, a, it) + await storeOf(db, a, it)])));
      if (want.ok) {
        const took = led && led.meta && led.meta.parts;
        const canon = (o) => JSON.stringify(Object.fromEntries(Object.entries(o || {}).sort(([x], [y]) => (x < y ? -1 : 1))));
        const good = r && r.ok === true && canon(took) === canon(want.take) && Object.values(left).every((n) => n === 0);
        if (!good) bad = true;
        lines.push(`${name}: ${r && (r.ok || r.error)} took ${JSON.stringify(took)} left ${JSON.stringify(left)}`);
      } else {
        const good = r && r.error === want.error && (await snapshot(db, a)) === before;
        if (!good) bad = true;
        lines.push(`${name}: ${r && (r.ok || r.error)} short ${JSON.stringify(r && r.quote && r.quote.short)}`);
      }
    }
    say('PR-3', bad ? 'FOUND' : 'HELD', lines.join(' | '));
  },

  /* PR-4: forged fee, base and piece, as the client */
  async 'PR-4'(db) {
    const { a, b } = await heroes(db);
    const p = await plant(db, a, {});
    const theirs = await plant(db, b, {});
    const sold = await plant(db, a, {});
    await put(db, a, MITHRIL, 2); await put(db, a, SWORD, 1); await put(db, a, 'coffin_nail', 20);
    const fee = (await feeOf(db, a, 0, p, MITHRIL)).fee;
    const bid = await one(db, "select public.hr_piece_store_bid('rare', 40, 2)");
    const s = await sell(db, a, 0, sold, Number(bid));
    if (!s || s.ok !== true) return say('PR-4', 'HARNESS', 'the control sale refused ' + JSON.stringify(s).slice(0, 160));
    const sig = await one(db, "select signature_id from public.hr_piece_signatures where slot = 'body' limit 1");
    const cases = [
      ['fee + 1', () => carry(db, a, 0, p, MITHRIL, fee + 1), 'quote_changed'], ['fee - 1', () => carry(db, a, 0, p, MITHRIL, fee - 1), 'quote_changed'],
      ['fee 0', () => carry(db, a, 0, p, MITHRIL, 0), 'quote_changed'], ['fee -1', () => carry(db, a, 0, p, MITHRIL, -1), 'bad_quote'],
      ['fee 1e12 + 1', () => carry(db, a, 0, p, MITHRIL, 1000000000001), 'bad_quote'],
      ['base of another slot', () => carry(db, a, 0, p, SWORD, fee), 'wrong_slot'], ['base unknown', () => carry(db, a, 0, p, 'no_such_item_x', fee), 'unknown_item'],
      ['base with SQL in it', () => carry(db, a, 0, p, "x' or '1'='1", fee), 'bad_base'], ['base empty', () => carry(db, a, 0, p, '', fee), 'bad_base'],
      ...(sig ? [['base a Signature id', () => carry(db, a, 0, p, sig, fee), null]] : []),
      ['another account\'s piece', () => carry(db, a, 0, theirs, MITHRIL, fee), 'unknown_piece'],
      ['a random piece id', () => carry(db, a, 0, crypto.randomUUID(), MITHRIL, fee), 'unknown_piece'],
      ['a sold piece', () => carry(db, a, 0, sold, MITHRIL, fee), 'unknown_piece'],
      ['slot 7', () => carry(db, a, 7, p, MITHRIL, fee), 'bad_slot'], ['slot of no hero', () => carry(db, a, 3, p, MITHRIL, fee), 'no_character'],
    ];
    const lines = []; let bad = false;
    for (const [name, press, want] of cases) {
      const before = await snapshot(db, a), theirsBefore = await snapshot(db, b);
      let r; try { r = await press(); } catch (e) { r = { threw: String(e.message).slice(0, 80) }; }
      const moved = (await snapshot(db, a)) !== before || (await snapshot(db, b)) !== theirsBefore;
      const good = !moved && r && r.ok !== true && (want === null || r.error === want);
      if (!good) bad = true;
      lines.push(`${name}: ${r && (r.error || r.threw || r.ok)}${moved ? ' MOVED' : ''}`);
    }
    say('PR-4', bad ? 'FOUND' : 'HELD', lines.join('; '));
  },

  /* PR-5: one key reused for another base, another verb, another hero */
  async 'PR-5'(db) {
    const { a } = await heroes(db, { second: true });
    await put(db, a, MITHRIL, 3); await put(db, a, RUNE, 2); await put(db, a, 'coffin_nail', 30);
    await put(db, a, MITHRIL, 2, 1); await put(db, a, 'coffin_nail', 30, 1);
    const p = await plant(db, a, {});
    const k = idem();
    const q = await feeOf(db, a, 0, p, MITHRIL);
    const r1 = await carry(db, a, 0, p, MITHRIL, q.fee, k);
    if (!r1 || r1.ok !== true) return say('PR-5', 'HARNESS', 'the first carry refused ' + JSON.stringify(r1).slice(0, 160));
    await db.query('update public.player_state set work_ms = 0 where user_id = $1', [a]);
    const lines = []; let bad = false;
    const qr = await feeOf(db, a, 0, p, RUNE);
    const p2 = await plant(db, a, {});
    const bid = Number(await one(db, "select public.hr_piece_store_bid('rare', 40, 2)"));
    const ks = idem();
    const s = await sell(db, a, 0, p2, bid, ks);
    const p3 = await plant(db, a, {});
    const q3 = await feeOf(db, a, 1, p3, MITHRIL);
    for (const [name, press] of [
      ['same key, another base', () => carry(db, a, 0, p, RUNE, qr.fee, k)],
      ['a sale\'s key on a carry', () => carry(db, a, 0, p3, MITHRIL, q3.fee, ks)],
      ['hero 0\'s key from hero 1, same piece and base', () => carry(db, a, 1, p, MITHRIL, q.fee, k)],
    ]) {
      const before = await snapshot(db, a);
      const r = await press();
      const moved = (await snapshot(db, a)) !== before;
      const good = r && r.error === 'intent_mismatch' && !moved;
      if (!good) bad = true;
      lines.push(`${name}: ${r && (r.error || r.ok)}${r && r.replayed ? ' (replayed)' : ''}${moved ? ' MOVED' : ''}`);
    }
    if (!s || s.ok !== true) lines.push('(control sale refused ' + JSON.stringify(s).slice(0, 80) + ')');
    say('PR-5', bad ? 'FOUND' : 'HELD', lines.join('; '));
  },

  /* PR-6: day_max 2; hero 0 carries twice, hero 1 presses the third */
  async 'PR-6'(db) {
    const { a } = await heroes(db, { second: true });
    await db.query('update public.hr_carry_terms set day_max = 2 where id');
    await put(db, a, MITHRIL, 3); await put(db, a, 'coffin_nail', 30); await put(db, a, MITHRIL, 1, 1); await put(db, a, 'coffin_nail', 10, 1);
    const out = [];
    for (const slot of [0, 0, 1]) {
      await db.query('update public.player_state set work_ms = 0 where user_id = $1', [a]);
      const p = await plant(db, a, {});
      const q = await feeOf(db, a, slot, p, MITHRIL);
      const r = await carry(db, a, slot, p, MITHRIL, q.fee);
      out.push(r && (r.ok === true ? 'ok' : r.error + (r.done !== undefined ? `(${r.done}/${r.max})` : '')));
    }
    await db.query('update public.hr_carry_terms set day_max = 60 where id');
    say('PR-6', out.join(',') === 'ok,ok,carry_day_cap(2/2)' ? 'HELD' : 'FOUND', `hero 0, hero 0, hero 1: ${out.join(', ')}`);
  },


  /* PR-8: a part that is also a fitting base (a catalogue overlap; none today): the take map's `||` keeps one of the two lines */
  async 'PR-8'(db) {
    const overlap = Number(await one(db, 'select count(*) from public.hr_carry_parts p join public.hr_item_slots s on s.item_id = p.item_id'));
    const { a } = await heroes(db);
    await db.query('begin');
    await db.query("insert into public.hr_item_slots (item_id, equip_slot) values ('coffin_nail', 'body') on conflict do nothing");
    await db.query("insert into public.hr_item_levels (item_id, item_level) values ('coffin_nail', 80) on conflict (item_id) do update set item_level = excluded.item_level");
    const p = await plant(db, a, { traits: [{ id: 'first_rank', rank: 2 }] });
    await put(db, a, 'coffin_nail', 5);
    const q = await feeOf(db, a, 0, p, 'coffin_nail');
    const r = q.ok ? await carry(db, a, 0, p, 'coffin_nail', q.fee) : q;
    const left = await bagOf(db, a, 'coffin_nail');
    await db.query('rollback');
    /* first_rank II takes 2 + 2 = 4 Muster parts, and the base is one more: 5 nails should all go */
    say('PR-8', overlap === 0 && r && r.ok === true && left > 0 ? 'LATENT' : overlap > 0 ? 'FOUND' : 'HELD',
      `today ${overlap} part(s) are equippable; with coffin_nail made a body base (rolled back): carry ${r && (r.ok || r.error)}, ${left} of 5 nails left (want 0: ${5 - left} taken for 4 parts + 1 base)`);
  },

  /* PR-9: the plan sees one base in Storage; it leaves before the take (a writer that skipped the depot key). The take must refuse whole. */
  async 'PR-9'(db) {
    const { a } = await heroes(db);
    const p = await plant(db, a, {});
    await stash(db, a, MITHRIL, 1); await put(db, a, 'coffin_nail', 9);
    const fee = (await feeOf(db, a, 0, p, MITHRIL)).fee;
    const def = (await one(db, "select pg_get_functiondef('public.hr_carry_over(integer,uuid,text,bigint,uuid)'::regprocedure)")).replace(/\r/g, '');
    const at = "    v_take := public.hr_materials_take(";
    if (!def.includes(at)) return say('PR-9', 'HARNESS', 'the take line moved');
    const stale = def.replace('FUNCTION public.hr_carry_over(', 'FUNCTION public.hr_carry_over__stale(')
      .replace(at, "    delete from public.account_bank where user_id = v_uid and item_id = p_base;\n" + at);
    await db.exec(stale);
    await db.exec('grant execute on function public.hr_carry_over__stale(integer, uuid, text, bigint, uuid) to authenticated');
    const before = await snapshot(db, a);
    const r = await asClient(db, a, 'select public.hr_carry_over__stale($1, $2::uuid, $3, $4::bigint, $5::uuid)', [0, p, MITHRIL, fee, idem()]);
    const moved = (await snapshot(db, a)) !== before;
    await db.exec('drop function public.hr_carry_over__stale(integer, uuid, text, bigint, uuid)');
    /* the probe's own delete is inside the rolled-back block, so a clean refusal leaves the Storage unit where it was */
    say('PR-9', r && r.ok !== true && !moved ? 'HELD' : 'FOUND', `a stale plan answered ${r && (r.error || r.ok)}${moved ? ', AND MOVED SOMETHING' : ', nothing moved'}`);
  },

  /* PR-10: the chain end's switches: what an apply of 1144 lights */
  async 'PR-10'(db) {
    const f = Object.fromEntries((await db.query("select key, enabled from public.hr_flags where key in ('trait_pieces', 'trait_drops', 'carry_over', 'signatures')")).rows.map((x) => [x.key, x.enabled]));
    say('PR-10', 'INFO', `chain end: ${JSON.stringify(f)}: with trait_pieces lit (1136-arm-traits.sql, applied 2026-12-05) the apply of 1144 makes carry-over LIVE at once`);
  },

  /* PR-11: a carried piece against its find ground */
  async 'PR-11'(db) {
    const { a } = await heroes(db);
    const base = await one(db, "select min(item_id) from public.hr_piece_bases where hunt_id = $1 and slot = 'body'", [MUSTER]);
    const p = await plant(db, a, { base, il: 60 });
    await put(db, a, RUNE, 1); await put(db, a, 'coffin_nail', 9);
    const q = await feeOf(db, a, 0, p, RUNE);
    const r = await carry(db, a, 0, p, RUNE, q.fee);
    const ground = await one(db, `select exists (select 1 from public.trait_pieces t join public.hr_piece_bases b on b.hunt_id = t.hunt_id and b.slot = t.slot and b.item_id = t.base where t.id = $1)`, [p]);
    const readers = (await db.query("select string_agg(p.proname, ',' order by p.proname) n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.prosrc ~ 'hr_piece_bases'")).rows[0].n;
    say('PR-11', 'INFO', `carry ${r && (r.ok || r.error)}; the carried row ${ground ? 'still matches' : 'no longer matches'} its find ground's bases; hr_piece_bases readers: ${readers}`);
  },
};

/* PR-7: carry then sell. Sweep every piece Level that drops a piece today (and a Level 20 Trait ground) onto every base Level of a fitting
   slot at or over its tier, every rank of a Rare and every rank pair of a Very Rare: the gold a carry adds to the store bid, less its fee.
   Then play the worst case through the verbs as the client (plant a Very Rare body at Level 40, two Rank I Traits; carry onto the Level 160
   plate; sell), once on today s dials and once with hours_per_step_pm 400 (one designer dial), each in a rolled-back transaction. */
const SWEEP = `
  with pil as (select distinct l.item_level il from public.hr_piece_bases b join public.hr_item_levels l on l.item_id = b.item_id
               union select 20),
       bil as (select distinct l.item_level il from public.hr_item_levels l join public.hr_item_slots s on s.item_id = l.item_id
                join public.hr_carry_slots c on c.equip_slot = s.equip_slot),
       rk as (select r1, r2 from generate_series(1, 3) r1 cross join generate_series(0, 3) r2),
       c as (select pil.il old_il, bil.il new_il, case when rk.r2 = 0 then 'rare' else 'very_rare' end rarity, rk.r1, rk.r2,
                    (select trait_steps from public.hr_carry_rules where id = 1) st
               from pil cross join bil cross join rk
              where bil.il / 20 >= pil.il / 20)
  select rarity, old_il, new_il, r1, r2,
         (public.hr_piece_store_bid(rarity, new_il, greatest(r1, r2)) - public.hr_piece_store_bid(rarity, old_il, greatest(r1, r2))
           - public.hr_carry_fee(st[r1] + case when r2 = 0 then 0 else st[r2] end, new_il))::bigint as gain
    from c order by gain desc`;
async function playVR(db, a) {
  const traits = [{ id: 'first_rank', rank: 1 }, { id: 'banded_oath', rank: 1 }];
  const need = await one(db, 'select public.hr_carry_need($1::jsonb)', [JSON.stringify(traits)]);
  const p = await plant(db, a, { base: STEEL, il: 40, rarity: 'very_rare', traits });
  for (const [ground, n] of Object.entries(need)) {
    const part = await one(db, 'select min(item_id) from public.hr_carry_parts where hunt_id = $1', [ground]);
    await put(db, a, part, Number(n) + await bagOf(db, a, part));
  }
  await put(db, a, WOLFRAM, 1);
  await db.query('update public.player_state set work_ms = 0 where user_id = $1', [a]);
  const asFound = Number(await one(db, "select public.hr_piece_store_bid('very_rare', 40, 1)"));
  const g0 = await purseOf(db, a);
  const q = await feeOf(db, a, 0, p, WOLFRAM);
  const c = await carry(db, a, 0, p, WOLFRAM, q.fee);
  const bid = Number(await one(db, "select public.hr_piece_store_bid('very_rare', 160, 1)"));
  const s = await sell(db, a, 0, p, bid);
  const net = (await purseOf(db, a)) - g0;
  return { fee: q.fee, carry: c && (c.ok || c.error), sell: s && (s.ok || s.error), net, asFound, over: net - asFound };
}
async function pr7(db) {
  const { a } = await heroes(db);
  const fmt = (x) => x ? `${x.rarity} ${x.r1}${x.r2 ? '+' + x.r2 : ''} il ${x.old_il}->${x.new_il}: ${x.gain > 0 ? '+' : ''}${x.gain}` : 'none';
  const all = (await db.query(SWEEP)).rows;
  const real = all.filter((x) => x.old_il >= 40);
  const realRare = real.filter((x) => x.rarity === 'rare');
  await db.query('begin');
  const played = await playVR(db, a);
  await db.query('rollback');
  await db.query('begin');
  await db.query('update public.hr_carry_rules set hours_per_step_pm = 400 where id = 1');
  const dial = (await db.query(SWEEP)).rows.filter((x) => x.old_il >= 40);
  const dialPlayed = await playVR(db, a);
  await db.query('rollback');
  const worst = real[0] ? Number(real[0].gain) : -Infinity;
  say('PR-7', worst < 0 && played.over < 0 ? 'LATENT' : 'FOUND',
    `TODAY best over selling as found: ${fmt(real[0])} (Rares best ${fmt(realRare[0])}); played VR 1+1 il 40->160: carry ${played.carry}, sell ${played.sell}, purse ${played.net} vs ${played.asFound} as found (${played.over})`
    + ` | a Level 20 Trait ground: ${fmt(all[0])}`
    + ` | hours_per_step_pm 400: ${fmt(dial[0])}, ${dial.filter((x) => x.gain > 0).length} positive combos; played: fee ${dialPlayed.fee}, carry ${dialPlayed.carry}, sell ${dialPlayed.sell}, purse ${dialPlayed.net} vs ${dialPlayed.asFound} as found (${dialPlayed.over > 0 ? '+' : ''}${dialPlayed.over} a carry, before a Level 160 plate and 6 parts, ~${886 + 6 * 15} at the vendor)`);
}

const order = ['PR-1', 'PR-2', 'PR-3', 'PR-4', 'PR-5', 'PR-6', 'PR-7', 'PR-8', 'PR-9', 'PR-10', 'PR-11'];
for (const id of order) {
  if (ONLY && id !== ONLY) continue;
  const { db } = await bootReplay();
  await db.query("update public.hr_flags set enabled = true where key in ('trait_pieces', 'carry_over')");
  try { if (id === 'PR-7') await pr7(db); else await PROBES[id](db); }
  catch (e) { say(id, 'THREW', String(e && e.stack || e).slice(0, 400)); }
  await closeReplays();
}
const found = results.filter((r) => r.verdict === 'FOUND' || r.verdict === 'THREW' || r.verdict === 'HARNESS');
console.log(found.length ? `co-probes: ${found.length} FOUND/THREW` : `co-probes: nothing found (${results.filter((r) => r.verdict === 'LATENT').length} latent)`);
process.exitCode = found.length ? 1 : 0;
