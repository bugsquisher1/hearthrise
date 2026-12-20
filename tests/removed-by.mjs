#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/removed-by.mjs — A HERO ITS LEADER REMOVED SAYS WHO REMOVED IT, NEVER "LEFT THE HUNT"
//   (lane/farm-removed, backend-architect, 2026-12-04; supabase/migrations/1124-removed-by.sql; docs/design/PARTY_SPEC.md section 5 A,
//   from QA pass 13: a removed hero's end card and the line its account read of it said "Left the hunt").
//
//   node tests/removed-by.mjs            the guard (the replayed chain, the real engine, the real client modules)
//   node tests/removed-by.mjs --mutate   every planted defect must turn its arm red
//
// mutant-anchors: supabase/migrations/1124-removed-by.sql src/shell/widgets/party-leave.js src/shell/party-end-lines.js src/session/hunt-sections.js src/hunt-view/summary-model.js
// mutant-writes-tree: no — a DB mutant is planted in the live body on the replayed chain and put back; a client mutant in a temp copy of src/
//
// ci-step: db-replay-17 | Removed by - a kicked hunter names its leader on its end card and its account's line, both paths
// ci-run: node tests/removed-by.mjs
// ci-run: node tools/mutant-gate.mjs node tests/removed-by.mjs --mutate
//
//   RB-BOTH   BOTH PATHS: a party of three hunts (the real engine); seat 1 presses Leave, then the leader removes seats 1 and 2. Seat 2's session
//             carries the leader (user and slot) beside the leave the kick scheduled; seat 1 kept its own Leave and no remover. The world
//             tick's windows (the browser closed) and a viewer's instants (the hunt viewed) end both `left` and write the same rows; seat 2's
//             `hunt` section (the envelope) names the leader as the leader is called NOW (renamed after the end), the end card
//             (endedSessionOf, buildSummary, reasonWords) and the account's line (whyEnded) say "Removed by <leader>"; seat 1's and the
//             leader's sections carry no key and seat 1 reads "Left the hunt"
//   RB-DIED   a removed hero whose hunt ended any other way (a death before its leave) names nobody: the section has no key
//   RB-WORDS  the client's words on the server's keys: a removal on the card, its forfeit, the seat word, the account's line; a plain
//             leave still reads "Left the hunt"
// Exit: 0 green · 1 a red arm or a missed mutant · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY (PGlite is one backend): the kick and a settle racing on one session serialise on hr_hunt_lock, read from the body.
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict } from './_mutant-verdict.mjs';
import { HARNESS } from './hunt-sessions-settle.mjs';
import { bootReplay } from './schema-replay.mjs';

const { ROOT, UIDS, STRONG, loadEdge, hunter, run, ticksOf, one, inTx, snapshot, canon, firstDiff } = HARNESS;
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 300);
const idem = () => crypto.randomUUID();
const asUser = (db, uid) => db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);

/** The client modules under test, from `base` (the tree, or a mutant's temp copy). */
async function client(base, gen = 0) {
  const u = (p) => pathToFileURL(join(base, p)).href + (gen ? '?gen=' + gen : '');
  return {
    HS: await import(u('src/session/hunt-sections.js')),
    SM: await import(u('src/hunt-view/summary-model.js')),
    PL: await import(u('src/shell/widgets/party-leave.js')),
    AL: await import(u('src/shell/party-end-lines.js')),
  };
}
/** What the end card and the account's line say of the hero whose envelope is `env`. */
function said(C, env) {
  const cs = { read: (k) => env[k] };
  const s = C.SM.endedSessionOf(cs);
  const h = C.HS.huntOf(cs);
  return { card: s ? C.SM.reasonWords(C.SM.buildSummary(s, null, [], null, null, null, null, null), 'Hero') : null, line: h ? C.AL.whyEnded(h) : null };
}

