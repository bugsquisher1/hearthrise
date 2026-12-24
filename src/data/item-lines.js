// src/data/item-lines.js: the description lines of the slot ladders' and Library 2's items (src/data/slot-ladders.js, library2-items.js).
// Only the page reads them (item-descriptions.js), so they stay out of the hunt engine the server runs (tests/edge-bundle.mjs). Pure ESM.

export const SLOT_DESC = {
  bronze_arrows: 'Plain arrows with blunt bronze heads. They\'re free, and you never run out of them',
  steel_arrows: 'Arrows with needle-sharp steel points. They fly straight even at long range',
  mithril_arrows: 'Arrows with light mithril heads. They fly so fast you can barely see them, and they don\'t bend on armor',
  rune_arrows: 'Arrows with rune-carved points. They hit a lot harder than you\'d expect from something so light',
  emberhead_arrows: 'Arrows with emberforged heads that never fully cool down. They\'re still glowing when they hit',
  dawnpoint_arrows: 'Arrows with dawnsteel points. They\'re the best arrows there are, and you\'ll burn through them by the quiverful',
  bronze_bolts: 'Plain bolts with blunt bronze heads. They\'re free, and you never run out of them',
  steel_bolts: 'Short bolts with hard steel points. A crossbow drives them deep',
  mithril_bolts: 'Light mithril bolts, hard enough to go through a shield',
  rune_bolts: 'Heavy bolts with rune-carved points. Few monsters stand up after one',
  emberhead_bolts: 'Bolts with emberforged heads, still glowing when they hit',
  dawnpoint_bolts: 'Bolts with dawnsteel points, the best a crossbow can fire',

  copper_studs: 'Two small copper earrings, the kind a village smith makes for weddings. Fighters wear them for luck in a scrap',
  fang_studs: 'Wolf fangs capped in bronze and worn as earrings. Trackers wear them for an edge in every fight',
  spidereye_studs: 'A venom spider\'s eyes set in steel and worn as earrings. They help you find the soft spot on a monster',
  wraithglass_drops: 'Earrings of cold glass with a wraith\'s veil melted into them. Light looks strange coming through them',
  rubyfire_studs: 'Ruby earrings in rune-carved settings. They flash like sparks when the light hits them',
  dragon_gem_earrings: 'A dragon\'s heart-gem cut in half to make a pair of earrings. It\'s the best work a gemcutter can do',

  woolen_cloak: 'A plain wool cloak that keeps the rain off. It\'s the first cloak most people ever own',
  warband_bulwark: 'Bear pelts sewn over a steel frame and worn on your back. Every hit you take lands a little softer',
  houndskin_cloak: 'A cape for any fighter, with more force behind a blade or a hammer. Wolf pelts backed with bear hide, cut short for the swing',
  shadowsilk_cape: 'A cape of spider silk, woven tight on a cave loom. It doesn\'t move, even when you\'re running',
  dawnlit_mantle: 'A cape woven from duskwood thread with strands of dawnsteel through it. The hem shines when the sun\'s up',

  wolfbone_torc: 'A wolf bone necklace bound in bronze. Hunters keep count of their kills on it',
  spidersilk_choker: 'A tight necklace of spider silk spun with gold thread',
  warlords_torc: 'Two warlords\' badges melted down into one necklace. The second warlord didn\'t hand his over',
  dawnbound_amulet: 'A dawnsteel and dragon gem amulet on a gold chain. It\'s worth more than most towns',

  banded_signet: 'A copper ring with a bronze band around it. The Banded Company gave one to each of its soldiers',
  seam_jasper_band: 'A plain steel band cut to hold a jasper from the Warrens seams. Smiths make them in pairs, one for each hand',
  ruby_signet: 'A ruby as big as your thumbnail on a mithril band. Everyone notices it on your hand',
  spellstone_ring: 'A warlock\'s cracked spellstone wrapped in runes. It still hums when a spell goes off',
  dawnforged_signet: 'A ring forged from dawnsteel, death-steel and gold. It\'s about as tough as a ring gets',
};

