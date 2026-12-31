// ════════════════════════════════════════════════════════════════════════
// src/session/refusal.js — AN INTENT'S REFUSAL, AS THE EDITOR READS IT. PURE.
//
// CharacterSession._settled hands every refused answer here. The server's
// validation detail (which slot, which condition, which field) goes back to the
// editor as sent, and so does the item a refusal names (hr_apply's detail, one
// level down on an edge refusal): "Needs Level 30", with the counts a
// shortfall states (a house build's bag and Storage). Nothing is decided here.
// ════════════════════════════════════════════════════════════════════════

const ITEM = /^[a-z0-9_]{1,64}$/, PIECE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const n = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);

/* The counts a shortfall states ({ have, need, bag, storage }; a house build's materials, 2027-01-10-house-from-storage.sql),
   from the answer that named the item; null when it stated no need. */
function countsOf(o) {
  if (!o || n(o.need) === null) return null;
  return { have: n(o.have), need: o.need, bag: n(o.bag), storage: n(o.storage) };
}

/* The whole numbers a market refusal states (2027-01-12-market-account.sql's taxonomy), one level down or on the answer:
   src/shell/market-words.js says them; a setup past its count (hr_setup_locked) and a title short of kills state theirs the same way. Null when it stated none. */
/* `ask`: a piece listing's locked ask, on its buy's price_above_max (1271-market-pieces.sql) */
const FIGURES = Object.freeze(['floor', 'ceiling', 'limit', 'used', 'left', 'cap', 'available', 'ask_each', 'ask', 'have', 'need', 'min_level', 'min_skill_level', 'slots', 'price', 'per_day']);
function figuresOf(b, d) {
  const out = {};
  for (const k of FIGURES) { const v = n(b[k]) !== null ? b[k] : d[k]; if (n(v) !== null) out[k] = v; }
  return Object.keys(out).length ? out : null;
}

/* What a Shop offer still needs, as the server sent it with offer_locked (1089-shop-seed-gate.sql: { farming?, plot_tier? }, each
   { need, have }); null when the answer sent none. The words are src/shell/intent-words.js offerNeedWords'. */
const needsOf = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);

/** { ok:false, error, verb, slot, condition, field, item, piece, wornBy (the hero slot that wears it), counts, reason, figures, needs, signature } from a refused answer { ok, body, error };
 *  `verb` is the engine's echo of the intent refused (its words may differ by verb: refusal-words.js REFUSAL_VERB_WORDS). */
export function refusalOf(ans) {
  const b = ans.body && typeof ans.body === 'object' ? ans.body : {};
  const d = b.detail && typeof b.detail === 'object' ? b.detail : {};
  const named = [d, d.detail, b].find((o) => o && typeof o === 'object' && typeof o.item_id === 'string' && ITEM.test(o.item_id)) || null;
  /* a saved setup's plain piece the bag lacks is named `item` (1074-setup-pieces.sql hr_hunt_preset_apply) */
  const item = named ? named.item_id : b.error === 'missing_item' && typeof b.item === 'string' && ITEM.test(b.item) ? b.item : null;
  return { ok: false, error: (typeof b.error === 'string' && b.error) || ans.error || 'refused',
    verb: typeof b.verb === 'string' && /^[a-z_]{1,32}$/.test(b.verb) ? b.verb : null,
    slot: Number.isInteger(b.slot) ? b.slot : null, condition: Number.isInteger(b.condition) ? b.condition : null,
    field: typeof b.field === 'string' ? b.field.slice(0, 32) : null, item,
    piece: typeof b.piece === 'string' && PIECE.test(b.piece) ? b.piece : null, wornBy: b.worn && Number.isInteger(b.worn.slot) ? b.worn.slot : null,
    counts: countsOf(named),
    figures: figuresOf(b, d),
    needs: needsOf(b.needs),
    /* a second Signature of a group (3693-signature-groups.sql `signature_group`): the worn one that fills it, by its name */
    signature: b.error === 'signature_group' && b.by && typeof b.by.signature === 'string' && ITEM.test(b.by.signature) ? b.by.signature : null,
    reason: typeof b.reason === 'string' && /^[a-z_]{1,24}$/.test(b.reason) ? b.reason : null };
}

/* A HERO AT A JOB DOES NOTHING ELSE (1073-k1-job-slice.sql hr_trade_job_busy): any verb that would move its pointer (a hunt, a party's
   start, a fuel run) is raised, so the answer is an HTTP 400 carrying the SQLSTATE, or the engine's error naming the raise. One word for it. */
export const JOB_OPEN_CODE = 'HRJ01';

/**
 * True when the server was reached and said no to the press: a Postgres verb's { ok:false } (HTTP 200) or the engine's (HTTP
 * 409). The screen that sent it was behind the server (another tab, another hero, the server's clock), so the hero is re-read.
 * Not a dropped network, a lost token, a closed door or a server error (no answer: press-keys.js asks about a press's), nor a rate limit (nothing was written,
 * the last envelope still stands; a re-read would feed the storm it guards). Pure.
 */
export function refusedByServer(ans) {
  if (ans && ans.error === 'unanswered') return true;   // a press nobody answered: what the server holds now is read, whatever it did
  if (!ans || ans.closed || !ans.body || typeof ans.body !== 'object') return false;
  if (ans.body.code === JOB_OPEN_CODE) return true;
  if (ans.body.ok !== false) return false;
  return (ans.ok === true || ans.status === 409) && ans.body.error !== 'rate_limited';
}

