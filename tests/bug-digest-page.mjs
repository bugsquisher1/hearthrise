#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/bug-digest-page.mjs — THE BUG REPORTS PAGE'S CLIENT (server: tests/bug-digest.mjs; played: bug-digest-world.mjs). Node, no browser.
//
//   node tests/bug-digest-page.mjs            the rules
//   node tests/bug-digest-page.mjs --mutate   every planted defect must turn its rule RED
//
//   BP-1  no player's page loads it: nothing in the town's module list or a preload names the page or its words
//   BP-2  the asks: the list sends nothing, a run a fresh key alone, the switch a yes or no and a key
//   BP-3  every reason the server or the function can give for no summary, and every refusal, has words of its own, never a code
//   BP-4  a stranger's words are only ever set as text: the one markup the page builds is its own, and nothing of a report or a summary is in it
//   BP-5  a sum is money: under a cent is said to be, and nothing spent is $0.00
// ci-step: client-guards | The Bug Reports page - its asks, its words, strangers' text only as text, and no player's page loads it
// ci-run: node tests/bug-digest-page.mjs
// ci-run: node tools/mutant-gate.mjs node tests/bug-digest-page.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// mutant-anchors: src/session/gm-intents.js src/shell/windows/game-master-bugs.js
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), js = JSON.stringify;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUGS = 'src/shell/windows/game-master-bugs.js', ASKS = 'src/session/gm-intents.js';
const MUTANTS = [
  ['BP-2', 'the switch forgets its key', ASKS, "{ p_on: on === true, p_idem: key() }", '{ p_on: on === true }'],
  ['BP-3', 'a reason has no words', BUGS, "no_credit: 'no_credit', ", ''],
  ['BP-3', 'a refusal reads as another', BUGS, "case 'digest_nothing_new': return t('gmbugs.nothing_new');", "case 'digest_nothing_new': return t('gmbugs.running');"],
  ['BP-4', 'a report is drawn as markup', BUGS, "text(li.querySelector('.gb-words'), r.text || '');", "li.querySelector('.gb-words').innerHTML = r.text || '';"],
  ['BP-4', 'a title is built into the row', BUGS, '<b class="gb-name"></b>', "<b class=\"gb-name\">' + g.title + '</b>"],
  ['BP-5', 'a small sum reads as nothing', BUGS, "n > 0 && n < 10000 ? '<$0.01' : ", ''],
];

