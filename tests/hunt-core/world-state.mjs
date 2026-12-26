// tests/hunt-core/world-state.mjs — src/core/hunt/world-state.js (engine contract #4). Run by run-all.mjs.
import { suite, hero, mon, world } from './fixtures/h1.js';

const sample = (M) => world(M, [
  hero(M, 1, 12, 3, { goal: [2, 8], path: [[11, 3], [10, 3]], fx: 13, prog: 420, dir: 6, spot: [16, 3], target: 4 }),
  mon(M, 4, 0, 14, 3, { hp: 7, target: 1, waitMs: 300, repathMs: 200 }),
], { leader: 1, swing: 17, trail: [[13, 3], [12, 3]], packs: [{ aggro: true, holder: 1 }, { aggro: false, holder: null }] });

const cases = {
  'round-trip': (M) => {
    const w = sample(M);
    const back = M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w))));
    const a = JSON.stringify(M.worldstate.makeWorld(w)); const b = JSON.stringify(M.worldstate.makeWorld(back));
    if (a !== b) return 'decode(encode(w)) differs:\n  ' + a + '\n  ' + b;
    const bad = M.worldstate.validate(back);
    return bad.length ? 'the decoded world does not validate: ' + bad.join('; ') : null;
  },
  'bound': (M) => {
    if (M.worldstate.validate(sample(M)).length) return 'the sample world should validate: ' + M.worldstate.validate(sample(M)).join('; ');
    const long = Array.from({ length: 60 }, (_, i) => [i % 19, 8]);
    const big = world(M, Array.from({ length: 80 }, (_, i) => mon(M, i + 1, 0, 14, 3, { path: long.map((t) => t.slice()) })));
    const bad = M.worldstate.validate(big);
    if (!bad.some((s) => /bytes, over the/.test(s))) return 'a ' + M.worldstate.encodedBytes(big) + '-byte world passed the bound';
    return null;
  },
  'refuses-another-shape': (M) => {
    const enc = M.worldstate.encode(sample(M));
    const throws = (e) => { try { M.worldstate.decode(e); return false; } catch { return true; } };
    if (!throws(Object.assign({}, enc, { s: enc.s ^ 1 }))) return 'a world of another field list was decoded';
    if (!throws(Object.assign({}, enc, { v: enc.v + 1 }))) return 'a world of another version was decoded';
    if (!throws(Object.assign({}, enc, { u: [enc.u[0].slice(0, -1)] }))) return 'a short unit row was decoded';
    return null;
  },
  /* A STORED world of another field list is a restarted instance (null), never a refused settle (a frozen
     hunt); one of this shape decodes; a malformed one of this shape still throws. */
  'stored-another-shape-restarts': (M) => {
    const enc = JSON.parse(JSON.stringify(M.worldstate.encode(sample(M))));
    /* a throw here IS the defect (a frozen hunt), so the case names it: thrown out of the case it would read HARNESS (lane/c-hollow-proofs) */
    const stored = (e) => { try { return M.worldstate.decodeStored(e); } catch (x) { return 'threw ' + x.message; } };
    const other = stored(Object.assign({}, enc, { s: (enc.s + 1) >>> 0 })), older = stored(Object.assign({}, enc, { v: enc.v + 1 }));
    if (other !== null) return 'a stored world of another shape did not read as a restart: ' + (typeof other === 'string' ? other : 'it decoded');
    if (older !== null) return 'a stored world of another version did not read as a restart: ' + (typeof older === 'string' ? older : 'it decoded');
    const back = M.worldstate.decodeStored(enc);
    if (!back || back.swing !== 17) return 'a stored world of this shape did not decode';
    try { M.worldstate.decodeStored(Object.assign({}, enc, { u: [enc.u[0].slice(0, -1)] })); } catch { return null; }
    return 'a short unit row of this shape was read';
  },
  /* A STATUS OF A NEWER BUILD (an engine put back, a page opened before an update; 2026-12-25): its hunt goes on without that one, and a known
     status keeps its stack. Only that: a stack that names nothing still stops the fight. */
  'a-newer-builds-status-is-left-out': (M) => {
    const st = (s, over) => ({ s, src: 1, left: 3000, next: 1000, pw: 1000, ...over });
    const read = (u, m) => {
      const w = sample(M);
      w.units[0].statuses = u; w.units[1].statuses = m;
      return M.worldstate.decodeStored(JSON.parse(JSON.stringify(M.worldstate.encode(w))));
    };
    const play = (w) => {
      const sc = { atMs: 0, dtMs: 100, rng: { int: (lo) => lo }, events: [], emit: (e) => sc.events.push(e) };
      try { M.status.tickStatuses({ world: w, heroes: null, ground: { id: 'h1_fixture' } }, sc); return null; } catch (e) { return e.message; }
    };
    const w = read([st('from_a_newer_build'), st('chill')], [st('from_a_newer_build')]), left = w.units.map((u) => u.statuses.map((x) => x.s).join());
    if (left[0] !== 'chill' || left[1] !== '') return 'the units kept ' + JSON.stringify(left);
    const why = play(w);
    if (why) return 'the fight stopped: ' + why;
    if (w.units[0].statuses[0].left !== 2900) return 'the known status stands at ' + w.units[0].statuses[0].left + ' ms, not 2900';
    return play(read([{ src: 1, left: 3000 }], [])) ? null : 'a stack that names no status was played';
  },
  'validate-refuses-bad-values': (M) => {
    const w = sample(M);
    w.units[0].x = 1.5;
    if (!M.worldstate.validate(w).some((s) => /\.x is not a valid int/.test(s))) return 'a float tile passed';
    const w2 = sample(M); w2.units.reverse();
    if (!M.worldstate.validate(w2).some((s) => /ascending/.test(s))) return 'descending unit ids passed';
    return null;
  },
  'fields-composed-from-modules': (M) => {
    const names = M.worldstate.FIELDS.unit.map(([n]) => n);
    for (const n of ['id', 'x', 'y', 'prog', 'path', 'spot']) if (!names.includes(n)) return 'the unit field list lacks ' + n;
    /* ONE OWNER A FIELD: two modules persisting one name would decode the later over the earlier */
    for (const part of Object.keys(M.worldstate.FIELDS)) {
      const ns = M.worldstate.FIELDS[part].map(([n]) => n), twice = ns.filter((n, i) => ns.indexOf(n) !== i);
      if (twice.length) return 'the ' + part + ' field list persists ' + twice.join(', ') + ' twice';
    }
    return null;
  },
};

