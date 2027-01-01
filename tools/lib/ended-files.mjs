// ════════════════════════════════════════════════════════════════════════
// tools/lib/ended-files.mjs — A FILE THAT MUST NEVER BE APPLIED AGAIN.
//
// A migration that rewrites a function an older file wrote may say so in its note: "ends": [the older files]. From the moment it is
// live, applying one of those puts the old function back, silently: each checks itself and is right on its own terms.
// tools/apply-migration.mjs asks here before it sends anything. Before the newer file is live the older ones apply as ever.
//
// Live says whether it is: the file's note reads APPLIED, or one of its functions stands on live exactly as the file writes it.
// tests/ended-files.mjs holds both halves. Pure: the caller asks the database.
// ════════════════════════════════════════════════════════════════════════

const lf = (s) => String(s).replace(/\r\n/g, '\n');

/** The function bodies a file writes: name -> what the database keeps of it (pg_proc.prosrc). */
export function writtenBodies(sql) {
  const out = new Map();
  for (const m of lf(sql).matchAll(/create\s+or\s+replace\s+function\s+(?:public\.)?([a-z0-9_]+)\s*\([\s\S]*?\bas\s+(\$[a-z0-9_]*\$)([\s\S]*?)\2/gi)) out.set(m[1].toLowerCase(), m[3]);
  return out;
}

/** The files that end `file`. @param {string} file @param {Map<string, any>} notes  every migration's note by file (apply-order.mjs readTree) */
export const endersOf = (file, notes) => [...notes].filter(([, n]) => Array.isArray(n?.ends) && n.ends.includes(file)).map(([by]) => by).sort();

/** Why `file` may not be applied, or null. @param {string} file @param {{ by: string, note: any, sql: string }[]} enders
    @param {Map<string, string>} live  the bodies on live of the functions the enders write */
export function endedWhy(file, enders, live) {
  for (const { by, note, sql } of enders) {
    const applied = /^\s*APPLIED\b/i.test(String([].concat(note?.note ?? '')[0]));
    const same = [...writtenBodies(sql)].find(([fn, body]) => live.has(fn) && lf(live.get(fn)) === body);
    if (applied || same) return `${file} is never applied again: ${by} is live (${same ? `${same[0]} stands as it writes it` : 'its note says so'}) and this file would put the older function back`;
  }
  return null;
}
