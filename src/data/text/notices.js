// ════════════════════════════════════════════════════════════════════════
// src/data/text/notices.js — THE NOTICE BAR'S WORDS (src/shell/notice-bar.js, 2071-gm-notices.sql). {time} is a length.
//
// Read by t('notices.<key>') once its door (./late/notices.js) is open: only while something is announced.
// ════════════════════════════════════════════════════════════════════════

export const NOTICES_TEXT = Object.freeze({
  shutdown: 'Server Shutdown',
  starts_in: 'Starts In',
  starts_at: 'Local Time',
  length: 'Expected Length',
  back_in: 'Back In',
  about: 'About {time}',
  soon: 'Soon',
  canceled: 'Shutdown Canceled',
  online: 'Server Online',
  notice: 'Announcement',
  returned: 'Item Returned by the Game Master',
  return_undone: 'Item Return Canceled',
  item: 'Item',
  placed: 'Placed In',
  storage: 'Storage',
  gold_taken: 'Gold Taken Back',
  gold_back: 'Gold Returned',
  close: 'Close',
  /* Scroll of Wrongful Death (src/shell/windows/inventory/scroll.js) */
  sc_hero: 'Hero',
  sc_heroes: 'Heroes',
  sc_inventory: 'Inventory',
  sc_lore: '“The Hearth has reviewed the matter and finds in favor of the deceased.”',
  sc_slain: 'Slain By',
  sc_where: 'Location',
  sc_when: 'Date',
  sc_level_xp: 'Level XP',
  sc_level: 'Level',
  sc_skill_xp: '{skill} XP',
  sc_blessing: 'Blessing',
  sc_restored: 'Restored',
  sc_kept: 'Kept in Scroll',
  sc_blessed: 'Already Blessed',
  sc_town: 'Available in Town',
  sc_use: 'Use Scroll',
  sc_using: 'Using Scroll…',
  sc_used: 'Scroll used. Losses restored.',
  sc_used_kept: 'XP restored. The Blessing stays in the scroll until the current one is used.',
});
