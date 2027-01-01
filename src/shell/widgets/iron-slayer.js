// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-slayer.js — A SLAYER TITLE READY TO CLAIM IS SAID ONCE, AND THE BOOK'S ICON COUNTS IT UNTIL IT IS CLAIMED (?ui=iron).
//
// Ten thousand kills end in one press on a Bestiary page, and nothing told the player it was there. The kills are the server's log (hr_hunt_log,
// ../windows/hunt-log.js), which no envelope carries, so this asks for it: once as the page opens, once a hunt has ended, and in a hunt only when
// the hero's kills since the last answer could have finished a creature of its ground, five minutes apart at the least. A server without the
// titles is asked nothing.
//
//   watchTitles(account, alerts, now)   one look, every few seconds (./iron-door.js mountIronWatch)
//   titlesWaiting(ctx)                  the titles the hero on screen can claim, { n, words } or null: the count on the Book's icon (../launcher.js)
// Display only: the server counts the kills again when the title is claimed.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { t } from '../../render/player-text.js';
import { titlesOf } from '../../session/character-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { alertSeenId } from '../../session/residue.js';
import { OPEN_GROUNDS } from '../../data/hunt-grounds.js';
import { SLAYER_TITLES, slayerTitleId, titleName } from '../../data/slayer-titles.js';
import { alertsResidueOf } from '../alert-prefs.js';
import { titleLine } from '../town-news.js';
import { quietTitle } from '../next-up.js';
import { readyTitles } from '../slayer-ready.js';
import { logHeld, renewLog } from '../windows/hunt-log.js';

export const SOON_MS = 60000, LATER_MS = 5 * 60000;

const killsOf = (cs, log) => (log && log.kills[cs.slot]) || null;
const readyOf = (cs, log) => readyTitles(titlesOf(cs), killsOf(cs, log));
export function titlesWaiting(ctx) {
  const n = ctx.character ? readyOf(ctx.character, logHeld(ctx.account)).length : 0;
  return n ? { n, words: t('ironhud.titles_waiting', { count: n }) } : null;
}

/* the creatures with a title on each open ground */
const LIVES = new Map(Object.values(OPEN_GROUNDS).map((g) => [g.hunt, [...new Set(g.pockets.flatMap((p) => [...p.spawns, ...(p.pack || [])].map((s) => s.monster)))]]));
/* the fewest kills that would finish one of them for this hero */
function least(cs, log) {
  const h = huntOf(cs), had = killsOf(cs, log) || {}, left = ((h && LIVES.get(h.huntId)) || []).map((id) => SLAYER_TITLES[slayerTitleId(id)].kills - (had[id] || 0)).filter((n) => n > 0);
  return Math.min(...left);
}

/* what each hero has killed since the last answer, and whether a hunt of theirs has ended since */
function follow(st, cs) {
  const h = huntOf(cs), open = h && !h.ended ? h.sessionId : null, a = cs.read('hunt_analyzer'), n = open && a && a.hero && Number.isSafeInteger(a.hero.kills) ? a.hero.kills : 0;
  const was = st.heroes.get(cs.slot) || { open, n, more: 0 };
  if (was.open && was.open !== open) st.ended = true;
  st.heroes.set(cs.slot, { open, n, more: was.more + (was.open === open ? Math.max(0, n - was.n) : n) });
}

function due(st, heroes, log, now) {
  const since = now - st.asked;
  if (!log) return since >= LATER_MS;
  return (st.ended && since >= SOON_MS) || (since >= LATER_MS && heroes.some((cs) => st.heroes.get(cs.slot).open && st.heroes.get(cs.slot).more >= least(cs, log)));
}

/* one line a hero for the titles not told yet, with the page they are claimed on */
function tell(st, alerts, cs, ready) {
  const saved = alertsResidueOf(cs).seen, idOf = (c) => 'title:' + slayerTitleId(c), told = (c) => st.told.has(cs.slot + idOf(c)) || (Array.isArray(saved) && saved.includes(alertSeenId(idOf(c))));
  const fresh = ready.filter((c) => !told(c));
  if (!fresh.length) return;
  for (const c of fresh) st.told.add(cs.slot + idOf(c));
  alerts.say(cs, quietTitle(Object.assign(titleLine(cs, fresh.map((c) => ({ id: slayerTitleId(c), name: titleName(SLAYER_TITLES[slayerTitleId(c)].words), price: 0 }))),
    { action: 'book', button: t('ironhud.open_bestiary'), glyph: 'uiBook', page: fresh[0], stays: true })));
}
/* the line stands behind an open Hunt Report as long as that is read, so it never fades; it goes once its title is claimed, wherever that was pressed */
function hush(alerts, cs, ready) {
  for (const a of alerts.list()) if (a.page && a.slot === cs.slot && !ready.includes(a.page)) alerts.dismiss(a.key);
}

const STATES = new WeakMap();
export function watchTitles(account, alerts, now = Date.now()) {
  const heroes = account.characters().filter((cs) => cs.record && (titlesOf(cs) || {}).slayer), on = heroes.find((cs) => cs.slot === account.viewed);
  if (!on) return;
  if (!STATES.has(account)) STATES.set(account, { asked: -Infinity, ended: false, heroes: new Map(), told: new Set(), log: null, shown: '' });
  const st = STATES.get(account), log = logHeld(account);
  if (log !== st.log) { st.log = log; st.heroes.forEach((h) => { h.more = 0; }); }
  for (const cs of heroes) follow(st, cs);
  if (due(st, heroes, log, now)) { st.asked = now; st.ended = false; renewLog({ account, character: on }, () => watchTitles(account, alerts)); }
  if (!log) return;
  const ready = heroes.map((cs) => readyOf(cs, log)), shown = JSON.stringify(ready);
  heroes.forEach((cs, i) => { hush(alerts, cs, ready[i]); tell(st, alerts, cs, ready[i]); });
  if (shown !== st.shown) { st.shown = shown; account.redraw('titles'); }
}
