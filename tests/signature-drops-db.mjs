#!/usr/bin/env node
// tests/signature-drops-db.mjs — A SIGNATURE DROPS ON ITS HOME AND LANDS ONCE ON THE SERVER, BOTH PATHS, AND THE LAND REFUSES EVERY FORGERY
// (1156-signature-drops-catalogue.generated.sql, 1157-signature-drops.sql, 1158-arm-signatures.sql; lane/cloud-signatures-drop, systems,
// 2026-12-05; 20-v030-the-roads.md 1.3 the 23, CLAUDE.md §1, §4 both paths, §6).
//
//   node tests/signature-drops-db.mjs            the guard
//   node tests/signature-drops-db.mjs --mutate   the proof: each planted SQL or edge defect turns its case red
//
// THE MEASURE: the replayed chain (PGlite) with its own switches, untouched (1158 lights `signatures`), the shipped world tick (browser
// closed, the `fire` door) and the viewed hello (hunt viewed, the `viewed` door) through tools/settle-cost.mjs and the real engine, a Level
// 60 four of steel on Muster Barrows on Steady, on an edge whose Signature hours are planted short (the server cannot re-prove an hour,
// so the guard plants the rate and proves the bounds; tests/signature-drop.mjs measures the rate itself).
//   SD-DB-1 BOTH PATHS: the read hands `signature_drops`; the closed and the viewed hunt from one anchor store the SAME Signature pieces
//        for the same seats (signature, base, step, depth, the kill, its instant), none refused; every piece is a Muster Barrows Signature
//        of the server's catalogue (the data's homes on that ground are its rows), its base, slot and item Level the row's, its monster the
//        row's home (the journal says which), no Traits, its depth the server's reading of its step, its session the hero's; one
//        `signature_piece` journal row a piece; no kill made two pieces; more than one hero found (personal); the viewer's answers name
//        every Signature its kills made (the found moment); the pieces section lists them with their Signature.
//   SD-DB-2 THE LAND'S REFUSALS, THROUGH THE REAL COMMIT: a proposal that found a Signature, tampered, refuses the whole settle with its
//        code and lands nothing: signatures_dark (the switch off), piece_base (a forged base), piece_home (Hask's Ford's Signature on a
//        Muster kill), piece_signature (#40 Hearth Mason's Cloak and a Chest row: no catalogue row), piece_twice (the same kill twice),
//        piece_kill (a monster the journal names no kill of), piece_when, piece_where, piece_depth, bad_traits (a key the edge never
//        sends); the untampered proposal then lands each piece once with one journal row, and the same proposal again lands nothing.
//   SD-DB-3 THE DAY FUSE (1172, 1173; Security 2026-12-06 R-3, F-4: a forged engine landed up to 32 a WINDOW a hero). (a) THE DIAL: the
//        served hr_signature_rules.day_fuse is tools/gen-signature-drops.mjs DAY_FUSE, and it stands above the honest day: the busiest
//        Signature ground's reference rate a hero-hour (src/core killsHeadHour x killShares x killChance, every home) at HEADROOM (the
//        measured busiest hero ran 1.68x its ground's reference) over a whole UTC day of 24 hunted hours, plus a hall's daily prize, is a
//        Poisson mean whose chance of day_fuse or more is under 1e-9. (b) THE LAND, through the real commit: the same untampered proposal,
//        its finder's day already holding day_fuse of the land's Signatures, is refused signature_day_cap, journalled in hr_rejections,
//        nothing landed (inside a rolled-back transaction: the journal is append-only).
//
// mutant-anchors: supabase/migrations/1157-signature-drops.sql supabase/migrations/1173-signature-day-fuse.sql supabase/functions/hr-accrue/hunt-settle.js src/data/drop-hours.js
// ci-step: in-page-9 | Signatures drop - on its home both paths, landed once, the land's refusals through the real commit (1157)
// ci-run: node tests/signature-drops-db.mjs
// ci-run: node tools/mutant-gate.mjs node tests/signature-drops-db.mjs --mutate
import { isMain } from './_is-main.mjs';
import { bootReplay, closeReplays } from './schema-replay.mjs';
import { prepare } from '../tools/settle-cost.mjs';
import { plant } from './hunt-core/fixtures/h1.js';
import { homesOn } from '../src/core/signature-roll.js';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { DAY_FUSE } from '../tools/gen-signature-drops.mjs';

