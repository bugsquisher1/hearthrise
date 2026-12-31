// ════════════════════════════════════════════════════════════════════════
// src/shell/renderers.js — ONE RENDERER PER ROW, AND ONE ROW PER RENDERER.
//
// A window or a widget is a data row (src/data/shell-windows.js,
// src/data/hud-widgets.js) plus an entry here under the same id. A renderer
// takes the shell context ({wm, hud, glyphs, G, refresh}) and returns the body
// HTML. tests/shell-renderers.mjs fails the build on a row with no renderer or
// a renderer with no row, so a launcher can never open an empty window.
// ════════════════════════════════════════════════════════════════════════
import { renderLaunchers } from './launcher.js';
import { renderHudSettings } from './hud-settings.js';
import { renderHuntTopbar } from './widgets/hunt-topbar.js';
import { renderBossBar } from './widgets/boss-bar.js';
import { renderPartyPanel } from './widgets/party-panel.js';
import { renderAnalyzer } from './widgets/analyzer.js';
import { renderActionBar } from './widgets/action-bar.js';
import { renderConfigureAction } from './windows/configure-action-door.js';
import { renderChat } from './windows/chat.js';
import { renderFriends } from './windows/friends-door.js';
import { renderClan } from './windows/clan-door.js';
import { renderInspect } from './windows/inspect-door.js';
import { renderReportPlayer } from './windows/report-player-door.js';
import { renderSettings } from './windows/settings-door.js';
import { renderWork } from './windows/work-door.js';
import { renderMarket } from './windows/market-door.js';
import { renderAlerts } from './widgets/alerts.js';
import { renderReport } from './windows/report-door.js';
import { renderCredits } from './windows/credits-door.js';
import { renderPatchNotes } from './windows/patch-notes-door.js';
import { renderQuests } from './windows/quests-door.js';
import { renderDaily } from './windows/daily-door.js';
import { renderAccount } from './windows/account-door.js';
import { renderPlanShare } from './windows/plan-share-door.js';
import { renderPlayCap } from './windows/play-cap-door.js';
import { renderOnline } from './widgets/online.js';
import { renderChatPeek } from './widgets/chat-peek.js';
import { renderEventPlate } from './widgets/event-plate.js';
import { renderHouse } from './windows/house-door.js';
import { renderFarm } from './windows/farm.js';
import { renderHonor } from './windows/honor-door.js';
import { renderTrials } from './windows/trials-door.js';
import { renderHearth } from './windows/hearth-door.js';
import { renderHavora } from './windows/havora-door.js';
import { renderTallyHud } from './widgets/tally-hud.js';
import { renderGameMaster } from './windows/game-master.js';

/* A renderer with `.patch` is a component: built once, then patched in place (src/shell/shell.js). */
import { renderWiki } from './windows/wiki.js';
import { renderTraining } from './windows/training-door.js';
import { renderTower } from './windows/tower-door.js';
import { renderTalents } from './windows/talents.js';
import { uiIron } from '../render/ui-skin.js';
import { t } from '../render/player-text.js';
import { lazySheet, summarySheet, characterSheet, sheets } from './lazy-sheet.js';
import { windowDoor } from './window-door.js';
import { awayLinesOf, visitOf } from './return-report.js';
import { factionOf } from '../session/faction-sections.js';

/* The World's data that a window behind a door reads too, and nothing else of the town: named here so the site keeps it in the chunk the game and
   the World share, instead of a chunk of its own (tools/lib/site-delivery.mjs: one chunk for each set of entries that reach a file). */
import '../data/world/motion.js';
import '../data/world/monster-names.js';
import '../data/gold-sinks.js';
import '../data/monster-art.js';
import '../data/boss-look.js';
import '../data/world/palette.js';
import '../data/world/hearth-moods.js';
import '../world/core/mark-shapes.js';
import '../world/core/scene-route.js';
import { giftDue, onHeroOpened } from './gift-due.js';
/* the Tower's rules the World draws a climb by (src/hunt-view/tower-look.js) and Configure action's warning reads (pull-cycle.js) */
import '../core/hunt/tower.js';
/* the grounds' walked grids and the hunting grounds' door, which the World, the prediction's engine and the hunt maps behind the town share */
import '../core/hunt-ground.js';
import '../world/hunt-door.js';

/* Windows no first town screen shows: their code loads on first open (./window-door.js), off the town's boot path (tools/build-site.mjs
   SITE-10, tests/boot-path-heavy.mjs). Each URL is written whole: the site build reads it to bundle the window with the game (RUNTIME_MODULES), and
   one built by a helper was served beside the bundle, a second copy of the game's modules on the first open (build-site SITE-12). */