const ARMS = {
  async 'RB-BOTH'(db, M, C) {
    return inTx(db, async () => {
      const p = [];
      const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }, { ...STRONG }] });
      const seat = async (i) => Number(await one(db, 'select seat from public.hunt_party_members where party_id = $1 and user_id = $2 and slot = 0', [h.party, UIDS[i]]));
      const [s1, s2] = [await seat(1), await seat(2)];
      await asUser(db, UIDS[0]);
      await db.query('delete from public.hr_rate_counters');
      const rule = await one(db, 'select public.hr_party_leave_together_set(0, false, $1::uuid)', [idem()]);
      if (!rule || rule.ok !== true) return ['CONTROL: the leader\'s "The rest hunt on" answered ' + js(rule)];
      /* seat 1 presses Leave first */
      await asUser(db, UIDS[1]);
      const lv = await one(db, 'select public.hr_hunt_leave(0, $1::uuid)', [idem()]);
      if (!lv || lv.ok !== true) return ['CONTROL: seat 1\'s Leave answered ' + js(lv)];
      await asUser(db, UIDS[0]);
      for (const s of [s2, s1]) {
        await db.query('delete from public.hr_rate_counters');
        const k = await one(db, 'select public.hr_hunt_party_kick(0, $1, $2::uuid)', [s, idem()]);
        if (!k || k.ok !== true) return ['CONTROL: the kick of seat ' + s + ' answered ' + js(k)];
      }
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
      const flag = async (i) => one(db, "select coalesce(removed_by_user::text || '/' || removed_by_slot, 'none') from public.hunt_sessions where id = $1", [h.sids[i]]);
      if (await flag(2) !== UIDS[0] + '/0') p.push('the removed hunter carries ' + await flag(2) + ', want the leader ' + UIDS[0] + '/0');
      if (await flag(1) !== 'none' || await flag(0) !== 'none') p.push('a hero that left first, or the leader, carries a remover: ' + await flag(1) + ', ' + await flag(0));
      /* both leaves inside the timeline, as PARTY-LEAVE-KICK places them */
      const LEAVE = h.from + 75000;
      await db.query('update public.hunt_sessions set leave_at = to_timestamp($2::double precision / 1000) where id = any($1::uuid[])', [[h.sids[1], h.sids[2]], LEAVE]);
      const env = async (i) => one(db, 'select public.hr_state_of($1, 0)', [UIDS[i]]);
      const lead = await one(db, 'select public.hr_character_name($1, 0)', [UIDS[0]]);
      /* while it leaves, the removed hero's section already names the leader */
      if ((await env(2)).hunt?.removed_by !== lead) p.push('the leaving hero\'s section reads ' + js((await env(2)).hunt?.removed_by) + ', want ' + lead);
      await db.query('savepoint rb');
      const go = async (cuts) => {
        await run(db, M, h.from, cuts, { user: UIDS[0] });
        return { rows: await Promise.all(h.sids.map((sid, i) => snapshot(db, sid, UIDS[i]))), envs: [await env(0), await env(1), await env(2)] };
      };
      const judge = async (path, r) => {
        const ends = r.rows.map((s) => s.session.end_reason || 'open').join();
        if (ends !== 'open,left,left') p.push(path + ': the ends are ' + ends + ', want open,left,left');
        const [e0, e1, e2] = r.envs;
        if (e2.hunt?.removed_by !== lead) p.push(path + ': the removed hero\'s section reads ' + js(e2.hunt?.removed_by) + ', want ' + lead);
        if (e0.hunt && 'removed_by' in e0.hunt || e1.hunt && 'removed_by' in e1.hunt) p.push(path + ': the leader\'s or the leaver\'s section carries removed_by');
        const w2 = said(C, e2), w1 = said(C, e1);
        if (w2.card !== 'Removed by ' + lead || w2.line !== 'Removed by ' + lead) p.push(path + ': the removed hero reads ' + js(w2));
        if (w1.card !== 'Left the hunt' || w1.line !== 'Left the hunt') p.push(path + ': the hero that left reads ' + js(w1));
      };
      const tick = await go(ticksOf(90000, 6 * 60000));
      await judge('the browser closed', tick);
      await db.query('rollback to savepoint rb');
      const viewed = await go((from) => [from + 7001, LEAVE - 1500, LEAVE + 1500, from + 6 * 60000]);
      await judge('the hunt viewed', viewed);
      if (canon(tick.rows) !== canon(viewed.rows)) p.push('viewed and tick wrote different rows ' + firstDiff(canon(tick.rows), canon(viewed.rows)));
      /* the name is read at read time: the leader renamed after the end */
      await db.query("insert into public.character_names (user_id, slot, name, canonical, updated_at) values ($1, 0, 'Bram Renamed', public.hr_canon_display_name('Bram Renamed'), now()) on conflict (user_id, slot) do update set name = excluded.name, canonical = excluded.canonical", [UIDS[0]]);
      const after = said(C, await env(2));
      if (after.card !== 'Removed by Bram Renamed') p.push('after the leader\'s rename the removed hero reads ' + js(after));
      return p;
    });
  },

  async 'RB-DIED'(db, M) {
    return inTx(db, async () => {
      const h = await hunter(db, M, { party: [{ ...STRONG }, { ...STRONG }] });
      const s1 = Number(await one(db, 'select seat from public.hunt_party_members where party_id = $1 and user_id = $2', [h.party, UIDS[1]]));
      await asUser(db, UIDS[0]);
      await db.query('delete from public.hr_rate_counters');
      const k = await one(db, 'select public.hr_hunt_party_kick(0, $1, $2::uuid)', [s1, idem()]);
      await db.query("select set_config('request.jwt.claim.sub', '', true)");
      if (!k || k.ok !== true) return ['CONTROL: the kick answered ' + js(k)];
      if (!(await one(db, 'select public.hr_state_of($1, 0)', [UIDS[1]])).hunt?.removed_by) return ['CONTROL: the leaving hero\'s section names nobody'];
      await db.query("select public.hr_hunt_close($1, 'died', now(), true)", [h.sids[1]]);
      const sec = (await one(db, 'select public.hr_state_of($1, 0)', [UIDS[1]])).hunt;
      return sec && 'removed_by' in sec ? ['a removed hero that died before its leave names its remover: ' + js(sec.removed_by)] : [];
    });
  },

  async 'RB-WORDS'(db, M, C) {
    const p = [];
    const env = (session, extra = {}) => ({ hunt: { session_id: 's1', hunt_id: 'mill_cellar', ended: true, hero: {}, ...extra, session: { id: 's1', hunt: 'mill_cellar', ended_at: '2026-12-04T10:00:00Z', ...session } } });
    const cases = [
      ['a removal', env({ end_reason: 'left' }, { removed_by: 'Bram' }), 'Removed by Bram', 'Removed by Bram'],
      ['a removal the server forfeited', env({ end_reason: 'left', forfeit: true }, { removed_by: 'Bram' }), 'Bram removed you from the hunt. The last few minutes didn\'t count.', 'Removed by Bram'],
      ['a plain leave', env({ end_reason: 'left' }), 'Left the hunt', 'Left the hunt'],
    ];
    for (const [what, e, card, line] of cases) {
      const w = said(C, e);
      if (w.card !== card || w.line !== line) p.push(what + ' reads ' + js(w) + ', want card ' + js(card) + ' and line ' + js(line));
    }
    if (C.PL.seatEndWords('left', 'mill_cellar', 'Bram') !== 'Removed by Bram' || C.PL.seatEndWords('left', 'mill_cellar') !== 'Left the hunt') {
      p.push('a seat\'s end reads ' + js([C.PL.seatEndWords('left', 'mill_cellar', 'Bram'), C.PL.seatEndWords('left', 'mill_cellar')]));
    }
    if (C.SM.endWords('died', false, 'Bram') === 'Removed by Bram') p.push('a death reads as a removal');
    return p;
  },
};

