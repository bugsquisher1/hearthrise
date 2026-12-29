// src/shell/windows/inventory/works-on.js — HOW OFTEN A TRAIT WORKED IN THE HERO'S LAST HUNT (Tyler 2026-12-28, "Yes, all three screens").
//   worksOn(cs, id)   "41% of hits" for Trait `id` on hero `cs`, counted by the server over the hunt (src/core/hunt/report.js `tr`):
//                     of its hits, its hits taken or its heals, by what the Trait changes. '' when it was not worn in that hunt, or there were
//                     too few to say (LEAST). 0% is said: it is the Trait that never works.
import '../../../data/text/late/details.js';
import { TRAITS } from '../../../data/traits.js';
import { huntReportOf } from '../../../session/report-sections.js';
import { t } from '../../../render/player-text.js';

const LEAST = 20;
const KIND = Object.freeze({ offense: 'details.works_hits', defense: 'details.works_taken', heal: 'details.works_heals' });

export function worksOn(cs, id) {
  const r = huntReportOf(cs), n = r && r.tr ? r.tr[id] : undefined, of = r && r.tr ? r.tr[id + '_of'] : 0;
  if (!Object.hasOwn(TRAITS, id) || !Number.isInteger(n) || !(of >= LEAST)) return '';
  const pct = Math.round((n * 100) / of);
  return t(KIND[TRAITS[id].raises], { pct: n && !pct ? '<1' : String(pct) });
}
