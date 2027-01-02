// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-tidy.js — A HERO BACK IN TOWN PUTS ITS MATERIALS IN STORAGE BY ITSELF (owner 2027-01-01: "I agree with all of this").
//
// Every bench, the House, the Farm and the Smithy take materials from Storage as well as from the bag, so depositing them was a press with one answer, asked after
// every hunt for every hero. It is the Inventory's own Deposit Materials (../storage-model.js materialsToStore, ONE hr_bank_move_many) and the server judges it.
//
//   tidy(account, alerts)   one look, every few seconds (./iron-door.js mountIronWatch)
//
// ONCE EACH TIME A HERO COMES HOME, from a hunt or a job: what the player takes out of Storage again by hand stays in the bag, through a reload too. A locked
// stack stays, and so does anything a loot rule speaks for. Nothing moves while First Steps runs (its quests ask for the meat in the bag) or with the switch off
// (Settings, Deposit Materials). It is said as one line in Chat.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { t } from '../../render/player-text.js';
import { whole } from '../../render/format.js';
import { AUTO_STORE } from '../../data/play-switches.js';
import { switchOn } from '../../session/player-switch.js';
import { laterParts } from '../../session/quest-sections.js';
import { bagOf, bankOf, depotOf, nameOf, rulesOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { moveStorageMany } from '../../session/storage-intents.js';
import { materialsToStore } from '../storage-model.js';
import { outHunting } from '../training-words.js';

const KEPT = 'hr-tidied';
/* the tab's own store (src/platform/storage.js); a page without one asks again after a reload */
const tab = () => { const s = /** @type {any} */ (globalThis).HearthriseStorage; return (s && s.session) || null; };
const stored = () => (tab() && tab().getJSON(KEPT, null)) || {};
const keep = (all) => { if (tab()) tab().setJSON(KEPT, all); };

/* account -> { done: hero -> the coming home it was tidied for, job: hero -> the last job seen, busy } */
const STATES = new WeakMap();
const idOf = (cs) => (cs.record && cs.record.id) || 'slot' + cs.slot;

/** The materials hero `cs` would put away: never a locked stack, nor one a loot rule speaks for; [] until the rules are read. Pure. */
export function tidyIds(cs) {
  const rules = rulesOf(cs);
  return rules ? materialsToStore((bagOf(cs) || []).filter((r) => !rules.loot[r.id]), bankOf(cs), depotOf(cs), rules.locked).ids : [];
}

export async function tidy(account, alerts) {
  const heroes = account.characters().filter((cs) => cs.record);
  if (!STATES.has(account)) STATES.set(account, { done: stored(), job: {}, busy: false });
  const st = STATES.get(account);
  if (st.busy || !heroes.length || !switchOn(heroes, AUTO_STORE) || laterParts(heroes).includes('tools')) return;
  st.busy = true;
  const put = [];
  try {
    for (const cs of heroes) {
      const id = idOf(cs), h = huntOf(cs), job = openJobOf(cs);
      if (job) st.job[id] = job.id ?? job.trade ?? 'job';
      if (outHunting(cs) || job || !rulesOf(cs) || !bankOf(cs)) continue;
      const home = (h ? h.sessionId : 'town') + '/' + (st.job[id] || '');
      if (st.done[id] === home) continue;
      const ids = tidyIds(cs), n = (bagOf(cs) || []).reduce((sum, r) => sum + (ids.includes(r.id) ? r.qty : 0), 0);
      st.done[id] = home;
      keep(st.done);
      if (!ids.length) continue;
      const r = await moveStorageMany(account, cs, ids, 'deposit');
      if (r.ok) put.push({ cs, home, said: (nameOf(cs) || '') + ' ' + whole(n) });
    }
  } finally {
    st.busy = false;
    /* one line for everyone who came home together */
    if (put.length) alerts.say(put[0].cs, { id: 'tidy:' + put.map((p) => p.home).join(), kind: 'work', session: null, log: true, text: t('ironhud.materials_stored', { heroes: put.map((p) => p.said).join(', ') }) });
  }
}