const KICK = 'public.hr_hunt_party_kick(integer,integer,uuid)', SEC = 'public.hr_hunt_section_view(uuid,integer)';
/* planted in the live body on the replayed chain (pg_get_functiondef), then put back */
const DB_MUTANTS = [
  { arm: 'RB-BOTH', fn: KICK, name: 'the kick writes no remover', find: 'removed_by_user = v_uid, removed_by_slot = p_slot where id = v_s.id;', replace: 'removed_by_user = null, removed_by_slot = null where id = v_s.id;' },
  { arm: 'RB-BOTH', fn: KICK, name: 'a hero that pressed Leave first is flagged too', find: '    if v_s.leave_at is null and v_s.change_at is null then\n      -- REMOVED-BY',
    replace: '    update public.hunt_sessions set removed_by_user = v_uid, removed_by_slot = p_slot where id = v_s.id;\n    if v_s.leave_at is null and v_s.change_at is null then\n      -- REMOVED-BY' },
  { arm: 'RB-BOTH', fn: SEC, name: 'the section names the removed hero itself', find: 'public.hr_character_name(s.removed_by_user, s.removed_by_slot)', replace: 'public.hr_character_name(s.user_id, s.slot)' },
  { arm: 'RB-BOTH', fn: SEC, name: 'every section carries the key', find: "then jsonb_build_object('removed_by', public.hr_character_name(s.removed_by_user, s.removed_by_slot)) else '{}'::jsonb end;",
    replace: "then jsonb_build_object('removed_by', public.hr_character_name(s.removed_by_user, s.removed_by_slot)) else jsonb_build_object('removed_by', null) end;" },
  { arm: 'RB-DIED', fn: SEC, name: 'a death names the remover', find: "(s.ended_at is null or s.end_reason = 'left')", replace: 'true' },
];
/* planted in a temp copy of src/ */
const CLIENT_MUTANTS = [
  ['RB-WORDS', 'src/shell/widgets/party-leave.js', "return by ? t('party.seat_removed', { name: by }) : t('party.seat_left');", "return t('party.seat_left');"],
  ['RB-WORDS', 'src/shell/party-end-lines.js', 'seatEndWords(h.endReason, h.huntId, h.removedBy)', 'seatEndWords(h.endReason, h.huntId)'],
  ['RB-WORDS', 'src/session/hunt-sections.js', 'removedBy: str(h.removed_by) ? h.removed_by.trim().slice(0, 40) || null : null,', 'removedBy: null,'],
  ['RB-WORDS', 'src/hunt-view/summary-model.js', "removedBy: typeof h.removed_by === 'string' && h.removed_by.trim() ? h.removed_by.trim().slice(0, 40) : null,", 'removedBy: null,'],
  ['RB-WORDS', 'src/hunt-view/summary-model.js', "if (typeof by === 'string' && by && reason === 'left') return", 'if (false) return'],
  ['RB-WORDS', 'src/hunt-view/summary-model.js', "t(forfeit === true ? 'summary.forfeit_removed' : 'summary.end_removed', { name: by })", "t('summary.end_removed', { name: by })"],
  ['RB-WORDS', 'src/hunt-view/summary-model.js', "by: s.by || (s.reason === 'left' && s.removedBy) || null,", 'by: s.by || null,'],
];

