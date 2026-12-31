// A SIGNATURE BESIDE AN ULTIMATE, on real parties: one hero of each party that can (its seat's weapon matches) learns the Ultimate's tree to its end,
// puts the Ultimate on its bar and wears the Signature. The rest of the party plays as copied.
//   SU_BIG=battering_ram    the Ultimate (its tree's twelve points; the hero's other trees keep theirs)
//   SU_BIG=own:power_strike no Ultimate: that ability stays on the bar beside the same Talents, the other side of the comparison
//   SU_FOR=battering_ram    with own: whose tree the points go in
//   SU_SIG=pikemans_gauntlets  the Signature worn ('' for none)
//   SU_NEEDS=flame_strike   abilities put on the bar first when the hero has none of them
//   SU_RULE='{"ms":3000}'   the Signature's own rule changed (what a proposal would do), on `reacts` or on the Ultimate's row
//   SU_ROW='{"hitPm":1500}' the Ultimate's own row changed

const env = process.env, OWN = (env.SU_BIG || '').startsWith('own:') ? env.SU_BIG.slice(4) : null, BIG = OWN ? env.SU_FOR : env.SU_BIG;
const SIG = env.SU_SIG || null, NEEDS = (env.SU_NEEDS || '').split(',').filter(Boolean);
let CORE, ROADS, XP; const done = new Map();
const RUNES = ['chalked', 'scored', 'etched', 'carved', 'graven'];
const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0);
function slot(id) {
  const a = CORE.ABILITIES[id], kind = a.rune && a.rune.split('_')[1];
  return { id: 'r_' + id, join: 'and', conditions: CORE.suggestedConditions({ type: 'ability', id }), action: { id, type: 'ability',
    ...(kind ? { own: RUNES.map((t) => t + '_' + kind + '_rune'), store: 'plain_' + kind + '_rune', onEmpty: 'store' } : {}) } };
}
/* the weapon's whole set, for a hero on the Basic Setup: the earlier of each pair, on its own first condition */
function whole(d, level, steps) {
  const rows = Object.values(CORE.ABILITIES).filter((a) => a.active && !a.universal && !a.tree && !(a.unlock > 1 && a.pair) && a.disciplines.includes(d) && (a.unlock || 1) <= level);
  const by = ['rune', 'area', 'control', 'protection', 'primary', 'heal', 'recovery'];
  return rows.sort((a, b) => by.indexOf(a.type) - by.indexOf(b.type)).map((a) => slot(a.id));
}
export default {
  async setup({ load }) {
    XP = await load('src/core/xp.js'); ROADS = await load('src/data/roads.js');
    CORE = { ...await load('src/data/abilities.js'), ...await load('src/core/hunt/conditions.js') };
  },
  member(m, { seat, party }) {
    if (seat === 0) done.delete(party.id);
    const a = CORE.ABILITIES[BIG], d = a.disciplines[0];
    const mine = m._weaponType === 'staff' ? 'restoration' : m._weaponType === 'wand' ? 'destruction' : m._weaponType === 'hammer' ? 'club' : m._weaponType === 'axe' ? 'dual_axe' : m._weaponType;
    if (done.has(party.id) || mine !== d) return;
    done.set(party.id, seat);
    const was = (((m._roads || {}).weapons || {})[d] || {}).steps || {}, n = Object.values(was).sort((x, y) => y - x);
    const others = Object.keys(was).filter((t) => t !== a.tree), first = Object.keys(was).sort((x, y) => was[y] - was[x])[0];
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
    if (!bar.some((s) => s.action.type === 'ability')) bar = [...whole(d, XP.levelOf(m.skills, skill), steps), ...bar];
    /* every ability the Ultimate blocks leaves; an ability the comparison needs comes in where the Ultimate stood */
    const gone = (id) => id === BIG || (OWN ? id === OWN : id === a.pair || CORE.isMove(id, a.pair));
    bar = [slot(OWN || BIG), ...NEEDS.filter((id) => !bar.some((s) => s.action.id === id)).map(slot), ...bar.filter((s) => !gone(s.action.id))];
    m._bar = bar; m._wornSignature = SIG;
    if (env.SU_SAY) process.stderr.write(`${party.id} ${seat} ${JSON.stringify(steps)} ${bar.map((s) => s.action.id)}\n`);
  },
};
