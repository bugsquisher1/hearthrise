// supabase/functions/hr-accrue/edge-log.js — THE ONE LOG LINE AN UNEXPECTED ERROR WRITES
// (lane/hunt-recovery, 2026-12-17; engine audit 2026-12-17 finding 8).
//
// index.ts's two catches of an unexpected error (the tick's and the player door's) each write ONE line,
// `[hr-accrue] unexpected {json}`: the path, the verb, the error's name, its code and a message trimmed to 160 characters,
// scrubbed (./edge-faults.js scrubText) of anything shaped like a connection string, a password, a token, an address, an
// email or an id. No user id is ever passed in, and the exception text never reaches an answer.
import { dbCodeOf, scrubText } from './edge-faults.js';

export const UNEXPECTED_TAG = '[hr-accrue] unexpected';

/** The one structured line an unexpected error writes: { path, verb, name, code, msg }. */
export function unexpectedLine(path, verb, e) {
  const name = e && typeof e === 'object' && typeof e.name === 'string' && /^[A-Za-z]{1,40}$/.test(e.name) ? e.name : typeof e;
  return UNEXPECTED_TAG + ' ' + JSON.stringify({
    path: path === 'tick' ? 'tick' : 'player',
    verb: typeof verb === 'string' && /^[a-z0-9_]{1,40}$/.test(verb) ? verb : null,
    name,
    code: dbCodeOf(e),
    msg: scrubText(e && typeof e === 'object' && 'message' in e ? e.message : e).slice(0, 160),
  });
}
