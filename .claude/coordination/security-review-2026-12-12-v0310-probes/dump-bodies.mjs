// dump-bodies (copied from the v0.3.8 review): write the live (replayed) bodies of the named functions to a scratch directory for reading (the reviewer's aid, not a probe)
//   node dump-bodies.mjs <outdir> name1 name2 ...            the whole chain
//   HR_UPTO=<file.sql> node dump-bodies.mjs <outdir> ...      the chain up to and including that file (a pre-image)
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { bootReplay, closeReplays } from '../../../tests/schema-replay.mjs';
const [out, ...names] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { db } = await bootReplay(process.env.HR_UPTO ? { upTo: process.env.HR_UPTO } : {});
for (const n of names) {
  const r = await db.query(`select p.oid::regprocedure::text as sig, pg_get_functiondef(p.oid) as def, md5(replace(p.prosrc, chr(13), '')) as md5
                              from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = $1`, [n]);
  r.rows.forEach((x, i) => { writeFileSync(join(out, `${n}${r.rows.length > 1 ? '.' + i : ''}.sql`), `-- ${x.sig} md5 ${x.md5}\n${x.def.replace(/\r/g, '')}`); console.log('wrote', n, x.sig, x.md5); });
}
await closeReplays();
