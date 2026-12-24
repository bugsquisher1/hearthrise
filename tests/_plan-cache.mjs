// tests/_plan-cache.mjs — THE TOWN'S HELPERS BEFORE AND AFTER 2220-town-plan-cache.generated.sql, for a guard that applies an older file again.
//
// 2220 moved the town's SQL helpers to plpgsql, their text verbatim. The files that wrote them pin their own image, so a second apply of one of those
// at the chain's end meets 2220's image and refuses, as it should. A replay runs them in order: the SQL bodies first, 2220 last. These two do that part:
//   await sqlHelpers(db)       every function 2220 wrote is its SQL pre-image again (the file's own §2 copies)
//   await plannedHelpers(db)   and 2220's bodies over them again (the file's §1)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = '2220-town-plan-cache.generated.sql';
const text = () => readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'migrations', FILE), 'utf8').replace(/\r\n/g, '\n');
const some = (list, what) => { if (!list.length) throw new Error(`${FILE}: no ${what} found (its layout moved: tools/gen-plan-cache.mjs)`); return list; };

export async function sqlHelpers(db) {
  const pre = [...text().matchAll(/execute \$pre\$(create or replace function pg_temp\.hrpc_[\s\S]*?)\$pre\$;/g)].map((m) => m[1].replace('pg_temp.hrpc_', 'public.'));
  for (const sql of some(pre, 'SQL pre-image')) await db.exec(sql);
}
export async function plannedHelpers(db) {
  const own = [...text().matchAll(/^(create or replace function public\.[\s\S]*?as (\$plc\d*\$)[\s\S]*?\2);$/gm)].map((m) => m[1]);
  for (const sql of some(own, 'plpgsql body')) await db.exec(sql);
}
