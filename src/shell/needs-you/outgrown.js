// ════════════════════════════════════════════════════════════════════════
// src/shell/needs-you/outgrown.js — NEEDS YOU, kind `outgrown` (band: stops a hero hunting). D-2 section 2.3 rank 1.
// "{Name} has outgrown {ground}." with "Go to {next ground}", for either of two server facts:
//   the server ended the hero's last hunt `outgrown` and refuses that ground (GR-81: no hunt starts by itself); the next ground is
//   back-in-town.js outgrownGroundOf's, read for the server's Levels;
//   ON THE DANGER SCALE (12-targets.md 3.2, lane/r10-more-grounds): the hero's held step on its ground (the server's `danger` section) is the
//   band's top, depth 20, where it climbs and earns no more. A label, not a sentence (Tyler's UI voice): "{Name}: Ready for {next}" with Go,
//   the ground the Hunts list itself recommends off this one (hunt-list.js nextGroundFrom: in range for its Level or its party's, and for a party
//   one that pays it more). Where it recommends none the hero hunts on with no row (QA pass 10: a Level 8 hero read "Ready for: Coppercap
//   Warrens", Levels 32-50; pass 11: a four was sent to worse pay); "{Name}: Max depth reached" at the end of the road.
// Staying is allowed: the row is a nudge, and the button opens the next ground's card.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../../render/player-text.js';
import { nameOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { huntName } from '../../session/party-sections.js';
import { dangerOf, heldAtTop, nextScaleGround } from '../../session/danger-sections.js';
import { nextGroundFrom, adviceOf, huntRows } from '../hunt-list.js';
import { outgrownGroundOf } from '../back-in-town.js';

/* THE HUNTS LIST'S OWN ADVICE off `ground` (hunt-list.js nextGroundFrom: the summary's Next ground reads it too). Null while the server has not said a Level or a pay, or
   where nothing pays it more (QA pass 11 A10: "Ready for Wickstead", which paid less). */
const nextOf = (cs, ground) => nextGroundFrom(ground, adviceOf(cs));
/* PAST ITS LEVELS, WHATEVER DEPTH IT HOLDS (2026-12-29: since the first grounds hit back, a Level 15 party on practice weapons held Depth 13 of the Sewer, Levels 5 to 9, and nothing
   sent it on to the ground that paid it more, for the row waited for Depth 20): every hero that goes is over the band. */
const past = (cs, ground) => { const a = adviceOf(cs), r = huntRows().find((x) => x.hunt === ground); return !!a && a.said && !!r && Math.min(...a.levels) > r.band[1]; };
const rowFor = (cs, ground, next) => ({ text: t('away.needs_outgrown', { name: nameOf(cs) || t('away.your_hero'), ground: huntName(ground) }),
  label: next ? t('summary.go_ground', { ground: next.name }) : '', go: 'ground', slot: cs.slot, hunt: next ? next.hunt : null });

export default Object.freeze({
  kind: 'outgrown',
  rowOf(ctx) {
    for (const cs of ctx.peers()) {
      const h = huntOf(cs);
      if (!h || !h.ended || h.endReason !== 'outgrown') continue;
      return rowFor(cs, h.huntId, outgrownGroundOf(cs));
    }
    /* the top of a scale ground, or past its Levels: the ground it is playing, else the one it last hunted */
    for (const cs of ctx.peers()) {
      const d = dangerOf(cs), h = huntOf(cs);
      const ground = (d && d.playing && d.playing.hunt) || (h && h.huntId) || null;
      const top = !!ground && heldAtTop(d, ground);
      if (!ground || !(top || past(cs, ground))) continue;
      const next = nextOf(cs, ground);
      if (!next && (!top || nextScaleGround(ground))) continue;
      const name = nameOf(cs) || t('away.your_hero');
      return { text: next ? t('away.needs_top_next', { name, ground: next.name }) : t('away.needs_top_max', { name }), label: next ? t('away.needs_top_go') : '',
        go: 'ground', slot: cs.slot, hunt: next ? next.hunt : null };
    }
    return null;
  },
});
