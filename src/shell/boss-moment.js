// src/shell/boss-moment.js — THE DOOR OF A BOSS'S FIRST FALL: ./boss-reports.js by URL once the new interface is on screen, so the town's boot path carries none of it (SITE-10).
//   ready(ctx)  it has come, or it never will: until then an ended hunt's report waits a moment
//   holds(ctx)  that report waits for his card, or the player's switch keeps it shut
//   tick(ctx)   the shell's display tick
// The Clan Boss's fall has a card of its own (./windows/clan-win.js), fetched when the alert of it is said.
import { uiIron } from '../render/ui-skin.js';
import { lateImport } from '../utils/late-import.js';
import { bodyLoader } from './body-loader.js';
import { lazySheet } from './lazy-sheet.js';

const BODY_URL = new URL('./boss-reports.js', import.meta.url).href + new URL(import.meta.url).search;
const STAMP = new URL(import.meta.url).search;
const CLAN = bodyLoader(new URL('./windows/clan-win.js', import.meta.url).href + STAMP, 'controls.loading', lazySheet(new URL('../styles/boss-card.css', import.meta.url).href + STAMP, 'boss-card'), false);

export function bossMoment(o) {
  let body = null, asked = false, lost = false, clan = null;
  return {
    ready(ctx) {
      if (!asked && uiIron(ctx.doc)) { asked = true; lateImport(BODY_URL).then((m) => { body = m.createBossMoment(o); }, () => { lost = true; }); }
      return !asked || !!body || lost;
    },
    holds: (ctx) => !!body && body.holds(ctx),
    tick(ctx) {
      if (body) body.tick(ctx);
      const fell = uiIron(ctx.doc) && ctx.alerts ? ctx.alerts.list().find((a) => a.kind === 'clanboss' && a.id.endsWith(':fell')) : null;
      if (fell && !CLAN.body) { CLAN.load(); return; }
      if (fell && !clan) clan = CLAN.body.createClanWin(o);
      if (clan) clan.tick(ctx, fell);
    },
  };
}