const stamp = new URL(import.meta.url).search;
/* a window the new interface names otherwise says so while its code loads too ("Hunt summary", then "Hunt Report": the 50-party audit, 2026-12-26) */
const ironName = (key) => (ctx) => (uiIron(ctx.doc) ? t(key) : null);
const renderHuntSummary = windowDoor('hunt-summary', new URL('./windows/hunt-summary.js', import.meta.url).href + stamp, (m) => m.renderHuntSummary, summarySheet, ironName('summary.ir_title'));
const renderHunts = windowDoor('hunts', new URL('./windows/hunts.js', import.meta.url).href + stamp, (m) => m.renderHunts);
const renderTally = windowDoor('tally', new URL('./windows/tally.js', import.meta.url).href + stamp, (m) => m.renderTally);
const renderStorage = windowDoor('storage', new URL('./windows/storage.js', import.meta.url).href + stamp, (m) => m.renderStorage);
const renderShop = windowDoor('shop', new URL('./windows/shop.js', import.meta.url).href + stamp, (m) => m.renderShop);
const renderCharacters = windowDoor('characters', new URL('./windows/characters.js', import.meta.url).href + stamp, (m) => m.renderCharacters);
/* the early game's windows under ?ui=iron share one sheet (src/styles/early.css) */
const earlySheet = lazySheet(new URL('../styles/early.css', import.meta.url).href + stamp, 'early');
/* the death card is the same window with the switch off, which asks for no sheet of the early game's */
const renderDeath = windowDoor('death', new URL('./windows/death.js', import.meta.url).href + stamp, (m) => m.renderDeath, () => Promise.all([summarySheet(), uiIron(globalThis.document) ? earlySheet() : null]));
const renderRecruit = windowDoor('recruit', new URL('./windows/recruit.js', import.meta.url).href + stamp, (m) => m.renderRecruit, earlySheet);
const heroesSheet = lazySheet(new URL('../styles/all-heroes.css', import.meta.url).href + stamp, 'all-heroes');
const renderAllHeroes = windowDoor('all-heroes', new URL('./windows/all-heroes/index.js', import.meta.url).href + stamp, (m) => m.renderAllHeroes, heroesSheet);
const renderArena = windowDoor('arena', new URL('./windows/arena.js', import.meta.url).href + stamp, (m) => m.renderArena, lazySheet(new URL('../styles/arena.css', import.meta.url).href + stamp, 'arena'));
const renderCache = windowDoor('cache', new URL('./windows/cache.js', import.meta.url).href + stamp, (m) => m.renderCache, earlySheet);
const renderHuntReady = windowDoor('hunt-ready', new URL('./windows/hunt-ready.js', import.meta.url).href + stamp, (m) => m.renderHuntReady, lazySheet(new URL('../styles/hunt-ready.css', import.meta.url).href + stamp, 'hunt-ready'));
const renderHuntPrep = windowDoor('hunt-prep', new URL('./windows/hunt-prep.js', import.meta.url).href + stamp, (m) => m.renderHuntPrep);
const renderInventory = windowDoor('inventory', new URL('./windows/inventory/index.js', import.meta.url).href + stamp, (m) => m.renderInventory);
const renderCharacter = windowDoor('character', new URL('./windows/character/index.js', import.meta.url).href + stamp, (m) => m.renderCharacter, characterSheet);
const renderParty = windowDoor('hunt-party', new URL('./windows/party.js', import.meta.url).href + stamp, (m) => m.renderParty);
const renderMonster = windowDoor('monster', new URL('./windows/monster.js', import.meta.url).href + stamp, (m) => m.renderMonster);
/* two that open themselves: the return card once the alert centre holds an away line, the join prompt once the server offers this hero a side */
const renderAway = windowDoor('away', new URL('./windows/away.js', import.meta.url).href + stamp, (m) => m.renderAway, summarySheet, ironName('away.ir_title'));
renderAway.follow = renderAway.followWhen((ctx, fn) => {
  if (!ctx.alerts || typeof ctx.alerts.subscribe !== 'function') return () => {};
  visitOf(ctx);   // its watch starts with the page, before the card's code comes
  const offs = [ctx.alerts.subscribe(fn), ctx.wm.subscribe(fn)];
  return () => { for (const off of offs) off(); };
}, (ctx) => awayLinesOf(ctx).length > 0 || ctx.wm.isOpen('away'));   // opened with nothing to tell, its follow shuts it
const renderFactionJoin = windowDoor('faction-join', new URL('./windows/faction-join.js', import.meta.url).href + stamp, (m) => m.renderFactionJoin, sheets(summarySheet, characterSheet));
renderFactionJoin.follow = renderFactionJoin.followWhen((ctx, fn) => (ctx.character && typeof ctx.character.subscribe === 'function' ? ctx.character.subscribe(fn) : () => {}),
  (ctx) => { const f = factionOf(ctx.character); return !!f && f.canJoin; });