const MUSTER = 'muster_barrows';
const ANCHOR = Date.UTC(2026, 10, 1, 12, 0, 0);
const HELD = 20;
const WINDOWS = 4;
const GEAR = Object.freeze({ helmet: 'steel_helm', body: 'steel_platebody', pants: 'steel_platelegs', boots: 'steel_boots', weapon: 'steel_sword', shield: 'coppercap_shield' });

const one = async (db, sql, params) => { const r = await db.query(sql, params); const row = r.rows[0]; return row ? row[Object.keys(row)[0]] : null; };
const exec = (db) => async (text, params) => { await db.exec('set role hr_engine'); try { return (await db.query(text, params)).rows; } finally { await db.exec('reset role'); } };

/* THE PLANTED RATE: a given Signature every 0.05 hunted hours (src/data/drop-hours.js says 45), so four short windows find several; the
   Traits keep their own hours. `more`: a mutant's own edge edits on the same plant. */
function fastEdge(more = []) {
  return plant([
    ['src/data/drop-hours.js', 'signature: Object.freeze({ everyHours: 45, band', 'signature: Object.freeze({ everyHours: 0.05, band'],
    ...more], ['supabase/functions/hr-accrue']);
}

/* the plan and held steps (trait-pieces-db's), the chain's switches untouched */
const fixture = async ({ db, uids, asUser, one: q, idem: id }) => {
  for (const uid of uids) {
    await db.query('insert into public.hunt_density (user_id, slot, hunt_id, density, danger_held) values ($1, 0, $2, 0, $3) on conflict (user_id, slot, hunt_id) do update set danger_held = excluded.danger_held', [uid, MUSTER, HELD]);
  }
  await asUser(uids[0]);
  const r = await q(db, 'select public.hr_hunt_risk_set(0, $1, $2::uuid)', ['steady', id()]);
  if (!r || r.ok !== true) throw new Error('the stance was refused: ' + JSON.stringify(r).slice(0, 200));
};

const EVIDENCE = [];
async function door(db, which, edgeRoot) {
  const run = await prepare({ heroes: 4, windows: WINDOWS, hunt: MUSTER, door: which, still: true, db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot, beforeEnter: fixture });
  await run.warm();
  for (let w = 2; w <= WINDOWS + 1; w++) await run.step(w);
  const inst = (await db.query('select id, refusals from public.hunt_instances where hunt_id = $1', [MUSTER])).rows[0];
  return { run, db, inst, users: run.users, sessions: run.sessions, evidence: which === 'viewed' ? await run.evidence() : null };
}

const sigsOf = async (db) => (await db.query(`select s.seat, p.id, p.user_id, p.slot, p.base, p.traits, p.signature, p.step, p.depth, p.kill_unit,
      p.at_ms::text as at_ms, p.item_level, p.hunt_id, p.found_slot, (p.session_id = s.id) as own_session,
      public.hr_piece_depth_of(p.hunt_id, p.step) as server_depth, c.hunt_id as row_hunt, c.slot as row_slot, c.base as row_base,
      c.item_level as row_il, c.monster_id as row_mon, (select l.meta->>'mon' from public.player_ledger l where l.kind = 'trait'
        and l.intent = 'signature_piece' and l.meta->>'piece' = p.id::text) as journal_mon
    from public.trait_pieces p join public.hunt_sessions s on s.user_id = p.user_id and s.slot = p.found_slot and s.hunt_id = $1
    left join public.hr_signature_drops c on c.signature_id = p.signature
    where p.rarity = 'signature' order by s.seat, p.at_ms, p.kill_unit`, [MUSTER])).rows;
