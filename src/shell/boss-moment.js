// src/shell/boss-moment.js — THE DOOR OF A BOSS'S FIRST FALL: ./boss-reports.js by URL once the new interface is on screen, so the town's boot path carries none of it (SITE-10).
//   ready(ctx)  it has come, or it never will: until then an ended hunt's report waits a moment
//   holds(ctx)  that report waits for his card, or the player's switch keeps it shut
//   tick(ctx)   the shell's display tick
//   destroy()   the shell goes, and what the card listens to with it
import { uiIron } from '../render/ui-skin.js';
import { lateImport } from '../utils/late-import.js';

const BODY_URL = new URL('./boss-reports.js', import.meta.url).href + new URL(import.meta.url).search;

export function bossMoment(o) {
  let body = null, asked = false, lost = false;
  return {
    ready(ctx) {
      if (!asked && uiIron(ctx.doc)) { asked = true; lateImport(BODY_URL).then((m) => { body = m.createBossMoment(o); }, () => { lost = true; }); }
      return !asked || !!body || lost;
    },
    holds: (ctx) => !!body && body.holds(ctx),
    tick: (ctx) => { if (body) body.tick(ctx); },
    destroy: () => { if (body) body.destroy(); },
  };
}
