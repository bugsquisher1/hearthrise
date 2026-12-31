// ════════════════════════════════════════════════════════════════════════
// src/data/signatures.js — THE SIGNATURES: THE SAMPLE OF 5 AND BATCH 2, THE MOVE SIGNATURES (systems, lane/signatures-sample and
// lane/signatures-batch-2, 2026-11-26; the designer's ruling docs/design/redesign/15-signature-candidates.md "Decision: count and size", the
// rows' words there, their size 19-power-ledger.md row 6, the size bar 15 "Decision: how a Signature stays inside the gear slice", read in
// PACE STEPS since lane/designer-sig-metric, 2026-11-27: 15 "Decision: the scale a Signature is sized on", "Batch 2, re-read on pace steps").
//
// A Signature is a NAMED PIECE WITH ONE FIXED RULE nothing else gives: no roll, no ranks, one home. A hero plays ONE: the first it equipped
// (the server's projection hands that one; a second worn Signature does nothing). Its size is 10 steps (half a gear tier) on the cell that
// suits it best, in the hero's gear slice beside its Traits, measured on the dominance check (29 section 3.8), never
// typed as steps: a Signature's rule is a mechanic (a shield, a cooldown, a mark moved, a reset, a timed boon), and the Lab reads what it buys.
//
// A RULE IS REACTION ROWS, the engine pieces Signatures and Traits share (src/core/hunt/reactions.js; the vocabulary the tests hold
// every row to is tests/hunt-core/fixtures/react-check.mjs), never code of its own:
//   on        the moment: hit, kill, death (any monster's, whoever's blow), heal (a cast heal landing on a hero), hp_below (the wearer's own
//             health under `belowPm` after a blow), taunt, shield_break (a shell the wearer cast), cast (the wearer's own cast landed:
//             the HP its hits took, the monsters its status landed on), absorb (a monster's blow a shell the wearer cast took), ...
//   filters   of (the moment's move), has (the moment's monster carries that status as the moment happens), belowPm (the line; a heal's
//             read at the health it started from), marked (the moment's monster carries a live Mark), clockMs
//   do        shield (pm of max health on the wearer, x a moment's count, at most capPm), reset (ms off `move`, at most capMs a cycle),
//             ready (`move` ready now), pass (what the fallen carried moves on), boon (`status` on the moment's hero, `ms` long, `pw` its
//             strength), status (on the moment's monsters, `r` tiles round the wearer, `pm` a fixed tick of the moment's damage),
//             burst (pm of the fallen's max health round it), reflect, ...
// Never x ramp (19 section 2: no ramp on what a hero finds). A reaction never sets off another (react-queue.js), so a reset, a free cast or
// an explosion from a Signature can't chain (15 "Proposed rules").
//
// THE SAMPLE (15 "Sample 5": one a seat, two homes on the scale, each a different engine piece later batches reuse):
//   #36 Cairn Belt              tank      a low-health gear shield           hp_below -> shield, its own clock
//   #6  Barrow Knight's Blade   sword     a shield from a crowd move         hit (of Sweeping Blow) -> shield 6% (the designer, 2026-11-26:
//                                         a reset per kill pays as the pull thins and read near zero; the shield pays while it is full)
//   #14 The Wood Book           mage      a reset from another move          hit (of Frost Lance) -> ready Hoarfrost (the chill filter
//                                         dropped 2026-11-26: +5.5 with it, +9.9 without, 12 seeds)
//   #18 Brewer's Apron          healer    a timed party damage buff          heal (of Circle of Renewal) -> boon Emboldened, 4 s
// BATCH 2 (15 "Batch 2": the rest of the move Signatures, #1 to #23 less the sample and #8, which waits on Stagger's branch rows; the
// readings are 15 "Batch 2, measured", each row's number the one that read inside the size bar or the doc's starting value):
//   #1  Bannerman's Pavise      tank      DROPPED (15 "Batch 2, measured"): its moment, a taunt, is about 9 Challenges and 13 monsters an
//                                         hour for the reference tank, which holds its pulls without one (-0.2, se 2.9; +0.5 pinned on its home);
//                                         its status, Blunted, is laid by #4 and #23
//   #2  Ossuary Helm            tank      cast (of Frost Slam) -> shield 2% x each monster it Chills, at most 10% (CUT from 3% and 15%: +15.8 read over the band;
//                                         sized on Muster Barrows, where it was read: the tank four never settles on Krell's Hold)
//   #3  Grave Guard's Mail      tank      RESHAPED (a readied Challenge read -1.9: the reference tank casts it 9 times an hour): shield_break
//                                         (a shell the wearer cast, whichever move laid it: the designer accepted the wider reading and the
//                                         words say "a shield you cast", 15 "Batch 2's design calls") -> Guarded at three times its row
//                                         (-30% taken, the key's cap) 8 s on that shell's hero
//   #4  Charred Saber           sword     RESHAPED (a free Flame Strike on a kill +1.5, on every hit +2.6: a sword's damage buys no held
//                                         depth): cast (of Flame Strike) -> Blunted on its target (its next blow at half)
//   #5  Pikeman's Gauntlets     sword     hit (of Flame Strike) -> Power Strike ready
//   #7  Floodwater Hatchets     axes      cast (of Rend) -> Poison, 20% of the cast's damage over 6 s
//   #9  Lurcher's Collar        ranger    REWRITTEN for a long fight (15 "The sample, re-read": the moved Mark read 0): hit on a marked
//                                         monster -> a Bleed stack, once every 2 s (the stacks build over a fight, so a boss or a brute; the
//                                         clock from 4 s, lane/designer-sig-metric: 4.2 pace steps at 4 s, 9.3 at 2 s)
//   #10 Coal Runner's Bow       ranger    RESHAPED (the Roads' Burning Volley lays burning ground): kill (of Flame Volley) -> Volley ready, 10 s
//   #11 Provost's Longbow       ranger    hit (of Precision Shot) -> 1 s off Flame Volley and off Raking Shot
//   #12 Wyvern Barb Crossbow    ranger    RESHAPED (the Roads' Bleeding Rake lays the Bleed): hit (of Raking Shot) -> Poison, 20% of the hit
//                                         (under at 20% and 35%: dark, reshaped before it turns on; Poison stays #7's, 15 "Batch 2's design calls")
//   #13 Hall Fire Wand          mage      kill (of Fireball) -> burst, 30% of the fallen's max health on every monster next to it
//   #15 Catacomb Shroud         mage      hit (of Hoarfrost) -> Silenced 3 s (sized on Krell's Hold, where its Silence stops the Pyre Priests)
//   #16 Lamplighter's Robe      mage      shield_break (its own Arcane Barrier) -> Kindled (its next Fireball or Frost Lance +30%)
//   #17 Bargeman's Pole         healer    heal (of Greater Mend) on a target under 60% (2026-12-23: parties stay healthier, half met it too seldom) -> Guarded (-10% taken) 2 s
//                                         (-15% for 4 s at 60% read +27.6, cut; as it stands +11.3, 12 seeds x 8 h on Muster)
//   #21 Drover's Hat            healer    absorb (a shell the wearer cast: a healer's is Protective Ward) -> reflect 25% on the attacker (CUT
//                                         from 50%, lane/designer-sig-metric: 19.6 pace steps on Ox Road, over the band; 25% read 9.2)
//   #23 Ferry Pennies           any       RESHAPED (Mend under 20% read +0.3: Steady falls back at 25%; a Chill under 40% +2.0): the
//                                         wearer's recovery ability begun under 60% (45% until 2026-12-23) -> Blunted (the next blow at half) on
//                                         every monster next to the wearer (+3.5 (2.6): Stand Fast already cuts what comes after it)
// NOT BUILT in batch 2: #19 and #20 (their mana rules CUT, 15 "Batch 2's design calls": drinks are always sold, so mana is a coin cost and
// never binds a hunt; batch 3 wrote each a new rule), #8 (Stagger's).
// BATCH 3 (15 "Decision: count and size" batch 3, lane/signatures-batch-3, 2026-11-27: the runes, procs, low health, utility rows,
// #19 and #20's new rules, the Challenge's; the readings are 15 "Batch 3, measured"). Every rule a reaction row on the pieces above or a new
// general one (a `pull` moment, the moment's monsters `list`, the filters `family` `single` `boss`, `every` moments, the doers'
// `to`), except one that is no reaction and reads `signature` where it acts: `saves` (abilities.js fire):
//   #1  Bannerman's Pavise      tank      taunt -> Armor Break on each monster the Challenge took (#1's Blunted read 0: a new rule, its home kept)
//   #19 Lock-Keeper's Chain     healer    RESHAPED 2026-12-23 (readying a Spring Tide paid nothing): no reaction, an `aura`: while Spring Tide recharges
//                                         the whole party takes 4% less (signature-auras.js): +11.1 (3.1), 12 seeds x 8 h on Muster. 10% read +26.8
//   #20 Greened Bracers         healer    cast (of Pestilence) -> Steeped on the wearer: its next Greater Mend +30%
//   #22 Slake Waders            any       kill -> heal 4% of its max health ("while you hunt alone" until 2026-12-22: every account hunts as a four)
//   #24 Stoker's Ring           mage      hit (a Fire rune spell, on a chilled monster) -> echo 20% of the hit a sub-step later
//   #25 The Cold Candle         mage      saves: every third Ice rune spell buys or spends no rune (a coin piece: the market's, 13-security-list N-14)
//   #26 Thrower's Ring          healer    shield_break (a shell the wearer cast) -> that shell's hero heals 6% of its max health
//   #27 Riverstone Earrings     healer    heal (a Water rune heal) -> the hero healed gets mana of 10% of the HP it landed (a coin piece)
//   #28 Vault Leech Ring        healer    death (a monster carrying the wearer's Sickness) -> pass the Sickness on
//   #29 Fledgling Claw          axes      cast (a Rupture rune spell) -> one Bleed stack more on each monster it Bleeds (2026-12-23: the raised
//                                         stack cap it carried read 0, a monster dies at two stacks)
//   #31 The Cellar Key          healer    death, every fifth -> heal each hero of the party 3% of its max health ("a 20% chance" drawn by no dice)
//   #33 Teamster's Mitts        tank      kill -> 2% of the wearer's max mana (a coin piece)
//   #38 Drowned Signet          ranger    hit leaving a monster under half -> Emboldened at 0.7 of its row, 4 s, on each hero of the party
//                                         (2026-12-23: a boss left under 25%, once a boss, read 0.1% party XP)
//   #42 Night Carter's Boots    tank      pull -> Chill 3 s on every monster of the pull's pack
//   #43 Bull's Tooth            ranger    kill (a single-target blow) -> carry its overkill to the nearest monster
// BATCH 3'S UNDER ROWS, RULED (game designer, lane/designer-sig-batch4, 2026-11-28; 15 "Batch 3's under rows, ruled"; each row's reading there):
//   #1  Bannerman's Pavise      taunt -> Guarded at 1.25 times its row (-12.5% taken) 3 s on each hero of the party (the Challenge's Signature)
//   #42 Night Carter's Boots    ally_hit under 45% -> Blunted on the striker (in band, fails the spread: batch 4 adds a stalker filter)
//   #24 Stoker's Ring           cast (an Ice rune spell) -> Stoked on the wearer: its next Fire rune spell +45% (statuses.js stoked)
//   #25 The Cold Candle         saves every Ice rune spell (`every: 1`; a coin piece on the coin bar)
//   #27 Riverstone Earrings     heal (a Water rune heal) -> 0.5% of the wearer's own max mana (a coin piece)
//   #31 The Cellar Key          ally_hit under 30% -> heal that ally 2% of its max, once every 30 s an ally (sized on Carter's Rest, its home)
//   #43 Bull's Tooth            hit (single-target) leaving a monster under 30% -> echo of all of it (in band, fails the spread: a brute filter)
// RULED OUT, their rows as batch 3 built them until batch 4 rewrites each on its piece (HANDOFFS 2026-11-28 designer-sig-batch4): #26
// Thrower's Ring (a broken shell's breaker Blunted), #28 Vault Leech Ring (Sickness on the monster attacking the lowest ally), #33 Teamster's
// Mitts (Power Strike's Signature: a one-monster taunt).
// LEFT FOR BATCH 4 (their pieces are no reaction): the auras #34 and #35 and the pair #45 and #46 (a standing effect, by distance or by a
// partner in the party), the mana-cost rows #32, #37 and #44 (a cast that costs no mana or costs health), #40 (the drop roller's remains,
// lane/drop-formula's roller) and #41 (an arrow returned: the reference ranger shoots store arrows bought a shot, so a returned arrow is a
// refund or a minted item, a money call). #30 and #8 wait on their moves; #36 and #39 are the sample's and cut.
//
// BATCH 4 (lane/signatures-batch-4, 2026-11-28; HANDOFFS 2026-11-28 designer-sig-batch4, 15 "Batch 4: what is left, and the pieces it
// needs"), 14 rows on the engine pieces P1 to P9, each built once for all its rows:
//   #26 Thrower's Ring          P5 shield_break carries its breaker (`src`) -> Blunted on the monster that broke the shell
//   #28 Vault Leech Ring        P6 cast (a Poison rune spell) -> Sickness on the monster attacking the lowest hero of the party (`at`)
//   #33 Teamster's Mitts        P4 hit (of Power Strike) -> taunt: a monster on an ally turns on the wearer, held 4 s (Power Strike's)
//   #42 Night Carter's Boots, #43 Bull's Tooth   P9 a monster role (`role`): a stalker's blow, a brute hit
//   #32 Ledger Ring, #37 Lychgate Leggings, #44 Pyre Priest's Hood   P2 `costs`: what a cast of its kind pays instead of its mana
//                               (src/core/hunt/signature-costs.js)
//   #41 Brood Bracers           P3 `saves: { ammo }`: an arrow taken from nowhere after five landed shots, never minted (13 N-14)
//   #34 Sergeant's Cape, #35 Gatekeeper's Plate, #45 Convoy Bell, #46 Lead Rein   P1 `aura`: a standing effect round the wearer or on
//                               its partner (`with`), on a line (`belowPm`) (src/core/hunt/signature-auras.js)
//   #40 Hearth Mason's Cloak    P7 `save`: a would-be death of the party left at 1 HP, once an hour; the pull falls back
//                               (src/core/hunt/fall-save.js)
// P8 (the boss cell, tools) is not built: CONFLICTS 2026-11-28 signatures-batch-4.
//
// BATCH 5'S RULINGS (lane/designer-sig-batch5, 2026-11-28): the rows set and cut, each reading in 15 "Batch 4's calls and the out-of-band
// rows, ruled"; the cut rows stay as batch 4 built them until batch 5 rewrites each (HANDOFFS 2026-11-28 designer-sig-batch5).
// BATCH 5 BUILT (lane/signatures-batch-5, 2026-11-28; 15 "Batch 5, built and measured"), each piece once for all its rows:
//   #8  Stable Troll's Maul     interrupt (the wind-ups a Stagger ended, n) -> a shield of 10% a wind-up
//   #47 Ledgehide Breeches      windup (a monster beside the wearer winds up at an ally within 1 tile) -> cast Parry at that monster
//   #48 Troll Picker's Hooks    cast (of Gash, min 3) -> Whetted on the wearer: its next Rend +40%
//   #18 Brewer's Apron          cast (of Circle of Renewal) -> heal again: the lowest of those it healed, by its own heal's amount
//   #26 Thrower's Ring          raise: Earth rune shells twice as strong (RAISED from 30%, the size bar's own rule)
//   #33 Teamster's Mitts        cast (of Power Strike) -> Braced on the wearer: the next blow at it at half
//   #42 Night Carter's Boots    windup at an ally under half -> Blunted on its caster: that blow at half
//   #25 The Cold Candle         saves Frost Lance's rune only (`saves.of`)
// #29 and #38 have new rules since 2026-12-23 (their rows).
// BATCH 6 (the zones thread, 2026-12-15; 15 "Batch 6, the last-pool grounds"), one a staged ground, no drop row until it opens:
//   #49 Flesher's Strop         hit (of Precision Shot) -> echo 70%
//   #50 Burnmaster's Tally      hit (of Fireball, on a Chilled monster) -> echo 100%, and Guarded on the party 10 s (+6.2, just under: a reaction's pm stops at 1000)
//   #51 Sallow's Wreath         cast (of Pestilence) -> heal the party 3.5% of max health
//   #52 Kobold Idol             cast (of Flame Strike) -> Emboldened on the party, 4 s
//   #53 Grave Lantern           pull -> a shield of 10% a monster of the pack, at most 50%
// BATCH 7 (2026-12-22; 15 "Batch 7"), the first under Level 40, live with its drop row:
//   #54 Quarry Chain            hit_taken (three or more monsters on the wearer) -> Guarded, 4 s, its own clock of 6 s
//   #55 Klappa's Klub           cast (of Sweeping Blow, 3 monsters hit) -> the wearer's next Sunder Armor or Anvil Drop doubled (2026-12-24)
//
// `home` is where it drops, as 24-content-pipeline.md section 4's contract reads it (tests/content-coherence.mjs CC-6): { kind, id } with
// kind 'monster' (MONSTERS), 'ground' (HUNT_GROUNDS: the Flooded Wing) or 'chest' (a Hearth Chest key: the Tower's Bronze lock); `move` the
// move a move Signature belongs to (every live move gets one, CC-5). `best` is the seat (src/data/hunt-roles.js HUNT_ROLES) and the ground it
// is sized on; a home off the Danger scale, or one whose reference four sits at its top (the tank's on Hask's Ford, Pyre Field and the Bone
// Wing), is sized on a scale ground its seat meets with room over the plain four (the doc says which). `slot` the equip slot its piece
// fills; `weapon` the weapon kind a weapon Signature is (src/data/items.js weaponType: its piece is that weapon). `needs` 'any_shield': the rule
// starts from any shield its wearer casts, not from `move` alone (the card's Requires row, src/shell/item-lore.js signatureNeedOf).
//
// LIVE IN v0.3.0, THE 23 OF SIGNATURE_DROPS (lane/cloud-signatures-drop, 2026-12-05; 20-v030-the-roads.md 1.3): SIGNATURE_RULES.live is
// the data's twin of the server's `signatures` switch (lit by the arming file after the land, 1158-arm-signatures.sql). A Signature drops
// only from its row in SIGNATURE_DROPS below (src/core/signature-roll.js, handed only on the server's switch); the hero plays the one the
// server's projection hands it (hr_worn_signature_of), and no other src or server file names `wornSignature` (tests/hunt-core/
// signature-rules.mjs live). The rows with no drop row stay in data, sized and played by the Lab, and drop nowhere.
//
// THE TEXT (Tyler 2026-12-26, on Pikeman's Gauntlets naming eight abilities of two weapons in one line: "What????"). `tip` is one sentence, and its
// abilities are filled for the hero it is told to, never typed: {by} what starts the rule, {move} and {moves} what the rule readies or raises ("A or B",
// "A and B"). `tipFor` is the sentence of a weapon type that starts the rule another way. Read only through src/shell/item-lore.js
// signatureRuleOf; tests/signature-words.mjs holds every one to its rule.
//
// AN ULTIMATE STARTS THE RULE OF THE MOVE IT BLOCKS (Tyler, 2026-12-30: 13 Signatures went quiet beside one). With no word here it starts it as that move would
// (abilities.js standsFor: its hits, its cast), and the sentence names it. An Ultimate comes every 40 s, a fourth or a fifth as often as the abilities it
// blocks, so one whose rule works once a cast lasts longer, or does more, when an Ultimate starts it (2026-12-30). `ultimates` is for one that can't: { its id: { tip, reacts } }, a rule of its own in the
// place of the plain one. A row there with an `of` is started by that move and pays the Ultimate (Pikeman's Gauntlets). A whole reset never reaches an Ultimate.
//
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const sig = (row) => Object.freeze({ ...row, home: Object.freeze(row.home), best: Object.freeze(row.best),
  ...(row.saves ? { saves: Object.freeze({ ...row.saves }) } : {}),
  ...(row.costs ? { costs: Object.freeze({ ...row.costs }) } : {}), ...(row.aura ? { aura: Object.freeze({ ...row.aura }) } : {}), ...(row.save ? { save: Object.freeze({ ...row.save }) } : {}),
  ...(row.gathers ? { gathers: Object.freeze({ ...row.gathers }) } : {}),
  ...Object.fromEntries(['follows', 'skewers', 'also', 'keeps'].filter((k) => row[k]).map((k) => [k, Object.freeze({ ...row[k], ...(Array.isArray(row[k].of) ? { of: Object.freeze(row[k].of) } : {}) })])),
  ...(row.ultimates ? { ultimates: Object.freeze(Object.fromEntries(Object.entries(row.ultimates).map(([k, o]) => [k, Object.freeze({ tip: o.tip, reacts: Object.freeze(o.reacts.map((r) => Object.freeze({ ...r }))) })]))) } : {}),
  ...(row.tipFor ? { tipFor: Object.freeze({ ...row.tipFor }) } : {}),
  ...(row.raise ? { raise: Object.freeze({ ...row.raise }) } : {}),
  reacts: Object.freeze(row.reacts.map((r) => Object.freeze({ ...r }))) });