const canon = (rows) => JSON.stringify(rows.map((p) => [p.seat, p.signature, p.slot, p.base, p.step, p.depth, p.kill_unit, p.at_ms]));
const journalled = async (db) => (await db.query(`select meta->>'piece' as piece from public.player_ledger where kind = 'trait' and intent = 'signature_piece'`)).rows.map((x) => x.piece).sort();

async function bothPaths(boot, o = {}) {
  const problems = [];
  const edge = fastEdge(o.edits || []);
  try {
    const closed = await door((await boot()).db, 'fire', edge.root);
    const viewed = await door((await boot()).db, 'viewed', edge.root);
    const lit = await one(closed.db, "select enabled from public.hr_flags where key = 'signatures'");
    if (lit !== true) problems.push('SD-DB-1 the chain ends with signatures ' + JSON.stringify(lit) + ': 1158-arm-signatures.sql lights it');
    const read = await one(closed.db, 'select public.hr_hunt_instance_read($1::uuid, 0)', [closed.users[0]]);
    if (!read || read.instance.signature_drops !== lit) problems.push('SD-DB-1 the read hands signature_drops ' + JSON.stringify(read && read.instance.signature_drops) + ' with the switch ' + lit);
    for (const [name, r] of [['browser closed', closed], ['hunt viewed', viewed]]) if (Number(r.inst.refusals) !== 0) problems.push('SD-DB-1 ' + name + ': ' + r.inst.refusals + ' window(s) refused');
    /* the catalogue's Muster rows are the data's homes there */
    const rows = (await closed.db.query('select signature_id from public.hr_signature_drops where hunt_id = $1 order by 1', [MUSTER])).rows.map((x) => x.signature_id);
    const data = Object.values(homesOn(MUSTER)).flat().map((h) => h.id).sort();
    if (JSON.stringify(rows) !== JSON.stringify(data)) problems.push('SD-DB-1 the catalogue holds Muster rows ' + rows.join(',') + ', the data homes ' + data.join(','));
    const a = await sigsOf(closed.db), b = await sigsOf(viewed.db);
    EVIDENCE.push('SD-DB-1 ' + a.length + ' Signatures (' + [...new Set(a.map((p) => p.signature))].join(', ') + ') on seats ' + [...new Set(a.map((p) => p.seat))].join('/') + ', both doors ' + (canon(a) === canon(b) ? 'identical' : 'DIFFER'));
    if (a.length < 3) problems.push('SD-DB-1 CONTROL: the closed hunt found ' + a.length + ' Signatures on the planted hours');
    if (new Set(a.map((p) => p.seat)).size < 2) problems.push('SD-DB-1 personal: only seat(s) ' + [...new Set(a.map((p) => p.seat))].join(',') + ' found one');
    if (canon(a) !== canon(b)) problems.push('SD-DB-1 the doors stored different Signatures:\n      closed ' + canon(a).slice(0, 300) + '\n      viewed ' + canon(b).slice(0, 300));
    for (const p of a) {
      const bad = [p.hunt_id !== MUSTER && 'ground', p.row_hunt !== MUSTER && 'catalogue row', p.slot !== p.row_slot && 'slot', p.base !== p.row_base && 'base',
        p.item_level !== p.row_il && 'item Level', p.journal_mon !== p.row_mon && 'home', (!Array.isArray(p.traits) || p.traits.length) && 'Traits',
        p.depth !== p.server_depth && 'depth', !p.own_session && 'session', p.found_slot !== 0 && 'hero'].filter(Boolean);
      if (bad.length) { problems.push('SD-DB-1 a Signature breaks its ' + bad.join(', ') + ': ' + JSON.stringify(p)); break; }
    }
    for (const [name, d, rowsOf] of [['browser closed', closed.db, a], ['hunt viewed', viewed.db, b]]) {
      const j = await journalled(d);
      if (JSON.stringify(j) !== JSON.stringify(rowsOf.map((p) => p.id).sort())) problems.push('SD-DB-1 ' + name + ': the journal names ' + j.length + ' Signatures, the table holds ' + rowsOf.length);
      const twice = await one(d, `select count(*)::int from (select 1 from public.trait_pieces group by instance_id, user_id, found_slot, at_ms, kill_unit having count(*) > 1) x`);
      if (twice) problems.push('SD-DB-1 ' + name + ': ' + twice + ' kill(s) made two pieces');
    }
    /* the found moment: the viewer's answers name every Signature its kills made in the measured windows */
    const mine = b.filter((p) => p.user_id === viewed.users[0]);
    const named = new Set((viewed.evidence.answers || []).flatMap((x) => ((x.hunt_settle && x.hunt_settle.found) || []).filter((f) => f.signature).map((f) => f.id)));
    const warm = new Set((await viewed.db.query(`select id from public.trait_pieces where at_ms < $1`, [viewed.run.fromMs + 90000])).rows.map((x) => x.id));
    const owed = mine.filter((p) => !warm.has(p.id));
    if (owed.some((p) => !named.has(p.id))) problems.push('SD-DB-1 the viewer\'s answers named ' + named.size + ' of its ' + owed.length + ' Signatures');
    EVIDENCE.push('SD-DB-1 the viewer found ' + mine.length + ', its answers named ' + named.size);
    const sec = (await one(viewed.db, 'select public.hr_state_of($1::uuid, 0)', [viewed.users[0]])).pieces;
    const listed = ((sec && sec.pieces) || []).filter((x) => x.signature);
    if (listed.length !== mine.length || listed.some((x) => !mine.some((p) => p.id === x.id && p.signature === x.signature))) {
      problems.push('SD-DB-1 the pieces section lists ' + listed.length + ' Signatures for ' + mine.length);
    }
  } finally { edge.done(); }
  return problems;
}

