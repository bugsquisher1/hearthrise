// ════════════════════════════════════════════════════════════════════════
// src/data/settings-iron.js — THE NEW SETTINGS WINDOW, AS DATA (?ui=iron; owner-approved, 2026-12-22): its pages, their sections, and whose
// each setting is.
//
// A live setting is named by its id in src/data/settings.js, which keeps its type, range, default and where it is kept: nothing of it is
// written twice. A setting only this window has is a row of its own here, in the same shape. Every live row has a home in this file
// (tests/settings-iron.mjs ST-1), so nothing is lost by the new window.
//
//   PAGES     [{ id, sections: [{ id, scope, rows: [setting id], part? }] }], in the order the list shows them. `part` is a piece the window
//             draws in place of plain rows (settings-iron/*.js): plan, presets, floats, keys, guide, sign, data, desk, privacy, discord
//   SCOPES    whose a setting is: hero (the viewed hero's), all (every hero's), account, device
//   ROWS      a setting by id: the registry's row with `k`, the key of its words (src/data/text/setwin.js: k the label, k_h the help)
//   FLOATS, PRESETS    the combat text table and its presets
//   PLAN      where each HUD panel stands on the little screen: [x, y, w, h] on a 330 by 186 screen
//   KEEP      the rows Restore Defaults never touches: a player's language or interface is not a default, nor who may see or reach them
// PURE ESM DATA.
// ════════════════════════════════════════════════════════════════════════
import { SETTINGS } from './settings.js';
import { AMBIENT_VOLUME } from './sounds.js';
import { discordLinked, discordShown } from './social-settings.js';
import { FLOAT_TYPES, FLOAT_TARGETS } from './combat-text.js';
import { CHAT_TIMES } from './panel-alpha.js';
import { ALERT_PICKS, AUTO_STORE, CHAT_FILTER, CHAT_SIZE, CONFIRM_OVER, BOSS_KILL_REPORTS, MARK_COLOR, SFX_FIGHT, SFX_LOOT, SFX_UI, SOUND_BACK, STATUS_FX, TEXT_FROM, TEXT_SIZE } from './play-switches.js';

export const SCOPES = Object.freeze(['hero', 'all', 'account', 'device']);

const LIVE = new Map(SETTINGS.map((r) => [r.id, r]));
/* the words of a live row, where its id does not say them */
const WORDS = Object.freeze({
  'ui.language': 'lang', 'ui.style': 'style', 'screen.fps': 'fps', 'ui.tips': 'tips', 'ui.windowOpacity': 'alpha', 'ui.idleMotion': 'idle', 'ui.monsterNames': 'names', 'ui.showEveryWindow': 'every',
  'ui.stackWindows': 'stack', 'ui.useLines': 'uses', 'sound.on': 'sfx', 'sound.volume': 'vol', 'sound.ambient': 'amb', 'sound.music': 'vmus', 'fx.self': 'fx_self', 'fx.peer': 'fx_peer',
  'fx.monster': 'fx_monster', 'fx.marks': 'fx_marks', 'fx.set': 'fx_set', 'fx.party': 'fx_party', 'fx.basic': 'fx_basic', 'fx.bits': 'fx_bits', 'fx.edge': 'fx_edge', 'fx.flash': 'flash', 'motion.reduced': 'motion', 'chat.crier': 'crier', 'social.blocked': 'blocked', 'help.replay': 'replay', 'account.streamer': 'streamer', 'account.data': 'data', 'account.delete': 'del',
  'panel.alerts': 'hud_alerts', 'panel.online': 'hud_online', 'panel.chat-peek': 'hud_chat', 'panel.events': 'hud_events', 'panel.hunt-topbar': 'hud_bar',
  'panel.party': 'hud_party', 'panel.analyzer': 'hud_an', 'panel.tally': 'hud_tally', 'panel.boss-bar': 'hud_boss', 'panel.action-bar': 'hud_act',
  'ui.hudWindow': 'hud_open', 'help.report': 'report', 'help.wiki': 'book', 'help.credits': 'credits',
});
/* a live row whose options are said in this window's words: the row's key with each value on the end, as `pick`'s below */
const SAID = new Set(['screen.fps', 'fx.set', 'fx.party', 'fx.bits', 'motion.reduced']);
const live = (id) => Object.freeze(Object.assign({}, LIVE.get(id), { k: WORDS[id] }, SAID.has(id) ? { options: LIVE.get(id).options.map((o) => Object.freeze({ value: o.value, off: o.off, k: WORDS[id] + '_' + o.value })) } : {}));

