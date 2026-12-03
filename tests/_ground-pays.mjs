// tests/_ground-pays.mjs — THE `gold_estimate` SECTION A TEST'S HERO WOULD BE SENT: src/core/gold-estimate.js over every measured ground, as
// hr_gold_estimate_view (1119-ground-pay.generated.sql, pinned to it) answers. A fixture without the section recommends nothing (12-targets 22.5).
//
//   sectionFor(root, { level, size?, role?, own?, me?, held? })   { level, grounds }: `level` the company's lowest, `me` this hero's own, `held` { hunt: step }
//   paysFor(root, c)                                              { hunt: permille }, what hunt-list.js reads of it
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function sectionFor(root, c) {
  const u = (p) => import(pathToFileURL(join(root, p)).href);
  const { estimate } = await u('src/core/gold-estimate.js'), { GROUND_PAY } = await u('src/data/ground-pay.js'), { DANGER, DANGER_GROUNDS } = await u('src/data/danger.js');
  const held = c.held || {}, grounds = {};
  for (const h of Object.keys(GROUND_PAY)) {
    const e = estimate(h, { level: c.level, size: c.size || 1, role: c.role || 'melee_dps', own: c.own || 0, me: c.me,
      open: Number.isInteger(held[h]) ? Math.max(0, held[h] - DANGER.startMargin) : DANGER_GROUNDS[h].floorStep });
    if (e) grounds[h] = e;
  }
  return { level: Number.isInteger(c.me) ? c.me : c.level, grounds };
}
export async function paysFor(root, c) { return Object.fromEntries(Object.entries((await sectionFor(root, c)).grounds).map(([h, g]) => [h, g.pay])); }