async function refusals(boot, o = {}) {
  const problems = [];
  const edge = fastEdge(o.edits || []);
  try {
    const { db } = await boot();
    const run = await prepare({ heroes: 4, windows: 12, hunt: MUSTER, door: 'pieces', db, level: 60, anchorMs: ANCHOR, gear: GEAR, edgeRoot: edge.root, beforeEnter: fixture });
    const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
    const M = await H.loadEdge(edge.root);
    const ex = exec(db);
    /* the first proposal whose member found a Signature of a monster it killed at least twice this window (so a second piece on one kill
       is the kill key's to refuse, not the kill count's) */
    let found = null;
    for (let w = 1; w <= 12 && !found; w++) {
      const plan = await M.HS.readHuntSettle({ exec: ex, user: run.users[0], slot: 0, atMs: run.fromMs + w * 90000 }, 'tick');
      if (plan.answer) return ['SD-DB-2 CONTROL: window ' + w + ' skipped (' + plan.answer.reason + ')'];
      const p = await M.HS.proposeHuntSettle(plan, plan.toMs, 0);
      for (const [i, m] of p.commit.members.entries()) {
        const km = ((m.delta && m.delta.journal && m.delta.journal.meta) || {}).km || {};
        const k = ((m.traits && m.traits.found) || []).findIndex((f) => f.rarity === 'signature'
          && Number(km[f.mon]) >= 1 + m.traits.found.filter((g) => g.mon === f.mon).length);
        if (k >= 0) { found = { p, i, k }; break; }
      }
      if (found) break;
      const res = await M.HS.commitHuntSettle(ex, { ...p.commit, project: null });
      if (!res || res.ok !== true) return ['SD-DB-2 CONTROL: window ' + w + ' refused ' + JSON.stringify(res).slice(0, 160)];
    }
    if (!found) return ['SD-DB-2 CONTROL: no proposal found a Signature in 12 windows'];
    const piece = found.p.commit.members[found.i].traits.found[found.k];
    const ford = (await db.query("select signature_id, slot, base, item_level, monster_id from public.hr_signature_drops where hunt_id = 'hasks_ford' order by n limit 1")).rows[0];
    const before = Number(await one(db, 'select count(*) from public.trait_pieces'));
    const ledger0 = Number(await one(db, "select count(*) from public.player_ledger where kind = 'trait'"));
    EVIDENCE.push('SD-DB-2 a proposal carrying ' + piece.signature + ' (kill ' + piece.kill + ', step ' + piece.step + ') tampered ten ways');
    const tamper = (fn) => ({ ...found.p.commit, project: null, members: found.p.commit.members.map((m, j) => {
      if (j !== found.i) return m;
      const c = JSON.parse(JSON.stringify(m));
      fn(c.traits.found[found.k], c);
      return c;
    }) });
    const cases = [
      ['piece_base', (f) => { f.base = 'rune_sword'; }],
      ['piece_home', (f) => { Object.assign(f, { signature: ford.signature_id, slot: ford.slot, base: ford.base, il: ford.item_level, mon: ford.monster_id }); }],
      ['piece_signature', (f) => { Object.assign(f, { signature: 'hearth_masons_cloak', slot: 'cape' }); }],
      ['piece_signature', (f) => { Object.assign(f, { signature: 'lamplighters_robe', slot: 'body' }); }],
      ['piece_twice', (f, m) => { m.traits.found.push({ ...f }); }],
      ['piece_kill', (f, m) => { m.delta.journal.meta.km[f.mon] = 0; }],
      ['piece_when', (f) => { f.at_ms = found.p.commit.members[found.i].traits.found[found.k].at_ms + 86400000; }],
      ['piece_where', (f) => { f.step = 999999; }],
      ['piece_depth', (f) => { f.depth += 1; }],
      ['bad_traits', (f) => { f.traits = []; }],
    ];
    /* the refusal fuse counts consecutive refusals and the sixth forfeits the seat (hr_hunt_settle_refused): this guard measures the land,
       not the fuse, so it starts each forged commit on a fresh count */
    const fuse = () => db.exec(`update public.hunt_sessions set refusals = 0 where hunt_id = '${MUSTER}'; update public.hunt_instances set refusals = 0 where hunt_id = '${MUSTER}';`);
    for (const [want, fn] of cases) {
      const res = await M.HS.commitHuntSettle(ex, tamper(fn));
      await fuse();
      if (!res || res.ok !== false || res.error !== want) problems.push('SD-DB-2 a forged ' + want + ' answered ' + JSON.stringify(res).slice(0, 200));
    }
    /* the switch off: the same proposal, untampered, is refused */
    await db.query("update public.hr_flags set enabled = false where key = 'signatures'");
    const dark = await M.HS.commitHuntSettle(ex, { ...found.p.commit, project: null });
    await fuse();
    await db.query("update public.hr_flags set enabled = true where key = 'signatures'");
    if (!dark || dark.ok !== false || dark.error !== 'signatures_dark') problems.push('SD-DB-2 a Signature with the switch off answered ' + JSON.stringify(dark).slice(0, 200));
    if (Number(await one(db, 'select count(*) from public.trait_pieces')) !== before) problems.push('SD-DB-2 a refused commit landed a piece');
    /* SD-DB-3 (b) THE DAY FUSE: the same untampered proposal, its finder's day already full; rolled back (the journal is append-only) */
    const finder = found.p.commit.members[found.i];
    const dayFuse = Number(await one(db, 'select day_fuse from public.hr_signature_rules where id'));
    if (dayFuse !== DAY_FUSE) problems.push('SD-DB-3 the chain serves day_fuse ' + dayFuse + ', tools/gen-signature-drops.mjs DAY_FUSE is ' + DAY_FUSE);
    await db.query('begin');
    try {
      await db.query(`insert into public.player_ledger (user_id, slot, kind, intent, item_id, meta)
        select $1::uuid, $2::int, 'trait', 'signature_piece', 'mithril_belt', jsonb_build_object('reason', 'signature_piece', 'instance', $4::uuid, 'probe', g)
          from generate_series(1, $3::int) g`, [finder.user, finder.slot, dayFuse, crypto.randomUUID()]);
      const capped = await M.HS.commitHuntSettle(ex, { ...found.p.commit, project: null });
      const noted = Number(await one(db, "select count(*) from public.hr_rejections where user_id = $1 and code = 'signature_day_cap'", [finder.user]));
      const landed = Number(await one(db, 'select count(*) from public.trait_pieces')) - before;
      if (!capped || capped.ok !== false || capped.error !== 'signature_day_cap') problems.push('SD-DB-3 a Signature past its finder\'s day of ' + dayFuse + ' answered ' + JSON.stringify(capped).slice(0, 200));
      else if (!noted) problems.push('SD-DB-3 the day fuse refused the settle and journalled no signature_day_cap refusal');
      if (landed) problems.push('SD-DB-3 a settle the day fuse refused landed ' + landed + ' piece(s)');
      EVIDENCE.push('SD-DB-3 a day of ' + dayFuse + ' then ' + piece.signature + ': ' + (capped && capped.error) + ', ' + noted + ' refusal row(s), ' + landed + ' landed');
    } finally { await db.query('rollback'); }
    await fuse();
    /* the untampered proposal lands each piece once, journalled once; the same proposal again lands nothing */
    const want = found.p.commit.members.reduce((n, m) => n + ((m.traits && m.traits.found.length) || 0), 0);
    const res = await M.HS.commitHuntSettle(ex, { ...found.p.commit, project: null });
    const own = res && res.ok === true && (res.members || []).find((x) => String(x.user) === String(found.p.commit.members[found.i].user));
    if (!own || !((own.hunt_settle && own.hunt_settle.found) || []).some((f) => f.signature === piece.signature)) problems.push('SD-DB-2 the untampered proposal answered ' + JSON.stringify(res).slice(0, 200));
    const after = Number(await one(db, 'select count(*) from public.trait_pieces'));
    if (after !== before + want) problems.push('SD-DB-2 the untampered proposal landed ' + (after - before) + ' of ' + want + ' pieces');
    if (Number(await one(db, "select count(*) from public.player_ledger where kind = 'trait'")) - ledger0 !== want) problems.push('SD-DB-2 the journal moved by other than one row a piece');
    await M.HS.commitHuntSettle(ex, { ...found.p.commit, project: null });
    if (Number(await one(db, 'select count(*) from public.trait_pieces')) !== after) problems.push('SD-DB-2 the same proposal committed twice landed its pieces twice');
  } finally { edge.done(); }
  return problems;
}