async function rules(base) {
  const u = (p) => pathToFileURL(join(base, p)).href, fails = [], read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r/g, '');
  const rule = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(id + ': threw ' + (e && e.message)); } };
  const GI = await import(u(ASKS)), P = await import(u(BUGS));
  await rule('BP-1', () => {
    const CODE = /game-master-bugs|text\/gmbugs|late\/gmbugs/;
    for (const f of ['src/app/game-modules.js', 'src/data/text/text-table.js', 'src/app/word-tables.js', 'src/shell/windows/game-master.js']) if (CODE.test(read(f))) return f + ' names it';
    return !CODE.test(readFileSync(join(ROOT, 'play.html'), 'utf8')) || 'play.html preloads it';
  });
  await rule('BP-2', async () => {
    const calls = [], account = { server: { rpc: async (name, a) => { calls.push([name, a]); return { ok: true, status: 200, body: { ok: true } }; } } };
    await GI.gmBugDigest(account); await GI.gmBugDigestRun(account); await GI.gmBugDigestRun(account); await GI.gmBugDigestSet(account, true); await GI.gmBugDigestSet(account, false);
    const [l, r, r2, on, off] = calls, keys = (c) => js(Object.keys(c[1]).sort());
    if (l[0] !== 'hr_gm_bug_digest' || js(l[1]) !== '{}') return 'the list asked ' + js(l);
    if (r[0] !== 'hr_gm_bug_digest_run' || keys(r) !== '["p_idem"]' || !UUID.test(r[1].p_idem) || r[1].p_idem === r2[1].p_idem) return 'a run sent ' + js([r, r2]);
    return (on[0] === 'hr_gm_bug_digest_set' && keys(on) === '["p_idem","p_on"]' && UUID.test(on[1].p_idem) && on[1].p_on === true && off[1].p_on === false) || 'the switch sent ' + js([on, off]);
  });
  await rule('BP-3', () => {
    /* the reasons, from the code that gives them */
    const call = readFileSync(join(ROOT, 'supabase/functions/_shared/claude-call.js'), 'utf8'), sql = readFileSync(join(ROOT, 'supabase/migrations/2181-bug-digest.sql'), 'utf8');
    const known = ['no_key', 'bad_key', 'no_credit', 'off', 'cap_day', 'cap_month', 'cap_total', 'calls_day', 'timeout', 'busy', 'down', 'bad_answer', 'too_long', 'refusal'].filter((c) => call.includes("'" + c + "'") || /cap_|calls_|^off$/.test(c));
    if (known.length !== 14) return 'HARNESS: the caller no longer gives ' + js(known);
    for (const c of ['no_url', 'no_post', 'no_answer']) if (!sql.includes("'" + c + "'")) return 'HARNESS: 2181 no longer gives ' + c;
    const plain = P.whyNot('zz_none');
    for (const c of known.concat('no_url', 'no_post', 'no_answer')) { const w = P.whyNot(c); if (!w || w === plain || w.includes('_')) return c + ' reads ' + js(w); }
    const other = P.bugsRefusal({ ok: false, error: 'zz_none' });
    for (const c of ['off', 'digest_running', 'digest_nothing_new', 'refused', 'rate_limited']) { const w = P.bugsRefusal({ ok: false, error: c }); if (!w || w.includes('_') || (w === other && c !== 'refused')) return 'a refusal ' + c + ' reads ' + js(w); }
    /* the shared refusal table words these codes too, so each is also held apart from the next */
    const said = ['off', 'digest_running', 'digest_nothing_new'].map((c) => P.bugsRefusal({ ok: false, error: c }));
    return new Set(said).size === said.length || 'two refusals read alike: ' + js(said);
  });
  await rule('BP-4', () => {
    const page = read(BUGS), html = [...page.matchAll(/\.innerHTML\s*=\s*([^;]+);/g)].map((m) => m[1]);
    if (js(html) !== '["skeleton()"]' || /insertAdjacentHTML|outerHTML|href|<a /.test(page)) return 'markup is set from ' + js(html);
    const made = [...page.matchAll(/element\(([\s\S]*?)\),\n/g)].map((m) => m[1]).join('\n');
    if (!made) return 'HARNESS: no row is built';
    return !/\b[a-z]\.(title|what|text|summary|version|device)\b/.test(made + page.slice(page.indexOf('const skeleton'), page.indexOf('/** Micro-dollars'))) || 'a stranger\'s words are in the markup';
  });
  await rule('BP-5', () => js([0, 1, 9999, 10000, 123456, 1000000, null].map(P.dollars)) === js(['$0.00', '<$0.01', '<$0.01', '$0.01', '$0.12', '$1.00', '$0.00']) || 'sums read ' + js([0, 1, 9999, 10000, 123456, 1000000, null].map(P.dollars)));
  return fails;
}

const at = process.argv.indexOf('--base');
if (at > 0) { console.log(js(await rules(process.argv[at + 1]))); process.exit(0); }
if (process.argv.includes('--mutate')) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-gmb-'));
  let alive = 0;
  try {
    cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true }); cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
    for (const [id, what, file, find, put] of MUTANTS) {
      const p = join(dir, file), was = readFileSync(p, 'utf8'), s = was.replace(/\r/g, '');
      if (s.split(find).length !== 2) { console.error('✗ "' + what + '": anchor not found once in ' + file); alive++; continue; }
      writeFileSync(p, s.replace(find, () => put));
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--base', dir], { encoding: 'utf8' });
      writeFileSync(p, was);
      let red = []; try { red = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { red = ['broke: ' + r.stderr.slice(-300)]; }
      if (red.some((x) => x.startsWith(id + ':') && !/HARNESS|threw/.test(x))) console.log('✓ ' + id + ' goes red on: ' + what); else { console.error('✗ ' + id + ' on: ' + what + ' — ' + (red[0] || 'stayed GREEN')); alive++; }
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log(alive ? 'bug-digest-page --mutate: ' + alive + ' survived' : 'bug-digest-page --mutate: every mutant killed');
  process.exit(alive ? 1 : 0);
}
const fails = await rules(ROOT);
for (const f of fails) console.error('✗ ' + f);
console.log(fails.length ? 'bug-digest-page: ' + fails.length + ' rule(s) red' : 'bug-digest-page: green');
process.exit(fails.length ? 1 : 0);
