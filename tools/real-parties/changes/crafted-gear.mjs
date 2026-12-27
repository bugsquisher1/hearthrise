// tools/real-parties/changes/crafted-gear.mjs — A PLAYER WHO CRAFTS (2026-12-25): every plain piece a hero wears (standard, a cut or Fine) finished
// as its Masterwork (CARRIED=1: the Rares' bases too), and every Temper rank its Level opens on every slot it fills. Run it on a copy whose dials are the ones to judge:
//   node tools/real-parties/run.mjs --root <copy> --change tools/real-parties/changes/crafted-gear.mjs --against base.json
// CRAFTED=masterwork or CRAFTED=temper plays one alone. MW=game wears only the Masterworks the game has (MASTERWORK_BASES), MW=a,b only those bases. MW_LEVELS=60 is the extreme that proves the switch works. Not every
// base has one in the game yet; one with none gets the row the same formula would give it, so the reading is the whole idea's, unless MW says less.
const part = process.env.CRAFTED || 'both';
let CUT_OF, CUT_IDS, masterworkOf, T, levels, only = null;
export default {
  async setup({ load }) {
    ({ CUT_OF, CUT_IDS, masterworkOf } = await load('src/data/gear-cuts.js'));
    if (process.env.MW) only = new Set(process.env.MW === 'game' ? (await load('src/data/gear-cuts.js')).MASTERWORK_BASES : process.env.MW.split(','));
    if (!masterworkOf) masterworkOf = (base) => base + '_masterwork';
    T = (await load('src/data/temper.js')).TEMPER_STEPS;
    levels = Number(process.env.MW_LEVELS) || ((await load('src/data/gear-profiles.js')).MASTERWORK || { levels: 10 }).levels;
    const { ITEMS } = await load('src/data/items.js'), { statsOfRow } = await load('src/core/gear-stats.js'), { GEAR_STAT_FIELDS } = await load('src/data/gear-profiles.js');
    if (part === 'temper') return;
    for (const base of Object.keys(CUT_IDS)) {
      const b = ITEMS[base], id = masterworkOf(base);
      if (!b || !(b.iL > 0) || (ITEMS[id] && !process.env.MW_LEVELS)) continue;   // Bronze and practice gear is never finished
      const row = { ...Object.fromEntries(Object.entries(b).filter(([k]) => !GEAR_STAT_FIELDS.includes(k))), masterwork: true, cutOf: base, statsAs: base, levelsUp: levels, iL: b.iL + levels };
      ITEMS[id] = { ...row, ...statsOfRow(row, undefined, ITEMS) };
    }
  },
  member(m, { ITEMS, seat, party }) {
    /* a Rare is no plain piece, so it is never finished itself; CARRIED=1 has every Trait carried onto a Masterwork (Carry Over takes one as its base) */
    const was = party.read.members[seat], rare = ((party.perks || {})[was.user + ':' + was.slot] || {}).wornRarity || {};
    if (part !== 'temper') for (const [slot, id] of Object.entries(m.equipment)) {
      if (rare[slot] && !process.env.CARRIED) continue;
      const base = CUT_OF[id] ? CUT_OF[id].base : id, made = CUT_IDS[base] ? masterworkOf(base) : null;
      if (made && ITEMS[made] && (!only || only.has(base))) m.equipment[slot] = made;
    }
    if (part === 'masterwork') return;
    let ranks = 0;
    for (let r = 1; r <= T.ranks; r++) if (party.levels[seat] >= (r === 1 ? T.firstAt : r * T.rankEvery)) ranks = r;
    m.perks = { ...m.perks, temperSteps: Object.fromEntries(Object.keys(m.equipment).filter((s) => s !== 'ammo').map((s) => [s, ranks])) };
  },
};
