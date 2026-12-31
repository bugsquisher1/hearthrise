// src/data/text/pt-BR/pack.js — THE GAME IN BRAZILIAN PORTUGUESE: every text-table row and every sentence the data holds. Only a page read
// in Portuguese loads it (src/app/in-language.js). One file a surface, as in English, and data/ for the tables. PURE ESM DATA.
import { CATACOMB } from './catacomb.js';
import { CLAN } from './clan.js';
import { FARM } from './farm.js';
import { HEARTH } from './hearth.js';
import { CARRY } from './carry.js';
import { ROSTER } from './roster.js';
import { EARLY } from './early.js';
import { TRIALS } from './trials.js';
import { GIFT } from './gift.js';
import { QUESTS } from './quests.js';
import { DAILY } from './daily.js';
import { ENTRY } from './entry.js';
import { CHARACTER } from './character.js';
import { SINKS } from './sinks.js';
import { SALVAGE } from './salvage.js';
import { FORGE } from './forge.js';
import { TALENTS } from './talents.js';
import { TALLY } from './tally.js';
import { IRONHUD } from './ironhud.js';
import { CHATBOX } from './chatbox.js';
import { TASKS } from './tasks.js';
import { WIKI } from './wiki.js';
import { TOWER } from './tower.js';
import { ACCOUNT } from './account.js';
import { AWAY } from './away.js';
import { BAG } from './bag.js';
import { BAR } from './bar.js';
import { COACH } from './coach.js';
import { CONTROLS } from './controls.js';
import { CRIERS } from './criers.js';
import { DEATH } from './death.js';
import { EVENTS } from './events.js';
import { FACTIONS } from './factions.js';
import { FIGHT } from './fight.js';
import { GLOSSARY } from './glossary.js';
import { HEROES } from './heroes.js';
import { HUD } from './hud.js';
import { HUNTS } from './hunts.js';
import { ITEM } from './item.js';
import { LOG } from './log.js';
import { GMBUGS } from './gmbugs.js';
import { GMEVENTS } from './gmevents.js';
import { GMTOOLS } from './gmtools.js';
import { NOTICES } from './notices.js';
import { MODERATION } from './moderation.js';
import { MONSTER } from './monster.js';
import { PARTY } from './party.js';
import { PEOPLE } from './people.js';
import { PREP } from './prep.js';
import { REPORT } from './report.js';
import { SHARE } from './share.js';
import { SHOP } from './shop.js';
import { SLOTS } from './slots.js';
import { SUMMARY } from './summary.js';
import { TRAINING } from './training.js';
import { WINDOWS } from './windows.js';
import { WORK } from './work.js';
import { DOOR } from './door.js';
import { BATTLE } from './battle.js';
import { LINK } from './link.js';
import { SOCIAL } from './social.js';
import { SHELL } from './shell.js';
import { HUNTING } from './hunting.js';
import { DEPTH } from './depth.js';
import { BOOK } from './book.js';
import { FIELDNOTES } from './fieldnotes.js';
import { MARKET } from './market.js';
import { WORLD_BOSS } from './boss.js';
import { CLAN_BOSS_TEXT } from './clanboss.js';
import { CLAN_MAP_TEXT } from './clanmap.js';
import { CLAN_SUPPLY_TEXT } from './clansupply.js';
import { WIDGETS } from './widgets.js';
import { PANES } from './panes.js';
import { TOWN } from './town.js';
import { SHEET } from './sheet.js';
import { SATCHEL } from './satchel.js';
import { WORLD } from './world.js';
import { CHRONICLE } from './chronicle.js';
import { GLOW } from './glow.js';
import { DETAILS } from './details.js';
import { STALL } from './stall.js';
import { SETGUIDE } from './setguide.js';
import { SETWIN } from './setwin.js';
import { YARD } from './yard.js';
import { ASCENT } from './ascent.js';
import { HEARTHCHEST } from './hearthchest.js';
import { ESTATE } from './estate.js';
import { ANNEX } from './annex.js';
import { CONFIGURE } from './configure.js';
import { ABILITY } from './ability.js';
import { BENCH } from './bench.js';
import { CHESTS } from './chests.js';
import { ALLHEROES } from './allheroes.js';
import { MOUNTS } from './mounts.js';
import { ROADS } from './roads.js';
import { HOUSE } from './house.js';
import { JEWEL } from './jewel.js';
import { CREW } from './crew.js';
import { READY } from './ready.js';
import { ARENA } from './arena.js';
import { GEAR } from './gear.js';
import { PERK } from './perk.js';
import { PHONE } from './phone.js';
import { BOSSFIGHT } from './bossfight.js';
import { ALERTS as D_ALERTS } from './data/alerts.js';
import { BARE_WORDS as D_BARE_WORDS } from './data/bare-words.js';
import { BOSS_CALLS as D_BOSS_CALLS } from './data/boss-calls.js';
import { BOSS_HALLS as D_BOSS_HALLS } from './data/boss-halls.js';
import { CATACOMB_ARMOR as D_CATACOMB_ARMOR } from './data/catacomb-armor.js';
import { CATALOGUE_COHERENCE as D_CATALOGUE_COHERENCE } from './data/catalogue-coherence.js';
import { COMPANIONS as D_COMPANIONS } from './data/companions.js';
import { CONDITION_METRICS as D_CONDITION_METRICS } from './data/condition-metrics.js';
import { DANGER as D_DANGER } from './data/danger.js';
import { GEAR_TIERS as D_GEAR_TIERS } from './data/gear-tiers.js';
import { GROUND_WORDS as D_GROUND_WORDS } from './data/ground-words.js';
import { GROUNDS as D_GROUNDS } from './data/grounds.js';
import { HOW_TO_PLAY as D_HOW_TO_PLAY } from './data/how-to-play.js';
import { HUNT_SESSIONS as D_HUNT_SESSIONS } from './data/hunt-sessions.js';
import { HUNT_TUTORIAL as D_HUNT_TUTORIAL } from './data/hunt-tutorial.js';
import { HUNTS as D_HUNTS } from './data/hunts.js';
import { ITEM_DESCRIPTIONS as D_ITEM_DESCRIPTIONS } from './data/item-descriptions.js';
import { MORE_WORDS as D_MORE_WORDS } from './data/more-words.js';
import { OUTFITS as D_OUTFITS } from './data/outfits.js';
import { RECRUITS as D_RECRUITS } from './data/recruits.js';
import { REFUSAL_WORDS as D_REFUSAL_WORDS } from './data/refusal-words.js';
import { SERVER_WORDS as D_SERVER_WORDS } from './data/server-words.js';
import { SETTINGS as D_SETTINGS } from './data/settings.js';
import { SHELL_WINDOWS as D_SHELL_WINDOWS } from './data/shell-windows.js';
import { SIGNATURES as D_SIGNATURES } from './data/signatures.js';
import { SLAYER_TITLES as D_SLAYER_TITLES } from './data/slayer-titles.js';
import { ROADS as D_ROADS } from './data/roads.js';
import { ROAD_SAYS as D_ROAD_SAYS } from './data/road-says.js';
import { THE_PATH as D_THE_PATH } from './data/the-path.js';
import { TRADES as D_TRADES } from './data/trades.js';
import { ART } from './articles.js';
import { manyName } from './plurals.js';