const own = (id, k, type, more) => Object.freeze(Object.assign({ id, k, type, scope: 'residue' }, more));
/* a word switch as a choice: its words are the key with each value on the end */
const pick = (id, k, sw) => own(id, k, 'choice', { default: sw.initial, options: sw.values.map((value) => Object.freeze({ value, k: k + '_' + value })), bind: Object.freeze({ store: 'switch', field: sw.field, sw }) });
const flip = (id, k, sw) => own(id, k, 'toggle', { default: sw.defaultOn, bind: Object.freeze({ store: 'switch', field: sw.field, sw }) });

const slide = (id, k, sw) => own(id, k, 'slider', { default: sw.initial, options: Object.freeze({ min: sw.min, max: sw.max, step: sw.step, unit: '%' }), bind: Object.freeze({ store: 'switch', field: sw.field, sw }) });
/* this device's own (src/render/device-prefs.js); shown only where the browser can do it */
const here = (id, k, type, more) => own(id, k, type, Object.assign({ scope: 'device', bind: Object.freeze({ store: 'device', id: k }) }, more));

/* the account's, read from the server's `presence` section: `shown(ctx)` is what it last said, null before that */
const presenceOf = (ctx) => (ctx.character && typeof ctx.character.read === 'function' ? ctx.character.read('presence') : null) || null;
const served = (id, k, type, said, more) => own(id, k, type, Object.assign({ scope: 'account', bind: Object.freeze({ store: 'server' }), shown: (ctx) => { const p = presenceOf(ctx); return p ? said(p) : null; } }, more));

