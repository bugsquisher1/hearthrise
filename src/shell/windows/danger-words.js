// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/danger-words.js — A GROUND'S OWN DANGER ON BOLD, IN WORDS (src/data/ground-danger.js; Tyler 2026-12-28).
//
//   dangerSays(hunt)   "Focus Fire, Depth 18+": what its monsters do and the first Depth they do it at, or '' where a ground has none
//   dangerTip(hunt)    the tooltip: what it is, and its numbers at the Depth it is strongest and at the last one
//
// Every number is the row the fight reads. Display only. PURE.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { DANGER_CURVE, groundDangerOf } from '../../data/ground-danger.js';
import { dec } from '../../data/lang.js';
import { t } from '../../render/player-text.js';
import { tipCard, tipLine, tipRow } from './depth-bits.js';

const { from, full, to } = DANGER_CURVE;
/* whose damage a row raises, by the first role it names */
const HITS = Object.freeze([['all', 'depth.danger_hits_all'], ['shooter', 'depth.danger_hits_ranged'], ['brute', 'depth.danger_hits_rest'], ['stalker', 'depth.danger_hits_stalker']]);

export function dangerSays(hunt) {
  const row = groundDangerOf(hunt);
  return row ? t('depth.danger_at', { name: t('depth.danger_' + row.kind), n: from + 1 }) : '';
}

export function dangerTip(hunt) {
  const row = groundDangerOf(hunt);
  if (!row) return '';
  const both = (pair, say) => t('depth.danger_pair', { a: say(pair[0]), b: say(pair[1]) }), pct = (sign) => (pm) => t(sign, { pct: dec(Math.round(pm / 10)) });
  const more = HITS.filter(([k]) => row.hits[k] && !(k === 'stalker' && row.hits.brute)).map(([k, words]) => [words, both(row.hits[k], pct('depth.plus'))]);
  const own = row.guards ? [['depth.danger_spared', both(row.guards, pct('depth.minus'))]] : row.joins ? [['depth.danger_joins', both(row.joins, String)]] : [];
  return tipCard(t('depth.danger_' + row.kind), t('depth.danger_sub', { n: from + 1 }), tipLine(t('depth.danger_' + row.kind + '_tip', { s: row.afterS }))
    + [['hud.depth', both([full, to], String)], ...own, ...more].map(([words, say]) => tipRow(t(words), say)).join(''));
}
