#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hero-rename-client.mjs — THE CLIENT HALF OF A PAID NAME CHANGE
// (Tyler 2026-10-22; server: supabase/migrations/2026-12-04-hero-rename.sql).
//
//   node tests/hero-rename-client.mjs            the rules
//   node tests/hero-rename-client.mjs --mutate   every planted defect must turn a rule RED
//
// mutant-anchors: src/session/character-session.js src/session/item-sections.js src/session/refusal.js src/shell/intent-words.js src/session/name-intents.js src/shell/windows/characters.js
//
// Node, no browser: a fake server link records every RPC.
//   RC-1  renameHero sends ONE hr_hero_rename naming the slot, the cleaned name,
//         the QUOTED price and a fresh key, nothing else, then re-reads the hero
//   RC-2  it sends nothing for a name outside 3-20 or a price that is not 0 or a
//         positive whole number (the server would refuse; no free call)
//   RC-3  renameOf reads the `rename` section {price, level, available, why} and
//         answers null for a missing or malformed one (Rename stays off)
//   RC-4  the refusals read in plain words: same_name, renamed_today,
//         already_named, not_named, hunt_open, insufficient_gold, quote_changed,
//         and bad_name with reason reserved / blocked says the name is not allowed
//   RC-5  the free path is no rename: hr_character_name_set is sent only by
//         src/session/name-intents.js nameHero, and only the Characters window's
//         branch for a hero the server says `moderated` calls it
//   RC-6  a name a Game Master took back (1325-mod-force-rename-heroes.sql): renameOf
//         reads {moderated, price 0, available} only in that exact shape, and
//         nameHero sends ONE hr_character_name_set (slot, cleaned name, fresh key),
//         nothing for a bad name, then re-reads the hero
//   RC-7  the free first rename (1648-first-rename-free.sql): renameOf reads {free, price 0, fullPrice} only when the server says so in
//         that exact shape, a 0 it does not call free is no quote, renameHero sends the quoted 0, and the window says free and the next price
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const UID = '11111111-2222-3333-4444-555555555555';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MUTANTS = [
  ['price-dropped', 'src/session/character-session.js',
    "this._server.rpc('hr_hero_rename', { p_slot: this.slot, p_name: n, p_price: quotedPrice, p_idem: newIdem() })",
    "this._server.rpc('hr_hero_rename', { p_slot: this.slot, p_name: n, p_idem: newIdem() })"],
  ['price-unchecked', 'src/session/character-session.js',
    "    if (!Number.isSafeInteger(quotedPrice) || quotedPrice < 0) return { ok: false, error: 'bad_intent' };\n    return this._ask('hero_rename'",
    "    return this._ask('hero_rename'"],
  ['why-trusted', 'src/session/item-sections.js',
    "    why: q.available ? null : (RENAME_WHY.includes(q.why) ? q.why : 'unavailable') };",
    "    why: q.available ? null : q.why };"],
  ['section-unchecked', 'src/session/item-sections.js',
    "  if (!isObj(q) || !(free || count(q.price)) || !count(q.level) || typeof q.available !== 'boolean') return null;\n",
    "  if (!isObj(q)) return null;\n"],
  ['free-loose', 'src/session/item-sections.js',
    "  const free = isObj(q) && q.free === true && q.price === 0 && !!count(q.full_price);", "  const free = isObj(q) && q.price === 0;"],
  ['free-unsaid', 'src/shell/windows/characters.js',
    "t(q.free ? 'heroes.rename_quote_free' : 'heroes.rename_quote',", "t('heroes.rename_quote',"],
  ['moderated-loose', 'src/session/item-sections.js',
    "  if (isObj(q) && q.moderated === true && q.price === 0 && count(q.level) && q.available === true) {",
    "  if (isObj(q) && q.moderated) {"],
  ['free-name-unchecked', 'src/session/name-intents.js',
    "  if (!account || !account.server || !cs || n.length < 3 || n.length > 20) return",
    "  if (!account || !account.server || !cs) return"],
  ['free-name-anywhere', 'src/shell/windows/characters.js',
    "    if (q.moderated) {\n      runIntent(sc, repaint, () => nameHero(ctx.account, target, n)",
    "    if (true) {\n      runIntent(sc, repaint, () => nameHero(ctx.account, target, n)"],
  ['reason-dropped', 'src/session/refusal.js',
    "    reason: typeof b.reason === 'string' && /^[a-z_]{1,24}$/.test(b.reason) ? b.reason : null };",
    "    reason: null };"],
];

