// services/outside-watch/rules.js — WHAT COUNTS AS TROUBLE, on numbers alone (watch.js asks, this judges). Pure: no clock, no network.
//
// The metrics page is Supabase's Prometheus text, about 300 names, one new reading a minute. One reading can swing by 200 MB of memory, so
// every rule but a killed process wants several readings in a row. A number that did not come is null and never reads as healthy.

const RE = /^([a-zA-Z_:][\w:]*)(?:\{(.*)\})?\s+(\S+)/;

/** The text's rows: { name, labels, value }. */
export function parse(text) {
  const rows = [];
  for (const line of String(text).split('\n')) {
    if (!line || line[0] === '#') continue;
    const m = RE.exec(line);
    if (m && Number.isFinite(Number(m[3]))) rows.push({ name: m[1], labels: m[2] || '', value: Number(m[3]) });
  }
  return rows;
}

/** One reading: levels, and the counters a later reading turns into rates. */
export function reading(rows) {
  const by = new Map();
  for (const r of rows) { const a = by.get(r.name); if (a) a.push(r); else by.set(r.name, [r]); }
  const sum = (name, re = null) => { const a = (by.get(name) || []).filter((r) => !re || re.test(r.labels)); return a.length ? a.reduce((s, r) => s + r.value, 0) : null; };
  const users = {};
  for (const r of by.get('connection_stats_connection_count') || []) { const u = /username="([^"]*)"/.exec(r.labels); if (u) users[u[1]] = r.value; }
  const data = /mountpoint="\/data"/;
  return {
    mem_total: sum('node_memory_MemTotal_bytes'), mem_free: sum('node_memory_MemAvailable_bytes'), processes: sum('node_memory_AnonPages_bytes'),
    shared: sum('node_memory_Shmem_bytes'), committed: sum('node_memory_Committed_AS_bytes'), swap_total: sum('node_memory_SwapTotal_bytes'), swap_free: sum('node_memory_SwapFree_bytes'),
    load1: sum('node_load1'), disk_size: sum('node_filesystem_size_bytes', data), disk_free: sum('node_filesystem_avail_bytes', data),
    conns: sum('pg_stat_database_num_backends'), conns_max: sum('max_connections_connection_count'), users, pool_waiting: sum('pgbouncer_pools_client_waiting_connections'), pg_up: sum('pg_up'),
    started: sum('node_boot_time_seconds'), db_started: sum('process_start_time_seconds', /service_type="postgresql"/),
    cores: (by.get('node_cpu_seconds_total') || []).filter((r) => /mode="idle"/.test(r.labels)).length,
    c: { swapped: add(sum('node_vmstat_pswpin'), sum('node_vmstat_pswpout')), killed: sum('node_vmstat_oom_kill'), faults: sum('node_vmstat_pgmajfault'),
      cpu: sum('node_cpu_seconds_total'), idle: sum('node_cpu_seconds_total', /mode="idle"/), iowait: sum('node_cpu_seconds_total', /mode="iowait"/), steal: sum('node_cpu_seconds_total', /mode="steal"/),
      ios: add(sum('node_disk_reads_completed_total'), sum('node_disk_writes_completed_total')), io_s: add(sum('node_disk_read_time_seconds_total'), sum('node_disk_write_time_seconds_total')),
      bytes: add(sum('node_disk_read_bytes_total'), sum('node_disk_written_bytes_total')) },
  };
}
const add = (a, b) => (a === null || b === null ? null : a + b);

/** What the reading says beside the one before it: percentages and rates, null where either side is missing or the machine restarted. The seconds
    between the two are the processors' own (every core counts every second once), because the page renews on its own clock, not the reader's. */
export function facts(was, is, machine) {
  const d = (k) => (was && was.c[k] !== null && is.c[k] !== null && is.c[k] >= was.c[k] ? is.c[k] - was.c[k] : null);
  const secs = d('cpu') !== null && is.cores ? d('cpu') / is.cores : 0;
  const per = (k) => (d(k) === null || !(secs > 0) ? null : round(d(k) / secs));
  const cpu = d('cpu'), share = (k) => (cpu > 0 && d(k) !== null ? round((100 * d(k)) / cpu) : null), mb = (v) => (v === null ? null : Math.round(v / 1048576));
  const ios = d('ios');
  return {
    mem_free_pct: pct(is.mem_free, is.mem_total), mem_free_mb: mb(is.mem_free), processes_mb: mb(is.processes), shared_mb: mb(is.shared), committed_mb: mb(is.committed),
    swap_used_mb: is.swap_total === null || is.swap_free === null ? null : mb(is.swap_total - is.swap_free), swapped_s: per('swapped'), killed: d('killed'), faults_s: per('faults'),
    cpu_pct: share('idle') === null ? null : round(100 - share('idle')), iowait_pct: share('iowait'), steal_pct: share('steal'), load1: is.load1,
    iops: per('ios'), iops_pct: pct(per('ios'), machine.iops), disk_ms: ios === null || d('io_s') === null ? null : ios === 0 ? 0 : round((1000 * d('io_s')) / ios), disk_mb_s: per('bytes') === null ? null : round(per('bytes') / 1048576),
    disk_free_pct: pct(is.disk_free, is.disk_size), conns: is.conns, conns_pct: pct(is.conns, is.conns_max), users: is.users, pool_waiting: is.pool_waiting,
    restarted: !!was && ((was.started !== null && is.started !== null && is.started > was.started + 5) || (was.db_started !== null && is.db_started !== null && is.db_started > was.db_started + 5)),
  };
}
const round = (v) => Math.round(v * 10) / 10;
const pct = (a, b) => (a === null || !(b > 0) ? null : round((100 * a) / b));

