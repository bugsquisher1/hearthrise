import { readFileSync, existsSync } from 'node:fs';
const V7 = '/home/user/hearthrise/tools/balance-program/redesign/trait-depth/v7', W = '/tmp/wide2';
const ids = ['last_file', 'tarred_through', 'carters_flight', 'scorched_grip', 'long_rite', 'pyre_tender', 'goaded', 'worrier'];
const seatsOf = { tank: ['tank', 'bow', 'mage', 'healer'], mixed: ['hammer', 'bow', 'mage', 'healer'], axes: ['axes', 'bow', 'mage', 'healer'] };
const sh = (f) => { if (!existsSync(f)) return null; const c = Object.values(JSON.parse(readFileSync(f, 'utf8')).cells)[0]; return (c.traits || []).map((t) => t.share || {}); };
const p = (x) => (x === undefined ? '  -' : String(Math.round(100 * x)).padStart(3));
console.log('hold share % of the Trait\'s channel events, by seat (before -> wider)');
for (const id of ids) {
  console.log(id);
  for (const n of ['muster', 'ford', 'slake', 'pyre', 'krell']) for (const f of ['tank', 'mixed', 'axes']) {
    const k = ['last_file', 'tarred_through', 'carters_flight', 'scorched_grip', 'long_rite'].includes(id) ? 0 : 1;
    const a = sh(`${V7}/${n}-${f}-census${k}.json`), b = sh(`${W}/${n}-${f}-census${k}.json`);
    if (!b) continue;
    console.log('  ' + (n + ' ' + f).padEnd(13) + seatsOf[f].map((s, i) => s + ' ' + (a ? p(a[i][id]) : '  -') + ' ->' + p(b[i][id])).join('   '));
  }
}
