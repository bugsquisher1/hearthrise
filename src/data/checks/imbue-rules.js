// src/data/checks/imbue-rules.js: the row checks of src/data/imbue-rules.js. Only tests and tools read them, so they stay out of the hunt engine the
// server runs (tests/edge-bundle.mjs) and out of the game's own files. Pure ESM.
import { GROUND_PACKS } from '../grounds/index.js';
import { MONSTER_ROLES } from '../monster-roles.js';
import { ELEMENTS } from '../elements.js';
import { IMBUE, IMBUE_SLOTS, IMBUE_RULES, EARLY_PART_HOME, PART_HOME } from '../imbue-rules.js';

const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const OPEN_GROUNDS = new Set([...GROUND_PACKS.filter((p) => p.status === 'open').map((p) => p.id), ...Object.values(EARLY_PART_HOME).map(([g]) => g)]);

/* what a condition may name: a role the monsters play, an element a blow carries (anything else would never hold) */
const METRICS = Object.freeze({ target_role: (v) => own(MONSTER_ROLES, v), hit_element: (v) => ELEMENTS.includes(v) });

/** Every problem with the rows (the table, or a planted copy), as text; [] when sound (tests/imbue.mjs; tools/gen-flame-temper.mjs refuses to write on any). */
export function validateImbues(rows = IMBUE_RULES) {
  const out = [];
  for (const [id, r] of Object.entries(rows)) {
    if (!own(IMBUE_SLOTS, r.kind)) out.push(id + ': kind ' + r.kind + ' has no slot');
    if (!['offense', 'defense', 'heal', 'mana'].includes(r.raises)) out.push(id + ': raises ' + r.raises);
    if (r.when && r.when.metric === 'in_fight') out.push(id + ': an imbuement is conditional by construction, never in_fight');
    else if (r.when && /family/.test(r.when.metric)) out.push(id + ': no imbuement keys on a monster family (D-8)');
    else if (r.when && !(own(METRICS, r.when.metric) && METRICS[r.when.metric](r.when.eq))) out.push(id + ': condition ' + r.when.metric + ' ' + r.when.eq + ' matches nothing the fight has');
    if (!r.when && !r.convert && !r.leech) out.push(id + ': no condition and no rule: it would be a flat number (04 guard 2)');
    if (r.when && !(Number.isInteger(r.fire) && r.fire >= IMBUE.steps && r.fire <= IMBUE.fireMax)) out.push(id + ': a condition fires at ' + r.fire + ' steps, not a whole number from its rated ' + IMBUE.steps + ' to ' + IMBUE.fireMax + ' (D-17)');
    if (!r.when && r.fire !== null) out.push(id + ': a rule row has no condition to fire on, so no fire size');
    if (r.convert && !ELEMENTS.includes(r.convert.element)) out.push(id + ': converts to ' + r.convert.element + ', no element the data names');
    if (r.convert && r.when) out.push(id + ': a conversion answers itself, so it takes no condition (it writes its steps or waits, D-22)');
    const home = PART_HOME.get(r.part);
    if (!home) out.push(id + ': part ' + r.part + ' is in no ground pack');
    else if (home.ground === r.best.ground) out.push(id + ': its part comes from its own best ground; every imbuement makes a trade between two grounds');
    else if (!home.open || !OPEN_GROUNDS.has(r.best.ground)) out.push(id + ': its part or its best ground is on a ground v0.3.0 does not open (D-12)');
    if (!/\{pct\}/.test(r.tip)) out.push(id + ': tip has no {pct}');
  }
  const keys = Object.values(rows).map((r) => r.key);
  if (new Set(keys).size !== keys.length) out.push('two imbuements share a stacking key');
  for (const kind of Object.keys(IMBUE_SLOTS)) if (!Object.values(rows).some((r) => r.kind === kind)) out.push('no ' + kind + ' row: a hero could not fill its three slots');
  return out;
}
