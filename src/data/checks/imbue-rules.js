// src/data/checks/imbue-rules.js: the row checks of src/data/imbue-rules.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { GROUND_PACKS } from '../grounds/index.js';
import { IMBUE_ITEMS } from '../imbuements.js';
import { MONSTER_CLASSES } from '../monster-classes.js';
import { ELEMENTS } from '../elements.js';
import { IMBUE, IMBUE_SLOTS, IMBUE_RULES } from '../imbue-rules.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
/* the ground whose pack carries an item: where a part comes from, and whether that ground is open. The first grounds are rows of hunts.js,
   not packs, all open: their parts are IMBUE_ITEMS */
const PART_OPEN = (() => {
  const out = new Map(Object.keys(IMBUE_ITEMS).map((id) => [id, true]));
  for (const p of GROUND_PACKS) for (const id of Object.keys(p.items || {})) if (!out.has(id) || p.status === 'open') out.set(id, p.status === 'open');
  return out;
})();
/* what a condition may name (anything else would never hold) */
const METRICS = Object.freeze({ target_family: (v) => own(MONSTER_CLASSES, v), hit_element: (v) => v === 'physical' || ELEMENTS.includes(v) });

/** Every problem with the rows (the table, or a planted copy), as text; [] when sound (tests/imbue.mjs; tools/gen-flame-temper.mjs refuses to write on any). */
export function validateImbues(rows = IMBUE_RULES) {
  const out = [];
  for (const [id, r] of Object.entries(rows)) {
    if (!own(IMBUE_SLOTS, r.kind)) out.push(id + ': kind ' + r.kind + ' has no slot');
    if (!['offense', 'defense', 'heal', 'mana', 'food', 'supply'].includes(r.raises)) out.push(id + ': raises ' + r.raises);
    if (r.as !== undefined) {
      const heir = own(rows, r.as) ? rows[r.as] : null;
      if (!heir || heir.as !== undefined || heir.kind !== r.kind) out.push(id + ': plays as ' + r.as + ', no row of its slot');
    } else {
      if (!(Number.isInteger(r.pm) && r.pm > 0 && r.pm < 1000)) out.push(id + ': size ' + r.pm + ' is no permille');
      if (typeof r.tip !== 'string' || !/\{pct\}/.test(r.tip)) out.push(id + ': tip has no {pct}');
      if (['heal', 'mana'].includes(r.raises) !== !!r.leech || (r.leech && r.leech.pm !== r.pm)) out.push(id + ': a leech pays its own size, and only a leech pays');
    }
    if (r.when && !(own(METRICS, r.when.metric) && METRICS[r.when.metric](r.when.eq))) out.push(id + ': condition ' + r.when.metric + ' ' + r.when.eq + ' matches nothing the fight has');
    if (r.when && (r.when.metric === 'target_family') !== (r.raises === 'offense')) out.push(id + ': ' + r.when.metric + ' is no condition of ' + r.raises);
    if (r.parts === null) { if (!(Number.isInteger(r.band) && r.band > 0)) out.push(id + ': a retired row keeps the band it was made at'); continue; }
    if (!(Number.isInteger(r.tier) && r.tier >= 1 && r.tier <= IMBUE.bands.length)) out.push(id + ': tier ' + r.tier);
    const parts = Object.entries(r.parts || {});
    if (!parts.length) out.push(id + ': no part');
    for (const [part, n] of parts) {
      if (!(Number.isInteger(n) && n > 0)) out.push(id + ': ' + n + ' of ' + part);
      if (PART_OPEN.get(part) !== true) out.push(id + ': part ' + part + ' is on no open ground');
    }
  }
  const keys = Object.values(rows).map((r) => r.key + ':' + (r.tier || 0));
  if (new Set(keys).size !== keys.length) out.push('two imbuements share a stacking key and a tier');
  for (const kind of Object.keys(IMBUE_SLOTS)) if (!Object.values(rows).some((r) => r.kind === kind && r.parts)) out.push('no ' + kind + ' row: a hero could not fill its three slots');
  return out;
}
