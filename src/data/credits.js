// ════════════════════════════════════════════════════════════════════════
// src/data/credits.js — WHO MADE WHAT THE GAME SHIPS THAT WE DID NOT MAKE, AND UNDER WHICH LICENCE (audit 2026-12-17 launch #9, #23).
//
// The Credits page (src/render/credits.js: Settings > Help, and the sign-in screen) is drawn from these rows only.
//   GLYPH_SOURCES / MONSTER_GLYPH_SOURCES   every key of the baked icon atlas (src/data/glyphs.js window.HR_GLYPHS and
//                    window.HR_MONSTER_GLYPHS) -> its game-icons.net source, 'author/icon'. Matched path for path against the
//                    game-icons/icons repository (master, read 2026-12-17). tests/credits.mjs is red for a baked icon with no row
//                    here, a row whose author ICON_AUTHORS lacks, or a row for an icon the atlas no longer has.
//   ICON_AUTHORS     an author's folder on game-icons.net -> the name the site credits (game-icons.net/about.html)
//   ICON_LICENSE     the licence the site gives every icon (CC BY 3.0) and the credit it asks for ("Icons made by {author}.
//                    Available on https://game-icons.net")
//   FONTS            the self-hosted faces (assets/fonts) and their SIL OFL 1.1 files, published beside them
//   LIBRARIES        the third-party code bundled under src/vendor/; their full licence texts are legal/THIRD_PARTY_NOTICES.txt
// Hand-drawn glyphs (src/data/glyphs-extra.js), the sound effects (assets/audio/CREDITS.md, made in code) and the World's art are
// Hearthrise's own and need no row. PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

