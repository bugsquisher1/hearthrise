// rule-words.js: when a lock or Loot Rule just saved starts to count (3761-account-item-rules.sql). The two are the account's, so any
// hero out on a hunt answers it. Saved during a hunt, a lock or Don't Pick Up reaches that hunt once the fight already shown is over (about 34 s);
// Deposit and Sell are used in town alone, by Apply Loot Rules. With every hero in town there is nothing to say.
//   lockSaid(account, line)            the line, with its hunt line after it while a hero is out
//   ruleSaid(account, line, was, now)  the same for a rule that went from `was` to `now`
import { t } from '../render/player-text.js';
import { outHunting } from './training-words.js';

const anyOut = (account) => {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  return (Array.isArray(all) ? all : []).some((cs) => cs && cs.status !== 'closed' && outHunting(cs));
};
const said = (line, more) => (more ? line.replace(/[^.]$/, '$&.') + ' ' + more : line);

export const lockSaid = (account, line) => said(line, anyOut(account) ? t('bag.rule_in_hunt') : '');

export function ruleSaid(account, line, was, now) {
  if (!anyOut(account)) return line;
  return said(line, was === 'ignore' || now === 'ignore' ? t('bag.rule_in_hunt') : now === 'sell' || now === 'deposit' ? t('bag.rule_in_town') : '');
}
