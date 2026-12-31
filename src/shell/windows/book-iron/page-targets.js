// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-targets.js — THE BOOK'S PAGE ON WHOM A CREATURE ATTACKS (?ui=iron; owner 2026-12-25: "explain monster
// switching mechanics in the book as well"). Under Hunting Grounds, after Depth and Risk; a creature's role and the Glossary's Creature Roles open it.
//
//   left    whom each role attacks first, who stands in which row, and what turns a creature to somebody else
//   right   what a tank's Challenge holds and for how long, and who else keeps creatures off the back row
//
// Every number is the engine's own row (hunt-roles.js CHALLENGE, monster-roles.js, abilities.js). tests/hunt-core/targets-told.mjs plays what the words say.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import { t } from '../../../render/player-text.js';
import { whole, secondsWords } from '../../../render/format.js';
import { abilityName } from '../../widgets/bits.js';
import { CHALLENGE, HELP } from '../../../data/hunt-roles.js';
import { MONSTER_ROLES } from '../../../data/monster-roles.js';
import { MONSTERS } from '../../../data/monsters.js';
import { ABILITIES } from '../../../data/abilities.js';
import { STATUSES } from '../../../data/statuses.js';
import { library, groupBy } from './model.js';

export const targetsName = () => t('book.targeting');

const AIMS = Object.freeze({ front: 'book.aim_front', spread: 'book.aim_spread', back: 'book.aim_back', weakest: 'book.aim_weakest' });
const secs = (ms) => t('book.secs', { n: whole(ms / 1000) }), tiles = (n) => t('book.tiles', { count: n });

/** All the page says: its table, its rows of numbers and its sentences. */
function said() {
  const C = ABILITIES.challenge, reap = ABILITIES.reap, pin = ABILITIES.pinning_throw, down = STATUSES.knocked_down, up = STATUSES.stepped_up, challenge = abilityName('challenge');
  const keeps = Object.keys(MONSTERS).find((id) => MONSTERS[id].keepsTarget), health = C.trigger.find((c) => c.metric === 'self_hp_pct');
  return {
    roles: [...groupBy(Object.entries(MONSTER_ROLES), ([, r]) => r.reach)].map(([reach, list]) => [list.map(([id]) => t('book.role_' + id)).join(', '), t(AIMS[reach])]),
    rows: [[t('book.front_row'), t('book.front_arms')], [t('book.back_row'), t('book.back_arms')]],
    empty: t('book.row_empty'),
    moves: [t('book.switch_death'), t('book.switch_near')],
    challenge, holds: [t('book.challenge_1', { challenge }), t('book.challenge_2', { challenge, creature: library().creatures.get(keeps).name })],
    facts: [[t('book.range'), tiles(CHALLENGE.radius)], [t('book.duration'), secs(CHALLENGE.holdMs)], [t('book.duration_stalker'), secs(CHALLENGE.holdMs * MONSTER_ROLES.stalker.heldPm / 1000)],
      [t('book.cooldown'), secs(C.cdMs)], [t('book.tank_health'), t('book.at_least', { n: t('book.pct', { n: whole(health.value) }) })]],
    health: t('book.health_set', { challenge }),
    help: [[t('book.help_set'), t('book.help_set_1', { n: whole(HELP.takes), secs: whole(HELP.holdMs / 1000) })],
      [t('book.help_tank'), t('book.help_tank_1', { challenge })],
      [t('book.help_scythe'), t('book.help_scythe_1', { reap: abilityName('reap'), n: whole(reap.drags), tiles: whole(reap.reach) })],
      [t('book.help_javelin'), t('book.help_javelin_1', { pinning: abilityName('pinning_throw'), n: whole(pin.turns), secs: whole(pin.turnsMs / 1000) })],
      [down.name, t('book.switch_down', { secs: secondsWords(down.durationMs / 1000), name: up.name, quick: whole(up.quickPm / 10), less: whole(-up.takenPm / 10), long: secondsWords(up.durationMs / 1000), every: secondsWords(MONSTER_ROLES.brute.knocks.everyMs / 1000), n: whole(MONSTER_ROLES.brute.knocks.turns), stand: abilityName('stand_fast') })]],
  };
}

/** The page's words, for the Book's search. */
export const targetsWords = () => [targetsName(), t('book.targeting_about'), t('book.switching'), ...Object.values(said()).flat(2)];

export function targetsPage(k, L, R) {
  const s = said(), para = (words) => k.el('p', 'bk-para', words), rows = (list) => list.map(([a, b]) => k.row(a, b));
  L.append(...k.title(targetsName(), t('book.combat'), ''), para(t('book.targeting_about')),
    k.el('table', 'bk-table is-depths', k.el('thead', '', k.el('tr', '', k.el('th', '', t('book.role')), k.el('th', '', t('book.first_target')))),
      k.el('tbody', '', ...s.roles.map((cells) => k.el('tr', '', ...cells.map((c) => k.el('td', '', c)))))),
    k.head(t('book.hero_rows')), ...rows(s.rows), k.note(s.empty), k.head(t('book.switching')), ...s.moves.map(para));
  R.append(k.head(s.challenge, t('book.help_shield')), ...s.holds.map(para), ...rows(s.facts), k.note(s.health),
    k.head(t('book.back_help')), ...s.help.map(([name, words]) => k.el('div', 'bk-entry', k.el('b', '', name), k.el('p', '', words))));
}