/* code, the number, the test, how many readings in a row, urgent, and the words. The lines come from live where live has been read: the hunts' worst lag
   stayed under 191 s and the load under 21% in 99.9% of 20,151 minutes to 2026-12-31. The rest are first guesses, to be moved by what the daily line shows. */
export const RULES = [
  { code: 'memory', of: 'm.mem_free_pct', bad: (v) => v < 15, times: 3, say: (v, f) => `Memory is getting short: ${v}% free (${f.m.mem_free_mb} MB).` },
  { code: 'memory-gone', of: 'm.mem_free_pct', bad: (v) => v < 8, times: 2, urgent: true, say: (v, f) => `Memory is nearly gone: ${v}% free (${f.m.mem_free_mb} MB).` },
  { code: 'killed', of: 'm.killed', bad: (v) => v > 0, times: 1, urgent: true, say: (v) => `The machine ran out of memory and stopped ${v} program(s).` },
  { code: 'swapping', of: 'm.swapped_s', bad: (v) => v > 200, times: 2, say: (v) => `The machine is using its disk as memory: ${v} pages a second.` },
  { code: 'cpu', of: 'm.cpu_pct', bad: (v) => v > 85, times: 5, say: (v) => `The processor is ${v}% busy.` },
  { code: 'steal', of: 'm.steal_pct', bad: (v) => v > 20, times: 5, say: (v) => `The machine isn't getting its share of processor time: ${v}% is taken by its host.` },
  { code: 'iowait', of: 'm.iowait_pct', bad: (v) => v > 30, times: 3, say: (v) => `The processor spends ${v}% of its time waiting for the disk.` },
  { code: 'iops', of: 'm.iops_pct', bad: (v) => v > 70, times: 5, say: (v, f) => `The disk is at ${v}% of the speed this machine can keep up (${f.m.iops} reads and writes a second).` },
  { code: 'disk-slow', of: 'm.disk_ms', bad: (v) => v > 50, times: 3, say: (v) => `The disk is slow: ${v} ms for each read or write.` },
  { code: 'disk-full', of: 'm.disk_free_pct', bad: (v) => v < 20, times: 3, say: (v) => `The database's disk has ${v}% left.` },
  { code: 'connections', of: 'm.conns_pct', bad: (v) => v > 60, times: 3, say: (v, f) => `${f.m.conns} database connections are open, ${v}% of the limit.` },
  { code: 'waiting', of: 'm.pool_waiting', bad: (v) => v > 0, times: 3, say: (v) => `${v} request(s) are waiting for a database connection.` },
  { code: 'jobs-gap', of: 'd.job_gap_s', bad: (v) => v > 6, times: 1, say: (v) => `No server job started for ${v} s. One normally starts every 2 to 3 s.` },
  { code: 'jobs-failed', of: 'd.jobs_no_start', bad: (v) => v > 0, times: 1, say: (v) => `${v} server job(s) couldn't start in time.` },
  { code: 'load', of: 'd.load_pct', bad: (v) => v > 40, times: 1, say: (v) => `Database work jumped to ${v}% in a minute. It's normally under 21%.` },
  { code: 'blocked', of: 'd.blocked_s', bad: (v) => v > 10, times: 2, say: (v, f) => `${f.d.blocked} database request(s) are stuck behind another one, the longest for ${v} s.` },
  { code: 'long', of: 'd.longest_s', bad: (v) => v > 60, times: 2, say: (v) => `One database request has been running for ${v} s.` },
  { code: 'hunts-behind', of: 'd.hunt_lag_s', bad: (v) => v > 240, times: 2, say: (v) => `Hunts are behind: the furthest by ${v} s. Up to about 190 s is normal.` },
];

const get = (f, path) => { const [a, b] = path.split('.'); const o = f[a]; return o && o[b] !== undefined ? o[b] : null; };

/** Judge fresh facts { m?, d? }. `runs` (code -> readings in a row) is changed in place. Answers [{ code, urgent, words }] at the reading that crosses, and `over` for codes that ended. */
export function judge(f, runs) {
  const hits = [], over = [];
  for (const r of RULES) {
    if (!f[r.of[0]]) continue;                                   // that source gave nothing this time: the run neither grows nor ends
    const v = get(f, r.of);
    if (v === null) continue;
    if (r.bad(v)) { runs[r.code] = (runs[r.code] || 0) + 1; if (runs[r.code] === r.times) hits.push({ code: r.code, urgent: !!r.urgent, words: r.say(v, f) }); }
    else { if (runs[r.code] >= r.times) over.push(r.code); delete runs[r.code]; }
  }
  return { hits, over };
}

/** No address, id or email of a player leaves in an evidence file. */
export function scrub(text) {
  return String(text).replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>').replace(/\b([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '$1')
    .replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '<ip>').replace(/\b(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{0,4}\b/gi, '<ip>').replace(/eyJ[\w-]+\.[\w-]+\.[\w-]*/g, '<token>');
}
