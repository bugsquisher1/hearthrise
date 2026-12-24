// ════════════════════════════════════════════════════════════════════════
// src/data/text/store.js — THE STORE'S WORDS (src/shell/windows/store/; what real money buys, src/data/paid-shop.js). Carried by ./late/store.js.
//
// One row per label, read by t('store.<key>'). Every price and count is the server's. Prices are written in full (HEARTHRISE-LANGUAGE-GUIDE.md).
// ════════════════════════════════════════════════════════════════════════

export const STORE_TEXT = Object.freeze({
  tab_packs: 'Founder Packs',
  tab_looks: 'Looks',
  tab_premium: 'Premium',
  tab_stone: 'Founders\' Stone',
  tab_log: 'Purchases',

  /* the first screen of an account that has not bought the game (src/app/unpaid-notice.js) */
  buy_game: 'Buy Hearthrise',

  /* what is sold */
  game: 'Hearthrise',
  pack_ember: 'Ember Pack',
  pack_torch: 'Torch Pack',
  pack_hearth: 'Hearth Pack',
  pack_forge: 'Forge Pack',
  pack_hearthlord: 'Hearthlord Pack',
  premium_days: { one: '{n} Day of Premium', other: '{n} Days of Premium' },

  /* what a pack holds */
  includes: 'Includes',
  full_game: 'Full Game',
  premium: 'Premium',
  days: { one: '{n} day', other: '{n} days' },
  title: 'Title',
  looks: 'Looks',
  looks_n: { one: '{n} look', other: '{n} looks' },
  every_look: 'All {n} looks in the Store',
  name_color: 'Name Color in Chat',
  with_title: 'With the title worn',
  stone: 'Founders\' Stone',
  stone_v: 'One hero\'s name',

  /* the price and its terms */
  purchase: 'Purchase',
  price: 'Price',
  full_price: 'Full Price',
  upgrade: 'Upgrade Price',
  tax: 'Sales Tax',
  tax_v: 'Added at checkout',
  refund: 'Refund Period',
  sold: 'Available',
  sold_limited: 'Limited time only',
  sold_until: 'Until {date}',
  left: 'Remaining',
  left_n: '{n} left',
  owned: 'Owned',
  included: 'Included',
  sold_out: 'Sold Out',
  ended: 'No Longer Sold',
  closed: 'Not on Sale',

  /* buying */
  buy: 'Buy for {price}',
  upgrade_for: 'Upgrade for {price}',
  confirm: 'Confirm Purchase',
  item: 'Item',
  agree: 'Accept the {terms}',
  terms: 'Terms of Service',
  to_payment: 'Continue to Payment',
  opening: 'Opening payment…',
  open_page: 'Open Payment Page',
  payment: 'Payment',
  waiting: 'Waiting for payment',
  new_tab: 'Opens in a new tab',
  test: 'Test Mode',
  test_v: 'No money is charged',

  /* owning and wearing */
  wear_title: 'Wear Title',
  title_off: 'Take Off Title',
  on_stone: 'Add to Founders\' Stone',
  off_stone: 'Remove from Founders\' Stone',
  every_hero: 'All heroes on the account',
  used_by: 'Usable By',
  turn: 'Turn',
  equip: 'Equip',
  take_off: 'Take Off',
  equipped: '{look} equipped',
  removed: '{look} taken off',
  saved: 'Saved',
  weapon: 'Weapon',
  any_weapon: 'All weapons',
  in_pack: 'Included In',

  /* Premium */
  status: 'Status',
  active_until: 'Active until {date}',
  not_active: 'Not Active',
  free_now: 'Free for everyone during the beta',
  unstarted: 'Unstarted Premium',
  start: { one: 'Start {n} Day of Premium', other: 'Start {n} Days of Premium' },
  started: 'Premium started',
  stamina: 'Stamina Limit',
  hours: '{n} hours',
  store_looks: 'Store Looks',
  all_looks: 'All looks while active',
  analyzer: 'Hunt Analyzer',
  analyzer_v: 'All tabs',

  /* the stone and the purchases */
  stone_none: 'No Names Yet',
  date: 'Date',
  state: 'Status',
  paid: 'Paid',
  refunded: 'Refunded',
  disputed: 'Payment Disputed',
  returned: 'Returned',
  log_none: 'No Purchases',
  loading: 'Loading…',
});