const SURFACES = {
  catacomb: CATACOMB,
  clan: CLAN,
  farm: FARM,
  hearth: HEARTH,
  carry: CARRY,
  chatbox: CHATBOX,
  tasks: TASKS,
  roster: ROSTER,
  early: EARLY,
  trials: TRIALS,
  gift: GIFT,
  quests: QUESTS,
  daily: DAILY,
  entry: ENTRY,
  character: CHARACTER,
  sinks: SINKS,
  salvage: SALVAGE,
  forge: FORGE,
  talents: TALENTS,
  tally: TALLY,
  ironhud: IRONHUD,
  wiki: WIKI,
  tower: TOWER,
  account: ACCOUNT,
  away: AWAY,
  bag: BAG,
  bar: BAR,
  coach: COACH,
  controls: CONTROLS,
  criers: CRIERS,
  death: DEATH,
  events: EVENTS,
  factions: FACTIONS,
  fight: FIGHT,
  glossary: GLOSSARY,
  heroes: HEROES,
  hud: HUD,
  hunts: HUNTS,
  item: ITEM,
  log: LOG,
  gmbugs: GMBUGS,
  gmevents: GMEVENTS,
  gmtools: GMTOOLS,
  notices: NOTICES,
  moderation: MODERATION,
  monster: MONSTER,
  party: PARTY,
  people: PEOPLE,
  prep: PREP,
  report: REPORT,
  share: SHARE,
  shop: SHOP,
  slots: SLOTS,
  summary: SUMMARY,
  training: TRAINING,
  windows: WINDOWS,
  work: WORK,
  door: DOOR,
  battle: BATTLE,
  link: LINK,
  social: SOCIAL,
  shell: SHELL,
  hunting: HUNTING,
  depth: DEPTH,
  book: BOOK,
  fieldnotes: FIELDNOTES,
  market: MARKET,
  boss: WORLD_BOSS,
  clanboss: CLAN_BOSS_TEXT,
  clanmap: CLAN_MAP_TEXT,
  clansupply: CLAN_SUPPLY_TEXT,
  widgets: WIDGETS,
  panes: PANES,
  town: TOWN,
  sheet: SHEET,
  satchel: SATCHEL,
  world: WORLD,
  chronicle: CHRONICLE,
  glow: GLOW,
  details: DETAILS,
  stall: STALL,
  setwin: SETWIN,
  setguide: SETGUIDE,
  yard: YARD,
  ascent: ASCENT,
  hearthchest: HEARTHCHEST,
  estate: ESTATE,
  annex: ANNEX,
  configure: CONFIGURE,
  ability: ABILITY,
  bench: BENCH,
  chests: CHESTS,
  allheroes: ALLHEROES,
  mounts: MOUNTS,
  roads: ROADS,
  house: HOUSE,
  jewel: JEWEL,
  crew: CREW,
  ready: READY,
  arena: ARENA,
  gear: GEAR,
  perk: PERK,
  phone: PHONE,
  bossfight: BOSSFIGHT,
};
/** @type {Record<string, string | { one: string, other: string }>} */
const rows = {};
for (const [surface, table] of Object.entries(SURFACES)) for (const [k, v] of Object.entries(table)) rows[surface + '.' + k] = v;

export const PACK = { rows, src: Object.assign({}, D_ALERTS, D_BARE_WORDS, D_BOSS_CALLS, D_BOSS_HALLS, D_CATACOMB_ARMOR, D_CATALOGUE_COHERENCE, D_COMPANIONS, D_CONDITION_METRICS, D_DANGER, D_GEAR_TIERS, D_GROUND_WORDS, D_GROUNDS, D_HOW_TO_PLAY, D_HUNT_SESSIONS, D_HUNT_TUTORIAL, D_HUNTS, D_ITEM_DESCRIPTIONS, D_MORE_WORDS, D_OUTFITS, D_RECRUITS, D_REFUSAL_WORDS, D_SERVER_WORDS, D_SETTINGS, D_SHELL_WINDOWS, D_SIGNATURES, D_ROADS, D_ROAD_SAYS, D_SLAYER_TITLES, D_THE_PATH, D_TRADES), art: ART, many: manyName };
