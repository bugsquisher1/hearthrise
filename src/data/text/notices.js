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
});
