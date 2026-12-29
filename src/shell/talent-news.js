// ════════════════════════════════════════════════════════════════════════
// src/shell/talent-news.js — WHERE AUTO-ALLOCATE PLACED A HERO'S POINTS, SAID ONCE (fast-forward playtest 2026-12-06 P1-3: it spent a mage's points
// mid-hunt with no word, and nothing showed where they went).
//
// The alert centre (src/shell/alerts.js) asks news(cs) on every change of a character's record and raises what it answers as ONE corner line (kind
// 'talent', src/data/alerts.js) with View Talents. FROM THE SERVER'S PROJECTION: the baseline is the first `talents` section this page read for the
// character, so a load never tells of points placed before it. A later section whose Level rose with Auto-Allocate on and more points placed tells how
// many and on which Roads (talent-sections.js placedOf). A press of the player's own raises no Level, so it is never told here. Display only.
// ONE LINE, NEVER TWO: the lines of every hero stand as one (src/data/alerts.js `merge`), and a read the welcome back card tells (`card`) raises none; its
// baseline still moves, so the next Level is told alone. While the hero's last line still stands (`standing`) the next one counts from where THAT line
// began (`from`), so it says every point since.
//   talentWatch()   { news(cs, seen, hero, card, standing), forget(slot) } per alert centre
// ════════════════════════════════════════════════════════════════════════
import { questsOf } from '../session/quest-sections.js';
import { placedOf, talentsOf } from '../session/talent-sections.js';
import { roadOf } from '../data/roads.js';
import { t } from '../render/player-text.js';

const readOf = (tl) => { const at = placedOf(tl); return { level: tl.level, at, spent: Object.values(at).reduce((a, n) => a + n, 0) }; };

/** One watcher per alert centre: each character's last `talents` section read, by slot. */
export function talentWatch() {
  const base = new Map();
  return {
    /** The line this record raises, or null. `seen(id)`: has the centre shown that id already; `hero`: the hero's name as the centre says it;
        `card`: the welcome back card tells this read (none then); `standing`: this hero's talent line still on screen, or null. */
    news(cs, seen, hero, card = false, standing = null) {
      const tl = talentsOf(cs);
      if (!tl) return null;
      const now = readOf(tl), was = base.get(cs.slot);
      base.set(cs.slot, now);
      if (card || !was || !tl.auto || !(now.level > was.level) || !(now.spent > was.spent)) return null;
      const quests = questsOf(cs);
      if (quests && quests.step) return null;   // the tutorial says one thing at a time: this line stood over its card (reviewed 2026-12-28)
      const id = 'talent:' + now.level + ':' + now.spent;
      if (seen(id)) return null;
      /* the line still up began at `from`: this one says every point since then, and replaces it (src/data/alerts.js `replaces`) */
      const from = standing && standing.from && standing.from.spent <= was.spent ? standing.from : was;
      const roads = Object.keys(now.at).filter((k) => now.at[k] > (from.at[k] || 0)).map((k) => (k === 'hearth' ? t('talents.hearth') : roadOf(k).n));
      return { id, kind: 'talent', session: null, from, text: t('talents.auto_spent', { count: now.spent - from.spent, hero, roads: roads.join(', ') }) };
    },
    forget(slot) { base.delete(slot); },
  };
}
