// ════════════════════════════════════════════════════════════════════════
// src/data/text/gear.js — THE WORDS OF THE GEAR MARKS AND GROUPS (?ui=iron; src/shell/widgets/gear-marks.js, windows/all-heroes/heroes.js).
//
// One row per label, read by t('gear.<key>'); it joins with the marks (./late/gear.js), so the town's load never carries it.
// ════════════════════════════════════════════════════════════════════════

export const GEAR_TEXT = Object.freeze({
  upgrades: 'Upgrades',
  others: 'For Other Heroes',
  compare: 'Alternatives',
  spare: 'Spare Gear',
  supplies: 'Supplies',
  sell_all: 'Sell All',
  view: 'View Upgrades',
  upgrade_for: 'Upgrade for {hero}',
  key_level: 'Item Level',
  key_fine: 'Fine: 3 Item Levels Higher',
  key_short: 'Required Level Not Met',
  key_up: 'Upgrade for This Hero',
  key_who: 'Upgrade for Another Hero',
  key_reinforced: 'Reinforced: More Protection, Less Accuracy',
  key_fitted: 'Fitted: More Accuracy, Less Protection',
  key_heavy: 'Heavy: More Damage, Less Accuracy',
  key_true: 'True: More Accuracy, Less Damage',
});
