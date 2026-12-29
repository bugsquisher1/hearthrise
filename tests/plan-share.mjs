#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/plan-share.mjs — SHARE PLAN: A CODE MADE ON ONE ACCOUNT REBUILDS THE PLAN ON A SECOND, A TAMPERED CODE IS REFUSED
//   (lane/wn-sh SH, 2026-11-26; docs/design/redesign/20-v030-the-roads.md band 5 "A code pasted on a second account rebuilds the plan").
//   src/core/plan-code.js (the code), src/session/plan-share.js (the hero's side: its plan, the editor, the press), src/session/
//   talent-intents.js saveBuild (hr_talent_build_save), src/shell/windows/plan-share.js (the window's words).
//
//   node tests/plan-share.mjs            the guard (the replayed chain for SH-PASTE, the real client modules)
//   node tests/plan-share.mjs --mutate   every planted defect (in a temp copy of src) must turn its arm red
//
// mutant-anchors: src/core/plan-code.js src/session/plan-share.js src/session/talent-intents.js src/shell/windows/plan-share.js src/styles/windows.css
// ci-step: db-replay | Share plan - a code made on one account rebuilt on a second, a tampered code refused
// ci-run: node tests/plan-share.mjs
// ci-run: node tools/mutant-gate.mjs node tests/plan-share.mjs --mutate
//
//   SH-ROUND   every weapon type's own auto-spent build at Levels 2, 10, 40 and 200, and builds by hand (three Roads, two Vows, both Talents at a
//              choice, Bonus Ranks), with every ground, stance and line, come back from their code exactly; a code holds
//              no gold, count or price beside a Road's steps, its Bonus Ranks and the Hearth's ranks, and nothing a decode would refuse
//   SH-TAMPER  a code changed by hand is refused, never half-read: one character changed (code_damaged), a re-sealed code naming an unknown
//              ground, stance, weapon type, Road, Talent or attribute, a Road of another weapon type, a build no Level could learn, a count
//              past the end, anything said twice or left over, an older version, an overlong paste; whitespace a chat line wrapped in is
//              dropped; the window says each refusal in a genre label, never the code word
//   SH-PASTE   THE TWO ACCOUNTS, the real chain (PGlite), the Talents switch on in the rolled-back fixture: account A's Level 40 hero holds a
//              plan (Muster Barrows, Bold, If one falls: Hunt on) and the Talents it learned, through the real RPCs; its real
//              CharacterSession makes the code. Account B's fresh Level 1 hero pastes it: the editor lists the changes, Use this plan sends
//              ONLY B's own intents (hr_hero_plan_set, hr_hunt_depth_limit_set, hr_company_line_set, hr_talent_build_save, each naming B's slot
//              under B's token), and a reload of B reads the plan back from the server, with A's build in B's Saved Builds. A's rows are
//              untouched, B learned nothing (a shared build is saved, never learned), a second press sends nothing, and the same code pasted
//              again after a reload saves no second copy
//   SH-REFUSED a tampered paste sends nothing: no draft, no RPC
//   SH-LOOK    the code boxes are as tall as the code (field-sizing: content, rows 2 as the fallback), never resizable wells (visual read
//              2026-11-26: a one-line code sat in a 72 px box with a resize grip)
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { planted } from './_pure-guard.mjs';

const MUTATE = process.argv.includes('--mutate');
const imp = (base, f) => import(pathToFileURL(join(base, f)).href);
const idem = () => crypto.randomUUID();
const U = (n) => `000000c0-0000-4000-8000-0000000cb${String(n).padStart(3, '0')}`;
const GROUND = 'muster_barrows';