/* the Christmas gift, opened once in town while the account may still pick (./gift-due.js) */
const giftSheet = lazySheet(new URL('../styles/gift.css', import.meta.url).href + stamp, 'gift');
const renderGift = windowDoor('gift', new URL('./windows/gift.js', import.meta.url).href + stamp, (m) => m.renderGift, giftSheet);
renderGift.follow = renderGift.followWhen((ctx, fn) => { const offs = [ctx.wm.subscribe(fn), ctx.character ? ctx.character.subscribe(fn) : () => {}, onHeroOpened(ctx, fn)]; return () => { for (const off of offs) off(); }; }, giftDue);

export const WINDOW_RENDERERS = Object.freeze({
  hunts: renderHunts,
  inventory: renderInventory,
  character: renderCharacter,
  'skills-trade': renderWork,
  storage: renderStorage,
  shop: renderShop,
  market: renderMarket,
  farm: renderFarm,
  tally: renderTally,
  honor: renderHonor,
  trials: renderTrials,
  hearth: renderHearth,
  havora: renderHavora,
  house: renderHouse,
  training: renderTraining,
  tower: renderTower,
  arena: renderArena,
  talents: renderTalents,
  'hunt-ready': renderHuntReady,
  'hunt-prep': renderHuntPrep,
  'hunt-party': renderParty,
  recruit: renderRecruit,
  'all-heroes': renderAllHeroes,
  cache: renderCache,
  characters: renderCharacters,
  'hunt-summary': renderHuntSummary,
  away: renderAway,
  hud: renderHudSettings,
  'configure-action': renderConfigureAction,
  death: renderDeath,
  'play-cap': renderPlayCap,
  'faction-join': renderFactionJoin,
  gift: renderGift,
  chat: renderChat,
  friends: renderFriends,
  clan: renderClan,
  inspect: renderInspect,
  'report-player': renderReportPlayer,
  settings: renderSettings,
  report: renderReport,
  credits: renderCredits,
  'patch-notes': renderPatchNotes,
  quests: renderQuests,
  daily: renderDaily,
  account: renderAccount,
  'plan-share': renderPlanShare,
  'game-master': renderGameMaster,
  monster: renderMonster,
  wiki: renderWiki,
});

/* THE FOUR A PLAYER OPENS FIRST (a creature's page among them) come quietly once the town stands, so their first open waits for nothing: after the town's own files, never
   beside them, and one at a time, Hunts before all. The rest wait for their press. */
const WARM = Object.freeze([renderHunts, renderInventory, renderCharacter, renderMonster]), WARM_MS = 3000;
/* UNDER THE NEW INTERFACE THE REST FOLLOW, one at a time in the order a new player meets them, the next only once the last has come, so a
   press never waits behind a queue (town review 2026-12-23: every window's first open showed "Loading…" for up to 2 s). A lost one is its press's to ask for. */
const WARM_NEXT = Object.freeze([renderHuntSummary, renderWork, renderShop, renderTalents, renderParty, renderStorage, renderCharacters, renderRecruit, renderDeath, renderCache,
  renderHearth, renderHavora, renderFarm, renderHouse, renderMarket, renderFriends, renderHonor, renderClan, renderTraining, renderTower, renderSettings, renderTally, renderWiki]), WARM_NEXT_MS = 200;
/** Called with the game's mount (src/app/world-pane.js); returns the cancel. `refresh`: the shell's. */
export function warmWindows(host, refresh) {
  const next = () => {
    const w = (uiIron(host.document) ? [...WARM, ...WARM_NEXT] : WARM).find((d) => d.owed());
    if (!w) return;
    w.warm(refresh);
    timer = host.setTimeout(next, WARM_NEXT_MS);
  };
  let timer = host.setTimeout(next, WARM_MS);
  return () => host.clearTimeout(timer);
}

export const WIDGET_RENDERERS = Object.freeze({
  launchers: renderLaunchers,
  alerts: renderAlerts,
  'hunt-topbar': renderHuntTopbar,
  'boss-bar': renderBossBar,
  party: renderPartyPanel,
  analyzer: renderAnalyzer,
  'action-bar': renderActionBar,
  online: renderOnline,
  'chat-peek': renderChatPeek,
  events: renderEventPlate,
  tally: renderTallyHud,
});