const mutants = [
  { name: 'decode drops a field', case: 'round-trip',
    edits: [['src/core/hunt/world-state.js', "FIELDS[part].map(([name], i) => [name, copy(arr[i])])", "FIELDS[part].map(([name], i) => [name, name === 'prog' ? 0 : copy(arr[i])])"]] },
  { name: 'an unknown status is read (the settle and the page stop)', case: 'a-newer-builds-status-is-left-out',
    edits: [['src/core/hunt/world-state.js', '  for (const u of w.units) u.statuses = status.knownStacks(u.statuses);\n', '']] },
  { name: 'a stack that names nothing is left out too', case: 'a-newer-builds-status-is-left-out',
    edits: [['src/core/hunt/status.js', "!!st && typeof st.s === 'string' && !Object", '!!st && !Object']] },
  { name: 'no byte bound', case: 'bound',
    edits: [['src/core/hunt/world-state.js', '    if (bytes > HUNT_TUNING.worldMaxBytes)', '    if (false)']] },
  { name: 'a stored world of another shape throws (a frozen hunt)', case: 'stored-another-shape-restarts',
    edits: [['src/core/hunt/world-state.js', '    && (enc.v !== WORLD_VERSION || enc.s !== SHAPE)) return null;', '    && false) return null;']] },
  { name: 'a malformed stored world reads as a restart', case: 'stored-another-shape-restarts',
    edits: [['src/core/hunt/world-state.js', '  return decode(enc);\n}', '  try { return decode(enc); } catch { return null; }\n}']] },
  /* with world-state's own load-time refusal taken out (the reader half): alone, the duplicate never loaded and its throw read as the
     catch, the case unrun (lane/c-hollow-proofs 2026-11-20) */
  { name: 'two modules persist one field', case: 'fields-composed-from-modules',
    edits: [['src/core/hunt/roles.js', "unit: Object.freeze([['role', 'str'],", "unit: Object.freeze([['x', 'int'], ['role', 'str'],"],
      ['src/core/hunt/world-state.js', "      if (seen.has(name)) throw new Error('world-state: ' + part + ' field ' + name + ' is persisted by two modules');\n", '']] },
];

await suite('hunt-core/world-state', cases, mutants);
