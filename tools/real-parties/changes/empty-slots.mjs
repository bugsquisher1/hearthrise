// tools/real-parties/changes/empty-slots.mjs — WHAT AN ABILITY LEFT OFF THE BAR IS WORTH (the Hunt Report's Available Abilities, 2026-12-31).
//   GAP=fill   every hero with a bar set by hand gets the abilities it could use and has in no slot, each with the conditions the game suggests
//   GAP=open   the abilities a returning party was seen to leave out (OFF, by default those of the replay) are taken off every hand-set bar
const OFF = (process.env.OFF || 'frost_slam,stagger,endure,bind_wounds').split(',');
let L = null;
export default {
  async setup({ load }) {
    const [B, X, A, C, S] = await Promise.all(['src/shell/bar-groups.js', 'src/core/xp.js', 'src/data/abilities.js', 'src/core/hunt/conditions.js', 'src/data/items.js'].map(load));
    L = { ...B, ...X, ABILITIES: A.ABILITIES, suggest: C.suggestedConditions, ITEMS: S.ITEMS };
  },
  member(m, { seat, party }) {
    const bar = (m._bar || []).filter(Boolean);
    if (!bar.length) return;
    if (process.env.GAP === 'open') { m._bar = bar.filter((b) => b.action.type !== 'ability' || !OFF.includes(b.action.id)); return; }
    const slots = Array.from({ length: 20 }, (_, i) => bar[i] || { empty: true }), skills = Object.fromEntries(Object.entries(m.skills).map(([k, xp]) => [k, { level: L.skillLevelFromXp(k, xp) }]));
    const add = L.groupOffers(L.barGroups(slots, 'tank').groups, slots, L.ITEMS[m.equipment.weapon].discipline || L.ITEMS[m.equipment.weapon].style, skills).flatMap((o) => o.add);
    if (process.env.SAY) console.log(party.id, seat, add.join());
    m._bar = bar.concat(add.map((id, i) => ({ id: 'fill' + i, join: 'and', action: { type: 'ability', id }, conditions: L.suggest({ type: 'ability', id }) || [] })));
  },
};
