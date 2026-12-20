// src/data/retired-drops.js — THE COMMONS NO BODY DROPS ANY MORE. Read by the catalogue's own check (catalogue-coherence.js) and by the bag, which
// still calls a held stack Junk and sells it (src/shell/bag-model.js kindOf). PURE ESM. Data only.
/* ── RETIRED DROPS: NO BODY DROPS THEM, A BAG MAY STILL HOLD THEM ────────────
   THE JUNK CUT (lane/hunt-drops-2, 2026-12-20; the hunt-drops design, approved by Tyler: "an item nobody wants is not dropped"). These were
   Commons with no trade, bench, flame or wearer behind them. They left every drop table together, and what the shop paid for them went into the
   kill's coin (src/data/danger.js, THE JUNK CUT). The ITEMS rows stay so a stack already in a bag keeps its name and still sells. C1 and C2 ask
   nothing of them, the Collection Log never counts them, and a row that gains a source fails: give the item a use and delete it here first. */
export const RETIRED_DROPS = Object.freeze(['rat_tail', 'small_fang', 'slime_gel', 'venom_sac', 'bat_wing', 'goblin_ear', 'goblin_totem', 'boar_bristle',
  'gold_ore', 'gold_bar', 'oak_bark',
  /* the three boneless bodies' remains (slimes, insects and spiders, walking plants): the company flame burns none of them */
  'lamp_jelly', 'dry_husk', 'pithwood']);
