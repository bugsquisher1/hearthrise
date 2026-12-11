// ════════════════════════════════════════════════════════════════════════
// src/shell/talent-news.js — WHAT "SPEND AS SUGGESTED" SPENT, SAID ONCE (fast-forward playtest 2026-12-06 P1-3: the standing rule
// spent a mage's points mid-hunt with no word, and nothing showed where they went).
//
// The alert centre (src/shell/alerts.js) asks news(cs) on every change of a character's record and raises what it answers as ONE corner
// line (kind 'talent', src/data/alerts.js) with Open Talents. FROM THE SERVER'S PROJECTION: the baseline is the first `talents` section
// this page read for the character, so a load never tells of points placed before it. A later section whose Level rose with the rule on
// (`auto`) and more points spent tells how many and on which roads (talent-sections.js spentByRoad, the Talents tab's own reading). A
// press of the player's own (Take, turning the rule on) raises no Level, so it is never told here: its window's line says it. Display only.
// ONE LINE, NEVER TWO (02-architecture.md 8b.4, lane/ux-first-screen-2): the lines of every hero stand as one (src/data/alerts.js `merge`), and a
// read the welcome back card tells (`card`: the hero's away line came up with it) raises none, since the card's one Talent line for the party
// says it (src/shell/away-party.js awayTalentOf); its baseline still moves, so the next Level is told alone.
//   talentWatch()   { news(cs, seen, hero, card), forget(slot) } per alert centre
// ════════════════════════════════════════════════════════════════════════
import { talentsSectionOf, spentByRoad } from '../session/talent-sections.js';
import { ABILITIES } from '../data/abilities.js';
import { t } from '../render/player-text.js';

const byRoad = (nodes) => new Map(spentByRoad(nodes).map((r) => [r.move || r.node, r]));

/** One watcher per alert centre: each character's last `talents` section read, by slot. */
export function talentWatch() {
  const base = new Map();
  return {
    /** The line this record raises, or null. `seen(id)`: has the centre shown that id already; `hero`: the hero's name as the centre says it;
        `card`: the welcome back card tells this read (none then). */
    news(cs, seen, hero, card = false) {
      const now = talentsSectionOf(typeof cs.read === 'function' ? cs.read('talents') : null);
      if (!now) return null;
      const was = base.get(cs.slot);
      base.set(cs.slot, now);
      if (card || !was || !now.auto || !(now.level > was.level) || !(now.spent > was.spent)) return null;
      const id = 'talent:' + now.level + ':' + now.spent;
      if (seen(id)) return null;
      const before = byRoad(was.nodes);
      const roads = spentByRoad(now.nodes).filter((r) => r.points > ((before.get(r.move || r.node) || { points: 0 }).points))
        .map((r) => (r.move ? (ABILITIES[r.move] ? ABILITIES[r.move].n : r.move) : r.name || ''));
      return { id, kind: 'talent', session: null,
        text: t('talents.auto_spent', { count: now.spent - was.spent, hero, roads: roads.filter(Boolean).join(', ') }) };
    },
    forget(slot) { base.delete(slot); },
  };
}