/* As PostgREST calls it: the JWT subject set, `set role authenticated`, the rate counters cleared (a fixture presses faster than a hand). */
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.query('savepoint as_call');
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; await db.query('release savepoint as_call'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint as_call'); throw e; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const one = async (db, sql, params) => { const r = (await db.query(sql, params)).rows[0]; return r ? Object.values(r)[0] : undefined; };
const call = (db, uid, name, args) => {
  const keys = Object.keys(args);
  return as(db, uid, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`,
    keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
};
/* One account's server link as the client sees it: every RPC under that account's token, each one written down. */
function serverFor(db, uid, log) {
  return {
    rpc: async (name, args) => { log.push({ uid, name, args }); return { ok: true, status: 200, body: await call(db, uid, name, args), closed: false }; },
    accrue: async () => ({ ok: false, status: 0, error: 'network' }),
  };
}
async function hero(db, uid, name) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'plan-share') on conflict (user_id) do nothing", [uid]);
  const c = await as(db, uid, 'select public.hr_create_character(0)', []);
  if (!c || c.ok !== true) throw Object.assign(new Error('hr_create_character refused: ' + JSON.stringify(c)), { harness: true });
  const nm = await as(db, uid, 'select public.hr_character_name_set(0, $1, $2::uuid)', [name, idem()]);
  if (!nm || nm.ok !== true) throw Object.assign(new Error('naming refused: ' + JSON.stringify(nm)), { harness: true });
}
const ok = (r, what) => { if (!r || r.ok !== true) throw Object.assign(new Error(what + ' refused: ' + JSON.stringify(r).slice(0, 200)), { harness: true }); return r; };

/* Re-seal a hand-edited payload, as a forger would (the check is no seal): only the decode's own catalogue checks stand. */
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).padStart(7, '0'); };
const seal = (payload, v = 2) => 'HR' + v + '-' + btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') + '-' + fnv(payload);
const payloadOf = (code) => atob(code.split('-')[1].replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (code.split('-')[1].length % 4)) % 4));

/* A Road walked `n` steps with a Talent at each choice it reaches (`at`: which one). */
const walked = (r, n, at = 0) => ({ steps: { [r.id]: n }, picks: Object.fromEntries([['c1', 4], ['c2', 8]].filter(([, s]) => n >= s).map(([c]) => [r.id + '.' + c, r[c][at].id])) });
const join2 = (...l) => ({ steps: Object.assign({}, ...l.map((x) => x.steps)), picks: Object.assign({}, ...l.map((x) => x.picks)) });
const roadsLib = async (base) => { const T = await imp(base, 'src/core/roads.js'), R = await imp(base, 'src/data/roads.js');
  return { T, R, weapons: [...new Set(R.ROADS.map((r) => r.weapon))], of: (w) => R.ROADS.filter((r) => r.weapon === w), auto: (w, L) => T.autoSpend(T.cleanBuild({ weapon: w, follow: R.FIRST_ROAD[w] }), L) }; };
/* What a build says, whatever order its parts stand in: the Road to follow and the Favored Enemy are the hero's own, never the code's. */
const says = (b) => (b ? JSON.stringify([b.weapon, sorted(b.steps), sorted(b.picks), [...b.both].sort(), sorted(b.bonus), sorted(b.hearth)]) : 'none');

const ARMS = {
  'SH-ROUND': async (base) => {
    const p = [];
    const C = await imp(base, 'src/core/plan-code.js'), { T, R, weapons, of, auto } = await roadsLib(base);
    const { OPEN_HUNTS } = await imp(base, 'src/data/hunts.js'), { DEPTH_LIMIT } = await imp(base, 'src/data/danger.js');
    const limits = [DEPTH_LIMIT.min, 25, 35, DEPTH_LIMIT.max], cases = [];
    if (weapons.length !== 11) p.push('the table holds ' + weapons.length + ' weapon types, not 11');
    for (const w of weapons) {
      for (const L of [2, 10, 40, 200]) cases.push([`${w} L${L}`, auto(w, L)]);
      const [a, b, c] = of(w);
      cases.push([`${w} three Roads`, T.cleanBuild({ weapon: w, ...join2(walked(a, 11, 1), walked(b, 7), walked(c, 4, 1)), hearth: { [R.HEARTH[5].id]: 3 } })]);
      cases.push([`${w} two Vows, both Talents, Bonus Ranks`, T.cleanBuild({ weapon: w, ...join2(walked(a, 12), walked(b, 12, 1), walked(c, 7)), both: [a.id + '.c1', b.id + '.c2'], bonus: { [a.id]: 12, [b.id]: 3 }, hearth: Object.fromEntries(R.HEARTH.slice(0, 3).map((h, i) => [h.id, i ? 10 : 14])) })]);
    }
    for (const [i, [name, build]] of cases.entries()) {
      const wrong = T.buildProblems(build, T.PLAN_LEVEL);
      if (wrong.length) { p.push(`HARNESS: ${name} is not a build: ${JSON.stringify(wrong).slice(0, 120)}`); continue; }
      const plan = { ground: OPEN_HUNTS[i % OPEN_HUNTS.length].id, limit: limits[i % limits.length],
        lines: { wear_upgrades: i % 2 ? 'on' : 'off', if_one_falls: i % 3 ? 'hunt_on' : 'all_home' }, build };
      const code = C.encodePlanCode(plan), back = code ? C.decodePlanCode(code) : { ok: false, error: 'no code' };
      if (!back.ok) { p.push(`${name}: its own code is refused (${back.error})`); continue; }
      if (back.plan.ground !== plan.ground || back.plan.limit !== plan.limit || back.plan.lines.wear_upgrades !== plan.lines.wear_upgrades
        || back.plan.lines.if_one_falls !== plan.lines.if_one_falls) p.push(`${name}: the plan lines came back as ${JSON.stringify(back.plan).slice(0, 160)}`);
      if (says(back.plan.build) !== says(Object.keys(build.steps).length ? build : null)) p.push(`${name}: the build came back as ${says(back.plan.build).slice(0, 160)}`);
      if (code.length > C.CODE.maxChars) p.push(`${name}: its code is ${code.length} characters, past what a paste may hold`);
      /* the Depth Limit is the one count of the plan's own */
    if (/\d/.test(payloadOf(code).replace(/;d=\d+(?=;)/, '').replace(/[:.]\d{1,3}(?=[:,/]|$)/g, '').replace(/[a-z_]+\d[a-z0-9_]*/g, ''))) p.push(`${name}: a number that is no Depth Limit, step, Bonus Rank or attribute rank: ${payloadOf(code).slice(0, 120)}`);
    }
    /* never a code for nothing, and a part the catalogue does not hold is left out rather than carried */
    if (C.encodePlanCode({}) !== null) p.push('an empty plan made a code');
    const [r1, r2, r3] = of(weapons[0]), partial = C.encodePlanCode({ ground: 'no_such_ground', limit: 1000, build: { weapon: weapons[0], ...join2(walked(r1, 9), walked(r2, 9), walked(r3, 9)) } });
    if (partial !== null) p.push('a plan of unknown words and a build no Level could learn made a code: ' + partial);
    return p;
  },

  'SH-TAMPER': async (base) => {
    const p = [];
    const C = await imp(base, 'src/core/plan-code.js'), { T, R, weapons, of, auto } = await roadsLib(base);
    const w = weapons[0], build = auto(w, 40), code = C.encodePlanCode({ ground: GROUND, limit: 35, lines: { if_one_falls: 'all_home' }, build });
    const pay = payloadOf(code), [r1, r2, r3] = of(w), other = of(weapons[1])[0];
    const refused = (what, c, want) => { const r = C.decodePlanCode(c); if (r.ok || r.error !== want) p.push(`${what}: ${r.ok ? 'read as a plan' : r.error} (want ${want})`); };
    const b = (...groups) => seal('b=' + [w, ...groups].join('/')), one = (r, n) => [r.id, n, ...(n >= 4 ? [r.c1[0].id] : []), ...(n >= 8 ? [r.c2[0].id] : [])].join(':');
    const reads = (what, c) => { const r = C.decodePlanCode(c); if (!r.ok) p.push(`HARNESS: ${what} should read, and is ${r.error}`); };
    const mid = code.length >> 1;
    refused('the check changed', code.slice(0, -1) + (code.endsWith('0') ? '1' : '0'), 'code_damaged');
    /* one character of the payload changed: refused, damaged or unreadable, never read */
    for (const at of [mid, 6, code.length - 12]) {
      const c2 = code.slice(0, at) + (code[at] === 'A' ? 'B' : 'A') + code.slice(at + 1), r2 = C.decodePlanCode(c2);
      if (r2.ok || !['code_damaged', 'code_bad'].includes(r2.error)) p.push('a payload character changed at ' + at + ': ' + (r2.ok ? 'read as a plan' : r2.error));
    }
    refused('cut off', code.slice(0, -3), 'code_bad');
    refused('an unknown ground', seal(pay.replace('g=' + GROUND, 'g=no_such_ground')), 'unknown_ground');
    refused('a staged or training ground', seal(pay.replace('g=' + GROUND, 'g=training_yard_melee')), 'unknown_ground');
    for (const n of ['19', '101', '3x', '-35']) refused('a Depth Limit of ' + n, seal(pay.replace('d=35', 'd=' + n)), 'unknown_limit');
    /* a code from before the one Depth rule names a Risk: the rest of it is still read */
    { const r = C.decodePlanCode(seal(pay.replace('d=35', 'r=bold'))); if (!r.ok || r.plan.limit !== null || r.plan.ground !== GROUND) p.push('an older code that names a Risk reads ' + JSON.stringify(r).slice(0, 160)); }
    /* the build: a good one of each shape reads, and each fault beside it does not */
    reads('one Road', b(one(r1, 12), 'hearth:' + r1.hearth[0] + '.10'));
    reads('Bonus Ranks', b(one(r1, 12) + ':3'));
    refused('an unknown weapon type', seal(('b=' + [w, one(r1, 3)].join('/')).replace(w, 'spoon')), 'unknown_talent');
    refused('no Road at all', b('hearth:' + r1.hearth[0] + '.1'), 'unknown_talent');
    refused('an unknown Road', b(one(r1, 3), 'fortune:9'), 'unknown_talent');
    refused("another weapon type's Road", b(one(other, 3)), 'unknown_talent');
    refused('an unknown Talent', b(r1.id + ':5:free_gold'), 'unknown_talent');
    refused("another choice's Talent", b(r1.id + ':5:' + r1.c2[0].id), 'unknown_talent');
    refused('a choice left open', b(r1.id + ':5'), 'unknown_talent');
    refused('one Talent named twice', b(r1.id + ':5:' + r1.c1[0].id + '+' + r1.c1[0].id), 'unknown_talent');
    refused('an unknown attribute', b(one(r1, 3), 'hearth:gold.9'), 'unknown_talent');
    refused('more Roads than any Level can learn', b(one(r1, 9), one(r2, 9), one(r3, 9)), 'bad_build');
    refused('steps past the last', b(one(r1, 13)), 'code_bad');
    refused('no steps', b(r1.id + ':0'), 'code_bad');
    refused('Bonus Ranks before the last rank', b(one(r1, 9) + ':3'), 'code_bad');
    refused('Bonus Ranks past any count', b(one(r1, 12) + ':99999'), 'code_bad');
    refused('something after a Road', b(one(r1, 12) + ':3:4'), 'code_bad');
    refused('one Road twice', b(one(r1, 3), one(r1, 5)), 'code_bad');
    refused('one attribute twice', b(one(r1, 3), 'hearth:' + r1.hearth[0] + '.1,' + r1.hearth[0] + '.9'), 'code_bad');
    refused('a rank that is no number', b(one(r1, 3), 'hearth:' + r1.hearth[0] + '.-9'), 'code_bad');
    refused('a bare key', seal('g'), 'code_bad');
    refused('a repeated key', seal('d=35;d=25'), 'code_bad');
    refused('an unknown key', seal('gold=999999'), 'code_bad');
    refused('an older version', seal(pay, 1), 'code_version');
    refused('an overlong paste', 'HR2-' + 'A'.repeat(C.CODE.maxChars) + '-0000000', 'code_long');
    refused('nothing', '   ', 'code_empty');
    refused('not a code', 'give me 1000 gold', 'code_bad');
    /* a code wrapped across lines by a chat window still reads */
    const wrapped = code.match(/.{1,40}/g).join('\n  ');
    if (!C.decodePlanCode(wrapped).ok) p.push('a code wrapped over lines is refused');
    /* every refusal has a label in the window's words (src/data/text/share.js), plain genre words */
    const { t } = await imp(base, 'src/render/player-text.js');
    for (const e of C.CODE_ERRORS) { const w2 = t('share.err_' + e); if (!w2 || /[;—:]/.test(w2) || w2.includes('_')) p.push(`refusal ${e} reads "${w2}"`); }
    return p;
  },

  'SH-PASTE': async (base, db) => {
    const p = [];
    const { CharacterSession } = await imp(base, 'src/session/character-session.js');
    const S = await imp(base, 'src/session/plan-share.js'), C = await imp(base, 'src/core/plan-code.js'), { T, weapons, auto } = await roadsLib(base);
    const A = U(1), B = U(2);
    await db.query('update public.hr_hunt_config set enabled = true where id');
    await db.query('update public.hr_talent_config set live = true where id');
    await hero(db, A, 'Sharer');
    await hero(db, B, 'Paster');
    /* A's plan and its Talents, through A's own RPCs at Level 40 */
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level(40), talent_auto = false where user_id = $1 and slot = 0', [A]);
    const hand = (await one(db, 'select public.hr_talents_view($1, 0)', [A])).hand, learned = weapons.includes(hand) ? auto(hand, 40) : null;
    if (!learned) throw Object.assign(new Error('A holds no weapon type: ' + hand), { harness: true });
    ok(await call(db, A, 'hr_hero_plan_set', { p_slot: 0, p_hunt: GROUND, p_idem: idem() }), 'A plan ground');
    ok(await call(db, A, 'hr_hunt_depth_limit_set', { p_slot: 0, p_limit: 35, p_idem: idem() }), 'A Depth Limit');
    /* the line B does not hold: an unsaid company reads all_home (1111-party-home-together.sql), so A's says hunt_on */
    ok(await call(db, A, 'hr_company_line_set', { p_line: 'if_one_falls', p_value: 'hunt_on', p_idem: idem() }), 'A line');
    ok(await call(db, A, 'hr_talent_learn', { p_slot: 0, p_weapon: hand, p_build: { steps: learned.steps, picks: learned.picks, both: learned.both, bonus: learned.bonus }, p_hearth: learned.hearth, p_favored: null, p_idem: idem() }), 'A learned Talents');
    const aRows = async () => JSON.stringify(await one(db, `select jsonb_build_object('t', (select jsonb_agg(to_jsonb(x) - 'updated_at') from public.hero_talents x where user_id = $1),
      'b', (select jsonb_agg(to_jsonb(b)) from public.hero_talent_builds b where user_id = $1),
      'p', (select jsonb_agg(to_jsonb(s) - 'updated_at') from public.player_state s where user_id = $1))`, [A]));
    const aBefore = await aRows();

    const log = [];
    const sess = (uid) => new CharacterSession({ slot: 0, uid, server: serverFor(db, uid, log), viewed: true, setTimer: () => 0, clearTimer: () => {}, now: () => Date.now() });
    const csA = sess(A);
    await csA.load();
    if (csA.status !== 'ready') throw Object.assign(new Error('A did not load: ' + csA.status), { harness: true });
    const code = S.shareCodeOf(csA);
    csA.close?.();
    const read = code ? C.decodePlanCode(code) : { ok: false, error: 'no code' };
    if (!read.ok) { p.push('A\'s own code is refused: ' + read.error); return p; }
    if (read.plan.ground !== GROUND || read.plan.limit !== 35 || read.plan.lines.if_one_falls !== 'hunt_on') p.push('A\'s code holds ' + JSON.stringify(read.plan).slice(0, 200));
    if (says(read.plan.build) !== says(learned)) p.push('A\'s code does not hold what it learned: ' + says(read.plan.build).slice(0, 160));

    const bTalents = () => one(db, "select coalesce((select t.weapons::text || t.hearth::text from public.hero_talents t where user_id = $1 and slot = 0), 'none')", [B]);
    const bSaved = async () => (ok(await call(db, B, 'hr_talent_builds', { p_slot: 0 }), 'B saved builds')).builds;
    const bBefore = await bTalents();
    const csB = sess(B);
    await csB.load();
    if (csB.status !== 'ready') throw Object.assign(new Error('B did not load: ' + csB.status), { harness: true });
    const account = { server: serverFor(db, B, log), characters: () => [csB] };
    const rows = S.planChanges(csB, read.plan);
    const want = ['ground', 'limit', 'if_one_falls', 'build'];
    const sends = rows.filter((r) => r.state === 'send').map((r) => r.part);
    if (JSON.stringify(sends) !== JSON.stringify(want)) p.push('the editor would send ' + JSON.stringify(sends) + ', not ' + JSON.stringify(want) + ': ' + JSON.stringify(rows).slice(0, 300));
    const build = rows.find((r) => r.part === 'build');
    if (build && !(build.to.level > build.from)) p.push('the editor does not see the build is past B\'s Level: ' + JSON.stringify({ needs: build.to.level, level: build.from }));
    log.length = 0;
    const r = await S.usePlan(account, csB, read.plan);
    if (!r.ok || r.sent !== 4) p.push('Use this plan: ' + JSON.stringify(r));
    const verbs = log.filter((l) => l.name !== 'hr_load' && l.name !== 'hr_state_of').map((l) => l.name);
    if (JSON.stringify(verbs) !== JSON.stringify(['hr_hero_plan_set', 'hr_hunt_depth_limit_set', 'hr_company_line_set', 'hr_talent_build_save'])) p.push('the press sent ' + JSON.stringify(verbs));
    if (log.some((l) => l.uid !== B || (Object.prototype.hasOwnProperty.call(l.args, 'p_slot') && l.args.p_slot !== 0))) p.push('a call left B\'s own token or slot');
    if (log.some((l) => JSON.stringify(l.args).includes(A))) p.push('a call named account A');
    /* a second press in the same window: nothing left to send, the build it saved included */
    if (S.planChanges(csB, read.plan, r.kept).some((x) => x.state !== (x.part === 'build' ? 'kept' : 'same'))) p.push('the editor still lists a change after the press: ' + JSON.stringify(S.planChanges(csB, read.plan, r.kept).map((x) => [x.part, x.state])));
    csB.close?.();
    /* THE RELOAD: a fresh session for B reads the plan back from the server */
    const csB2 = sess(B);
    await csB2.load();
    const backCode = S.shareCodeOf(csB2), backRead = backCode ? C.decodePlanCode(backCode) : { ok: false };
    const back = backRead.ok ? backRead.plan : { lines: {} };
    if (back.ground !== GROUND || back.limit !== 35 || back.lines.if_one_falls !== 'hunt_on') p.push('B after a reload holds ' + JSON.stringify(back).slice(0, 200));
    const kept = await bSaved();
    if (kept.length !== 1 || kept[0].used || kept[0].active || says(T.cleanBuild({ ...kept[0].build, weapon: kept[0].weapon, hearth: kept[0].hearth })) !== says(learned)) p.push('B\'s Saved Builds hold ' + JSON.stringify(kept).slice(0, 240));
    if (await bTalents() !== bBefore) p.push('the paste taught B something (a shared build is saved, never learned)');
    if (await aRows() !== aBefore) p.push('account A\'s rows moved when B pasted its code');
    /* the same code pasted again after the reload: the plan is B's already, and its build is not saved twice */
    log.length = 0;
    const again = await S.usePlan({ server: serverFor(db, B, log), characters: () => [csB2] }, csB2, read.plan);
    if (!again.ok || log.some((x) => !['hr_talent_build_save', 'hr_load', 'hr_state_of'].includes(x.name))) p.push('the same code again sent ' + JSON.stringify(log.map((x) => x.name)) + ' ' + JSON.stringify(again));
    if ((await bSaved()).length !== 1) p.push('the same code again saved a second copy of its build');
    csB2.close?.();
    return p;
  },

  'SH-LOOK': async (base) => {
    const p = [];
    const css = readFileSync(join(base, 'src/styles/windows.css'), 'utf8'), js = readFileSync(join(base, 'src/shell/windows/plan-share.js'), 'utf8');
    const i = css.indexOf('.hps-code, .hps-paste {'), rule = i < 0 ? '' : css.slice(i, css.indexOf('}', i));
    if (!/field-sizing:\s*content/.test(rule)) p.push('the code boxes do not size to the code: ' + rule.replace(/\s+/g, ' '));
    if (!/resize:\s*none/.test(rule)) p.push('the code boxes can be dragged taller');
    const rowsOf = (cls) => (js.match(new RegExp('<textarea class="' + cls + '"[^>]*?rows="(\\d+)"')) || [])[1];
    for (const cls of ['hps-code', 'hps-paste']) if (rowsOf(cls) !== '2') p.push(cls + ' falls back to ' + rowsOf(cls) + ' rows, not 2');
    return p;
  },
  'SH-REFUSED': async (base) => {
    const p = [];
    const S = await imp(base, 'src/session/plan-share.js'), C = await imp(base, 'src/core/plan-code.js');
    const code = C.encodePlanCode({ ground: GROUND, limit: 35 });
    const forged = seal(payloadOf(code).replace('g=' + GROUND, 'g=another_players_ground'));
    const r = C.decodePlanCode(forged);
    if (r.ok) p.push('a forged code read as a plan');
    const log = [];
    const cs = { slot: 0, status: 'ready', read: () => undefined };
    const out = await S.usePlan({ server: { rpc: async (n) => { log.push(n); return { ok: false }; } }, characters: () => [cs] }, cs, r.ok ? r.plan : null);
    if (log.length || !out.ok || out.sent !== 0) p.push('a refused paste sent ' + JSON.stringify(log));
    if (S.planChanges(cs, null).length) p.push('a refused paste left rows in the editor');
    return p;
  },
};
function sorted(o) { return o ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))) : null; }

async function runArms(base, db) {
  const out = [];
  for (const [name, fn] of Object.entries(ARMS)) {
    await db.query('begin');
    let problems;
    try { problems = await fn(base, db); } catch (e) { problems = [(e.harness ? 'HARNESS: ' : 'THREW: ') + String(e.message).slice(0, 300)]; }
    finally { await db.query('rollback'); }
    out.push({ name, problems });
  }
  return out;
}

const src = (f) => readFileSync(join(ROOT, f), 'utf8');
const swap = (f, from, to) => { const s = src(f); if (s.split(from).length !== 2) throw new Error(`mutant anchor not found once in ${f}: ${from.slice(0, 60)}`); return { [f]: s.replace(from, to) }; };
const MUTANTS = [
  { arm: 'SH-TAMPER', why: 'the check is not read: a changed code half-reads', over: () => swap('src/core/plan-code.js', "if (check(payload) !== m[3]) return { ok: false, error: 'code_damaged' };", '') },
  { arm: 'SH-TAMPER', why: 'any ground id is taken', over: () => swap('src/core/plan-code.js', "if (!GROUNDS.has(v)) return { ok: false, error: 'unknown_ground' };", '') },
  { arm: 'SH-TAMPER', why: 'an unknown Road is dropped, not refused', over: () => swap('src/core/plan-code.js', "if (!r || r.weapon !== weapon) return { error: 'unknown_talent' };", 'if (!r || r.weapon !== weapon) continue;') },
  { arm: 'SH-TAMPER', why: 'an unknown Talent is dropped, not refused', over: () => swap('src/core/plan-code.js', ' || !took.every((x) => r[c].some((o) => o.id === x))', '') },
  { arm: 'SH-TAMPER', why: 'any count of steps is taken', over: () => swap('src/core/plan-code.js', ' || Number(parts[0]) > STEPS.length', '') },
  { arm: 'SH-TAMPER', why: 'the build is not checked whole', over: () => swap('src/core/plan-code.js', "buildProblems(build, PLAN_LEVEL).length ? { error: 'bad_build' } : { build }", '{ build }') },
  { arm: 'SH-ROUND', why: 'the build is left out of the code', over: () => swap('src/core/plan-code.js', "f.push('b=' + buildText(b));", 'f.push();') },
  { arm: 'SH-ROUND', why: 'the Bonus Ranks are left out of the code', over: () => swap('src/core/plan-code.js', "picked(id, 'c2'), b.bonus[id]]", "picked(id, 'c2')]") },
  { arm: 'SH-ROUND', why: 'a choice that keeps both Talents is written as one', over: () => swap('src/core/plan-code.js', 'return b.both.includes(k) ?', 'return false ?') },
  { arm: 'SH-PASTE', why: 'the press sends nothing', over: () => swap('src/session/plan-share.js', "if (!row || row.state !== 'send') continue;", 'continue;') },
  { arm: 'SH-PASTE', why: 'the code leaves out what the hero learned', over: () => swap('src/session/plan-share.js', 'build: build && Object.keys(build.steps).length ? build : null,', 'build: null,') },
  { arm: 'SH-PASTE', why: 'a second press saves the build again', over: () => swap('src/session/plan-share.js', "if (part === 'build') kept = plan.build;", '') },
  { arm: 'SH-PASTE', why: 'the press learns the build instead of saving it', over: () => swap('src/session/talent-intents.js', "account.server.rpc('hr_talent_build_save', { p_slot: cs.slot, p_id: id, p_name: name, p_weapon: id === null ? o.weapon : null,\n    p_build: build ? sent(build) : null, p_hearth: build ? build.hearth : null, p_idem: newIdem() })",
    "account.server.rpc('hr_talent_auto_set', { p_slot: cs.slot, p_weapon: o.weapon, p_road: Object.keys(build.steps)[0], p_idem: newIdem() })") },
  { arm: 'SH-LOOK', why: 'the code box is a resizable well again', over: () => swap('src/styles/windows.css', 'field-sizing: content; resize: none;', 'resize: vertical;') },
  { arm: 'SH-LOOK', why: 'the code box falls back to three rows', over: () => swap('src/shell/windows/plan-share.js', '<textarea class="hps-code" rows="2"', '<textarea class="hps-code" rows="3"') },
  { arm: 'SH-REFUSED', why: 'a refused paste still sends the last plan', over: () => swap('src/session/plan-share.js', '  if (!plan) return [];\n', "  if (!plan) plan = { ground: 'mill_cellar', lines: {} };\n") },
];

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 400)); process.exit(2); }
  if (!MUTATE) {
    const out = await runArms(ROOT, db);
    let red = 0;
    for (const { name, problems } of out) {
      if (problems.some((x) => x.startsWith('HARNESS'))) { console.error(`✗ ${name}: ${problems.join(' | ')}`); process.exit(2); }
      console.log(`${problems.length ? '✗' : '✓'} ${name}${problems.length ? ': ' + problems.join(' | ') : ''}`);
      red += problems.length ? 1 : 0;
    }
    console.log(red ? `plan-share: ${red} arm(s) red` : `plan-share: ${out.length} arms green`);
    process.exit(red ? 1 : 0);
  }
  const CONTROL = !!process.env.HR_MUTANT_CONTROL;
  console.log(`[mutants] ${MUTANTS.length}`);
  let escaped = 0;
  for (const [i, m] of MUTANTS.entries()) {
    let caught = false, note = '';
    try {
      const out = await planted(CONTROL ? {} : m.over(), (base) => runArms(base, db));
      const mine = out.find((o) => o.name === m.arm);
      caught = !!(mine && mine.problems.length && !mine.problems.some((x) => x.startsWith('HARNESS')));
      note = mine ? mine.problems.join(' | ').slice(0, 140) : 'no such arm';
    } catch (e) { note = 'PLANT FAILED: ' + String(e.message).slice(0, 140); }
    console.log(`[mutant] SH${i + 1} ${caught ? 'caught' : 'survived'}`);
    console.log(`${caught ? '✓ caught' : '✗ ESCAPED'}  ${m.arm}  ${m.why}${caught ? '' : '  (' + note + ')'}`);
    if (!caught) escaped++;
  }
  console.log(escaped ? `plan-share --mutate: ${escaped} mutant(s) escaped` : `plan-share --mutate: all ${MUTANTS.length} mutants caught`);
  process.exit(escaped ? 1 : 0);
}
await main();