/* SD-DB-3 (a) THE DIAL OVER THE DATA'S RATES. HEADROOM: the measured busiest hero (tools/gen-signature-drops.mjs DAY_FUSE's note: a Level
   99 lone sword on Muster Barrows, 0.149 an hour against the ground's reference 0.089) ran 1.68x the reference; 3 covers a deeper pull no
   fixture plays yet. A UTC day holds at most 24 hunted hours; a keyed hall's daily prize adds at most one. `root`: a planted copy (a mutant). */
const HEADROOM = 3, DAY_HOURS = 24, HALLS_A_DAY = 1, TAIL = 1e-9;
/* P(N >= k) for N ~ Poisson(lambda), summed from k upward (no 1 - sum cancellation in a 1e-12 tail) */
const poissonAtLeast = (lambda, k) => {
  let term = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) term *= lambda / i;
  let tail = 0;
  for (let i = k; i < k + 400 && term > 0; i++) { tail += term; term *= lambda / (i + 1); }
  return tail;
};
async function dialCase(boot, o = {}) {
  const edge = o.edits && o.edits.length ? plant(o.edits) : null;
  try {
    const root = edge ? edge.root : join(import.meta.dirname, '..');
    const imp = (p) => import(pathToFileURL(join(root, p)).href + (edge ? '?m=' + Date.now() : ''));
    const [SR, DR, G] = await Promise.all([imp('src/core/signature-roll.js'), imp('src/core/drop-rate.js'), imp('src/data/hunt-grounds.js')]);
    let worst = { gid: null, rate: 0 };
    for (const gid of Object.keys(G.OPEN_GROUNDS)) {
      const g = G.OPEN_GROUNDS[gid], homes = Object.keys(SR.homesOn(gid) || {});
      if (!homes.length) continue;
      const k = DR.killsHeadHour(g), sh = DR.killShares(g) || {};
      /* a row with drop hours of its own (`often`, signature-chance.js homesOn) drops that many times as often */
      const on = SR.homesOn(gid), rate = homes.reduce((a, m) => a + (k || 0) * (sh[m] || 0) * (SR.killChance(g, m) || 0) * Math.max(...on[m].map((h) => h.often || 1)), 0);
      if (rate > worst.rate) worst = { gid, rate };
    }
    if (!worst.gid) return ['SD-DB-3 CONTROL: no open ground rolls a Signature'];
    const lambda = worst.rate * HEADROOM * DAY_HOURS + HALLS_A_DAY;
    const p = poissonAtLeast(lambda, DAY_FUSE);
    EVIDENCE.push('SD-DB-3 the busiest reference ' + worst.gid + ' ' + worst.rate.toFixed(4) + ' a hero-hour; at ' + HEADROOM + 'x over ' + DAY_HOURS + ' h + '
      + HALLS_A_DAY + ' hall, mean ' + lambda.toFixed(2) + ', P(' + DAY_FUSE + ' or more) ' + p.toExponential(1));
    return p < TAIL ? [] : ['SD-DB-3 the day fuse ' + DAY_FUSE + ' sits inside the honest tail: on ' + worst.gid + ' a hero\'s day means ' + lambda.toFixed(2)
      + ' Signatures (reference ' + worst.rate.toFixed(4) + ' an hour x ' + HEADROOM + ' x ' + DAY_HOURS + ' h + ' + HALLS_A_DAY + '), P(' + DAY_FUSE + ' or more) '
      + p.toExponential(1) + ' (want under ' + TAIL + '): raise DAY_FUSE with the rate'];
  } finally { if (edge) edge.done(); }
}

