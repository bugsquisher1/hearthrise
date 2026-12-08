// tools/lib/qa-kit.mjs — the set a measured hero at Level L wears, by role, for the local measuring tools that dress
// LOCAL fixtures in an in-memory world (tools/qa/hunt-wire.local.mjs). The ladder is tests/hunt-core/fixtures/play-ground.mjs's
// full set: the tank's plate and shield, the casters' cloth (the mage's spellbook), the ranger's leather and arrows.
// tools/qa/party-soak.mjs, hunt-path-baseline.local.mjs and craft-economy.mjs still carry their own copies of it.
// mutant-anchors: none — a fixture for manual tools, not a CI guard

/** @param {number} L  the hero's Level  @param {'tank'|'healer'|'ranger'|'mage'} role  @returns {Record<string, string>} equip slot -> item id */
export function kitOf(L, role) {
  const t = L < 15 ? 0 : L < 30 ? 1 : L < 45 ? 2 : 3;
  const m = ['bronze', 'iron', 'steel', 'mithril'][t];
  const cloth = (a) => ({ helmet: a[t] + '_helmet', body: a[t] + '_body', pants: a[t] + '_pants', boots: a[t] + '_boots' });
  const casters = cloth(['apprentice', 'adept', 'scholar', 'warlock']);
  return {
    tank: { weapon: ['bronze_sword', 'iron_sword', 'steel_sword', 'mithril_sword'][t], shield: ['bronze_rimmed_shield', 'ironbound_shield', 'coppercap_shield', 'coppercap_shield'][t],
      helmet: m + '_helm', body: m + '_platebody', pants: m + '_platelegs', boots: m + '_boots' },
    healer: { weapon: ['apprentice_staff', 'oak_staff', 'willow_staff', 'maple_staff'][t], ...casters },
    ranger: { weapon: ['shortbow', 'willow_longbow', 'maple_bow', 'maple_bow'][t], ammo: 'bronze_arrows', ...cloth(['leather', 'studded', 'boarhide', 'snakeskin']) },
    mage: { weapon: ['apprentice_wand', 'oak_wand', 'willow_wand', 'maple_wand'][t], shield: ['apprentice_primer', 'oak_spellbook', 'willow_spellbook', 'maple_spellbook'][t], ...casters },
  }[role];
}
