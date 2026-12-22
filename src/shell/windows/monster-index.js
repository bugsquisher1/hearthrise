// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/monster-index.js — THE BESTIARY'S LEFT PAGE, UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; lane 6).
//
// The two-page field guide (prototype docs/design/ui-overhaul/P/screens/p-bestiary.js, both reviews: keep the field guide): the left page
// is every open ground, shallowest first, with the creatures that live there (and those only a harder hunt summons) and each one's Level;
// the right page is the creature's own entry (./monster.js, today's page, unchanged). A press on a name opens its entry. The heading counts
// what the hero has slain, the server's own `character_sheet.bestiary` (no per-creature count exists, so none is drawn).
// DISPLAY ONLY: catalogue rows, no intent, no residue.
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS, monsterLevelOf } from '../../data/monsters.js';
import { OPEN_GROUNDS } from '../../data/hunt-grounds.js';
import { huntName } from '../../session/party-sections.js';
import { characterSheetOf } from '../../session/character-sections.js';
import { shownBand } from '../hunt-list.js';
import { residentsOf, bigPullOf } from '../hunt-ground-facts.js';
import { headPathFor } from '../../data/monster-art.js';
import { isMet } from '../monster-facts.js';
import { rows, text, cls, attr, element } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';

let INDEX = null;
/** Every open ground, lowest floor first, with its creatures by Level: [{ hunt, name, band, monsters: [{ id, name, level, boss }] }]. Pure, kept. */
export function bestiaryIndex() {
  if (INDEX) return INDEX;
  const out = [];
  for (const g of Object.values(OPEN_GROUNDS)) {
    const ids = new Set(residentsOf(g.hunt).map((r) => r.id).concat(bigPullOf(g.hunt).map((r) => r.id)));
    const monsters = [...ids].filter(isMet).map((id) => { const m = MONSTERS[id] || {}; return { id, name: m.name || id, level: monsterLevelOf(m), boss: m.boss === true }; })
      .sort((a, b) => a.level - b.level || (a.name < b.name ? -1 : 1));
    if (monsters.length) out.push({ hunt: g.hunt, name: huntName(g.hunt), band: shownBand(g.hunt), monsters });
  }
  INDEX = out.sort((a, b) => ((a.band || [0])[0] - (b.band || [0])[0]) || (a.name < b.name ? -1 : 1));
  return INDEX;
}

/** The left page's skeleton. */
export const indexHtml = () => '<nav class="mf-index" aria-label="' + esc(t('monster.ix_head')) + '"><h3 class="mf-ix-title"></h3><p class="mf-ix-count"></p><div class="mf-ix-list"></div></nav>';

const groundHtml = () => '<section class="mf-ix-ground"><h4 class="mf-ix-h"><span></span><small></small></h4><ul class="mf-ix-rows"></ul></section>';
const rowHtml = (m) => '<li><button type="button" class="mf-ix-row" data-hs-act="mf-pick" data-id="' + esc(m.id) + '">'
  + (headPathFor(m.id) ? '<img class="mf-ix-head" src="' + esc(headPathFor(m.id)) + '" alt="" width="32" height="32" decoding="async">' : '<span class="mf-ix-head"></span>')
  + '<b></b><small></small></button></li>';

/** Paint the left page: the heading, the slain count, the grounds; `pick` is the creature on the right page. */
export function patchIndex(root, ctx, pick) {
  const nav = root.querySelector('.mf-index');
  if (!nav) return;
  text(nav.querySelector('.mf-ix-title'), t('monster.ix_head'));
  const b = (characterSheetOf(ctx.character) || {}).bestiary;
  text(nav.querySelector('.mf-ix-count'), b ? t('monster.ix_slain', { slain: whole(b.slain), total: whole(b.total) }) : '');
  rows(nav.querySelector('.mf-ix-list'), bestiaryIndex(), {
    key: (g) => g.hunt,
    build: () => element(ctx.doc, groundHtml()),
    patch: (sec, g) => {
      text(sec.querySelector('.mf-ix-h span'), g.name);
      text(sec.querySelector('.mf-ix-h small'), g.band ? t('monster.ix_band', { lo: g.band[0], hi: g.band[1] }) : '');
      rows(sec.querySelector('.mf-ix-rows'), g.monsters, {
        key: (m) => m.id,
        build: (m) => element(ctx.doc, rowHtml(m)),
        patch: (li, m) => {
          const btn = li.firstElementChild;
          text(btn.querySelector('b'), m.name);
          text(btn.querySelector('small'), t(m.boss ? 'monster.ix_boss' : 'monster.ix_level', { level: m.level }));
          cls(btn, 'is-on', m.id === pick);
          attr(btn, 'aria-current', m.id === pick ? 'true' : null);
        },
      });
    },
  });
}
