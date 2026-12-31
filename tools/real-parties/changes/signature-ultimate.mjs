// A SIGNATURE BESIDE AN ULTIMATE, on real parties: one hero of each party that can (its seat's weapon matches) learns the Ultimate's tree to its end,
// puts the Ultimate on its bar and wears the Signature. The rest of the party plays as copied.
//   SU_BIG=battering_ram    the Ultimate (its tree's twelve points; the hero's other trees keep theirs)
//   SU_BIG=own:power_strike no Ultimate: that ability stays on the bar beside the same Talents, the other side of the comparison
//   SU_FOR=battering_ram    with own: whose tree the points go in
//   SU_SIG=pikemans_gauntlets  the Signature worn ('' for none)
//   SU_NEEDS=flame_strike   abilities put on the bar first when the hero has none of them
//   SU_SWAP=javelin         no party has one: its first hero with a weapon of SU_FROM (sword,warhammer,...) takes the best javelin, scythe or hatchets
//                           of its Level, with its own Talent points and its best combat skill
// A changed number is tried on a copy of the game: --root COPY.

const env = process.env, OWN = (env.SU_BIG || '').startsWith('own:') ? env.SU_BIG.slice(4) : null, BIG = OWN ? env.SU_FOR : env.SU_BIG;
const SIG = env.SU_SIG || null, NEEDS = (env.SU_NEEDS || '').split(',').filter(Boolean);
const SWAP = env.SU_SWAP || null, FROM = (env.SU_FROM || 'sword,warhammer,hatchets,bow').split(',');
let CORE, ROADS, XP, GEAR, ITEMS, KEYS; const done = new Map();
const RUNES = ['chalked', 'scored', 'etched', 'carved', 'graven'];
const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
function slot(id) {
  const a = CORE.ABILITIES[id], kind = a.rune && a.rune.split('_')[1];
  return { id: 'r_' + id, join: 'and', conditions: CORE.suggestedConditions({ type: 'ability', id }), action: { id, type: 'ability',
    ...(kind ? { own: RUNES.map((t) => t + '_' + kind + '_rune'), store: 'plain_' + kind + '_rune', onEmpty: 'store' } : {}) } };
}
/* a hero on the Basic Setup: the bar the game itself places, written out, without the Ultimate it would add; its food only for a hero with none */
const SEAT = { shield: 'tank', restoration: 'healer', destruction: 'mage', ranged: 'ranger', crossbow: 'ranger', club: 'melee_dps', dual_axe: 'melee_dps', javelin: 'skirmisher', scythe: 'melee_dps' };
const basic = (d, level) => CORE.heroSlots([], SEAT[d], (id) => CORE.moveOf(d, id), level).map((r) => r.slot);
/* the hero that takes the new weapon, in place: its old weapon's Talent points as numbers, or null for any other hero */
function swapped(m, party) {
  const held = party.read.members.map((x) => FROM.findIndex((k) => String(x.state.equipment.weapon).includes(k))), i = party.read.members.findIndex((x) => x.seat === m.seat);
  if (held[i] < 0 || held.some((h) => h >= 0 && h < held[i])) return null;
  const L = party.levels[i], best = [...GEAR.ids, 'banded_' + SWAP, 'practice_' + SWAP].filter((x) => x && ITEMS[x] && (ITEMS[x].reqLv || 1) <= L).sort((a, b) => ITEMS[b].iL - ITEMS[a].iL)[0];
  const steps = Object.values((m._roads || {}).weapons || {}).map((w) => w.steps || {}).sort((a, b) => sum(b) - sum(a))[0] || {};
  m.equipment = { ...m.equipment, weapon: best }; delete m.equipment.ammo; if (SWAP !== 'javelin') delete m.equipment.shield;
  m.skills = { ...m.skills, [SWAP === 'javelin' ? 'ranged' : 'melee']: Math.max(m.skills.magic, m.skills.melee, m.skills.ranged) };
  m._weaponType = KEYS.wornRoleKey(m.equipment, ITEMS); m._bar = (m._bar || []).filter((s) => s && s.action.type !== 'ability'); m._wornTraits = null;
  return steps;
}
export default {
  async setup({ load }) {
    XP = await load('src/core/xp.js'); ROADS = await load('src/data/roads.js');
    if (SIG && !(await load('src/data/signatures.js')).SIGNATURES[SIG]) throw new Error('no Signature ' + SIG);
    if (SWAP) { GEAR = (await load('src/data/gear-tiers.js')).WEAPON_FAMILIES.find((f) => f.key === SWAP); ITEMS = (await load('src/data/items.js')).ITEMS; KEYS = await load('src/data/hunt-roles.js'); }
    CORE = { ...await load('src/data/abilities.js'), ...await load('src/core/hunt/conditions.js') };
  },
  member(m, { seat, party }) {
    if (seat === 0) done.delete(party.id);
    const a = CORE.ABILITIES[BIG], d = a.disciplines[0];
    let points = null;
    if (SWAP && !done.has(party.id)) points = swapped(m, party);
    const mine = m._weaponType === 'staff' ? 'restoration' : m._weaponType === 'wand' ? 'destruction' : m._weaponType === 'hammer' ? 'club' : m._weaponType === 'axe' ? 'dual_axe' : m._weaponType;
    if (done.has(party.id) || mine !== d) return;
    done.set(party.id, seat);
    const was = points || (((m._roads || {}).weapons || {})[d] || {}).steps || {}, n = Object.values(was).sort((x, y) => y - x);
    const trees = points ? ROADS.roadsOf(d).map((x) => x.id) : Object.keys(was), others = trees.filter((t) => t !== a.tree), first = points ? null : trees.slice().sort((x, y) => was[y] - was[x])[0];
    /* the deepest tree's points move to the Ultimate's, at least the eight an Ultimate asks for; the others keep what is left, in order */
    const rest = [first, ...others].filter((t, i, l) => t && t !== a.tree && l.indexOf(t) === i);
    const steps = { [a.tree]: Math.max(8, n[0] || 0) }; rest.slice(0, n.length - 1).forEach((t, i) => { steps[t] = n[i + 1]; });
    const old = (((m._roads || {}).weapons || {})[d] || {}).picks || {}, picks = {};
    for (const [t, k] of Object.entries(steps)) {
      const r = ROADS.roadsOf(d).find((x) => x.id === t);
      if (k >= 4) picks[t + '.c1'] = old[t + '.c1'] || r.c1[0].id;
      if (k >= 8) picks[t + '.c2'] = old[t + '.c2'] || r.c2[0].id;
    }
    m._roads = { ...m._roads, weapons: { ...(m._roads || {}).weapons, [d]: { both: [], bonus: {}, picks, steps } } };
    const skill = ['restoration', 'destruction'].includes(d) ? 'magic' : ['ranged', 'crossbow', 'javelin'].includes(d) ? 'ranged' : 'melee';
    let bar = (m._bar || []).filter(Boolean);
    if (!bar.some((s) => s.action.type === 'ability')) bar = [...basic(d, XP.levelOf(m.skills, skill)).filter((s) => s.action.type === 'ability' || !bar.length), ...bar];
    /* every ability the Ultimate blocks leaves; an ability the comparison needs comes in where the Ultimate stood */
    const gone = (id) => id === BIG || (OWN ? id === OWN : id === a.pair || CORE.isMove(id, a.pair));
    bar = [slot(OWN || BIG), ...NEEDS.filter((id) => !bar.some((s) => s.action.id === id)).map(slot), ...bar.filter((s) => !gone(s.action.id))];
    m._bar = bar; m._wornSignature = SIG;
    if (env.SU_SAY) process.stderr.write(`${party.id} ${seat} ${JSON.stringify(steps)} ${bar.map((s) => s.action.id)}\n`);
  },
};
