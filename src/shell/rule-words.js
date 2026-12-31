// rule-words.js: when a lock or Loot Rule just saved starts to count (3761-account-item-rules.sql). The two are the account's, so any
// hero out on a hunt answers it. Saved during a hunt, a lock or Don't Pick Up reaches that hunt once the fight already shown is over (about 34 s);
// Deposit and Sell are used in town alone, by Apply Loot Rules. A player with one hero in town is told only that it is saved.
//   lockSaid(account, line)            the line, that it is for every hero when there are several, and its hunt line while one is out
//   ruleSaid(account, line, was, now)  the same for a rule that went from `was` to `now`
import { t } from '../render/player-text.js';
import { outHunting } from './training-words.js';

const heroes = (account) => {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  return (Array.isArray(all) ? all : []).filter((cs) => cs && cs.status !== 'closed');
};
const out = (account) => heroes(account).some((cs) => outHunting(cs));
const said = (account, line, more) => {
  const after = [heroes(account).length > 1 ? t('bag.rule_for_all') : '', more].filter(Boolean).join(' ');
  return after ? line.replace(/[^.]$/, '$&.') + ' ' + after : line;
};

export const lockSaid = (account, line) => said(account, line, out(account) ? t('bag.rule_in_hunt') : '');

export function ruleSaid(account, line, was, now) {
  const when = !out(account) ? '' : was === 'ignore' || now === 'ignore' ? 'rule_in_hunt' : now === 'sell' || now === 'deposit' ? 'rule_in_town' : '';
  return said(account, line, when && t('bag.' + when));
}
