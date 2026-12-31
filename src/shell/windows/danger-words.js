// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/danger-words.js — A GROUND'S OWN DANGER PAST THE LAST SAFE DEPTH, IN WORDS (src/data/ground-danger.js; Tyler 2026-12-28).
//
//   dangerSays(hunt)   "Focus Fire, Depth 26+": what its monsters do and the first Depth they do it at, or '' where a ground has none
//   dangerLine(hunt)   the two in one line, for a phone's ground page and the Book: "Protector, Depth 26+. One monster in each pack ..."
//   dangerTip(hunt)    the tooltip: what it is, its numbers at the Depth the rows are written for, and that it grows on
//
// Every number is the row the fight reads. Display only. PURE.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { EARLY_BLOWS } from '../../data/danger.js';
import { DANGER_CURVE, groundDangerOf } from '../../data/ground-danger.js';
import { dec } from '../../data/lang.js';
import { t } from '../../render/player-text.js';
import { tipCard, tipLine, tipRow } from './depth-bits.js';

const { from, at } = DANGER_CURVE;
/* whose damage a row raises, by the first role it names */
const HITS = Object.freeze([['all', 'depth.danger_hits_all'], ['shooter', 'depth.danger_hits_ranged'], ['brute', 'depth.danger_hits_rest'], ['stalker', 'depth.danger_hits_stalker']]);

/* the first grounds hit harder on their way down, long before a hero can die (danger.js EARLY_BLOWS; review 2026-12-30: no screen said so) */
export const earlyOf = (hunt) => (Object.hasOwn(EARLY_BLOWS.pm, hunt) ? EARLY_BLOWS.pm[hunt] : 0);

export function dangerSays(hunt) {
  if (earlyOf(hunt)) return t('depth.danger_at', { name: t('depth.danger_early'), n: EARLY_BLOWS.fromDepth + 1 });
  const row = groundDangerOf(hunt);
  return row ? t('depth.danger_at', { name: t('depth.danger_' + row.kind), n: from + 1 }) : '';
}

const about = (hunt) => {
  const row = groundDangerOf(hunt);
  return earlyOf(hunt) ? t('depth.danger_early_tip', { n: EARLY_BLOWS.toDepth }) : row ? t('depth.danger_' + row.kind + '_tip', { s: row.afterS }) : '';
};
export const dangerLine = (hunt) => (dangerSays(hunt) ? dangerSays(hunt) + '. ' + about(hunt) : '');

export function dangerTip(hunt) {
  const row = groundDangerOf(hunt);
  const early = earlyOf(hunt);
  if (early) return tipCard(t('depth.danger_early'), t('depth.danger_sub', { n: EARLY_BLOWS.fromDepth + 1 }), tipLine(about(hunt))
    + tipRow(t('hud.depth'), String(EARLY_BLOWS.toDepth)) + tipRow(t('depth.danger_hits_all'), t('depth.plus', { pct: dec(Math.round(early / 10)) })));
  if (!row) return '';
  const pct = (sign, pm) => t(sign, { pct: dec(Math.round(pm / 10)) });
  const more = HITS.filter(([k]) => row.hits[k] && !(k === 'stalker' && row.hits.brute)).map(([k, words]) => [words, pct('depth.plus', row.hits[k])]);
  const own = row.guards ? [['depth.danger_spared', pct('depth.minus', row.guards)]] : row.joins ? [['depth.danger_joins', String(row.joins)]] : [];
  return tipCard(t('depth.danger_' + row.kind), t('depth.danger_sub', { n: from + 1 }), tipLine(about(hunt))
    + [['hud.depth', String(at)], ...own, ...more].map(([words, say]) => tipRow(t(words), say)).join('') + tipLine(t('depth.danger_grows')));
}
