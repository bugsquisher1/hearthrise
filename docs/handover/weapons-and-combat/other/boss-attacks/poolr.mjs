// node pool.mjs <out.jsonl> <cells.json> <seeds: "1,2" or count> [parallel=4] [timeout s=1200]
// Each cell may name its own tree (cell.tree); else TREE env. Appends one JSON line per cell x seed. Skips cells already in <out>.
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
const [out, cellsF, seedsA, parA = '4', toA = '1200'] = process.argv.slice(2);
const cells = JSON.parse(readFileSync(cellsF, 'utf8'));
const seeds = seedsA.includes(',') ? seedsA.split(',').filter(Boolean).map(Number) : Array.from({ length: +seedsA }, (_, i) => i + 1);
const done = new Set(existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => { try { const o = JSON.parse(l); return o.key + '|' + o.seed; } catch { return ''; } }) : []);
const jobs = [];
for (const c of cells) for (const s of seeds) if (!done.has(c.key + '|' + s)) jobs.push({ ...c, seed: s });
let i = 0, live = 0, fin = 0; const t0 = Date.now();
const next = () => {
  while (live < +parA && i < jobs.length) {
    const j = jobs[i++]; live++;
    const { tree, ...cell } = j;
    execFile('node', ['real.mjs', JSON.stringify(cell)], { cwd: import.meta.dirname, env: { ...process.env, TREE: tree || process.env.TREE || '/home/user/s38x' }, maxBuffer: 1 << 26, timeout: +toA * 1000 }, (err, so) => {
      live--; fin++;
      const line = (so || '').trim().split('\n').pop();
      if (line && line.startsWith('{')) { const o = JSON.parse(line); o.tree = tree || process.env.TREE || '/home/user/s38x'; appendFileSync(out, JSON.stringify(o) + '\n'); }
      else appendFileSync(out, JSON.stringify({ ...j, err: String(err || 'no output').slice(0, 300) }) + '\n');
      if (fin % 20 === 0 || fin === jobs.length) console.error(`${fin}/${jobs.length} ${((Date.now() - t0) / 60000).toFixed(1)} min`);
      next();
    });
  }
};
console.error(`${jobs.length} jobs (${done.size} already done)`);
next();