async function play(db, M, C, name) {
  try { return await ARMS[name](db, M, C); }
  catch (e) { if (e.harness) throw e; return ['threw: ' + String(e.message).split('\n')[0].slice(0, 300)]; }
}

async function main() {
  let db, M, C;
  try { ({ db } = await bootReplay()); M = await loadEdge(ROOT); C = await client(ROOT); }
  catch (e) { console.error('removed-by: HARNESS ' + String(e.message).split('\n')[0]); process.exit(2); }
  try {
    if (!process.argv.includes('--mutate')) {
      let red = 0;
      for (const name of Object.keys(ARMS)) {
        const p = await play(db, M, C, name); red += p.length ? 1 : 0;
        console.log((p.length ? '✗ ' : '✓ ') + name + (p.length ? ': ' + p.join(' | ') : ''));
      }
      console.log('removed-by: ' + (red ? red + ' arm(s) RED' : 'green'));
      process.exit(red ? 1 : 0);
    }
    let bad = 0;
    const green = new Map();
    const control = async (arm) => {
      if (!green.has(arm)) { const c = await play(db, M, C, arm); green.set(arm, c.length === 0); if (c.length) console.log('✗ ' + arm + ' is red with no mutant: ' + c[0]); }
      return green.get(arm);
    };
    for (const m of DB_MUTANTS) {
      if (!(await control(m.arm))) { bad++; continue; }
      const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).replace(/\r/g, '');
      if (def.split(m.find).length !== 2) { bad++; console.log('✗ anchor not found once: ' + m.name); continue; }
      await db.exec(def.replace(m.find, () => m.replace));
      let v;
      try { v = await caseVerdict(() => play(db, M, C, m.arm), m.arm); } finally { await db.exec(def); }
      const miss = caseMiss(m.name, m.arm, v);
      bad += miss ? 1 : 0;
      console.log(miss ? '✗ ' + miss : '  caught  ' + m.arm + ': ' + m.name + ' (' + v.why.slice(0, 110) + ')');
    }
    let gen = 0;
    for (const [arm, file, from, to] of CLIENT_MUTANTS) {
      if (!(await control(arm))) { bad++; continue; }
      const dir = mkdtempSync(join(tmpdir(), 'removed-by-'));
      try {
        cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
        const f = join(dir, file);
        const src = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
        if (src.split(from).length !== 2) { bad++; console.log('✗ anchor not found once: ' + file + ': ' + from.slice(0, 60)); continue; }
        writeFileSync(f, src.replace(from, () => to));
        const MC = await client(dir, ++gen);
        const v = await caseVerdict(() => play(db, M, MC, arm), arm);
        const miss = caseMiss(file + ': ' + from.slice(0, 50), arm, v);
        bad += miss ? 1 : 0;
        console.log(miss ? '✗ ' + miss : '  caught  ' + arm + ': ' + file + ' (' + v.why.slice(0, 110) + ')');
      } finally { rmSync(dir, { recursive: true, force: true }); }
    }
    const total = DB_MUTANTS.length + CLIENT_MUTANTS.length;
    console.log('removed-by --mutate: ' + (bad ? bad + ' failure(s)' : 'all ' + total + ' caught'));
    process.exit(bad ? 1 : 0);
  } catch (e) { console.error('removed-by: HARNESS ' + String(e.stack || e.message).slice(0, 400)); process.exit(2); }
}
if (isMain(import.meta.url)) await main();