const LAND = 'public.hr_trait_pieces_land(text,uuid,integer,uuid,uuid,jsonb,jsonb,timestamp with time zone,timestamp with time zone)';
/* --mutate: a SQL defect planted in a replayed function body, a chain or table defect, or an edge defect planted on the fast edge */
const MUTANTS = [
  { name: 'the land lands a Signature that does not drop', fn: LAND, find: 'if s.signature_id is null then perform', repl: 'if false then perform', want: /^SD-DB-2/, test: refusals },
  { name: 'the land skips the home', fn: LAND, find: 'if s.hunt_id is distinct from p_hunt or v_pc->>\'ground\' is distinct from s.hunt_id or v_pc->>\'mon\' is distinct from s.monster_id then',
    repl: 'if false then', want: /^SD-DB-2/, test: refusals },
  { name: 'the land trusts the base', fn: LAND, find: "if v_pc->>'slot' is distinct from s.slot or v_pc->>'base' is distinct from s.base or (v_pc->>'il')::int <> s.item_level then",
    repl: 'if false then', want: /^SD-DB-2/, test: refusals },
  { name: 'the land counts no kills of the home', fn: LAND, find: "or (p_meta->'km'->>s.monster_id)::bigint < (v_mons->>s.monster_id)::bigint then", repl: 'or false then', want: /^SD-DB-2/, test: refusals },
  { name: 'the land ignores the switch', fn: LAND, find: "if v_named > 0 and not public.hr_flag_on('signatures') then perform public.hr_reject('signatures_dark'); end if;", repl: '', want: /^SD-DB-2/, test: refusals },
  { name: 'the land trusts the depth', fn: LAND, find: "if v_depth is null or (v_pc->>'depth')::int <> v_depth then\n          perform public.hr_reject('piece_depth'", repl: "if false then\n          perform public.hr_reject('piece_depth'", want: /^SD-DB-2/, test: refusals },
  { name: 'the land journals nothing', fn: LAND, find: '      -- THE JOURNAL: one row a piece (a value object, never a tick): no gold, no stack quantity\n      insert into',
    repl: '      if false then insert into', fix: ["p_session);\n      v_found := v_found || 'signature'::text;", "p_session); end if;\n      v_found := v_found || 'signature'::text;"],
    want: /^SD-DB-1/, test: bothPaths },
  { name: 'a kill lands twice (no kill key)', sql: 'alter table public.trait_pieces drop constraint trait_pieces_kill_once', want: /^SD-DB-2/, test: refusals },
  { name: 'the read never hands signature_drops', fn: 'public.hr_hunt_instance_read(uuid,integer)', find: "'signature_drops', public.hr_flag_on('signatures'),", repl: "'signature_drops', false,", want: /^SD-DB-1/, test: bothPaths },
  { name: 'the chain leaves signatures off', sql: "update public.hr_flags set enabled = false where key = 'signatures'", want: /^SD-DB-1/, test: bothPaths },
  { name: 'the edge never carries a Signature', edits: [['supabase/functions/hr-accrue/hunt-settle.js', 'function traitsFor(drops, key, sigs = null) {', 'function traitsFor(drops, key, sigs = null) { sigs = null;']], want: /^SD-DB-1/, test: bothPaths },
  /* SD-DB-3: the day fuse (1173) and its dial (1172) */
  { name: 'the land keeps no day fuse (a forged engine lands 32 a window again)', fn: LAND, find: '      if v_day > v_fuse then\n', repl: '      if false then\n', want: /^SD-DB-3/, test: refusals },
  { name: 'the Signature hours shrink twentyfold and the fuse stays', edits: [['src/data/drop-hours.js', 'signature: Object.freeze({ everyHours: 45, band', 'signature: Object.freeze({ everyHours: 2, band']],
    want: /^SD-DB-3/, test: dialCase },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    let escaped = 0;
    for (const m of MUTANTS) {
      const boot = async () => {
        const b = await bootReplay();
        if (m.fn) {
          const def = (await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
          if (!def.includes(m.find)) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.find.slice(0, 60)));
          let next = def.replace(m.find, () => m.repl);
          if (m.fix) {
            if (!next.includes(m.fix[0])) throw new Error('HARNESS: ' + m.fn + ' has no ' + JSON.stringify(m.fix[0].slice(0, 60)));
            next = next.replace(m.fix[0], () => m.fix[1]);
          }
          await b.db.exec(next);
        }
        if (m.sql) await b.db.exec(m.sql);
        return b;
      };
      let got = [];
      try { got = await m.test(boot, { edits: m.edits || [] }); } catch (e) { got = ['THREW ' + String(e && e.message).slice(0, 200)]; }
      await closeReplays();
      if (got.some((p) => /HARNESS/.test(p))) { console.log('  HARNESS ' + m.name + ': ' + got[0]); process.exitCode = 2; return; }
      const hit = got.some((p) => m.want.test(p));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got.find((p) => m.want.test(p)) || got[0] || 'every check held').slice(0, 160));
    }
    console.log(escaped ? 'signature-drops-db --mutate: ' + escaped + ' ESCAPED' : 'signature-drops-db --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const boot = () => bootReplay();
  /* one case's replays at a time (trait-pieces-db's lesson): each case closes what it booted */
  const problems = [];
  for (const c of [bothPaths, refusals, dialCase]) { problems.push(...await c(boot)); await closeReplays(); }
  for (const e of EVIDENCE) console.log('  ' + e);
  for (const p of problems) console.log('FAIL  ' + p);
  console.log(problems.length ? 'signature-drops-db: ' + problems.length + ' FAILED' : 'signature-drops-db: green (both paths on the home, landed once, ten forgeries and the dark switch refused, the day fuse refuses and stands above the honest day)');
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });
