// q: run one read-only SQL query on the replayed chain and print the rows (the reviewer's aid, not a probe)
//   node q.mjs "<sql>"
import { bootReplay, closeReplays } from '../../../tests/schema-replay.mjs';
const { db } = await bootReplay(process.env.HR_UPTO ? { upTo: process.env.HR_UPTO } : {});
const r = await db.query(process.argv[2]);
console.log(JSON.stringify(r.rows, null, 1).slice(0, 30000));
await closeReplays();
