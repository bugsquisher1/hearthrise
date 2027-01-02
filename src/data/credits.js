// ════════════════════════════════════════════════════════════════════════
// src/data/credits.js — WHO MADE WHAT THE GAME SHIPS THAT WE DID NOT MAKE, AND UNDER WHICH LICENCE (audit 2026-12-17 launch #9, #23).
//
// The Credits page (src/render/credits.js: Settings > Help, and the sign-in screen) is drawn from these rows only.
//   GLYPH_SOURCES    every key of the baked icon atlas (src/data/glyphs.js window.HR_GLYPHS) -> its game-icons.net source, 'author/icon'. Matched path for path against the
//                    game-icons/icons repository (master, read 2026-12-17). tests/credits.mjs is red for a baked icon with no row
//                    here, a row whose author ICON_AUTHORS lacks, or a row for an icon the atlas no longer has.
//   ICON_AUTHORS     an author's folder on game-icons.net -> the name the site credits (game-icons.net/about.html)
//   ICON_LICENSE     the licence the site gives every icon (CC BY 3.0) and the credit it asks for ("Icons made by {author}.
//                    Available on https://game-icons.net")
//   FONTS            the self-hosted faces (assets/fonts) and their SIL OFL 1.1 files, published beside them
//   MUSIC            the music's tracks and who made them
//   LIBRARIES        the third-party code bundled under src/vendor/; their full licence texts are legal/THIRD_PARTY_NOTICES.txt
// Hand-drawn glyphs (src/data/glyphs-extra.js), the sounds (assets/audio/CREDITS.md: public-domain recordings, no credit asked) and the World's art are
// Hearthrise's own and need no row. PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const ICON_SITE = 'https://game-icons.net';
export const ICON_LICENSE = Object.freeze({ name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' });

export const ICON_AUTHORS = Object.freeze({
  lorc: 'Lorc',
  delapouite: 'Delapouite',
  sbed: 'sbed',
});

/** The game's icon atlas (window.HR_GLYPHS): key -> 'author/icon' on game-icons.net. */
export const GLYPH_SOURCES = Object.freeze({
  navProfile: 'delapouite/person', navBounty: 'lorc/archery-target', navHouse: 'delapouite/house', navCharacter: 'lorc/visored-helm',
  navStore: 'delapouite/shop', navInventory: 'lorc/knapsack', uiQuests: 'lorc/scroll-unfurled', uiClose: 'sbed/cancel',
  navMarket: 'lorc/scales', uiSettings: 'delapouite/settings-knobs', navMore: 'delapouite/hamburger-menu', uiFlame: 'lorc/small-fire',
  uiPlus: 'delapouite/expand', uiChat: 'delapouite/chat-bubble', uiClock: 'lorc/sands-of-time', uiStar: 'delapouite/round-star',
  uiSearch: 'lorc/magnifying-glass', uiWarn: 'lorc/hazard-sign', uiCheck: 'delapouite/check-mark', uiLock: 'lorc/padlock',
  uiSpark: 'delapouite/sparkles', uiTarget: 'lorc/on-target', uiCrown: 'delapouite/jewel-crown', uiHeart: 'sbed/health-normal',
  uiSkull: 'lorc/crowned-skull', uiShield: 'lorc/checked-shield', uiGift: 'delapouite/present', uiCastle: 'delapouite/castle',
  uiChest: 'lorc/locked-chest', uiHourglass: 'lorc/hourglass', uiAnvil: 'lorc/anvil', uiPot: 'delapouite/cooking-pot',
  uiKey: 'delapouite/key-lock', uiHammer: 'delapouite/warhammer', uiSprout: 'lorc/sprout', uiBook: 'lorc/book-cover',
  uiPeople: 'lorc/two-shadows', uiStaff: 'lorc/wizard-staff', uiSword: 'lorc/broadsword', uiDoor: 'delapouite/door',
  uiLeaf: 'delapouite/oak-leaf', uiFire: 'lorc/campfire', uiPotion: 'lorc/standing-potion', uiMap: 'lorc/treasure-map',
  uiFood: 'lorc/meat', uiXp: 'delapouite/upgrade', uiBow: 'delapouite/bow-arrow', uiCape: 'delapouite/cape',
  uiBody: 'delapouite/chest-armor', uiRing: 'delapouite/diamond-ring', uiArrow: 'delapouite/quiver', uiHelm: 'lorc/visored-helm',
  uiAmulet: 'delapouite/emerald-necklace', uiLegs: 'delapouite/armor-cuisses', uiGloves: 'delapouite/gloves',
  uiBoots: 'delapouite/metal-boot', uiWheat: 'lorc/wheat', uiBar: 'delapouite/melting-metal', uiGem: 'lorc/emerald',
  uiPickaxe: 'lorc/mining', uiBanner: 'lorc/flying-flag', uiRod: 'delapouite/fishing-pole', uiTrophy: 'delapouite/trophy-cup',
  uiAxe: 'lorc/wood-axe', uiHome: 'delapouite/house', uiCoinStack: 'lorc/cash',
});

export const FONTS = Object.freeze([
  Object.freeze({ name: 'Cinzel', by: 'The Cinzel Project Authors', url: 'https://github.com/NDISCOVER/Cinzel', license: 'assets/fonts/OFL-cinzel.txt' }),
  Object.freeze({ name: 'Alegreya Sans', by: 'The Alegreya Sans Project Authors', url: 'https://github.com/huertatipografica/Alegreya-Sans', license: 'assets/fonts/OFL-alegreya-sans.txt' }),
  Object.freeze({ name: 'Alegreya Sans SC', by: 'The Alegreya Sans Project Authors', url: 'https://github.com/huertatipografica/Alegreya-Sans', license: 'assets/fonts/OFL-alegreya-sans-sc.txt' }),
]);
export const FONT_LICENSE = 'SIL Open Font License 1.1';

/** Bundled third-party code (src/vendor/): what it is, its licence, its copyright line. The whole licence texts: NOTICES_FILE. */
export const LIBRARIES = Object.freeze([
  Object.freeze({ name: 'supabase-js', version: '2.103.0', file: 'src/vendor/supabase-js-2.103.0.umd.js', license: 'MIT', copyright: 'Copyright (c) 2020 Supabase', url: 'https://github.com/supabase/supabase-js' }),
  Object.freeze({ name: 'posthog-js', version: '1.436.1', file: 'src/vendor/posthog-js-1.436.1.full.no-external.js', license: 'Apache 2.0, with MIT parts',
    copyright: 'Copyright 2020 Posthog / Hiberly, Inc. Copyright 2015 Mixpanel, Inc.', url: 'https://github.com/PostHog/posthog-js' }),
  Object.freeze({ name: 'rrweb (inside posthog-js)', version: '', file: 'src/vendor/posthog-js-1.436.1.full.no-external.js', license: 'MIT',
    copyright: 'Copyright (c) 2018 Contributors (https://github.com/rrweb-io/rrweb/graphs/contributors)', url: 'https://github.com/rrweb-io/rrweb' }),
  Object.freeze({ name: 'Sentry JavaScript SDK (browser, captureConsole)', version: '11.4.0', file: 'src/vendor/sentry-browser-11.4.0.min.js', license: 'MIT',
    copyright: 'Copyright (c) 2012 Functional Software, Inc. dba Sentry', url: 'https://github.com/getsentry/sentry-javascript' }),
]);
/** The music (src/data/music.js), public domain (CC0); The Cynic Project asks to be named. The recordings under the sounds: assets/audio/CREDITS.md. */
export const MUSIC = Object.freeze([
  Object.freeze({ name: 'A New Town', by: 'The Cynic Project (cynicmusic.com, pixelsphere.org)', url: 'https://opengameart.org/content/a-new-town-rpg-theme' }),
  Object.freeze({ name: 'The Old Tower Inn', by: 'RandomMind', url: 'https://opengameart.org/content/medieval-the-old-tower-inn' }),
  Object.freeze({ name: 'Exploration', by: 'RandomMind', url: 'https://opengameart.org/content/medieval-exploration' }),
]);
export const NOTICES_FILE = 'legal/THIRD_PARTY_NOTICES.txt';