export const SIGNATURES = Object.freeze({
  cairn_belt: sig({ id: 'cairn_belt', n: 36, name: 'Cairn Belt', slot: 'belt',
    home: { kind: 'monster', id: 'cairn_wight' }, best: { seat: 'tank', ground: 'muster_barrows' },
    tip: 'When you drop below 30% health, gain a shield equal to 25% of your max health (60s cooldown)',
    reacts: [{ on: 'hp_below', belowPm: 300, do: 'shield', pm: 250, clockMs: 60000 }] }),
  barrow_knights_blade: sig({ id: 'barrow_knights_blade', n: 6, name: 'Barrow Knight\'s Blade', slot: 'weapon', weapon: 'sword', move: 'turning_cut',
    /* RE-HOMED (lane/cloud-signatures-drop, 20 1.3 "Muster: 5, 6, 36"): Muster's own Barrow Knight, muster_knight; barrow_knight spawns nowhere */
    home: { kind: 'monster', id: 'muster_knight' }, best: { seat: 'melee_dps', ground: 'muster_barrows' },
    tip: 'When {by} hits, gain a shield equal to 6% of your max health',
    ultimates: { battering_ram: { tip: 'When {by} hits, gain a shield equal to 18% of your max health', reacts: [{ on: 'hit', do: 'shield', pm: 180 }] } },
    /* (a sword and shield casts no area strike of its own since 2026-12-23: its Power Strike counts there, or the Shield Bash in its place, never Lunge) */
    reacts: [{ on: 'hit', of: 'turning_cut', do: 'shield', pm: 60 }, { on: 'hit', of: 'power_strike', itself: true, do: 'shield', pm: 60 }, { on: 'hit', of: 'shield_bash', do: 'shield', pm: 60 }] }),
  lurchers_collar: sig({ id: 'lurchers_collar', n: 9, name: 'Ash Wolf\'s Fang', slot: 'necklace', move: 'hunters_mark',
    home: { kind: 'monster', id: 'lurcher' }, best: { seat: 'ranger', ground: 'muster_barrows' },
    tip: 'Your hits on the target of Hunter\'s Mark add a Bleed stack (once every 2s)',
    reacts: [{ on: 'hit', marked: true, do: 'status', status: 'bleed', clockMs: 2000 }] }),
  the_wood_book: sig({ id: 'the_wood_book', n: 14, name: 'The Wood Book', slot: 'shield', move: 'frost_lance',
    home: { kind: 'monster', id: 'keeper_dunn' }, best: { seat: 'mage', ground: 'muster_barrows' },
    tip: 'When {by} hits, the cooldown of {move} resets',
    reacts: [{ on: 'hit', of: 'frost_lance', do: 'ready', move: 'hoarfrost' }] }),
  brewers_apron: sig({ id: 'brewers_apron', n: 18, name: 'Brewer\'s Apron', slot: 'body', move: 'circle_of_renewal',
    home: { kind: 'monster', id: 'troll_brewer' }, best: { seat: 'healer', ground: 'carters_rest' },
    /* (the Staff's two party heals: Purifying Spring joined the Circle 2026-12-23) */
    tip: 'When you use {by}, the ally with the lowest health is healed a second time',
    reacts: [{ on: 'cast', of: 'circle_of_renewal', do: 'heal', to: 'again', pm: 1000 }, { on: 'cast', of: 'clear_spring', do: 'heal', to: 'again', pm: 1000 }] }),

  /* ── BATCH 2 (lane/signatures-batch-2) ── */
  ossuary_helm: sig({ id: 'ossuary_helm', n: 2, name: 'Ossuary Helm', slot: 'helmet', move: 'frost_slam',
    home: { kind: 'monster', id: 'bone_wall' }, best: { seat: 'tank', ground: 'muster_barrows' },
    tip: 'When Frost Slam Chills enemies, gain a shield equal to 2% of your max health for each one (up to 10%)',
    reacts: [{ on: 'cast', of: 'frost_slam', itself: true, do: 'shield', pm: 20, capPm: 100 }] }),
  grave_guards_mail: sig({ id: 'grave_guards_mail', n: 3, name: 'Grave Guard\'s Mail', slot: 'body', move: 'shelter', needs: 'any_shield',
    home: { kind: 'monster', id: 'grave_guard' }, best: { seat: 'tank', ground: 'muster_barrows' },
    tip: 'When a shield you cast breaks, that hero takes 30% less damage for 8s',
    /* (no Ultimate casts a shield, and each of these blocks the ones its weapon has) */
    ultimates: Object.fromEntries(['get_behind_me', 'breaking_wave', 'turned_to_a_toad'].map((id) => [id, { tip: 'When you use {by}, the party member with the lowest health takes 30% less damage for 16s',
      reacts: [{ on: 'cast', do: 'boon', to: 'lowest', status: 'guarded', pw: 3000, ms: 16000 }] }])),
    reacts: [{ on: 'shield_break', do: 'boon', status: 'guarded', pw: 3000, ms: 8000 }] }),
  charred_sabre: sig({ id: 'charred_sabre', n: 4, name: 'Charred Saber', slot: 'weapon', weapon: 'sword', move: 'flame_strike',
    home: { kind: 'monster', id: 'charred_pikeman' }, best: { seat: 'melee_dps', ground: 'pyre_field' },
    tip: 'When you use {by}, the target\'s next attack deals half damage',
    ultimates: { give_it_back: { tip: 'When you use {by}, the next attack from each adjacent enemy deals half damage', reacts: [{ on: 'cast', do: 'status', status: 'blunted', r: 1 }] } },
    reacts: [{ on: 'cast', of: 'flame_strike', do: 'status', status: 'blunted' }] }),
  pikemans_gauntlets: sig({ id: 'pikemans_gauntlets', n: 5, name: 'Pikeman\'s Gauntlets', slot: 'gloves', move: 'flame_strike',
    home: { kind: 'monster', id: 'barrow_pikeman' }, best: { seat: 'melee_dps', ground: 'muster_barrows' },
    tip: 'When {by} hits, the cooldown of {move} resets and its next use deals double damage',
    ultimates: { give_it_back: { tip: 'When Give It Back hits, the cooldown of {move} resets and its next use deals double damage. When {move} hits, the cooldown of Give It Back drops by 3s',
      reacts: [{ on: 'hit', of: 'power_strike', do: 'reset', move: 'give_it_back', ms: 3000, capMs: 40000 }] },
    battering_ram: { tip: 'When {by} hits, the cooldown of Battering Ram drops by 3s', reacts: [{ on: 'hit', of: 'flame_strike', do: 'reset', move: 'battering_ram', ms: 3000, capMs: 40000 }] } },
    reacts: [{ on: 'hit', of: 'flame_strike', do: 'ready', move: 'power_strike' }, { on: 'hit', of: 'flame_strike', do: 'boon', to: 'self', status: 'drilled', onBar: true }] }),
  floodwater_hatchets: sig({ id: 'floodwater_hatchets', n: 7, name: 'Floodwater Hatchets', slot: 'weapon', weapon: 'axe', move: 'rend',
    home: { kind: 'ground', id: 'catacomb_flooded_wing' }, best: { seat: 'melee_dps', ground: 'catacomb_flooded_wing' },
    tip: 'Rend also applies Poison, dealing 20% of Rend\'s damage over 6s',
    reacts: [{ on: 'cast', of: 'rend', do: 'status', status: 'poison', pm: 200 }] }),
  coal_runners_bow: sig({ id: 'coal_runners_bow', n: 10, name: 'Coal Runner\'s Bow', slot: 'weapon', weapon: 'ranged', move: 'flame_volley',
    home: { kind: 'monster', id: 'coal_runner' }, best: { seat: 'ranger', ground: 'ox_road' },
    tip: 'When {by} kills an enemy, its cooldown resets (once every 10s)',
    reacts: [{ on: 'kill', of: 'flame_volley', do: 'ready', move: 'flame_volley', clockMs: 10000 }] }),
  provosts_longbow: sig({ id: 'provosts_longbow', n: 11, name: 'Provost\'s Longbow', slot: 'weapon', weapon: 'ranged', move: 'precision_shot',
    home: { kind: 'monster', id: 'provost' }, best: { seat: 'ranger', ground: 'pyre_field' },
    tip: 'When {by} hits, the cooldowns of {moves} drop by 1s',
    reacts: [{ on: 'hit', of: 'precision_shot', do: 'reset', move: 'flame_volley', ms: 1000, capMs: 4000 },
      { on: 'hit', of: 'precision_shot', do: 'reset', move: 'raking_shot', ms: 1000, capMs: 4000 }] }),
  wyvern_barb_crossbow: sig({ id: 'wyvern_barb_crossbow', n: 12, name: 'Wyvern Barb Crossbow', slot: 'weapon', weapon: 'ranged', move: 'raking_shot',
    home: { kind: 'monster', id: 'crag_wyvern' }, best: { seat: 'ranger', ground: 'wyvern_roost' },
    tip: '{by} also applies Poison to every enemy it hits, dealing 20% of its damage over 6s',
    reacts: [{ on: 'hit', of: 'raking_shot', do: 'status', status: 'poison', pm: 200 }] }),
  hall_fire_wand: sig({ id: 'hall_fire_wand', n: 13, name: 'Hall Fire Wand', slot: 'weapon', weapon: 'magic', move: 'fireball',
    home: { kind: 'monster', id: 'lord_krell' }, best: { seat: 'mage', ground: 'krells_hold' },
    tip: 'When {by} kills an enemy, the body explodes and deals 30% of its max health as damage to adjacent enemies',
    reacts: [{ on: 'kill', of: 'fireball', do: 'burst', pm: 300, r: 1 }] }),
  catacomb_shroud: sig({ id: 'catacomb_shroud', n: 15, name: 'Catacomb Shroud', slot: 'body', move: 'hoarfrost',
    home: { kind: 'monster', id: 'shrouded_pauper' }, best: { seat: 'mage', ground: 'krells_hold' },
    tip: 'Enemies hit by {by} are Silenced for 3s',
    /* (Reflection hits nothing of its own) */
    ultimates: { reflection: { tip: 'When you use {by}, enemies within 6 tiles are Silenced for 3s', reacts: [{ on: 'cast', do: 'status', status: 'silenced', ms: 3000, r: 6 }] } },
    reacts: [{ on: 'hit', of: 'hoarfrost', do: 'status', status: 'silenced', ms: 3000 }, { on: 'hit', of: 'unwrite', do: 'status', status: 'silenced', ms: 3000 }] }),
  lamplighters_robe: sig({ id: 'lamplighters_robe', n: 16, name: 'Lamplighter\'s Robe', slot: 'body', move: 'arcane_barrier',
    home: { kind: 'chest', id: 'bronze' }, best: { seat: 'mage', ground: 'pyre_field' },
    tip: 'When your Arcane Barrier breaks, your next {move} deals 30% more damage',
    reacts: [{ on: 'shield_break', do: 'boon', status: 'kindled' }] }),
  bargemans_pole: sig({ id: 'bargemans_pole', n: 17, name: 'Bargeman\'s Pole', slot: 'weapon', weapon: 'magic', move: 'greater_mend',
    home: { kind: 'monster', id: 'bargeman' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'When you heal a target below 45% health with {by}, that target takes 10% less damage for 2s',
    reacts: [{ on: 'heal', of: 'greater_mend', belowPm: 450, do: 'boon', status: 'guarded', ms: 2000 }] }),
  drovers_hat: sig({ id: 'drovers_hat', n: 21, name: 'Drover\'s Hat', slot: 'helmet', move: 'protective_ward', needs: 'any_shield',
    home: { kind: 'monster', id: 'drover' }, best: { seat: 'healer', ground: 'ox_road' },
    tip: 'Shields you cast return 25% of the damage they absorb to the attacker',
    reacts: [{ on: 'absorb', do: 'reflect', pm: 250 }] }),
  ferry_pennies: sig({ id: 'ferry_pennies', n: 23, name: 'Ferry Pennies', slot: 'earrings', move: 'mend',
    home: { kind: 'monster', id: 'fordsunk' }, best: { seat: 'tank', ground: 'muster_barrows' },
    tip: 'When you use a recovery ability below 60% health, the next attack from each adjacent enemy deals half damage',
    ultimates: Object.fromEntries(['not_yet', 'harvest_supper'].map((id) => [id, { tip: 'When you use {by} below 60% health, the next 3 attacks from each adjacent enemy deal half damage', reacts: [{ on: 'cast', belowPm: 600, do: 'status', status: 'blunted_three', times: 3, r: 1 }] }])),
    /* (on the cast, not the heal: a sword's and the axes' recovery heal by the damage they do, so no heal of theirs starts under the line) */
    reacts: [{ on: 'cast', of: 'mend', belowPm: 600, do: 'status', status: 'blunted', r: 1 }] }),

  /* ── BATCH 3 (lane/signatures-batch-3) ── */
  bannermans_pavise: sig({ id: 'bannermans_pavise', n: 1, name: 'Bannerman\'s Pavise', slot: 'shield', move: 'challenge',
    home: { kind: 'monster', id: 'bannerman' }, best: { seat: 'tank', ground: 'muster_barrows' },
    tip: 'When you use {by}, your party takes 12.5% less damage for 3s',
    reacts: [{ on: 'taunt', do: 'boon', to: 'party', status: 'guarded', pw: 1250, ms: 3000 },
      { on: 'hit', of: 'shield_throw', do: 'boon', to: 'party', status: 'guarded', pw: 1250, ms: 3000 },
      { on: 'hit', of: 'pinning_throw', do: 'boon', to: 'party', status: 'guarded', pw: 1250, ms: 3000 }] }),
  lock_keepers_chain: sig({ id: 'lock_keepers_chain', n: 19, name: 'Lock-Keeper\'s Chain', slot: 'necklace', move: 'spring_tide',
    home: { kind: 'chest', id: 'gold' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'Your party takes 4% less damage while {by} is on cooldown',
    aura: { takenPm: -40, to: 'party', after: 'spring_tide' }, reacts: [] }),
  greened_bracers: sig({ id: 'greened_bracers', n: 20, name: 'Greened Bracers', slot: 'gloves', move: 'green_sickness',
    home: { kind: 'monster', id: 'greened_pikeman' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'When you use {by}, your next {move} heals 30% more',
    ultimates: { nothing_wasted: { tip: 'When you use {by}, your next 4 uses of {move} heal 30% more', reacts: [{ on: 'cast', do: 'boon', to: 'self', status: 'steeped_four', times: 4 }] } },
    reacts: [{ on: 'cast', of: 'green_sickness', do: 'boon', to: 'self', status: 'steeped' }] }),
  slake_waders: sig({ id: 'slake_waders', n: 22, name: 'Slake Waders', slot: 'boots',
    home: { kind: 'monster', id: 'mudlark' }, best: { seat: 'melee_dps', ground: 'the_slake' },
    tip: 'Each kill heals you for 4% of max health',
    reacts: [{ on: 'kill', do: 'heal', to: 'self', pm: 40 }] }),
  stokers_ring: sig({ id: 'stokers_ring', n: 24, name: 'Stoker\'s Ring', slot: 'ring', family: 'fire',
    home: { kind: 'monster', id: 'stoker' }, best: { seat: 'mage', ground: 'muster_barrows' },
    tip: 'When you cast an Ice rune spell, your next Fire rune spell deals 45% more damage',
    /* (Give It Back blocks a sword and shield's one Fire rune spell: statuses.js stoked `castBig`) */
    ultimates: { give_it_back: { tip: 'When you cast an Ice rune spell, your next Give It Back deals 45% more damage', reacts: [] } },
    reacts: [{ on: 'cast', family: 'ice', do: 'boon', to: 'self', status: 'stoked' }] }),
  throwers_ring: sig({ id: 'throwers_ring', n: 26, name: 'Thrower\'s Ring', slot: 'ring', family: 'earth',
    home: { kind: 'monster', id: 'slate_thrower' }, best: { seat: 'healer', ground: 'muster_barrows' },
    /* (RAISED from 30%, lane/signatures-batch-5: 30% read -3.9 (3.1) pace steps on the Muster healer, twice as strong 7.7 (3.3): 15 "Batch
       5, built and measured") */
    tip: 'Earth rune shields you cast are twice as strong',
    raise: { family: 'earth', pm: 1000, of: 'shell' }, reacts: [] }),
  the_cold_candle: sig({ id: 'the_cold_candle', n: 25, name: 'The Cold Candle', slot: 'necklace', family: 'ice',
    home: { kind: 'monster', id: 'keeper_dunn' }, best: { seat: 'mage', ground: 'muster_barrows' },
    tip: 'Frost Lance uses no runes',
    saves: { family: 'ice', every: 1, of: 'frost_lance' }, reacts: [] }),
  fledgling_claw: sig({ id: 'fledgling_claw', n: 29, name: 'Fledgling Claw', slot: 'necklace', family: 'rupture',
    home: { kind: 'monster', id: 'wyvern_fledgling' }, best: { seat: 'melee_dps', ground: 'muster_barrows' },
    /* (2026-12-23: the raised stack cap read 0: a monster died at two stacks. One more pays from the first cast) */
    tip: 'Rupture rune spells apply 1 more Bleed stack',
    reacts: [{ on: 'cast', family: 'rupture', do: 'status', status: 'bleed' }] }),
  riverstone_earrings: sig({ id: 'riverstone_earrings', n: 27, name: 'Riverstone Earrings', slot: 'earrings', family: 'water',
    home: { kind: 'monster', id: 'banded_pikeman' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'When you heal with a Water rune spell, you regain 0.5% of your max mana',
    reacts: [{ on: 'heal', family: 'water', do: 'mana', pm: 5 }] }),
  vault_leech_ring: sig({ id: 'vault_leech_ring', n: 28, name: 'Vault Leech Ring', slot: 'ring', family: 'poison',
    home: { kind: 'monster', id: 'vault_leech' }, best: { seat: 'healer', ground: 'carters_rest' },
    tip: 'When you cast a Poison rune spell, the injured ally with the lowest health heals for 60% of the spell\'s damage',
    reacts: [{ on: 'cast', family: 'poison', do: 'heal', to: 'lowest', pm: 600 }] }),
  the_cellar_key: sig({ id: 'the_cellar_key', n: 31, name: 'The Cellar Key', slot: 'necklace',
    home: { kind: 'monster', id: 'the_landlord' }, best: { seat: 'healer', ground: 'carters_rest' },
    tip: 'When a monster hits an ally below 30% health, that ally heals 3% of max health (once every 20s for each ally)',
    reacts: [{ on: 'ally_hit', belowPm: 300, do: 'heal', to: 'target', pm: 30, clockMs: 20000, per: 'target' }] }),
  teamsters_mitts: sig({ id: 'teamsters_mitts', n: 33, name: 'Teamster\'s Mitts', slot: 'gloves', move: 'power_strike',
    home: { kind: 'monster', id: 'dead_teamster' }, best: { seat: 'melee_dps', ground: 'muster_barrows' },
    tip: 'When you use {by}, the next attack on you deals half damage',
    reacts: [{ on: 'cast', of: 'power_strike', do: 'boon', to: 'self', status: 'braced' }, { on: 'cast', of: 'finishing_throw', do: 'boon', to: 'self', status: 'braced' }] }),
  drowned_signet: sig({ id: 'drowned_signet', n: 38, name: 'Drowned Signet', slot: 'ring',
    home: { kind: 'monster', id: 'captain_hask' }, best: { seat: 'ranger', ground: 'muster_barrows' },
    /* (2026-12-23: a boss's last quarter is about five moments an hour on Muster and read 0.1% party XP, so any target starts it, at half) */
    tip: "Hitting a target below 50% health increases your party's damage by 7% for 4s",
    reacts: [{ on: 'hit', belowPm: 500, do: 'boon', to: 'party', status: 'emboldened', pw: 700, ms: 4000 }] }),
  night_carters_boots: sig({ id: 'night_carters_boots', n: 42, name: 'Night Carter\'s Boots', slot: 'boots',
    home: { kind: 'monster', id: 'night_carter' }, best: { seat: 'healer', ground: 'pyre_field' },
    tip: 'When a monster winds up an attack on an ally below half health, the attack deals half damage',
    reacts: [{ on: 'windup', belowPm: 500, do: 'status', status: 'blunted' }] }),
  bulls_tooth: sig({ id: 'bulls_tooth', n: 43, name: 'Bull\'s Tooth', slot: 'earrings',
    home: { kind: 'monster', id: 'bull_wyvern' }, best: { seat: 'ranger', ground: 'muster_barrows' },
    tip: 'Single-target hits on a brute below half health deal double damage',
    reacts: [{ on: 'hit', single: true, belowPm: 500, role: 'brute', do: 'echo', pm: 1000, ms: 100 }] }),

  /* ── BATCH 4 (lane/signatures-batch-4): the auras, the pair, the cast costs, the saved shot, the fall-back save ── */
  ledger_ring: sig({ id: 'ledger_ring', n: 32, name: 'Ledger Ring', slot: 'ring',
    home: { kind: 'monster', id: 'ledger_wight' }, best: { seat: 'mage', ground: 'muster_barrows' },
    tip: 'Every fourth spell you cast costs no mana',
    costs: { of: 'spell', pay: 'none', every: 4 }, reacts: [] }),
  sergeants_sash: sig({ id: 'sergeants_sash', n: 34, name: 'Sergeant\'s Cape', slot: 'cape',
    home: { kind: 'monster', id: 'color_sergeant' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'Party aura: +20% mana regeneration within 8 tiles',
    aura: { regenPm: 200, r: 8 }, reacts: [] }),
  gatekeepers_plate: sig({ id: 'gatekeepers_plate', n: 35, name: 'Gatekeeper\'s Plate', slot: 'body',
    home: { kind: 'monster', id: 'gatekeeper' }, best: { seat: 'tank', ground: 'muster_barrows' },
    /* (CUT from 8%: 22.0 pace steps on the tank four, over the band; 4% read 8.5, 2.5% 2.3: 15 "Batch 4, measured") */
    tip: 'Aura: you and allies within 2 tiles take 4% less damage',
    aura: { takenPm: -40, r: 2 }, reacts: [] }),
  lychgate_leggings: sig({ id: 'lychgate_leggings', n: 37, name: 'Lychgate Leggings', slot: 'pants',
    home: { kind: 'chest', id: 'gold' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'Below half mana: your heals cost no mana for 5s (40s cooldown)',
    costs: { of: 'heal', pay: 'none', belowManaPm: 500, ms: 5000, clockMs: 40000 }, reacts: [] }),
  hearth_masons_cloak: sig({ id: 'hearth_masons_cloak', n: 40, name: 'Hearth Mason\'s Cloak', slot: 'cape',
    home: { kind: 'chest', id: 'platinum' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'Once every 75 minutes, a hero in your party who would die retreats instead',
    save: { clockMs: 4500000 }, reacts: [] }),
  brood_bracers: sig({ id: 'brood_bracers', n: 41, name: 'Brood Bracers', slot: 'gloves',
    home: { kind: 'monster', id: 'brood_wyvern' }, best: { seat: 'ranger', ground: 'muster_barrows' },
    tip: 'Every third arrow that hits: your next shot costs no arrow',
    saves: { ammo: true, every: 3, hit: true }, reacts: [] }),
  pyre_priests_hood: sig({ id: 'pyre_priests_hood', n: 44, name: 'Pyre Priest\'s Hood', slot: 'helmet',
    home: { kind: 'monster', id: 'pyre_priest' }, best: { seat: 'mage', ground: 'muster_barrows' },
    tip: 'Above 70% health: your spells cost health instead of mana (1 health per mana)',
    costs: { of: 'spell', pay: 'hp', aboveHpPm: 700 }, reacts: [] }),
  convoy_bell: sig({ id: 'convoy_bell', n: 45, name: 'Convoy Bell', slot: 'necklace',
    home: { kind: 'monster', id: 'wagonmaster' }, best: { seat: 'healer', ground: 'muster_barrows' },
    tip: 'Your heals are 20% stronger on an ally who wears the Lead Rein and is below half health',
    aura: { healPm: 200, to: 'with', with: 'lead_rein', belowPm: 500 }, reacts: [] }),
  lead_rein: sig({ id: 'lead_rein', n: 46, name: 'Lead Rein', slot: 'belt',
    home: { kind: 'monster', id: 'wagonmaster' }, best: { seat: 'tank', ground: 'muster_barrows' },
    /* (CUT from 15%: the Rein's own half read 19.0 pace steps, over the band; 7.5% read 10.0, the Bell's half at 30% 9.1: each piece of
       the pair sized as one Signature, 15 "Batch 4, measured". CUT again 2026-12-23, 30% to 20% and 7.5% to 5%: on the weapon types' own
       abilities the pair read +7.7% party XP; two Signatures are worth about 4% together, and this reads +5.7%) */
    tip: 'When an ally wears the Convoy Bell, you take 5% less damage while you are below half health',
    aura: { takenPm: -50, with: 'convoy_bell', belowPm: 500 }, reacts: [] }),

  /* ── BATCH 5 (lane/signatures-batch-5): Stagger's, Parry's and Gash's (#8, and two new numbers, 47 and 48) ── */
  stable_trolls_maul: sig({ id: 'stable_trolls_maul', n: 8, name: 'Stable Troll\'s Maul', slot: 'weapon', weapon: 'hammer', move: 'stagger',
    home: { kind: 'monster', id: 'stable_troll' }, best: { seat: 'melee_dps', ground: 'carters_rest' },
    tip: 'When Stagger interrupts an attack, gain a shield equal to 10% of your max health',
    reacts: [{ on: 'interrupt', of: 'stagger', do: 'shield', pm: 100 }] }),
  ledgehide_breeches: sig({ id: 'ledgehide_breeches', n: 47, name: 'Ledgehide Breeches', slot: 'pants', move: 'parry',
    home: { kind: 'monster', id: 'ledge_wyvern' }, best: { seat: 'melee_dps', ground: 'wyvern_roost' },
    tip: '{by} can also counter an attack that an adjacent enemy aims at an ally',
    tipFor: { javelin: 'When you use {by}, heal for 8% of your max health' },
    reacts: [{ on: 'windup', within: 1, do: 'cast', move: 'parry' }, { on: 'cast', of: 'shield_brace', do: 'heal', to: 'self', pm: 80 }] }),
  troll_pickers_hooks: sig({ id: 'troll_pickers_hooks', n: 48, name: 'Troll Picker\'s Hooks', slot: 'weapon', weapon: 'axe', move: 'gash',
    home: { kind: 'monster', id: 'troll_picker' }, best: { seat: 'melee_dps', ground: 'muster_barrows' },
    tip: 'When Gash hits 3 or more enemies, your next Rend deals 40% more damage',
    reacts: [{ on: 'cast', of: 'gash', itself: true, min: 3, do: 'boon', to: 'self', status: 'whetted' }] }),
  /* THE LAST-POOL GROUNDS' FIVE (the designer, 2026-12-15; one a ground, coordinator OK 2026-12-15): each on an engine piece already built,
     in a pairing no other Signature has, sized on its own ground (signature-depth/batch6.sh, 15 "Batch 6"). They drop since v0.3.18 opened their grounds (SIGNATURE_DROPS) */
  /* the Tanyards: Mother Brannock's strop, the leather she hones the flesher's knives on (base dragonhide_belt) */
  fleshers_strop: sig({ id: 'fleshers_strop', n: 49, name: 'Flesher\'s Strop', slot: 'belt', move: 'precision_shot',
    home: { kind: 'monster', id: 'mother_brannock' }, best: { seat: 'ranger', ground: 'the_tanyards' },
    tip: 'When {by} hits, it hits again for 70% of its damage',
    reacts: [{ on: 'hit', of: 'precision_shot', do: 'echo', pm: 700, ms: 500 }, { on: 'hit', of: 'ink_lash', do: 'echo', pm: 700, ms: 500 }] }),
  /* the Lime Kilns: the Burnmaster's tally of the dead he burned for lime (base ember_necklace). Quicklime and water: a Fireball on a
     chilled monster cracks it */
  burnmasters_tally: sig({ id: 'burnmasters_tally', n: 50, name: 'Burnmaster\'s Tally', slot: 'necklace', move: 'fireball',
    home: { kind: 'monster', id: 'the_burnmaster' }, best: { seat: 'mage', ground: 'lime_kilns' },
    tip: 'When {by} hits a Chilled enemy, it hits again for 100% of its damage and your party takes 10% less damage for 10s',
    tipFor: { grimoire: 'When {by} hits, your party takes 10% less damage for 10s' },
    reacts: [{ on: 'hit', of: 'fireball', has: 'chill', do: 'echo', pm: 1000, ms: 500 },
      { on: 'hit', of: 'fireball', has: 'chill', do: 'boon', to: 'party', status: 'guarded', ms: 10000 },
      { on: 'hit', of: 'last_page', do: 'boon', to: 'party', status: 'guarded', ms: 10000 }] }),
  /* Sallow Moss: a wreath of bog cotton off Old Sallow, who grew out of the drowned (base duskweave_helmet) */
  sallows_wreath: sig({ id: 'sallows_wreath', n: 51, name: 'Sallow\'s Wreath', slot: 'helmet', move: 'green_sickness',
    home: { kind: 'monster', id: 'old_sallow' }, best: { seat: 'healer', ground: 'sallow_moss' },
    tip: 'When you use {by}, each party member heals for 3.5% of max health',
    ultimates: Object.fromEntries(['nothing_wasted', 'loose_binding', 'back_from_the_page'].map((id) => [id, { tip: 'When you use {by}, each party member heals for 14% of max health', reacts: [{ on: 'cast', do: 'heal', to: 'party', pm: 140 }] }])),
    reacts: [{ on: 'cast', of: 'green_sickness', do: 'heal', to: 'party', pm: 35 }, { on: 'cast', of: 'turn_the_page', do: 'heal', to: 'party', pm: 35 }] }),
  /* the Cobalt Delvings: Gaffer Nibb's idol, the one the kobolds dig for (base cobalt_necklace) */
  kobold_idol: sig({ id: 'kobold_idol', n: 52, name: 'Kobold Idol', slot: 'necklace', move: 'flame_strike',
    home: { kind: 'monster', id: 'gaffer_nibb' }, best: { seat: 'melee_dps', ground: 'cobalt_delvings' },
    /* (the tip says 7%, not Emboldened's 10%: a hunt holds ONE bonus like it to 20 power steps, amount.js heldMorePct, and adds several up) */
    tip: 'When you use {by}, your party deals 7% more damage for 4s',
    ultimates: Object.fromEntries(['give_it_back', 'one_for_each'].map((id) => [id, { tip: 'When you use {by}, your party deals 7% more damage for 16s', reacts: [{ on: 'cast', do: 'boon', to: 'party', status: 'emboldened', ms: 16000 }] }])),
    reacts: [{ on: 'cast', of: 'flame_strike', do: 'boon', to: 'party', status: 'emboldened', ms: 4000 }, { on: 'cast', of: 'slow_rot', do: 'boon', to: 'party', status: 'emboldened', ms: 4000 },
      { on: 'cast', of: 'shackle', do: 'boon', to: 'party', status: 'emboldened', ms: 4000 }] }),
  /* Gallowgate: Hangman Crale's lantern, the light the body takers fear (base wolfram_shield) */
  grave_lantern: sig({ id: 'grave_lantern', n: 53, name: 'Grave Lantern', slot: 'shield',
    home: { kind: 'monster', id: 'hangman_crale' }, best: { seat: 'tank', ground: 'gallowgate' },
    tip: 'When a pack attacks your party, gain a shield equal to 10% of your max health for each monster in it (up to 50%)',
    reacts: [{ on: 'pull', do: 'shield', pm: 100, capPm: 500 }] }),
  /* BATCH 7 (2026-12-22): the first Signature under Level 40. Bellstone Cut: a hauling chain off the Pit Drowned (base iron_belt). The
     clock is its size: with none the pack's blows kept it up all fight and it read 14.6 pace steps, over the band (15 "Batch 7") */
  quarry_chain: sig({ id: 'quarry_chain', n: 54, name: 'Quarry Chain', slot: 'belt',
    home: { kind: 'monster', id: 'pit_drowned' }, best: { seat: 'tank', ground: 'bellstone_cut' },
    tip: 'When you are hit while 3 or more enemies attack you, take 10% less damage for 4s (once every 6s)',
    tipFor: { scythe: 'When you use Reap, take 10% less damage for 4s' },
    reacts: [{ on: 'hit_taken', min: 3, do: 'boon', to: 'self', status: 'guarded', ms: 4000, clockMs: 6000 }, { on: 'cast', of: 'reap', do: 'boon', to: 'self', status: 'guarded', ms: 4000 }] }),
  /* THE FIRST ONE A NEW PARTY FINDS (Tyler, 2026-12-24, picked with the player it is named for, whose item this is: tests/catalogue-coherence.mjs C15).
     It was a plain weapon of the Thicket's until then. A Sweeping Blow lays no status, so `min` counts the monsters it hit (abilities.js tally) */
  klappas_club: sig({ id: 'klappas_club', n: 55, name: 'Klappa\'s Klub', slot: 'weapon', weapon: 'hammer', move: 'turning_cut',
    home: { kind: 'monster', id: 'gray_whelp' }, best: { seat: 'melee_dps', ground: 'meadowbrook_thicket' },
    tip: 'When {by} hits 3 or more enemies, your next {move} deals double damage',
    /* (one makes the hammer's next swings wide and hits nothing itself, the other is aimed at one big enemy) */
    ultimates: { ...Object.fromEntries(['twice_the_size', 'topple'].map((id) => [id, { tip: 'When you use {by}, your next 4 uses of {move} deal double damage', reacts: [{ on: 'cast', do: 'boon', to: 'self', status: 'grand_slam_four', times: 4 }] }])),
      hammerfall: { tip: 'When {by} hits 3 or more enemies, your next 4 uses of {move} deal double damage', reacts: [{ on: 'cast', min: 3, do: 'boon', to: 'self', status: 'grand_slam_four', times: 4 }] } },
    reacts: [{ on: 'cast', of: 'turning_cut', itself: true, min: 3, do: 'boon', to: 'self', status: 'grand_slam' }] }),
  /* THE CHAIN SCYTHE'S, THE JAVELIN'S AND THE GRIMOIRE'S, two each (Tyler, 2026-12-25: "i kind of like all 6"). A rule that is no reaction is
     src/core/hunt/signature-moves.js. Two were redrawn that day: Tear Loose and Loose Binding had taken their first ideas.
     STRENGTHS, seven real parties, Bold at Depth 25, one hero on the weapon, kills against the same hero with none (four one-hour hunts each,
     on v0.3.52's joined set): Come-Along +2 to 8% (at its full strength it was +4 to 13%), Sower's Regret +3 to 8%, Answer +2.5 to 4% when its hero leads
     and nothing behind another tank, Old Splinter 0 to 5%, Next of Kin 0 to 7%, Long List 0 to 7%. A Reap made ready read nothing: the burst is
     Sower's Regret's worth (at 30% it was +5 to 15%). Come-Along went from 60% to its full strength on 2026-12-27, when Full Circle's own hit fell for its Bleed:
     at 60% two real parties lost the rune's whole gain, at full strength they kept +0.6 and +1.4% kills. */
  hobbs_come_along: sig({ id: 'hobbs_come_along', n: 56, name: 'Hobb\'s Come-Along', slot: 'weapon', weapon: 'axe', move: 'reap',
    home: { kind: 'monster', id: 'foreman_hobb' }, best: { seat: 'melee_dps', ground: 'hobbs_fell' },
    tip: 'When you use Reap, a free {move} follows. It deals 100% of its normal damage but inflicts no Bleed, uses no rune and starts no cooldown',
    follows: { of: 'reap', move: 'full_circle', ms: 400, pm: 1000 }, reacts: [] }),
  gatekeepers_answer: sig({ id: 'gatekeepers_answer', n: 57, name: 'The Gatekeeper\'s Answer', slot: 'weapon', weapon: 'ranged', move: 'shield_brace',
    home: { kind: 'monster', id: 'gatekeeper' }, best: { seat: 'skirmisher', ground: 'krells_hold' },
    tip: 'While {by} is active, every hit you take throws a free javelin at the attacker for 70% of a basic attack',
    reacts: [{ on: 'hit_taken', while: ['shield_braced', 'ground_held', 'thrown_back'], do: 'answer', pm: 700 }] }),
  next_of_kin: sig({ id: 'next_of_kin', n: 58, name: 'Next of Kin', slot: 'weapon', weapon: 'magic', move: 'slow_rot',
    home: { kind: 'monster', id: 'ledger_wight' }, best: { seat: 'mage', ground: 'hasks_ford' },
    tip: '{by} also hits the nearest other enemy within 5 tiles',
    also: { of: ['slow_rot', 'kindling_page'], to: 'near', r: 5 }, reacts: [] }),
  sowers_regret: sig({ id: 'sowers_regret', n: 60, name: 'Sower\'s Regret', slot: 'weapon', weapon: 'axe', move: 'reap',
    home: { kind: 'monster', id: 'ash_sower' }, best: { seat: 'melee_dps', ground: 'ash_gardens' },
    tip: 'When an enemy dies within 15s of you pulling it, its body explodes, deals 15% of its max health as damage to adjacent enemies and resets the cooldown of Reap',
    keeps: { status: 'pulled', ms: 15000 },
    reacts: [{ on: 'death', has: 'pulled', mine: true, do: 'ready', move: 'reap' }, { on: 'death', has: 'pulled', mine: true, do: 'burst', pm: 150, r: 1 }] }),
  old_splinter: sig({ id: 'old_splinter', n: 61, name: 'The Old Splinter', slot: 'weapon', weapon: 'ranged', move: 'impale',
    home: { kind: 'monster', id: 'yard_bull' }, best: { seat: 'skirmisher', ground: 'the_tanyards' },
    tip: '{by} hits every enemy in a line 5 tiles long',
    skewers: { of: ['impale', 'barbed_spear'], len: 5, ms: 420 }, reacts: [] }),
  hags_long_list: sig({ id: 'hags_long_list', n: 62, name: 'The Hag\'s Long List', slot: 'weapon', weapon: 'magic', move: 'last_page',
    home: { kind: 'monster', id: 'moss_hag' }, best: { seat: 'mage', ground: 'sallow_moss' },
    tip: 'Last Page also hits every enemy affected by your Slow Rot or Kindling Page',
    also: { of: ['last_page'], to: 'cursed' }, reacts: [] }),
  /* SPIRIT BLADES' TWO (Tyler, 2026-12-27). THE GHOST guards nothing and hits for less ("subject to balance testing"): a part of each basic attack lands a second time */
  the_fourth_blade: sig({ id: 'the_fourth_blade', n: 63, name: 'The Fourth Blade', slot: 'weapon', weapon: 'magic',
    home: { kind: 'monster', id: 'fordsunk' }, best: { seat: 'melee_dps', ground: 'hasks_ford' },
    tip: 'A fourth, ghostly blade strikes with each of your basic attacks for 20% of its damage. It gives no damage reduction',
    reacts: [{ on: 'hit', of: 'basic', itself: true, do: 'echo', pm: 200, ms: 300 }] }),
  lantern_moths: sig({ id: 'lantern_moths', n: 64, name: 'Lantern Moths', slot: 'weapon', weapon: 'magic',
    home: { kind: 'monster', id: 'walking_vine' }, best: { seat: 'melee_dps', ground: 'mosslight_glade' },
    tip: 'When your hit kills an enemy, a blade flies on to the nearest enemy within 4 tiles and deals 100% of a basic attack\'s damage',
    reacts: [{ on: 'kill', do: 'fly', pm: 1000, r: 4 }] }),
  /* THE FIRST THAT MOVES A MONSTER (Tyler, 2026-12-25: "yep fireball is sick"; #56 to #58 are kept for the Scythe, the Javelin and the Grimoire).
     The Old Furnace's bellows (base willow_wand): it breathes in before it blows. Its rule is no reaction: `gathers`, src/core/hunt/big-moves.js */
  bellowsmouth_wand: sig({ id: 'bellowsmouth_wand', n: 59, name: 'Updraft', slot: 'weapon', weapon: 'magic', move: 'fireball',
    home: { kind: 'monster', id: 'the_old_furnace' }, best: { seat: 'mage', ground: 'greenfire_smelter' },
    tip: '{by} lifts enemies within 4 tiles, pulls them into the blast and Stuns them until it lands (once every 30s). Bosses, Brutes and Warders are not lifted',
    gathers: { of: 'fireball', r: 4, holdMs: 200, clockMs: 30000 }, reacts: [] }),
});

/* THE RULES. ONE A GROUP OF EQUIPMENT SLOTS (Tyler, 2026-12-30, from a player's idea; it was one a hero): the weapon and off-hand, the jewelry with
   the cape and belt, and the armor each hold one Signature that works, and a second one of a group can't be equipped (the server's own copy:
   hr_signature_group). A hero who wore two of a group before the rule keeps both on: the first put on works. `live` is the data's twin of the
   server's `signatures` switch (1158-arm-signatures.sql), on since v0.3.0 */
export const SIGNATURE_RULES = Object.freeze({
  groups: Object.freeze({
    weapons: Object.freeze(['weapon', 'shield']),
    accessories: Object.freeze(['cape', 'belt', 'ring', 'necklace', 'earrings']),
    armor: Object.freeze(['helmet', 'body', 'gloves', 'pants', 'boots']),
  }),
  live: true,
});
/** The group Signature `id` fills, or null for no Signature. */
export const signatureGroup = (id) => (Object.prototype.hasOwnProperty.call(SIGNATURES, id) ? Object.keys(SIGNATURE_RULES.groups).find((g) => SIGNATURE_RULES.groups[g].includes(SIGNATURES[id].slot)) || null : null);

const NO_ROWS = Object.freeze([]), LISTS = new Map();
/** THE SIGNATURES UNIT `u` PLAYS, as rows: `signature` its first (signature-rules.js syncSignature), `signatures` every id while there are more.
    One frozen list a set, kept: every cast and blow asks. */
export function signaturesOf(u) {
  if (!u || typeof u.signature !== 'string') return NO_ROWS;
  const key = u.signatures ? u.signatures.join() : u.signature;
  let rows = LISTS.get(key);
  if (!rows) LISTS.set(key, (rows = Object.freeze(key.split(',').filter((id) => Object.prototype.hasOwnProperty.call(SIGNATURES, id)).map((id) => SIGNATURES[id]))));
  return rows;
}
/** The first of them with rule `field` (that `ok` takes), or null. */
export const signatureWith = (u, field, ok) => signaturesOf(u).find((s) => !!s[field] && (!ok || ok(s))) || null;

/* ── THE DROP (lane/cloud-signatures-drop, 2026-12-05; 20-v030-the-roads.md 1.3, the designer's rules in 1.3a) ───────────────────────────
   The Signatures v0.3.0 ships, by home. A row is { ground, base }: the ground (a hunt id: an open scale ground, or Krell's Hall) on which its
   home monster's kills roll it, and the piece it is (the item it wears as). A row { chest, base } rolls on a key of that Hearth Chest lock
   (src/core/chest-signatures.js, the server's hr_chest_open). A Signature with no row here drops nowhere (#30, #39, #40, every row homed
   on a staged ground). The roll is src/core/signature-roll.js; the server's twin, 1156-signature-drops-catalogue.generated.sql.
   THE RATE and THE BASE (the piece a row wears as): 20-v030-the-roads.md 1.3a (tests/signature-drop.mjs SD-2 holds every row to it). */
/* `hours`: a row's own drop hours, where it is not the rarity's (src/core/signature-chance.js homesOn) */
const drop = (ground, base, hours) => Object.freeze({ ground, base, ...(hours ? { hours } : {}) });
export const SIGNATURE_DROPS = Object.freeze({
  /* Muster Barrows, Captain Hask with them */
  pikemans_gauntlets: drop('muster_barrows', 'mithril_gauntlets'),
  barrow_knights_blade: drop('muster_barrows', 'mithril_sword'),
  cairn_belt: drop('muster_barrows', 'mithril_belt'),
  drowned_signet: drop('muster_barrows', 'seam_jasper_band'),
  /* Hask's Ford */
  bannermans_pavise: drop('hasks_ford', 'coppercap_shield'),
  ferry_pennies: drop('hasks_ford', 'spidereye_studs'),
  riverstone_earrings: drop('hasks_ford', 'spidereye_studs'),
  ledger_ring: drop('hasks_ford', 'seam_jasper_band'),
  /* the Slake */
  bargemans_pole: drop('the_slake', 'willow_staff'),
  greened_bracers: drop('the_slake', 'scholar_gloves'),
  slake_waders: drop('the_slake', 'steel_boots'),
  sergeants_sash: drop('the_slake', 'warband_bulwark'),
  /* the Pyre Field */
  charred_sabre: drop('pyre_field', 'rune_sword'),
  lurchers_collar: drop('pyre_field', 'warlords_torc'),
  provosts_longbow: drop('pyre_field', 'yew_bow'),
  stokers_ring: drop('pyre_field', 'ruby_signet'),
  /* Krell's Hold, and Lord Krell in his hall */
  grave_guards_mail: drop('krells_hold', 'rune_platebody'),
  gatekeepers_plate: drop('krells_hold', 'rune_platebody'),
  pyre_priests_hood: drop('krells_hold', 'sorcerer_helmet'),
  hall_fire_wand: drop('krells_hold_hall', 'yew_wand'),
  /* the last-pool grounds (v0.3.18, 2026-12-17), each off the one it hunts */
  fleshers_strop: drop('the_tanyards', 'dragonhide_belt'),
  burnmasters_tally: drop('lime_kilns', 'ember_necklace'),
  sallows_wreath: drop('sallow_moss', 'duskweave_helmet'),
  kobold_idol: drop('cobalt_delvings', 'cobalt_necklace'),
  grave_lantern: drop('gallowgate', 'wolfram_shield'),
  /* Bellstone Cut, the first a four can find (batch 7) */
  quarry_chain: drop('bellstone_cut', 'iron_belt'),
  /* 10 hours a hero (Tyler, 2026-12-24), so a party of four finds one in its first evenings there: a drop no new player meets is wasted on the Thicket */
  klappas_club: drop('meadowbrook_thicket', 'klappas_club', 10),
  /* the Greenfire Smelter, off the Old Furnace itself */
  bellowsmouth_wand: drop('greenfire_smelter', 'willow_wand'),
  /* the Chain Scythe's, the Javelin's and the Grimoire's (Tyler, 2026-12-25), each at the tier its ground drops */
  hobbs_come_along: drop('hobbs_fell', 'mithril_scythe'),
  gatekeepers_answer: drop('krells_hold', 'rune_javelin'),
  next_of_kin: drop('hasks_ford', 'willow_grimoire'),
  sowers_regret: drop('ash_gardens', 'rune_scythe'),
  old_splinter: drop('the_tanyards', 'ember_javelin'),
  hags_long_list: drop('sallow_moss', 'duskwood_grimoire'),
  /* Spirit Blades' */
  the_fourth_blade: drop('hasks_ford', 'steel_spirit_blades'),
  lantern_moths: drop('mosslight_glade', 'iron_spirit_blades'),
  /* the Tower's Hearth Chest, by lock (each base the key's own tier) */
  lamplighters_robe: Object.freeze({ chest: 'bronze', base: 'adept_body' }),
  lock_keepers_chain: Object.freeze({ chest: 'gold', base: 'ember_necklace' }),
  lychgate_leggings: Object.freeze({ chest: 'gold', base: 'archmage_pants' }),
});