const NEW_ROWS = [
  own('text.from', 'who', 'choice', { default: TEXT_FROM.initial, options: TEXT_FROM.values.map((value) => Object.freeze({ value, k: 'who_' + value })), bind: Object.freeze({ store: 'residue', field: TEXT_FROM.field }) }),
  /* the drops a fallen creature shows: the loot feed's button writes the same pick (src/hunt-view/ground-loot.js, values GROUND_LOOT in src/session/residue.js) */
  own('loot.ground', 'gloot', 'choice', { default: 'all', options: ['all', 'value', 'rare', 'none'].map((value) => Object.freeze({ value, k: 'gloot_' + value })), bind: Object.freeze({ store: 'residue', field: 'groundLoot' }) }),
  /* a panel to a player, on the HUD page with the rest; no widget of the HUD's own, so it can't be moved apart from the bar it stands on */
  own('panel.effects', 'hud_fx', 'toggle', { default: STATUS_FX.defaultOn, bind: Object.freeze({ store: 'residue', field: STATUS_FX.field }) }),
  pick('text.size', 'size', TEXT_SIZE),
  pick('fx.markColor', 'mark', MARK_COLOR),
  slide('sound.fight', 'vfight', SFX_FIGHT), slide('sound.loot', 'vloot', SFX_LOOT), slide('sound.ui', 'vui', SFX_UI), slide('sound.place', 'vamb', AMBIENT_VOLUME), flip('sound.back', 'bg', SOUND_BACK),
  flip('chat.times', 'stamp', CHAT_TIMES), pick('chat.size', 'csize', CHAT_SIZE), flip('chat.filter', 'filter', CHAT_FILTER),
  flip('ui.bossReports', 'bosskill', BOSS_KILL_REPORTS), flip('store.auto', 'store', AUTO_STORE),
  pick('buy.confirm', 'conf', CONFIRM_OVER),
  ...ALERT_PICKS.map((p) => flip('alert.' + p.id, 'a' + p.id, p)),
  here('screen.full', 'full', 'toggle', { default: false, bind: Object.freeze({ store: 'screen' }), visibleWhen: (ctx) => ctx.doc.fullscreenEnabled === true }),
  /* the whole interface, in percent (src/render/interface-size.js), where the browser zooms a frame as it zooms a page */
  here('screen.size', 'isize', 'choice', { default: '100', options: ['100', '110', '120', '130', '140', '150', '175', '200'].map((value) => Object.freeze({ value, label: value + '%' })), bind: Object.freeze({ store: 'device', id: 'size' }), visibleWhen: (ctx) => 'currentCSSZoom' in ctx.doc.documentElement }),
  here('screen.stats', 'stats', 'toggle', { default: false }),
  /* the server's (src/shell/windows/settings-iron/privacy.js); the last two stand where the server knows them (1682-contact-picks.sql) */
  served('social.online', 'online', 'toggle', (p) => p.quiet !== true, {}),
  ...['whispers', 'invites'].map((f) => served('social.' + f, f, 'choice', (p) => p[f], {
    options: ['everyone', 'friends', 'nobody'].map((value) => Object.freeze({ value, k: 'from_' + value })), visibleWhen: (ctx) => { const p = presenceOf(ctx); return !!p && typeof p[f] === 'string'; } })),
  /* the game's Discord server (settings-iron/discord.js): shown there or not, and the account linked to it. `link` is drawn by its part */
  served('social.discord', 'dshow', 'toggle', null, { shown: discordShown, visibleWhen: LIVE.get('social.discord').visibleWhen }),
  served('social.link', 'dlink', 'action', null, { shown: discordLinked, visibleWhen: LIVE.get('social.link').visibleWhen }),
  here('alert.desk', 'desk', 'toggle', { default: false, visibleWhen: (ctx) => !!ctx.doc.defaultView.Notification }),
];

export const ROWS = Object.freeze(Object.fromEntries([...Object.keys(WORDS).map(live), ...SETTINGS.filter((r) => r.bind.store === 'float'), ...NEW_ROWS].map((r) => [r.id, r])));

/* ── The HUD panels on the little screen ── */
export const PLAN = Object.freeze({
  'panel.alerts': [250, 26, 74, 30], 'panel.online': [272, 6, 52, 16], 'panel.chat-peek': [6, 150, 78, 26], 'panel.events': [250, 62, 74, 22], 'panel.hunt-topbar': [104, 6, 122, 16],
  'panel.party': [6, 22, 62, 74], 'panel.analyzer': [250, 90, 74, 60], 'panel.tally': [6, 104, 62, 24], 'panel.boss-bar': [118, 26, 94, 16], 'panel.action-bar': [96, 154, 138, 26],
  'panel.effects': [118, 134, 94, 16],
});

/* ── Combat text: the table's rows, and what each preset shows over monsters (m) and over bosses (b) ── */
export const FLOATS = Object.freeze(FLOAT_TYPES.map((f) => f.id));
const DEFAULTS = Object.fromEntries(FLOAT_TYPES.map((f) => [f.id, { regular: f.on.regular, boss: f.on.boss }]));
const preset = (id, from, shows) => Object.freeze({ id, from, shows: Object.freeze(Object.fromEntries(FLOATS.map((f) => [f, Object.freeze(shows(f))]))) });
export const PRESETS = Object.freeze([
  preset('std', 'all', (f) => DEFAULTS[f]),
  preset('mine', 'me', (f) => DEFAULTS[f]),
  preset('all', 'all', () => ({ regular: true, boss: true })),
  preset('ess', 'all', (f) => ({ regular: ['taken', 'heal', 'level'].includes(f), boss: ['dealt', 'taken', 'heal', 'level', 'ability'].includes(f) })),
  preset('boss', 'all', (f) => ({ regular: f === 'level', boss: true })),
  preset('off', 'all', () => ({ regular: false, boss: false })),
]);