function fakeServer(env, answer) {
  const calls = [];
  const wrap = (body) => ({ ok: true, status: 200, body, closed: false });
  return {
    calls,
    rpc: async (name, args) => {
      calls.push([name, args]);
      if (name === 'hr_load') return wrap(env);
      if (name === 'hr_hero_rename' || name === 'hr_character_name_set') return wrap(answer);
      return wrap({ ok: false, error: 'unknown' });
    },
    accrue: async () => wrap(env),
  };
}

function clientFiles(base) {
  const out = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) out.push(p); } };
  for (const d of ['src/app', 'src/session', 'src/shell', 'src/net', 'src/social', 'src/world', 'src/hunt-view', 'src/render']) {
    try { walk(join(base, d)); } catch { /* absent dir */ }
  }
  return out;
}

async function rules(base) {
  const u = (p) => pathToFileURL(join(base, p)).href;
  const C = await import(u('src/session/character-session.js'));
  const IS = await import(u('src/session/item-sections.js'));
  const IW = await import(u('src/shell/intent-words.js'));
  const NI = await import(u('src/session/name-intents.js'));
  const { REFUSAL_FALLBACK } = await import(u('src/data/refusal-words.js'));
  const fails = [];
  const t = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(id + ': threw ' + (e && e.message)); } };
  const RENAME = { price: 27500, level: 15, per_day: 1, today: 0, available: true, why: null };
  const env = { ok: true, version: 3, state: { gold: 30000 }, name: 'Wren Ashby', rename: RENAME };
  const timers = { setTimer: () => 0, clearTimer: () => {} };
  const mk = async (answer) => {
    const srv = fakeServer(env, answer);
    const cs = new C.CharacterSession({ slot: 2, uid: UID, server: srv, ...timers });
    await cs.load();
    srv.calls.length = 0;
    return { cs, srv };
  };

  await t('RC-1', async () => {
    const { cs, srv } = await mk({ ok: true, version: 4, name: 'Wren Tallow' });
    const r = await cs.renameHero('  Wren   Tallow ', 27500);
    const sent = srv.calls.filter((c) => c[0] === 'hr_hero_rename');
    if (!r || r.ok !== true) return 'answered ' + JSON.stringify(r);
    if (sent.length !== 1) return sent.length + ' hr_hero_rename calls';
    const a = sent[0][1];
    if (JSON.stringify(Object.keys(a).sort()) !== JSON.stringify(['p_idem', 'p_name', 'p_price', 'p_slot'])) return 'sent keys ' + Object.keys(a);
    if (a.p_slot !== 2 || a.p_name !== 'Wren Tallow' || a.p_price !== 27500 || !UUID.test(a.p_idem)) return 'sent ' + JSON.stringify(a);
    return srv.calls.some((c) => c[0] === 'hr_load') || 'the hero was not re-read after the rename';
  });
  await t('RC-2', async () => {
    const { cs, srv } = await mk({ ok: true });
    for (const [n, p] of [['Wb', 27500], ['W'.repeat(21), 27500], ['Wren Tallow', -1], ['Wren Tallow', 27500.5], ['Wren Tallow', '27500'], ['Wren Tallow', null]]) {
      const r = await cs.renameHero(n, p);
      if (!r || r.ok !== false) return JSON.stringify([n, p]) + ' answered ' + JSON.stringify(r);
    }
    return srv.calls.length === 0 || 'a bad name or price still reached the server: ' + JSON.stringify(srv.calls);
  });
  await t('RC-3', async () => {
    const { cs } = await mk({ ok: true });
    const q = IS.renameOf(cs);
    if (!q || q.price !== 27500 || q.level !== 15 || q.available !== true || q.why !== null) return 'renameOf read ' + JSON.stringify(q);
    const read = (sec) => IS.renameOf({ read: (k) => (k === 'rename' ? sec : undefined), record: { data: { rename: sec } } });
    for (const bad of [undefined, null, [], { price: -1, level: 1, available: true }, { price: 100, level: 1 }, { price: '100', level: 1, available: true }, { price: 100, available: true }]) {
      if (read(bad) !== null) return 'a malformed section ' + JSON.stringify(bad) + ' read as ' + JSON.stringify(read(bad));
    }
    const hunting = read({ price: 100, level: 1, available: false, why: 'hunt_open' });
    const odd = read({ price: 100, level: 1, available: false, why: '<b>x</b>' });
    if (!hunting || hunting.why !== 'hunt_open') return 'hunt_open read as ' + JSON.stringify(hunting);
    return (!!odd && odd.why === 'unavailable') || 'an unknown why was passed through: ' + JSON.stringify(odd);
  });
  await t('RC-4', async () => {
    for (const code of ['same_name', 'renamed_today', 'already_named', 'not_named', 'hunt_open', 'insufficient_gold', 'quote_changed', 'name_taken']) {
      const w = IW.refusalText({ ok: false, error: code });
      if (!w || w === REFUSAL_FALLBACK) return code + ' reads as the fallback';
    }
    const { cs } = await mk({ ok: false, error: 'bad_name', reason: 'reserved' });
    const r = await cs.renameHero('Admin', 27500);
    const w = IW.refusalText(r, cs);
    if (r.reason !== 'reserved') return 'the session dropped the server\'s reason: ' + JSON.stringify(r);
    if (!/not allowed/.test(w)) return 'a reserved name reads ' + JSON.stringify(w);
    return /3 to 20/.test(IW.refusalText({ ok: false, error: 'bad_name', reason: 'short' })) || 'a short name lost its length words';
  });
  await t('RC-5', () => {
    const rel = (f) => f.slice(base.length + 1).replace(/\\/g, '/');
    const sends = clientFiles(base).filter((f) => /rpc\(\s*'hr_character_name_set'/.test(readFileSync(f, 'utf8'))).map(rel);
    if (sends.join() !== 'src/session/name-intents.js') return 'hr_character_name_set sent by ' + sends.join(', ');
    const mod = readFileSync(join(base, 'src/session/name-intents.js'), 'utf8');
    if (mod.split("rpc('hr_character_name_set'").length !== 2 || mod.split('export function').length !== 2) return 'name-intents.js sends the free name more than once';
    const callers = clientFiles(base).filter((f) => /\bnameHero\(/.test(readFileSync(f, 'utf8'))).map(rel).filter((f) => f !== 'src/session/name-intents.js');
    if (callers.join() !== 'src/shell/windows/characters.js') return 'nameHero called by ' + callers.join(', ');
    const win = readFileSync(join(base, 'src/shell/windows/characters.js'), 'utf8').replace(/\r/g, '');
    const calls = (win.match(/\bnameHero\(/g) || []).length;
    return (calls === 1 && /    if \(q\.moderated\) \{\n      runIntent\(sc, repaint, \(\) => nameHero\(ctx\.account, target, n\)/.test(win))
      || 'the Characters window sends the free name outside its moderated branch';
  });
  await t('RC-7', async () => {
    const read = (sec) => IS.renameOf({ read: (k) => (k === 'rename' ? sec : undefined), record: { data: { rename: sec } } });
    const FREE = { price: 0, full_price: 27500, free: true, level: 15, per_day: 1, today: 0, available: true, why: null };
    const f = read(FREE);
    if (!f || f.free !== true || f.price !== 0 || f.fullPrice !== 27500 || f.available !== true || f.moderated) return 'a free quote read as ' + JSON.stringify(f);
    for (const bad of [{ ...FREE, free: undefined }, { ...FREE, full_price: undefined }, { ...FREE, free: 'true' }]) if (read(bad) !== null) return 'a 0 the server does not call free read as ' + JSON.stringify(read(bad));
    const odd = read({ ...FREE, price: 27500 });
    if (!odd || odd.free || odd.fullPrice !== 27500) return 'a priced quote read as free: ' + JSON.stringify(odd);
    if (read(RENAME).free !== false || read(RENAME).fullPrice !== 27500) return 'a paid quote read as ' + JSON.stringify(read(RENAME));
    const { cs, srv } = await mk({ ok: true, version: 4, name: 'Wren Tallow' });
    const r = await cs.renameHero('Wren Tallow', 0), sent = srv.calls.filter((c) => c[0] === 'hr_hero_rename');
    if (!r || r.ok !== true || sent.length !== 1 || sent[0][1].p_price !== 0) return 'the free rename sent ' + JSON.stringify(sent) + ' and answered ' + JSON.stringify(r);
    const win = readFileSync(join(base, 'src/shell/windows/characters.js'), 'utf8');
    return ['rename_quote_free', 'rename_price_free', 'confirm_q_free', 'confirm_note_free'].every((k) => win.includes("'heroes." + k + "'")) && /q\.free \? 'heroes\.rename_quote_free'/.test(win)
      || 'the Heroes window does not say the rename is free';
  });
  await t('RC-6', async () => {
    const read = (sec) => IS.renameOf({ read: (k) => (k === 'rename' ? sec : undefined), record: { data: { rename: sec } } });
    const mod = read({ moderated: true, price: 0, level: 15, per_day: 1, today: 0, available: true, why: null });
    if (!mod || mod.moderated !== true || mod.price !== 0 || mod.available !== true) return 'a moderated section read as ' + JSON.stringify(mod);
    for (const bad of [{ moderated: true, price: 27500, level: 15, available: true }, { moderated: 'true', price: 0, level: 15, available: true },
      { moderated: true, price: 0, level: 15, available: false }, { moderated: true, price: 0, available: true }]) {
      const r = read(bad);
      if (r && r.moderated) return 'a loose section ' + JSON.stringify(bad) + ' read as moderated';
    }
    if (IS.renameOf((await mk({ ok: true })).cs).moderated) return 'a priced hero reads moderated';
    const { cs, srv } = await mk({ ok: true, name: 'Wren Tallow' });
    const account = { server: srv };
    for (const n of ['Wb', 'W'.repeat(21), '', null]) {
      const r = await NI.nameHero(account, cs, n);
      if (!r || r.ok !== false) return JSON.stringify(n) + ' answered ' + JSON.stringify(r);
    }
    if (srv.calls.length) return 'a bad free name reached the server: ' + JSON.stringify(srv.calls);
    const r = await NI.nameHero(account, cs, '  Wren   Tallow ');
    const sent = srv.calls.filter((c) => c[0] === 'hr_character_name_set');
    if (!r || r.ok !== true || sent.length !== 1) return 'nameHero answered ' + JSON.stringify(r) + ' after ' + sent.length + ' calls';
    const a = sent[0][1];
    if (JSON.stringify(Object.keys(a).sort()) !== JSON.stringify(['p_idem', 'p_name', 'p_slot']) || a.p_slot !== 2 || a.p_name !== 'Wren Tallow' || !UUID.test(a.p_idem)) {
      return 'sent ' + JSON.stringify(a); }
    return srv.calls.some((c) => c[0] === 'hr_load') || 'the hero was not re-read after its free name';
  });
  return fails;
}

const argv = process.argv.slice(2);
if (argv.includes('--mutate')) {
  let slipped = 0;
  for (const [id, file, from, to] of MUTANTS) {
    const dir = mkdtempSync(join(tmpdir(), 'hr-rename-'));
    try {
      cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      const p = join(dir, file);
      const src = readFileSync(p, 'utf8').replace(/\r/g, '');
      if (src.split(from).length !== 2) { console.log(`  STALE   ${id}: the anchor is not in ${file} exactly once`); slipped++; continue; }
      writeFileSync(p, src.replace(from, to));
      const f = await rules(dir);
      if (f.length) console.log(`  CAUGHT  ${id}: ${f[0]}`); else { slipped++; console.log(`  SLIPPED ${id}`); }
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  console.log(slipped ? `hero-rename-client --mutate: ${slipped} SLIPPED` : `hero-rename-client --mutate: all ${MUTANTS.length} caught`);
  process.exit(slipped ? 1 : 0);
}
const fails = await rules(ROOT);
if (fails.length) { console.log('hero-rename-client: RED\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('hero-rename-client: RC-1..RC-6 green (one priced intent, nothing sent for bad input, the section read safely, refusals in words, the free name only for a name a Game Master took back)');
process.exit(0);
