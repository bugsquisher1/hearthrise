// tests/hunt-core/fixtures/foe-attack-rules.js — what a row of src/data/foe-attacks.js may say. Only the guard asks, so it does not ship with
// the engine. It takes the tables as an argument, so a planted copy is judged and not the real one.
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** Every problem with the two tables against the roster, the abilities and the statuses, as strings (the spell rows' own shape is
    monster-spells.js validateSpell's). Empty = valid. */
export function attackProblems({ FOE_ATTACKS, FOE_ATTACK_SPELLS, CALL_ATTACKS }, monsters, abilities, statuses) {
  const out = [];
  const listed = new Set();
  for (const [kind, list] of Object.entries(FOE_ATTACKS)) {
    if (!own(monsters, kind)) out.push(kind + ' is no monster');
    for (const a of list) {
      if (listed.has(a.id)) out.push(a.id + ' is listed twice');
      listed.add(a.id);
      if (!own(FOE_ATTACK_SPELLS, a.id)) out.push(kind + ' names attack ' + a.id + ', which no row holds');
      if ((a.risk === undefined) === (a.kills === undefined)) out.push(a.id + ' is taught by a risk or by kills, one of them');
      if (typeof a.does !== 'string' || !a.does) out.push(a.id + ' needs its effect line (does)');
    }
  }
  for (const [kind, c] of Object.entries(CALL_ATTACKS)) {
    if (!own(monsters, kind) || (monsters[kind].called !== true && monsters[kind].worldBoss !== true)) out.push(kind + ' is no called monster');
    const of = own(FOE_ATTACKS, c.of) ? FOE_ATTACKS[c.of].map((a) => a.id) : [];
    if (!of.length || Object.keys(c.rows).sort().join() !== of.slice().sort().join()) out.push(kind + ' does not give each attack of ' + c.of + ' its number');
    for (const [id, r] of Object.entries(c.rows)) for (const [k, v] of Object.entries(r)) {
      if (!own(FOE_ATTACK_SPELLS, id) || !(FOE_ATTACK_SPELLS[id][k] > 0) || !(Number.isInteger(v) && v > 0)) out.push(kind + ': ' + id + '.' + k + ' is no number that attack has');
    }
  }
  for (const [id, r] of Object.entries(FOE_ATTACK_SPELLS)) {
    if (!listed.has(id)) out.push('attack ' + id + ' is no creature\'s');
    if (!own(abilities, r.counter) || abilities[r.counter].counter !== true) out.push(id + ' is countered by ' + r.counter + ', which is no weapon type\'s Counter');
    if (r.bracePm > 0 && !(own(abilities, r.counter) && abilities[r.counter].selfStatus)) out.push(id + ' is braced by ' + r.counter + ', which lays no status');
    if (r.lays !== undefined && (!own(statuses, r.lays) || statuses[r.lays].counter !== r.counter)) out.push(id + ' lays ' + r.lays + ', which is not a status ' + r.counter + ' takes off');
  }
  return out;
}
