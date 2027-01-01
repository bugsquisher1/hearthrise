// ════════════════════════════════════════════════════════════════════════
// src/data/text/ready.js — HUNT PREPARATION'S OWN WORDS (?ui=iron; src/shell/windows/hunt-ready.js, hunt-ready-pick.js).
//
// One row per label, read by t('ready.<key>'); it joins with the window (./late/ready.js), so the town's load never carries it. What another
// window already says (Loadout, Supplies, Bring All, Start Hunt) is read from its row.
// ════════════════════════════════════════════════════════════════════════

export const READY_TEXT = Object.freeze({
  bag: 'Bag',
  bag_of: '{used} / {cap}',
  finished: 'Finished',
  set_all: 'Set for All',
  upgrades: { one: '{count} Upgrade', other: '{count} Upgrades' },
  upgrades_title: 'Available Upgrades',
  at_start: 'Equipped at Start',
  replaces: 'Replaces {item}',
  from: 'From {name}',
  better: 'Better',
  better_ammo: 'Better Ammo Available',
  add: 'Add',
  choose: 'Choose',
  change_ground: 'Change Hunting Ground',
  open_hunts: 'Hunts',
  changing: 'Changing Supply…',
  none_other: 'Nothing Else Available',
  more: 'More Settings',
});