/* ══════════════════════════════════════════════════════════════════════════
   6 · FLAVOUR. One line per item, medieval voice, original IP.
   ⚖ `lazlos_maul` — grave-robbing blacksmith. No show. No property. Ever.
   Descriptions describe what the item IS, never a mechanic that has not
   shipped: an unbuilt promise in a tooltip is the same lie as a broken stat.
   ══════════════════════════════════════════════════════════════════════════ */
export const LIB2_DESC = {
  lazlos_maul: 'Lazlo was a gravedigger who made this maul for the dead that climbed back out. He cast the head from old coffin fittings',
  bramble_blade: 'A short blade wrapped in thorny vine that\'s still alive. Hacking through hedges keeps it sharp',
  void_censer: 'A censer that smokes even when it\'s empty. The smoke always drifts toward something that doesn\'t belong',
  rat_stick: 'It\'s a stick, weighted at one end and worn smooth at the other, and it\'s really good for killing rats',

  chitin_helmet: 'A hood covered in overlapping bug shell. It\'s lighter than leather and cold to the touch',
  chitin_body: 'Pieces of bug shell laid like roof tiles and stitched onto a hide backing',
  chitin_pants: 'Leg armor made of shell segments that click a little with every step you take',
  chitin_boots: 'Boots capped with bug shell. A bite that would go through tanned leather won\'t get through these',
  chitin_gloves: 'Arm guards made of shell bands, with claws on the knuckles because that\'s how the shell grew',
  chitin_belt: 'A belt of linked shell plates, and each plate came off a different creature',

  watchknight_helmet: 'A closed death-steel helmet with a visor so narrow you have to turn your head to see',
  watchknight_body: 'Dark death-steel plate that doesn\'t shine. It\'s made for standing guard all night, not for charging in',
  watchknight_pants: 'Heavy death-steel leg plates. They\'re stiff enough to stand up on their own when you take them off',
  watchknight_boots: 'Death-steel boots with weighted heels, so you stay standing straight even when you\'re worn out',
  watchknight_gloves: 'Death-steel gauntlets with joints fine enough that you can still hold a cup in them',
  watchknight_belt: 'A heavy death-steel belt. Once you buckle it on, you won\'t take it off much',


  rune_essence: 'Pale stone mined from the essence rock. Every blank rune gets cut out of this',
  rune_blank: 'A square chip of stone with nothing on it yet. Runecrafting puts the mark on it',

  /* ── STAFF RUNES: SAY THE MECHANIC, THEN THE FLAVOUR (b432) ──────────────
     These were pure atmosphere, on the one screen where a player is looking at
     eleven near-identical tiles and asking "what does a rune actually DO?".
     Each line now opens with the answer — it goes in the ammo slot and raises
     Magic strength — and earns its keep as flavour afterwards.

     ⚠ THE BURN IS REAL NOW (E1, 2026-08-31): the hunt engine spends
       `ammoPerShot` on every cast, so every rung above tier 1 is spent at
       1 rune per cast. The copy below still does not SAY so, and that is a
       deliberate hold rather than an oversight: consumable-economy.md §14 hands
       the Art Director "the empty-quiver state must read on the equip doll and
       in the combat panel", and an item tooltip that says "spent" while no
       surface shows the remaining count teaches the mechanic in the worst
       possible order. These seven lines are the one place the wording changes
       when that indicator lands. */

  coarse_whetstone: 'A rough stone from a field. It\'ll sharpen anything, just not very well',
  iron_whetstone: 'An iron-backed whetstone with a groove worn down its center',
  steel_whetstone: 'A fine-grained whetstone for steel blades. It leaves an edge sharp enough to shave with',
  mithril_whetstone: 'A pale whetstone that barely wears the blade down but makes it a lot sharper',
  rune_whetstone: 'A whetstone with a rune cut into it. The rune does some of the sharpening for you',
  dawn_whetstone: 'Dawnsteel grit set in basalt. It\'s the best whetstone there is',
};
