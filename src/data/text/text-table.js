// ════════════════════════════════════════════════════════════════════════
// src/data/text/text-table.js — ONE HOME FOR EVERY WORD A PLAYER READS.
//
// One file per surface under src/data/text/, each a frozen map of key →
// sentence; this table names them, so an id reads 'surface.key'. Reviewing
// the words, linting them (tests/copy-lint.mjs) and translating them later
// are one job over one place. src/render/player-text.js is the only reader;
// tests/text-home.mjs keeps every call site honest and ratchets the text
// still written in code down to none.
// THE TOWN LOADS WITH THIS TABLE, so a surface only a window reads is not in it: its words come with the first module that reads them,
// through its door (./late/<surface>.js), and the few of its rows the town itself reads stand in ./town.js (tests/text-home.mjs TH-7).
// The tests read the whole table, late surfaces and all, from tests/_text-table.mjs.
// ════════════════════════════════════════════════════════════════════════
import { ACCOUNT_TEXT } from './account.js';
import { AWAY_TEXT } from './away.js';
import { BAG_TEXT } from './bag.js';
import { BAR_TEXT } from './bar.js';
import { COACH_TEXT } from './coach.js';
import { CONTROLS_TEXT } from './controls.js';
import { CRIERS_TEXT } from './criers.js';
import { DEATH_TEXT } from './death.js';
import { EVENTS_TEXT } from './events.js';
import { FACTIONS_TEXT } from './factions.js';
import { FIGHT_TEXT } from './fight.js';
import { GLOSSARY_TEXT } from './glossary.js';
import { HEROES_TEXT } from './heroes.js';
import { HUD_TEXT } from './hud.js';
import { HUNTS_TEXT } from './hunts.js';
import { ITEM_TEXT } from './item.js';
import { MODERATION_TEXT } from './moderation.js';
import { MONSTER_TEXT } from './monster.js';
import { LOG_TEXT } from './log.js';
import { PARTY_TEXT } from './party.js';
import { PEOPLE_TEXT } from './people.js';
import { PREP_TEXT } from './prep.js';
import { REPORT_TEXT } from './report.js';
import { SHARE_TEXT } from './share.js';
import { SHOP_TEXT } from './shop.js';
import { SLOTS_TEXT } from './slots.js';
import { SUMMARY_TEXT } from './summary.js';
import { WINDOWS_TEXT } from './windows.js';
import { WORK_TEXT } from './work.js';
import { TRAINING_TEXT } from './training.js';
import { DOOR_TEXT } from './door.js';
import { BATTLE_TEXT } from './battle.js';
import { LINK_TEXT } from './link.js';
import { SOCIAL_TEXT } from './social.js';
import { SHELL_TEXT } from './shell.js';
import { HUNTING_TEXT } from './hunting.js';
import { MARKET_TEXT } from './market.js';
import { WIDGETS_TEXT } from './widgets.js';
import { PANES_TEXT } from './panes.js';
import { TOWN_WINDOWS_TEXT } from './town-windows.js';
import { SHEET_TEXT } from './sheet.js';
import { SATCHEL_TEXT } from './satchel.js';
import { WORLD_TEXT } from './world.js';
import { TOWN_TEXT } from './town.js';

export const TEXT = Object.freeze({
  ...TOWN_TEXT,
  account: ACCOUNT_TEXT,
  away: AWAY_TEXT,
  bag: BAG_TEXT,
  bar: BAR_TEXT,
  coach: COACH_TEXT,
  controls: CONTROLS_TEXT,
  criers: CRIERS_TEXT,
  death: DEATH_TEXT,
  events: EVENTS_TEXT,
  factions: FACTIONS_TEXT,
  fight: FIGHT_TEXT,
  glossary: GLOSSARY_TEXT,
  heroes: HEROES_TEXT,
  hud: HUD_TEXT,
  hunts: HUNTS_TEXT,
  item: ITEM_TEXT,
  log: LOG_TEXT,
  moderation: MODERATION_TEXT,
  monster: MONSTER_TEXT,
  party: PARTY_TEXT,
  people: PEOPLE_TEXT,
  prep: PREP_TEXT,
  report: REPORT_TEXT,
  share: SHARE_TEXT,
  shop: SHOP_TEXT,
  slots: SLOTS_TEXT,
  summary: SUMMARY_TEXT,
  training: TRAINING_TEXT,
  windows: WINDOWS_TEXT,
  work: WORK_TEXT,
  door: DOOR_TEXT,
  battle: BATTLE_TEXT,
  link: LINK_TEXT,
  social: SOCIAL_TEXT,
  shell: SHELL_TEXT,
  hunting: HUNTING_TEXT,
  market: MARKET_TEXT,
  widgets: WIDGETS_TEXT,
  panes: PANES_TEXT,
  town: TOWN_WINDOWS_TEXT,
  sheet: SHEET_TEXT,
  satchel: SATCHEL_TEXT,
  world: WORLD_TEXT,
});