const sec = (id, scope, rows, part) => Object.freeze({ id, scope, rows: Object.freeze(rows), part: part || null });
const page = (id, ...sections) => Object.freeze({ id, sections: Object.freeze(sections) });
/* The ones a player comes for stand on the first page; the rest wait behind Advanced (owner 2027-01-01), each setting on one page alone. */
export const PAGES = Object.freeze([
  page('common',
    sec('general', 'all', ['ui.language', 'ui.tips', 'ui.monsterNames', 'ui.bossReports', 'store.auto', 'fx.set', 'buy.confirm']),
    sec('screen', 'device', ['screen.size', 'screen.full', 'screen.fps']),
    sec('sound', 'all', ['sound.on', 'sound.volume', 'sound.music']),
    sec('chat', 'all', ['chat.filter', 'chat.crier'])),
  page('interface',
    sec('behavior', 'all', ['ui.idleMotion', 'ui.showEveryWindow', 'ui.stackWindows', 'ui.useLines']),
    sec('windows', 'all', ['ui.windowOpacity'])),
  page('hud', sec('hud', 'hero', Object.keys(PLAN), 'plan')),
  page('display', sec('screen', 'device', ['ui.style', 'screen.stats'])),
  page('combat',
    sec('presets', 'hero', ['text.from', 'loot.ground', ...FLOATS.flatMap((f) => FLOAT_TARGETS.map((t) => 'float.' + f + '.' + t))], 'presets')),
  page('effects', sec('shown', 'all', ['fx.party', 'fx.basic', 'fx.bits', 'fx.edge']), sec('opacity', 'all', ['fx.self', 'fx.peer', 'fx.monster', 'fx.marks'])),
  page('sound', sec('sound', 'all', ['sound.fight', 'sound.loot', 'sound.ui', 'sound.ambient', 'sound.place', 'sound.back'])),
  page('alerts', sec('background', 'device', ['alert.desk'], 'desk'), sec('when', 'all', ALERT_PICKS.map((p) => 'alert.' + p.id))),
  page('access', sec('motion', 'all', ['motion.reduced', 'text.size', 'fx.flash', 'fx.markColor']), sec('related', null, [], 'related')),
  page('social', sec('chat', 'all', ['chat.times', 'chat.size']), sec('privacy', 'account', ['social.online', 'social.whispers', 'social.invites', 'social.blocked'], 'privacy'),
    sec('discord', 'account', ['social.discord', 'social.link'], 'discord')),
  page('controls', sec('keys', 'all', [], 'keys')),
  page('account',
    sec('streaming', 'device', ['account.streamer']),
    sec('sign_in', 'account', [], 'sign'),
    sec('recording', 'account', ['help.replay']),
    sec('data', 'account', ['account.data', 'account.delete'], 'data')),
  page('help', sec('guide', null, ['help.wiki', 'help.report', 'help.credits'], 'guide')),
]);
/** The pages behind Advanced; the others stand in the list as it opens. */
export const ADVANCED = Object.freeze(['interface', 'hud', 'display', 'combat', 'effects', 'sound', 'alerts', 'access', 'social']);
export const PAGE_INDEX = Object.freeze(Object.fromEntries(PAGES.map((p) => [p.id, p])));

export const KEEP = Object.freeze(['ui.language', 'ui.style', 'help.replay', 'social.online', 'social.whispers', 'social.invites', 'social.discord', 'social.link']);
/* The settings a page's Restore Defaults puts back: what it holds that has a default, less KEEP and a set's pick, which follows the settings it is read off. */
export const restorable = (id) => PAGE_INDEX[id].sections.flatMap((s) => s.rows).filter((r) => !KEEP.includes(r) && ROWS[r].type !== 'action' && ROWS[r].bind.store !== 'set').map((r) => ROWS[r]);
/* The page a press elsewhere asks for by the live window's category (window-manager.js openTab). */
export const PAGE_OF = Object.freeze({ gameplay: 'common', combat_text: 'combat', chat_social: 'social' });