export const ICON_SITE = 'https://game-icons.net';
export const ICON_LICENSE = Object.freeze({ name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' });

export const ICON_AUTHORS = Object.freeze({
  lorc: 'Lorc',
  delapouite: 'Delapouite',
  sbed: 'sbed',
  faithtoken: 'Faithtoken',
});

/** The game's icon atlas (window.HR_GLYPHS): key -> 'author/icon' on game-icons.net. */
export const GLYPH_SOURCES = Object.freeze({
  strength: 'lorc/fist', prayer: 'lorc/prayer', magic: 'lorc/fairy-wand', attack: 'lorc/broadsword', ranged: 'lorc/high-shot',
  defense: 'lorc/checked-shield', mining: 'delapouite/miner', cooking: 'delapouite/cooking-pot', woodcutting: 'lorc/wood-axe',
  farming: 'lorc/wheat', hitpoints: 'lorc/glass-heart', fishing: 'delapouite/fishing-pole', gems: 'lorc/gems',
  bountyHunter: 'lorc/archery-target', smithing: 'lorc/anvil-impact', bank: 'delapouite/bank', gold: 'delapouite/two-coins',
  shop: 'delapouite/shop', crafting: 'delapouite/wool', foraging: 'delapouite/berries-bowl', navSkills: 'delapouite/miner',
  navProfile: 'delapouite/person', navBounty: 'lorc/archery-target', navHouse: 'delapouite/house', navCharacter: 'lorc/visored-helm',
  navCombat: 'lorc/crossed-swords', combatLvl: 'lorc/crossed-swords', navStore: 'delapouite/shop', navFarm: 'lorc/wheat',
  totalLvl: 'lorc/laurel-crown', navInventory: 'lorc/knapsack', uiQuests: 'lorc/scroll-unfurled', navSocial: 'lorc/trophy',
  navDungeons: 'delapouite/dungeon-gate', navMarket: 'lorc/scales', uiBell: 'lorc/bell-shield', uiSettings: 'delapouite/settings-knobs',
  uiSave: 'delapouite/save', navMore: 'delapouite/hamburger-menu', uiEdit: 'lorc/feather', uiFlame: 'lorc/small-fire',
  navStable: 'lorc/paw-print', uiChat: 'delapouite/chat-bubble', uiStar: 'delapouite/round-star', uiInfo: 'delapouite/info',
  uiCheck: 'delapouite/check-mark', uiTrash: 'delapouite/trash-can', uiTarget: 'lorc/on-target', uiCrown: 'delapouite/jewel-crown',
  uiSkull: 'lorc/crowned-skull', uiShield: 'lorc/checked-shield', uiScroll: 'lorc/tied-scroll', uiCastle: 'delapouite/castle',
  uiChest: 'lorc/locked-chest', uiHourglass: 'lorc/hourglass', uiAnvil: 'lorc/anvil', uiBed: 'delapouite/bed', uiBarn: 'delapouite/barn',
  uiPot: 'delapouite/cooking-pot', uiKey: 'delapouite/key-lock', uiWell: 'delapouite/well', uiSprout: 'lorc/sprout',
  uiBook: 'lorc/book-cover', uiStaff: 'lorc/wizard-staff', uiDoor: 'delapouite/door', uiPaw: 'lorc/paw-print',
  uiLeaf: 'delapouite/oak-leaf', uiPotion: 'lorc/standing-potion', uiMap: 'lorc/treasure-map', uiBow: 'delapouite/bow-arrow',
  uiCape: 'delapouite/cape', uiRing: 'delapouite/diamond-ring', uiHelm: 'lorc/visored-helm', uiLog: 'delapouite/half-log',
  uiGloves: 'delapouite/gloves', uiBone: 'delapouite/pelvis-bone', uiWheat: 'lorc/wheat', uiSeed: 'delapouite/plant-seed',
  uiFish: 'delapouite/double-fish', uiCarrot: 'delapouite/carrot', uiPumpkin: 'delapouite/pumpkin', uiPotato: 'delapouite/potato',
  uiCorn: 'delapouite/corn', uiTomato: 'delapouite/tomato', uiTree: 'lorc/pine-tree', uiTrophy: 'delapouite/trophy-cup',
  uiAxe: 'lorc/wood-axe', uiMedal: 'lorc/medal', market: 'lorc/scales', token: 'lorc/crown-coin', sell: 'delapouite/receive-money',
  uiClose: 'sbed/cancel', uiClock: 'lorc/sands-of-time', uiIdle: 'delapouite/night-sleep', uiSearch: 'lorc/magnifying-glass',
  uiWarn: 'lorc/hazard-sign', uiLock: 'lorc/padlock', uiSpark: 'delapouite/sparkles', uiGift: 'delapouite/present',
  uiCamp: 'delapouite/camping-tent', uiHammer: 'delapouite/warhammer', uiSword: 'lorc/broadsword', uiFire: 'lorc/campfire',
  uiFood: 'lorc/meat', uiEgg: 'delapouite/nest-eggs', uiXp: 'delapouite/upgrade', uiBody: 'delapouite/chest-armor',
  uiAmulet: 'delapouite/emerald-necklace', uiBoots: 'delapouite/metal-boot', uiPlank: 'delapouite/packed-planks',
  uiTurnip: 'delapouite/beet', uiHerb: 'delapouite/herbs-bundle', uiBanner: 'lorc/flying-flag', uiRod: 'delapouite/fishing-pole',
  uiHome: 'delapouite/house', uiWorker: 'delapouite/miner', uiRaid: 'lorc/crossed-axes', uiSteel: 'delapouite/melting-metal',
  uiLegs: 'delapouite/armor-cuisses', uiSort: 'delapouite/checklist', uiPlus: 'delapouite/expand', uiTrend: 'delapouite/progression',
  uiArrow: 'delapouite/quiver', uiOre: 'faithtoken/minerals', uiCoinStack: 'lorc/cash', uiGem: 'lorc/emerald',
  uiNoAds: 'lorc/interdiction', uiPickaxe: 'lorc/mining', uiEvent: 'lorc/portal', uiPeople: 'lorc/two-shadows',
  uiHeart: 'sbed/health-normal', price: 'delapouite/two-coins', buy: 'lorc/knapsack', uiBar: 'delapouite/melting-metal',
});

/** The creature icons (window.HR_MONSTER_GLYPHS): key -> 'author/icon' on game-icons.net. */
export const MONSTER_GLYPH_SOURCES = Object.freeze({
  slime: 'lorc/gooey-daemon', warband_captain: 'lorc/barbute', dark_wizard: 'lorc/pointy-hat', small_wolf: 'lorc/wolf-head',
  wraith: 'lorc/spectre', shadow_creeper: 'lorc/spectre', dire_wolf: 'lorc/wolf-head', venom_spider: 'lorc/hanging-spider',
  death_knight: 'lorc/visored-helm', lich: 'lorc/crowned-skull', wolf: 'lorc/wolf-head', plague_swarm: 'lorc/wasp-sting',
  warlock: 'lorc/hood', void_parasite: 'lorc/daemon-skull', rat: 'delapouite/rat', lesser_demon: 'lorc/daemon-skull',
  archmage: 'lorc/wizard-staff', war_king: 'lorc/crowned-skull', goblin: 'delapouite/goblin-head', hobgoblin: 'delapouite/orc-head',
  goblin_brute: 'delapouite/orc-head', goblin_warlord: 'delapouite/orc-head', giant_bat: 'delapouite/bat', dragon: 'lorc/dragon-head',
  panther: 'lorc/cat', weak_skeleton: 'lorc/skull-crack', zombie: 'delapouite/shambling-zombie', ancient_bear: 'delapouite/bear-head',
  bear: 'delapouite/bear-head', skeleton: 'lorc/skeleton-inside',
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
export const NOTICES_FILE = 'legal/THIRD_PARTY_NOTICES.txt';
